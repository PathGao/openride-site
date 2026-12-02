// Mood piece designs: the replaceable piece on the device's forehead, over the GNSS patch antenna, so it must not be
// conductive. Each design is drawn on a canvas at the piece's 3:1 shape, printed on the v4 draft's piece (front.js) and
// shown flat.
export const W = 768, H = 256;

function grain(ctx, n, alpha) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,255,255'},${Math.random() * alpha})`;
    ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
  }
}
const rand = s => () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) ^ Math.imul(s ^ (s >>> 13), 3266489909)) >>> 0) / 4294967296;

// Retro: an enamel badge, cream with a sunburst, serif lettering
function retro(ctx) {
  ctx.fillStyle = '#EFE3C8'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, H * 1.05);
  for (let i = 0; i < 24; i++) {
    ctx.rotate(Math.PI / 24);
    ctx.fillStyle = i % 2 ? '#E2C9A0' : '#EFE3C8';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-40, -H * 1.4); ctx.lineTo(40, -H * 1.4); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = '#B4472A'; ctx.fillRect(0, H - 46, W, 46);
  ctx.fillStyle = '#2B4A3E'; ctx.fillRect(0, 0, W, 18);
  ctx.fillStyle = '#5A3A22'; ctx.textAlign = 'center';
  ctx.font = 'italic 700 84px Georgia, "Times New Roman", serif';
  ctx.fillText('OpenRide', W / 2, 140);
  ctx.font = '600 22px Georgia, serif'; ctx.fillStyle = '#EFE3C8';
  ctx.fillText('· ROAD  CYCLE  COMPUTER ·  EST. 2026 ·', W / 2, H - 16);
  ctx.fillStyle = '#5A3A22'; ctx.font = '700 20px Georgia, serif';
  ctx.fillText('★  HANDMADE AT HOME  ★', W / 2, 180);
  grain(ctx, 5000, 0.08);
}

// Cyberpunk: dark panel, neon grid, glitched lettering
function cyber(ctx) {
  const g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#120724'); g.addColorStop(1, '#04121C');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(0,240,255,.18)'; ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 24) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 0; y < H; y += 24) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  ctx.strokeStyle = '#FF2BD6'; ctx.lineWidth = 3; ctx.shadowColor = '#FF2BD6'; ctx.shadowBlur = 14;
  ctx.beginPath(); ctx.moveTo(20, 40); ctx.lineTo(120, 40); ctx.lineTo(150, 70); ctx.lineTo(300, 70); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W - 20, H - 40); ctx.lineTo(W - 160, H - 40); ctx.lineTo(W - 190, H - 70); ctx.stroke();
  ctx.font = '900 92px "Arial Black", Impact, sans-serif'; ctx.textAlign = 'center';
  ctx.shadowColor = '#00F0FF'; ctx.shadowBlur = 20;
  ctx.fillStyle = '#FF2BD6'; ctx.fillText('OpenRide', W / 2 + 5, 162);
  ctx.fillStyle = '#00F0FF'; ctx.fillText('OpenRide', W / 2 - 4, 158);
  ctx.shadowBlur = 0; ctx.fillStyle = '#0B0B14';
  const r = rand(7);
  for (let i = 0; i < 7; i++) ctx.fillRect(r() * W, 90 + r() * 80, 60 + r() * 140, 3 + r() * 5);   // glitch cuts
  ctx.fillStyle = '#F9F871'; ctx.font = '700 20px Consolas, monospace'; ctx.textAlign = 'left';
  ctx.fillText('//NODE_35 · 夜行模式', 26, H - 26);
}


export const DESIGNS = [
  { id: 'retro', name: '复古', desc: '珐琅徽章的样子：奶油底、放射纹、衬线字，印上颗粒做旧。', draw: retro },
  { id: 'cyber', name: '赛博朋克', desc: '深色面板、霓虹网格和错位的字，夜里骑车更显眼。', draw: cyber },
];

export function drawDesign(canvas, d) {
  canvas.width = W; canvas.height = H;
  d.draw(canvas.getContext('2d'));
  return canvas;
}
