// site/gen/render/: every picture of the device on the site, rendered from the enclosure GLBs by scripts/render.html
// in headless Chrome or Edge (webp with alpha, 2x), plus renders.json (where the screen and light zones are in the
// front views). hero.webp is also the hero's poster, shown before three.js and the firmware load.
//   node scripts/render.mjs SITE_REPO          (CHROME=<path> to pick the browser)
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
import { tmpdir } from 'node:os';

const root = resolve(process.argv[2] || '.');
const out = join(root, 'site/gen/render');
const browser = process.env.CHROME || [
  'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium',
].find(existsSync);
if (!browser) { console.error('render: no Chrome or Edge found, set CHROME=<path>'); process.exit(1); }

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json',
  '.wasm': 'application/wasm', '.glb': 'model/gltf-binary', '.data': 'application/octet-stream' };
const server = createServer((req, res) => {
  const p = normalize(join(root, decodeURIComponent(new URL(req.url, 'http://x').pathname)));
  if (!p.startsWith(root) || !existsSync(p)) { res.writeHead(404).end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' }).end(readFileSync(p));
}).listen(0, '127.0.0.1');
await new Promise(r => server.once('listening', r));
const url = `http://127.0.0.1:${server.address().port}/scripts/render.html`;

const profile = mkdtempSync(join(tmpdir(), 'openride-render-'));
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
  await s('Page.navigate', { url });
  let state;
  for (let t = 0; t < 240 && !state; t++) {
    await new Promise(r => setTimeout(r, 500));
    state = (await s('Runtime.evaluate', { expression: 'window.renderReady', returnByValue: true })).result.value;
  }
  if (state !== 'ok') throw new Error('render.html: ' + (state || 'timed out') + (log.length ? '\n  ' + log.join('\n  ') : ''));
  const get = async e => JSON.parse((await s('Runtime.evaluate', { expression: `JSON.stringify(${e})`, returnByValue: true })).result.value);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const renders = await get('window.renders');
  let kb = 0;
  for (const [name, url] of Object.entries(renders)) {
    const b = Buffer.from(url.split(',')[1], 'base64');
    writeFileSync(join(out, `${name}.webp`), b);
    kb += b.length / 1024;
  }
  writeFileSync(join(out, 'renders.json'), JSON.stringify(await get('window.renderInfo'), null, 1));
  console.log(`render: ${Object.keys(renders).length} pictures, ${Math.round(kb)} KB, in ${out}`);
} catch (e) {
  console.error('render:', e.message);
  code = 1;
} finally {
  sock.close();
  chrome.kill();
  server.close();
  await new Promise(r => setTimeout(r, 300));
  rmSync(profile, { recursive: true, force: true });
  process.exit(code);
}
