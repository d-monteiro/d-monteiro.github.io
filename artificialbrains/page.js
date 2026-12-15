const prefersStill=matchMedia('(prefers-reduced-motion: reduce)')

// BibTeX: transitions.dev accordion (21) to read it, icon swap (09) to confirm the copy.
// Copy only shows once the entry is open.
const citation=document.querySelector('.cite')
const toggle=citation.querySelector('.t-acc-head')
const panel=citation.querySelector('.t-acc-panel')
const setOpen=open=>{
  citation.dataset.open=String(open)
  toggle.setAttribute('aria-expanded',String(open))
  panel.inert=!open
}
toggle.onclick=()=>setOpen(citation.dataset.open!=='true')
const copy=citation.querySelector('.copy')
const swaps=copy.querySelectorAll('.t-icon-swap')
const status=citation.querySelector('[role=status]')
const doneLabel=copy.querySelector('.label [data-icon=b]')
let reset
copy.onclick=async()=>{
  const code=citation.querySelector('pre')
  try{
    await navigator.clipboard.writeText([...code.querySelectorAll('.ln')].map(l=>l.textContent).join('\n'))
    doneLabel.textContent='Copied'
    status.textContent='BibTeX copied'
  }catch{
    setOpen(true)
    getSelection().selectAllChildren(code)
    doneLabel.textContent='Press Ctrl+C'
    status.textContent='BibTeX selected. Press Ctrl+C or Command+C to copy.'
  }
  swaps.forEach(s=>s.dataset.state='b')
  clearTimeout(reset)
  reset=setTimeout(()=>{swaps.forEach(s=>s.dataset.state='a');status.textContent=''},2200)
}

// Native, silent video. The button also covers devices that block autoplay.
for(const control of document.querySelectorAll('.playback')){
  const video=document.getElementById(control.getAttribute('aria-controls'))
  const update=()=>{
    control.classList.toggle('paused',video.paused)
    control.setAttribute('aria-label',(video.paused?'Play':'Pause')+' walking demo')
  }
  video.muted=true
  video.addEventListener('play',update)
  video.addEventListener('pause',update)
  control.onclick=()=>video.paused?video.play().catch(update):video.pause()
  if(video.autoplay)video.play().catch(update)
  update()
}

// 01 Connect the sensors: the round 3 diagram, three sensor traces join at the chip.
const drawing=document.querySelector('.diagram svg')
const traces=document.querySelector('#traces')
for(let n=0;n<3;n++){
  const path=document.createElementNS('http://www.w3.org/2000/svg','path')
  let d=''
  for(let i=0;i<171;i++){
    const amplitude=Math.sin(Math.PI*i/170)**3
    const y=78+107*n+amplitude*(Math.sin(i*(.13+n*.06)+n)*31+Math.sin(i*.54)*6)
    d+=(i?'L':'M')+(70+i)+' '+y.toFixed(2)
  }
  path.setAttribute('d',d)
  traces.append(path)
}

// One pause button for whatever moves in the scope: the signals (01) and the walk (03).
const motion=document.querySelector('.motion')
let still=prefersStill.matches
function setMotion(stop){
  still=stop
  if(stop)drawing.pauseAnimations()
  else drawing.unpauseAnimations()
  window.gait?.pause(stop)
  motion.classList.toggle('paused',stop)
  motion.setAttribute('aria-label',stop?'Play motion':'Pause motion')
}
motion.onclick=()=>setMotion(!still)
addEventListener('DOMContentLoaded',()=>setMotion(still))

const steps=document.querySelectorAll('.steps button')
steps.forEach((button,i)=>button.onclick=()=>{
  steps.forEach(b=>{
    b.setAttribute('aria-pressed',String(b===button))
    document.getElementById(b.getAttribute('aria-controls')).hidden=b!==button
  })
  motion.hidden=i===1
  window.gait?.show(i===2)
})

// 02: Medium-style zoom, the same behaviour as Kibo UI's Image Zoom.
const canvasShot=document.querySelector('.zoomable')
const zoom=window.mediumZoom?.(canvasShot,{margin:24,background:'rgba(17,7,23,.94)'})
canvasShot.onkeydown=e=>{if(zoom&&(e.key==='Enter'||e.key===' ')){e.preventDefault();zoom.toggle()}}

// The three plates refer to moments in the film, not measured gait phases.
{
 const clip=document.querySelector('#walk')
 const studies=[...document.querySelectorAll('.studies button')]
 const speed=document.querySelector('.speed')
 const rates=[1,.5,.25]
 let current=-1
 function highlight(){
   const next=studies.reduce((n,b,i)=>clip.currentTime>=Number(b.dataset.start)-.025?i:n,0)
   if(next===current)return
   current=next
   studies.forEach((b,i)=>b.setAttribute('aria-current',String(i===next)))
 }
 for(const button of studies)button.onclick=()=>{
   clip.currentTime=Number(button.dataset.start)
   highlight()
   if(clip.paused)clip.play().catch(()=>{})
 }
 clip.addEventListener('timeupdate',highlight)
 clip.addEventListener('seeking',highlight)
 speed.onclick=()=>{
   const rate=rates[(rates.indexOf(clip.playbackRate)+1)%rates.length]
   clip.playbackRate=rate
   speed.textContent=rate+'×'
   speed.setAttribute('aria-label','Playback speed, '+rate+'×')
 }
 highlight()
}
