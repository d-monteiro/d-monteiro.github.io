// On arrival the ink spreads from the cell body out to every tip (round 17's growth).
// Round 22: the neuron is drawn in code (renders/neuron.py); its branch tree is neuron.js.
// branches.js (the violet impulse) waits until this is done.
(() => {
 const still = matchMedia('(prefers-reduced-motion: reduce)')
 const box = document.querySelector('.specimen'), img = box && box.querySelector('img')
 if (still.matches || !img || !window.NEURON) return
 // Each edge starts where its parent ends, so its delay is the parent's distance from the body.
 const reach = [0], routes = []
 for (const [parent, d] of NEURON.edges) {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', d)
  const length = path.getTotalLength()
  routes.push([reach[parent], path])
  reach.push(reach[parent] + length)
 }
 let playing = false, last = -Infinity
 async function prepare() {
  await img.decode()
  const w = 800, h = 1264, R = 46
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h; canvas.setAttribute('aria-hidden', 'true')
  const ctx = canvas.getContext('2d')
  ctx.drawImage(img, 0, 0, w, h)
  const frame = ctx.getImageData(0, 0, w, h), data = frame.data, ink = data.slice()
  const distance = new Float32Array(w * h).fill(Infinity), time = new Float32Array(w * h)
  for (const [delay, path] of routes) {
   const n = Math.ceil(path.getTotalLength())
   for (let i = 0; i <= n; i += 1) {
    const p = path.getPointAtLength(i), cx = Math.round(p.x * 2), cy = Math.round(p.y * 2)
    for (let y = Math.max(0, cy - R); y < Math.min(h, cy + R + 1); y++) {
     for (let x = Math.max(0, cx - R); x < Math.min(w, cx + R + 1); x++) {
      const index = y * w + x, ds = (cx - x) ** 2 + (cy - y) ** 2
      if (ds < distance[index]) { distance[index] = ds; time[index] = delay + i + Math.sqrt(ds) * .55 }
     }
    }
   }
  }
  const pixels = []
  let end = 0
  for (let i = 0; i < w * h; i++) {
   if (ink[4 * i + 1] < 244 && distance[i] !== Infinity) { pixels.push(i); end = Math.max(end, time[i]) }
  }
  end += 34
  const speed = end / 2100            // the whole cell in about two seconds
  function play() {
   if (playing || still.matches || performance.now() - last < 750 || box.getBoundingClientRect().bottom < 0) return
   playing = true
   const start = performance.now()
   box.append(canvas); box.classList.add('prepared', 'playing', 'growing')
   function paint(now) {
    const t = (now - start) * speed
    if (t > end || still.matches || box.getBoundingClientRect().bottom < 0) {
     playing = false; last = now; box.classList.remove('playing', 'growing'); canvas.remove(); return
    }
    for (const i of pixels) {
     const j = i * 4, k = Math.max(0, Math.min(1, 1 - (t - time[i]) / 32))
     data[j] = ink[j] + (255 - ink[j]) * k
     data[j + 1] = ink[j + 1] + (255 - ink[j + 1]) * k
     data[j + 2] = ink[j + 2] + (255 - ink[j + 2]) * k
    }
    ctx.putImageData(frame, 0, 0)
    requestAnimationFrame(paint)
   }
   paint(start)
  }
  if (!location.hash) {
   if (document.readyState === 'complete') play()
   else window.addEventListener('load', play, { once: true })
  }
 }
 prepare().catch(() => { box.classList.add('prepared'); box.classList.remove('playing', 'growing') })
})()
