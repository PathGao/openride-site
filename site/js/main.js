import { animate, inView, stagger } from 'motion';
import { startFirmware, bindKeyboard, keyButton, KEYS } from './fw.js';
import { DeviceFront } from './front.js';
import { setupNext } from './next.js';
import { drawBarEnds } from './barend.js';
import { setupRide } from './ride.js';
import { DESIGNS, drawDesign } from './mood.js';
import { u } from './ver.js';

const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const RM = document.documentElement.classList.contains('rm');   // prefers-reduced-motion: no entrances
// visible while any part of el is on screen
const watch = (el, obj) => inView(el, () => { obj.visible = true; return () => { obj.visible = false; }; }, { amount: 0 });
const press = (el, b) => el.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b));
// The firmware starts as soon as this module runs (it does not wait for the load event: that waited for every image
// and font). three.js starts after the first frame is painted, so the poster paints first.
const painted = new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
const nextFrame = () => new Promise(r => requestAnimationFrame(r));
// skip to the given ride time a few ticks per frame, so the page keeps scrolling while it does
async function skipTo(fw, s) {
  fw.speed(16);
  for (let i = 0; i < 400 && fw.rideS() < s; i++) { fw.tick(100); if (i % 40 === 39) await nextFrame(); }
  fw.speed(4);
}

const [manifest, lightDoc, R, F4] = await Promise.all(['gen/manifest.json', 'gen/light-animations.json', 'gen/render/renders.json', 'img/front-v4.json']
  .map(p => fetch(u(p)).then(r => r.json())));
// every file the manifest names, versioned (ver.js)
for (const list of [...Object.values(manifest.screens), manifest.app || [], manifest.boards || []]) for (const a of list) a.file = u(a.file);
const src = manifest.openride;
$('#foot-src').textContent = `页面内容由脚本从 openride 仓库 ${src.branch} 分支 ${src.commit.slice(0, 7)}（${src.date.slice(0, 10)}）的构建产物生成，码表图由外壳模型渲染。`;
// FRONT: the old enclosure's renders, kept where the light edge or the firmware's five keys are shown on the device.
// V4: the v4 draft drawing, for every still screenshot.
const FRONT = { '35': [u('gen/render/front-35.webp'), R['front-35']], '28': [u('gen/render/front-28.webp'), R['front-28']] };
const V4 = [u('img/front-v4.svg'), F4];
document.documentElement.style.setProperty('--front-ratio', R['front-35'].w / R['front-35'].h);

