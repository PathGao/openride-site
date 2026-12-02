// The device seen from the front: a picture of the enclosure with the firmware's screen (and light edge) laid over it.
// Two kinds of picture: the old enclosure rendered from its GLB (gen/render/front-*.webp, scripts/render.html; where the
// screen, the three zones and the 12 light positions are comes from gen/render/renders.json), and the v4 draft drawing
// (img/front-v4*.svg, img/front-v4.json: screen, keys and the mood piece, no light positions, so no light is drawn).
const ZONE_NAMES = ['左肩', '中区', '右肩'];
const pct = v => `${(v * 100).toFixed(3)}%`;
const STILL = Array.from({ length: 12 }, (_, i) => (i >= 4 && i < 8 ? [128, 214, 147, 0.8] : [0, 0, 0, 0]));   // centre zone, Z3 green
let moodId = 0;

export class DeviceFront {
  // screen: 'canvas' (firmware frames via setScreen), an image URL, or null for no screen
  // crop: show only the light block (a window on the top of the render)
  // a still (a screenshot on the screen) shows the centre zone lit, as the device is while riding
  // mood: a picture printed on the mood piece (info.mood: its box and outline as fractions of that box)
  constructor(host, info, { src, screen = 'canvas', alt = 'OpenRide 码表正面', onZone, crop = false, w = 320, h = 480, mood } = {}) {
    const box = document.createElement('div');
    box.className = 'df';
    box.style.aspectRatio = `${info.w} / ${info.h}`;
    const s = info.screen;
    const rect = `left:${pct(s.x)};top:${pct(s.y)};width:${pct(s.w)};height:${pct(s.h)}`;
    const shot = screen === 'canvas' ? `<canvas class="df-screen" width="${w}" height="${h}" style="${rect}" aria-hidden="true"></canvas>`
      : screen ? `<img class="df-screen" src="${screen}" alt="${alt}" loading="lazy" width="${w}" height="${h}" style="${rect}">` : '';
    // one glow per light position along the block: neighbours overlap, a moving light still shows where it is
    const gw = (info.block?.w || 0) / 5.5, m = info.mood, id = `dfm${moodId++}`;
    box.innerHTML = `<img class="df-body" src="${src}" alt="${screen === 'canvas' || !screen ? alt : ''}" width="${info.w}" height="${info.h}" loading="lazy">` +
      (mood && m ? `<svg class="df-mood" viewBox="0 0 1 1" preserveAspectRatio="none" style="left:${pct(m.x)};top:${pct(m.y)};width:${pct(m.w)};height:${pct(m.h)}" aria-hidden="true">` +
        `<clipPath id="${id}"><path d="${m.path}"/></clipPath><image href="${mood}" width="1" height="1" preserveAspectRatio="none" clip-path="url(#${id})"/>` +
        `<path d="${m.path}" fill="none" stroke="#6f685c" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>` : '') +
      (info.leds || []).map(([x, y]) => `<span class="df-glow" style="left:${pct(x)};top:${pct(y)};width:${pct(gw)}"></span>`).join('') + shot;
    if (onZone) info.zones.forEach(([x, y], k) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'df-hit'; b.setAttribute('aria-label', `光边${ZONE_NAMES[k]}`);
      b.style.cssText = `left:${pct(x)};top:${pct(y)};width:${pct(info.block.w / 3)}`;
      b.addEventListener('click', () => onZone('LCR'[k]));
      box.append(b);
    });
    if (crop) {   // a window from just above the block to just below it; the box keeps its full size and is clipped
      const y0 = Math.max(0, info.block.y - 0.04), y1 = info.block.y + info.block.h + 0.02;
      const win = document.createElement('div');
      win.className = 'df-crop';
      win.style.aspectRatio = `${info.w} / ${info.h * (y1 - y0)}`;
      box.style.top = pct(-y0 / (y1 - y0));
      win.append(box);
      host.append(win);
    } else host.append(box);
    this.box = box;
    this.glows = [...box.querySelectorAll('.df-glow')];
    const c = box.querySelector('canvas.df-screen');
    this.ctx = c?.getContext('2d');
    this.canvas = c;
    if (screen !== 'canvas') this.set(STILL);
  }
  setMood(url) { this.box.querySelector('.df-mood image')?.setAttribute('href', url); }
  setScreen(img) {
    if (!this.ctx) return;
    if (this.canvas.width !== img.width) { this.canvas.width = img.width; this.canvas.height = img.height; }
    this.ctx.putImageData(img, 0, 0);
  }
  // px: 12 x [r, g, b (0..255), v (0..1)], the firmware's light engine output
  set(px) {
    this.glows.forEach((e, i) => {
      const [r, g, b, v] = px[i];
      if (v > 0.01) e.style.setProperty('--c', `rgb(${r | 0},${g | 0},${b | 0})`);
      e.style.opacity = Math.min(1, v * 1.5).toFixed(3);
    });
  }
}
