import {ensure,budget} from './engine.mjs'
export function profile(endpoint,model,key,sites){
  const u=new URL(endpoint)
  ensure(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash&&
    !sites.some(s=>new URL(s).origin===u.origin),'Use a separate HTTPS model endpoint without credentials, query or fragment.')
  ensure(model.trim()&&key.trim()&&!/[\r\n]/.test(key),'Enter a model and key first.')
  return {url:u.href.replace(/\/+$/,'')+'/chat/completions',model:model.trim(),key:key.trim()}
}
export async function decode(response,onText){
  ensure(response.ok,'Provider refused the request. Check CORS, endpoint, model and key.')
  if(!response.headers.get('content-type')?.includes('text/event-stream'))return (await response.json()).choices[0].message
  const reader=response.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer='',content='',size=0
  const tools=[]
  function consume(line){
    if(!line.startsWith('data:'))return
    const value=line.slice(5).trim()
    if(!value||value==='[DONE]')return
    const d=JSON.parse(value).choices?.[0]?.delta
    if(d?.content){content+=d.content;onText(content)}
    for(const t of d?.tool_calls||[]){
      ensure(Number.isInteger(t.index)&&t.index>=0&&t.index<8,'Tool budget exceeded')
      const call=tools[t.index]??={id:'',type:'function',function:{name:'',arguments:''}}
      call.id+=t.id||''
      call.function.name+=t.function?.name||''
      call.function.arguments+=t.function?.arguments||''
    }
  }
  try{
    while(true){
      const {done,value}=await reader.read()
      if(done)break
      size+=value.length
      ensure(size<=128000,'Provider output too large')
      buffer+=value
      const lines=buffer.split('\n')
      buffer=lines.pop()
      for(const line of lines)consume(line)
    }
    consume(buffer)
  }finally{await reader.cancel()}
  return {role:'assistant',content,...(tools.length?{tool_calls:tools}:{})}
}
export async function completion(p,history,prompt,instructions,tools,run,onText,signal){
  const messages=[{role:'system',content:instructions},...history.slice(-6),{role:'user',content:prompt}]
  const spend=budget(18,120000)
  const seen=new Set()
  for(let step=0;step<9;step++){
    spend()
    const response=await fetch(p.url,{method:'POST',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',
      signal:AbortSignal.any([signal,AbortSignal.timeout(22000)]),
      headers:{'Content-Type':'application/json',Authorization:'Bearer '+p.key},
      body:JSON.stringify({model:p.model,messages,stream:true,tools})})
    const msg=await decode(response,onText)
    if(!msg.tool_calls?.length){
      ensure(typeof msg.content==='string'&&msg.content.length>0,'Empty model reply')
      history.push({role:'user',content:prompt},{role:'assistant',content:msg.content.slice(0,2000)})
      if(history.length>6)history.splice(0,2)
      return msg.content
    }
    messages.push(msg)
    for(const call of msg.tool_calls){
      spend()
      const name=call.function.name
      ensure(!signal.aborted&&tools.some(t=>t.function.name===name),'Unknown tool or cancelled')
      ensure(!seen.has(name),'Repeated tool blocked. Check the activity log.')
      seen.add(name)
      let result
      try{result=await run(name,JSON.parse(call.function.arguments||'{}'))}
      catch(e){result={status:'error',error:e.message}}
      messages.push({role:'tool',name,tool_call_id:call.id,content:JSON.stringify(result)})
    }
  }
  throw Error('Agent step budget exceeded')
}
