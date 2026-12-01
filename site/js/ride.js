// The ride model section: a 6 km climb with a position slider, and sliders to try the model directly. Both run the
// firmware's core/model.c on the hero's module. The climb is ridden once up front from a fresh model state, so any
// position shows the same numbers whichever way you got there.
import { DeviceFront } from './front.js';

const $ = s => document.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const RIDER = [250, 20000, 250, 200];   // CP, W' (J), FTP, flat target (W)

// Route: distance (km), elevation (m). A flat start, a climb that gets steep near the top, a descent.
const ROUTE = [[0, 22], [0.8, 24], [1.4, 34], [2.2, 72], [2.9, 120], [3.4, 158], [3.7, 164], [4.3, 140], [5.2, 88], [6, 70]];
const LEN = 6;
const elev = d => { for (let i = 1; i < ROUTE.length; i++) if (d <= ROUTE[i][0]) {
  const [a, ea] = ROUTE[i - 1], [b, eb] = ROUTE[i]; return ea + (eb - ea) * (d - a) / (b - a); } return ROUTE.at(-1)[1]; };
const gradeAt = d => (elev(Math.min(LEN, d + 0.05)) - elev(Math.max(0, d - 0.05))) / 1;   // m per 100 m = %
// How the rider rides it: steady on the flat, pushing on the climb, soft-pedalling down.
const effort = g => g < -1 ? [110, 108] : g < 1.5 ? [195, 90] : g < 5 ? [235, 84] : g < 8 ? [290, 74] : [320, 66];

// grade colours as on the device (visual.md 2.2): <3 % Z3 green, 3-6 Z4, 6-9 Z5, 9-12 Z6, >=12 Z7
const gradeZone = g => g < 3 ? 3 : g < 6 ? 4 : g < 9 ? 5 : g < 12 ? 6 : 7;
const Z = k => `var(--z${k})`;

// speed from power on a grade: 80 kg, Crr 0.005, CdA 0.32, rho 1.2 (only to feed the model a plausible speed)
export function speedFor(p, gradePct) {
  const th = Math.atan(gradePct / 100), fg = 80 * 9.81 * (Math.sin(th) + 0.005 * Math.cos(th)), k = 0.5 * 1.2 * 0.32;
  let lo = Math.sqrt(Math.max(0, -fg / k)), hi = 40;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; (m * (fg + k * m * m) < p ? (lo = m) : (hi = m)); }
  return lo;
}

const W = 600, H = 200, PAD = 28;
const X = d => PAD + d / LEN * (W - PAD * 2), Y = e => H - 26 - (e - 0) / 180 * (H - 56);

function profileSvg() {
  const pts = Array.from({ length: 121 }, (_, i) => i / 120 * LEN);
  let fills = '';
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], g = gradeAt((a + b) / 2);
    fills += `<path d="M${X(a)} ${Y(0)} L${X(a)} ${Y(elev(a))} L${X(b)} ${Y(elev(b))} L${X(b)} ${Y(0)} Z" fill="${Z(gradeZone(g))}"/>`;
  }
  const road = pts.map((d, i) => `${i ? 'L' : 'M'}${X(d).toFixed(1)} ${Y(elev(d)).toFixed(1)}`).join(' ');
  const ticks = [0, 1, 2, 3, 4, 5, 6].map(k => `<text class="ax" x="${X(k)}" y="${H - 6}" text-anchor="middle">${k} km</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="路线剖面：6 公里，爬升约 140 米，坡度按码表的颜色着色">
    ${fills}<path class="road" d="${road}"/>${ticks}
    <text class="ax" x="${W - PAD}" y="${Y(160)}" text-anchor="end">160 m</text>
    <line id="r-cursor" x1="0" x2="0" y1="${Y(180)}" y2="${Y(0)}" stroke="#141414" stroke-width="1" stroke-dasharray="3 4"/>
    <circle id="r-ring" class="rider-ring" r="11"/><circle id="r-dot" class="rider" r="5"/>
  </svg>`;
}

