// The device seen from the front as a flat picture: the v4 draft drawing (img/front-v4*.svg; img/front-v4.json has the
// screen, the keys and the mood piece as fractions of the picture) with a screenshot or the firmware's screen laid on
// it. Used for the stills, and in place of the 3D views when the browser has no WebGL.
const pct = v => `${(v * 100).toFixed(3)}%`;
let moodId = 0;

export class DeviceFront {
  // screen: 'canvas' (firmware frames via setScreen), an image URL, or null for no screen
  // mood: a picture printed on the mood piece (info.mood: its box and outline as fractions of that box)
  constructor(host, info, { src, screen = 'canvas', alt = 'OpenRide 码表正面', w = 320, h = 480, mood } = {}) {
    const box = document.createElement('div');
    box.className = 'df';
    box.style.aspectRatio = `${info.w} / ${info.h}`;
    const s = info.screen;
    const rect = `left:${pct(s.x)};top:${pct(s.y)};width:${pct(s.w)};height:${pct(s.h)}`;
    const shot = screen === 'canvas' ? `<canvas class="df-screen" width="${w}" height="${h}" style="${rect}" aria-hidden="true"></canvas>`
      : screen ? `<img class="df-screen" src="${screen}" alt="${alt}" loading="lazy" width="${w}" height="${h}" style="${rect}">` : '';
    const m = info.mood, id = `dfm${moodId++}`;
    box.innerHTML = `<img class="df-body" src="${src}" alt="${screen === 'canvas' || !screen ? alt : ''}" width="${info.w}" height="${info.h}" loading="lazy">` +
      (mood && m ? `<svg class="df-mood" viewBox="0 0 1 1" preserveAspectRatio="none" style="left:${pct(m.x)};top:${pct(m.y)};width:${pct(m.w)};height:${pct(m.h)}" aria-hidden="true">` +
        `<clipPath id="${id}"><path d="${m.path}"/></clipPath><image href="${mood}" width="1" height="1" preserveAspectRatio="none" clip-path="url(#${id})"/>` +
        `<path d="${m.path}" fill="none" stroke="#6f685c" stroke-width="1" vector-effect="non-scaling-stroke"/></svg>` : '') + shot;
    host.append(box);
    this.box = box;
    const c = box.querySelector('canvas.df-screen');
    this.ctx = c?.getContext('2d');
    this.canvas = c;
  }
  setMood(url) { this.box.querySelector('.df-mood image')?.setAttribute('href', url); }
  setScreen(img) {
    if (!this.ctx || !img) return;
    if (this.canvas.width !== img.width) { this.canvas.width = img.width; this.canvas.height = img.height; }
    this.ctx.putImageData(img, 0, 0);
  }
}
