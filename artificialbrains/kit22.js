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

 // Placeholder links say what is missing instead of jumping to the top.
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[data-todo]')
  if(!a)return
  e.preventDefault()
  a.dataset.said=`Not wired yet: ${a.dataset.todo}`
  clearTimeout(a.saidTimer);a.saidTimer=setTimeout(()=>delete a.dataset.said,2200)
 })

 // Newsletter, under "No data needed." (decided 15/12). The provider is still to come.
 const form=document.querySelector('.news'),note=form.querySelector('.news-note'),input=form.querySelector('input')
 form.addEventListener('submit',e=>{
  e.preventDefault()
  if(!input.validity.valid||!input.value){
   note.textContent='That address does not look right.';form.classList.add('is-error');input.focus();return
  }
  form.classList.remove('is-error');form.classList.add('is-done')
  note.textContent='Thanks. We will write when there is news.'
 })

})()
