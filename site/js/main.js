import { startFirmware, bindKeyboard, keyButtons } from './fw.js';
import { Device3D, GlbView } from './device3d.js';
import { Edge2D } from './edge2d.js';
import { setupNext } from './next.js';

const $ = s => document.querySelector(s);
const manifest = await fetch('gen/manifest.json').then(r => r.json());
const lightDoc = await fetch('gen/light-animations.json').then(r => r.json());
const anims = Object.fromEntries(lightDoc.animations.map(a => [a.id, a]));

const src = manifest.openride;
$('#foot-src').textContent = `页面内容由脚本从 openride ${src.branch} 分支 ${src.commit.slice(0, 7)}（${src.date.slice(0, 10)}）的构建产物生成。`;

// ---------- the hero firmware: replay, drives the 3D device and every light edge on the page ----------
let hero;
let heroBusy = false;
// The ride model section runs on the hero's module: a restart at the end of the replay carries its state over,
// so W'bal does not jump back to full in the middle of someone's dragging.
async function bootHero() {
  heroBusy = true;
  const h = await startFirmware({ w: 320, h: 480, replay: true });
  h.speed(+$('#hero-speed').value);
  if (hero) h.setModelState(hero.modelState()); else h.modelInit(250, 20000, 250, 200);
  hero = h;
  heroBusy = false;
}
const heroFailed = e => { $('#hero-loading').textContent = '加载失败：' + e.message; console.error(e); };

const views = [];          // { view, visible }
const watch = (el, obj) => new IntersectionObserver(es => { obj.visible = es[0].isIntersecting; }).observe(el);

const heroView = { view: new Device3D($('#hero-stage'), { hero: true }), visible: true };
watch($('#hero-stage'), heroView);
views.push(heroView);
const moodView = { view: new Device3D($('#mood-stage')), visible: false };
watch($('#mood-stage'), moodView);
views.push(moodView);

const edgeFront = new Edge2D($('#edge-front'), { onZone: z => playZone(z), screen: true });
const edgeVisible = { visible: false };
watch($('#edge-front'), edgeVisible);
const modelEdge = new Edge2D($('#model-edge'), { compact: true });

// Not awaited: the rest of the page sets itself up while the firmware and the model load; handlers check `hero`.
Promise.all([bootHero(), heroView.view.load('gen/device-35.glb'), moodView.view.load('gen/device-35.glb')]).then(() => {
  $('#hero-loading').remove();
  heroView.view.setNameplate(NP[0][1]);
  moodView.view.setNameplate(NP[0][1]);
  $('#agents-md').textContent = hero.agentsMd();
}, heroFailed);

// ---------- hero controls ----------
keyButtons($('#hero-keys'), () => hero);
$('#hero-play').addEventListener('click', e => {
  const p = e.currentTarget.getAttribute('aria-pressed') !== 'true';
  e.currentTarget.setAttribute('aria-pressed', p);
  e.currentTarget.textContent = p ? '继续回放' : '暂停回放';
  hero?.pause(p ? 1 : 0);
});
$('#hero-speed').addEventListener('change', e => hero?.speed(+e.target.value));

const LIVE = ['speed', 'power', 'hr', 'cadence', 'grade'];
const live = $('#hero-live');
const liveEls = LIVE.map(() => { const d = document.createElement('div'); live.append(d); return d; });
function updateLive() {
  LIVE.forEach((k, i) => {
    const [name, v, unit] = hero.field(k).split('\t');
    liveEls[i].innerHTML = `<small>${name}</small><b>${v}</b><span>${unit || ''}</span>`;
  });
  const t = hero.rideS() | 0;
  $('#hero-time').textContent = `${(t / 60) | 0}:${String(t % 60).padStart(2, '0')}`;
}

// ---------- light edge section ----------
const ZONE_ANIM = { L: 'turn_left', C: 'lap', R: 'turn_right' };
// Every click plays the animation once; a loop (a state on the device) plays for 6 s.
function play(id) { hero?.light(id, ''); }
function playZone(z) { play(ZONE_ANIM[z]); }
{
  const list = $('#edge-list');
  const cats = {};
  for (const a of lightDoc.animations) (cats[a.cat] ||= []).push(a);
  for (const [cat, as] of Object.entries(cats)) {
    if (cat === '系统') continue;   // power, pairing, charging: not while riding
    const g = document.createElement('div');
    g.className = 'edge-cat';
    g.innerHTML = `<h3>${cat}</h3>`;
    for (const a of as) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = a.name.replace(/（底层）$/, '');
      b.title = a.trigger || '';
      b.addEventListener('click', () => play(a.id));
      g.append(b);
    }
    list.append(g);
  }
  const hint = document.createElement('p');
  hint.className = 'note';
  hint.textContent = '点光边：左肩左转，右肩右转，中区计圈。常驻状态（记录中、心率区间这类）播 6 秒。没有点的时候，光边跟着首屏的回放走，回放里的换挡建议和来车也会出现在这里。';
  list.append(hint);
}

