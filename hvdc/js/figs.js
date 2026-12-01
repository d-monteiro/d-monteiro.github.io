// The flat figures: plain SVG and HTML, redrawn at the real pixel width so text never shrinks.
import { C, clamp, fmt, reduced } from './stage.js';

const watch = (el, draw) => { new ResizeObserver(draw).observe(el); draw(); };
const f1 = x => x.toFixed(1);

// Fig. 2: charging current against length
export function charging(fig) {
  const pl = fig.querySelector('.pl'), inp = fig.querySelector('input'), out = fig.querySelector('output'), say = fig.querySelector('.status');
  const IC = 7.6, IN = 1000, L0 = 2 * IN / IC, XM = 300;
  const ac = km => Math.sqrt(Math.max(0, 1 - (km / L0) ** 2));
  const draw = () => {
    const W = pl.clientWidth; if (!W) return;
    const H = Math.round(clamp(W * 0.4, 190, 290)), l = 44, r = 12, t = 26, b = 30;
    const X = km => l + km / XM * (W - l - r), Y = f => t + (1 - f) * (H - t - b);
    let d = ''; for (let km = 0; km < L0; km += 2) d += (km ? 'L' : 'M') + f1(X(km)) + ' ' + f1(Y(ac(km)));
    d += 'L' + f1(X(L0)) + ' ' + Y(0);
    const km = +inp.value, f = ac(km);
    pl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Usable share of cable rating against length, for an AC and a DC cable">
      ${[0, .25, .5, .75, 1].map(v => `<line class="ax" x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${v * 100} %</text>`).join('')}
      ${[0, 50, 100, 150, 200, 250, 300].map(v => `<text x="${X(v)}" y="${H - 8}" text-anchor="${v === 300 ? 'end' : 'middle'}">${v}${v === 300 ? ' km' : ''}</text>`).join('')}
      <path d="M${X(0)} ${Y(1)}H${X(XM)}" stroke="${C.pos}" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <path d="${d}" stroke="${C.l1}" stroke-width="2.6" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
      <line x1="${X(km)}" x2="${X(km)}" y1="${Y(1)}" y2="${Y(0)}" stroke="${C.ink}" stroke-width="1"/>
      <circle cx="${X(km)}" cy="${Y(1)}" r="5.5" fill="${C.sheet}" stroke="${C.pos}" stroke-width="2.2"/>
      <circle cx="${X(km)}" cy="${Y(f)}" r="5.5" fill="${C.sheet}" stroke="${C.l1}" stroke-width="2.2"/>
      <text class="k" x="${W - r}" y="${Y(1) - 10}" text-anchor="end">DC cable</text>
      <text class="k" x="${X(232)}" y="${Y(0.62)}" text-anchor="end">AC cable</text>
    </svg>`;
    out.textContent = km + ' km';
    say.innerHTML = f > 0
      ? `At <b>${km} km</b> the AC cable has <b>${Math.round(f * 100)} %</b> of its rating left for real power, with ${fmt(IC * km / 2)} A of charging current entering at each end. The DC cable has 100 %.`
      : `At <b>${km} km</b> the AC cable carries nothing but its own charging current. The DC cable has 100 %.`;
  };
  inp.addEventListener('input', draw); watch(pl, draw);
}

// Fig. 3: six-pulse bridge against firing angle
export function lcc(fig) {
  const pl = fig.querySelector('.pl'), inp = fig.querySelector('input'), out = fig.querySelector('output'), say = fig.querySelector('.status');
  const D = Math.PI / 180, ph = [th => Math.cos(th * D), th => Math.cos((th - 120) * D), th => Math.cos((th + 120) * D)];
  const mod = x => ((x % 360) + 360) % 360;
  const up = (th, al) => ph[Math.floor(mod(th - al + 60) / 120)](th);                 // a, b, c in turn, each for 120 degrees
  const lo = (th, al) => ph[[2, 0, 1][Math.floor(mod(th - al) / 120)]](th);
  const draw = () => {
    const W = pl.clientWidth; if (!W) return;
    const al = +inp.value, TH = W < 520 ? 540 : 720, l = 44, r = 12;
    const H1 = Math.round(clamp(W * 0.24, 130, 200)), H2 = Math.round(clamp(W * 0.17, 100, 150)), gap = 22, H = H1 + gap + H2 + 26;
    const X = th => l + th / TH * (W - l - r), Y1 = v => 6 + (1.12 - v) / 2.24 * (H1 - 12), Y2 = v => H1 + gap + 6 + (1.85 - v) / 3.7 * (H2 - 12);
    const path = (fn, Y) => { let d = ''; for (let th = 0; th <= TH; th += 1) d += (th ? 'L' : 'M') + f1(X(th)) + ' ' + f1(Y(fn(th))); return d; };
    let dp = '', dn = '';
    for (let th = 0; th < TH; th += 2) {
      const a = up(th + 1, al), b = lo(th + 1, al), s = `M${f1(X(th))} ${f1(Y1(a))}V${f1(Y1(b))}H${f1(X(th + 2))}V${f1(Y1(a))}Z`;
      if (a >= b) dp += s; else dn += s;
    }
    const mean = 1.654 * Math.cos(al * D), ticks = []; for (let th = 0; th <= TH; th += 180) ticks.push(th);
    pl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Six-pulse bridge waveforms at firing angle ${al} degrees">
      <line class="ax" x1="${l}" x2="${W - r}" y1="${Y1(0)}" y2="${Y1(0)}"/><line class="ax" x1="${l}" x2="${W - r}" y1="${Y2(0)}" y2="${Y2(0)}"/>
      ${ticks.map(th => `<line class="ax" x1="${X(th)}" x2="${X(th)}" y1="6" y2="${H - 26}"/><text x="${X(th)}" y="${H - 7}" text-anchor="${th === TH ? 'end' : th ? 'middle' : 'start'}">${th}°</text>`).join('')}
      <path d="${dp}" fill="${C.pos}" opacity=".16"/><path d="${dn}" fill="${C.neg}" opacity=".18"/>
      ${ph.map((fn, j) => `<path d="${path(fn, Y1)}" stroke="${[C.l1, C.l2, C.l3][j]}" stroke-width="1.1" fill="none"/>`).join('')}
      <path d="${path(th => up(th, al), Y1)}" stroke="${C.pos}" stroke-width="2.6" fill="none" stroke-linejoin="round"/>
      <path d="${path(th => lo(th, al), Y1)}" stroke="${C.neg}" stroke-width="2.6" fill="none" stroke-linejoin="round"/>
      <path d="${path(th => up(th, al) - lo(th, al), Y2)}" stroke="${C.ink}" stroke-width="2" fill="none" stroke-linejoin="round"/>
      <line x1="${l}" x2="${W - r}" y1="${Y2(mean)}" y2="${Y2(mean)}" stroke="${mean >= 0 ? C.pos : C.neg}" stroke-width="2" stroke-dasharray="7 5"/>
      <text x="${l - 8}" y="${Y1(0) + 4}" text-anchor="end">0</text><text x="${l - 8}" y="${Y2(0) + 4}" text-anchor="end">0</text>
      <text class="k" x="${l - 8}" y="${Y2(1.654) + 4}" text-anchor="end">U<tspan dy="3" font-size="9">d0</tspan></text>
      <text class="k h" x="${l + 10}" y="${Y2(mean) + (mean >= 0 ? -8 : 17)}">mean of U<tspan dy="3" font-size="9">d</tspan></text>
    </svg>`;
    out.textContent = al + '°';
    const c = Math.cos(al * D), qp = Math.abs(Math.tan(al * D));
    const ud = `<i>U</i><sub>d</sub> = <b>${c >= 0 ? '+' : '−'}${Math.abs(c).toFixed(2)}</b> <i>U</i><sub>d0</sub>. `;
    say.innerHTML = Math.abs(c) < 0.06 ? ud + 'Almost no average voltage: the bridge draws current and transfers nothing. All reactive.'
      : c > 0 ? `<b>Rectifier.</b> ${ud}Reactive power absorbed: about <b>${qp.toFixed(2)} × <i>P</i></b>.`
        : `<b>Inverter.</b> ${ud}Reactive power absorbed: about <b>${qp.toFixed(2)} × <i>P</i></b>. Extinction angle <i>γ</i> = 180° − <i>α</i> = <b>${180 - al}°</b>: the time the outgoing valve gets to recover. Much less and commutation fails.`;
  };
  inp.addEventListener('input', draw); watch(pl, draw);
}

