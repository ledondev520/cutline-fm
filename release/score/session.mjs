import {solve,ensure,seal,payload,names,budget,original} from './engine.mjs'
import {consult,sheet} from './network.mjs'
import config from './config.mjs'
const partners=['field','score']
const current='cutline.working.1'
export function session(root,ask,trace,refresh,transport={consult,sheet}){
  let books={},draft,plan,mode='Podcast',seconds=60
  const read=()=>JSON.parse(localStorage.getItem(current)||'null')
  const restore=()=>{
    draft=read()
    if(draft){plan=draft.plan;mode=plan.mode;seconds=plan.seconds}
  }
  restore()
  function save(value){
    localStorage.setItem(current,JSON.stringify(value))
    restore()
    refresh()
  }
  function exclusive(fn){
    ensure(navigator.locks,'Use a secure browser with Web Locks.')
    return navigator.locks.request('cutline.edit',{ifAvailable:true},async lock=>{
      ensure(lock,'Another tab is editing this cut.')
      ensure(JSON.stringify(read()||null)===JSON.stringify(draft||null),'Edit changed in another tab. Reload.')
      return fn()
    })
  }
  function choose(m,s){
    ensure(!draft,'Finish the active edit first')
    mode=m;seconds=s
    plan=books.field&&books.score?solve(books,mode,seconds):null
    refresh()
  }
  function summary(){
    return {mode,seconds,phase:draft?.phase||'editing',cleared:plan?.count>0,original,
      proposed:plan?.clips,blocked:plan?.blocked.map(c=>c.id),kept:plan?.kept,alternatives:plan?.count}
  }
  const destinations=roles=>Object.fromEntries(roles.map(r=>[names[r],config.urls[r]]))
  async function check(roles=partners){
    ensure(!draft,'Finish the active edit first')
    if(!await ask('Read','Contact '+roles.map(r=>names[r]).join(' and ')+'?',
      'Load each named network and its public catalog once. No chat, key or edit leaves this desk.',destinations(roles),'Allow read'))return {status:'cancelled'}
    const spend=budget()
    for(const r of roles)delete books[r]
    choose(mode,seconds)
    const results=await Promise.allSettled(roles.map(async r=>{books[r]=await transport.consult(root,r,spend,trace)}))
    choose(mode,seconds)
    const failure=results.find(r=>r.status==='rejected')
    if(failure)throw failure.reason
    if(plan)trace('Cutline FM','producer → reviewer → timed cut','read',performance.now(),summary())
    return {status:'succeeded',bulletins:roles.map(r=>books[r]),edit:summary()}
  }
  const args=(d)=>Object.fromEntries(partners.map(r=>[config.urls[r],payload(d.plan,r,d.job)]))
  async function both(op){
    const results=await Promise.allSettled(partners.map(r=>transport.sheet(r,op,draft,trace)))
    ensure(results.every(x=>x.status==='fulfilled'),'Outcome unknown. Inspect both sheets before any further write.')
    return Object.fromEntries(partners.map((r,i)=>[r,results[i].value]))
  }
  async function doAction(action){
    if(action==='rundown')return summary()
    return exclusive(async()=>{
      if(action==='prepare'){
        ensure(!draft&&plan?.count,'Check both libraries for a complete cut first')
        const candidate={job:crypto.randomUUID(),plan,phase:'uncertain'}
        if(!await ask('Write','Save two cue sheets?','Write a reversible draft in each library’s browser storage. Inspect the responses before locking.',args(candidate),'Save sheets'))return {status:'cancelled'}
        save(candidate)
        const results=await both('save')
        ensure(partners.every(r=>results[r].state==='saved'&&results[r].current),'Check the status of both sheets.')
        save({...draft,phase:'prepared'})
      }else if(action==='seal'){
        ensure(draft?.phase==='prepared','Prepare two cue sheets before sealing.')
        const ok=await ask('Irreversible','Seal this cut?',
          'Recheck both saved sheets, then append one permanent entry to the local air log. This app cannot undo it. Nothing goes on air.',
          {destination:config.urls.desk,action:'seal',duration:seconds,checks:args(draft),cut:plan.clips.map(c=>c.id)},'Approve & seal')
        if(!ok)return {status:'cancelled'}
        const proofs=await both('inspect')
        if(!partners.every(r=>proofs[r].current&&proofs[r].state==='saved'))save({...draft,phase:'uncertain'})
        const result=seal(localStorage,draft,proofs,ok)
        save(result)
        trace('Cutline FM','seal · air log verified','irreversible',performance.now(),result)
      }else if(action==='inspect'||action==='release'){
        ensure(draft&&draft.phase!=='sealed','No open draft')
        const log=localStorage.getItem('cutline.air.'+draft.job)
        if(log){save(JSON.parse(log));return summary()}
        const release=action==='release'
        if(!await ask(release?'Write':'Read',release?'Discard these drafts?':'Inspect both sheets?',
          release?'Remove only the matching draft on each site. Sealed entries stay in the air log.':'Compare saved cues and current editions. No write will be retried.',
          args(draft),release?'Discard drafts':'Allow read'))return {status:'cancelled'}
        const proofs=await both(action)
        if(partners.every(r=>proofs[r].state==='absent')){
          books={};plan=null;save(null)
        }else if(partners.every(r=>proofs[r].state==='saved'&&proofs[r].current))save({...draft,phase:'prepared'})
        else{
          save({...draft,phase:'uncertain'})
          throw Error('Incomplete or recalled sheets. Discard the drafts and check rights again.')
        }
      }else if(action==='fresh'){
        ensure(draft?.phase==='sealed','Only a sealed edit can be archived')
        books={};plan=null;save(null)
      }else throw Error('Unknown tool')
      return {status:'succeeded',edit:summary()}
    })
  }
  return {check,choose,summary,doAction,state:()=>({books,plan,draft,seconds,mode})}
}
