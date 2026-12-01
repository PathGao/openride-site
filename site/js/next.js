// Next Stage: a schematic of the handlebar-plug modules and linked accessories. Illustration only; none of it exists yet.
const SVG = `
<svg viewBox="0 0 640 280" role="img" aria-label="示意：码表、两个把堵、尾灯和头盔灯联动">
  <g class="n-links">
    <path d="M220 70 C 300 40, 400 60, 470 100"/><path d="M220 70 C 300 120, 380 190, 470 200"/>
    <path d="M200 60 C 150 30, 90 40, 60 66"/><path d="M200 60 C 250 30, 310 40, 340 66"/>
  </g>
  <line class="n-bar" x1="60" y1="74" x2="340" y2="74"/>
  <line class="n-bar" x1="200" y1="74" x2="200" y2="120"/>
  <rect class="n-plug n-l" x="34" y="64" width="26" height="20" rx="5"/>
  <rect class="n-plug n-r" x="340" y="64" width="26" height="20" rx="5"/>
  <text x="47" y="108" class="n-t">左把堵</text><text x="353" y="108" class="n-t">右把堵</text>
  <path class="n-dev" d="M182 98 V58 L192 46 H208 L218 58 V98 Z"/>
  <path class="n-edge n-el" d="M184 70 V58 L192 48"/><path class="n-edge n-ec" d="M192 48 H208"/><path class="n-edge n-er" d="M208 48 L216 58 V70"/>
  <text x="200" y="140" class="n-t">码表</text>
  <rect class="n-tail-body" x="450" y="86" width="96" height="34" rx="10"/>
  <rect class="n-tail n-l" x="456" y="92" width="40" height="22" rx="6"/><rect class="n-tail n-r" x="500" y="92" width="40" height="22" rx="6"/>
  <text x="498" y="140" class="n-t">尾灯 · 刹车灯</text>
  <path class="n-helmet" d="M450 222 C 450 180, 546 180, 546 222 Z"/>
  <path class="n-hl n-l" d="M458 214 H494"/><path class="n-hl n-r" d="M502 214 H538"/>
  <text x="498" y="250" class="n-t">头盔灯</text>
  <g class="n-car"><rect x="590" y="150" width="34" height="18" rx="5"/><circle cx="598" cy="170" r="4"/><circle cx="616" cy="170" r="4"/></g>
  <text x="607" y="196" class="n-t n-car-t">来车</text>
  <text x="320" y="270" class="n-caption" id="n-caption">示意动画 · 下一阶段</text>
</svg>`;

const CAPTION = {
  left: '左转：码表左肩、左把堵、尾灯和头盔灯左侧同步闪烁',
  right: '右转：右侧一起闪',
  brake: '刹车：码表测到减速，尾灯和头盔灯同时变亮',
  radar: '后方来车快速接近：光边两肩一起红色快闪，两个把堵震动，尾灯加快闪烁提醒后车',
};

export function setupNext(host, buttons) {
  host.innerHTML = SVG;
  const svg = host.querySelector('svg'), cap = host.querySelector('#n-caption');
  let timer;
  const set = mode => {
    svg.dataset.mode = mode || '';
    cap.textContent = mode ? CAPTION[mode] : '示意动画 · 下一阶段';
    buttons.forEach(b => b.setAttribute('aria-pressed', b.dataset.next === mode));
  };
  buttons.forEach(b => b.addEventListener('click', () => {
    clearTimeout(timer);
    set(b.dataset.next);
    timer = setTimeout(() => set(''), 5000);
  }));
  // cycle on its own until someone clicks
  const order = ['left', 'brake', 'radar', 'right'];
  let i = 0, auto = setInterval(() => set(order[i++ % order.length]), 4000);
  buttons.forEach(b => b.addEventListener('click', () => clearInterval(auto), { once: true }));
}