// Fig. 6: hybrid DC breaker
export function breaker(fig) {
  const pl = fig.querySelector('.pl'), inp = fig.querySelector('input'), out = fig.querySelector('output'), say = fig.querySelector('.status'), play = fig.querySelector('[data-a=play]');
  const I0 = 1.9, UP = 3.5, T1 = 1, T2 = 3, IPK = I0 + UP * T2, DN = 1.75, T3 = T2 + IPK / DN, TA = -1, TB = 12, IM = 16;
  const cur = t => t < 0 ? I0 : t < T2 ? I0 + UP * t : t < T3 ? IPK - DN * (t - T2) : 0;
  const TXT = [
    'Normal operation. Load current takes the low-loss path, a fast mechanical disconnector in series with a small commutation switch. The main breaker carries nothing.',
    'Fault. The current rises at <i>U</i>/<i>L</i> = 3.5 kA/ms. Protection has about a millisecond to decide.',
    'The commutation switch opens and pushes the current into the main semiconductor breaker. The mechanical disconnector, now carrying nothing, opens without an arc. Its 2 ms set the pace of the whole device.',
    'The main breaker turns off. The current has nowhere to go but the surge arresters, which clamp at 1.5 times the line voltage. That voltage now opposes the source, and the current falls while the arresters absorb the energy stored in the line.',
    'Current zero, made rather than waited for. A residual-current disconnector isolates the line.',
  ];
  const draw = () => {
    const W = pl.clientWidth; if (!W) return;
    const t = +inp.value, st = t < 0 ? 0 : t < T1 ? 1 : t < T2 ? 2 : t < T3 ? 3 : 4, row = [0, 0, 1, 2, -1][st];
    // schematic
    const SH = 150, xs = Math.min(70, W * 0.13), xe = W - xs, ys = [28, 75, 122], bw = clamp(W * 0.3, 96, 190), cx = W / 2;
    const openA = clamp((t - T1) / (T2 - T1), 0, 1) * 32, swx = xs + (cx - bw / 2 - xs) * 0.5 - 17, lcsx = W < 520 ? cx + 6 : cx - bw / 2, lcsw = W < 520 ? xe - 14 - lcsx : bw;
    const wire = (y, on) => `stroke="${on ? C.pos : C.rule}" stroke-width="${on ? 3.4 : 2}" fill="none" stroke-linecap="round"`;
    const bx = (x, y, w, label, on) => `<rect x="${x}" y="${y - 15}" width="${w}" height="30" rx="15" fill="${C.sheet}" stroke="${on ? C.pos : C.ink}" stroke-width="${on ? 2.4 : 1.3}"/><text class="k" x="${x + w / 2}" y="${y + 4.5}" text-anchor="middle">${label}</text>`;
    const live = row >= 0;
    const sch = `
      <path d="M0 ${ys[1]}H${xs}M${xe} ${ys[1]}H${W}" ${wire(0, live)}/>
      <path d="M${xs} ${ys[0]}V${ys[2]}M${xe} ${ys[0]}V${ys[2]}" ${wire(0, false)}/>
      ${live && row !== 1 ? `<path d="M${xs} ${ys[1]}V${ys[row]}M${xe} ${ys[1]}V${ys[row]}" ${wire(0, true)}/>` : ''}
      <path d="M${xs} ${ys[0]}H${swx}M${swx + 34} ${ys[0]}H${xe}" ${wire(0, row === 0)}/>
      <path d="M${swx} ${ys[0]}L${f1(swx + 34 * Math.cos(openA * Math.PI / 180))} ${f1(ys[0] - 34 * Math.sin(openA * Math.PI / 180))}" stroke="${row === 0 ? C.pos : C.ink}" stroke-width="${row === 0 ? 3.4 : 2}" stroke-linecap="round"/>
      <circle cx="${swx}" cy="${ys[0]}" r="3.2" fill="${C.ink}"/><circle cx="${swx + 34}" cy="${ys[0]}" r="3.2" fill="${C.ink}"/>
      ${bx(lcsx, ys[0], lcsw, W < 520 ? 'commut. switch' : 'commutation switch', row === 0)}
      <path d="M${xs} ${ys[1]}H${xe}" ${wire(0, row === 1)}/>${bx(cx - bw / 2, ys[1], bw, 'main breaker', row === 1)}
      <path d="M${xs} ${ys[2]}H${xe}" ${wire(0, row === 2)}/>${bx(cx - bw / 2, ys[2], bw, 'surge arresters', row === 2)}`;
    // scope
    const PH = Math.round(clamp(W * 0.3, 170, 250)), y0 = SH + 22, l = 44, r = 12, H = y0 + PH + 28;
    const X = v => l + (v - TA) / (TB - TA) * (W - l - r), Y = v => y0 + (IM - v) / (IM + 2) * PH;
    let dac = ''; for (let v = 0; v <= TB; v += 0.1) dac += (v ? 'L' : 'M') + f1(X(v)) + ' ' + f1(Y(12 * Math.sin(Math.PI * v / 10)));
    const tEnd = (IM - I0) / UP;
    const sc = `
      ${[0, 4, 8, 12, 16].map(v => `<line class="ax" x1="${l}" x2="${W - r}" y1="${Y(v)}" y2="${Y(v)}"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${v}${v === 16 ? ' kA' : ''}</text>`).join('')}
      ${(W < 520 ? [0, 3, 6, 9, 12] : [0, 2, 4, 6, 8, 10, 12]).map(v => `<text x="${X(v)}" y="${H - 8}" text-anchor="${v === 12 ? 'end' : 'middle'}">${v}${v === 12 ? ' ms' : ''}</text>`).join('')}
      <path d="${dac}" stroke="${C.l3}" stroke-width="1.6" fill="none"/>
      <path d="M${X(T2)} ${Y(IPK)}L${X(tEnd)} ${Y(IM)}" stroke="${C.ink}" stroke-width="1.4" stroke-dasharray="5 5" fill="none"/>
      <path d="M${X(TA)} ${Y(I0)}H${X(0)}L${X(T2)} ${Y(IPK)}L${X(T3)} ${Y(0)}H${X(TB)}" stroke="${C.pos}" stroke-width="2.8" fill="none" stroke-linejoin="round" stroke-linecap="round"/>
      <text x="${X(tEnd) + 6}" y="${Y(IM) + 14}">no breaker</text>
      <text x="${X(5)}" y="${Y(12) - 8}" text-anchor="middle">AC fault</text>
      <line x1="${X(t)}" x2="${X(t)}" y1="${y0 - 6}" y2="${Y(-2)}" stroke="${C.ink}" stroke-width="1"/>
      <circle cx="${X(t)}" cy="${Y(cur(t))}" r="5.5" fill="${C.sheet}" stroke="${C.pos}" stroke-width="2.2"/>`;
    pl.innerHTML = `<svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Hybrid DC breaker: current path and current against time">${sch}${sc}</svg>`;
    out.textContent = (t < 0 ? '−' : '') + Math.abs(t).toFixed(1) + ' ms';
    say.innerHTML = `<b>${cur(t).toFixed(1)} kA.</b> ` + TXT[st];
  };
  let raf = 0;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; play.textContent = 'Play'; };
  play.addEventListener('click', () => {
    if (raf) return stop();
    if (reduced) {                                  // step through the stages instead of animating
      const stops = [-1, 0.5, 2, 5, 11], n = stops.findIndex(v => v > +inp.value + 0.01);
      inp.value = stops[n < 0 ? 0 : n]; return draw();
    }
    if (+inp.value >= TB - 0.05) inp.value = TA;
    play.textContent = 'Pause'; let last = performance.now();
    const step = now => {
      inp.value = Math.min(TB, +inp.value + (now - last) / 1000 * 1.7); last = now; draw();
      if (+inp.value >= TB) return stop();
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  });
  inp.addEventListener('input', () => { if (raf) stop(); draw(); });
  watch(pl, draw);
}

