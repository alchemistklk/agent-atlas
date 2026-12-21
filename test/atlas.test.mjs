import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {main,postId,snapshot,markdown} from '../skills/read-x/scripts/read-x.mjs'

const status={id:'42',type:'status',text:'Hello',author:{screen_name:'test'},likes:0}
const response=data=>async()=>({ok:true,json:async()=>({code:200,...data})})
const atlas=(...args)=>execFileSync(process.execPath,['bin/atlas.mjs',...args],{encoding:'utf8'})
test('catalog entries are unique, documented, self-contained and executable',()=>{
  const {items}=JSON.parse(readFileSync('catalog.json'))
  assert.equal(new Set(items.map(x=>x.id)).size,items.length)
  for(const x of items){
    assert.match(x.id,/^[a-z][a-z0-9-]*$/)
    assert.equal(x.skill,'skills/'+x.id+'/SKILL.md')
    assert.match(x.cli,new RegExp('^skills/'+x.id+'/scripts/[a-z0-9-]+[.]mjs$'))
    for(const f of [x.skill,x.cli,x.guide])assert.ok(existsSync(f),f)
    assert.ok(readFileSync(x.skill,'utf8').split('\n').includes('name: '+x.id))
    assert.deepEqual(JSON.parse(atlas('show',x.id,'--json')),x)
    assert.ok(atlas(x.id,'--help').includes(x.id))
  }
})
test('catalog supports English & Chinese terms',()=>{
  for (const q of ['推文','Twitter','Article','评论'])assert.equal(JSON.parse(atlas('search',q,'--json'))[0].id,'read-x')
  assert.deepEqual(JSON.parse(atlas('search','absenttool','--json')),[])
})
test('extracts IDs losslessly and drops search parameters',()=>{
  for(const value of ['2134778081307173318','https://mobile.twitter.com/user/status/2134778081307173318?s=20',
      'https://x.com/i/web/status/2134778081307173318','https://x.com/i/status/2134778081307173318/photo/1'])
    assert.equal(postId(value),'2134778081307173318')
})
test('rejects other domains and non-status inputs before fetching',async()=>{
  for(const value of ['https://example.org/me/status/42','https://x.com.example.org/user/status/42',
    'https://x.com/user','https://x.com/i/article/42','0','no-id','https://user@x.com/user/status/42'])
    assert.throws(()=>postId(value))
  let hit=false
  await assert.rejects(main(['42','--send'],()=>{hit=true}))
  assert.equal(hit,false)
})
test('only requests the post ID from FxTwitter, preserves zero vs unknown',async()=>{
  const out=JSON.parse(await main(['https://x.com/test/status/42?x=secret','--post','--json'],async(url,opt)=>{
    assert.equal(url,'https://api.fxtwitter.com/2/status/42')
    assert.equal(opt.redirect,'error')
    return response({status})()
  }))
  assert.equal(out.posts[0].metrics.likes,0)
  assert.equal(out.posts[0].metrics.views,null)
})
test('preserves focal item in middle, removes duplicate replies by ID',async()=>{
  const a={...status,id:'41'},b={...status,id:'43'}
  const out=JSON.parse(await main(['42','--json','--replies'],url=>response(url.includes('conversation')?
    {status,replies:[a,status,b,b]}:{status,thread:[a,status]})()))
  assert.deepEqual(out.posts.map(x=>x.id),['41','42'])
  assert.deepEqual(out.replies.map(x=>x.id),['43'])
  assert.equal(out.focalId,'42')
})
test('article uses block and media IDs, leaves a warning for missing embeds',()=>{
  const article={title:'Title',content:{
    blocks:[{type:'header-one',text:'Section'},{type:'unstyled',text:'Read here',entityRanges:[{offset:5,length:4,key:1}]},
      {type:'atomic',entityRanges:[{key:7}]},{type:'atomic'}],
    entityMap:[{key:'7',value:{data:{mediaItems:[{mediaId:'5'}]}}},{key:'1',value:{type:'LINK',data:{url:'https://example.org/'}}}]},
    media_entities:[{media_id:'5',media_info:{original_img_url:'https://example.org/image.png'}}]}
  const result=snapshot({status:{...status,article}})
  assert.equal(result.posts[0].article.missing,1)
  assert.match(markdown(result),/## Section/)
  assert.match(markdown(result),/\[here\]\(https:\/\/example.org\/\)/)
  assert.match(markdown(result),/image.png/)
})
test('handles quotes, strips terminal escape characters, filters unsafe media URLs',()=>{
  const out=snapshot({status:{...status,text:'\x1b[31mHello',quote:{...status,id:'45'},media:{all:[{url:'file:///tmp/a'}]}}})
  assert.equal(out.posts[0].media.length,0)
  assert.equal(out.posts[0].quote.id,'45')
  assert.ok(!markdown(out).includes('\x1b'))
})
test('fails clearly on rate limiting, tombstones, API errors, mismatches and malformed data',async()=>{
  for(const [fn,rx] of [[async()=>({ok:false,status:429}),/429/],[response({status:{type:'tombstone'}}),/unavailable/],
      [response({code:404}),/404/],[response({status:{id:'44'}}),/different/],
      [async()=>({ok:true,json:async()=>{throw Error()}}),/invalid JSON/]])
    await assert.rejects(main(['42'],fn),rx)
})
