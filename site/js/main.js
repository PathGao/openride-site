import { animate, scroll, inView, stagger } from 'motion';
import { startFirmware, bindKeyboard, keyButtons } from './fw.js';
import { Edge2D } from './edge2d.js';
import { setupNext } from './next.js';
import { drawBarEnds } from './barend.js';
import { setupRide } from './ride.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const RM = document.documentElement.classList.contains('rm');   // prefers-reduced-motion: no scroll story, no entrances
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ease = t => t * t * (3 - 2 * t);
// visible while any part of el is on screen
const watch = (el, obj) => inView(el, () => { obj.visible = true; return () => { obj.visible = false; }; }, { amount: 0 });
// a scroll scene: p is 0 when the section's top reaches the top of the screen, 1 when its bottom reaches the bottom
const scene = (el, fn) => scroll(fn, { target: el, offset: ['start start', 'end end'] });

const manifest = await fetch('gen/manifest.json').then(r => r.json());
const lightDoc = await fetch('gen/light-animations.json').then(r => r.json());
const src = manifest.openride;
$('#foot-src').textContent = `页面内容由脚本从 openride ${src.branch} 分支 ${src.commit.slice(0, 7)}（${src.date.slice(0, 10)}）的构建产物生成。`;

// ---------- header: takes the theme of the section under it ----------
const bar = $('.bar');
for (const s of $$('main > section, .foot'))
  inView(s, () => { bar.dataset.theme = s.classList.contains('day') ? 'day' : 'night'; }, { margin: '0px 0px -94% 0px', amount: 0 });

// ---------- hero firmware: replays a ride and drives the 3D device and every light edge on the page ----------
let hero = null, heroBusy = false, Device3D = null, GlbView = null, POSE0 = null;
async function bootHero() {
  heroBusy = true;
  const h = await startFirmware({ w: 320, h: 480, replay: true });
  h.scheme(2);   // night theme: the hero and the light edge scene are night sections
  // skip the first 20 s of the replay (sensor pop-ups while it starts up)
  h.speed(16);
  for (let i = 0; i < 400 && h.rideS() < 20; i++) h.tick(100);
  h.speed(4);
  if ($('#hero-play').dataset.paused) h.pause(1);
  if (hero) h.setModelState(hero.modelState()); else h.modelInit(250, 20000, 250, 200);
  hero = h;
  heroBusy = false;
}
const views = [];   // { view, visible }
const heroView = { view: null, visible: false };   // visible is tracked once the view exists
const moodView = { view: null, visible: false };

const LIVE = [['speed', '速度', 'km/h'], ['power', '功率', 'W'], ['hr', '心率', 'bpm'], ['cadence', '踏频', 'rpm'], ['grade', '坡度', '%']];
const liveEls = LIVE.map(([, name, unit]) => {
  const d = document.createElement('div');
  d.innerHTML = `<dt>${name} ${unit}</dt><dd>--</dd>`;
  $('#hero-live').append(d);
  return d.querySelector('dd');
});
function updateLive() {
  LIVE.forEach(([k], i) => { liveEls[i].textContent = hero.field(k).split('\t')[1] || '--'; });
}
$('#hero-play').addEventListener('click', e => {
  const b = e.currentTarget, paused = !b.dataset.paused;
  if (paused) b.dataset.paused = 1; else delete b.dataset.paused;
  b.textContent = paused ? '继续回放' : '暂停回放';
  hero?.pause(paused ? 1 : 0);
});

// The hero shows a poster (gen/poster-35.webp, the same view rendered by scripts/poster.mjs) until three.js, the
// enclosure model and the firmware are in; they load after the page has, so they never hold up the first paint.
// The firmware and the 3D view load independently: without WebGL the numbers, the ride model and the plugin check
// still work.
const fwReady = new Promise(r => { if (document.readyState === 'complete') r(); else addEventListener('load', r, { once: true }); })
  .then(bootHero).then(() => {
    $('#agents-md').textContent = hero.agentsMd();
    ride.ready(hero);
  });