// Fig. 8: the voltage ladder
const RUNGS = [
  [1.1e6, '±1,100 kV', 'LCC record: 12 GW over 3,300 km', 1],
  [8e5, '±800 kV', 'LCC bulk transmission, and LCC–VSC hybrids', 1],
  [5.25e5, '±525 kV', 'VSC in cable, 2 GW', 1],
  [3.2e5, '±320 kV', 'VSC interconnectors and offshore links, about 1 GW', 1],
  [3e4, '±10 to ±100 kV', 'Medium-voltage DC: wind collection, ships, distribution', 0],
  [1500, '1.5 kV', 'Solar plants, batteries, rail', 1],
  [800, '800 V, ±400 V', 'AI racks', 0],
  [48, '48 V', 'Rack busbar today', 1],
  [0.8, '0.8 V', 'Processor core', 1],
];
const RAILS = [0, 0, 0, 0, 1, 2, 1, 2];          // between rung i and i+1: 0 none, 1 arriving, 2 commodity
export function ladder(fig) {
  const box = fig.querySelector('.ladder');
  const draw = () => {
    const W = box.clientWidth; if (!W) return;
    const narrow = W < 560, row = narrow ? 68 : 54, H = row * (RUNGS.length - 1) + 44;
    const xa = narrow ? 8 : 26, rw = narrow ? 42 : 64, xl = xa + rw + (narrow ? 16 : 26), Y = i => 22 + i * row;
    let s = '', html = '';
    RAILS.forEach((k, i) => {
      if (k) for (const x of [xa, xa + rw]) s += `<line x1="${x}" x2="${x}" y1="${Y(i)}" y2="${Y(i + 1)}" stroke="${C.ink}" stroke-width="3" ${k === 1 ? 'stroke-dasharray="6 6"' : ''}/>`;
    });
    RUNGS.forEach(([, name, what, solid], i) => {
      s += `<rect x="${xa - 5}" y="${Y(i) - 5.5}" width="${rw + 10}" height="11" rx="5.5" fill="${solid ? C.ink : C.sheet}" stroke="${C.ink}" stroke-width="2"/>`;
      html += `<div class="rung" style="left:${xl}px;top:${Y(i)}px;right:0"><b>${name}</b>${what}${solid ? '' : '. Pilots and first deployments.'}</div>`;
    });
    box.style.height = H + 'px';
    box.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" aria-hidden="true">${s}</svg>${html}`;
  };
  watch(box, draw);
}

// Fig. 9: copper needed per rack
export function copper(fig) {
  const box = fig.querySelector('.cu'), inp = fig.querySelector('input'), out = fig.querySelector('output'), J = 2;
  const draw = () => {
    const W = box.clientWidth; if (!W) return;
    const kW = +inp.value, sc = clamp((W - 250) / 102, 0.4, 1.25);
    box.innerHTML = [[48, '48 V'], [400, '400 V'], [800, '800 V']].map(([v, name]) => {
      const a = kW * 1000 / v, side = Math.sqrt(a / J);
      return `<figure><i style="width:${f1(side * sc)}px;height:${f1(side * sc)}px"></i><b>${name}</b><span>${fmt(a)} A<br>${fmt(side)} × ${fmt(side)} mm</span></figure>`;
    }).join('');
    out.textContent = fmt(kW) + ' kW';
  };
  inp.addEventListener('input', draw); watch(box, draw);
}
