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
  '30-light-power-z4': '光边·功率区间 Z4', '31-light-turn-left': '光边·左转', '32-light-shift-up': '光边·建议换重档',
  '33-light-radar-fast': '光边·来车快速接近', '34-light-night': '光边·夜间',
  'replay-030s-data': '回放·30 秒', 'replay-120s-map': '回放·地图', 'replay-120s-light': '回放·光边',
  'replay-end-laps': '回放·圈数', 'replay-offroute': '回放·偏航', 'replay-radar-near': '回放·来车接近',
  'replay-radar-fast': '回放·来车快速接近', 'replay-tunnel-dr': '隧道·航位推算',
  'replay-tunnel-rejoined': '隧道·出口重新定位',
};
const screens = {};
for (const size of ['240x320', '320x480']) {
  screens[size] = readdirSync(join(out, 'screens', size)).filter(f => f.endsWith('.png')).sort().map(f => {
    const name = f.slice(0, -4);
    return { file: `gen/screens/${size}/${f}`, name, title: other[name] || svgTitle(name) || name };
  });
}

// The parts the page drives; a renamed part in the enclosure model fails here, not silently on the page.
const glb = readFileSync(join(out, 'device.glb'));
const json = JSON.parse(glb.subarray(20, 20 + glb.readUInt32LE(12)).toString('utf8'));
const names = new Set(json.nodes.map(n => n.name));
const need = ['front_shell', 'back_cover', 'light_edge', 'nameplate', 'screen'];
const missing = need.filter(n => !names.has(n));
if (missing.length) { console.error('device.glb lacks', missing.join(', ')); process.exit(1); }

// App screenshots (scripts/app_shots.sh), when they were taken
const appTitles = { '01-settings': '码表设置（未连接）', '02-settings-demo': '码表设置（连着演示码表）', '03-record': '录骑行数据' };
const appDir = join(out, 'app');
const app = existsSync(appDir) ? readdirSync(appDir).filter(f => f.endsWith('.png')).sort()
  .map(f => ({ file: `gen/app/${f}`, title: appTitles[f.slice(0, -4)] || f.slice(0, -4) })) : [];

const manifest = {
  openride: { commit: git('rev-parse', 'HEAD'), date: git('log', '-1', '--format=%cI'), branch: git('rev-parse', '--abbrev-ref', 'HEAD') },
  generated: new Date().toISOString(),
  screens,
  app,
  has: { wasm: existsSync(join(out, 'fw.wasm')), board: existsSync(join(out, 'mainboard.glb')), ibom: existsSync(join(out, 'ibom.html')),
         app: app.length > 0 },
};
writeFileSync(join(out, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log(`manifest: openride ${manifest.openride.commit.slice(0, 7)}, ${screens['240x320'].length}+${screens['320x480'].length} screens`);
