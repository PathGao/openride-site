// site/gen/poster-35.webp: the hero's first view, shown before three.js, the enclosure model and the firmware load
// (it is the page's largest paint). Renders scripts/poster.html in headless Chrome or Edge and saves it with alpha.
//   node scripts/poster.mjs SITE_REPO          (CHROME=<path> to pick the browser)
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const root = resolve(process.argv[2] || '.');
const out = join(root, 'site/gen/poster-35.webp');
const browser = process.env.CHROME || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(existsSync);
if (!browser) { console.error('poster: no Chrome or Edge found, set CHROME=<path>'); process.exit(1); }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.data': 'application/octet-stream' };
const server = createServer((req, res) => {
  const p = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!p.startsWith(root) || !existsSync(p)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' }).end(readFileSync(p));
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const url = `http://127.0.0.1:${server.address().port}/scripts/poster.html`;

const profile = mkdtempSync(join(tmpdir(), 'openride-poster-'));
const chrome = spawn(browser, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run',
  '--enable-unsafe-swiftshader', '--hide-scrollbars', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
const ws = await new Promise((resolve, reject) => {
  let buf = '';
  chrome.stderr.on('data', d => { buf += d; const m = buf.match(/DevTools listening on (ws:\S+)/); if (m) resolve(m[1]); });
  chrome.once('exit', () => reject(new Error('browser exited: ' + buf.slice(-400))));
});

// a minimal DevTools protocol client over the browser's WebSocket
const sock = new WebSocket(ws);
await new Promise(r => sock.addEventListener('open', r, { once: true }));
let id = 0;
const waiting = new Map();
const log = [];
sock.addEventListener('message', e => {
  const m = JSON.parse(e.data);
  if (m.method === 'Runtime.exceptionThrown') log.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') log.push(m.params.args.map(a => a.value ?? a.description).join(' '));
  waiting.get(m.id)?.(m); waiting.delete(m.id);
});
const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
  const n = ++id;
  waiting.set(n, m => (m.error ? reject(new Error(`${method}: ${m.error.message}`)) : resolve(m.result)));
  sock.send(JSON.stringify({ id: n, method, params, sessionId }));
});

let code = 0;
try {
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p) => send(m, p, sessionId);
  await s('Runtime.enable');
  await s('Emulation.setDeviceMetricsOverride', { width: 800, height: 1000, deviceScaleFactor: 1, mobile: false });
  await s('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  await s('Page.navigate', { url });
  let state;
  for (let t = 0; t < 120 && !state; t++) {
    await new Promise(r => setTimeout(r, 500));
    state = (await s('Runtime.evaluate', { expression: 'window.posterReady', returnByValue: true })).result.value;
  }
  if (state !== 'ok') throw new Error('poster.html: ' + (state || 'timed out') + (log.length ? '\n  ' + log.join('\n  ') : ''));
  const { data } = await s('Page.captureScreenshot', { format: 'webp', quality: 82, clip: { x: 0, y: 0, width: 800, height: 1000, scale: 1 } });
  writeFileSync(out, Buffer.from(data, 'base64'));
  console.log(`poster: ${out} (${Math.round(Buffer.from(data, 'base64').length / 1024)} KB)`);
} catch (e) {
  console.error('poster:', e.message);
  code = 1;
} finally {
  sock.close();
  chrome.kill();
  server.close();
  await new Promise(r => setTimeout(r, 300));
  rmSync(profile, { recursive: true, force: true });
  process.exit(code);
}