// ---------- plugins ----------
const BAD = { 1: '一秒内闪得太多', 2: '红蓝交替闪烁', 4: '用了两肩（插件只能用中区）', 8: '一次性动画太长', 16: '循环太快', 32: '亮度超限', 64: '轨道或关键帧太多', 128: '不在插件层' };
for (const b of document.querySelectorAll('[data-plugin]')) {
  b.addEventListener('click', () => {
    const v = $('#plugin-verdict');
    delete v.dataset.ok;
    if (!hero) { v.textContent = '固件还没加载好。'; return; }
    const id = b.dataset.plugin, bad = hero.validate(id);
    if (bad < 0) { v.textContent = `固件里没有动画 ${id}。`; return; }
    if (bad === 0) { hero.light(id, ''); v.textContent = '通过检查，已在光边上播放。'; v.dataset.ok = 1; }
    else v.textContent = '被拒绝：' + Object.entries(BAD).filter(([k]) => bad & k).map(([, t]) => t).join('、') + '。';
  });
}

// ---------- ride model ----------
const inputs = { grade: $('#in-grade'), ahead: $('#in-ahead'), power: $('#in-power'), cad: $('#in-cad') };
const fmt = { grade: v => `${v} %`, ahead: v => `${v} %`, power: v => `${v} W`, cad: v => `${v} rpm` };
const outs = { grade: $('#o-grade'), ahead: $('#o-ahead'), power: $('#o-power'), cad: $('#o-cad') };
for (const k in inputs) { const f = () => (outs[k].textContent = fmt[k](inputs[k].value)); inputs[k].addEventListener('input', f); f(); }
$('#model-reset').addEventListener('click', () => hero?.modelInit(250, 20000, 250, 200));

// speed from power on a grade: 80 kg, Crr 0.005, CdA 0.32, rho 1.2 (only to feed the model a plausible speed)
function speedFor(p, gradePct) {
  const th = Math.atan(gradePct / 100), fg = 80 * 9.81 * (Math.sin(th) + 0.005 * Math.cos(th)), k = 0.5 * 1.2 * 0.32;
  let lo = Math.sqrt(Math.max(0, -fg / k)), hi = 40;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; (m * (fg + k * m * m) < p ? (lo = m) : (hi = m)); }
  return lo;
}
const MAXW = 600;
let lastDir = 0;
function modelTick() {
  const p = +inputs.power.value, g = +inputs.grade.value, ga = +inputs.ahead.value, cad = +inputs.cad.value;
  const v = speedFor(p, g);
  const [wbal, zone, lo, hi, dir, front, rear, tcad] = hero.modelOut(p, cad, v, g, ga);
  $('#m-target').textContent = Number.isNaN(lo) ? '下坡，不给目标' : `${Math.round(lo)}–${Math.round(hi)} W`;
  const band = $('#m-band');
  band.hidden = Number.isNaN(lo);
  if (!band.hidden) { band.style.left = `${lo / MAXW * 100}%`; band.style.width = `${(hi - lo) / MAXW * 100}%`; }
  $('#m-needle').style.left = `${Math.min(p, MAXW) / MAXW * 100}%`;
  const inBand = p >= lo && p <= hi;
  $('#m-track').dataset.state = Number.isNaN(lo) ? '' : inBand ? 'in' : p > hi ? 'over' : 'under';
  $('#m-zone').textContent = zone ? `Z${zone}` : '--';
  const pct = Number.isNaN(wbal) ? 0 : Math.max(0, wbal / 20000);
  $('#m-wbal').textContent = Number.isNaN(wbal) ? '--' : `${(wbal / 1000).toFixed(1)} kJ · ${Math.round(pct * 100)} %`;
  $('#m-wfill').style.width = `${pct * 100}%`;
  $('#m-wfill').dataset.low = pct < 0.25 ? 1 : '';
  const shift = $('#m-shift');
  shift.dataset.dir = dir;
  $('#m-shift-t').textContent = dir === 1 ? '建议换重档' : dir === 2 ? '建议换轻档' : '当前档合适';
  $('#m-shift-s').textContent = `${(v * 3.6).toFixed(1)} km/h · 估算档位 ${front ? `前 ${front} · 后 ${rear}` : '--'}` +
    (dir && tcad ? ` · 换后约 ${tcad} rpm` : '');
  if (dir !== lastDir && dir) hero.light(dir === 1 ? 'shift_up' : 'shift_down', '');
  lastDir = dir;
}
let modelOn = false;
watch($('#model'), new Proxy({}, { set: (o, k, v) => { modelOn = v; return true; } }));
setInterval(() => { if (modelOn && hero) modelTick(); }, 250);

