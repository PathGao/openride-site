import { animate, inView, stagger } from 'motion';
import { startFirmware, bindKeyboard, keyButtons } from './fw.js';
import { DeviceFront } from './front.js';
import { setupNext } from './next.js';
import { drawBarEnds } from './barend.js';
import { setupRide } from './ride.js';
import { DESIGNS, drawDesign } from './mood.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const RM = document.documentElement.classList.contains('rm');   // prefers-reduced-motion: no entrances
// visible while any part of el is on screen
const watch = (el, obj) => inView(el, () => { obj.visible = true; return () => { obj.visible = false; }; }, { amount: 0 });
const press = (el, b) => el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));

const [manifest, lightDoc, R] = await Promise.all(['gen/manifest.json', 'gen/light-animations.json', 'gen/render/renders.json']
  .map(u => fetch(u).then(r => r.json())));
const src = manifest.openride;
$('#foot-src').textContent = `页面内容由脚本从 openride 仓库 ${src.branch} 分支 ${src.commit.slice(0, 7)}（${src.date.slice(0, 10)}）的构建产物生成，码表图由外壳模型渲染。`;
const FRONT = { '35': ['gen/render/front-35.webp', R['front-35']], '28': ['gen/render/front-28.webp', R['front-28']] };

// ---------- section index: a line per section on the left, a popover list on the phone ----------
const bar = $('.bar'), secs = $$('main > section[data-toc]');
const tocLinks = s => `<a href="#${s.id}"><span>${s.dataset.toc}</span></a>`;
$('#toc').innerHTML = secs.map(tocLinks).join('');
$('#toc-sheet nav').innerHTML = secs.map(tocLinks).join('');
$$('#toc-sheet a').forEach(a => a.addEventListener('click', () => $('#toc-sheet').hidePopover()));
for (const s of secs) inView(s, () => {   // the section crossing the middle of the screen is the current one
  $$(`.toc a, .toc-sheet a`).forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + s.id));
  $$('.toc a[aria-current], .toc-sheet a[aria-current]').forEach(a => a.setAttribute('aria-current', 'location'));
  $('#toc').dataset.theme = s.classList.contains('day') ? 'day' : 'night';
}, { margin: '-50% 0px -50% 0px', amount: 0 });
for (const s of [...secs, $('.foot')])   // the header takes the theme of the section under it
  inView(s, () => { bar.dataset.theme = s.classList.contains('day') ? 'day' : 'night'; }, { margin: '0px 0px -94% 0px', amount: 0 });

// ---------- hero firmware: replays a ride and drives the 3D device and every light edge on the page ----------
let hero = null, heroBusy = false;
async function bootHero() {
  heroBusy = true;
  const h = await startFirmware({ w: 320, h: 480, replay: true });
  h.scheme(2);   // night theme: the hero and the light edge section are night sections
  h.speed(16);   // past the first 20 s of the replay (sensor pop-ups while it starts up)
  for (let i = 0; i < 400 && h.rideS() < 20; i++) h.tick(100);
  h.speed(4);
  if ($('#hero-play').dataset.paused) h.pause(1);
  if (hero) h.setModelState(hero.modelState()); else h.modelInit(250, 20000, 250, 200);
  hero = h;
  heroBusy = false;
}
const heroView = { view: null, visible: false };

const LIVE = [['speed', '速度', 'km/h'], ['power', '功率', 'W'], ['hr', '心率', 'bpm'], ['cadence', '踏频', 'rpm'], ['grade', '坡度', '%']];
const liveEls = LIVE.map(([, name, unit]) => {
  const d = document.createElement('div');
  d.innerHTML = `<dt>${name} ${unit}</dt><dd>--</dd>`;
  $('#hero-live').append(d);
  return d.querySelector('dd');
});
const updateLive = () => LIVE.forEach(([k], i) => { liveEls[i].textContent = hero.field(k).split('\t')[1] || '--'; });
$('#hero-play').addEventListener('click', e => {
  const b = e.currentTarget, paused = !b.dataset.paused;
  if (paused) b.dataset.paused = 1; else delete b.dataset.paused;
  b.textContent = paused ? '继续回放' : '暂停回放';
  hero?.pause(paused ? 1 : 0);
});

