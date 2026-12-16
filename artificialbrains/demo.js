// Demo: walk, hold, fly, chosen with the etched studies next to "Demo" (decided 15/12).
// Hand and drone films come from Alex's X posts, cropped to the same frame as the walk.
// Each demo shows its own network from the SDK file: walk (bilateral study), hold (water cup), fly (StampFly).
(()=>{
 const demos={
  walk:{title:'Walking without training.',text:'About 800 synthetic neurons coordinate both legs.',
   stats:[['Power','4 W'],['Network size','350 KB'],['Training data','0']],
   film:['walking','Two-legged robot walking in the lab']},
  hold:{title:'Holding without training.',text:'Water pours in. The synthetic neurons adjust the grip in real time.',
   stats:[['Slip neurons','16'],['Lines of Python','16'],['Training data','0']],
   film:['holding','Robot hand holding a can while water is poured into it']},
  fly:{title:'Flying without training.',text:'Untrained synthetic neurons hold the drone near 1 m and keep it steady.',
   stats:[['Goals','3'],['Altitude','~1 m'],['Training data','0']],
   film:['flying','Small drone hovering in the office']}
 }
 const section=document.querySelector('#proof')
 const swaps=[...section.querySelectorAll('.demo-head .t-text-swap')]
 const cells=[...section.querySelectorAll('.measurements .t-text-swap')]
 const circuits=[...section.querySelectorAll('.circuit[data-demo]')]
 const video=section.querySelector('video'),film=section.querySelector('.demo-film'),speed=film.querySelector('.speed')
 const tabs=[...section.querySelectorAll('[data-demo][role=tab]')]
 const still=matchMedia('(prefers-reduced-motion: reduce)')
 let current="walk", filmTimer

 function swap(el,text){
  clearTimeout(el.timer);el.classList.remove("is-exit","is-enter-start")
  if(el.textContent===text)return
  if(still.matches){el.textContent=text;return}
  el.classList.add('is-exit')
  el.timer=setTimeout(()=>{
   el.textContent=text
   el.classList.remove('is-exit')
   el.classList.add('is-enter-start')
   void el.offsetHeight
   el.classList.remove('is-enter-start')
  },150)
 }
 function show(name){
  if(name===current)return
  current=name
  const d=demos[name]
  tabs.forEach(t=>t.setAttribute('aria-selected',String(t.dataset.demo===name)))
  swap(swaps[0],d.title);swap(swaps[1],d.text)
  d.stats.flat().forEach((s,i)=>swap(cells[i],s))
  circuits.forEach(c=>c.hidden=c.dataset.demo!==name)
  // The film fades out, changes, and fades back once its first frame is ready.
  const [file,label]=d.film
  film.classList.add('switching')
  const playing=!video.paused
  clearTimeout(filmTimer);filmTimer=setTimeout(()=>{
   video.poster=`assets/${file}.webp`;video.src=`assets/${file}.mp4`;video.setAttribute('aria-label',label)
   video.playbackRate=1;speed.textContent='1×';speed.setAttribute('aria-label','Playback speed, 1×')
   video.addEventListener('loadeddata',()=>film.classList.remove('switching'),{once:true})
   if(playing||!still.matches)video.play().catch(()=>{})
  },still.matches?0:150)
 }
 tabs.forEach(t=>t.onclick=()=>show(t.dataset.demo))
 // Arrow keys move along the studies.
 for(const list of section.querySelectorAll('[role=tablist]'))list.addEventListener('keydown',e=>{
  if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return
  const own=[...list.querySelectorAll('[role=tab]')],i=own.findIndex(t=>t.dataset.demo===current)
  const next=own[(i+(e.key==='ArrowRight'?1:own.length-1))%own.length]
  show(next.dataset.demo);next.focus()
 })

 // Get yours, in the corner: after the hero, out of the way while the kit itself is on screen.
 const corner=document.querySelector('.corner')
 const seen=new Map()
 let clash=false
 function apply(){
  const on=![...seen.values()].some(Boolean)&&!clash
  corner.classList.toggle('is-shown',on)
  corner.setAttribute('aria-hidden',String(!on))
  corner.tabIndex=on?0:-1
 }
 const io=new IntersectionObserver(es=>{
  es.forEach(e=>seen.set(e.target,e.isIntersecting))
  apply()
 },{threshold:.15})
 for(const s of ['.hero','#get-yours','footer'])io.observe(document.querySelector(s))
 // Round 22: the corner steps aside when it would land on the film's pause button (laptops)
 // or on Subscribe (phones on their side).
 // Its resting box comes from the CSS, so hiding it (which moves it) cannot flip the answer.
 const under=[...document.querySelectorAll('.playback,.news button,.circuit,.measurements,.study,.try,.tide,.motion,.cite')]
 let queued=false
 function check(){
  queued=false
  const cs=getComputedStyle(corner), right=innerWidth-parseFloat(cs.right), bottom=innerHeight-parseFloat(cs.bottom)
  const left=right-corner.offsetWidth, top=bottom-corner.offsetHeight
  const hit=under.some(u=>{const b=u.getBoundingClientRect();return b.width>0&&left<b.right+8&&b.left<right+8&&top<b.bottom+8&&b.top<bottom+8})
  if(hit!==clash){clash=hit;apply()}
 }
 const later=()=>{if(!queued){queued=true;requestAnimationFrame(check)}}
 addEventListener('scroll',later,{passive:true})
 addEventListener('resize',later)
 check()
})()
