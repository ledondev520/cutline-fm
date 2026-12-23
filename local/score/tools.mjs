import {actions,primary,schema} from './engine.mjs'
export function asTools(root,role){
  return root.nodes.get(primary[role]).tools.map(name=>{
    const def=actions(role).find(d=>'website_'+d.name===name)
    const peer=Object.keys(root.links).find(k=>root.links[k]===name)
    return {type:'function',function:{
      name:peer||name,
      description:def?def.description+' Effect: '+def.effect:
        peer?'Hand off to the '+peer+' partner site for its public catalog.':root.nodes.get(name).function.description,
      parameters:def?.inputSchema||schema({request:{type:'string',maxLength:480}})
    }}
  })
}
