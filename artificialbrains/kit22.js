// Dev kit, round 22. Price $1,299 and straight to Stripe checkout (decided 15/12).
(()=>{
 // The 3D kit (three.js and the 5 MB model) loads only when the kit comes near; until then
 // the still picture stands in, as it does without WebGL. Scripts keep their order.
 const turn=document.querySelector('.turn')
 if(turn)new IntersectionObserver((es,io)=>{
  if(!es.some(e=>e.isIntersecting))return
  io.disconnect()
  for(const src of ['assets/three.min.js','assets/kit.js','viewer.js']){
   const s=document.createElement('script');s.src=src;s.async=false;document.head.append(s)
  }
 },{rootMargin:'1200px 0px'}).observe(turn)

 const form=document.querySelector('.news'),note=form.querySelector('.news-note'),input=form.querySelector('input')
 form.onsubmit=e=>{
  e.preventDefault()
  if(!input.reportValidity())return
  note.textContent='Send the request in your email app to info@artificialbrains.ai.'
  location.href='mailto:info@artificialbrains.ai?subject=Biomimetic%20intelligence%20updates&body='+encodeURIComponent('Please send biomimetic intelligence updates to '+input.value+'.')
 }
})()
