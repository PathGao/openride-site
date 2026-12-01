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

// Nameplate: printed brushed-metal look, engraved model line, four screw heads
function plate(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#D9DDE1'); g.addColorStop(0.5, '#AEB4BA'); g.addColorStop(1, '#C8CDD2');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const r = rand(3);
  for (let y = 0; y < H; y++) { ctx.fillStyle = `rgba(255,255,255,${r() * 0.12})`; ctx.fillRect(0, y, W, 1); }
  for (const [x, y] of [[28, 28], [W - 28, 28], [28, H - 28], [W - 28, H - 28]]) {
    const s = ctx.createRadialGradient(x - 3, y - 3, 1, x, y, 12); s.addColorStop(0, '#F2F4F6'); s.addColorStop(1, '#6E757C');
    ctx.fillStyle = s; ctx.beginPath(); ctx.arc(x, y, 11, 0, 7); ctx.fill();
    ctx.strokeStyle = '#4A5056'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 6, y); ctx.lineTo(x + 6, y); ctx.stroke();
  }
  ctx.textAlign = 'left';
  const engrave = (t, x, y, font) => { ctx.font = font; ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText(t, x + 1, y + 1); ctx.fillStyle = '#3A3F44'; ctx.fillText(t, x, y); };
  engrave('OpenRide', 70, 112, '700 64px "Roboto Condensed", "Arial Narrow", sans-serif');
  engrave('MODEL  OR-35   ·   SF32LB57   ·   L1+L5', 72, 158, '600 22px "Roboto Condensed", sans-serif');
  engrave('No. 0001  /  OPEN HARDWARE  CERN-OHL-P', 72, 196, '600 22px "Roboto Condensed", sans-serif');
  ctx.fillStyle = '#FF8A00'; ctx.fillRect(W - 120, 74, 50, 50);   // the road orange as a small inlay
  ctx.fillStyle = '#141414'; ctx.font = '900 34px sans-serif'; ctx.textAlign = 'center'; ctx.fillText('↱', W - 95, 112);
}

// IP: an original mascot, "小轮" — a round wheel-bodied rider in a helmet
function mascot(ctx) {
  ctx.fillStyle = '#7FD1C3'; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#A6E3D8';
  for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.arc(60 + i * 90, 40 + (i % 2) * 170, 26, 0, 7); ctx.fill(); }
  const cx = 200, cy = 140;
  ctx.fillStyle = '#26323A'; ctx.beginPath(); ctx.arc(cx, cy, 92, 0, 7); ctx.fill();            // tyre
  ctx.fillStyle = '#FFF6E5'; ctx.beginPath(); ctx.arc(cx, cy, 74, 0, 7); ctx.fill();            // face
  ctx.strokeStyle = '#26323A'; ctx.lineWidth = 3;
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ctx.beginPath(); ctx.moveTo(cx + Math.cos(a) * 74, cy + Math.sin(a) * 74); ctx.lineTo(cx + Math.cos(a) * 64, cy + Math.sin(a) * 64); ctx.stroke(); }
  ctx.fillStyle = '#FF8A00'; ctx.beginPath(); ctx.ellipse(cx, cy - 66, 86, 46, 0, Math.PI, 0); ctx.fill();   // helmet
  ctx.fillStyle = '#26323A'; for (const dx of [-40, -10, 20]) ctx.fillRect(cx + dx, cy - 104, 14, 26);       // vents
  ctx.fillStyle = '#26323A';
  ctx.beginPath(); ctx.arc(cx - 26, cy - 4, 10, 0, 7); ctx.arc(cx + 26, cy - 4, 10, 0, 7); ctx.fill();          // eyes
  ctx.fillStyle = '#FFFFFF'; ctx.beginPath(); ctx.arc(cx - 22, cy - 8, 3.5, 0, 7); ctx.arc(cx + 30, cy - 8, 3.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#FF7A8A'; ctx.beginPath(); ctx.arc(cx - 46, cy + 16, 9, 0, 7); ctx.arc(cx + 46, cy + 16, 9, 0, 7); ctx.fill();
  ctx.strokeStyle = '#26323A'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(cx, cy + 14, 14, 0.15 * Math.PI, 0.85 * Math.PI); ctx.stroke();
  ctx.fillStyle = '#26323A'; ctx.textAlign = 'left';
  ctx.font = '900 76px "Noto Sans SC", "PingFang SC", "Microsoft YaHei", sans-serif'; ctx.fillText('小轮', 330, 140);
  ctx.font = '700 24px "Noto Sans SC", sans-serif'; ctx.fillText('今天也骑一圈吧', 334, 186);
}

export const DESIGNS = [
  { id: 'retro', name: '复古', desc: '珐琅徽章的样子：奶油底、放射纹、衬线字，印上颗粒做旧。', draw: retro },
  { id: 'cyber', name: '赛博朋克', desc: '深色面板、霓虹网格和错位的字，夜里骑车配深色光边块。', draw: cyber },
  { id: 'plate', name: '铭牌', desc: '拉丝金属效果的印刷铭牌，刻型号和编号。心情件在天线正上方，不能用真金属。', draw: plate },
  { id: 'ip', name: 'IP 形象', desc: '原创形象「小轮」：轮子身体、橙色头盔。用户可以换成自己的角色。', draw: mascot },
];

export function drawDesign(canvas, d) {
  canvas.width = W; canvas.height = H;
  d.draw(canvas.getContext('2d'));
  return canvas;
}
