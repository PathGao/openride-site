// Mood piece designs: the rectangular piece set in the middle of the light block (openride DESIGN "顶部造型"). Each
// design is drawn on a canvas at the piece's 3:1 shape and used both as the 3D piece's texture and as the flat preview.
// The piece must not be conductive (it sits over the GNSS antenna), so the "metal" look is printed, not metal.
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
  ctx.strokeStyle = '#5A3A22'; ctx.lineWidth = 6; ctx.strokeRect(12, 12, W - 24, H - 24);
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
  ctx.fillStyle = '#FF2BD6'; ctx.fillText('OPENRIDE', W / 2 + 5, 162);
  ctx.fillStyle = '#00F0FF'; ctx.fillText('OPENRIDE', W / 2 - 4, 158);
  ctx.shadowBlur = 0; ctx.fillStyle = '#0B0B14';
  const r = rand(7);
  for (let i = 0; i < 7; i++) ctx.fillRect(r() * W, 90 + r() * 80, 60 + r() * 140, 3 + r() * 5);   // glitch cuts
  ctx.fillStyle = '#F9F871'; ctx.font = '700 20px Consolas, monospace'; ctx.textAlign = 'left';
  ctx.fillText('//NODE_35 · 夜行模式', 26, H - 26);
  ctx.textAlign = 'right'; ctx.fillText('0xFF8A00', W - 26, 34);
}


const rr = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); };

// Nameplate: a graphite anodised plate with a bevelled edge, the road-orange mark inlaid, engraved name and spec
// lines, four Torx screws. Printed, not metal.
function plate(ctx) {
  // bevelled body
  rr(ctx, 0, 0, W, H, 22);
  const body = ctx.createLinearGradient(0, 0, 0, H);
  body.addColorStop(0, '#3A4047'); body.addColorStop(0.5, '#262B30'); body.addColorStop(1, '#1C2024');
  ctx.fillStyle = body; ctx.fill();
  const r = rand(11);
  ctx.save(); ctx.clip();
  for (let y = 0; y < H; y += 1) { ctx.fillStyle = `rgba(255,255,255,${0.015 + r() * 0.035})`; ctx.fillRect(0, y, W, 1); }   // brushing
  ctx.restore();
  // chamfer: a light top edge and a dark inner line
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,255,255,.28)'; rr(ctx, 4, 4, W - 8, H - 8, 19); ctx.stroke();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,.55)'; rr(ctx, 14, 14, W - 28, H - 28, 12); ctx.stroke();
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.12)'; rr(ctx, 16, 16, W - 32, H - 32, 11); ctx.stroke();
  // Torx screws
  for (const [x, y] of [[40, 40], [W - 40, 40], [40, H - 40], [W - 40, H - 40]]) {
    const g = ctx.createRadialGradient(x - 4, y - 4, 1, x, y, 12);
    g.addColorStop(0, '#D7DCE0'); g.addColorStop(0.7, '#8B939A'); g.addColorStop(1, '#4C5359');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill();
    ctx.fillStyle = '#2A2F34';
    ctx.beginPath();
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6, rad = i % 2 ? 2.6 : 5; ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); }
    ctx.fill();
  }
  // the mark: a road-orange inlay with the turn arrow cut out
  const mx = 74, my = 64, ms = 128;
  rr(ctx, mx, my, ms, ms, 22); ctx.fillStyle = '#FF8A00'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.stroke();
  ctx.strokeStyle = '#141414'; ctx.lineWidth = 18; ctx.lineCap = 'butt'; ctx.lineJoin = 'miter';
  ctx.beginPath(); ctx.moveTo(mx + 42, my + 108); ctx.lineTo(mx + 42, my + 58); ctx.lineTo(mx + 78, my + 58); ctx.stroke();
  ctx.fillStyle = '#141414'; ctx.beginPath(); ctx.moveTo(mx + 76, my + 34); ctx.lineTo(mx + 104, my + 58); ctx.lineTo(mx + 76, my + 82); ctx.fill();
  // engraved lettering: a dark cut with a light lower lip
  const engrave = (t, x, y, font, fill = '#E9ECEE') => {
    ctx.font = font; ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(0,0,0,.7)'; ctx.fillText(t, x, y - 1);
    ctx.fillStyle = fill; ctx.fillText(t, x, y);
  };
  engrave('OpenRide', 232, 116, '700 70px "Roboto Condensed", "Arial Narrow", sans-serif');
  ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(234, 134, 452, 1.5);
  const spec = '600 19px "Roboto Condensed", "Arial Narrow", sans-serif';
  engrave('MODEL', 234, 166, spec, '#8D97A1'); engrave('OR-35', 314, 166, spec);
  engrave('GNSS', 434, 166, spec, '#8D97A1'); engrave('L1 + L5', 494, 166, spec);
  engrave('MCU', 234, 194, spec, '#8D97A1'); engrave('SF32LB57', 314, 194, spec);
  engrave('LINK', 434, 194, spec, '#8D97A1'); engrave('BLE · ANT+', 494, 194, spec);
  engrave('No. 0001', 600, 92, '700 20px "Roboto Condensed", sans-serif', '#FF9A2E');
  engrave('OPEN HARDWARE', 234, 222, '600 13px "Roboto Condensed", sans-serif', '#6E7A85');
}

