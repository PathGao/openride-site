// Flat front view of the light edge: 12 logical positions along the top (left shoulder, centre, right shoulder),
// coloured from the firmware's light engine. Zones are clickable when onZone is given.
const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, parent) => {
  const e = document.createElementNS(NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  parent?.append(e);
  return e;
};

// Edge path: left shoulder bottom -> up -> across the top -> right shoulder bottom, in a 200 x 300 body.
const PATH = [[22, 120], [22, 58], [58, 18], [142, 18], [178, 58], [178, 120]];
function along(t) {
  const seg = [];
  let total = 0;
  for (let i = 1; i < PATH.length; i++) {
    const l = Math.hypot(PATH[i][0] - PATH[i - 1][0], PATH[i][1] - PATH[i - 1][1]);
    seg.push(l); total += l;
  }
  let d = t * total;
  for (let i = 0; i < seg.length; i++) {
    if (d <= seg[i] || i === seg.length - 1) {
      const f = Math.min(d / seg[i], 1);
      return [PATH[i][0] + f * (PATH[i + 1][0] - PATH[i][0]), PATH[i][1] + f * (PATH[i + 1][1] - PATH[i][1])];
    }
    d -= seg[i];
  }
}

export class Edge2D {
  constructor(host, { onZone, compact = false, screen = false } = {}) {
    const svg = el('svg', { viewBox: compact ? '0 0 200 140' : '0 0 200 300', role: 'img', 'aria-label': '码表正面的光边' }, host);
    const id = 'g' + Math.random().toString(36).slice(2, 8);
    const defs = el('defs', {}, svg);
    const f = el('filter', { id, x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
    el('feGaussianBlur', { stdDeviation: compact ? 5 : 6 }, f);
    // body, edge channel, screen
    el('path', { d: 'M14 128 V56 L54 10 H146 L186 56 V292 H14 Z', class: 'e-body' }, svg);
    el('polyline', { points: PATH.map(p => p.join(',')).join(' '), class: 'e-channel' }, svg);
    el('rect', { x: 40, y: 70, width: 120, height: 160, rx: 4, class: 'e-screen' }, svg);
    if (screen) {   // the firmware's screen inside the drawing
      const fo = el('foreignObject', { x: 40, y: 70, width: 120, height: 160 }, svg);
      this.canvas = document.createElement('canvas');
      this.canvas.width = 240; this.canvas.height = 320;
      this.canvas.className = 'e-canvas';
      fo.append(this.canvas);
      this.ctx = this.canvas.getContext('2d');
    }
    el('path', { d: 'M74 36 H126 L134 52 H66 Z', class: 'e-mood' }, svg);
    const glow = el('g', { filter: `url(#${id})` }, svg);
    this.dots = [];
    this.glows = [];
    for (let i = 0; i < 12; i++) {
      const [x, y] = along((i + 0.5) / 12);
      this.glows.push(el('circle', { cx: x, cy: y, r: compact ? 10 : 13, fill: '#000', opacity: 0 }, glow));
      this.dots.push(el('circle', { cx: x, cy: y, r: 3.2, class: 'e-led' }, svg));
    }
    if (onZone) {
      const zones = [['L', '左肩', 0, 4], ['C', '中区', 4, 8], ['R', '右肩', 8, 12]];
      for (const [z, name, a, b] of zones) {
        const pts = [];
        for (let i = 0; i <= 8; i++) pts.push(along((a + (b - a) * i / 8) / 12).join(','));
        const hit = el('polyline', { points: pts.join(' '), class: 'e-hit', tabindex: 0, role: 'button', 'aria-label': `光边${name}` }, svg);
        const go = () => onZone(z);
        hit.addEventListener('click', go);
        hit.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
      }
    }
  }
  setScreen(img) { this.ctx?.putImageData(img, 0, 0); }
  set(px) {
    px.forEach(([r, g, b, v], i) => {
      const c = `rgb(${r | 0},${g | 0},${b | 0})`;
      this.glows[i].setAttribute('fill', c);
      this.glows[i].setAttribute('opacity', Math.min(1, v * 1.6).toFixed(3));
      this.dots[i].style.fill = v > 0.02 ? c : '';
      this.dots[i].style.opacity = v > 0.02 ? (0.4 + 0.6 * v).toFixed(3) : '';
    });
  }
}