fwReady.catch(e => { $('#hero-status').textContent = '固件加载失败：' + e.message; console.error(e); });
async function loadDevice() {
  ({ Device3D, GlbView, HERO_POSE: POSE0 } = await import('./device3d.js'));
  heroView.view = new Device3D($('#hero-stage'), { widen: 2.4 });
  moodView.view = new Device3D($('#mood-stage'), { interactive: true });
  views.push(heroView, moodView);
  watch($('#hero-stage'), heroView);
  watch($('#mood-stage'), moodView);
  heroView.view.setPose(heroPose(heroP));
  await Promise.all([fwReady, heroView.view.load('gen/device-35.glb'), moodView.view.load('gen/device-35.glb')]);
  for (const v of [heroView.view, moodView.view]) v.setNameplate(NP[0][1]);
  heroView.view.setScreen(hero.frame());
  heroView.view.render();
  const c = $('#hero-stage canvas');
  const poster = $('#hero-stage .poster');
  // the poster goes once the canvas is in, or it shows through when the device turns
  if (RM) { c.style.opacity = 1; poster.hidden = true; }
  else animate(c, { opacity: [0, 1] }, { duration: 0.6 }).then(() => { poster.hidden = true; });
  hero.light('boot', '');   // the light edge comes on with the firmware's start-up animation
  $('#hero-status').textContent = '屏幕和光边由浏览器里运行的真固件驱动，正在 4 倍速回放一段 12 分钟的合成骑行（真实骑行录好后替换）。';
}
const startLoad = () => loadDevice().catch(e => {
  $('#hero-status').textContent = '3D 模型加载失败：' + e.message;
  console.error(e);
});
if (document.readyState === 'complete') setTimeout(startLoad, 0);
else addEventListener('load', () => setTimeout(startLoad, 0), { once: true });

// ---------- hero scroll story: the device turns round, then comes apart ----------
function heroPose(p) {
  const a = ease(clamp((p - 0.06) / 0.4)), b = ease(clamp((p - 0.52) / 0.36));
  return { rotY: POSE0.rotY + a * Math.PI - b * Math.PI * 0.78, rotX: POSE0.rotX + 0.18 * b, explode: b };
}
let heroP = 0;
const heroText = $$('[data-hero=text]'), caps = $$('.caption');
// fades in over [a, a + .08], holds, fades out over [b - .08, b]
const window01 = (p, a, b) => Math.min(clamp((p - a) / 0.08), clamp((b - p) / 0.08));
if (!RM) scene($('#hero'), p => {
  heroP = p;
  const t = 1 - clamp(p / 0.1);
  for (const el of heroText) { el.style.opacity = t; el.style.translate = `0 ${(1 - t) * -30}px`; }
  [[0.16, 0.46], [0.6, 0.97]].forEach(([a, b], i) => {
    const o = window01(p, a, b);
    caps[i].style.opacity = o;
    caps[i].style.translate = `0 ${(1 - o) * 24}px`;
  });
  if (heroView.view) heroView.view.setPose(heroPose(p));
});

// ---------- light edge scene: five steps, one per stretch of scrolling ----------
const STEPS = [
  { id: 'power_zone', t: '中区 · 数据色', d: '平时中区显示心率区间、功率区间或骑行模型的目标功率，颜色和屏幕上的七级区间一致。', zones: true },
  { id: 'turn_left', preset: '150 m', t: '左转 · 左肩闪', d: '离路口越近闪得越快。不用低头看屏幕，余光就知道往哪拐。' },
  { id: 'turn_right', preset: '150 m', t: '右转 · 右肩闪', d: '每次只亮一侧肩膀，和两肩一起亮的提醒分得开。' },
  { id: 'shift_up', t: '换挡 · 两肩向上流', d: '骑行模型建议换重档时，两肩对称地从下往上流三次；换轻档往下流。' },
  { id: 'radar_fast', t: '后方来车 · 两肩红闪', d: '雷达报有车快速接近，两肩一起红色快闪，盖过转向。每秒两次，不超过闪光安全上限。' },
];
const ZONES = ['Z1', 'Z2', 'Z3', 'Z4', 'Z5', 'Z6', 'Z7'];
const stepsEl = $('#edge-steps');
STEPS.forEach((s, i) => {
  const li = document.createElement('li');
  li.innerHTML = `<button type="button"><span class="n">0${i + 1}</span><b>${s.t}</b><p>${s.d}</p></button>` +
    (s.zones ? `<div class="zones" aria-hidden="true">${ZONES.map((z, k) => `<span style="--c:var(--z${k + 1})">${z}</span>`).join('')}</div>` : '');
  li.querySelector('button').addEventListener('click', () => goStep(i));
  stepsEl.append(li);
});
let step = -1, stepTimer = 0, edgeOn = { visible: false };
function playStep() {
  const s = STEPS[step];
  if (!hero || !s) return;
  if (s.zones) {   // walk the zones Z2..Z5 so the colours show
    const z = 2 + ((performance.now() / 2600) | 0) % 4;
    hero.light(s.id, `Z${z}`);
    stepsEl.querySelectorAll('.zones span').forEach((e, k) => e.toggleAttribute('data-on', k === z - 1));
  } else hero.light(s.id, s.preset || '');
}
function setStep(i) {
  if (i === step) return;
  step = i;
  stepsEl.querySelectorAll('li').forEach((li, k) => li.toggleAttribute('aria-current', k === i));
  stepsEl.children[i].setAttribute('aria-current', 'step');
  clearInterval(stepTimer);
  if (!edgeOn.visible) return;
  playStep();
  stepTimer = setInterval(playStep, 2600);
}
// scroll to where the step is (the scene follows), or just show it when the page does not scroll-animate
function goStep(i) {
  if (RM) { step = -1; setStep(i); return; }
  const sec = $('#edge'), y = sec.offsetTop + (i + 0.5) / STEPS.length * (sec.offsetHeight - innerHeight);
  scrollTo({ top: y, behavior: 'smooth' });
}
inView($('#edge'), () => {
  edgeOn.visible = true;
  const s = step; step = -1; setStep(Math.max(0, s));
  return () => { edgeOn.visible = false; clearInterval(stepTimer); };
}, { amount: 0 });
if (!RM) scene($('#edge'), p => setStep(Math.min(STEPS.length - 1, Math.floor(p * STEPS.length))));
else setStep(0);

