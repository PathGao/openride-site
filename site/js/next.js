// Next Stage: how the bike computer, the two bar-end modules, a tail light and a helmet light would work together.
// An illustration of something not built yet. The device is the enclosure render; the bar and the bar ends keep the
// device's scale in thickness (bar 22.2 mm, end cap no wider), not in length.
const CAPTION = {
  left: '左转：码表左肩、左把堵端面、尾灯和头盔灯左侧同步闪烁',
  right: '右转：右侧一起闪',
  brake: '刹车：码表测到减速，尾灯和头盔灯同时变亮',
  radar: '后方来车快速接近：光边两肩一起红色快闪，两个把堵震动，尾灯加快闪烁提醒后车',
};
const IDLE = '示意动画 · 下一阶段';

export function setupNext(host, buttons, [src, info], screen) {
  const DH = 150, k = DH / info.h, DW = info.w * k, dx = 250 - DW / 2, dy = 20;   // device box in the drawing
  const mm = DH / 138.7;   // the 3.5 inch shell is 138.7 mm tall
  const barH = 22.2 * mm, capW = 8 * mm, by = 214;
  const z = info.zones.map(([x, y]) => [dx + x * info.w * k, dy + y * info.h * k]);
  const plug = (x, side) => `<g class="n-plug n-${side}">
      <rect class="n-cap" x="${x}" y="${by - barH / 2 + 0.6}" width="${capW}" height="${barH - 1.2}" rx="2"/>
      <circle class="n-face" cx="${side === 'l' ? x : x + capW}" cy="${by}" r="${barH / 2 - 1}"/></g>`;
  host.innerHTML = `
<svg viewBox="0 0 640 290" role="img" aria-label="示意：码表、两个把堵、尾灯和头盔灯联动">
  <defs><filter id="n-blur" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="6"/></filter></defs>
  <g class="n-links">
    <path d="M300 70 C 380 50, 430 80, 470 110"/><path d="M300 90 C 380 140, 420 190, 470 214"/>
    <path d="M210 120 C 160 140, 110 170, ${70 - capW} ${by - 14}"/><path d="M290 120 C 340 140, 390 170, ${430 + capW} ${by - 14}"/>
  </g>
  <rect class="n-bar" x="70" y="${by - barH / 2}" width="360" height="${barH}" rx="${barH / 2}"/>
  <rect class="n-stem" x="${250 - 9}" y="${dy + DH - 6}" width="18" height="${by - dy - DH}" rx="4"/>
  ${plug(70 - capW, 'l')}${plug(430, 'r')}
  <image href="${src}" x="${dx}" y="${dy}" width="${DW}" height="${DH}"/>
  ${screen ? `<image href="${screen}" x="${dx + info.screen.x * DW}" y="${dy + info.screen.y * DH}" width="${info.screen.w * DW}" height="${info.screen.h * DH}" preserveAspectRatio="none"/>` : ''}
  <g filter="url(#n-blur)">
    <circle class="n-led n-el" cx="${z[0][0]}" cy="${z[0][1]}" r="10"/>
    <circle class="n-led n-er" cx="${z[2][0]}" cy="${z[2][1]}" r="10"/>
  </g>
  <text x="${70 - capW}" y="${by + 34}" class="n-t">左把堵</text><text x="${430 + capW}" y="${by + 34}" class="n-t">右把堵</text>
  <text x="250" y="${by + 34}" class="n-t">码表</text>
  <rect class="n-tail-body" x="470" y="92" width="96" height="34" rx="10"/>
  <rect class="n-tail n-l" x="476" y="98" width="40" height="22" rx="6"/><rect class="n-tail n-r" x="520" y="98" width="40" height="22" rx="6"/>
  <text x="518" y="146" class="n-t">尾灯 · 刹车灯</text>
  <path class="n-helmet" d="M470 232 C 470 190, 566 190, 566 232 Z"/>
  <path class="n-hl n-l" d="M478 224 H514"/><path class="n-hl n-r" d="M522 224 H558"/>
  <text x="518" y="256" class="n-t">头盔灯</text>
  <g class="n-car"><rect x="596" y="160" width="34" height="18" rx="5"/><circle cx="604" cy="180" r="4"/><circle cx="622" cy="180" r="4"/></g>
  <text x="613" y="204" class="n-t n-car-t">来车</text>
  <text x="320" y="284" class="n-caption" id="n-caption">${IDLE}</text>
</svg>`;
  const svg = host.querySelector('svg'), cap = host.querySelector('#n-caption');
  let timer;
  const set = mode => {
    svg.dataset.mode = mode || '';
    cap.textContent = mode ? CAPTION[mode] : IDLE;
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.next === mode));
  };
  const play = mode => { clearTimeout(timer); set(mode); timer = setTimeout(() => set(''), 5000); };
  buttons.forEach(b => b.addEventListener('click', () => play(b.dataset.next)));
  return play;   // main.js shows one demo (5 s) the first time it comes into view; nothing loops on its own
}
