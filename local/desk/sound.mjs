// Deterministic instrument and field textures. Waveform peaks come from the audible samples.
const $=id=>document.getElementById(id)
const rate=16000
export const time=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0')
export function render(clips){
  const samples=new Float32Array(clips.reduce((n,c)=>n+c.seconds,0)*rate)
  let offset=0
  for(const c of clips){
    let seed=c.id.charCodeAt(0)*31+c.id.charCodeAt(1),low=0
    const n=Number(c.id.slice(1))||3
    const base=[110,130.81,146.83,164.81,196,220,261.63][n%7]
    for(let i=0;i<rate*c.seconds;i++){
      const t=i/rate,beat=t*(2+n%3*.25),u=beat%1
      const pitch=base*[1,1.5,2,1.1892,1.5,2.3784,2,1.5][Math.floor(beat)%8]
      seed=(1664525*seed+1013904223)>>>0
      const noise=seed/2147483648-1
      low=.95*low+.05*noise
      const sin=f=>Math.sin(t*6.2831853*f)
      const bell=(sin(pitch)+.35*sin(pitch*2)+.15*sin(pitch*3))*Math.exp(-3*u)*Math.min(1,u*50)
      const field=low*(1.1+.6*sin(.35))+.095*noise*(1+sin(.7))+.12*sin(55+2*n)*(.5+.5*sin(.2))
      const y=c.owner==='field'?field+.15*bell:.32*bell+.105*sin(base/2)*(.8+.2*sin(2))+.045*sin(base*1.5)
      samples[offset++]=y*Math.min(1,t*7,(c.seconds-t)*7)
    }
  }
  return samples
}
export function player(){
  let audio,source,stamp,offset=0,clips,samples,total,frame
  const pos=()=>source?audio.currentTime-stamp:offset
  function update(){
    const t=pos()
    $('head').style.left=Math.min(100,100*t/total)+'%'
    $('clock').innerHTML=time(t)+' <small>/ '+time(total)+'</small>'
    $('seek').value=t
    $('play').setAttribute('aria-label',source?'Pause preview':'Play preview')
    $('play').querySelector('path').setAttribute('d',source?'M6 4h4v16H6z M14 4h4v16h-4z':'M6 3L21 12L6 21Z')
    cancelAnimationFrame(frame)
    if(source)frame=requestAnimationFrame(update)
  }
  function stop(){
    if(source){offset=pos();source.onended=null;source.stop();source=null}
  }
  function play(){
    audio??=new AudioContext()
    audio.resume()
    const buf=audio.createBuffer(1,samples.length,rate)
    buf.copyToChannel(samples,0)
    source=audio.createBufferSource()
    source.buffer=buf
    source.connect(audio.destination)
    if(offset>=total)offset=0
    stamp=audio.currentTime-offset
    source.onended=()=>{source=null;offset=0;update()}
    source.start(0,offset)
  }
  $('play').onclick=()=>{if(source)stop();else play();update()}
  $('seek').oninput=()=>{stop();offset=Number($('seek').value);update()}
  function draw(){
    if(!clips)return
    const cv=$('wave'),w=cv.clientWidth,h=cv.clientHeight
    if(!w||!h)return
    cv.width=w*2;cv.height=h*2
    const ctx=cv.getContext('2d')
    ctx.scale(2,2)
    let t=0
    for(const c of clips){
      ctx.fillStyle={field:'#80d5be',score:'#ff915f',desk:'#d5caef'}[c.owner]
      for(let x=t*w/total+2;x<(t+c.seconds)*w/total-2;x+=3){
        let peak=0
        for(let i=Math.floor(x/w*samples.length);i<(x+3)/w*samples.length;i+=9)peak=Math.max(peak,Math.abs(samples[i]||0))
        const size=Math.min(h*.34,h*.53*peak)
        ctx.fillRect(x,h*.54-size,2,size*2)
      }
      t+=c.seconds
    }
  }
  new ResizeObserver(draw).observe($('wave'))
  return (list,from,resume=false)=>{
    const playing=!!source
    stop()
    const was=total
    if(clips!==list){clips=list;samples=render(clips);total=samples.length/rate}
    if(from!==undefined)offset=from
    else if(!resume||was!==total)offset=0
    $('seek').max=total
    $('divisions').replaceChildren(...clips.map(c=>{
      const s=document.createElement('span')
      s.className=c.owner;s.textContent=c.id;s.style.width=(100*c.seconds/total)+'%'
      return s
    }))
    $('ruler').innerHTML=Array.from({length:6},(_,i)=>'<span>'+time(total*i/5)+'</span>').join('')
    draw()
    if(from!==undefined||(resume&&playing))play()
    update()
  }
}
