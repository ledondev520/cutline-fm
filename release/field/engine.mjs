// Mandatory closing ident. The other five beats retain their original narrative order.
export const original = [
  ['A1','First train',8,'field'],['B1','Crossfade',10,'score'],['A2','Market calls',12,'field'],
  ['A3','Rain on steel',16,'field'],['B2','Last light',10,'score'],['ID','Station ID',4,'desk']
].map(([id,title,seconds,owner],slot)=>({id,title,seconds,owner,slot}))
export const modes = ['Podcast','FM','Both']
export const lengths = [60,45,30]
export const primary = {desk:'producer',field:'archivist',score:'composer'}
export const names = {desk:'Cutline FM',field:'Field Index',score:'Side B'}
export const schema = (properties={})=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false})
export const actions = role => (role==='desk' ? [
  ['rundown','read','Read the local rundown, target and approval state.'],
  ['prepare','write','Save proposed cue sheets on both partner sites after human review.'],
  ['seal','irreversible','Lock one prepared edit into this browser’s air log after explicit approval.']
] : [
  ['catalog','read','Read public clip durations, allowed uses and attribution.'],
  ['edition','write','Switch the active fictional license bulletin on this site.',schema({edition:{type:'string',enum:['Standard','Recall']}})]
]).map(([name,effect,description,inputSchema=schema()])=>({name,effect,description,inputSchema}))