// ---------- mood ----------
const NP = [['橙', '#FF8A00'], ['墨黑', '#1d1c1b'], ['雾白', '#e9e4dc'], ['湖蓝', '#2f6bd8'], ['苔绿', '#4f7a3a']];
const LE = [['烟灰（官方默认）', '#2a2c31', 0.96], ['透明', '#bfc6cc', 0.45], ['琥珀', '#7a3d10', 0.9]];
function swatches(el, list, on) {
  list.forEach(([name, hex, op], i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.title = name; b.setAttribute('aria-label', name);
    b.style.setProperty('--c', hex);
    b.setAttribute('aria-pressed', i === 0);
    b.addEventListener('click', () => {
      el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
      on(hex, op);
      $('#mood-note').textContent = `心情件：${el.id === 'sw-np' ? name : $('#sw-np [aria-pressed=true]').title}。光边块：${el.id === 'sw-le' ? name : $('#sw-le [aria-pressed=true]').title}。`;
    });
    el.append(b);
  });
}
swatches($('#sw-np'), NP, hex => moodView.view.setNameplate(hex));
swatches($('#sw-le'), LE, (hex, op) => moodView.view.setEdgeBase(hex, op));
$('#explode').addEventListener('input', e => moodView.view.setExplode(+e.target.value));
// Shell: 3.5 inch shows the hero's firmware; 2.8 inch runs its own 240x320 instance while it is chosen.
let moodFw = null, moodShell = '35';
async function setShell(s) {
  moodShell = s;
  const fw = s === '28' ? await startFirmware({ w: 240, h: 320, replay: true }) : null;
  await moodView.view.load(`gen/device-${s}.glb`);
  if (moodShell !== s) return;   // another choice came in while this one loaded
  fw?.speed(+$('#hero-speed').value);
  moodFw = fw;
  moodView.view.setNameplate($('#sw-np [aria-pressed=true]').style.getPropertyValue('--c'));
  const le = LE.find(l => l[0] === $('#sw-le [aria-pressed=true]').title);
  moodView.view.setEdgeBase(le[1], le[2]);
  moodView.view.setExplode(+$('#explode').value);
}
for (const b of document.querySelectorAll('#mood-shell button')) b.addEventListener('click', () => {
  document.querySelectorAll('#mood-shell button').forEach(x => x.setAttribute('aria-pressed', x === b));
  setShell(b.dataset.s).catch(e => console.error(e));
});
$('#mood-note').textContent = '颜色是示意，外壳模型来自 openride 的 CadQuery 图纸。';

// ---------- screenshots ----------
// 320x480 (3.5 inch) is the main screen; the 2.8 inch one is a tab of the full list.
const MAIN = '320x480';
const shot = (s, size) => { const [w, h] = size.split('x');
  return `<figure><img src="${s.file}" alt="${s.title}" loading="lazy" width="${w}" height="${h}"><figcaption>${s.title}</figcaption></figure>`; };
const pick = (size, names) => { const by = Object.fromEntries(manifest.screens[size].map(s => [s.name, s]));
  return names.map(n => by[n]).filter(Boolean).map(s => shot(s, size)).join(''); };
$('#map-shots').innerHTML = pick(MAIN, ['05-map-gaode', '08-turn-card', '24-map-osm-day', '07-map-osm-night']);
$('#plugin-shots').innerHTML = pick(MAIN, ['16-alert-plugin', '03-data-8-day']);
function showAll(size) {
  $('#all-shots').innerHTML = manifest.screens[size].filter(s => !s.name.includes('light')).map(s => shot(s, size)).join('');
  $('#all-shots').dataset.size = size;
}
showAll(MAIN);
for (const b of document.querySelectorAll('#screens-size button')) b.addEventListener('click', () => {
  document.querySelectorAll('#screens-size button').forEach(x => x.setAttribute('aria-pressed', x === b));
  showAll(b.dataset.s);
});