const CELLS = `
  <div class="cell" id="c-grade"><div class="k"><span>坡度</span></div><div class="v"><span>--</span><small>%</small></div></div>
  <div class="cell" id="c-power"><div class="k"><span>功率</span><i>--</i></div><div class="v"><span>--</span><small>W</small></div></div>
  <div class="cell" id="c-target"><div class="k"><span>目标功率</span></div><div class="v"><span>--</span><small>W</small></div></div>
  <div class="cell" id="c-speed"><div class="k"><span>速度</span></div><div class="v"><span>--</span><small>km/h</small></div></div>
  <div class="cell wide" id="c-wbal"><div><div class="k"><span>W′bal 无氧储备</span></div><div class="v"><span>--</span><small>kJ</small></div><div class="bar-w"><div></div></div></div></div>
  <div class="cell wide" id="c-shift"><div><div class="k"><span>换挡建议</span></div><p class="adv">--</p></div><div class="mini" id="ride-edge"></div></div>`;

export function setupRide({ inView, getHero, getLight, front }) {
  $('#profile').innerHTML = profileSvg();
  $('#ride-cells').innerHTML = CELLS;
  const out = { visible: false, front: new DeviceFront($('#ride-edge'), front[1], { src: front[0], crop: true, alt: '码表光边' }), ready };
  inView($('#model'), () => { out.visible = true; return () => { out.visible = false; }; }, { amount: 0 });

  let table = null, pos = 0, lastDir = 0, shiftTimer = 0;
  const N = 240;
  // ride the whole route once with a fresh model; the sliders then start again from full W'bal
  function ready(hero) {
    hero.modelInit(...RIDER);
    table = [];
    for (let i = 0; i < N; i++) {
      const d = i / (N - 1) * LEN, g = gradeAt(d), ga = gradeAt(Math.min(LEN, d + 0.3)), [p, cad] = effort(g), v = speedFor(p, g);
      let o;
      for (let s = 0; s < 6; s++) o = hero.modelOut(p, cad, v, g, ga);   // 6 one-second steps per sample
      const [wbal, zone, lo, hi, dir] = o;
      table.push({ d, g, p, v, wbal, zone, lo, hi, dir });
    }
    show(pos);
    hero.modelInit(...RIDER);
  }
  const set = (id, v) => { $(`#${id} .v span`).textContent = v; };
  function show(p) {
    pos = p;
    const d = clamp(p) * LEN, x = X(d), y = Y(elev(d));
    $('#r-dot').setAttribute('cx', x); $('#r-dot').setAttribute('cy', y);
    $('#r-ring').setAttribute('cx', x); $('#r-ring').setAttribute('cy', y);
    $('#r-cursor').setAttribute('x1', x); $('#r-cursor').setAttribute('x2', x);
    if (!table) return;
    const r = table[Math.round(clamp(p) * (N - 1))];
    set('c-grade', r.g.toFixed(1));
    $('#c-grade').style.setProperty('--c', Z(gradeZone(r.g)));
    set('c-power', Math.round(r.p));
    $('#c-power .k i').textContent = r.zone ? `Z${r.zone}` : '--';
    $('#c-power').style.setProperty('--c', r.zone ? Z(r.zone) : 'transparent');
    // downhill the model gives no target: say so rather than show a number
    set('c-target', Number.isNaN(r.lo) ? '滑行' : `${Math.round(r.lo)}–${Math.round(r.hi)}`);
    $('#c-target small').textContent = Number.isNaN(r.lo) ? '不设目标' : 'W';
    set('c-speed', (r.v * 3.6).toFixed(1));
    const w = Number.isNaN(r.wbal) ? 0 : Math.max(0, r.wbal / RIDER[1]);
    set('c-wbal', Number.isNaN(r.wbal) ? '--' : (r.wbal / 1000).toFixed(1));
    $('#c-wbal .bar-w div').style.transform = `scaleX(${w})`;
    $('#c-wbal').style.setProperty('--c', w < 0.25 ? Z(5) : 'transparent');
    $('#c-shift .adv').textContent = r.dir === 1 ? '换重档' : r.dir === 2 ? '换轻档' : '当前档合适';
    // the light edge shows the advice when it changes, as on the device
    // the thumbnail plays the advice's own animation (light-animations.json) over and over while it holds, and goes
    // dark when the advice is to stay in gear
    if (r.dir !== lastDir) {
      clearInterval(shiftTimer);
      const id = r.dir === 1 ? 'shift_up' : r.dir === 2 ? 'shift_down' : null;
      if (id) { const go = () => getLight()?.light(id, ''); go(); shiftTimer = setInterval(go, 2600); }
    }
    lastDir = r.dir;
  }
  const posIn = $('#ride-pos');
  posIn.addEventListener('input', () => show(+posIn.value));
  show(+posIn.value);

  // jump to a part of the route
  const JUMP = [['平路', 0.08], ['爬坡', 0.45], ['登顶', 0.6], ['下坡', 0.85]];
  for (const [t, p] of JUMP) {
    const b = document.createElement('button');
    b.type = 'button'; b.textContent = t;
    b.addEventListener('click', () => { posIn.value = p; show(p); });
    $('#ride-jump').append(b);
  }

  // ---------- sliders ----------
  const inputs = { grade: $('#in-grade'), ahead: $('#in-ahead'), power: $('#in-power'), cad: $('#in-cad') };
  const fmt = { grade: v => `${v} %`, ahead: v => `${v} %`, power: v => `${v} W`, cad: v => `${v} rpm` };
  const outs = { grade: $('#o-grade'), ahead: $('#o-ahead'), power: $('#o-power'), cad: $('#o-cad') };
  for (const k in inputs) { const f = () => (outs[k].textContent = fmt[k](inputs[k].value)); inputs[k].addEventListener('input', f); f(); }
  $('#model-reset').addEventListener('click', () => getHero()?.modelInit(...RIDER));
  const MAXW = 600;
  let tryOn = false;
  inView($('#try-h').closest('section'), () => { tryOn = true; return () => { tryOn = false; }; }, { amount: 0 });
  setInterval(() => {
    const hero = getHero();
    if (!tryOn || !hero || !table) return;
    const p = +inputs.power.value, g = +inputs.grade.value, ga = +inputs.ahead.value, cad = +inputs.cad.value;
    const v = speedFor(p, g);
    const [wbal, zone, lo, hi, dir, front, rear, tcad] = hero.modelOut(p, cad, v, g, ga);
    $('#m-target').textContent = Number.isNaN(lo) ? '下坡，不给目标' : `${Math.round(lo)}–${Math.round(hi)} W`;
    const band = $('#m-band');
    band.hidden = Number.isNaN(lo);
    if (!band.hidden) { band.style.left = `${lo / MAXW * 100}%`; band.style.width = `${(hi - lo) / MAXW * 100}%`; }
    $('#m-needle').style.left = `${Math.min(p, MAXW) / MAXW * 100}%`;
    $('#m-track').dataset.state = Number.isNaN(lo) ? '' : p >= lo && p <= hi ? 'in' : p > hi ? 'over' : 'under';
    $('#m-zone').textContent = zone ? `Z${zone}` : '--';
    const pct = Number.isNaN(wbal) ? 0 : Math.max(0, wbal / RIDER[1]);
    $('#m-wbal').textContent = Number.isNaN(wbal) ? '--' : `${(wbal / 1000).toFixed(1)} kJ · ${Math.round(pct * 100)} %`;
    $('#m-wfill').style.width = `${pct * 100}%`;
    $('#m-wfill').dataset.low = pct < 0.25 ? 1 : '';
    $('#m-shift').dataset.dir = dir;
    $('#m-shift-t').textContent = dir === 1 ? '建议换重档' : dir === 2 ? '建议换轻档' : '当前档合适';
    $('#m-shift-s').textContent = `${(v * 3.6).toFixed(1)} km/h · 估算档位 ${front ? `前 ${front} · 后 ${rear}` : '--'}` +
      (dir && tcad ? ` · 换后约 ${tcad} rpm` : '');
  }, 250);

  return out;
}
