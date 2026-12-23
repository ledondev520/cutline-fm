import config from './config.mjs'
import {actions,ensure} from './engine.mjs'
const {role,urls,clips}=config
const key='cutline.edition.'+role
export function book(){
  const edition=localStorage.getItem(key)||'Standard'
  return {owner:role,edition,clips:clips.map(c=>edition==='Recall'&&['A5','B3'].includes(c.id)?{...c,uses:[]}:c)}
}
export function changeEdition(edition){
  ensure(role!=='desk'&&['Standard','Recall'].includes(edition),'Bad edition')
  localStorage.setItem(key,edition)
  ensure(book().edition===edition,'Check the bulletin before retrying')
  return book()
}
export function registerBridge(registry){
  registry.register({...actions(role)[0],availability:'bridge',callerOrigins:[new URL(urls.desk).origin],execute:book})
}
let dispatch
export function bind(fn){dispatch=fn}
export function registerActions(registry){
  for(const def of actions(role)){
    registry.register({...def,execute:args=>dispatch(def.name,args)})
  }
}
