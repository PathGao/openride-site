// site/gen/manifest.json: where the generated files came from, the screenshot list with titles, and a check that the
// enclosure model still has the parts the page animates. node scripts/manifest.mjs OPENRIDE OUT
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [openride, out] = process.argv.slice(2);
const git = (...a) => execFileSync('git', ['-C', openride, ...a], { encoding: 'utf8' }).trim();

// Titles: the mockup's <title> (docs/design/mockups) when there is one; the simulator's other shots by name.
const mockups = join(openride, 'docs/design/mockups');
const svgTitle = name => {
  const f = join(mockups, name + '.svg');
  return existsSync(f) ? (readFileSync(f, 'utf8').match(/<title>([^<]+)<\/title>/) || [])[1] : undefined;
};
const other = {
  '18-end-ride': '骑行摘要', '20-data-6': '数据页·6 格', '21-menu': '菜单', '22-battery-3': '电量 3%',
  '23-storage-stopped': '存储写满，记录已停止', '24-map-osm-day': '地图·OSM 矢量（白天）',
  '25-turn-card-night': '转向卡片（夜间）', '26-climb-night': '爬坡页（夜间）', '27-data-6-night': '数据页·6 格（夜间）',
  '28-status-searching': '状态栏·搜星中', '29-status-lost-hr-off': '状态栏·定位丢失、心率断开',
  '30-light-power-z4': '光边·功率区间 Z4', '31-light-turn-left': '光边·左转', '32-light-shift-up': '光边·建议换重档',
  '33-light-radar-fast': '光边·来车快速接近', '34-light-night': '光边·夜间',
  'replay-030s-data': '回放·30 秒', 'replay-120s-map': '回放·地图', 'replay-120s-light': '回放·光边',
  'replay-end-laps': '回放·圈数', 'replay-offroute': '回放·偏航', 'replay-radar-near': '回放·来车接近',
  'replay-radar-fast': '回放·来车快速接近', 'replay-tunnel-dr': '隧道·航位推算',
  'replay-tunnel-rejoined': '隧道·出口重新定位', 'replay-radar-near-light': '回放·来车接近（光边）',
  'replay-radar-fast-light': '回放·来车快速接近（光边）', 'replay-shift-easier-light': '回放·建议换轻档（光边）',
  'replay-shift-harder-light': '回放·建议换重档（光边）',
};
const screens = {};
for (const size of ['240x320', '320x480']) {
  screens[size] = readdirSync(join(out, 'screens', size)).filter(f => f.endsWith('.png')).sort().map(f => {
    const name = f.slice(0, -4);
    return { file: `gen/screens/${size}/${f}`, name, title: other[name] || svgTitle(name) || name };
  });
}

// The parts the page cannot do without; a renamed one fails here, not silently on the page. Other parts (lens, windows,
// back cover, mount) are optional, so a reworked enclosure with fewer or new parts still builds.
for (const s of ['28', '35']) {
  const glb = readFileSync(join(out, `device-${s}.glb`));
  const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'));
  const names = new Set(json.nodes.map(n => n.name));
  const need = ['light_block', 'nameplate', 'screen'];
  const missing = need.filter(n => !names.has(n));
  if (missing.length) { console.error(`device-${s}.glb lacks`, missing.join(', ')); process.exit(1); }
}

// App screenshots (openride android/screenshots), in reading order
const appTitles = {
  '01-home-light': '首页', '01-home-dark': '首页（夜间）', '08-routes-ready-light': '路线规划', '08-routes-ready-dark': '路线规划（夜间）',
  '04-home-navigating-light': '骑行中·导航', '04-home-navigating-dark': '骑行中·导航（夜间）',
  '11-ride-detail-light': '单次骑行详情', '11-ride-detail-dark': '单次骑行详情（夜间）',
  '16-offline-maps-light': '离线地图', '16-offline-maps-dark': '离线地图（夜间）', '18-settings-light': '设置', '18-settings-dark': '设置（夜间）',
  'settings-light': '码表设置（连着演示码表）', 'settings-light-2': '码表设置（往下翻）', 'settings-dark': '码表设置（深色主题）', 'record-light': '录骑行数据' };
const order = Object.keys(appTitles);
const rank = n => (order.indexOf(n) + 1 || order.length + 1);
const app = readdirSync(join(out, 'app')).filter(f => /\.(png|webp)$/.test(f)).map(f => f.replace(/\.(png|webp)$/, '.$1').split('.'))
  .sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b)).map(([n, ext]) => ({ file: `gen/app/${n}.${ext}`, title: appTitles[n] || n }));

// boards with a 3D view (scripts/gen.sh board step), for the 3D section
const BOARDS = [['mainboard', '主板'], ['a35', '3.5 寸屏转接板'], ['a28', '2.8 寸屏转接板'], ['devkit-bridge', '开发板桥接板']];
const boards = BOARDS.filter(([f]) => existsSync(join(out, `${f}.glb`))).map(([f, title]) => ({ file: `gen/${f}.glb`, title }));

const manifest = {
  openride: { commit: git('rev-parse', 'HEAD'), date: git('log', '-1', '--format=%cI'), branch: git('rev-parse', '--abbrev-ref', 'HEAD') },
  screens,
  app,
  boards,
  has: { wasm: existsSync(join(out, 'fw.wasm')), board: existsSync(join(out, 'mainboard.glb')), ibom: existsSync(join(out, 'ibom.html')),
         app: app.length > 0 },
};
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`manifest: openride ${manifest.openride.commit.slice(0, 7)}, ${screens['240x320'].length}+${screens['320x480'].length} screens`);
