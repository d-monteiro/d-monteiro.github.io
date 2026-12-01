// Fig. 1 and Fig. 5: the link itself. x runs along the line, y is voltage, z separates conductors.
import { makeStage, col, ease, clamp, lerp, frac, fmt } from './stage.js';

const U_KV = 525, P_MW = 2000, R_POLE = 4.8;
const I_A = P_MW * 1e6 / (2 * U_KV * 1e3);        // 1,905 A
const VS = 1.3, BH = 1.95;                          // world units per p.u. of pole voltage, half height of a converter hall
const DROP = 0.14;                                  // drawn pole drop at rated current (true: 1.75 %)

export function initLink(fig, full) {
  const host = fig.querySelector('.stage');
  const k = host.clientWidth < 640 ? 0.6 : 1;
  const X0 = -10 * k, XA = -4.4 * k, XB = 4.4 * k, X1 = 10 * k, BW = 0.75;
  const ZS = [-0.95, 0, 0.95], ZP = [-0.6, 0.6];
  const st = makeStage(host, { az: -24, el: 21, fit: [(X1 - X0) * 0.914 + (k < 1 ? 2.5 : 3.4), (X1 - X0) * 0.146 + 6.9] });
  if (!st) return;
  const nx = st.dir.x * 0.1, ny = st.dir.y * 0.1, nz = st.dir.z * 0.1;   // lift dots off their line, toward the camera

  // 0 V datum
  const g = [];
  for (const z of [-2, 2]) g.push(X0, 0, z, X1, 0, z);
  for (let n = 0; n <= 10; n++) { const x = lerp(X0, X1, n / 10); g.push(x, 0, -2, x, 0, 2); }
  st.segs(g, 'rule', 1);

  // converter stations: one hall per station, belt at neutral
  for (const x of [XA, XB]) {
    st.box(x - BW, x + BW, -BH, BH, -1.5, 1.5);
    st.segs([x - BW, 0, 1.5, x + BW, 0, 1.5, x - BW, 0, -1.5, x - BW, 0, 1.5], 'ink', 1);
  }

  // AC sides
  const NP = 96, AMP = 0.95, KL = 2 * Math.PI / (k < 1 ? 2.7 : 3.4);
  const ac = [0, 1].map(() => ['l1', 'l2', 'l3'].map(c => st.line(NP, c, 2)));
  const acBuf = new Float32Array(NP * 3);

  // DC side
  const xa = XA + BW, xb = XB - BW, M = k < 1 ? 9 : 16, ds = k < 1 ? 0.78 : 1;
  const cr = st.line(2, 'earth', 1.6), c1 = st.line(2, 'pos', 3), c2 = st.line(2, 'neg', 3);
  const posts = st.segs(new Float32Array(36), 'soft', 1);
  const dr = st.dots(M, 'earth', 6 * ds), d1 = st.dots(M, 'pos', 7 * ds), d2 = st.dots(M, 'neg', 7 * ds);
  const cPos = col('pos'), cNeg = col('neg'), cOff = col('l3');
  const tint = (out, u) => out.copy(cOff).lerp(u >= 0 ? cPos : cNeg, clamp(Math.abs(u) / 0.6, 0, 1));

  const lA = st.label('Rectifier', [XA, BH, -1.5], { dy: -13 }), lB = st.label('Inverter', [XB, BH, -1.5], { dy: -13 });
  if (k === 1) {
    st.label('AC grid, 50 Hz', [X0, -AMP, ZS[2]], { cls: 'q', ax: '0%', dy: 19 });
    st.label('AC grid, 60 Hz', [X1, AMP, ZS[0]], { cls: 'q', ax: '-100%', dy: -17 });
  }
  const l1 = st.label('+525 kV', [0, VS, ZP[0]], { cls: 'p', dy: -14 }), l2 = st.label('−525 kV', [0, -VS, ZP[1]], { cls: 'm', dy: 15 });
  const lr = full && k === 1 ? st.label('', [xa + (xb - xa) * 0.24, 0, 0], { cls: 'q', dy: 13 }) : null;

  const S = { P: 1, lcc: full, trip: false };
  let s = 1, i = 1, k2 = 1, phase = 0, p1 = 0, p2 = 0, pr = 0;

  st.onFrame(dt => {
    // LCC: current direction is fixed, polarity follows the power direction. VSC: the reverse.
    const sT = S.lcc ? (S.P < 0 ? -1 : 1) : 1;
    const flipping = Math.abs(s - sT) > 0.1;
    const iT = S.lcc ? Math.abs(S.P) * (flipping ? 0.08 : 1) : S.P;
    s = ease(s, sT, dt, 0.5); i = ease(i, iT, dt, 0.32); k2 = ease(k2, S.trip ? 0 : 1, dt, 0.3);
    const flow = clamp(s * i * 4, -1, 1), sp = dt > 1 ? 0 : dt;
    phase += sp * flow * 2.4; p1 += sp * i * 0.2; p2 -= sp * i * k2 * 0.2; pr -= sp * i * (1 - k2) * 0.2;

    for (let side = 0; side < 2; side++) {
      const a = side ? XB + BW : X0, b = side ? X1 : XA - BW, kk = side ? KL * 1.2 : KL, ph = side ? phase * 1.2 : phase;
      for (let j = 0; j < 3; j++) {
        for (let n = 0; n < NP; n++) {
          const x = lerp(a, b, n / (NP - 1));
          acBuf[3 * n] = x; acBuf[3 * n + 1] = AMP * Math.sin(kk * (x - a) - ph - j * 2.0944); acBuf[3 * n + 2] = ZS[j];
        }
        ac[side][j].set(acBuf);
      }
    }

    // pole potentials along the line, f in [-0.5, 0.5]; the drop follows the current
    const u1 = f => VS * (s - DROP * i * f), u2 = f => VS * (-s + DROP * i * f) * k2, ur = f => VS * 0.5 * DROP * i * (1 - k2) * f;
    c1.set([xa, u1(-.5), ZP[0], xb, u1(.5), ZP[0]]);
    c2.set([xa, u2(-.5), ZP[1], xb, u2(.5), ZP[1]]);
    cr.set([xa, ur(-.5), 0, xb, ur(.5), 0]);
    tint(c1.material.color, s); d1.material.color.copy(c1.material.color);
    tint(c2.material.color, -s * k2); d2.material.color.copy(c2.material.color);

    const put = (d, ph, u, z) => {
      for (let n = 0; n < M; n++) { const f = frac(n / M + ph); d.p[3 * n] = lerp(xa, xb, f) + nx; d.p[3 * n + 1] = u(f - .5) + ny; d.p[3 * n + 2] = z + nz; }
      d.touch();
    };
    put(d1, p1, u1, ZP[0]); put(d2, p2, u2, ZP[1]); put(dr, pr, ur, 0);
    d1.visible = Math.abs(i) > 0.01; d2.visible = k2 > 0.06 && Math.abs(i) > 0.01; dr.visible = k2 < 0.94 && Math.abs(i) > 0.01;

    const pp = [];
    for (const f of [-0.3, 0, 0.3]) { const x = lerp(xa, xb, f + .5); pp.push(x, 0, ZP[0], x, u1(f), ZP[0], x, 0, ZP[1], x, u2(f), ZP[1]); }
    posts.set(pp);

    // In Fig. 5 the labels name the conductor, so a polarity swap reads as a swap and not as nothing.
    const up = s >= 0, live2 = k2 > 0.5, t1 = !full ? '' : k < 1 ? 'cond. 1, ' : 'conductor 1, ', t2 = !full ? '' : k < 1 ? 'cond. 2, ' : 'conductor 2, ';
    l1.pos.y = u1(0); l1.dy = up ? -14 : 15; l1.say(t1 + (up ? '+' : '−') + '525 kV'); l1.el.className = 'lbl ' + (up ? 'p' : 'm');
    l2.pos.y = u2(0); l2.dy = up ? 15 : -14; l2.say(live2 ? t2 + (up ? '−' : '+') + '525 kV' : 'pole 2 out, 0 kV'); l2.pos.x = live2 || k < 1 ? 0 : (xb - xa) * 0.24; l2.el.className = 'lbl ' + (live2 ? (up ? 'm' : 'p') : 'q');
    lA.say(flow >= 0 ? 'Rectifier' : 'Inverter'); lB.say(flow >= 0 ? 'Inverter' : 'Rectifier');
    if (lr) lr.say(live2 ? '' : `return path, ${fmt(I_A * Math.abs(S.P))} A`);
  });

  const q = sel => fig.querySelector(sel);
  if (!full) {
    const inp = q('input[type=range]'), out = q('output');
    const upd = () => {
      const p = inp.value / 100, loss = 2 * (I_A * p) ** 2 * R_POLE / 1e6;
      S.P = p; out.textContent = inp.value + ' %';
      q('[data-r=P]').textContent = fmt(P_MW * p) + ' MW';
      q('[data-r=I]').textContent = fmt(I_A * p) + ' A';
      q('[data-r=L]').textContent = fmt(loss, 1) + ' MW';
      st.kick();
    };
    inp.addEventListener('input', upd); upd();
  } else {
    const status = q('.status'), trip = q('[data-a=trip]');
    const say = () => {
      const fwd = S.P > 0;
      const head = `<b>${fmt(S.trip ? P_MW / 2 : P_MW)} MW</b>, ${fwd ? 'left to right' : 'right to left'}. `;
      const body = fwd ? 'Conductor 1 is positive and its current runs left to right.'
        : S.lcc ? 'The LCC swapped polarity: conductor 1 is now negative. Its current still runs left to right, because thyristors conduct one way.'
          : 'The VSC kept polarity: conductor 1 is still positive. The current turned around.';
      const tail = S.trip ? ' Pole 2 is out. Half the power survives and its current comes back through the metallic return.' : '';
      status.innerHTML = head + body + tail; st.kick();
    };
    fig.querySelectorAll('input[name=conv]').forEach(r => r.addEventListener('change', () => { S.lcc = r.value === 'lcc'; say(); }));
    q('[data-a=rev]').addEventListener('click', () => { S.P = -S.P; say(); });
    trip.addEventListener('click', () => { S.trip = !S.trip; trip.setAttribute('aria-pressed', S.trip); trip.textContent = S.trip ? 'Restore pole 2' : 'Trip pole 2'; say(); });
    S.lcc = q('input[name=conv]:checked').value === 'lcc';   // a reload can restore the form to either state
    say();
  }
}
