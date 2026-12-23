// Entirely fictional field recordings and score cards. No third-party audio.
import {names} from './app/engine.mjs'
const both=['FM','Podcast']
export const sources={
  field:[
    ['A1','First train',8,0],['A2','Market calls',12,2,['FM']],['A3','Rain on steel',16,3],
    ['A4','Signal bell',5,0],['A5','Night stalls',12,2],['A6','Footsteps',7,2],
    ['A7','Roof drops',8,3],['A8','Wind chime',5,2],['A9','Steel hum',6,3],
    ['A10','Gate opens',4,0],['A11','Night shift',10,3],['A12','Shutters',9,2]
  ],
  score:[
    ['B1','Crossfade',10,1,['FM']],['B2','Last light',10,4],['B3','Glass keys',10,1],
    ['B4','Brass loop',6,1],['B5','Soft landing',5,4],['B6','Tail note',4,4],
    ['B7','Tape drone',7,1],['B8','Air cut',9,4],['B9','Short wave',5,1]
  ]
}
export function clips(role){
  return sources[role].map(([id,title,seconds,slot,uses=both],i)=>({
    id,title,seconds,slot,owner:role,uses,quality:100-i,credit:names[role]+' / '+id
  }))
}
