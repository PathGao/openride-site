// The firmware (UI + core) as WebAssembly: one instance per screen. gen/fw.js is built by scripts/gen.sh.
import createFirmware from '../gen/fw.js';

export const KEYS = [
  { k: 0, label: '返回', sub: 'K1', keys: ['Escape', 'q'] },
  { k: 1, label: '▲', sub: 'K2', keys: ['ArrowUp', 'w'] },
  { k: 2, label: '▼', sub: 'K3', keys: ['ArrowDown', 's'] },
  { k: 3, label: '开始·确认', sub: 'K4', keys: ['Enter', ' '] },
  { k: 4, label: '自定义', sub: 'K5', keys: ['ArrowLeft', 'x'] },
];

export async function startFirmware({ w = 240, h = 320, replay = true } = {}) {
  const M = await createFirmware({ locateFile: f => new URL('../gen/' + f + new URL(import.meta.url).search, import.meta.url).href, print: () => {}, printErr: () => {} });
  const c = (name, ret, args) => M.cwrap(name, ret, args);
  const api = {
    w, h, replay,
    init: c('web_init', 'number', ['number', 'number', 'number']),
    tick: c('web_tick', 'number', ['number']),
    fb: c('web_fb', 'number', []),
    edge: c('web_edge', 'number', []),
    key: c('web_key', null, ['number', 'number']),
    speed: c('web_speed', null, ['number']),
    pause: c('web_pause', null, ['number']),
    rideS: c('web_ride_s', 'number', []),
    field: c('web_field', 'string', ['string']),
    scheme: c('web_scheme', null, ['number']),
    light: c('web_light', 'number', ['string', 'string']),
    validate: c('web_light_validate', 'number', ['string']),
    pluginAlert: c('web_plugin_alert', null, ['string', 'string', 'number']),
    agentsMd: c('web_agents_md', 'string', []),
    modelInit: c('web_model_init', null, ['number', 'number', 'number', 'number']),
    modelStep: c('web_model_step', 'number', ['number', 'number', 'number', 'number', 'number']),
  };
  const err = api.init(w, h, replay ? 1 : 0);
  if (err) throw new Error('固件初始化失败：' + err);
  const rgba = new ImageData(w, h);
  // RGB565 framebuffer -> ImageData
  api.frame = () => {
    const p = api.fb() >> 1, px = M.HEAPU16, d = rgba.data;
    for (let i = 0; i < w * h; i++) {
      const v = px[p + i], j = 4 * i;
      d[j] = (v >> 11) * 255 / 31; d[j + 1] = ((v >> 5) & 63) * 255 / 63; d[j + 2] = (v & 31) * 255 / 31; d[j + 3] = 255;
    }
    return rgba;
  };
  // 12 logical light positions: [r, g, b (0..255), v (0..1)]
  api.edgePx = () => {
    const p = api.edge() >> 2, f = M.HEAPF32, out = [];
    for (let i = 0; i < 12; i++) out.push([f[p + 4 * i], f[p + 4 * i + 1], f[p + 4 * i + 2], f[p + 4 * i + 3]]);
    return out;
  };
  // the ride model's whole state (a plain struct), to carry it into a fresh module
  const ms = c('web_model_state', 'number', []), mn = c('web_model_size', 'number', [])();
  api.modelState = () => M.HEAPU8.slice(ms(), ms() + mn);
  api.setModelState = b => { if (b.length !== mn) throw new Error('骑行模型状态大小不符'); M.HEAPU8.set(b, ms()); };
  api.modelOut = (...a) => { const p = api.modelStep(...a) >> 2; return Array.from(M.HEAPF32.subarray(p, p + 9)); };
  return api;
}

// Keyboard -> keys of a firmware instance while `active()` is true.
export function bindKeyboard(getApi, active) {
  const down = new Set();
  const find = e => KEYS.find(k => k.keys.includes(e.key));
  addEventListener('keydown', e => {
    const k = find(e); const api = getApi();
    if (!k || !api || !active() || e.target.closest('input,select,textarea')) return;
    e.preventDefault();
    if (!down.has(k.k)) { down.add(k.k); api.key(k.k, 1); }
  });
  addEventListener('keyup', e => {
    const k = find(e); const api = getApi();
    if (!k || !api || !down.has(k.k)) return;
    down.delete(k.k); api.key(k.k, 0);
  });
}

// On-screen keys: press and hold works (long press is a different action on the device).
export function keyButtons(el, getApi) { for (const k of KEYS) el.append(keyButton(k, getApi)); }
export function keyButton(k, getApi) {
    const b = document.createElement('button');
    b.type = 'button';
    b.innerHTML = `<span>${k.label}</span><small>${k.sub}</small>`;
    const up = () => { if (b.dataset.down) { delete b.dataset.down; getApi()?.key(k.k, 0); } };
    b.addEventListener('pointerdown', e => { e.preventDefault(); b.dataset.down = 1; getApi()?.key(k.k, 1); });
    b.addEventListener('pointerup', up);
    b.addEventListener('pointerleave', up);
    b.addEventListener('pointercancel', up);
    return b;
}
