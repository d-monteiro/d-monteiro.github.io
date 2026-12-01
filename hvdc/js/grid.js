// Fig. 7: a meshed DC grid drawn as a relief of voltage. Steady state is a real DC load flow with
// droop. The fault is a stylised sequence (wave arrival, collapse, selective opening, recovery),
// timed to realistic orders of magnitude. It is not an EMT simulation and the caption says so.
import { makeStage, col, ease, clamp, lerp, frac, fmt } from './stage.js';

const NODES = [
  { name: 'Wind hub A', x: -3.2, z: -2.4, wind: true },
  { name: 'Wind hub B', x: 3.0, z: -2.7, wind: true },
  { name: 'Onshore 1', x: -4.7, z: 2.0 },
  { name: 'Onshore 2', x: 0.2, z: 2.9 },
  { name: 'Onshore 3', x: 4.8, z: 1.8 },
];
const EDGES = [[0, 1], [0, 2], [0, 3], [1, 3], [1, 4], [2, 3], [3, 4]];
const KM = 60, VW = 200;                       // km per world unit, wave speed in km/ms
const GL = 140, GD = 25, VREF = 0.97;          // cable conductance x length, droop gain, droop reference (p.u.)
const H0 = 2.2, GAIN = 14, SEG = 36, M = 12, BU = 0.55, FR = 0.38, T_OPEN = 3;
const BOLT = '<svg viewBox="0 0 11 15" aria-hidden="true"><path d="M7 0 1 8.5h3.6L3.6 15 10 6.2H6.2z"/></svg>';
const NN = NODES.length, NE = EDGES.length;
const len = EDGES.map(([a, b]) => Math.hypot(NODES[a].x - NODES[b].x, NODES[a].z - NODES[b].z));
const hOf = v => H0 + GAIN * (v - 1);

function solve(w, dead) {
  const A = NODES.map(() => Array(NN).fill(0)), b = Array(NN).fill(0);
  EDGES.forEach(([i, j], k) => { if (k === dead) return; const g = GL / len[k]; A[i][i] += g; A[j][j] += g; A[i][j] -= g; A[j][i] -= g; });
  NODES.forEach((n, i) => { if (n.wind) b[i] += w; else { A[i][i] += GD; b[i] += GD * VREF; } });
  for (let c = 0; c < NN; c++) {                 // Gaussian elimination; the matrix is small and diagonally dominant
    for (let r = c + 1; r < NN; r++) { const f = A[r][c] / A[c][c]; for (let k = c; k < NN; k++) A[r][k] -= f * A[c][k]; b[r] -= f * b[c]; }
  }
  const v = Array(NN).fill(0);
  for (let r = NN - 1; r >= 0; r--) { let s = b[r]; for (let k = r + 1; k < NN; k++) s -= A[r][k] * v[k]; v[r] = s / A[r][r]; }
  return v;
}

