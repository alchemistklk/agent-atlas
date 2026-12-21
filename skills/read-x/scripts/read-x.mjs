#!/usr/bin/env node
import {realpathSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const usage = `read-x <public X/Twitter status URL or post ID> [--post] [--replies] [--json]
Default: Markdown, including any thread returned by FxTwitter.
--post      Fetch just the linked post (also works for X Articles).
--replies   Also read one page of replies, excluding posts already shown.
--json      Output a structured snapshot. Use > file.json to save it.
No credentials required. Only the post ID is sent to api.fxtwitter.com.`
const hosts = new Set(['x.com','www.x.com','mobile.x.com','twitter.com','www.twitter.com',
  'mobile.twitter.com','fxtwitter.com','fixupx.com'])
const clean = v => String(v ?? '').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g,'')
const link = v => {
  try {
    const u = new URL(v)
    if (u.protocol === 'https:' && !u.username && !u.password)
      return u.href.replaceAll('(', '%28').replaceAll(')', '%29')
  } catch {}
  return ''
}
export function postId(input) {
  if (/^[1-9]\d{0,19}$/.test(input)) return input
  const url = URL.canParse(input) && new URL(input)
  if (url && ['https:', 'http:'].includes(url.protocol) && !url.port && !url.username &&
      !url.password && hosts.has(url.hostname)) {
    const m = url.pathname.match(/^\/(?:[\w]{1,15}|i\/web)\/status(?:es)?\/([1-9]\d{0,19})(?:\/(?:photo|video)\/\d+)?\/?$/)
    if (m) return m[1]
  }
  throw new Error('Expected an X post link such as https://x.com/user/status/123 or its numeric ID.')
}

export async function get(kind,id,request=fetch) {
  if (!['thread','conversation','status'].includes(kind) || !/^[1-9]\d{0,19}$/.test(id))
    throw new Error('Invalid endpoint or post ID.')
  let res, data
  try {
    res = await request('https://api.fxtwitter.com/2/'+kind+'/'+id, {
      signal:AbortSignal.timeout(20000), redirect:'error', headers:{accept:'application/json','user-agent':'read-x/0.1'}
    })
    if (res.ok) data=await res.json()
  } catch (e) {
    throw new Error(e.name==='TimeoutError' ? 'FxTwitter timed out. Try later.' :
      'FxTwitter request failed or returned invalid JSON. Check your connection and try later.')
  }
  const code = res.ok ? data?.code : res.status
  if (code===429) throw new Error('FxTwitter rate limited this IP (429). Wait and try later.')
  if (code!==200 || data?.status?.type==='tombstone' || !data?.status?.id)
    throw new Error('Post unavailable via FxTwitter ('+String(Number(code))+'). Check the public link.')
  if (String(data.status.id)!==id) throw new Error('FxTwitter returned a different post ID.')
  return data
}

function article(a) {
  if (!a) return null
  const blocks=a.content?.blocks
  if (!Array.isArray(blocks) || !blocks.length)
    return {title:clean(a.title),markdown:'',blocks:0,missing:1}
  const dict=a.content.entityMap ?? {}
  const entities=new Map(Array.isArray(dict) ? dict.map(e=>[String(e.key), e.value]) : Object.entries(dict))
  const media=new Map((a.media_entities ?? []).map(m=>[String(m.media_id),link(m.media_info?.original_img_url)]))
  const lines=[]
  let missing=0
  for (const b of blocks) {
    let t=clean(b.text)
    const spans=(b.entityRanges ?? []).map(r=>({...r,entity:entities.get(String(r.key))}))
    if (b.type==='atomic') {
      const urls=spans.flatMap(r=>r.entity?.data?.mediaItems ?? []).map(m=>media.get(String(m.mediaId))).filter(Boolean)
      if (urls.length) lines.push(...urls.map(u=>'[Article media]('+u+')'))
      else {missing++;lines.push(t.trim() || '[See original for embedded content]')}
      continue
    }
    for (const r of spans.reverse()) {
      if (r.entity?.type!=='LINK') continue
      const url=link(r.entity.data?.url)
      const end=r.offset+r.length
      if (url && r.offset>=0 && end<=t.length)
        t=t.slice(0,r.offset)+'['+t.slice(r.offset,end)+']('+url+')'+t.slice(end)
    }
    const prefix={'header-one':'## ','header-two':'### ','header-three':'#### ',
      'unordered-list-item':'- ','ordered-list-item':'1. ','blockquote':'> '}[b.type] ?? ''
    lines.push(b.type==='code-block'?'    '+t:prefix+t)
  }
  return {title:clean(a.title),markdown:lines.join('\n\n'),blocks:blocks.length,missing}
}