// ---------- deep: tabs, simulator, board, app ----------
let sim, simBusy = false, simVisible = false, board;
const simCanvas = $('#sim-canvas'), simCtx = simCanvas.getContext('2d');
async function bootSim() {
  if (simBusy) return;
  simBusy = true;
  const [w, h] = $('#sim-size').value.split('x').map(Number);
  sim = null;
  const s = await startFirmware({ w, h, replay: $('#sim-src').value === '1' });
  simCanvas.width = w; simCanvas.height = h;
  simCanvas.dataset.size = `${w}x${h}`;
  s.scheme(+$('#sim-scheme').value);
  sim = s;
  simBusy = false;
  // a change made while this one was booting was dropped by the guard above: boot again for it
  if ($('#sim-size').value !== `${w}x${h}` || ($('#sim-src').value === '1') !== s.replay) bootSim();
}
['#sim-size', '#sim-src'].forEach(s => $(s).addEventListener('change', bootSim));
$('#sim-scheme').addEventListener('change', e => sim?.scheme(+e.target.value));
keyButtons($('#sim-keys'), () => sim);
watch(simCanvas, new Proxy({}, { set: (o, k, v) => { simVisible = v; if (v && !sim && !simBusy) bootSim(); return true; } }));
// Only while a device is on screen: elsewhere the arrows and space scroll the page.
bindKeyboard(() => (simVisible ? sim : hero), () => simVisible || heroView.visible);

$('#board-note').textContent = `主板 3D 视图由 kicad-cli 从 openride ${src.commit.slice(0, 7)} 的 hardware/mainboard 导出：思澈 SF32LB57 模组版，元件已摆好，还没有布线，所以这里看不到走线。两种外壳共用这一块主板。拖动旋转，滚轮缩放。`;
const appPanel = $('#app-panel');
if (manifest.app?.length) {
  appPanel.innerHTML = `<p class="note">安卓 App 当前版本在模拟器（Android 14）里的截图，连的是 App 内置的演示码表。目前有「码表设置」和「录骑行数据」两页，首页还在做。</p><div class="shots">${manifest.app.map(a => `<figure class="app"><img src="${a.file}" alt="${a.title}" loading="lazy" width="1080" height="2400"><figcaption>${a.title}</figcaption></figure>`).join('')}</div>`;
} else {
  appPanel.innerHTML = '<p class="note">App 页面原型还没有生成。</p>';
}
for (const t of document.querySelectorAll('#deep-tabs [role=tab]')) t.addEventListener('click', async () => {
  document.querySelectorAll('#deep-tabs [role=tab]').forEach(x => x.setAttribute('aria-selected', x === t));
  document.querySelectorAll('.tab').forEach(p => (p.hidden = p.dataset.panel !== t.dataset.tab));
  if (t.dataset.tab === 'board' && !board) {
    board = { view: new GlbView($('#board-stage')), visible: true };
    watch($('#board-stage'), board);
    await board.view.load('gen/mainboard.glb');
    views.push(board);
  }
});

setupNext($('#next-demo'), document.querySelectorAll('[data-next]'));

// ---------- the loop ----------
let last = performance.now(), lastLive = 0;
function frame(now) {
  const dt = Math.min(now - last, 100);
  last = now;
  if (hero && !heroBusy) {
    if (hero.tick(dt)) bootHero().catch(heroFailed);   // replay ended: start over
    const px = hero.edgePx();
    if (heroView.visible || (moodView.visible && !moodFw)) {
      const img = hero.frame();
      heroView.view.setScreen(img); heroView.view.setEdge(px);
      if (!moodFw) { moodView.view.setScreen(img); moodView.view.setEdge(px); }
    }
    edgeFront.set(px); modelEdge.set(px);
    if (edgeVisible.visible) edgeFront.setScreen(hero.frame());
    if (now - lastLive > 250) { lastLive = now; updateLive(); }
  }
  if (moodFw && moodView.visible) {
    if (moodFw.tick(dt)) { moodFw = null; setShell('28').catch(e => console.error(e)); }   // replay ended: start over
    else { moodView.view.setScreen(moodFw.frame()); moodView.view.setEdge(moodFw.edgePx()); }
  }
  if (sim && simVisible) { sim.tick(dt); simCtx.putImageData(sim.frame(), 0, 0); }
  for (const v of views) if (v.visible) v.view.render(now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