// The firmware and the 3D view load after the page, independently: without WebGL the numbers, the light edge, the
// ride model and the plugin check still work. Until the 3D view is in, the hero shows gen/render/hero.webp.
const loaded = new Promise(r => { if (document.readyState === 'complete') r(); else addEventListener('load', r, { once: true }); });
const fwReady = loaded.then(bootHero).then(() => {
  $('#hero-status').textContent = '屏幕和光边由浏览器里运行的真固件驱动，正在 4 倍速回放一段 12 分钟的合成骑行（真实骑行录好后替换）。';
  $('#agents-md').textContent = hero.agentsMd();
  ride.ready(hero);
});
fwReady.catch(e => { $('#hero-status').textContent = '固件加载失败：' + e.message; console.error(e); });
loaded.then(async () => {
  const { Device3D, HERO_POSE } = await import('./device3d.js');
  heroView.view = new Device3D($('#hero-stage'), { widen: 2.4 });
  heroView.view.setPose(HERO_POSE);
  watch($('#hero-stage'), heroView);
  await Promise.all([fwReady, heroView.view.load('gen/device-35.glb')]);
  heroView.view.setNameplate('#FF8A00');
  heroView.view.setScreen(hero.frame());
  heroView.view.render();
  const c = $('#hero-stage canvas'), poster = $('#hero-stage .poster');
  const done = () => { poster.hidden = true; };
  if (RM) { c.style.opacity = 1; done(); } else animate(c, { opacity: [0, 1] }, { duration: 0.6 }).then(done);
  hero.light('boot', '');   // the light edge comes on with the firmware's start-up animation
}).catch(e => console.error('3D:', e));

// ---------- shell: the renders from every side ----------
const VIEWS = [['q45-35', '斜 45°'], ['front-35', '正面'], ['side-35', '侧面'], ['back-35', '背面'], ['exploded-35', '拆开']];
VIEWS.forEach(([f, name], i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', i === 0);
  b.addEventListener('click', () => {
    press($('#shell-views'), b);
    const img = $('#shell-img');
    img.src = `gen/render/${f}.webp`; img.alt = `3.5 寸码表${name}视图`;
    if (!RM) animate(img, { opacity: [0.3, 1] }, { duration: 0.35 });
  });
  $('#shell-views').append(b);
});
// the two shells side by side at the same scale, each with a screenshot of its own size
for (const [s, name, size] of [['28', '2.8 寸', '240x320'], ['35', '3.5 寸', '320x480']]) {
  const shotFile = manifest.screens[size].find(x => x.name === '04-data-8-night')?.file;
  const fig = document.createElement('figure');
  fig.style.setProperty('--h', R[`front-${s}`].h);
  $('#shell-sizes').append(fig);
  const [w, h] = size.split('x');
  new DeviceFront(fig, FRONT[s][1], { src: FRONT[s][0], screen: shotFile, alt: `${name}码表正面`, w, h });
  fig.insertAdjacentHTML('beforeend', `<figcaption>${name} · ${size.replace('x', '×')}</figcaption>`);
}

// ---------- light edge ----------
const STEPS = [
  { id: 'power_zone', preset: 'Z4', t: '中区 · 数据色', d: '平时中区显示心率区间、功率区间或骑行模型的目标功率，颜色和屏幕上的七级区间一致。', zones: true },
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
    (s.zones ? `<div class="zones">${ZONES.map((z, k) => `<button type="button" style="--c:var(--z${k + 1})" aria-label="中区显示 ${z}">${z}</button>`).join('')}</div>` : '');
  li.querySelector('button').addEventListener('click', () => playStep(i));
  li.querySelectorAll('.zones button').forEach((b, k) => b.addEventListener('click', () => playStep(i, `Z${k + 1}`)));
  stepsEl.append(li);
});
function playStep(i, preset) {
  stepsEl.querySelectorAll(':scope > li').forEach((li, k) => li.toggleAttribute('aria-current', k === i));
  stepsEl.children[i].setAttribute('aria-current', 'step');
  if (STEPS[i].zones) stepsEl.querySelectorAll('.zones button').forEach(b => b.setAttribute('aria-pressed', b.textContent === (preset || STEPS[i].preset)));
  hero?.light(STEPS[i].id, preset || STEPS[i].preset || '');
}
const edgeOn = { visible: false };
watch($('#edge-front'), edgeOn);
{ const stop = inView($('#edge-front'), () => { fwReady.then(() => playStep(0)); stop(); }, { amount: 0.4 }); }
const edgeFront = new DeviceFront($('#edge-front'), FRONT['35'][1],
  { src: FRONT['35'][0], onZone: z => hero?.light({ L: 'turn_left', C: 'lap', R: 'turn_right' }[z], '') });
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