export function initGrid(fig) {
  const host = fig.querySelector('.stage');
  const st = makeStage(host, { az: -28, el: 30, center: [0, 1.0, 0.2], fit: [14, 9.4] });
  if (!st) return;
  const ps = host.clientWidth < 640 ? 0.72 : 1;        // marker scale on small screens
  const nx = st.dir.x * 0.12, ny = st.dir.y * 0.12, nz = st.dir.z * 0.12;

  // ground: datum grid, cable routes, footprints
  const g = [];
  for (let x = -6; x <= 6; x += 2) g.push(x, 0, -4, x, 0, 4);
  for (let z = -4; z <= 4; z += 2) g.push(-6, 0, z, 6, 0, z);
  st.segs(g, 'rule', 1);
  st.segs(EDGES.flatMap(([a, b]) => [NODES[a].x, 0, NODES[a].z, NODES[b].x, 0, NODES[b].z]), 'l3', 1.3, { dashed: true, dashSize: 0.16, gapSize: 0.13 });
  const feet = st.dots(NN, 'soft', 6 * ps);
  NODES.forEach((n, i) => feet.p.set([n.x, 0, n.z], i * 3)); feet.touch();

  const posts = st.segs(new Float32Array(NN * 6), 'soft', 1.2);
  const cables = EDGES.map(() => st.line(SEG + 1, 'pos', 2.6)), cbuf = new Float32Array((SEG + 1) * 3);
  const flow = st.dots(NE * M, 'pos', 7 * ps);
  const brO = st.dots(NE * 2, 0, 10 * ps, 'sq'), brI = st.dots(NE * 2, 0, 5 * ps, 'sq');
  const fronts = st.dots(20, 'fault', 9 * ps), mark = st.dots(1, 'fault', 15 * ps);
  const tops = st.dots(NN, 'ink', 10 * ps);
  const cInk = col('ink'), cSheet = col('sheet'), cFault = col('fault'), cPos = col('pos'), cDead = col('l3');

  const nl = NODES.map(n => st.label(n.name + '<span></span>', [n.x, 0, n.z], { dy: n.wind ? -27 : 24 }));   // wind hubs are labelled at the top of their post
  const fb = EDGES.map(([a, b], k) => {
    const L = st.label(BOLT, [lerp(NODES[a].x, NODES[b].x, FR), 0, lerp(NODES[a].z, NODES[b].z, FR)], { tag: 'button', cls: 'fbtn', dy: -20 });
    L.el.type = 'button'; L.el.setAttribute('aria-label', `Fault on the cable from ${NODES[a].name} to ${NODES[b].name}`);
    L.el.addEventListener('click', () => start(k));
    return L;
  });

  const q = sel => fig.querySelector(sel), status = q('.status'), wind = q('input[type=range]'), reset = q('[data-a=reset]');
  const S = { w: 1, sel: true };
  let w = 1, V = solve(1, -1), F = null, phF = 0, msg = '';
  const ph = Array(NE).fill(0), Hn = Array(NN).fill(0), Hp = Array(NN).fill(0);

  function start(k) {
    const [a, b] = EDGES[k], L = len[k] * KM, d = Array(NN).fill(Infinity);
    d[a] = FR * L; d[b] = (1 - FR) * L;
    for (let it = 0; it < NN; it++) EDGES.forEach(([i, j], e) => {     // shortest path of the wave through the healthy cables
      if (e === k) return; const l = len[e] * KM;
      d[i] = Math.min(d[i], d[j] + l); d[j] = Math.min(d[j], d[i] + l);
    });
    const open = [d[a] / VW + T_OPEN, d[b] / VW + T_OPEN];
    F = {
      k, L, d, ta: d.map(x => x / VW), open, sel: S.sel, t: 0, w,
      tc: S.sel ? Math.max(...open) : Infinity, tau: S.sel ? 1.0 : 1.6,
      floor: d.map(x => S.sel ? clamp(0.2 + 0.6 * x / 500, 0.2, 0.85) : 0),
      Vpre: V.slice(), Vpost: S.sel ? solve(w, k) : V.slice(), tmax: Math.max(...d) / VW,
    };
    st.layer.classList.add('busy'); wind.disabled = true; reset.disabled = false; st.kick();
  }
  function clear() { F = null; st.layer.classList.remove('busy'); wind.disabled = false; reset.disabled = true; st.kick(); }

  // distance the wave has to travel from the fault to a point on cable k
  const dist = (k, u) => {
    const [a, b] = EDGES[k], L = len[k] * KM;
    return k === F.k ? Math.abs(u - FR) * L : Math.min(F.d[a] + u * L, F.d[b] + (1 - u) * L);
  };

  st.onFrame(dt => {
    const sp = dt > 1 ? 0 : dt;
    let t = 0;
    if (F) { F.t += (dt > 1 ? 1e3 : dt) * (F.t < 2.6 ? 1.0 : 3.2); t = F.t; }
    else { w = ease(w, S.w, dt, 0.35); V = solve(w, -1); }

    // Every point starts to sag when the wave reaches it, toward a floor that is lower the nearer it
    // is to the fault. After clearing, the healthy network relaxes to its new load flow.
    const rec = F && t > F.tc ? 1 - Math.exp(-(t - F.tc) / 4) : 0;
    const sag = (d, floor, tau) => { const ta = d / VW; return t < ta ? 1 : floor + (1 - floor) * Math.exp(-(Math.min(t, F.tc) - ta) / tau); };
    for (let i = 0; i < NN; i++) {
      Hp[i] = hOf(F ? F.Vpre[i] : V[i]);
      Hn[i] = F ? lerp(sag(F.d[i], F.floor[i], F.tau) * Hp[i], hOf(F.Vpost[i]), rec) : Hp[i];
    }
    const yAt = (k, u) => {
      const [a, b] = EDGES[k];
      if (!F) return lerp(Hn[a], Hn[b], u);
      const pre = lerp(Hp[a], Hp[b], u);
      if (k !== F.k) return lerp(sag(dist(k, u), lerp(F.floor[a], F.floor[b], u), F.tau) * pre, lerp(hOf(F.Vpost[a]), hOf(F.Vpost[b]), u), rec);
      const side = u <= FR ? 0 : 1, end = side ? b : a, gone = F.sel && t > F.open[side];
      if (gone && (side ? 1 - u : u) < BU / len[k]) return Hn[end];             // stub between node and open breaker stays live
      const r = Math.abs(u - FR) / (side ? 1 - FR : FR);                         // 0 at the fault, 1 at the cable end
      const y = sag(dist(k, u), F.floor[end] * r, F.tau * (0.1 + 0.9 * r)) * pre;
      return gone ? y * Math.exp(-(t - F.open[side]) / 0.8) : y;
    };
    const P = (k, u, out, o, lift) => {
      const [a, b] = EDGES[k];
      out[o] = lerp(NODES[a].x, NODES[b].x, u) + lift * nx; out[o + 1] = yAt(k, u) + lift * ny; out[o + 2] = lerp(NODES[a].z, NODES[b].z, u) + lift * nz;
    };

    const isolated = F && F.sel && t > F.tc;
    let nf = 0;
    for (let k = 0; k < NE; k++) {
      const [a, b] = EDGES[k], faulted = F && k === F.k;
      for (let j = 0; j <= SEG; j++) P(k, j / SEG, cbuf, 3 * j, 0);
      cables[k].set(cbuf);
      cables[k].material.color.copy(faulted && isolated ? cDead : cPos);

      // charge in motion: downhill on healthy cables, into the fault from both ends on the faulted one
      if (faulted) phF += sp * 2.4 / len[k]; else ph[k] += sp * 0.9 * clamp((GL / len[k]) * (Hn[a] - Hn[b]) / GAIN, -3, 3) / len[k];
      for (let n = 0; n < M; n++) {
        const o = (k * M + n) * 3; let u, show = true;
        if (faulted) {
          const side = n % 2, f = frac(n / M + phF);
          u = side ? 1 - f * (1 - FR) : f * FR;
          show = VW * t >= dist(k, u) && !(F.sel && t > F.open[side]) && Hn[side ? b : a] > 0.15;
        } else { u = frac(n / M + ph[k]); show = Math.max(Hn[a], Hn[b]) > 0.15; }
        if (show) P(k, u, flow.p, o, 1); else flow.p[o + 1] = 1e4;
      }

      // breakers: a square at each cable end. Amber while it sees the wave, hollow once open.
      for (let e = 0; e < 2; e++) {
        const o = (k * 2 + e) * 3, node = e ? b : a, u = e ? 1 - BU / len[k] : BU / len[k];
        const shown = F ? F.sel : S.sel;
        if (!shown) { brO.p[o + 1] = brI.p[o + 1] = 1e4; continue; }
        P(k, u, brO.p, o, 1.5); P(k, u, brI.p, o, 2);
        if (faulted && t > F.open[e]) brO.p[o + 1] = brI.p[o + 1] = Hn[node] + ny * 2;
        const open = faulted && t >= F.open[e], sees = F && !open && t >= F.ta[node] && t < F.ta[node] + (faulted ? T_OPEN : 1.1);
        const co = sees ? cFault : cInk, ci = open ? cSheet : co;
        brO.c.set([co.r, co.g, co.b], o); brI.c.set([ci.r, ci.g, ci.b], o);
      }

      // wavefront: where arrival flips along the cable
      if (F && t < F.tmax + 0.05) for (let j = 0; j < SEG && nf < 20; j++) {
        const u0 = j / SEG, u1 = (j + 1) / SEG;
        if ((VW * t >= dist(k, u0)) !== (VW * t >= dist(k, u1))) P(k, (u0 + u1) / 2, fronts.p, 3 * nf++, 2);
      }
    }
    fronts.geometry.setDrawRange(0, nf); fronts.touch(); flow.touch(); brO.touch(); brI.touch();

    const pp = [];
    NODES.forEach((n, i) => { pp.push(n.x, 0, n.z, n.x, Hn[i], n.z); tops.p.set([n.x + nx, Hn[i] + ny, n.z + nz], i * 3); if (n.wind) nl[i].pos.y = Math.max(Hn[i], 0.9); });
    posts.set(pp); tops.touch();
    if (F) { const [a, b] = EDGES[F.k]; mark.p.set([lerp(NODES[a].x, NODES[b].x, FR) + 2 * nx, 2 * ny, lerp(NODES[a].z, NODES[b].z, FR) + 2 * nz]); } else mark.p[1] = 1e4;
    mark.touch();
    if (!F) fb.forEach((L, k) => { L.pos.y = yAt(k, FR); });

    // node powers and status line
    const ww = F ? F.w : w, down = F && !F.sel && t > 2;
    NODES.forEach((n, i) => {
      const v = F ? lerp(F.Vpre[i], F.Vpost[i], rec) : V[i], p = n.wind ? 2 * ww : -2 * GD * (v - VREF);
      const txt = down ? '0 GW' : F && !isolated ? '…' : (p >= 0 ? '+' : '−') + fmt(Math.abs(p), 1) + ' GW';
      nl[i].say(n.name + '<span>' + txt + '</span>');
    });
    const gw = fmt(4 * ww, 1), tm = `<b>t = ${t.toFixed(1)} ms.</b> `;
    let m;
    if (!F) m = w < 0.03 ? 'No wind. The grid sits flat at its reference voltage. Raise the wind to tilt it.'
      : `<b>${gw} GW</b> runs downhill from two wind hubs to three onshore converters. Put a fault on a cable.`;
    else if (t < F.tmax) m = tm + 'The collapse spreads from the fault at about 200 km per millisecond.';
    else if (!F.sel) m = t < 9 ? tm + 'Nothing on the DC side can interrupt the current. Every converter blocks to save its IGBTs and the grid discharges into the fault.'
      : `The whole grid is down. The AC breakers open at about 60 ms and a restart takes seconds. <b>${gw} GW</b> interrupted.`;
    else if (t < F.tc) m = tm + 'Every breaker on the grid has seen the wave. Only the two on the faulted cable may open.';
    else if (t < F.tc + 14) m = tm + 'Both ends are open. The cable is isolated and the voltage recovers.';
    else m = `Cleared in <b>${F.tc.toFixed(1)} ms</b>. One cable is lost and the other six share the ${gw} GW between them.`;
    if (m !== msg) status.innerHTML = msg = m;
  });

  fig.querySelectorAll('input[name=prot]').forEach(r => r.addEventListener('change', () => { S.sel = r.value === 'dc'; if (F) clear(); st.kick(); }));
  wind.addEventListener('input', () => { S.w = wind.value / 100; wind.nextElementSibling.textContent = wind.value + ' %'; st.kick(); });
  reset.addEventListener('click', clear);
  S.sel = q('input[name=prot]:checked').value === 'dc'; S.w = w = wind.value / 100;   // a reload can restore the form
  wind.nextElementSibling.textContent = wind.value + ' %';
}