export function ensure(ok,message){if(!ok)throw Error(message)}
export function graph(doc,manifest,role,links) {
  const entry=manifest.networks?.find(n=>n.name===role)
  ensure(entry?.front_man===primary[role] && doc.metadata?.name===role && doc.metadata.front_man===entry.front_man,'Wrong network or front agent')
  const list=doc.tools.filter(t=>!t.toolbox)
  const adapters=doc.tools.filter(t=>t.toolbox)
  ensure(adapters.length===actions(role).length&&actions(role).every(a=>adapters.some(t=>t.name==='website_'+a.name&&t.toolbox===t.name&&Object.keys(t).length===2)),'Invalid toolbox')
  ensure(Array.isArray(list)&&list.length===2 && new Set(list.map(t=>t.name)).size===list.length,'Invalid or duplicate agents')
  const nodes=new Map(list.map(t=>[t.name,t]))
  const checks=actions(role).map(a=>'website_'+a.name)
  const seen=new Set()
  function visit(id,path=[]){
    ensure(!path.includes(id),'Composition cycle')
    ensure(path.length<3,'Depth budget exceeded')
    const agent=nodes.get(id)
    ensure(agent && typeof agent.instructions==='string' && agent.instructions && agent.function?.description &&
      Array.isArray(agent.tools) && !agent.class && !agent.toolbox && !agent.code && !agent.url,'Unsupported agent or executable')
    seen.add(id)
    for(const ref of agent.tools){
      if(nodes.has(ref))visit(ref,[...path,id])
      else ensure(checks.includes(ref)||Object.values(links).includes(ref),'Undeclared tool or denied origin')
    }
  }
  visit(entry.front_man)
  ensure(seen.size===2 && nodes.has('reviewer') && checks.every(x=>nodes.get(entry.front_man).tools.includes(x)) &&
    nodes.get('reviewer').tools.includes(checks[0]),'Incomplete graph')
  ensure(Object.values(links).every(url=>nodes.get(entry.front_man).tools.includes(url)),'Missing partner')
  return nodes
}
export function binding(url,expected,allowed) {
  const target=new URL(url)
  ensure(url===expected && allowed.includes(target.origin) && !target.username && !target.password &&
    (target.protocol==='https:' || (target.protocol==='http:' && target.hostname==='127.0.0.1')),'Denied origin or network')
  return new URL('./',url).href
}
export function budget(max=32,ms=45000){
  const start=Date.now()
  return ()=>ensure(--max>=0&&Date.now()-start<=ms,'Execution budget exceeded')
}
export function validateBook(book,owner){
  ensure(['Standard','Recall'].includes(book?.edition)&&book.owner===owner&&Array.isArray(book.clips)&&book.clips.length<=24,'Bad bulletin')
  const ids=new Set()
  for(const c of book.clips){
    ensure(c&&/^[AB][0-9]{1,2}$/.test(c.id)&&!ids.has(c.id)&&c.owner===owner&&original[c.slot]?.owner===owner&&
      Number.isInteger(c.slot)&&Number.isInteger(c.seconds)&&c.seconds>0&&c.seconds<=30&&
      Number.isInteger(c.quality)&&c.quality>=0&&c.quality<=100&&typeof c.title==='string'&&c.title.length<=36&&
      typeof c.credit==='string'&&c.credit.length<=45&&Array.isArray(c.uses)&&c.uses.every(m=>m==='FM'||m==='Podcast'),'Bad clip record')
    const ref=original.find(x=>x.id===c.id)
    ensure(!ref||(ref.slot===c.slot&&ref.seconds===c.seconds&&ref.title===c.title),'Source clip changed')
    ids.add(c.id)
  }
  ensure(original.filter(x=>x.owner===owner).every(x=>ids.has(x.id)),'Missing original')
  return book
}
export const permitted=(c,mode)=>mode==='Both'?['FM','Podcast'].every(x=>c.uses.includes(x)):c.uses.includes(mode)
export function solve(books,mode,seconds){
  ensure(modes.includes(mode)&&lengths.includes(seconds),'Unknown brief')
  const all=['field','score'].flatMap(role=>validateBook(books[role],role).clips)
  const blocked=all.filter(c=>original[c.slot].id===c.id&&!permitted(c,mode))
  // Dynamic programming by duration. Preserve the most original seconds, then maximize fidelity.
  let pool=new Map([[0,{clips:[],kept:0,quality:0,count:1}]])
  for(const cue of original){
    const options=cue.owner==='desk'?[{...cue,credit:'Cutline FM',uses:['FM','Podcast'],quality:100}]:
      all.filter(c=>c.slot===cue.slot&&permitted(c,mode))
    const next=new Map()
    for(const [t,p] of pool)for(const c of options){
      const end=t+c.seconds
      if(end>seconds)continue
      const q={clips:[...p.clips,c],kept:p.kept+(c.id===cue.id?c.seconds:0),quality:p.quality+c.quality,count:p.count}
      const old=next.get(end)
      if(old){
        const best=(old.kept>q.kept||old.kept===q.kept&&old.quality>=q.quality)?old:q
        next.set(end,{...best,count:old.count+q.count})
      }else next.set(end,q)
    }
    pool=next
  }
  const win=pool.get(seconds)
  return {mode,seconds,blocked,editions:{field:books.field.edition,score:books.score.edition},...(win||{clips:[],count:0,kept:0})}
}
export function payload(plan,role,job){
  return {job,mode:plan.mode,edition:plan.editions[role],ids:plan.clips.filter(c=>c.owner===role).map(c=>c.id)}
}
export function storeCue(storage,book,data,op){
  ensure(['save','inspect','release'].includes(op)&&/^[a-f0-9-]{36}$/.test(data.job)&&modes.includes(data.mode)&&
    Object.keys(data).sort().join()==='edition,ids,job,mode'&&Array.isArray(data.ids),'Bad cue sheet')
  const key='cutline.1.'+book.owner+'.'+data.job
  const raw=JSON.stringify(data),before=storage.getItem(key)
  if(op==='save'){
    ensure(data.edition===book.edition,'Bulletin changed. Check rights again.')
    const slots=original.filter(c=>c.owner===book.owner)
    ensure(data.ids.length===slots.length&&data.ids.every((id,i)=>book.clips.some(c=>c.id===id&&c.slot===slots[i].slot&&permitted(c,data.mode))),'Clip unavailable')
    ensure(before===null||before===raw,'Different draft exists')
    storage.setItem(key,raw)
  }else if(op==='release' && before===raw)storage.removeItem(key)
  const saved=storage.getItem(key)
  return {state:saved===raw?'saved':saved===null?'absent':'conflict',current:book.edition===data.edition}
}
export function seal(storage,draft,proofs,human){
  ensure(human===true,'Human approval required')
  ensure(draft?.phase==='prepared'&&draft.plan?.count>0&&draft.job,'Prepare both sheets first')
  ensure(['field','score'].every(r=>proofs[r]?.state==='saved'&&proofs[r].current),'Missing or stale cue sheet')
  const key='cutline.air.'+draft.job
  ensure(storage.getItem(key)===null,'Already sealed. Read the air log.')
  const receipt={...draft,phase:'sealed',sealedAt:new Date().toISOString()}
  storage.setItem(key,JSON.stringify(receipt))
  ensure(storage.getItem(key)===JSON.stringify(receipt),'Outcome unknown. Read the air log.')
  return receipt
}