// ---------- section index and header theme, from the scroll position ----------
// The current section is the last one whose top has passed 40 % of the window height. Worked out on scroll (one
// frame at most), not with an observer on a zero-height line, which never reported an intersection.
const bar = $('.bar'), toc = $('#toc'), secs = $$('main > section[data-toc]');
const tocLinks = s => `<a href="#${s.id}"><span>${s.dataset.toc}</span></a>`;
toc.innerHTML = '<p class="toc-title">目录</p>' + secs.map(tocLinks).join('');
$('#toc-sheet nav').innerHTML = secs.map(tocLinks).join('');
$$('#toc-sheet a').forEach(a => a.addEventListener('click', () => $('#toc-sheet').hidePopover()));
const themed = [...secs, $('.foot')];
let current = null, pending = false;
function track() {
  pending = false;
  const line = innerHeight * 0.4;
  let cur = secs[0];
  for (const s of secs) if (s.getBoundingClientRect().top <= line) cur = s;
  if (cur !== current) {
    current = cur;
    $$('.toc a, .toc-sheet a').forEach(a => { if (a.hash === '#' + cur.id) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
  }
  const under = s => s.getBoundingClientRect().top <= 30 && s.getBoundingClientRect().bottom > 30;
  const head = themed.find(under) || cur;
  bar.dataset.theme = head.classList.contains('day') ? 'day' : 'night';
  toc.dataset.theme = cur.classList.contains('day') ? 'day' : 'night';
}
addEventListener('scroll', () => { if (!pending) { pending = true; requestAnimationFrame(track); } }, { passive: true });
addEventListener('resize', track);
track();

// ---------- hero firmware: replays a ride and drives the 3D device and the light edge section ----------
let hero = null, heroBusy = false;
async function bootHero() {
  heroBusy = true;
  const h = await startFirmware({ w: 320, h: 480, replay: true });
  h.scheme(2);   // night theme: the hero and the light edge section are night sections
  await skipTo(h, 20);   // past the start of the replay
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
const fwReady = bootHero().then(() => {
  $('#hero-status').textContent = '屏幕和光边由浏览器里运行的真固件驱动，正在 4 倍速回放一段 12 分钟的骑行。';
  showAgentsMd(hero.agentsMd());
  ride.ready(hero);
});
fwReady.catch(e => { $('#hero-status').textContent = '固件加载失败：' + e.message; console.error(e); });
const three = painted.then(() => import('./device3d.js'));
three.then(async ({ Device3D, HERO_POSE }) => {
  heroView.view = new Device3D($('#hero-stage'), { widen: 2.4 });
  heroView.view.setPose(HERO_POSE);
  watch($('#hero-stage'), heroView);
  await Promise.all([fwReady, heroView.view.load(u('gen/device-35.glb'))]);
  heroView.view.setNameplate('#D3CFC7');
  heroView.view.setScreen(hero.frame());
  heroView.view.render();
  const c = $('#hero-stage canvas'), poster = $('#hero-stage .poster');
  const done = () => { poster.hidden = true; };
  if (RM) { c.style.opacity = 1; done(); } else animate(c, { opacity: [0, 1] }, { duration: 0.6 }).then(done);
  hero.light('boot', '');   // the light edge comes on with the firmware's start-up animation
}).catch(e => console.error('3D:', e));

// ---------- shell: the v4 draft's front with a screenshot on its screen ----------
{ const fig = $('#shell-front');
  new DeviceFront(fig, V4[1], { src: V4[0], screen: manifest.screens['320x480'].find(x => x.name === '02-data-4')?.file, alt: '外壳草案正面：额头复古心情件，下巴烟灰光带，左右各两个侧键' });
  fig.append(fig.querySelector('figcaption')); }

// ---------- light edge ----------
const STEPS = [
  { id: 'power_zone', preset: 'Z4', t: '中区 · 数据色', d: '平时中区显示心率区间、功率区间或骑行模型的目标功率，颜色和屏幕上的七级区间一致。', zones: true },
  { id: 'turn_left', preset: '150 m', t: '左转 · 左肩闪', d: '离路口越近闪得越快。不用低头看屏幕，余光就知道往哪拐。' },
  { id: 'turn_right', preset: '150 m', t: '右转 · 右肩闪', d: '每次只亮一侧肩膀，和两肩一起亮的提醒分得开。' },
  { id: 'shift_up', t: '换挡 · 两肩向上流', d: '骑行模型建议换重档时，两肩对称地从下往上流三次；换轻档往下流。' },
  { id: 'radar_fast', t: '来车快速接近 · 两肩红闪', d: '雷达报有车快速接近，两肩一起红色快闪，盖过转向。每秒两次，不超过闪光安全上限。' },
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
function playStep(i, preset, clicked = true) {
  stepsEl.querySelectorAll(':scope > li').forEach((li, k) => li.toggleAttribute('aria-current', k === i));
  stepsEl.children[i].setAttribute('aria-current', 'step');
  if (STEPS[i].zones) stepsEl.querySelectorAll('.zones button').forEach(b => b.setAttribute('aria-pressed', b.textContent === (preset || STEPS[i].preset)));
  // with reduced motion the fast red flashing is swapped for the slow amber breathing of 来车接近
  hero?.light(RM && STEPS[i].id === 'radar_fast' ? 'radar_near' : STEPS[i].id, preset || STEPS[i].preset || '');
  if (clicked) seeDevice();
}
// before the device column has stuck, part of it can be below the window: bring all of it in
function seeDevice() {
  const r = $('#edge-front').getBoundingClientRect();
  if (r.top < 56 || r.bottom > innerHeight) $('#edge-front').scrollIntoView({ block: 'nearest', behavior: RM ? 'auto' : 'smooth' });
}
const edgeOn = { visible: false };
watch($('#edge-front'), edgeOn);
{ const stop = inView($('#edge-front'), () => { fwReady.then(() => playStep(0, undefined, false)); stop(); }, { amount: 0.4 }); }
const edgeFront = new DeviceFront($('#edge-front'), FRONT['35'][1],
  { src: FRONT['35'][0], onZone: z => hero?.light({ L: 'turn_left', C: 'lap', R: 'turn_right' }[z], '') });
{
  const list = $('#edge-list'), cats = {};
  for (const a of lightDoc.animations) (cats[a.cat] ||= []).push(a);
  for (const [cat, as] of Object.entries(cats)) {
    if (cat === '系统') continue;   // power, pairing, charging: not while riding
    // one closed group per occasion; the navigation group, the most used, starts open
    const g = document.createElement('details');
    g.className = 'edge-cat';
    g.open = cat === '导航';
    g.innerHTML = `<summary>${cat}<span>${as.length}</span></summary><div></div>`;
    for (const a of as) {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = a.name.replace(/（底层）$/, '');
      b.addEventListener('click', () => { hero?.light(a.id, ''); seeDevice(); });
      g.querySelector('div').append(b);
    }
    list.append(g);
  }
}

// ---------- ride model: its light edge thumbnail runs on a firmware of its own, so only the shift advice shows ----------
let rideFw = null;
const ride = setupRide({ inView, getHero: () => hero, getLight: () => rideFw, front: FRONT['35'] });
fwReady.then(() => startFirmware({ w: 240, h: 320, replay: false })).then(f => { rideFw = f; }).catch(e => console.error(e));

// ---------- mood piece designs: printed on the v4 draft's mood piece and shown flat ----------
const flat = $('#mood-flat');
const moodFront = new DeviceFront($('#mood-view'), V4[1], { src: u('img/front-v4-blank.svg'), mood: 'data:,',
  screen: manifest.screens['320x480'].find(x => x.name === '03-data-8-day')?.file, alt: '' });
function showDesign(d, b) {
  press($('#mood-designs'), b);
  $('#mood-name').textContent = d.name;
  $('#mood-desc').textContent = d.desc;
  drawDesign(flat, d);
  moodFront.setMood(flat.toDataURL());
  $('#mood-view').setAttribute('aria-label', `心情件「${d.name}」装在外壳草案上`);
  flat.setAttribute('aria-label', `心情件「${d.name}」平面图`);
  if (!RM) animate([$('#mood-view .df-mood'), flat], { opacity: [0.3, 1] }, { duration: 0.35 });
}
DESIGNS.forEach((d, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = d.name;
  b.addEventListener('click', () => showDesign(d, b));
  $('#mood-designs').append(b);
  if (i === 0) showDesign(d, b);
});
document.fonts?.ready.then(() => { drawDesign(flat, DESIGNS.find(d => d.name === $('#mood-name').textContent)); moodFront.setMood(flat.toDataURL()); });

// ---------- screenshots in the device ----------
// The page picks shots by name and puts them on the render's screen, so a new firmware or enclosure only needs
// scripts/gen.sh run again.
const MAIN = '320x480';
function devices(host, names) {
  const by = Object.fromEntries(manifest.screens[MAIN].map(s => [s.name, s]));
  for (const s of names.map(n => by[n]).filter(Boolean)) {
    const fig = document.createElement('figure');
    host.append(fig);
    new DeviceFront(fig, V4[1], { src: V4[0], screen: s.file, alt: s.title });
    fig.insertAdjacentHTML('beforeend', `<figcaption>${s.title}</figcaption>`);
  }
}
devices($('#map-shots'), ['05-map-gaode', '08-turn-card', '24-map-osm-day', '07-map-osm-night']);
devices($('#screens-main'), ['02-data-4', '03-data-8-day', '04-data-8-night', '05-map-gaode', '08-turn-card', '10-climb', '11-laps', '18-end-ride']);

// AGENTS.md as the firmware writes it: its opening, rendered (headings, paragraphs, tables, lists), the rest on demand
function showAgentsMd(md) {
  const esc = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/`([^`]+)`/g, '<code>$1</code>');
  const blocks = md.trim().split(/\n\s*\n/), html = blocks.map(b => {
    const lines = b.split('\n');
    if (/^#{1,6} /.test(b)) { const n = Math.min(4, b.match(/^#+/)[0].length + 2); return `<h${n}>${esc(b.replace(/^#+ /, ''))}</h${n}>`; }
    if (lines.every(l => l.trim().startsWith('|'))) {
      const rows = lines.filter(l => !/^\|[\s:|-]+\|$/.test(l.trim())).map(l => l.trim().replace(/^\||\|$/g, '').split('|').map(c => esc(c.trim())));
      return `<table><thead><tr>${rows[0].map(c => `<th>${c}</th>`).join('')}</tr></thead><tbody>${rows.slice(1).map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
    }
    if (lines.every(l => /^\s*[-*] /.test(l))) return `<ul>${lines.map(l => `<li>${esc(l.replace(/^\s*[-*] /, ''))}</li>`).join('')}</ul>`;
    return `<p>${esc(lines.join(' '))}</p>`;
  });
  $('#agents-md').innerHTML = html.slice(0, 5).join('') + (html.length > 5 ? `<details><summary>展开全文</summary>${html.slice(5).join('')}</details>` : '');
}

// plugins: the hero's firmware receives the plugin's alert and light animation; this device shows its screen and light
const pluginOn = { visible: false };
watch($('#plugin-dev'), pluginOn);
const pluginFront = new DeviceFront($('#plugin-dev'), FRONT['35'][1], { src: FRONT['35'][0], alt: '收到插件提醒的码表' });
const shot = (s, size) => { const [w, h] = size.split('x');
  return `<figure><img src="${s.file}" alt="${s.title}" loading="lazy" width="${w}" height="${h}"><figcaption>${s.title}</figcaption></figure>`; };
function showAll(size) {
  $('#all-shots').innerHTML = manifest.screens[size].filter(s => !s.name.includes('light')).map(s => shot(s, size)).join('');
}
showAll(MAIN);
for (const b of $$('#screens-size button')) b.addEventListener('click', () => { press($('#screens-size'), b); showAll(b.dataset.s); });
// App: each screen in the light and the dark theme side by side (pairs by the file name's -light / -dark ending)
{
  const pairs = [];
  for (const a of manifest.app || []) {
    const key = a.file.replace(/\?.*$/, '').replace(/-(light|dark)\.(png|webp)$/, '');
    let p = pairs.find(x => x.key === key);
    if (!p) pairs.push(p = { key, title: a.title.replace(/（夜间）$/, ''), shots: [] });
    p.shots.push(a);
  }
  const img = a => `<img src="${a.file}" alt="${a.title}" loading="lazy" width="1080" height="2400">`;
  $('#app-panel').innerHTML = pairs.length
    ? `<p class="lede small">安卓 App 新界面，在模拟器（Android 14）里截的，白天和夜间两套主题，和码表一样白天 C、夜间 B。</p>
       <div class="app-grid">${pairs.map(p => `<figure class="app-card"><div class="app-pair">${p.shots.map(img).join('')}</div><figcaption>${p.title}</figcaption></figure>`).join('')}</div>`
    : '<p class="lede small">App 截图还没有生成。</p>';
}

// ---------- plugins: the two global light rules, checked by the firmware ----------
const BAD = { 1: '一秒内闪超过 3 次', 2: '红蓝交替闪烁' };
for (const b of $$('[data-plugin]')) b.addEventListener('click', () => {
  const v = $('#plugin-verdict');
  delete v.dataset.ok;
  if (!hero) { v.textContent = '固件还没加载好。'; return; }
  const id = b.dataset.plugin, bad = hero.validate(id);
  if (bad < 0) { v.textContent = `固件里没有动画 ${id}。`; return; }
  if (bad === 0) {
    hero.light(id, '');
    if (id === 'plugin_tire_low') hero.pluginAlert('胎压低', '后轮 3.1 bar，低于设定的 4.0 bar', 8);
    v.textContent = '符合两条安全规则：码表弹出插件的提醒，中区按插件的动画闪。'; v.dataset.ok = 1;
  }
  else v.textContent = '不符合安全规则：' + Object.entries(BAD).filter(([k]) => bad & k).map(([, t]) => t).join('、') + '。';
});

// ---------- next stage ----------
drawBarEnds($('#barends'));
const nextDemo = setupNext($('#next-demo'), $$('[data-next]'), FRONT['35'], R.bar,
  manifest.screens[MAIN].find(s => s.name === '05-map-gaode')?.file);
{ const stop = inView($('#next-demo'), () => { nextDemo('left'); stop(); }, { amount: 0.6 }); }

// ---------- play: the device front with the simulator on its screen and a button beside each key ----------
const KEY_HINT = { K1: '返回', K2: '上翻', K3: '下翻', K4: '开始·确认', K5: '自定义' };
let sim = null, simBusy = false, simDev = null;
const simOn = { visible: false };
function simDevice(size) {
  const [w, h] = size.split('x').map(Number), s = w === 240 ? '28' : '35', info = FRONT[s][1];
  const host = $('#play-dev');
  host.replaceChildren();
  host.dataset.size = size;
  const wrap = document.createElement('div');
  wrap.className = 'play-device';
  host.append(wrap);
  simDev = new DeviceFront(wrap, info, { src: FRONT[s][0], w, h, alt: '码表模拟器' });
  for (const k of KEYS) {
    const at = info.keys?.[k.sub];
    if (!at) continue;
    const b = keyButton(k, () => sim);
    b.className = 'pkey';
    b.innerHTML = `<b>${KEY_HINT[k.sub]}</b><small>${k.sub}</small>`;
    b.setAttribute('aria-label', `${KEY_HINT[k.sub]}（${k.sub}）`);
    const side = at[1] > 0.8 ? 'bottom' : at[0] < 0.5 ? 'left' : 'right';
    b.dataset.side = side;
    // a left key's button sits outside the left edge (its right side at the device's left), and the other way round
    b.style.cssText = side === 'bottom' ? `left:${at[0] * 100}%;top:100%` : `top:${at[1] * 100}%;${side === 'left' ? 'right' : 'left'}:100%`;
    wrap.querySelector('.df').append(b);
  }
}
simDevice(MAIN);
async function bootSim() {
  if (simBusy) return;
  simBusy = true;
  const size = $('#sim-size').value, [w, h] = size.split('x').map(Number);
  sim = null;
  const s = await startFirmware({ w, h, replay: $('#sim-src').value === '1' });
  s.scheme(+$('#sim-scheme').value);
  if (s.replay) await skipTo(s, 20);   // past the start of the replay
  simDevice(size);
  sim = s;
  simBusy = false;
  // a change made while this one was booting was dropped by the guard above: boot again for it
  if ($('#sim-size').value !== size || ($('#sim-src').value === '1') !== s.replay) bootSim();
}
['#sim-size', '#sim-src'].forEach(s => $(s).addEventListener('change', bootSim));
$('#sim-scheme').addEventListener('change', e => sim?.scheme(+e.target.value));
inView($('#play-dev'), () => { simOn.visible = true; if (!sim && !simBusy) bootSim().catch(e => console.error(e)); return () => { simOn.visible = false; }; }, { amount: 0 });
// Only while the simulator is on screen: elsewhere the arrows and space scroll the page.
bindKeyboard(() => sim, () => simOn.visible);

// ---------- 3D models: the two shells and every board with a 3D view ----------
const MODELS = [
  { id: 'shell-35', name: '外壳 3.5 寸', glb: u('gen/device-35.glb'), shell: true, note: '旧版 3.5 寸外壳：光边块在屏幕上方，心情件嵌在光边块中间。拆开看内外两层外壳和里面的主板、电池。' },
  { id: 'shell-28', name: '外壳 2.8 寸', glb: u('gen/device-28.glb'), shell: true, note: '旧版 2.8 寸外壳，光边块和 3.5 寸一样，机身短一截。' },
  ...(manifest.boards || []).map(b => ({ id: b.file, name: b.title, glb: b.file,
    note: b.file.includes('mainboard') ? '主板：思澈 SF32LB57 模组版，元件已摆好，还没有布线，所以看不到走线。两种外壳共用这一块。' : `${b.title}，由 kicad-cli 从 openride 的 hardware 目录导出。` })),
];
const VIEWS = [['斜 45°', -Math.PI / 4, 0.1, 0], ['正面', 0, 0, 0], ['侧面', -Math.PI / 2, 0, 0], ['背面', Math.PI, 0, 0], ['拆开', -0.75, 0.12, 1]];
const mv = { visible: false, shell: null, board: null, cur: null };
watch($('#model-stage'), mv);
async function pickModel(m, b) {
  press($('#model-pick'), b);
  mv.cur = m;
  $('#model-note').textContent = m.note;
  $('#model-views').hidden = $('#model-explode').hidden = !m.shell;
  $('#model-ibom').hidden = !m.glb.includes('mainboard');
  const { Device3D, GlbView } = await three;
  const stage = $('#model-stage');
  if (!RM) animate(stage, { opacity: 0.35, scale: 0.97 }, { duration: 0.15 });   // dip while the next model loads
  if (m.shell) {
    mv.shell ||= new Device3D(Object.assign($('#model-stage').appendChild(document.createElement('div')), { className: 'mview' }), { interactive: true });
    await mv.shell.load(m.glb);
    mv.shell.setNameplate('#D3CFC7');
  } else {
    mv.board ||= new GlbView(Object.assign($('#model-stage').appendChild(document.createElement('div')), { className: 'mview' }));
    await mv.board.load(m.glb);
  }
  if (mv.cur !== m) return;
  mv.shell && (mv.shell.el.hidden = !m.shell);
  mv.board && (mv.board.el.hidden = !!m.shell);
  (m.shell ? mv.shell : mv.board).resize();
  if (!RM) animate(stage, { opacity: 1, scale: 1 }, { type: 'spring', stiffness: 320, damping: 26 });   // and settle in
}
MODELS.forEach((m, i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = m.name;
  b.addEventListener('click', () => pickModel(m, b));
  $('#model-pick').append(b);
});
VIEWS.forEach(([name, rotY, rotX, explode], i) => {
  const b = document.createElement('button');
  b.type = 'button'; b.textContent = name; b.setAttribute('aria-pressed', i === 0);
  b.addEventListener('click', () => {
    press($('#model-views'), b);
    $('#model-explode input').value = explode;
    mv.shell?.setPose({ rotY, rotX, explode });
    mv.shell?.controls.reset();
    fitExplode(explode);
  });
  $('#model-views').append(b);
});
// the camera backs off as the parts spread, so the exploded view stays inside the stage
function fitExplode(f) { if (mv.shell) { mv.shell.camera.position.setLength(3.4 + 2.2 * f); mv.shell.controls.update(); mv.shell.dirty = true; } }
$('#model-explode input').addEventListener('input', e => { mv.shell?.setPose({ explode: +e.target.value }); fitExplode(+e.target.value); });
{ const stop = inView($('#models'), () => { pickModel(MODELS[0], $('#model-pick button')).then(() => mv.shell.setPose({ rotY: VIEWS[0][1], rotX: VIEWS[0][2], explode: 0 })); stop(); }, { amount: 0 }); }

// ---------- entrances: each block comes in once, lightly ----------
if (!RM) {
  document.documentElement.classList.add('js-in');
  const once = (el, fn, amount = 0.2) => { const stop = inView(el, () => { fn(); stop(); }, { amount }); };
  for (const sec of $$('.block .wrap')) {
    const els = [...sec.querySelectorAll(':scope > .eyebrow, :scope > h2, :scope > .lede, :scope > div > .eyebrow, :scope > div > h2, :scope > div > .lede')];
    els.forEach(e => e.setAttribute('data-in', ''));
    // triggered by the heading, not by the whole block: a block taller than five windows never shows 20 % of itself
    if (els.length) once(els[0], () => animate(els, { opacity: [0, 1], y: [24, 0] }, { duration: 0.6, ease: [0.2, 0.8, 0.2, 1], delay: stagger(0.05) }), 0.5);
  }
  // devices with screenshots: settle from slightly lower, one after another
  for (const box of $$('.devices, .shell-view')) {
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
    const img = heroView.visible || edgeOn.visible || pluginOn.visible || (mv.visible && mv.cur?.id === 'shell-35') ? hero.frame() : null;
    if (heroView.visible && heroView.view) { heroView.view.setScreen(img); heroView.view.setEdge(px); heroView.view.render(); }
    if (edgeOn.visible) { edgeFront.set(px); edgeFront.setScreen(img); }
    if (pluginOn.visible) { pluginFront.set(px); pluginFront.setScreen(img); }
    if (mv.visible && mv.cur?.shell && mv.shell) { if (img) mv.shell.setScreen(img); mv.shell.setEdge(px); }
    if (now - lastLive > 250) { lastLive = now; updateLive(); }
  }
  if (rideFw && ride.visible) { rideFw.tick(dt); ride.front.set(rideFw.edgePx()); }
  if (sim && simOn.visible) { sim.tick(dt); simDev.setScreen(sim.frame()); simDev.set(sim.edgePx()); }
  if (mv.visible) (mv.cur?.shell ? mv.shell : mv.board)?.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
