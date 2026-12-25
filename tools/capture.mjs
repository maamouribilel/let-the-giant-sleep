// Drives the game in a real Chrome over its DevTools protocol (Node's own WebSocket, nothing to
// install): takes the pictures in shots.json, or runs a play-test script against the live game.
//
//   node tools/capture.mjs shots                      every scene in shots.json into screenshots/
//   node tools/capture.mjs one "<query>" <file>       one picture of game/index.html<query>
//   node tools/capture.mjs play <script.mjs>          import a script and hand it the page
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WIDTH = Number(process.env.WIDTH ?? 1280);
const HEIGHT = Number(process.env.HEIGHT ?? 800);
const PORT = Number(process.env.PORT ?? 8093);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

async function startServer() {
  const server = spawn(process.execPath, [join(root, 'serve.ts'), '--port', String(PORT)], { stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise((done) => server.stdout.once('data', done));
  return server;
}

async function startChrome() {
  const profile = mkdtempSync(join(tmpdir(), 'giant-chrome-'));
  const chrome = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, `--window-size=${WIDTH},${HEIGHT}`, '--force-device-scale-factor=1', '--hide-scrollbars', '--no-first-run', '--use-angle=metal', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const address = await new Promise((done, fail) => {
    let text = '';
    chrome.stderr.on('data', (chunk) => {
      text += chunk;
      const found = text.match(/ws:\/\/[^\s]+/);
      if (found) done(found[0]);
    });
    chrome.once('exit', () => fail(new Error(`Chrome did not start: ${text}`)));
  });
  return { chrome, address, profile };
}

/** One page, with the few verbs the scripts need. */
async function openPage(address) {
  const socket = new WebSocket(address);
  await new Promise((done) => socket.addEventListener('open', done, { once: true }));
  let next = 1;
  const waiting = new Map();
  const problems = [];
  const log = [];
  let session;
  const send = (method, params = {}) => new Promise((done, fail) => {
    const id = next;
    next += 1;
    waiting.set(id, { done, fail });
    socket.send(JSON.stringify({ id, method, params, ...(session ? { sessionId: session } : {}) }));
  });
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id) {
      const { done, fail } = waiting.get(message.id);
      waiting.delete(message.id);
      if (message.error) fail(new Error(message.error.message));
      else done(message.result);
    } else if (message.method === 'Runtime.exceptionThrown') {
      problems.push(message.params.exceptionDetails.exception?.description ?? message.params.exceptionDetails.text);
    } else if (message.method === 'Runtime.consoleAPICalled') {
      const text = message.params.args.map((a) => a.value ?? a.description).join(' ');
      if (message.params.type === 'error' || message.params.type === 'warning') problems.push(text);
      else log.push(text);
    } else if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      problems.push(`${message.params.entry.text} ${message.params.entry.url ?? ''}`);
    }
  });
  const { targetId } = await send('Target.createTarget', { url: 'about:blank' });
  session = (await send('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });

  const page = {
    problems,
    log,
    sleep,
    send,
    async eval(expression) {
      const { result, exceptionDetails } = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (exceptionDetails) throw new Error(exceptionDetails.exception?.description ?? exceptionDetails.text);
      return result.value;
    },
    async open(query = '') {
      await send('Page.navigate', { url: `http://localhost:${PORT}/index.html${query}` });
      await page.until('document.readyState === "complete"');
    },
    async until(expression, limit = 60000) {
      const start = Date.now();
      while (Date.now() - start < limit) {
        if (await page.eval(`Boolean(${expression})`).catch(() => false)) return;
        // A page whose code did not even load will never be ready: say so at once.
        if (problems.some((p) => /^(Syntax|Reference|Type)Error/.test(p))) break;
        await sleep(60);
      }
      throw new Error(`Waited ${limit} ms for ${expression}. Problems so far: ${problems.join(' | ')}`);
    },
    async key(code, down) {
      const letters = code.startsWith('Key') ? code.slice(3).toLowerCase() : code === 'Space' ? ' ' : code;
      await send('Input.dispatchKeyEvent', { type: down ? 'keyDown' : 'keyUp', code, key: letters });
    },
    async press(code, ms = 60) {
      await page.key(code, true);
      await sleep(ms);
      await page.key(code, false);
    },
    async click(x, y) {
      for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
    },
    async picture(file, { quality = 90, format = 'jpeg' } = {}) {
      const { data } = await send('Page.captureScreenshot', format === 'png' ? { format } : { format, quality });
      const bytes = Buffer.from(data, 'base64');
      writeFileSync(file, bytes);
      return bytes.length;
    },
  };
  return page;
}

const [mode, ...rest] = process.argv.slice(2);
const server = await startServer();
const { chrome, address, profile } = await startChrome();
try {
  const page = await openPage(address);
  if (mode === 'shots') {
    for (const { name, query } of JSON.parse(readFileSync(join(root, 'shots.json'), 'utf8'))) {
      await page.open(query);
      await page.until('window.__shotReady');
      const file = join(root, 'screenshots', name);
      let quality = 92;
      while ((await page.picture(file, { quality })) > 250000 && quality > 50) quality -= 4;
      console.log(`${name} at quality ${quality}`);
    }
  } else if (mode === 'one') {
    await page.open(rest[0]);
    await page.until('window.__shotReady');
    await page.picture(resolve(rest[1]));
  } else if (mode === 'play') {
    const { default: script } = await import(pathToFileURL(resolve(rest[0])).href);
    await script(page, rest.slice(1));
  }
  if (page.log.length > 0) console.log(page.log.join('\n'));
  if (page.problems.length > 0) console.log(`PROBLEMS\n${page.problems.join('\n')}`);
} finally {
  chrome.kill();
  server.kill();
  await sleep(300);
  rmSync(profile, { recursive: true, force: true, maxRetries: 3 });
}
process.exit();
