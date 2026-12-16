// Touch a branch and a violet impulse runs to the cell body, then out along every branch.
// Round 22: the branch tree comes from neuron.js, generated with assets/neuron.webp.
(async () => {
 const box = document.querySelector('.specimen'), img = box && box.querySelector('img')
 if (!img || !window.NEURON) return
 const reduced = matchMedia('(prefers-reduced-motion: reduce)')
 await img.decode()
 const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d')
 const w = canvas.width = 800, h = canvas.height = 1264
 // Apply the print colour before tinting the travelling ink.
 ctx.filter = getComputedStyle(img).filter
 canvas.style.filter = 'none'
 ctx.drawImage(img, 0, 0, w, h)
 const frame = ctx.getImageData(0, 0, w, h), data = frame.data, original = data.slice()
 canvas.setAttribute('aria-hidden', 'true')
 box.append(canvas)
 // Edge i runs from node `parent` to node i + 1; node 0 is the cell body.
 const edges = NEURON.edges.map(([parent, d], i) => {
  const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  p.setAttribute('d', d)
  return { parent, id: i + 1, p, length: p.getTotalLength() }
 })
 const dist = [0]
 for (const e of edges) dist[e.id] = dist[e.parent] + e.length
 const farthest = Math.max(...dist)
 const samples = [], pixels = []
 const nearest = new Float32Array(w * h).fill(1e5), owner = new Int32Array(w * h).fill(-1)
 for (const e of edges) for (let t = 0; t <= e.length; t += 1.5) {
  const p = e.p.getPointAtLength(t), a = Math.round(p.x * 2), b = Math.round(p.y * 2)
  const k = samples.push({ x: p.x, y: p.y, e, t }) - 1
  for (let j = Math.max(0, b - 30); j < Math.min(h, b + 31); j++)
   for (let i = Math.max(0, a - 30); i < Math.min(w, a + 31); i++) {
    const u = j * w + i, d = (a - i) ** 2 + (b - j) ** 2
    if (d < nearest[u]) { nearest[u] = d; owner[u] = k }
   }
 }
 for (let i = 0; i < w * h; i++) if (owner[i] >= 0 && original[4 * i + 1] < 245) pixels.push([i * 4, samples[owner[i]]])

 let held, raf, started
 function display() {
  ctx.putImageData(frame, 0, 0)
  box.classList.add('playing')
 }
 // Fire along the touched branch to the body, then send a wave out from the body.
 function impulse(s) {
  const incoming = new Map([[s.e, s.t]])
  let length = s.t
  for (let i = s.e.parent; i;) {
   const e = edges[i - 1]; incoming.set(e, length); length += e.length; i = e.parent
  }
  for (const q of samples) {
   q.out = length + dist[q.e.parent] + q.t
   q.in = q.e === s.e ? s.t - q.t : incoming.has(q.e) ? incoming.get(q.e) + q.e.length - q.t : Infinity
   if (q.in < 0) q.in = Infinity
  }
  started = performance.now()
  function run(now) {
   const pos = (now - started) * .56
   if (pos > length + farthest + 60) { box.classList.remove('playing'); raf = 0; return }
   for (const [i, q] of pixels) {
    const d = Math.min(Math.abs(q.in - pos), Math.abs(q.out - pos))
    const f = Math.max(0, 1 - d / 52), a = f * f
    data[i] = original[i] + a * 166 * (1 - original[i] / 255)
    data[i + 1] = original[i + 1] + a * 84 * (1 - original[i + 1] / 255)
    data[i + 2] = original[i + 2] + a * 185 * (1 - original[i + 2] / 255)
   }
   display(); raf = requestAnimationFrame(run)
  }
  raf = requestAnimationFrame(run)
 }

 function move(e) {
  if (reduced.matches) return
  const rect = box.getBoundingClientRect()
  const x = (e.clientX - rect.left) * 400 / rect.width, y = (e.clientY - rect.top) * 632 / rect.height
  let best = e.pointerType === 'touch' ? 40 : 20, near
  for (const q of samples) {
   const d = Math.hypot(q.x - x, q.y - y)
   if (d < best) { best = d; near = q }
  }
  if (!near) { held = null; return }
  if (!raf && held !== near.e && !box.classList.contains('growing')) {
   held = near.e
   impulse(near)
  }
 }
 const leave = () => { held = null }
 // The hero words fire the cell too (revealing "synthetic neurons").
 window.neuronFire = () => {
  if (raf || reduced.matches || box.classList.contains('growing')) return
  const tips = samples.filter(q => q.e.parent && q.e.p && q.t > q.e.length - 2 && q.y < NEURON.soma[1])
  impulse(tips[Math.floor(tips.length / 2)] || samples[0])
 }
 const hero = document.querySelector('.hero')
 hero.addEventListener('pointermove', move)
 hero.addEventListener('pointerdown', e => { leave(); move(e) })
 hero.addEventListener('pointerleave', leave)
 hero.addEventListener('pointercancel', leave)
 hero.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') leave() })
 reduced.addEventListener('change', () => {
  cancelAnimationFrame(raf)
  raf = 0
  leave()
  box.classList.remove('playing')
 })
})()
