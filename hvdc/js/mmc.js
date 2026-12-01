// Fig. 4: a modular multilevel converter. An inserted submodule is drawn tall, because it holds
// voltage; a bypassed one is flat. The arm junction therefore sits at the AC terminal voltage.
import { THREE, makeStage, col, fmt } from './stage.js';

const NS = [2, 4, 6, 8, 12, 16, 24, 32, 48], UDC = 1050;

function thd(N, m) {
  const n = 2048; let b1 = 0, sq = 0;
  for (let q = 0; q < n; q++) {
    const a = (q + 0.5) / n * 2 * Math.PI, v = Math.round(N / 2 * (1 + m * Math.sin(a))) / N - 0.5;
    b1 += v * Math.sin(a); sq += v * v;
  }
  b1 = 2 * b1 / n; const rms2 = sq / n, f2 = b1 * b1 / 2;
  return Math.sqrt(Math.max(0, rms2 - f2) / f2);
}

export function initMMC(fig) {
  const host = fig.querySelector('.stage'), small = host.clientWidth < 640;
  const T = 4.4, ZL = [-3, 0, 3], XR = small ? 5.6 : 10.5, XL = small ? -2.4 : -4.4, RY = T / 2 + 0.14;
  const st = makeStage(host, { az: -32, el: 22, center: [(XR + XL) / 2, 0.55, 0], fit: [(XR - XL) * 0.848 + (small ? 5.6 : 6.4), (XR - XL) * 0.199 + 7.6] });
  if (!st) return;

  st.segs(ZL.flatMap(z => [0.5, 0, z, XR, 0, z]), 'rule', 1);                                   // 0 V datum under each trace
  st.segs([0, RY, ZL[0], 0, RY, ZL[2], 0, RY, ZL[0], XL, RY, ZL[0]], 'pos', 3);                  // DC rails
  st.segs([0, -RY, ZL[0], 0, -RY, ZL[2], 0, -RY, ZL[0], XL, -RY, ZL[0]], 'neg', 3);
  st.label('+525 kV', [XL, RY, ZL[0]], small ? { cls: 'p', ax: '0%', dy: -12 } : { cls: 'p', ax: '-100%', dx: -8 });
  st.label('−525 kV', [XL, -RY, ZL[0]], small ? { cls: 'm', ax: '0%', dy: 13 } : { cls: 'm', ax: '-100%', dx: -8 });
  st.label('upper arm', [-0.5, T / 4, ZL[0]], { cls: 'q', ax: '-100%', dx: -16 });
  st.label('lower arm', [-0.5, -T / 4, ZL[0]], { cls: 'q', ax: '-100%', dx: -16 });

  // submodules: one instanced box, three face tones so the stack reads as solid without lighting
  const MAXN = NS[NS.length - 1], geo = new THREE.BoxGeometry(1, 1, 1), nrm = geo.attributes.normal;
  const shade = new Float32Array(nrm.count * 3);
  for (let v = 0; v < nrm.count; v++) {
    const f = nrm.getY(v) > .5 ? 1 : nrm.getY(v) < -.5 ? .6 : Math.abs(nrm.getZ(v)) > .5 ? .84 : .68;
    shade.set([f, f, f], v * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(shade, 3));
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true }), 6 * MAXN);
  mesh.frustumCulled = false; mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); st.scene.add(mesh);
  const dummy = new THREE.Object3D(), names = ['l1', 'l2', 'l3'], cPh = names.map(col), cOff = col('rule');

  const K = small ? 170 : 300, DX = (XR - 0.5) / (K - 1), LAM = small ? 3.4 : 5.2;
  const tr = names.map(c => st.line(K, c, 2.2)), buf = new Float32Array(K * 3);
  const jd = st.dots(3, 0, 9, 'v');
  const nz = st.dir.z * 0.1;

  const S = { N: 8, m: 0.9 };
  st.onFrame((dt, t) => {
    const N = S.N, eps = Math.min(0.05, 0.3 * T / N), h = T / N - eps, th = t * 0.85 + 0.9;
    const nl = a => Math.round(N / 2 * (1 + S.m * Math.sin(a)));     // inserted in the lower arm
    const yj = n => -T / 2 + n * h + (N - n) * eps;                    // junction height = AC terminal voltage
    let idx = 0;
    for (let p = 0; p < 3; p++) {
      const a = th - p * 2.0944, n = nl(a); let y = -T / 2;
      for (let j = 0; j < 2 * N; j++) {
        const on = j < N ? j < n : j - N >= n, hh = on ? h : eps;
        dummy.position.set(0, y + hh / 2, ZL[p]); dummy.scale.set(0.9, Math.max(hh * (on ? 0.84 : 0.6), 0.012), 0.9); dummy.updateMatrix();
        mesh.setMatrixAt(idx, dummy.matrix); mesh.setColorAt(idx, on ? cPh[p] : cOff); idx++; y += hh;
      }
      for (let q = 0; q < K; q++) {
        const x = 0.5 + q * DX;
        buf[3 * q] = x; buf[3 * q + 1] = yj(nl(a - 2 * Math.PI * (x - 0.5) / LAM)); buf[3 * q + 2] = ZL[p];
      }
      tr[p].set(buf);
      jd.p.set([0, yj(n), ZL[p] + 0.46 + nz], p * 3); jd.c.set([cPh[p].r, cPh[p].g, cPh[p].b], p * 3);
    }
    mesh.count = idx; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true; jd.touch();
  });

  const q = sel => fig.querySelector(sel), iN = q('[data-k=n]'), iM = q('[data-k=m]');
  const upd = () => {
    S.N = NS[+iN.value]; S.m = iM.value / 100;
    iN.nextElementSibling.textContent = S.N; iM.nextElementSibling.textContent = iM.value + ' %';
    q('[data-r=lv]').textContent = S.N + 1;
    q('[data-r=st]').textContent = fmt(UDC / S.N, UDC / S.N < 100 ? 1 : 0) + ' kV';
    q('[data-r=thd]').textContent = fmt(thd(S.N, S.m) * 100, 1) + ' %';
    st.kick();
  };
  iN.addEventListener('input', upd); iM.addEventListener('input', upd); upd();
}
