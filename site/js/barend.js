// Next Stage: the bar-end module drawn to scale (openride docs/ROADMAP.md, bar-end module, sizes set 2026-12-01).
// The end cap is no wider than the bar: flat bar 22.2 mm, drop bar end about 23.8 mm. The whole end face lights up
// except the button in its centre. Battery, motor and board sit inside the tube; an expanding sleeve holds it.
// The outer sizes are the decided ones; the layout inside is a sketch.
import { u } from './ver.js';

const K = 5;   // px per mm
const BARS = [
  { id: 'flat', title: '平把', od: 22.2, wall: 1.8, cap: 22.0, tape: 0,
    text: '车把外径 22.2 mm，端盖 22 mm，和车把齐平。' },
  { id: 'drop', title: '弯把', od: 23.8, wall: 1.4, cap: 23.6, tape: 2.5,
    text: '把尾外径约 23.8 mm，端盖 23.6 mm。把带折进管口也能塞紧，端盖不比车把粗。' },
];
const BTN = 8;   // button diameter, mm

function svgFor(b) {
  const cy = 34 + (b.od / 2 + 3) * K, L = 66;          // shown length of bar, mm
  const x0 = 24, end = x0 + L * K;                     // bar end at x = end
  const R = b.od / 2 * K, r = (b.od / 2 - b.wall) * K, cap = b.cap / 2 * K, t = b.tape * K;
  const capL = 7 * K, bore = r - (b.tape ? 0.8 * K : 0);
  const ins = end - 58 * K;                            // the insert's inner end
  const ex = end + capL + 26 + R + t, W = ex + R + t + 16, H = cy * 2 + 40;
  const id = b.id;
  const tape = b.tape ? `
    <rect fill="url(#tp-${id})" x="${x0}" y="${cy - R - t}" width="${end - x0}" height="${t}"/>
    <rect fill="url(#tp-${id})" x="${x0}" y="${cy + R}" width="${end - x0}" height="${t}"/>
    <rect fill="url(#tp-${id})" x="${end - 10 * K}" y="${cy - r}" width="${10 * K}" height="${r - bore}"/>
    <rect fill="url(#tp-${id})" x="${end - 10 * K}" y="${cy + bore}" width="${10 * K}" height="${r - bore}"/>` : '';
  const faceX = end + capL;
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${b.title}把堵，1:1 比例：车把外径 ${b.od} 毫米，端盖 ${b.cap} 毫米，端面除中心按键外整面发光">
  <defs>
    ${b.tape ? `<pattern id="tp-${id}" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="7" height="7" fill="#3B2C22"/><rect width="3" height="7" fill="#4E3A2C"/></pattern>` : ''}
    <radialGradient id="face-${id}"><stop offset="0.28" stop-color="#FFE3A3"/><stop offset="0.75" stop-color="#FFB000"/><stop offset="1" stop-color="#E08A00"/></radialGradient>
    <filter id="bloom-${id}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="9"/></filter>
    <linearGradient id="tube-${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5B6670"/><stop offset="1" stop-color="#2E363E"/></linearGradient>
  </defs>
  <!-- section through the bar end: tube walls, bore, the insert -->
  <rect fill="url(#tube-${id})" x="${x0}" y="${cy - R}" width="${end - x0}" height="${R - r}"/>
  <rect fill="url(#tube-${id})" x="${x0}" y="${cy + r}" width="${end - x0}" height="${R - r}"/>
  <rect class="b-bore" x="${x0}" y="${cy - r}" width="${end - x0}" height="${2 * r}"/>
  ${tape}
  <path class="b-break" d="M${x0} ${cy - R - t - 4} l-6 8 l12 8 l-12 8 l12 8 M${x0} ${cy + R + t + 4} l-6 -8 l12 -8"/>
  <rect class="b-sleeve" x="${ins}" y="${cy - bore + 1}" width="${18 * K}" height="${2 * bore - 2}" rx="${2 * K}"/>
  <path class="b-wedge" d="M${ins + 3} ${cy - 4.5 * K} L${ins + 18 * K} ${cy - 2 * K} V${cy + 2 * K} L${ins + 3} ${cy + 4.5 * K} Z"/>
  <rect class="b-batt" x="${ins + 19 * K}" y="${cy - 6.5 * K}" width="${26 * K}" height="${13 * K}" rx="${2.5 * K}"/>
  <text class="b-in" x="${ins + 32 * K}" y="${cy + 4}">电池</text>
  <rect class="b-motor" x="${ins + 46 * K}" y="${cy - 4 * K}" width="${6 * K}" height="${8 * K}" rx="${1.5 * K}"/>
  <rect class="b-pcb" x="${ins + 53 * K}" y="${cy - (bore / K - 0.6) * K}" width="${1.2 * K}" height="${2 * bore - 1.2 * K}" rx="1"/>
  <!-- end cap: its whole outer face is the light, the button sits in the middle -->
  <rect class="b-cap" x="${end}" y="${cy - cap}" width="${capL}" height="${2 * cap}" rx="${1.6 * K}"/>
  <rect fill="#FFB000" opacity=".55" filter="url(#bloom-${id})" x="${faceX - 2}" y="${cy - cap}" width="14" height="${2 * cap}"/>
  <rect fill="url(#face-${id})" x="${faceX - 1.6 * K}" y="${cy - cap + 1.2 * K}" width="${1.6 * K}" height="${2 * cap - 2.4 * K}" rx="2"/>
  <rect class="b-btn" x="${faceX - 0.4 * K}" y="${cy - BTN / 2 * K}" width="${1.6 * K}" height="${BTN * K}" rx="${0.8 * K}"/>
  <!-- dimensions -->
  <path class="b-dim" d="M${x0 + 14} ${cy - R} v${2 * R} M${x0 + 8} ${cy - R} h12 M${x0 + 8} ${cy + R} h12"/>
  <text class="b-t k" x="${x0 + 24}" y="${cy - R - t - 10}">车把 Ø${b.od}</text>
  <path class="b-dim" d="M${end + capL / 2} ${cy - cap} v${2 * cap}" stroke-dasharray="3 3"/>
  <text class="b-t k" x="${end + capL / 2}" y="${cy - R - t - 10}" text-anchor="middle">端盖 Ø${b.cap}</text>
  <g class="b-t b-lab">
    <text x="${ins + 9 * K}" y="${cy + R + t + 24}" text-anchor="middle">胀紧套</text>
    <text x="${ins + 50 * K}" y="${cy + R + t + 24}" text-anchor="middle">马达 · 电路</text>
  </g>
  <!-- end-on view: tube ring behind, the lit face, the button -->
  ${b.tape ? `<circle cx="${ex}" cy="${cy}" r="${R + t}" fill="url(#tp-${id})"/>` : ''}
  <circle cx="${ex}" cy="${cy}" r="${R}" fill="url(#tube-${id})"/>
  <circle cx="${ex}" cy="${cy}" r="${cap}" fill="#FFB000" opacity=".5" filter="url(#bloom-${id})"/>
  <circle cx="${ex}" cy="${cy}" r="${cap - 0.4 * K}" fill="url(#face-${id})"/>
  <circle class="b-btn" cx="${ex}" cy="${cy}" r="${BTN / 2 * K}"/>
  <circle cx="${ex}" cy="${cy}" r="${BTN / 2 * K - 3}" fill="none" stroke="#5B6670" stroke-width="1"/>
  <text class="b-t" x="${ex}" y="${cy + R + t + 24}" text-anchor="middle">端面</text>
</svg>`;
}

export function drawBarEnds(host) {
  host.innerHTML = BARS.map(b => `<figure class="barend"><h3>${b.title}</h3><p>${b.text}</p><img class="barend-r" src="${u(`gen/render/barend-${b.id}.webp`)}" alt="${b.title}把堵渲染图：端面整面亮起，中心是按键" width="1000" height="640" loading="lazy">${svgFor(b)}</figure>`).join('') +
    `<p class="fine" style="grid-column: 1 / -1">上面是 3D 渲染，下面是 1:1 尺寸图<span class="desk-only">（每毫米 ${K} 像素）</span>：左边沿车把剖开，右边从把堵端面看。端面除中心直径 ${BTN} mm 的按键外整面发光。管内的电池、马达和电路板位置是示意，元件还没选型。</p>`;
}
