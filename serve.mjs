import {spawn} from 'node:child_process'

const children=[]
let closing=false
function stop(code=0){
  if(closing)return
  closing=true
  for(const c of children)c.kill()
  process.exitCode=code
}
for(const [i,role] of ['desk','field','score'].entries()){
  const child=spawn(process.execPath,['vendor/serve_site.mjs','local/'+role,'--port',String(8721+i)],{stdio:'inherit'})
  children.push(child)
  child.on('exit',code=>stop(code||0))
}
process.on('SIGINT',()=>stop())
process.on('SIGTERM',()=>stop())
