#!/usr/bin/env node
import {readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'

const root = new URL('../', import.meta.url)
const {items} = JSON.parse(readFileSync(new URL('catalog.json',root),'utf8'))
const [cmd,...args] = process.argv.slice(2)
const usage = `Agent Atlas
  agent-atlas list [--json]
  agent-atlas search <keyword> [--json]
  agent-atlas show <tool> [--json]
  agent-atlas read-x <post URL or ID> [--post] [--replies] [--json]
  agent-atlas <tool> --help`
function fail(message) {
  console.error(message)
  process.exit(1)
}
if (!cmd || ['-h','--help'].includes(cmd)) {
  console.log(usage)
} else if (['list','search','show'].includes(cmd)) {
  const terms=args.filter(t=>t!=='--json')
  if ((cmd==='list' && terms.length) || (cmd==='show' && terms.length!==1) ||
      (cmd==='search' && !terms.length)) fail(usage)
  const hits=items.filter(t=>{
    if (cmd==='show') return t.id===terms[0]
    const text=[t.id,t.title,t.titleZh,t.category,...t.keywords].join(' ').toLowerCase()
    return terms.every(q=>text.includes(q.toLowerCase()))
  })
  if (cmd==='show' && !hits.length) fail('Unknown tool. Run agent-atlas list.')
  if (args.includes('--json')) console.log(JSON.stringify(cmd==='show'?hits[0]:hits,null,2))
  else if (!hits.length) console.log('No matching tools.')
  else for (const t of hits) {
    console.log(t.id+'   '+t.title+' / '+t.titleZh)
    if (cmd==='show') console.log([t.runtime,t.input,t.limits,'Skill: '+t.skill,'Guide: '+t.guide,
      'Try: agent-atlas '+t.example.join(' ')].join('\n'))
  }
} else {
  const item=items.find(t=>t.id===cmd)
  if (!item) fail('Unknown tool. Run agent-atlas list.')
  const {fileURLToPath}=await import('node:url')
  const child=spawnSync(process.execPath,[fileURLToPath(new URL(item.cli,root)),...args],{stdio:'inherit'})
  if (child.error) fail(child.error.message)
  process.exitCode=child.status ?? 1
}