// ---------- ride model ----------
const ride = setupRide({ inView, getHero: () => hero, front: FRONT['35'] });

// ---------- mood piece designs ----------
const flat = $('#mood-flat');
function showDesign(d, b) {
  press($('#mood-designs'), b);
  const img = $('#mood-img');
  img.src = `gen/render/mood-${d.id}.webp`; img.alt = `心情件「${d.name}」装在码表上`;
  $('#mood-name').textContent = d.name;
  $('#mood-desc').textContent = d.desc;
  drawDesign(flat, d);
  flat.setAttribute('aria-label', `心情件「${d.name}」平面图`);
  if (!RM) animate([img, flat], { opacity: [0.3, 1] }, { duration: 0.35 });
}
DESIGNS.forEach((d, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = d.name;
  b.addEventListener('click', () => showDesign(d, b));
  $('#mood-designs').append(b);
  if (i === 0) showDesign(d, b);
});
document.fonts?.ready.then(() => drawDesign(flat, DESIGNS.find(d => d.name === $('#mood-name').textContent)));

// ---------- screenshots in the device ----------
// The page picks shots by name and puts them on the render's screen, so a new firmware or enclosure only needs
// scripts/gen.sh run again.
const MAIN = '320x480';
function devices(host, names) {
  const by = Object.fromEntries(manifest.screens[MAIN].map(s => [s.name, s]));
  for (const s of names.map(n => by[n]).filter(Boolean)) {
    const fig = document.createElement('figure');
    host.append(fig);
    new DeviceFront(fig, FRONT['35'][1], { src: FRONT['35'][0], screen: s.file, alt: s.title });
    fig.insertAdjacentHTML('beforeend', `<figcaption>${s.title}</figcaption>`);
  }
}
devices($('#map-shots'), ['05-map-gaode', '08-turn-card', '24-map-osm-day', '07-map-osm-night']);
devices($('#plugin-shots'), ['16-alert-plugin', '03-data-8-day']);
const shot = (s, size) => { const [w, h] = size.split('x');
  return `<figure><img src="${s.file}" alt="${s.title}" loading="lazy" width="${w}" height="${h}"><figcaption>${s.title}</figcaption></figure>`; };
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
  if (bad === 0) { hero.light(id, ''); v.textContent = '通过检查，已在光边上播放（光边一节的码表上能看到）。'; v.dataset.ok = 1; }
  else v.textContent = '被拒绝：' + Object.entries(BAD).filter(([k]) => bad & k).map(([, t]) => t).join('、') + '。';
});

// ---------- next stage ----------
drawBarEnds($('#barends'));
const nextDemo = setupNext($('#next-demo'), $$('[data-next]'), FRONT['35'],
  manifest.screens[MAIN].find(s => s.name === '05-map-gaode')?.file);
{ const stop = inView($('#next-demo'), () => { nextDemo('left'); stop(); }, { amount: 0.6 }); }

// ---------- play: tabs, simulator, board, app ----------
let sim = null, simBusy = false, simDev = null, board = null;
const simOn = { visible: false };
function simDevice(size) {
  const [w, h] = size.split('x').map(Number);
  $('#sim-dev').replaceChildren();
  simDev = new DeviceFront($('#sim-dev'), FRONT[w === 240 ? '28' : '35'][1], { src: FRONT[w === 240 ? '28' : '35'][0], w, h, alt: '码表模拟器' });
  $('#sim-dev').dataset.size = size;
}
simDevice(MAIN);
async function bootSim() {
  if (simBusy) return;
  simBusy = true;
  const size = $('#sim-size').value, [w, h] = size.split('x').map(Number);
  sim = null;
  const s = await startFirmware({ w, h, replay: $('#sim-src').value === '1' });
  s.scheme(+$('#sim-scheme').value);
  if (s.replay) { s.speed(16); for (let i = 0; i < 400 && s.rideS() < 20; i++) s.tick(100); s.speed(4); }   // past the start-up pop-ups
  simDevice(size);
  sim = s;
  simBusy = false;
  // a change made while this one was booting was dropped by the guard above: boot again for it
  if ($('#sim-size').value !== size || ($('#sim-src').value === '1') !== s.replay) bootSim();
}
['#sim-size', '#sim-src'].forEach(s => $(s).addEventListener('change', bootSim));
$('#sim-scheme').addEventListener('change', e => sim?.scheme(+e.target.value));
keyButtons($('#sim-keys'), () => sim);
inView($('#sim-dev'), () => { simOn.visible = true; if (!sim && !simBusy) bootSim().catch(e => console.error(e)); return () => { simOn.visible = false; }; }, { amount: 0 });
// Only while the simulator is on screen: elsewhere the arrows and space scroll the page.
bindKeyboard(() => sim, () => simOn.visible);

