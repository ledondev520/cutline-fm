// Separate from the standard public read bridge. Only the configured desk can stage demo sheets.
import config from './config.mjs'
import {book} from './site-actions.js'
import {storeCue} from './engine.mjs'
const origin=new URL(config.urls.desk).origin
if(parent!==window){
  window.addEventListener('message',event=>{
    if(event.origin!==origin||event.source!==parent||event.data?.type!=='cutline.cue.v1'||event.ports.length!==1)return
    const port=event.ports[0]
    try{
      const {op,data}=event.data
      port.postMessage({ok:true,value:storeCue(localStorage,book(),data,op)})
    }catch{port.postMessage({ok:false})}
    port.close()
  })
  parent.postMessage({type:'cutline.ready.v1'},origin)
}
