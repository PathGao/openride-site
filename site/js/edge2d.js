// Flat front view of the light block, coloured from the firmware's light engine. Shape and LED axes as openride
// docs/design/light-preview.html (visual.md §4): the trapezoid above the screen is one block with a small trapezoid
// window for the mood piece; two ribs behind it split left shoulder, centre and right shoulder. Units are the preview's
// (device 464 wide). The 12 logical positions are 4 per zone along each zone's axis. Zones are clickable when onZone is given.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent?.append(e);
  return e;
};
const pts = a => a.map(p => p.join(',')).join(' ');

const OUTER = [[0, 176], [118, 0], [346, 0], [464, 176]];
const WIN = [[128, 176], [168, 72], [296, 72], [336, 176]];
const RIB = [128, 336];
const AX = [[[64, 176], [123, 6]], [[128, 38], [336, 38]], [[341, 6], [400, 176]]];
const ZPOLY = [
  [[0, 176], [118, 0], [RIB[0], 0], [RIB[0], 176]],
  [[RIB[0], 0], [RIB[1], 0], [RIB[1], 176], WIN[2], WIN[1], [RIB[0], 176]],
  [[RIB[1], 0], [346, 0], [464, 176], [RIB[1], 176]],
];
const ZONES = [['L', '左肩'], ['C', '中区'], ['R', '右肩']];
const SCREEN = { x: 34, y: 206, w: 396, h: 594 };   // 3.5 inch, 320x480; the block is the same on both shells

export class Edge2D {
  constructor(host, { onZone, compact = false, screen = false } = {}) {
    const svg = el('svg', { viewBox: compact ? '-40 -40 544 256' : '-24 -24 512 872', role: 'img', 'aria-label': '码表正面的光边块' }, host);
    const id = 'g' + Math.random().toString(36).slice(2, 8);
    const defs = el('defs', {}, svg);
    for (const [k, sd] of [['bloom', 22], ['band', 7]]) {
      const f = el('filter', { id: `${id}-${k}`, x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
      el('feGaussianBlur', { stdDeviation: sd }, f);
    }
    ZPOLY.forEach((p, z) => el('polygon', { points: pts(p) }, el('clipPath', { id: `${id}-z${z}` }, defs)));
    el('path', { d: 'M0,176 L118,0 L346,0 L464,176 L464,820 L0,820 Z', class: 'e-body' }, svg);
    el('polygon', { points: pts(OUTER), class: 'e-block' }, svg);
    el('polygon', { points: pts(WIN), class: 'e-win' }, svg);
    el('polygon', { points: pts([[WIN[0][0] + 10, 176], [WIN[1][0] + 8, 82], [WIN[2][0] - 8, 82], [WIN[3][0] - 10, 176]]), class: 'e-mood' }, svg);
    if (!compact) {
      el('rect', { x: SCREEN.x, y: SCREEN.y, width: SCREEN.w, height: SCREEN.h, rx: 6, class: 'e-screen' }, svg);
      if (screen) {   // the firmware's screen inside the drawing
        const fo = el('foreignObject', { x: SCREEN.x, y: SCREEN.y, width: SCREEN.w, height: SCREEN.h }, svg);
        this.canvas = document.createElement('canvas');
        this.canvas.width = 320; this.canvas.height = 480;
        this.canvas.className = 'e-canvas';
        fo.append(this.canvas);
        this.ctx = this.canvas.getContext('2d');
      }
    }
    // light: a wide bloom that spreads past the block, and a band kept inside each zone's own shape
    const bloom = el('g', { filter: `url(#${id}-bloom)`, class: 'e-glow' }, svg);
    const bands = ZPOLY.map((p, z) => el('g', { filter: `url(#${id}-band)` }, el('g', { 'clip-path': `url(#${id}-z${z})` }, svg)));
    RIB.forEach(x => el('line', { x1: x, y1: 2, x2: x, y2: 176, class: 'e-rib' }, svg));
    this.glows = [];
    this.dots = [];
    for (let i = 0; i < 12; i++) {
      const z = i >> 2, t = ((i & 3) + 0.5) / 4, [a, b] = AX[z];
      const x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t;
      this.glows.push([el('circle', { cx: x, cy: y, r: 40, fill: '#000', opacity: 0 }, bloom),
        el('circle', { cx: x, cy: y, r: 46, fill: '#000', opacity: 0 }, bands[z])]);
      this.dots.push(el('circle', { cx: x, cy: y, r: 6, class: 'e-led' }, svg));
    }
    if (onZone) {
      ZONES.forEach(([z, name], k) => {
        const hit = el('polygon', { points: pts(ZPOLY[k]), class: 'e-hit', tabindex: 0, role: 'button', 'aria-label': `光边${name}` }, svg);
        const go = () => onZone(z);
        hit.addEventListener('click', go);
        hit.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      });
    }
  }
  setScreen(img) {
    if (!this.ctx) return;
    if (this.canvas.width !== img.width) { this.canvas.width = img.width; this.canvas.height = img.height; }
    this.ctx.putImageData(img, 0, 0);
  }
  set(px) {
    px.forEach(([r, g, b, v], i) => {
      const c = `rgb(${r | 0},${g | 0},${b | 0})`, o = Math.min(1, v * 1.6).toFixed(3);
      for (const e of this.glows[i]) { e.setAttribute('fill', c); e.setAttribute('opacity', o); }
      this.dots[i].style.fill = v > 0.02 ? c : '';
      this.dots[i].style.opacity = v > 0.02 ? (0.4 + 0.6 * v).toFixed(3) : '';
    });
  }
}
