(async()=>{
 const box=document.querySelector('.specimen'), img=box.querySelector('img')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 await img.decode()
 const canvas=document.createElement('canvas'), ctx=canvas.getContext('2d')
 const w=canvas.width=800,h=canvas.height=1264
 // Apply the original print colour before tinting the travelling ink.
 ctx.filter=getComputedStyle(img).filter
 canvas.style.filter='none'
 ctx.drawImage(img,0,0,w,h)
 const frame=ctx.getImageData(0,0,w,h), data=frame.data, original=data.slice()
 canvas.setAttribute('aria-hidden','true')
 box.append(canvas)
 // Branches traced on the 400 × 632 engraving. Each curve starts at its parent junction.
 const edges=[], nodes=[[220,306]]
 function add(parent,d){
   const p=document.createElementNS('http://www.w3.org/2000/svg','path')
   p.setAttribute('d','M'+nodes[parent].join(' ')+d)
   const length=p.getTotalLength(), end=p.getPointAtLength(length), id=nodes.length
   nodes.push([end.x,end.y])
   edges.push({parent,id,p,length})
   return id
 }
 const tip=add
 const north=add(0,'Q183 310 184 284L181 248')
 const fork=add(north,'Q161 242 148 253')
 tip(fork,'Q142 173 85 158');tip(fork,'Q117 309 126 322')
 const high=add(north,'Q191 196 169 171')
 tip(high,'Q114 100 15 88')
 const crown=add(high,'Q158 130 137 110')
 tip(crown,'Q115 68 125 24');tip(crown,'Q108 88 42 74')
 const arc=add(crown,'L186 139')
 tip(arc,'Q207 167 214 216');tip(arc,'Q195 105 153 88')
 const south=add(0,'Q200 305 183 320L155 348')
 const west=add(south,'Q123 380 109 389')
 tip(west,'Q64 405 38 399');tip(west,'Q85 400 76 423')
 const low=add(south,'L150 413')
 tip(low,'Q162 455 127 489Q124 505 132 518')
 const base=add(low,'L167 449')
 tip(base,'Q143 504 200 544');tip(base,'Q178 506 200 515');tip(base,'C213 426 232 503 212 609')
 const right=add(0,'Q239 306 250 322')
 const lower=add(right,'L255 348')
 tip(lower,'Q234 409 278 485');tip(lower,'Q275 445 318 446')
 const upper=add(right,'Q261 329 269 287L282 261')
 tip(upper,'Q310 312 282 363');tip(upper,'Q263 213 304 197');tip(upper,'Q278 239 300 230Q343 202 335 175')
 edges.push({parent:west,id:low,p:null,length:54})
 const bridge=document.createElementNS('http://www.w3.org/2000/svg','path')
 bridge.setAttribute('d','M109 389Q144 387 150 413')
 edges.at(-1).p=bridge
 const samples=[], pixels=[]
 function mapInk(){
   const nearest=new Float32Array(w*h).fill(1e5), owner=new Int32Array(w*h).fill(-1)
   for(const e of edges) for(let t=0;t<=e.length;t+=1.5){
     const p=e.p.getPointAtLength(t), a=Math.round(p.x*2), b=Math.round(p.y*2)
     const k=samples.push({x:p.x,y:p.y,e,t})-1
     for(let j=Math.max(0,b-26);j<Math.min(h,b+27);j++)
     for(let i=Math.max(0,a-26);i<Math.min(w,a+27);i++){
       const u=j*w+i, d=(a-i)**2+(b-j)**2
       if(d<nearest[u]){nearest[u]=d;owner[u]=k}
     }
   }
   for(let i=0;i<w*h;i++)if(owner[i]>=0 && original[4*i+1]<245)pixels.push([i*4,samples[owner[i]]])
 }
 let held,raf,started
 mapInk()
 function display(){
   ctx.putImageData(frame,0,0)
   box.classList.add('playing')
 }
 // A. Fire along the stimulated branch, then send a wave out from the centre.
 function impulse(s){
   const incoming=new Map([[s.e,s.t]])
   let length=s.t
   for(let i=s.e.parent;i;){
     const e=edges[i-1];incoming.set(e,length);length+=e.length;i=e.parent
   }
   const dist=[0]
   for(const e of edges) if(dist[e.id]===undefined)dist[e.id]=dist[e.parent]+e.length
   for(const q of samples){
     q.out=length+dist[q.e.parent]+q.t
     q.in=q.e===s.e?s.t-q.t:incoming.has(q.e)?incoming.get(q.e)+q.e.length-q.t:Infinity
     if(q.in<0)q.in=Infinity
   }
   started=performance.now()
   function run(now){
     const pos=(now-started)*.56
     if(pos>length+460){box.classList.remove('playing');raf=0;return}
     for(const [i,q] of pixels){
       const d=Math.min(Math.abs(q.in-pos),Math.abs(q.out-pos))
       const f=Math.max(0,1-d/52), a=f*f
       data[i]=original[i]+a*166*(1-original[i]/255)
       data[i+1]=original[i+1]+a*84*(1-original[i+1]/255)
       data[i+2]=original[i+2]+a*185*(1-original[i+2]/255)
     }
     display();raf=requestAnimationFrame(run)
   }
   raf=requestAnimationFrame(run)
 }

 function move(e){
   if(reduced.matches)return
   const rect=box.getBoundingClientRect()
   const x=(e.clientX-rect.left)*400/rect.width,y=(e.clientY-rect.top)*632/rect.height
   let best=e.pointerType==='touch'?40:20, nearest
   for(const q of samples){
     const d=Math.hypot(q.x-x,q.y-y)
     if(d<best){best=d;nearest=q}
   }
   if(!nearest){held=null;return}
   if(!raf && held!==nearest.e){
     held=nearest.e
     impulse(nearest)
   }
 }
 const leave=()=>{held=null}
 const hero=document.querySelector('.hero')
 hero.addEventListener('pointermove',move)
 hero.addEventListener('pointerdown',e=>{leave();move(e)})
 hero.addEventListener('pointerleave',leave)
 hero.addEventListener('pointercancel',leave)
 hero.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')leave()})
 reduced.addEventListener('change',()=>{
   cancelAnimationFrame(raf)
   raf=0
   leave()
   box.classList.remove('playing')
 })
})()
