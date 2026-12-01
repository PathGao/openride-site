// Next Stage: the bar-end module drawn to scale (openride docs/ROADMAP.md, bar-end module, sizes set 2026-12-01).
// The end cap is no wider than the bar: flat bar 22.2 mm, drop bar end about 23.8 mm. Battery, motor and board sit
// inside the tube; an expanding sleeve holds it. The outer sizes are the decided ones; the layout inside is a sketch.
const K = 4;   // px per mm
const BARS = [
  { id: 'flat', title: '平把', od: 22.2, wall: 1.8, cap: 22.0, tape: 0,
    text: '车把外径 22.2 mm，端盖 22 mm，和车把齐平。' },
  { id: 'drop', title: '弯把', od: 23.8, wall: 1.4, cap: 23.6, tape: 2.5,
    text: '把尾外径约 23.8 mm，端盖 23.6 mm。把带折进管口也能塞紧，端盖不比把带鼓出来。' },
];

function svgFor(b) {
  const W = 600, cy = 84, end = 380;                      // bar end at x = end
  const R = b.od / 2 * K, r = (b.od / 2 - b.wall) * K, cap = b.cap / 2 * K, t = b.tape * K;
  const capL = 8 * K, insL = 62 * K, x0 = end - insL;
  const bore = r - (b.tape ? 0.8 * K : 0);                 // the tape folded into the end lines the bore
  const ex = 540, er = R;                                  // end-on view
  const tape = b.tape ? `
    <rect class="b-tape" x="40" y="${cy - R - t}" width="${end - 40}" height="${t}"/>
    <rect class="b-tape" x="40" y="${cy + R}" width="${end - 40}" height="${t}"/>
    <rect class="b-tape" x="${end - 10 * K}" y="${cy - r}" width="${10 * K}" height="${r - bore}"/>
    <rect class="b-tape" x="${end - 10 * K}" y="${cy + bore}" width="${10 * K}" height="${r - bore}"/>
    <circle cx="${ex}" cy="${cy}" r="${er + t}" class="b-tape"/>` : '';
  return `<svg viewBox="0 0 ${W} ${cy * 2 + 70}" role="img" aria-label="${b.title}把堵剖面，1:1 比例：车把外径 ${b.od} 毫米，端盖 ${b.cap} 毫米">
  ${b.tape ? `<defs><pattern id="b-tape-pat" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
    <rect width="6" height="6" fill="#4A3424"/><rect width="3" height="6" fill="#5C4330"/></pattern></defs>` : ''}
  <rect class="b-tube" x="40" y="${cy - R}" width="${end - 40}" height="${R - r}"/>
  <rect class="b-tube" x="40" y="${cy + r}" width="${end - 40}" height="${R - r}"/>
  <rect class="b-bore" x="40" y="${cy - r}" width="${end - 40}" height="${2 * r}"/>
  ${tape}
  <rect class="b-sleeve" x="${x0}" y="${cy - bore + 1}" width="${20 * K}" height="${2 * bore - 2}" rx="4"/>
  <path class="b-wedge" d="M${x0 + 4} ${cy - 5 * K} L${x0 + 20 * K} ${cy - 2 * K} V${cy + 2 * K} L${x0 + 4} ${cy + 5 * K} Z"/>
  <rect class="b-batt" x="${x0 + 21 * K}" y="${cy - 7 * K}" width="${30 * K}" height="${14 * K}" rx="6"/>
  <rect class="b-pcb" x="${x0 + 52 * K}" y="${cy - 7 * K}" width="${9 * K}" height="${1.2 * K}"/>
  <rect class="b-motor" x="${x0 + 52 * K}" y="${cy - 3 * K}" width="${8 * K}" height="${8 * K}" rx="3"/>
  <rect class="b-cap" x="${end}" y="${cy - cap}" width="${capL}" height="${2 * cap}" rx="5"/>
  <rect class="b-amber" x="${end + 2 * K}" y="${cy - cap}" width="${2.5 * K}" height="${2 * cap}"/>
  <rect class="b-cap" x="${end + capL}" y="${cy - 5 * K}" width="${1.5 * K}" height="${10 * K}" rx="2"/>
  <path class="b-dim" d="M${end + capL + 22} ${cy - cap} v${2 * cap} M${end + capL + 16} ${cy - cap} h12 M${end + capL + 16} ${cy + cap} h12"/>
  <text class="b-t k" x="${end + capL + 22}" y="${cy - R - t - 8}" text-anchor="middle">端盖 Ø${b.cap}</text>
  <path class="b-dim" d="M30 ${cy - R} v${2 * R} M24 ${cy - R} h12 M24 ${cy + R} h12"/>
  <text class="b-t k" x="8" y="${cy - R - t - 8}">Ø${b.od}</text>
  <g class="b-t b-lab">
    <text x="${x0 + 10 * K}" y="${cy * 2 + 22}" text-anchor="middle">胀紧套</text>
    <text x="${x0 + 36 * K}" y="${cy * 2 + 22}" text-anchor="middle">电池</text>
    <text x="${x0 + 56 * K}" y="${cy * 2 + 22}" text-anchor="middle">马达 · 电路</text>
    <text x="${end + 3 * K}" y="${cy * 2 + 40}" text-anchor="middle">琥珀灯环 · 按键 · USB-C</text>
  </g>
  <circle cx="${ex}" cy="${cy}" r="${er}" class="b-tube"/>
  <circle cx="${ex}" cy="${cy}" r="${cap}" class="b-cap"/>
  <circle cx="${ex}" cy="${cy}" r="${cap}" fill="none" stroke="#FFB000" stroke-width="${2}"/>
  <circle cx="${ex}" cy="${cy}" r="${3 * K}" class="b-cap"/>
  <text class="b-t b-lab" x="${ex}" y="${cy * 2 + 22}" text-anchor="middle">端面</text>
</svg>`;
}

export function drawBarEnds(host) {
  host.innerHTML = BARS.map(b => `<figure class="barend"><h3>${b.title}</h3><p>${b.text}</p>${svgFor(b)}</figure>`).join('') +
    '<p class="fine" style="grid-column: 1 / -1">外径按 1:1 画（每毫米 4 像素）。管内的电池、马达和电路板位置是示意，元件还没选型。</p>';
}
