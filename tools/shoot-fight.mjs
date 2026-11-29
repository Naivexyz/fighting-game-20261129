// Headless screenshot driver for Ember vs Tide (dev tool, not part of the entry).
// Drives the local Chromium over CDP: opens each ?shot= scene, waits for
// window.__shotReady, captures a JPEG at 1280x480. No dependencies:
// Node 22+ built-in WebSocket. Chrome must already be running with:
//   /opt/meta-chromium/chrome --remote-debugging-port=9334 \
//     --allow-file-access-from-files --user-data-dir=/tmp/fight-chrome about:blank
import { writeFileSync, mkdirSync } from 'node:fs';

const PORT = Number(process.env.CDP_PORT || 9334);
const BASE = process.env.GAME_URL || 'file:///home/hatch/workspace/makefun/batch-2047-fighting-game/game/index.html';
const OUT = process.env.SHOT_DIR || 'screenshots';

const SHOTS = [
  { file: '1-cover.jpg', query: '?shot=cover&seed=7' },
  { file: '2-fight.jpg', query: '?shot=fight&seed=7' },
  { file: '3-ko.jpg', query: '?shot=ko&seed=7' },
  { file: '4-super.jpg', query: '?shot=super&seed=7' },
];

async function httpJson(path, method = 'GET') {
  const res = await fetch(`http://127.0.0.1:${PORT}${path}`, { method });
  if (!res.ok) throw new Error(`HTTP ${res.status} on ${path}`);
  return res.json();
}

function connect(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const pending = new Map();
    let id = 0;
    ws.onopen = () => resolve({
      send(method, params = {}) {
        return new Promise((res, rej) => {
          const mid = ++id;
          pending.set(mid, { res, rej });
          ws.send(JSON.stringify({ id: mid, method, params }));
        });
      },
      onEvent(fn) { ws.onmessage = (ev) => {
        const msg = JSON.parse(ev.data);
        if (msg.id && pending.has(msg.id)) {
          const { res, rej } = pending.get(msg.id);
          pending.delete(msg.id);
          if (msg.error) rej(new Error(msg.error.message));
          else res(msg.result);
        } else if (msg.method) fn(msg);
      }; },
      close() { ws.close(); },
    });
    ws.onerror = (e) => reject(new Error('WS error: ' + (e.message || 'unknown')));
  });
}

async function shootOne(shot) {
  const target = await httpJson('/json/new?about:blank', 'PUT');
  const cdp = await connect(target.webSocketDebuggerUrl);
  const errors = [];
  cdp.onEvent((msg) => {
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(JSON.stringify(msg.params.exceptionDetails).slice(0, 500));
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ').slice(0, 300));
    }
  });
  await cdp.send('Page.enable');
  await cdp.send('Runtime.enable');
  await cdp.send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 480, deviceScaleFactor: 1, mobile: false });
  await cdp.send('Page.navigate', { url: BASE + shot.query });
  const deadline = Date.now() + 25000;
  let ready = false;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 200));
    const r = await cdp.send('Runtime.evaluate', { expression: 'window.__shotReady === true', returnByValue: true });
    if (r && r.result && r.result.value === true) { ready = true; break; }
  }
  if (!ready) throw new Error(`shot ${shot.file} never became ready`);
  const info = await cdp.send('Runtime.evaluate', { expression: 'JSON.stringify(window.__shotInfo || {})', returnByValue: true });
  const img = await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
  mkdirSync(OUT, { recursive: true });
  writeFileSync(`${OUT}/${shot.file}`, Buffer.from(img.data, 'base64'));
  cdp.close();
  await httpJson(`/json/close/${target.id}`, 'GET').catch(() => {});
  return { errors, info: info?.result?.value || '{}' };
}

for (const shot of SHOTS) {
  try {
    const { errors, info } = await shootOne(shot);
    console.log(`OK ${shot.file} ${info}${errors.length ? ' | console errors: ' + errors.join(' ;; ') : ''}`);
  } catch (err) {
    console.log(`FAIL ${shot.file}: ${err.message}`);
  }
}
