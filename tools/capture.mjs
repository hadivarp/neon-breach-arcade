// Takes the entry's screenshots. It serves game/ exactly as a static host would, opens it in
// headless Chrome, injects tools/stage.js to drive the real game into a staged moment through
// window.NEON, then photographs the frame. No drawing happens here: every pixel is the shipped
// game's own render.
//
//   node tools/stage.js is injected, not imported — the game ships without it.
//   node tools/capture.mjs [scene ...]        default: cover boss refit over
//
// Needs a Chrome or Chromium on the usual macOS/Linux paths, and nothing else.

import { createReadStream, readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('.', import.meta.url));
const root = resolve(here, '..', 'game');
const outDir = resolve(here, '..', 'tools', 'captures');
const scenes = process.argv.slice(2).length > 0 ? process.argv.slice(2) : ['cover', 'boss', 'refit', 'over'];

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
};

const CHROMES = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser',
];

function serve(port) {
  const server = createServer((request, response) => {
    const path = decodeURIComponent((request.url ?? '/').split('?')[0]);
    const file = resolve(root, '.' + normalize(path === '/' ? '/index.html' : path));
    if (!file.startsWith(root + sep)) {
      response.writeHead(403).end();
      return;
    }
    response.writeHead(200, { 'content-type': MIME[extname(file)] ?? 'application/octet-stream' });
    createReadStream(file).on('error', () => response.writeHead(404).end()).pipe(response);
  });
  return new Promise((ok) => server.listen(port, '127.0.0.1', () => ok(server)));
}

/** The smallest CDP client that does the job: one websocket, promises keyed by message id. */
async function connect(port) {
  for (let i = 0; i < 40; i++) {
    try {
      const pages = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
      const page = pages.find((p) => p.type === 'page');
      if (page) {
        const socket = new WebSocket(page.webSocketDebuggerUrl);
        const pending = new Map();
        const faults = [];
        socket.onmessage = (event) => {
          const message = JSON.parse(event.data);
          if (message.id && pending.has(message.id)) {
            pending.get(message.id)(message);
            pending.delete(message.id);
          }
          if (message.method === 'Runtime.exceptionThrown') {
            faults.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
          }
        };
        await new Promise((ok) => {
          socket.onopen = ok;
        });
        let id = 0;
        const send = (method, params = {}) => new Promise((ok) => {
          const n = ++id;
          pending.set(n, ok);
          socket.send(JSON.stringify({ id: n, method, params }));
        });
        return { socket, send, faults };
      }
    } catch {
      // Chrome is still starting; try again.
    }
    await new Promise((ok) => setTimeout(ok, 250));
  }
  throw new Error('could not reach Chrome on the debugging port');
}

const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

const chromePath = CHROMES.find((p) => {
  try {
    readFileSync(p);
    return true;
  } catch {
    return false;
  }
});
if (!chromePath) throw new Error(`no Chrome found; looked in:\n  ${CHROMES.join('\n  ')}`);

const httpPort = 8771;
const cdpPort = 9771;
const server = await serve(httpPort);
const chrome = spawn(chromePath, [
  '--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1',
  '--window-size=1280,800', `--remote-debugging-port=${cdpPort}`, '--no-first-run', 'about:blank',
], { stdio: 'ignore' });

const { socket, send, faults } = await connect(cdpPort);
await send('Runtime.enable');
await send('Page.enable');
// The window size is not the viewport in headless Chrome, and the cover has to be exactly
// 1280x800 so it drops into the judge's 768x480 cell without a letterbox.
await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });
const autopilot = readFileSync(join(here, 'autopilot.js'), 'utf8');
const stage = readFileSync(join(here, 'stage.js'), 'utf8');
mkdirSync(outDir, { recursive: true });

for (const scene of scenes) {
  await send('Page.navigate', { url: `http://127.0.0.1:${httpPort}/index.html` });
  await wait(900);
  await send('Runtime.evaluate', { expression: autopilot });
  await send('Runtime.evaluate', { expression: stage });
  const staged = await send('Runtime.evaluate', { expression: `window.STAGE(${JSON.stringify(scene)})`, returnByValue: true, awaitPromise: true });
  if (staged.result?.exceptionDetails) throw new Error(`${scene}: ${staged.result.exceptionDetails.exception?.description}`);
  await wait(500);
  const shot = await send('Page.captureScreenshot', { format: 'png' });
  const file = join(outDir, `${scene}.png`);
  writeFileSync(file, Buffer.from(shot.result.data, 'base64'));
  console.log(`captured ${scene} -> ${file}`);
}

if (faults.length > 0) {
  console.error('page errors:\n  ' + faults.join('\n  '));
  process.exitCode = 1;
}
socket.close();
chrome.kill();
server.close();
