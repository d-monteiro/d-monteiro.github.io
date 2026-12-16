// The words sit on blocks. Hover (or tap, or focus) turns them a quarter to show the other face.
//   hero     "A new chip for robots."  chip → synthetic / neurons, and "A new" steps aside
//   closing  "No data needed."          → "Synthetic neurons."
(()=>{
 function blocks(keys,onShow){
  let shown=false,leave
  function show(on){
   clearTimeout(leave)
   if(on===shown)return
   shown=on
   keys.forEach(k=>k.classList.toggle('flipped',on))
   if(on)onShow?.()
  }
  // Moving from one block to the other must not flip back in between.
  const off=()=>{clearTimeout(leave);leave=setTimeout(()=>show(false),60)}
  for(const key of keys){
   key.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')show(true)})
   key.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse')off()})
   key.addEventListener('pointerup',e=>{if(e.pointerType!=='mouse')show(!shown)})
   key.addEventListener('focus',()=>show(true))
   key.addEventListener('blur',off)
  }
 }
 blocks([document.querySelector('h1 .key')],()=>window.neuronFire?.())
 blocks([...document.querySelectorAll('#closing-title .key')])
})()
