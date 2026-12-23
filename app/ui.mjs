import {asTools} from './tools.mjs'
import config from './config.mjs'
import {original,names,budget,primary,ensure} from './engine.mjs'
import {load} from './network.mjs'
import {book,changeEdition,bind,registerActions} from './site-actions.js'
import {ActionRegistry,validateData} from './runtime/actions.js'
import {profile,completion} from './provider.mjs'
import {session} from './session.mjs'
import {player,time} from './sound.mjs'
const {role,urls}=config
const isDesk=role==='desk',brand=names[role]
const $=id=>document.getElementById(id)
const el=(tag,text,cls)=>{
  const n=document.createElement(tag)
  if(text!=null)n.textContent=text
  if(cls)n.className=cls
  return n
}
const visible=(id,show)=>$(id).hidden=!show
let root,desk,audio,busy=false,online=null,abort,history=[],counter=0,last
document.title=brand+' · '+(isDesk?'Edit desk':'Rights library')
$('brand').textContent=brand
function trace(site,operation,effect,start,data){
  const row=el('details',null,'evt')
  row.dataset.site=site
  const peer=['field','score'].find(r=>names[r]===site)
  if(isDesk&&peer){
    const lane=$('lane-'+peer)
    for(const event of $('events').querySelectorAll('details[open]'))if(event.dataset.site===site)event.open=false
    lane.dataset.effect=effect
    lane.querySelector('span').textContent=effect.toUpperCase()+' · '+Math.round(performance.now()-start)+' ms'
    lane.onclick=()=>{row.open=!row.open;row.scrollIntoView({block:'nearest'})}
    lane.disabled=false
  }
  const summary=el('summary')
  summary.append(el('strong',effect,effect),el('span',site+' / '+operation),el('small',Math.round(performance.now()-start)+' ms'))
  row.append(summary,el('pre',JSON.stringify(data,null,2)))
  $('events').prepend(row)
  if($('events').children.length>55)$('events').lastChild.remove()
  $('count').textContent=String(++counter).padStart(2,'0')+' EVENTS'
}
function ask(effect,title,purpose,args,label){
  const dialog=$('confirm')
  $('effect').textContent=effect.toUpperCase()+' / HUMAN REVIEW'
  $('heading').textContent=title
  $('purpose').textContent=purpose
  const sheets=args.checks||args
  const writes=Object.entries(sheets).filter(([,v])=>v?.ids)
  $('args').textContent=writes.length?[
    ...(args.checks?[args.action+' at '+args.destination,args.duration+'s  /  '+args.cut.join(' · '),'']:[]),
    ...writes.flatMap(([url,v])=>[url,v.mode+' · '+v.edition+' · '+v.ids.join(' + '),'']),
    'Edit  '+writes[0][1].job
  ].join('\n'):JSON.stringify(args,null,2)
  $('agree').textContent=label
  return new Promise(resolve=>{
    let approved=false
    const start=performance.now()
    dialog.onclose=()=>{
      trace(brand,title+' · '+(approved?'approved':'declined'),effect.toLowerCase(),start,args)
      resolve(approved)
    }
    $('deny').onclick=()=>dialog.close()
    $('agree').onclick=e=>{if(e.isTrusted){approved=true;dialog.close()}}
    dialog.showModal()
    $('heading').focus()
  })
}
function warn(message){
  $('alarm').textContent=message
  visible('alarm',true)
  $('alarm').scrollIntoView({block:'nearest'})
}
function message(text){
  const n=el('div',text)
  $('messages').append(n)
  if($('messages').children.length>12)$('messages').firstChild.remove()
  $('messages').scrollTop=$('messages').scrollHeight
  return n
}
function audition(after,resume=false){
  const plan=desk.state().plan
  const list=after&&plan?.count?plan.clips:original
  $('before').setAttribute('aria-pressed',String(list===original))
  $('after').setAttribute('aria-pressed',String(list!==original))
  if(list!==last){audio(list,undefined,resume);last=list}
  const change=plan?.clips.findIndex((c,i)=>c.id!==original[i].id)??-1
  visible('compare',change>=0)
  if(change>=0)$('compare').onclick=()=>audio(list,list.slice(0,change).reduce((a,c)=>a+c.seconds,0))
}
function refresh(){
  if(!isDesk){
    const b=book()
    $('libraryName').textContent=brand
    $('libraryDesc').textContent=role==='field'?'Recording releases for the Midnight Market tapes. Recall withdraws A5.':'Sync permissions for the Midnight Market score. Recall withdraws B3.'
    $('recall').textContent=b.edition==='Recall'?'Restore standard edition':'Recall '+(role==='field'?'A5':'B3')
    $('records').replaceChildren(el('h2',b.edition+' edition'))
    for(const c of b.clips){
      const line=el('div',null,'cue')
      line.append(el('span',c.id,'time'),el('span',c.id+' · '+c.title),el('span',c.credit),el('span',c.seconds+'s'),el('span',c.uses.join(' + ')||'RECALLED','tag'))
      $('records').append(line)
    }
    const count=Object.keys(localStorage).filter(k=>k.startsWith('cutline.1.'+role+'.')).length
    $('drafts').textContent=count+' saved cue sheet'+(count===1?'':'s')+' in this browser partition.'
    return
  }
  const {plan,books,draft,mode,seconds}=desk.state()
  const phase=draft?.phase,ready=!!plan?.count,locked=phase==='sealed',prepared=phase==='prepared',unknown=phase==='uncertain'
  $('length').value=seconds
  $('channel').value=mode
  for(const id of ['length','channel'])$(id).disabled=!!draft||busy
  $('step').textContent=locked?'DONE':prepared||unknown?'03 / 03':ready?'02 / 03':'01 / 03'
  $('phase').textContent=locked?'Sealed in the air log':unknown?'Check sheet status':prepared?'Ready for sign-off':ready?'A cut that fits':plan?'No exact fit':'Check two libraries'
  $('summary').textContent=locked?'Your cue sheet is saved in this browser. Export it below, or start another cut.':
    unknown?'Inspect both libraries before proceeding. No automatic retry.':
    prepared?'Both libraries saved your cues. Sealing makes this edit permanent in the local log.':
    ready?plan.kept+'s of original sound kept. '+plan.blocked.reduce((a,c)=>a+c.seconds,0)+'s restricted. The new cut runs exactly '+seconds+'s.':
    plan?'One or more alternatives are unavailable. Try 45 seconds or restore the recalled edition.':
    'Field Index owns the recordings. Side B controls the score. Both must clear this cut.'
  $('nodes').replaceChildren()
  for(const key of ['field','score']){
    const found=books[key]||plan
    const n=el('div',null,'node '+key+(found?' ok':''))
    const a=el('a',names[key]+' ↗')
    a.href=urls[key];a.target='_blank';a.rel='noreferrer noopener'
    const changed=plan?.blocked.filter(c=>c.owner===key).map(c=>c.id).join(', ')
    n.append(el('span','','mark'),a,el('small',locked?'Verified':unknown?'Check status':prepared?'Sheet saved':found?(changed?changed+' restricted':'Read complete'):'Awaiting consent'))
    $('nodes').append(n)
  }
  $('next').textContent=locked?'Export sealed edit ↓':unknown?'Inspect sheets':prepared?'Review & seal →':ready?'Prepare cue sheets →':plan?'Check again →':'Check rights →'
  $('next').disabled=busy
  visible('recover',prepared)
  visible('discard',unknown||prepared)
  visible('fresh',locked||(!draft&&(ready||(!plan&&!!(books.field||books.score)))))
  $('fresh').textContent=locked?'Start a new cut':'Recheck rights'
  $('after').disabled=!ready
  audition(ready)
  $('cuts').replaceChildren()
  let s=0
  for(const o of original){
    const c=ready?plan.clips[o.slot]:o
    const changed=o.id!==c.id,banned=plan?.blocked.some(b=>b.id===o.id)
    const line=el('div',null,'cue '+o.owner)
    const from=el('span',o.title,'mark')
    const to=el('span')
    to.append(el(changed?'b':'span',ready?c.title:'—'))
    const status=!plan?'Unchecked':banned?(ready?'Rights swap':'Restricted'):!ready?'Available':changed?'Timing swap':'Original kept'
    line.append(el('span',time(s),'time'),from,to,el('span',c.seconds+'s','duration'),el('span',status,'tag '+(banned?'change':'')))
    s+=c.seconds
    $('cuts').append(line)
  }
  $('impact').textContent=ready?plan.count+' FIT'+(plan.count>1?'S':'')+' / '+plan.kept+'s RETAINED':'06 CUES / ORIGINAL'
  $('result').textContent=locked?'Air log · '+draft.sealedAt:ready?'Maximizes original seconds, then recording quality.':'Compare usage permissions and exact running time.'
  visible('export',ready)
  const ids=Object.keys(localStorage).filter(k=>k.startsWith('cutline.air.'))
  visible('archive',ids.length>0)
  $('history').replaceChildren()
  for(const key of ids){
    const entry=JSON.parse(localStorage.getItem(key))
    const row=el('div',null,'row')
    const name=entry.plan.mode+' · '+entry.plan.seconds+'s · '+entry.sealedAt.slice(0,19).replace('T',' ')+' UTC'
    const button=el('button','Export ↓','text')
    button.onclick=()=>download(entry)
    row.append(el('span',name),button)
    $('history').prepend(row)
  }
}
function download(saved){
  const {plan,draft}=saved?{plan:saved.plan,draft:saved}:desk.state()
  const link=el('a')
  const receipt=draft||{phase:'preview',plan}
  let t=0
  const rundown=plan.clips.map(c=>({in:t,out:t+=c.seconds,id:c.id,credit:c.credit}))
  link.href=URL.createObjectURL(new Blob([JSON.stringify({...receipt,rundown},null,2)],{type:'application/json'}))
  link.download='cutline-'+receipt.phase+'-'+plan.seconds+'.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),5000)
}
async function task(fn){
  if(busy)return
  busy=true
  visible('alarm',false)
  const controls=['next','send','channel','length','discard','fresh','recover','recall','apply']
  for(const id of controls)$(id).disabled=true
  try{await fn()}catch(e){
    const msg=e.name==='AbortError'?'Stopped. Check the activity log.':e.message
    trace(brand,'stopped','error',performance.now(),{message:msg})
    warn(msg)
  }finally{
    busy=false
    for(const id of controls)$(id).disabled=false
    refresh()
  }
}
async function localAction(name,args){
  if(isDesk)return desk.doAction(name)
  if(name==='catalog')return book()
  ensure(name==='edition','Unsupported action')
  if(!await ask('Write','Publish a local bulletin?','Changes which clips are available in this browser.',{destination:urls[role],...args},'Apply edition'))return {status:'cancelled'}
  return changeEdition(args.edition)
}
const registry=new ActionRegistry()
const tools=[]
function setupTools(){
  bind(localAction)
  registerActions({register:d=>registry.register({base:urls[role],network:role},d)})
  tools.push(...asTools(root,role))
}
async function run(name,args={}){
  const start=performance.now()
  const tool=tools.find(t=>t.function.name===name)
  ensure(tool,'Unknown tool')
  validateData(tool.function.parameters,args)
  if(Object.hasOwn(root.links,name))return desk.check([name])
  if(name==='reviewer'){
    const read=root.nodes.get(name).tools[0]
    const data=await run(read)
    trace(brand,'reviewer → '+read,'read',start,data)
    return data
  }
  const entry=[...registry.entries.values()].find(d=>'website_'+d.name===name)
  ensure(entry,'No such action')
  const answer=await entry.execute(args,{})
  trace(brand,name,entry.effect,start,answer)
  return answer
}
async function localChat(q){
  if(!isDesk){
    if(/recall|restore/i.test(q))return (await run('website_edition',{edition:/restore/i.test(q)?'Standard':'Recall'})).status||'Bulletin updated.'
    const b=await run('reviewer',{request:q})
    return b.clips.map(c=>c.id+' '+c.title+' · '+(c.uses.join(' + ')||'withdrawn')).join(' / ')
  }
  let action
  if(/seal|lock/i.test(q))action='seal'
  else if(/prepare|save/i.test(q))action='prepare'
  else if(/check|consult|read both/i.test(q))action='check'
  const result=action==='check'?await desk.check():action?await run('website_'+action):await run('reviewer',{request:q})
  if(result.status==='cancelled')return 'Declined. No action taken.'
  const s=desk.summary()
  if(!s.proposed)return 'Six cues, 60 seconds. Choose Check rights to ask the recording and music libraries about the '+s.mode+' cut.'
  if(!s.cleared)return 'No exact fit. Try another length or restore a withdrawn clip.'
  return s.mode+' · '+s.seconds+'s · '+s.phase+'. '+s.kept+'s retained. '+s.proposed.filter((c,i)=>original[i].id!==c.id).map(c=>original[c.slot].title+' → '+c.title).join(' / ')
}
function reset(){
  abort?.abort()
  online=null;history=[]
  $('key').value=''
  $('messages').replaceChildren()
  $('mode').textContent='Local agent'
  $('agentStatus').textContent='NO KEY NEEDED'
}
function connect(){
  $('providerLink').onclick=()=>{$('advanced').open=true;$('endpoint').focus()}
  $('clear').onclick=reset
  for(const id of ['endpoint','model'])$(id).oninput=reset
  $('key').oninput=()=>{if(online){const key=$('key').value;reset();$('key').value=key}}
  $('apply').onclick=()=>{
    try{
      const p=profile($('endpoint').value,$('model').value,$('key').value,Object.values(urls))
      reset();online=p
      $('mode').textContent='Provider active'
      $('agentStatus').textContent='BYOK'
      message('Send will contact '+p.url+' using '+p.model+'.')
    }catch{reset();warn('Check the HTTPS endpoint, model and key. Use a separate inference provider.')}
  }
  $('chat').onsubmit=e=>{
    e.preventDefault()
    const q=$('question').value.trim()
    if(busy||!q)return
    $('question').value=''
    message(q)
    task(async()=>{
      const out=message('Working…')
      try{
        abort=new AbortController()
        out.textContent=online?await completion(online,history,q,root.nodes.get(primary[role]).instructions,tools,run,
          s=>out.textContent=s,abort.signal):await localChat(q)
      }catch(e){out.textContent='Stopped. Check network activity.';throw e}
      finally{$('messages').scrollTop=$('messages').scrollHeight}
    })
  }
}
async function init(){
  root=await load(role,budget(),trace)
  visible('desk',isDesk);visible('library',!isDesk)
  setupTools()
  if(isDesk){
    visible('map',true)
    for(const r of ['field','score']){
      const lane=$('lane-'+r)
      lane.disabled=true
      lane.title='Expand latest call'
      lane.querySelector('span').textContent='NO CONTACT'
    }
    audio=player()
    desk=session(root,ask,trace,refresh)
    $('before').onclick=()=>audition(false,true)
    $('after').onclick=()=>audition(true,true)
    $('length').onchange=$('channel').onchange=()=>desk.choose($('channel').value,Number($('length').value))
    $('next').onclick=()=>task(async()=>{
      const {draft,plan}=desk.state()
      if(draft?.phase==='sealed')return download()
      if(draft?.phase==='uncertain')return desk.doAction('inspect')
      if(draft?.phase==='prepared')return run('website_seal')
      if(plan?.count)return run('website_prepare')
      return desk.check()
    })
    $('recover').onclick=()=>task(()=>desk.doAction('inspect'))
    $('discard').onclick=()=>task(()=>desk.doAction('release'))
    $('fresh').onclick=()=>task(()=>desk.state().draft?desk.doAction('fresh'):desk.check())
    $('export').onclick=()=>download()
    message('Try “Check both libraries”, “Prepare sheets” or “Seal this edit”. Each step asks you first.')
  }else{
    $('question').placeholder='Which recordings are FM only?'
    $('recall').onclick=()=>task(()=>run('website_edition',{edition:book().edition==='Recall'?'Standard':'Recall'}))
    window.addEventListener('storage',refresh)
    message('Ask about the catalog or say “Recall” to withdraw a substitute from new edits.')
  }
  connect()
  refresh()
}
init().catch(e=>warn('Desk unavailable. '+e.message+' Reload after checking the contract.'))
