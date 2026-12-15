// The pointer plucks a mesh of coupled strings. Render the original curves on that mesh.
(() => {
  const img = document.querySelector('#no-data .tide')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!img || !ctx) return
  const W = 1128, H = 1210
  const host = img.parentElement
  canvas.className = 'tide'
  canvas.setAttribute('aria-hidden', 'true')
  canvas.width = W
  canvas.height = H
  let commands, ink, frame, last, previous, carry = 0

  // Each contour consists of absolute moves, lines and cubic Béziers.
  async function prepare() {
    const response = await fetch(img.src)
    if (!response.ok) return
    const svg = new DOMParser().parseFromString(await response.text(), 'image/svg+xml')
    const path = svg.querySelector('path')
    const parts = path.getAttribute('d').match(/[A-Za-z][^A-Za-z]*/g)
    const ops = parts.flatMap(part => {
      const kind = part[0]
      const pts = part.slice(1).trim().split(/[ ,]+/).map(Number)
      const size = {M:2,L:2,C:6}[kind]
      if (!size || pts.length % size || !pts.every(Number.isFinite)) throw Error(part)
      return Array.from({length:pts.length/size}, (_,i) => ({
        kind: i && kind === 'M' ? 'L' : kind,
        pts: pts.slice(i*size, (i+1)*size)
      }))
    })
    ink = path.getAttribute('fill')
    commands = ops
  }

  // The print has long horizontal strands. Tension travels along each strand
  // faster than it travels between strands. The outside edges are anchored.
  const step = 36, cols = Math.ceil(W/step)+3, rows = Math.ceil(H/step)+3
  const field = () => new Float32Array(rows*cols)
  const X=field(), Y=field(), vx=field(), vy=field()
  const dt=1/120
  function integrate(pos, speed) {
    let energy=0
    for(let j=1;j<rows-1;j++) for(let i=1;i<cols-1;i++){
      const k=j*cols+i, p=pos[k]
      const along=pos[k-1]+pos[k+1]-2*p
      const across=pos[k-cols]+pos[k+cols]-2*p
      speed[k] += dt*(1500*along + 350*across - 118*p - 8.8*speed[k])
    }
    for(let k=0;k<pos.length;k++){
      pos[k] += dt*speed[k]
      energy=Math.max(energy,Math.abs(pos[k]),Math.abs(speed[k])*.07)
    }
    return energy
  }

  const coords = new Float64Array(6)
  function sample(grid,k,u,v) {
    return (1-v)*((1-u)*grid[k]+u*grid[k+1]) +
           v*((1-u)*grid[k+cols]+u*grid[k+cols+1])
  }
  function paint() {
    ctx.clearRect(0,0,W,H)
    ctx.beginPath()
    for(const {kind,pts} of commands){
      for(let i=0;i<pts.length;i+=2){
        const x=pts[i]/step+1, y=pts[i+1]/step+1
        const a=Math.floor(x), b=Math.floor(y), k=b*cols+a
        coords[i]=pts[i]+sample(X,k,x-a,y-b)
        coords[i+1]=pts[i+1]+sample(Y,k,x-a,y-b)
      }
      if(kind==='C') ctx.bezierCurveTo(...coords)
      else if(kind==='M') ctx.moveTo(coords[0],coords[1])
      else ctx.lineTo(coords[0],coords[1])
    }
    ctx.fillStyle=ink
    ctx.fill('evenodd')
  }
  function rest(){
    cancelAnimationFrame(frame)
    frame=0
    carry=0
    for(const f of [X,Y,vx,vy]) f.fill(0)
    canvas.remove()
    img.style.visibility=''
  }
  function tick(now){
    carry+=Math.max(0,Math.min(.06,(now-last)/1000))
    last=now
    let activity=1
    while(carry>=dt){
      activity=Math.max(integrate(X,vx),integrate(Y,vy))
      carry-=dt
    }
    if(activity<.13) return rest()
    paint()
    if(!canvas.isConnected){
      img.after(canvas)
      img.style.visibility='hidden'
    }
    frame=requestAnimationFrame(tick)
  }

  function move(e){
    if(!commands || reduce.matches) return
    const box=img.getBoundingClientRect()
    const x=(e.clientX-box.left)*W/box.width, y=(e.clientY-box.top)*H/box.height
    if(x<0 || y<0 || x>W || y>H){previous=null;return}
    const prev=previous
    previous={x,y}
    if(!prev) return
    const dx=x-prev.x, dy=y-prev.y, len=Math.hypot(dx,dy)
    if(!len || len>W*.65) return
    // Distribute the impulse over the actual stroke, even for a fast swipe.
    const count=Math.ceil(len/32)
    for(let n=0;n<count;n++){
      const t=(n+.5)/count, px=prev.x+dx*t, py=prev.y+dy*t
      for(let j=1;j<rows-1;j++) for(let i=1;i<cols-1;i++){
        const k=j*cols+i
        const a=((i-1)*step+X[k]-px)/188
        const b=((j-1)*step+Y[k]-py)/115
        const weight=1-a*a-b*b
        if(weight<=0) continue
        const pull=weight*weight/count
        vx[k]=Math.max(-1900,Math.min(1900,vx[k]+dx*10*pull))
        vy[k]=Math.max(-1250,Math.min(1250,vy[k]+dy*8*pull))
      }
    }
    if(!frame){
      last=performance.now()
      frame=requestAnimationFrame(tick)
    }
  }
  const forget=()=>{previous=null}
  host.addEventListener('pointermove',move)
  host.addEventListener('pointerdown',move)
  for(const name of ['pointerleave','pointercancel','pointerup']) host.addEventListener(name,forget)
  window.addEventListener('scroll',forget,{passive:true})
  window.addEventListener('blur',forget)
  reduce.addEventListener('change',()=>{forget();rest()})
  prepare().catch(console.error)
})()
