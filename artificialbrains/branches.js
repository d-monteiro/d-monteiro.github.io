// Optional studies only. Time the original stippling from the centre of each
// branch out to its tip. Never stretch the drawing or move the page.
(() => {
 const effect = document.currentScript.dataset.effect
 const still = matchMedia('(prefers-reduced-motion: reduce)')
 const box = document.querySelector('.specimen'), img = box.querySelector('img')
 if (still.matches || !img) return
 const routes = [
  [0,'M220 306Q187 310 184 285L181 248Q191 196 169 171Q158 130 137 110Q115 68 125 24'],
  [54,'M181 248Q161 242 148 253Q142 173 85 158'],
  [88,'M148 253Q117 309 126 322'],
  [135,'M169 171Q114 100 15 88'],
  [205,'M137 110Q108 88 42 74'],
  [205,'M137 110L186 139Q207 167 214 216'],
  [262,'M186 139Q195 105 153 88'],
  [0,'M220 306Q200 305 183 320L155 348Q123 380 109 389Q64 405 38 399'],
  [143,'M109 389Q85 400 76 423'],
  [76,'M155 348L150 413Q162 455 127 489Q124 505 132 518'],
  [76,'M155 348L150 413L167 449Q143 504 200 544'],
  [143,'M109 389Q144 387 150 413'],
  [179,'M167 449Q178 506 200 515'],
  [179,'M167 449C213 426 232 503 212 609'],
  [0,'M220 306Q258 310 255 348Q234 409 278 485'],
  [55,'M255 348Q275 445 318 446'],
  [28,'M246 318Q261 329 269 287L282 261Q310 312 282 363'],
  [97,'M282 261Q263 213 304 197'],
  [97,'M282 261Q278 239 300 230Q343 202 335 175']
 ]
 const pulse=effect==='pulse'
 let playing=false, last=-Infinity
 async function prepare(){
  await img.decode()
  const w=800,h=1264
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h;canvas.setAttribute('aria-hidden','true')
  const ctx=canvas.getContext('2d')
  ctx.drawImage(img,0,0,w,h)
  const frame=ctx.getImageData(0,0,w,h), data=frame.data, ink=data.slice()
  const distance=new Float32Array(w*h).fill(Infinity),time=new Float32Array(w*h)
  // Samples follow the actual curves in the original 400 × 632 proof.
  for(const [delay,d] of routes){
   const path=document.createElementNS('http://www.w3.org/2000/svg','path')
   path.setAttribute('d',d)
   const n=Math.ceil(path.getTotalLength())
   for(let i=0;i<=n;i+=1){
    const p=path.getPointAtLength(i),cx=Math.round(p.x*2),cy=Math.round(p.y*2)
    for(let y=Math.max(0,cy-38);y<Math.min(h,cy+39);y++){
     for(let x=Math.max(0,cx-38);x<Math.min(w,cx+39);x++){
      const index=y*w+x,ds=(cx-x)**2+(cy-y)**2
      if(ds<distance[index]){distance[index]=ds;time[index]=delay+i+Math.sqrt(ds)*.55}
     }
    }
   }
  }
  const pixels=[]
  for(let i=0;i<w*h;i++){
   if(ink[4*i+1]<244 && distance[i]!==Infinity)pixels.push(i)
  }
  function play(){
   if(playing||still.matches||performance.now()-last<750||box.getBoundingClientRect().bottom<0)return
   playing=true
   const start=performance.now()
   box.append(canvas);box.classList.add("prepared","playing")
   function paint(now){
    const t=(now-start)*(pulse ? .30 : .255)
    if(t>490||still.matches||box.getBoundingClientRect().bottom<0){
     playing=false;last=now;box.classList.remove('playing');canvas.remove();return
    }
    for(const i of pixels){
     const j=i*4,v=t-time[i]
     const k=pulse?Math.max(0,1-Math.abs(v-28)/46):Math.max(0,Math.min(1,1-v/32))
     data[j]=ink[j]+(pulse?78:255-ink[j])*k
     data[j+1]=ink[j+1]+(pulse?25:255-ink[j+1])*k
     data[j+2]=ink[j+2]+(pulse?175:255-ink[j+2])*k
    }
    ctx.putImageData(frame,0,0)
    requestAnimationFrame(paint)
   }
   paint(start)
  }
  box.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')play()})
  box.addEventListener('click',play)
  if(!location.hash){
   if(document.readyState==="complete")play()
   else window.addEventListener("load",play,{once:true})
  }
 }
 prepare().catch(()=>{box.classList.add("prepared");box.classList.remove("playing")})
})()
