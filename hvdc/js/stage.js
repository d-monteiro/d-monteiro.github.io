// Shared scaffolding for the three.js figures: one orthographic "drawing" camera,
// screen-space fat lines, round dots, and HTML labels pinned to 3D points.
import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';
import { LineSegments2 } from 'three/addons/lines/LineSegments2.js';
import { LineSegmentsGeometry } from 'three/addons/lines/LineSegmentsGeometry.js';
export { THREE };

const css = getComputedStyle(document.documentElement);
export const C = Object.fromEntries(
  ['paper', 'sheet', 'ink', 'soft', 'rule', 'pos', 'neg', 'l1', 'l2', 'l3', 'earth', 'fault']
    .map(k => [k, css.getPropertyValue('--' + k).trim()]));
export const col = k => new THREE.Color(C[k] || k);
export const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, t) => a + (b - a) * t;
export const frac = x => x - Math.floor(x);
export const ease = (cur, target, dt, tau) => cur + (target - cur) * (1 - Math.exp(-dt / tau));
export const fmt = (x, d = 0) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });

let discTex;
function disc() {
  if (discTex) return discTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill();
  return (discTex = new THREE.CanvasTexture(c));
}

export function makeStage(host, o) {
  const canvas = host.querySelector('canvas'), layer = host.querySelector('.labels');
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true }); }
  catch (e) { host.classList.add('nogl'); return null; }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  const scene = new THREE.Scene(); scene.background = col('sheet');
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 500);
  const az = o.az * Math.PI / 180, el = o.el * Math.PI / 180;
  const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
  const center = new THREE.Vector3(...(o.center || [0, 0, 0]));
  cam.position.copy(center).addScaledVector(dir, 150); cam.lookAt(center);

  const mats = new Set(), labels = [], frames = [], tmp = new THREE.Vector3();
  let W = 1, H = 1, visible = false, raf = 0, last = 0, clock = 0;

  function resize() {
    W = host.clientWidth; H = host.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H, false);
    const z = Math.min(W / o.fit[0], H / o.fit[1]);
    cam.left = -W / 2 / z; cam.right = W / 2 / z; cam.top = H / 2 / z; cam.bottom = -H / 2 / z;
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    mats.forEach(m => m.resolution.set(W, H));
    kick();
  }
  function place() {
    for (const L of labels) {
      tmp.copy(L.pos).project(cam);
      L.el.style.transform = `translate(${((tmp.x + 1) / 2 * W + L.dx).toFixed(1)}px,${((1 - tmp.y) / 2 * H + L.dy).toFixed(1)}px) translate(${L.ax},-50%)`;
    }
  }
  function tick(now) {
    raf = 0;
    // With reduced motion every frame is a settled frame: a huge dt snaps all easing to its target.
    const dt = reduced ? 1e3 : Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now; if (!reduced) clock += dt;
    for (const f of frames) f(dt, clock);
    place(); renderer.render(scene, cam);
    if (visible && !reduced) raf = requestAnimationFrame(tick);
  }
  function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }

  new ResizeObserver(resize).observe(host);
  new IntersectionObserver(es => { visible = es[0].isIntersecting; if (visible) kick(); }, { rootMargin: '80px' }).observe(host);

  function lmat(color, width, extra) {
    const m = new LineMaterial({ color: col(color), linewidth: width, alphaToCoverage: true, ...extra });
    m.resolution.set(W, H); mats.add(m); return m;
  }
  // Polyline of n points. `set(flat)` rewrites it in place.
  function line(n, color, width, extra) {
    const g = new LineGeometry(); g.setPositions(new Float32Array(n * 3));
    const l = new Line2(g, lmat(color, width, extra)); l.frustumCulled = false; scene.add(l);
    const buf = g.attributes.instanceStart.data;
    l.set = p => {
      const a = buf.array;
      for (let i = 0; i < n - 1; i++) {
        const j = 6 * i, k = 3 * i;
        a[j] = p[k]; a[j + 1] = p[k + 1]; a[j + 2] = p[k + 2]; a[j + 3] = p[k + 3]; a[j + 4] = p[k + 4]; a[j + 5] = p[k + 5];
      }
      buf.needsUpdate = true;
    };
    return l;
  }
  // Independent segments from a flat [x0,y0,z0,x1,y1,z1,...] array. `set(flat)` rewrites in place.
  function segs(flat, color, width, extra) {
    const g = new LineSegmentsGeometry(); g.setPositions(new Float32Array(flat));
    const l = new LineSegments2(g, lmat(color, width, extra)); l.frustumCulled = false; scene.add(l);
    if (extra && extra.dashed) l.computeLineDistances();
    const buf = g.attributes.instanceStart.data;
    l.set = p => { buf.array.set(p); buf.needsUpdate = true; };
    return l;
  }
  // n screen-sized dots. kind: undefined = one colour, 'v' = per-dot colour, 'sq' = per-dot colour, square.
  function dots(n, color, size, kind) {
    const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3);
    g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    let c = null;
    if (kind) { c = new Float32Array(n * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
    const m = new THREE.PointsMaterial({
      color: kind ? 0xffffff : col(color), size, sizeAttenuation: false,
      map: kind === 'sq' ? null : disc(), alphaTest: 0.5, vertexColors: !!kind,
    });
    const d = new THREE.Points(g, m); d.frustumCulled = false; d.renderOrder = 2; scene.add(d);
    d.p = p; d.c = c;
    d.touch = () => { g.attributes.position.needsUpdate = true; if (c) g.attributes.color.needsUpdate = true; };
    return d;
  }
  function box(x0, x1, y0, y1, z0, z1, fill = 'paper') {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: col(fill), polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); scene.add(m);
    const e = new LineSegments2(new LineSegmentsGeometry().setPositions(new THREE.EdgesGeometry(g).attributes.position.array), lmat('ink', 1.3));
    e.position.copy(m.position); scene.add(e);
    return m;
  }
  // HTML label pinned to a 3D point. ax: '-50%' centred, '0%' starts at the point, '-100%' ends at it.
  function label(html, pos, opt = {}) {
    const el = document.createElement(opt.tag || 'div');
    el.className = 'lbl ' + (opt.cls || ''); el.innerHTML = html; layer.appendChild(el);
    const L = { el, pos: new THREE.Vector3(...pos), dx: opt.dx || 0, dy: opt.dy || 0, ax: opt.ax || '-50%', text: html };
    L.say = s => { if (s !== L.text) { L.text = s; el.innerHTML = s; } };
    labels.push(L); return L;
  }

  resize();
  return { scene, cam, dir, layer, line, segs, dots, box, label, kick, onFrame: f => frames.push(f) };
}
