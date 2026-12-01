// The device seen from the front: the render from the enclosure GLB (gen/render/front-*.webp, scripts/render.html)
// with the firmware's screen and light edge laid over it. Where the screen, the three zones and the 12 light positions
// are comes from gen/render/renders.json, so a new enclosure only needs scripts/gen.sh run again.
const ZONE_NAMES = ['左肩', '中区', '右肩'];
const pct = v => `${(v * 100).toFixed(3)}%`;
const STILL = Array.from({ length: 12 }, (_, i) => (i >= 4 && i < 8 ? [128, 214, 147, 0.8] : [0, 0, 0, 0]));   // centre zone, Z3 green

export class DeviceFront {
  // screen: 'canvas' (firmware frames via setScreen), an image URL, or null for no screen
  // crop: show only the light block (a window on the top of the render)
  // a still (a screenshot on the screen) shows the centre zone lit, as the device is while riding
  constructor(host, info, { src, screen = 'canvas', alt = 'OpenRide 码表正面', onZone, crop = false, w = 320, h = 480 } = {}) {
    const box = document.createElement('div');
    box.className = 'df';
    box.style.aspectRatio = `${info.w} / ${info.h}`;
    const s = info.screen;
    const rect = `left:${pct(s.x)};top:${pct(s.y)};width:${pct(s.w)};height:${pct(s.h)}`;
    const shot = screen === 'canvas' ? `<canvas class="df-screen" width="${w}" height="${h}" style="${rect}" aria-hidden="true"></canvas>`
      : screen ? `<img class="df-screen" src="${screen}" alt="${alt}" loading="lazy" width="${w}" height="${h}" style="${rect}">` : '';
    // one glow per light position along the block, sized so neighbours overlap into a band
    const gw = info.block.w / 3.2;
    box.innerHTML = `<img class="df-body" src="${src}" alt="${screen === 'canvas' || !screen ? alt : ''}" width="${info.w}" height="${info.h}" loading="lazy">` +
      info.leds.map(([x, y]) => `<span class="df-glow" style="left:${pct(x)};top:${pct(y)};width:${pct(gw)}"></span>`).join('') + shot;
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
  setScreen(img) {
    if (!this.ctx) return;
    if (this.canvas.width !== img.width) { this.canvas.width = img.width; this.canvas.height = img.height; }
    this.ctx.putImageData(img, 0, 0);
  }
  // px: 12 x [r, g, b (0..255), v (0..1)], the firmware's light engine output
  set(px) {
    px.forEach(([r, g, b, v], i) => {
      const e = this.glows[i];
      if (v > 0.01) e.style.setProperty('--c', `rgb(${r | 0},${g | 0},${b | 0})`);
      e.style.opacity = Math.min(1, v * 3).toFixed(3);
    });
  }
}
