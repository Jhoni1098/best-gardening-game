// Headless play-test + screenshot run for Petalbrook Garden, using Chrome DevTools
// Protocol over node's built-in WebSocket client. Serves game/ on :8092, loads
// each staged shot, waits for window.__shotReady, records console errors, and
// saves a JPEG screenshot at 1280x800. Exits non-zero if any page error appears.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const CHROME = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1148/chrome-linux/headless_shell';
const PORT = 9297;
const SERVER_PORT = 8197;
const SHOTS = [
  { name: '1-start.jpg', query: '?shot=start&seed=7' },
  { name: '2-spring.jpg', query: '?shot=spring&seed=7' },
  { name: '3-summer.jpg', query: '?shot=summer&seed=7' },
  { name: '4-festival.jpg', query: '?shot=festival&seed=7' },
];

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson(url) {
  const res = await fetch(url);
  return res.json();
}

function launchChrome() {
  return spawn(CHROME, [
    '--headless=new',
    '--no-sandbox',
    '--disable-gpu',
    `--remote-debugging-port=${PORT}`,
    '--window-size=1280,800',
    '--hide-scrollbars',
    'about:blank',
  ], { stdio: 'ignore' });
}

async function main() {
  const server = spawn('node', ['serve.ts', '--port', String(SERVER_PORT)], {
    cwd: '/home/hatch/workspace/makefun/best-gardening-game',
    stdio: 'ignore',
  });
  await sleep(1500);
  // Guard against a port collision with another agent's server: the page served
  // here must be Petalbrook Garden, not whatever else listens on this box.
  const served = await fetch(`http://127.0.0.1:${SERVER_PORT}/`).then((r) => r.text());
  if (!served.includes('Petalbrook Garden')) throw new Error(`port ${SERVER_PORT} serves another game, not Petalbrook Garden`);
  console.log('server guard ok: serving Petalbrook Garden');
  const chrome = launchChrome();
  await sleep(2500);

  const targets = await getJson(`http://127.0.0.1:${PORT}/json`);
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = reject;
  });

  let id = 0;
  const pending = new Map();
  const errors = [];
  ws.onmessage = (event) => {
    const msg = JSON.parse(event.data);
    if (msg.id && pending.has(msg.id)) {
      pending.get(msg.id)(msg);
      pending.delete(msg.id);
    }
    if (msg.method === 'Runtime.exceptionThrown') {
      errors.push(`exception: ${msg.params.exceptionDetails.text} ${msg.params.exceptionDetails.exception?.description ?? ''}`);
    }
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      errors.push(`console.error: ${msg.params.args.map((a) => a.value ?? a.description ?? '').join(' ')}`);
    }
    if (msg.method === 'Network.loadingFailed') {
      errors.push(`network failed: ${msg.params.errorText}`);
    }
  };
  function send(method, params = {}) {
    return new Promise((resolve) => {
      const mid = ++id;
      pending.set(mid, resolve);
      ws.send(JSON.stringify({ id: mid, method, params }));
    });
  }

  await send('Page.enable');
  await send('Runtime.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: 1280, height: 800, deviceScaleFactor: 1, mobile: false });

  // 1. Live play test: load the game plain, press Enter to start, walk a little,
  // plant a seed with Space near a bed, then read the status line and the world.
  await send('Page.navigate', { url: `http://127.0.0.1:${SERVER_PORT}/` });
  await sleep(2500);
  const ready = await send('Runtime.evaluate', { expression: `typeof window.__shotReady`, returnByValue: true });
  console.log('plain load ok, shotReady type:', ready.result?.result?.value);
  for (const code of ['Enter']) {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: 'Enter', windowsVirtualKeyCode: 13 });
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: 'Enter', windowsVirtualKeyCode: 13 });
  }
  await sleep(500);
  // Walk up-left toward the beds, then press Space to plant the selected pea seed.
  for (const code of ['KeyW', 'KeyA']) {
    await send('Input.dispatchKeyEvent', { type: 'keyDown', code, key: code.toLowerCase() });
  }
  await sleep(1500);
  for (const code of ['KeyW', 'KeyA']) {
    await send('Input.dispatchKeyEvent', { type: 'keyUp', code, key: code.toLowerCase() });
  }
  await send('Input.dispatchKeyEvent', { type: 'keyDown', code: 'Space', key: ' ', windowsVirtualKeyCode: 32 });
  await send('Input.dispatchKeyEvent', { type: 'keyUp', code: 'Space', key: ' ', windowsVirtualKeyCode: 32 });
  await sleep(800);
  const live = await send('Page.captureScreenshot', { format: 'jpeg', quality: 85 });
  writeFileSync('/tmp/petalbrook-live.jpg', Buffer.from(live.result.data, 'base64'));
  const liveState = await send('Runtime.evaluate', { expression: `document.getElementById('status').textContent`, returnByValue: true });
  console.log('live status:', liveState.result?.result?.value);
  const planted = await send('Runtime.evaluate', { expression: `document.querySelector('canvas') ? 'canvas present' : 'no canvas'`, returnByValue: true });
  console.log('live canvas:', planted.result?.result?.value);

  // 2. Staged screenshots.
  for (const shot of SHOTS) {
    await send('Page.navigate', { url: `http://127.0.0.1:${SERVER_PORT}/${shot.query}` });
    let readyFlag = false;
    for (let i = 0; i < 40 && !readyFlag; i += 1) {
      await sleep(250);
      const r = await send('Runtime.evaluate', { expression: `window.__shotReady === true`, returnByValue: true });
      readyFlag = r.result?.result?.value === true;
    }
    if (!readyFlag) throw new Error(`shot ${shot.name} never became ready`);
    const snap = await send('Page.captureScreenshot', { format: 'jpeg', quality: 88 });
    writeFileSync(`/home/hatch/workspace/makefun/best-gardening-game/screenshots/${shot.name}`, Buffer.from(snap.result.data, 'base64'));
    console.log('saved', shot.name);
  }

  ws.close();
  chrome.kill();
  server.kill();
  await sleep(500);
  if (errors.length > 0) {
    console.error('PAGE ERRORS:');
    for (const e of errors) console.error(' -', e);
    process.exitCode = 1;
  } else {
    console.log('NO PAGE ERRORS');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