function normalize(s,quoted=false) {
  const handle=clean(s.author?.screen_name)
  const metrics=Object.fromEntries(['views','likes','reposts','replies','bookmarks','quotes']
    .map(k=>[k,Number.isFinite(s[k]) ? s[k] : null]))
  const media=(s.media?.all ?? []).map(m=>({type:clean(m.type),url:link(m.url),alt:clean(m.altText ?? m.alt_text)})).filter(m=>m.url)
  return {id:String(s.id),url:'https://x.com/'+(/^[\w]{1,15}$/.test(handle)?handle:'i')+'/status/'+s.id,
    author:handle,createdAt:clean(s.created_at),text:clean(s.text),article:article(s.article),metrics,media,
    quote:!quoted && s.quote?.id && s.quote.type!=='tombstone'?normalize(s.quote,true):null}
}

export function snapshot(data,conversation=null) {
  const focal=data.status
  const seen=new Set()
  const notes=[]
  function unique(items) {
    const out=[]
    for (const s of items) {
      if (!s?.id || s.type==='tombstone') {notes.push('Unavailable item omitted.');continue}
      const key=String(s.id)
      if (seen.has(key)) continue
      seen.add(key)
      const post=normalize(key===String(focal.id)?focal:s)
      if (post.article?.missing) notes.push('Article contains unavailable blocks. Check the original.')
      out.push(post)
    }
    return out
  }
  const posts=unique([...(data.thread ?? []),focal])
  const replies=unique(conversation?.replies ?? [])
  if (conversation) notes.push('One page of replies only. Posts already shown are excluded.')
  return {source:'FxTwitter',fetchedAt:new Date().toISOString(),focalId:String(focal.id),posts,replies,notes:[...new Set(notes)]}
}

export function markdown(result) {
  function render(p) {
    const metrics=Object.entries(p.metrics).filter(([,v])=>v!==null).map(([k,v])=>k+' '+v).join(' · ')
    const parts=['## [@'+p.author+']('+p.url+')',p.createdAt,metrics,p.text]
    if (p.article) parts.push('# '+p.article.title,p.article.markdown)
    if (p.quote) parts.push('> [@'+p.quote.author+']('+p.quote.url+') '+p.quote.text.replaceAll('\n','\n> '))
    for (const m of p.media) parts.push('['+(m.type||'media')+']('+m.url+')'+(m.alt?' — '+m.alt:''))
    return parts.filter(Boolean).join('\n\n')
  }
  const parts=['Via FxTwitter · '+result.fetchedAt,...result.notes,...result.posts.map(render)]
  if (result.replies.length) parts.push('# Replies',...result.replies.map(render))
  return parts.join('\n\n')
}

export async function main(args,request=fetch) {
  if (args.includes('--help') || args.includes('-h')) return usage
  const flags=new Set(args.filter(t=>t.startsWith('-')))
  const inputs=args.filter(t=>!t.startsWith('-'))
  if (inputs.length!==1 || [...flags].some(x=>!['--json','--replies','--post'].includes(x)))
    throw new Error(usage)
  const id=postId(inputs[0])
  const thread=await get(flags.has('--post')?'status':'thread',id,request)
  const replies=flags.has('--replies')?await get('conversation',id,request):null
  const out=snapshot(thread,replies)
  return flags.has('--json') ? JSON.stringify(out,null,2) : markdown(out)
}
if (process.argv[1] && realpathSync(process.argv[1])===fileURLToPath(import.meta.url)) {
  process.stdout.on('error',e=>{if(e.code==='EPIPE') process.exit(0); throw e})
  main(process.argv.slice(2)).then(text=>console.log(text)).catch(e=>{
    console.error('read-x: '+e.message)
    process.exitCode=1
  })
}