$('#board-note').textContent = '主板 3D 视图由 kicad-cli 从 openride 的 hardware/mainboard 导出：思澈 SF32LB57 模组版，元件已摆好，还没有布线，所以看不到走线。两种外壳共用这一块主板。拖动旋转，滚轮缩放。';
$('#app-panel').innerHTML = manifest.app?.length
  ? `<p class="lede small">安卓 App 当前版本在模拟器（Android 14）里的截图，连的是 App 内置的演示码表。App 正在按组件重做，截图会随 openride 更新。</p><div class="shots">${manifest.app.map(a => `<figure class="app"><img src="${a.file}" alt="${a.title}" loading="lazy" width="1080" height="2400"><figcaption>${a.title}</figcaption></figure>`).join('')}</div>`
  : '<p class="lede small">App 截图还没有生成。</p>';
const tabs = $$('#deep-tabs [role=tab]');
async function selectTab(t) {
  tabs.forEach(x => { x.setAttribute('aria-selected', x === t); x.tabIndex = x === t ? 0 : -1; });
  $$('.tab').forEach(p => (p.hidden = p.dataset.panel !== t.dataset.tab));
  if (t.dataset.tab === 'board' && !board) {
    const { GlbView } = await import('./device3d.js');
    if (board) return;
    board = { view: new GlbView($('#board-stage')), visible: true };
    watch($('#board-stage'), board);
    await board.view.load('gen/mainboard.glb');
  }
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => selectTab(t));
  t.addEventListener('keydown', e => {   // ARIA tabs: arrows move between tabs, Home and End to the ends
    const k = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
    if (k === undefined) return;
    e.preventDefault();
    const n = tabs[(k + tabs.length) % tabs.length];
    n.focus(); selectTab(n);
  });
});

// ---------- entrances: each block comes in once, lightly ----------
if (!RM) {
  document.documentElement.classList.add('js-in');
  const once = (el, fn, amount = 0.2) => { const stop = inView(el, () => { fn(); stop(); }, { amount }); };
  for (const sec of $$('.block .wrap')) {
    const els = [...sec.querySelectorAll(':scope > .eyebrow, :scope > h2, :scope > .lede, :scope > div > .eyebrow, :scope > div > h2, :scope > div > .lede')];
    els.forEach(e => e.setAttribute('data-in', ''));
    once(sec, () => animate(els, { opacity: [0, 1], y: [24, 0] }, { duration: 0.6, ease: [0.2, 0.8, 0.2, 1], delay: stagger(0.05) }));
  }
  // devices with screenshots: settle from slightly lower, one after another
  for (const box of $$('.devices, .sizes')) {
    const figs = [...box.children];
    figs.forEach(f => f.setAttribute('data-in', ''));
    once(box, () => animate(figs, { opacity: [0, 1], y: [32, 0] }, { type: 'spring', stiffness: 260, damping: 30, delay: stagger(0.07) }));
  }
  const parts = $$('.barend');
  parts.forEach(e => e.setAttribute('data-in', ''));
  once($('#barends'), () => animate(parts, { opacity: [0, 1], y: [16, 0] }, { type: 'spring', stiffness: 420, damping: 40, delay: stagger(0.08) }));
}

// ---------- the loop ----------
let last = performance.now(), lastLive = 0;
function frame(now) {
  const dt = Math.min(now - last, 100);
  last = now;
  if (hero && !heroBusy) {
    if (hero.tick(dt)) bootHero().catch(e => console.error(e));   // replay ended: start over
    const px = hero.edgePx();
    const img = heroView.visible || edgeOn.visible ? hero.frame() : null;
    if (heroView.visible && heroView.view) { heroView.view.setScreen(img); heroView.view.setEdge(px); heroView.view.render(); }
    if (edgeOn.visible) { edgeFront.set(px); edgeFront.setScreen(img); }
    if (ride.visible) ride.front.set(px);
    if (now - lastLive > 250) { lastLive = now; updateLive(); }
  }
  if (sim && simOn.visible) { sim.tick(dt); simDev.setScreen(sim.frame()); }
  if (board?.visible) board.view.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