const edgeFront = new Edge2D($('#edge-front'), { onZone: z => hero?.light({ L: 'turn_left', C: 'lap', R: 'turn_right' }[z], ''), screen: true });
{
  const list = $('#edge-list'), cats = {};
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
      b.addEventListener('click', () => hero?.light(a.id, ''));
      g.append(b);
    }
    list.append(g);
  }
}

// ---------- ride model: the scroll scene and the sliders ----------
const ride = setupRide({ RM, scene, inView, getHero: () => hero });

// ---------- mood: the nameplate colour follows the scroll until someone picks one ----------
const NP = [['橙', '#FF8A00'], ['墨黑', '#1d1c1b'], ['雾白', '#e9e4dc'], ['湖蓝', '#2f6bd8'], ['苔绿', '#4f7a3a']];
const LE = [['烟灰（官方默认）', '#2a2c31', 0.96], ['透明', '#bfc6cc', 0.45], ['琥珀', '#7a3d10', 0.9]];
let moodManual = false;
const press = (el, b) => el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
function swatches(el, list, on) {
  list.forEach(([name, hex, op], i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.title = name; b.setAttribute('aria-label', name);
    b.style.setProperty('--c', hex);
    b.setAttribute('aria-pressed', i === 0);
    b.addEventListener('click', () => { press(el, b); on(hex, op, name); });
    el.append(b);
  });
}
swatches($('#sw-np'), NP, (hex, op, name) => { moodManual = true; moodView.view?.setNameplate(hex); $('#mood-name').textContent = name; });
swatches($('#sw-le'), LE, (hex, op) => moodView.view?.setEdgeBase(hex, op));
$('#explode').addEventListener('input', e => moodView.view?.setPose({ explode: +e.target.value }));
const mix = (a, b, t) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.substr(i, 2), 16) * (1 - t) + parseInt(b.substr(i, 2), 16) * t).toString(16).padStart(2, '0')).join('');
if (!RM) scene($('#mood'), p => {
  if (moodManual) return;
  const f = clamp((p - 0.1) / 0.8) * (NP.length - 1), i = Math.min(NP.length - 2, Math.floor(f)), t = ease(clamp((f - i - 0.35) / 0.3));
  moodView.view?.setNameplate(mix(NP[i][1], NP[i + 1][1], t));
  const k = Math.round(i + t);
  if ($('#mood-name').textContent !== NP[k][0]) { $('#mood-name').textContent = NP[k][0]; press($('#sw-np'), $('#sw-np').children[k]); }
});
// Shell: 3.5 inch shows the hero's firmware; 2.8 inch runs its own 240x320 instance while it is chosen.
let moodFw = null, moodShell = '35';
async function setShell(s) {
  moodShell = s;
  const fw = s === '28' ? await startFirmware({ w: 240, h: 320, replay: true }) : null;
  if (moodShell !== s) return;
  await moodView.view.load(`gen/device-${s}.glb`);   // Device3D.load keeps only the latest request
  if (moodShell !== s) return;   // another choice came in while this one loaded
  fw?.speed(4);
  moodFw = fw;
  moodView.view.setNameplate($('#sw-np [aria-pressed=true]').style.getPropertyValue('--c'));
  const le = LE.find(l => l[0] === $('#sw-le [aria-pressed=true]').title);
  moodView.view.setEdgeBase(le[1], le[2]);
  moodView.view.setPose({ explode: +$('#explode').value });
}
for (const b of $$('#mood-shell button')) b.addEventListener('click', () => {
  if (!moodView.view) return;
  press($('#mood-shell'), b);
  setShell(b.dataset.s).catch(e => console.error(e));
});