// IP: an original mascot, 小轮 (Xiaolun): a wheel-bodied rider in an orange helmet, sticker style
function mascot(ctx) {
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#9FE3D6'); sky.addColorStop(1, '#E9FAF5');
  ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#FFE9A8'; ctx.beginPath(); ctx.arc(W - 96, 70, 46, 0, 7); ctx.fill();   // sun
  ctx.fillStyle = '#C9F0E7';
  for (const [x, y, s] of [[300, 46, 1], [470, 30, 0.8], [600, 120, 0.7]]) {   // clouds
    ctx.beginPath(); ctx.arc(x, y, 20 * s, 0, 7); ctx.arc(x + 22 * s, y - 8 * s, 24 * s, 0, 7); ctx.arc(x + 48 * s, y, 18 * s, 0, 7); ctx.fill();
  }
  ctx.fillStyle = '#5B6670'; ctx.fillRect(0, H - 34, W, 34);   // road, with the route line in road orange
  ctx.strokeStyle = '#FF8A00'; ctx.lineWidth = 5; ctx.setLineDash([26, 18]);
  ctx.beginPath(); ctx.moveTo(0, H - 17); ctx.lineTo(W, H - 17); ctx.stroke(); ctx.setLineDash([]);
  // speed lines
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineCap = 'round'; ctx.lineWidth = 6;
  for (const [y, l] of [[96, 70], [128, 96], [160, 60]]) { ctx.beginPath(); ctx.moveTo(40, y); ctx.lineTo(40 + l, y); ctx.stroke(); }

  const cx = 214, cy = 128;
  const body = () => {   // tyre with tread, rim, face
    ctx.beginPath(); ctx.arc(cx, cy, 86, 0, 7); ctx.fill();
  };
  ctx.fillStyle = '#FFFFFF'; ctx.save(); ctx.translate(0, 0); ctx.beginPath(); ctx.arc(cx, cy, 96, 0, 7); ctx.fill();   // sticker outline
  ctx.beginPath(); ctx.ellipse(cx, cy - 70, 96, 56, 0, Math.PI, 0); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#26323A'; body();
  ctx.fillStyle = '#3B4A55';
  for (let i = 0; i < 24; i++) {   // tread blocks
    const a = i * Math.PI / 12; ctx.save(); ctx.translate(cx + Math.cos(a) * 80, cy + Math.sin(a) * 80); ctx.rotate(a);
    ctx.fillRect(-4, -7, 8, 14); ctx.restore();
  }
  ctx.fillStyle = '#C9D1D8'; ctx.beginPath(); ctx.arc(cx, cy, 68, 0, 7); ctx.fill();   // rim
  ctx.fillStyle = '#FFF6E8'; ctx.beginPath(); ctx.arc(cx, cy, 62, 0, 7); ctx.fill();   // face
  // helmet: shell, stripe, vents, strap
  ctx.fillStyle = '#FF8A00'; ctx.beginPath(); ctx.ellipse(cx, cy - 58, 88, 50, 0, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#FFB45C'; ctx.beginPath(); ctx.ellipse(cx - 20, cy - 84, 40, 12, -0.2, 0, 7); ctx.fill();   // shine
  ctx.fillStyle = '#26323A';
  for (const dx of [-46, -16, 14, 44]) { rr(ctx, cx + dx - 7, cy - 98, 14, 26, 7); ctx.fill(); }
  ctx.fillRect(cx - 90, cy - 62, 180, 8);   // visor edge
  ctx.strokeStyle = '#26323A'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(cx - 62, cy - 54); ctx.quadraticCurveTo(cx - 64, cy + 20, cx - 30, cy + 44); ctx.stroke();
  // face
  ctx.fillStyle = '#26323A';
  ctx.beginPath(); ctx.ellipse(cx - 24, cy - 8, 9, 12, 0, 0, 7); ctx.ellipse(cx + 24, cy - 8, 9, 12, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(cx - 21, cy - 13, 3.5, 0, 7); ctx.arc(cx + 27, cy - 13, 3.5, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,111,138,.75)'; ctx.beginPath(); ctx.ellipse(cx - 44, cy + 14, 11, 7, 0, 0, 7); ctx.ellipse(cx + 44, cy + 14, 11, 7, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#26323A'; ctx.beginPath(); ctx.arc(cx, cy + 12, 14, 0.1 * Math.PI, 0.9 * Math.PI); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#FF6F8A'; ctx.beginPath(); ctx.arc(cx, cy + 22, 6, 0, Math.PI); ctx.fill();   // tongue
  // name, with a white sticker edge
  ctx.lineJoin = 'round'; ctx.textAlign = 'left';
  ctx.font = '900 84px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.lineWidth = 12; ctx.strokeStyle = '#FFFFFF'; ctx.strokeText('小轮', 340, 146);
  ctx.fillStyle = '#26323A'; ctx.fillText('小轮', 340, 146);
  ctx.font = '700 20px "Roboto Condensed", sans-serif'; ctx.fillStyle = '#2E7D6F'; ctx.fillText('XIAOLUN · OPENRIDE', 344, 180);
  // speech bubble
  rr(ctx, 532, 150, 150, 50, 25); ctx.fillStyle = '#FFFFFF'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(552, 196); ctx.lineTo(540, 214); ctx.lineTo(572, 198); ctx.fill();
  ctx.fillStyle = '#26323A'; ctx.font = '900 26px "Noto Sans SC", "Microsoft YaHei", sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('出发！', 607, 185);
}

export const DESIGNS = [
  { id: 'retro', name: '复古', desc: '珐琅徽章的样子：奶油底、放射纹、衬线字，印上颗粒做旧。', draw: retro },
  { id: 'cyber', name: '赛博朋克', desc: '深色面板、霓虹网格和错位的字，夜里骑车配深色光边块。', draw: cyber },
  { id: 'plate', name: '铭牌', desc: '石墨色阳极氧化效果的铭牌：倒角边、四颗梅花螺丝、嵌一块路橙标记，刻型号、芯片和编号。是印刷效果，心情件在天线正上方，不能用真金属。', draw: plate },
  { id: 'ip', name: 'IP 形象', desc: '原创形象「小轮」：轮胎做身体、戴橙色头盔，贴纸风格，在路上出发。用户可以换成自己的角色。', draw: mascot },
];

export function drawDesign(canvas, d) {
  canvas.width = W; canvas.height = H;
  d.draw(canvas.getContext('2d'));
  return canvas;
}
