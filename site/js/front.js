// The device seen from the front: the render from the enclosure GLB (gen/render/front-*.webp, scripts/render.html)
// with the firmware's screen and light edge laid over it. Where the screen and the three light zones are comes from
// gen/render/renders.json, so a new enclosure only needs scripts/gen.sh run again.
const ZONE_NAMES = ['左肩', '中区', '右肩'];

export class DeviceFront {
  // screen: 'canvas' (firmware frames via setScreen) or an image URL; crop: show only the top (the light block)
  constructor(host, info, { src, screen = 'canvas', alt = 'OpenRide 码表正面', onZone, crop = false, w = 320, h = 480 } = {}) {
    const box = document.createElement('div');
    box.className = 'df';
    box.style.aspectRatio = `${info.w} / ${info.h}`;
    const pct = v => `${(v * 100).toFixed(3)}%`;
    const s = info.screen;
    const rect = `left:${pct(s.x)};top:${pct(s.y)};width:${pct(s.w)};height:${pct(s.h)}`;
    const shot = screen === 'canvas' ? `<canvas class="df-screen" width="${w}" height="${h}" style="${rect}" aria-hidden="true"></canvas>`
      : `<img class="df-screen" src="${screen}" alt="${alt}" loading="lazy" width="${w}" height="${h}" style="${rect}">`;
    const gw = info.block.w * 0.62;
    box.innerHTML = `<img class="df-body" src="${src}" alt="${screen === 'canvas' ? alt : ''}" width="${info.w}" height="${info.h}" loading="lazy">` +
      info.zones.map(([x, y]) => `<span class="df-glow" style="left:${pct(x)};top:${pct(y)};width:${pct(gw)}"></span>`).join('') + shot;
    if (onZone) info.zones.forEach(([x, y], k) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = 'df-hit'; b.setAttribute('aria-label', `光边${ZONE_NAMES[k]}`);
      b.style.cssText = `left:${pct(x)};top:${pct(y)};width:${pct(info.block.w / 3)}`;
      b.addEventListener('click', () => onZone('LCR'[k]));
      box.append(b);
    });
    if (crop) {   // a window on the light block: the box keeps its full size and is clipped
      const win = document.createElement('div');
      win.className = 'df-crop';
      const top = info.block.y + info.block.h * 1.35;
      win.style.aspectRatio = `${info.w} / ${info.h * top}`;
      win.append(box);
      host.append(win);
    } else host.append(box);
    this.box = box;
    this.glows = [...box.querySelectorAll('.df-glow')];
    const c = box.querySelector('canvas.df-screen');
    this.ctx = c?.getContext('2d');
    this.canvas = c;
  }
  setScreen(img) {
    if (!this.ctx) return;
    if (this.canvas.width !== img.width) { this.canvas.width = img.width; this.canvas.height = img.height; }
    this.ctx.putImageData(img, 0, 0);
  }
  // px: 12 x [r, g, b (0..255), v (0..1)], 4 per zone
  set(px) {
    this.glows.forEach((g, z) => {
      let r = 0, gr = 0, b = 0, v = 0;
      for (let i = z * 4; i < z * 4 + 4; i++) { r += px[i][0] * px[i][3]; gr += px[i][1] * px[i][3]; b += px[i][2] * px[i][3]; v += px[i][3]; }
      if (v > 0.01) g.style.setProperty('--c', `rgb(${r / v | 0},${gr / v | 0},${b / v | 0})`);
      g.style.opacity = Math.min(1, v / 4 * 1.8).toFixed(3);
    });
  }
}