// ---------- screenshots ----------
// 320x480 (3.5 inch) is the main screen. The page picks shots by name and lays them out at their own size, so a
// redesigned firmware only needs scripts/gen.sh run again.
const MAIN = '320x480';
const shot = (s, size) => { const [w, h] = size.split('x');
  return `<figure><div class="frame"><img src="${s.file}" alt="${s.title}" loading="lazy" width="${w}" height="${h}"></div><figcaption>${s.title}</figcaption></figure>`; };
const pick = (size, names) => { const by = Object.fromEntries(manifest.screens[size].map(s => [s.name, s]));
  return names.map(n => by[n]).filter(Boolean).map(s => shot(s, size)).join(''); };
$('#map-shots').innerHTML = pick(MAIN, ['05-map-gaode', '08-turn-card', '24-map-osm-day', '07-map-osm-night']);
$('#plugin-shots').innerHTML = pick(MAIN, ['16-alert-plugin', '03-data-8-day']);
function showAll(size) {
  $('#all-shots').innerHTML = manifest.screens[size].filter(s => !s.name.includes('light')).map(s => shot(s, size)).join('');
}
showAll(MAIN);
for (const b of $$('#screens-size button')) b.addEventListener('click', () => { press($('#screens-size'), b); showAll(b.dataset.s); });

// ---------- plugins ----------
const BAD = { 1: '一秒内闪得太多', 2: '红蓝交替闪烁', 4: '用了两肩（插件只能用中区）', 8: '一次性动画太长', 16: '循环太快', 32: '亮度超限', 64: '轨道或关键帧太多', 128: '不在插件层' };
for (const b of $$('[data-plugin]')) b.addEventListener('click', () => {
  const v = $('#plugin-verdict');
  delete v.dataset.ok;
  if (!hero) { v.textContent = '固件还没加载好。'; return; }
  const id = b.dataset.plugin, bad = hero.validate(id);
  if (bad < 0) { v.textContent = `固件里没有动画 ${id}。`; return; }
  if (bad === 0) { hero.light(id, ''); v.textContent = '通过检查，已在光边上播放（往上滚到光边那一节能看到）。'; v.dataset.ok = 1; }
  else v.textContent = '被拒绝：' + Object.entries(BAD).filter(([k]) => bad & k).map(([, t]) => t).join('、') + '。';
});

// ---------- next stage ----------
drawBarEnds($('#barends'));
const nextDemo = setupNext($('#next-demo'), $$('[data-next]'));
{ const stop = inView($('#next-demo'), () => { nextDemo('left'); stop(); }, { amount: 0.6 }); }

// ---------- play: tabs, simulator, board, app ----------
let sim = null, simBusy = false, board = null;
const simOn = { visible: false };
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
  if (s.replay) { s.speed(16); for (let i = 0; i < 400 && s.rideS() < 20; i++) s.tick(100); s.speed(4); }   // past the start-up pop-ups
  sim = s;
  simBusy = false;
  // a change made while this one was booting was dropped by the guard above: boot again for it
  if ($('#sim-size').value !== `${w}x${h}` || ($('#sim-src').value === '1') !== s.replay) bootSim();
}
['#sim-size', '#sim-src'].forEach(s => $(s).addEventListener('change', bootSim));
$('#sim-scheme').addEventListener('change', e => sim?.scheme(+e.target.value));
keyButtons($('#sim-keys'), () => sim);
inView(simCanvas, () => { simOn.visible = true; if (!sim && !simBusy) bootSim().catch(e => console.error(e)); return () => { simOn.visible = false; }; }, { amount: 0 });
// Only while the simulator is on screen: elsewhere the arrows and space scroll the page.
bindKeyboard(() => sim, () => simOn.visible);

$('#board-note').textContent = `主板 3D 视图由 kicad-cli 从 openride 的 hardware/mainboard 导出：思澈 SF32LB57 模组版，元件已摆好，还没有布线，所以看不到走线。两种外壳共用这一块主板。拖动旋转，滚轮缩放。`;
const appPanel = $('#app-panel');
appPanel.innerHTML = manifest.app?.length
  ? `<p class="lede small">安卓 App 当前版本在模拟器（Android 14）里的截图，连的是 App 内置的演示码表。App 正在按组件重做，截图会随 openride 更新。</p><div class="shots">${manifest.app.map(a => `<figure class="app"><div class="frame"><img src="${a.file}" alt="${a.title}" loading="lazy" width="1080" height="2400"></div><figcaption>${a.title}</figcaption></figure>`).join('')}</div>`
  : '<p class="lede small">App 截图还没有生成。</p>';
