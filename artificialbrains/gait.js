// 03 The robot moves. A chronophotograph in the manner of Marey's gait plates:
// the walker is stamped at even intervals, and under the ground line run the
// hip and knee rhythms that drive the legs. Same 540 × 370 plane as diagram 01.
(()=>{
  const canvas=document.querySelector('.gait')
  if(!canvas)return
  const c=canvas.getContext('2d')
  const W=540,H=370
  // Round 21: drawn on paper, not on ink. Dots stay lavender, the walker is ink, the rhythms violet.
  const lav='185,184,223',ink='24,11,34',muted='93,84,108',trace='#7466c8'
  const thigh=40,shank=38,foot=12,torso=54,upper=29,fore=26,head=8
  const ground=214,hipX=392
  const period=1.2,w=2*Math.PI/period
  const speed=(thigh+shank)*.42*w        // stance foot stays put on the moving ground
  const every=period/8,keep=1.9,history=2.4
  let t=.6,last=0,frame=0,shown=false,paused=false,seen=false

  function leg(q){
    const a=.42*Math.sin(q)
    const bend=.06+.95*Math.max(0,Math.cos(q+.5))**2
    return {a,s:a-bend,bend}
  }
  function pose(p){
    const R=leg(p),L=leg(p+Math.PI)
    const drop=l=>thigh*Math.cos(l.a)+shank*Math.cos(l.s)
    return {R,L,hip:ground-4-Math.max(drop(R),drop(L))}
  }
  const line=pts=>{c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()}

  function walker(x,p,stroke,alpha,width,joints){
    const {R,L,hip}=pose(p)
    const lean=.06,nx=x+Math.sin(lean)*torso,ny=hip-Math.cos(lean)*torso
    const limb=(l,a)=>{
      c.globalAlpha=a
      const kx=x+thigh*Math.sin(l.a),ky=hip+thigh*Math.cos(l.a)
      const ax=kx+shank*Math.sin(l.s),ay=ky+shank*Math.cos(l.s)
      line([[x,hip],[kx,ky],[ax,ay],[ax+foot*Math.cos(l.s),ay-foot*Math.sin(l.s)]])
      if(joints){c.beginPath();c.arc(kx,ky,2.2,0,7);c.arc(ax,ay,2.2,0,7);c.fill()}
    }
    const arm=(u,a)=>{
      c.globalAlpha=a
      const sx=nx,sy=ny+5,ex=sx+upper*Math.sin(u),ey=sy+upper*Math.cos(u)
      line([[sx,sy],[ex,ey],[ex+fore*Math.sin(u+.45),ey+fore*Math.cos(u+.45)]])
    }
    c.strokeStyle=c.fillStyle=stroke;c.lineWidth=width
    limb(L,alpha*.5);arm(-.34*Math.sin(p),alpha*.5)
    limb(R,alpha);c.globalAlpha=alpha
    line([[x,hip],[nx,ny]])
    c.beginPath();c.arc(nx+Math.sin(lean)*14,ny-14,head,0,7);c.stroke()
    arm(.34*Math.sin(p),alpha)
    c.globalAlpha=1
  }

  function render(){
    const k=canvas.width/W
    c.setTransform(k,0,0,k,0,0)
    c.clearRect(0,0,W,H)
    c.lineCap=c.lineJoin='round'
    c.fillStyle=`rgba(${lav},.46)`
    for(let y=9;y<H;y+=18)for(let x=9;x<W;x+=18){c.beginPath();c.arc(x,y,.95,0,7);c.fill()}

    // Ground with a measuring scale that slides back as the walker advances.
    c.strokeStyle=`rgba(${muted},.5)`;c.lineWidth=1
    line([[18,ground],[522,ground]])
    const shift=(t*speed)%18
    for(let x=hipX+126-shift;x>18;x-=18)if(x<522)line([[x,ground],[x,ground+5]])

    // Hip and knee rhythms, oldest on the left, now under the walker.
    const curve=(y0,gain,pick)=>{
      c.beginPath()
      for(let age=0;age<=history;age+=1/60){
        const x=hipX-age*speed
        if(x<18)break
        const y=y0-gain*pick(leg(w*(t-age)))
        age?c.lineTo(x,y):c.moveTo(x,y)
      }
      c.stroke()
      c.beginPath();c.arc(hipX,y0-gain*pick(leg(w*t)),3.4,0,7);c.fill()
    }
    c.strokeStyle=c.fillStyle=trace;c.lineWidth=1.8
    curve(272,44,l=>l.a)
    curve(342,32,l=>l.bend)
    c.setLineDash([2,5]);c.strokeStyle=`rgba(${muted},.45)`;c.lineWidth=1
    line([[hipX,ground+12],[hipX,352]])
    c.setLineDash([])
    // On a phone the plate is drawn small: the labels never go under 11px on screen.
    c.fillStyle=`rgb(${muted})`;c.font=Math.max(13,11*W/(canvas.clientWidth||W)).toFixed(1)+'px "Ubuntu Mono",monospace'
    c.fillText('hip',hipX+16,262);c.fillText('knee',hipX+16,318)

    // The plate: stamps every eighth of a stride. Each one leaves the walker
    // from underneath and fades in one continuous run, nothing pops.
    const newest=Math.floor(t/every)*every
    for(let j=0;j*every<keep;j++){
      const at=newest-j*every,age=t-at
      const x=hipX-age*speed
      if(x<30)break
      const a=.62*Math.min(1,age/.32)**2*(1-age/keep)**1.6
      if(a>.01)walker(x,w*at,`rgb(${ink})`,a*.8,1.3,false)
    }
    walker(hipX,w*t,`rgb(${ink})`,1,2,true)
  }

  function tick(now){
    frame=0
    if(!running())return
    t+=Math.min(.05,(now-last)/1000);last=now
    render();frame=requestAnimationFrame(tick)
  }
  const running=()=>shown&&seen&&!paused
  function update(){
    if(running()&&!frame){last=performance.now();frame=requestAnimationFrame(tick)}
    if(!running()&&shown)render()
  }
  function fit(){
    const {clientWidth:cw,clientHeight:ch}=canvas
    if(!cw)return
    const dpr=Math.min(devicePixelRatio,2)
    canvas.width=Math.round(cw*dpr);canvas.height=Math.round(ch*dpr)
    render()
  }
  new ResizeObserver(fit).observe(canvas)
  new IntersectionObserver(es=>{seen=es[0].isIntersecting;update()}).observe(canvas)
  document.fonts?.ready.then(()=>shown&&render())
  window.gait={
    show(v){shown=v;if(v)fit();update()},
    pause(v){paused=v;update()}
  }
})()
