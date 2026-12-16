(()=>{
 const el=document.querySelector('.turn'),canvas=el.querySelector('canvas')
 const still=matchMedia('(prefers-reduced-motion: reduce)')
 const rise=2200
 // Start when the horizon is visible, and rearm only after a full exit.
 let dawn=0,dawnStart=0,onDawn=()=>{}
 new IntersectionObserver(es=>{
  const entry=es[es.length-1]
  if(!entry.isIntersecting){
   el.classList.remove('risen')
   dawn=dawnStart=0
   return
  }
  if(entry.intersectionRatio<.62||el.classList.contains('risen'))return
  el.classList.add('risen')
  if(still.matches)dawn=1
  else dawnStart=performance.now()
  onDawn()
 },{threshold:[0,.62]}).observe(el)

 const T=window.THREE
 if(!T||!canvas.getContext('webgl2',{alpha:true,antialias:true}))return
 const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 const world=new T.Scene(),view=190,camera=new T.OrthographicCamera(-view,view,view,-view,1,1500)
 camera.position.z=550
 const model=new T.Group()
 model.position.y=-48
 world.add(model)
 const base=new T.Group();model.add(base)
 const shader={
 vertexShader:`
 varying vec3 normalEye, point;
 void main(){
  point=position; normalEye=normalize(normalMatrix*normal);
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`,
 fragmentShader:`
 varying vec3 normalEye,point;
 uniform vec3 tint;
 uniform float grain,dawn;
 float hash(vec3 p){
  p=fract(p*.1031); p+=dot(p,p.yzx+33.33);
  return fract((p.x+p.y)*p.z);
 }
 void main(){
  vec3 n=normalize(normalEye);
  vec3 R=reflect(vec3(0.,0.,-1.),n);
  float d=max(0.,dot(n,normalize(vec3(-.7,.95,.45))));
  float rim=pow(1.-abs(n.z),3.);
  float noise=hash(floor(point*5.))-.5;
  float spec=pow(max(dot(R,normalize(vec3(-.5,.8,.24))),0.),6.)*.21+pow(max(dot(R,normalize(vec3(.65,.1,-.8))),0.),14.)*.43;
  float shade=.46+.78*d+.21*n.y+.13*max(0.,n.x);
  float light=mix(.5,1.,dawn);
  vec3 sun=vec3(1.,.42,.3);
  vec3 col=tint*(shade*light+grain*(noise*.13+.08*(hash(floor(point*1.7))-.5)))+vec3(.95,.96,1.)*(spec*light+.15*rim)+sun*dawn*(.3*rim+.05*max(0.,n.y));
  gl_FragColor=vec4(col,1.);
 }`}
 const palette=['#79797c','#18453c','#282830','#14141b','#b7b7bd','#c59a54','#34363a','#676973','#79797c']
 const materials=[],meshes=window.primaMeshes
 for(const [slot,encoded] of Object.entries(meshes)){
  const bytes=Uint8Array.from(atob(encoded),ch=>ch.charCodeAt(0))
  const geom=new T.BufferGeometry()
  geom.setAttribute('position',new T.Float32BufferAttribute(Float32Array.from(new Int16Array(bytes.buffer),x=>x/200),3))
  geom.computeVertexNormals()
  // Every part is opaque, the bottom lid included.
  const mat=new T.ShaderMaterial({...shader,uniforms:{dawn:{value:0},tint:{value:new T.Color(palette[slot]).convertLinearToSRGB()},grain:{value:slot%8===0?1:.22}},side:T.DoubleSide})
  materials.push(mat);base.add(new T.Mesh(geom,mat))
 }
 delete window.primaMeshes
 let yaw=2.58,tilt=.85,drag=null,active=false,auto=!still.matches,last=0,frame,hovered=false
 const ease=x=>1-(1-x)**4
 function draw(){
  for(const m of materials)m.uniforms.dawn.value=dawn
  model.rotation.x=tilt-Math.PI/2
  base.rotation.z=yaw
  renderer.render(world,camera)
 }
 const rising=()=>dawnStart&&dawn<1
 const spinning=()=>active&&auto&&!drag&&!hovered
 function run(t){
  frame=0
  if(rising())dawn=ease(Math.min(1,(t-dawnStart)/rise))
  if(spinning())yaw+=Math.min(65,t-last)*.000235
  last=t
  draw()
  if(rising()||spinning())frame=requestAnimationFrame(run)
 }
 function resume(){if(!frame&&(rising()||spinning())){last=performance.now();frame=requestAnimationFrame(run)}}
 onDawn=()=>{draw();resume()}
 // A click stops the turn and the next click starts it again. Dragging only turns it.
 canvas.onpointerdown=e=>{
  canvas.setPointerCapture(e.pointerId);drag=[e.clientX,e.clientY,yaw,tilt,false]
 }
 canvas.onpointermove=e=>{
  if(!drag)return
  if(Math.hypot(e.clientX-drag[0],e.clientY-drag[1])>4)drag[4]=true
  if(!drag[4])return
  yaw=drag[2]+(e.clientX-drag[0])*6/canvas.clientWidth
  tilt=Math.max(-1.57,Math.min(1.57,drag[3]+(e.clientY-drag[1])*4/canvas.clientHeight))
  draw()
 }
 // Hovering holds the kit still, as in round 4 (decided 15/12). Leaving lets it turn again.
 canvas.onpointerenter=e=>{if(e.pointerType==='mouse')hovered=true}
 canvas.onpointerleave=()=>{if(hovered){hovered=false;resume()}}
 // On phones an up-down drag scrolls the page (touch-action:pan-y, mobile.css); that cancels the pointer, and is not a click.
 canvas.onpointercancel=()=>{drag=null}
 canvas.onlostpointercapture=()=>{if(drag&&!drag[4])auto=!auto;drag=null;resume()}
 canvas.onkeydown=e=>{
  if(e.key==='Enter'||e.key===' '){e.preventDefault();auto=!auto;resume();return}
  if(!e.key.startsWith('Arrow'))return
  e.preventDefault();auto=false
  yaw+=e.key==='ArrowLeft'?-.2:e.key==='ArrowRight'?.2:0
  tilt=Math.max(-1.57,Math.min(1.57,tilt+(e.key==='ArrowUp'?.16:e.key==='ArrowDown'?-.16:0)));draw()
 }
 new ResizeObserver(()=>{
  const {clientWidth:w,clientHeight:h}=canvas
  if(!w)return
  renderer.setPixelRatio(Math.min(devicePixelRatio,2))
  renderer.setSize(w,h,false)
  camera.top=view*h/w;camera.bottom=-camera.top;camera.updateProjectionMatrix();draw()
 }).observe(canvas)
 new IntersectionObserver(es=>{active=es[0].isIntersecting;resume()}).observe(el)
 draw();el.classList.add('ready')
})()