const tabs = $$('#deep-tabs [role=tab]');
async function selectTab(t) {
  tabs.forEach(x => { x.setAttribute('aria-selected', x === t); x.tabIndex = x === t ? 0 : -1; });
  $$('.tab').forEach(p => (p.hidden = p.dataset.panel !== t.dataset.tab));
  if (t.dataset.tab === 'board' && !board) {
    ({ GlbView } = await import('./device3d.js'));
    if (board) return;
    board = { view: new GlbView($('#board-stage')), visible: true };
    watch($('#board-stage'), board);
    await board.view.load('gen/mainboard.glb');
    views.push(board);
  }
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectTab(t));
  t.addEventListener('keydown', e => {   // arrow keys move between tabs (ARIA tabs pattern)
    const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    const n = tabs[(k + tabs.length) % tabs.length];
    n.focus(); selectTab(n);
  });
});

// ---------- entrances: each block comes in once, the way its content would ----------
if (!RM) {
  document.documentElement.classList.add('js-in');
  const once = (el, fn, amount = 0.25) => { const stop = inView(el, () => { fn(); stop(); }, { amount }); };
  // headings and text rise into place, the eyebrow first
  for (const sec of $$('.block .wrap, .edge-all .wrap')) {
    const els = [...sec.querySelectorAll(':scope > .eyebrow, :scope > h2, :scope > .lede, :scope > div > .eyebrow, :scope > div > h2, :scope > div > .lede')];
    els.forEach(e => e.setAttribute('data-in', ''));
    once(sec, () => animate(els, { opacity: [0, 1], y: [28, 0] }, { duration: 0.7, ease: [0.2, 0.8, 0.2, 1], delay: stagger(0.06) }));
  }
  // screenshots: the frame opens from the bottom and the picture settles from slightly larger
  for (const box of $$('#map-shots, #plugin-shots')) {
    const figs = [...box.children];
    figs.forEach(f => f.setAttribute('data-in', ''));
    once(box, () => figs.forEach((f, i) => {
      animate(f, { opacity: [0, 1], clipPath: ['inset(30% 0 0 0 round 10px)', 'inset(0% 0 0 0 round 10px)'] }, { duration: 0.8, delay: i * 0.08, ease: [0.2, 0.8, 0.2, 1] });
      animate(f.querySelector('img'), { scale: [1.08, 1] }, { duration: 1, delay: i * 0.08, ease: [0.2, 0.8, 0.2, 1] });
    }), 0.2);
  }
  // hardware drawings: short and firm, no bounce
  const parts = $$('.barend');
  parts.forEach(e => e.setAttribute('data-in', ''));
  once($('#barends'), () => animate(parts, { opacity: [0, 1], y: [16, 0] }, { type: 'spring', stiffness: 420, damping: 40, delay: stagger(0.08) }));
  // the light animation buttons line up category by category
  const cats = $$('.edge-cat');
  cats.forEach(e => e.setAttribute('data-in', ''));
  once($('#edge-list'), () => animate(cats, { opacity: [0, 1], x: [-12, 0] }, { duration: 0.5, delay: stagger(0.05) }), 0.1);
}

// ---------- the loop ----------
const modelEdge = ride.miniEdge;
let last = performance.now(), lastLive = 0;
function frame(now) {
  const dt = Math.min(now - last, 100);
  last = now;
  if (hero && !heroBusy) {
    if (hero.tick(dt)) bootHero().catch(e => console.error(e));   // replay ended: start over
    const px = hero.edgePx();
    const img = heroView.visible || (moodView.visible && !moodFw) || edgeOn.visible ? hero.frame() : null;
    if (heroView.visible) { heroView.view.setScreen(img); heroView.view.setEdge(px); }
    if (moodView.visible && !moodFw) { moodView.view.setScreen(img); moodView.view.setEdge(px); }
    if (edgeOn.visible) { edgeFront.set(px); edgeFront.setScreen(img); }
    if (ride.visible) modelEdge.set(px);
    if (now - lastLive > 250) { lastLive = now; updateLive(); }
  }
  if (moodFw && moodView.visible) {
    if (moodFw.tick(dt)) { moodFw = null; setShell('28').catch(e => console.error(e)); }   // replay ended: start over
    else { moodView.view.setScreen(moodFw.frame()); moodView.view.setEdge(moodFw.edgePx()); }
  }
  if (sim && simOn.visible) { sim.tick(dt); simCtx.putImageData(sim.frame(), 0, 0); }
  for (const v of views) if (v.visible) v.view.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
