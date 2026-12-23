import config from './config.mjs'
import {ensure,graph,binding,primary,names,validateBook,payload} from './engine.mjs'
import {ActionBridgeClient} from './runtime/action-transport.js'
const {urls}=config
async function read(url){
  const r=await fetch(url,{redirect:'error',credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(6000)})
  ensure(r.ok&&r.headers.get('content-type')?.includes('application/json'),'Missing JSON contract')
  const text=await r.text()
  ensure(text.length<64000,'Contract too large')
  return JSON.parse(text)
}
export async function load(role,spend,trace){
  const home=role===config.role?'./':urls[role]
  const start=performance.now()
  spend()
  const manifest=await read(home+'agent-manifest.json')
  const net=manifest.networks?.find(n=>n.name===role)
  ensure(net?.hocon==='./'+role+'.network.json'&&net.front_man===primary[role]&&
    manifest.actions?.bridge==='./bridge/action-bridge.html'&&manifest.links==='links.json','Exact named network missing')
  spend();spend()
  const [doc,refs]=await Promise.all([read(home+net.hocon.slice(2)),read(home+'links.json')])
  const links=refs.networks?.[role]
  ensure(links&&Object.keys(links).sort().join()===(role==='desk'?'field,score':''),'Unexpected links')
  for(const [r,url] of Object.entries(links))binding(url,urls[r]+r,manifest.allowed_peers)
  const nodes=graph(doc,manifest,role,links)
  trace(names[role],'manifest + links + '+role+'.network.json','read',start,{front:net.front_man,agents:[...nodes.keys()],links})
  return {manifest,nodes,links}
}
export async function consult(root,role,spend,trace){
  const start=performance.now()
  const base=binding(root.links[role],urls[role]+role,root.manifest.allowed_peers)
  const {nodes}=await load(role,spend,trace)
  const client=new ActionBridgeClient(base+'bridge/action-bridge.html',names[role])
  try{
    spend()
    await client.connect()
    const tools=await client.request('catalog')
    ensure(tools.some(t=>t.name==='catalog'&&t.effect==='read'),'No published catalog action')
    async function invoke(id){
      spend()
      const agent=nodes.get(id)
      if(id!==primary[role]){
        ensure(id==='reviewer'&&agent.tools.includes('website_catalog'),'Cannot read bulletin')
        const book=await client.request('execute',{name:'catalog',args:{},requestId:crypto.randomUUID()})
        return validateBook(book,role)
      }
      ensure(agent.tools.includes('reviewer'),'Missing review agent')
      return invoke('reviewer')
    }
    const book=await invoke(primary[role])
    trace(names[role],primary[role]+' → reviewer → catalog','read',start,book)
    return book
  }finally{client.dispose()}
}
// Isolated, origin-bound MessageChannel for one cue operation, never a key or chat message.
export function sheet(role,op,draft,trace){
  return new Promise((resolve,reject)=>{
    const start=performance.now(),origin=new URL(urls[role]).origin
    const data=payload(draft.plan,role,draft.job)
    const frame=document.createElement('iframe')
    const channel=new MessageChannel()
    frame.hidden=true
    frame.title=names[role]+' cue sheet'
    frame.referrerPolicy='no-referrer'
    frame.src=urls[role]+'cues.html'
    const finish=(value)=>{
      clearTimeout(timer)
      window.removeEventListener('message',ready)
      channel.port1.close()
      frame.remove()
      trace(names[role],op+' cue sheet',value?(op==='inspect'?'read':'write'):'error',start,{data,value})
      if(value)resolve(value)
      else reject(Error('Cue status uncertain. Inspect both sheets before any further write.'))
    }
    function ready(e){
      if(e.source!==frame.contentWindow||e.origin!==origin||e.data?.type!=='cutline.ready.v1')return
      window.removeEventListener('message',ready)
      channel.port1.onmessage=({data})=>finish(data.ok?data.value:null)
      frame.contentWindow.postMessage({type:'cutline.cue.v1',op,data},origin,[channel.port2])
    }
    const timer=setTimeout(()=>finish(null),7000)
    window.addEventListener('message',ready)
    document.body.append(frame)
  })
}
