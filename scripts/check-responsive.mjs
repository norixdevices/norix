import { createServer } from 'node:http';
import { access, mkdtemp, readFile, rm } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import net from 'node:net';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const widths = [320, 360, 375, 390, 414, 768, 1024, 1440];
const routes = [
  { path: '/', canonical: 'https://norix.co.in/' },
  ...['bnx-1101', 'bnx-1151', 'pnx-1301', 'tnx-1201'].map((id) => ({ path: `/products/${id}/`, canonical: `https://norix.co.in/products/${id}/` })),
  { path: '/product.html?id=bnx-1101', canonical: 'https://norix.co.in/products/bnx-1101/', legacy: true }
];
const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.txt': 'text/plain', '.xml': 'application/xml' };
const chromeCandidates = [
  process.env.CHROME_PATH,
  process.env.PROGRAMFILES && path.join(process.env.PROGRAMFILES, 'Google/Chrome/Application/chrome.exe'),
  process.env['PROGRAMFILES(X86)'] && path.join(process.env['PROGRAMFILES(X86)'], 'Microsoft/Edge/Application/msedge.exe'),
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
].filter(Boolean);
let chromePath;
for (const candidate of chromeCandidates) {
  try { await access(candidate); chromePath = candidate; break; } catch {}
}
if (!chromePath) throw new Error('Chrome or Edge was not found. Set CHROME_PATH to run the responsive check.');

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => {
      const port = server.address().port;
      server.close(() => resolve(port));
    });
  });
}

function delay(ms) { return new Promise((resolve) => setTimeout(resolve, ms)); }
function cdp(socket, method, params = {}) {
  const id = (cdp.nextId ?? 0) + 1;
  cdp.nextId = id;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { cdp.pending.delete(id); reject(new Error(`CDP timed out: ${method}`)); }, 10000);
    cdp.pending.set(id, { resolve, reject, timer });
    socket.send(JSON.stringify({ id, method, params }));
  });
}
cdp.pending = new Map();

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://127.0.0.1');
    const pathname = decodeURIComponent(url.pathname);
    const destination = path.resolve(root, `.${pathname.endsWith('/') ? `${pathname}index.html` : pathname}`);
    if (destination !== root && !destination.startsWith(`${root}${path.sep}`)) {
      response.writeHead(403).end();
      return;
    }
    const contents = await readFile(destination);
    response.writeHead(200, { 'content-type': mime[path.extname(destination)] ?? 'application/octet-stream', 'cache-control': 'no-store' });
    response.end(contents);
  } catch {
    response.writeHead(404).end('Not found');
  }
});

const httpPort = await freePort();
const debugPort = await freePort();
const profile = await mkdtemp(path.join(os.tmpdir(), 'norix-chrome-'));
let browser;
try {
  await new Promise((resolve) => server.listen(httpPort, '127.0.0.1', resolve));
  browser = spawn(chromePath, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage',
    `--remote-debugging-port=${debugPort}`, '--remote-allow-origins=*', `--user-data-dir=${profile}`, 'about:blank'
  ], { stdio: 'ignore' });

  let version;
  for (let attempt = 0; attempt < 50; attempt++) {
    try { version = await (await fetch(`http://127.0.0.1:${debugPort}/json/version`)).json(); break; }
    catch { await delay(200); }
  }
  if (!version) throw new Error('Headless Chrome did not start its DevTools endpoint.');

  const targetResponse = await fetch(`http://127.0.0.1:${debugPort}/json/new?${encodeURIComponent(`http://127.0.0.1:${httpPort}/`)}`, { method: 'PUT' });
  const target = await targetResponse.json();
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  const runtimeErrors = [];
  await new Promise((resolve, reject) => {
    socket.addEventListener('open', resolve, { once: true });
    socket.addEventListener('error', reject, { once: true });
  });
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.method === 'Runtime.exceptionThrown') {
      runtimeErrors.push(message.params.exceptionDetails.text || message.params.exceptionDetails.exception?.description || 'JavaScript exception');
    }
    if (!message.id) return;
    const pending = cdp.pending.get(message.id);
    if (!pending) return;
    clearTimeout(pending.timer);
    cdp.pending.delete(message.id);
    if (message.error) pending.reject(new Error(message.error.message));
    else pending.resolve(message.result);
  });

  await cdp(socket, 'Page.enable');
  await cdp(socket, 'Runtime.enable');
  const failures = [];
  for (const width of widths) {
    await cdp(socket, 'Emulation.setDeviceMetricsOverride', { width, height: 900, deviceScaleFactor: 1, mobile: width <= 768, screenWidth: width, screenHeight: 900 });
    let maxDocumentWidth = 0;
    let overflowRoute = '';
    let brokenImageRoute = '';
    const routesAtWidth = routes.filter((route) => !route.legacy || width === 320 || width === 1440);
    for (const route of routesAtWidth) {
      const loadedPromise = new Promise((resolve) => {
        const onLoad = (event) => {
          const message = JSON.parse(event.data);
          if (message.method === 'Page.loadEventFired') {
            socket.removeEventListener('message', onLoad);
            resolve();
          }
        };
        socket.addEventListener('message', onLoad);
      });
      await cdp(socket, 'Page.navigate', { url: `http://127.0.0.1:${httpPort}${route.path}` });
      await Promise.race([loadedPromise, delay(5000)]);
      await delay(80);
      const result = await cdp(socket, 'Runtime.evaluate', {
        expression: `({viewport: innerWidth, document: document.documentElement.scrollWidth, body: document.body.scrollWidth, canonical: document.querySelector('link[rel="canonical"]')?.href, brokenImages: [...document.images].filter((image) => image.complete && image.naturalWidth === 0).map((image) => image.getAttribute("src")), overflowElements: [...document.querySelectorAll('body *')].filter((element) => { const rect = element.getBoundingClientRect(); return rect.left < -1 || rect.right > innerWidth + 1; }).slice(0, 8).map((element) => ({tag: element.tagName, className: String(element.className).slice(0, 80), left: Math.round(element.getBoundingClientRect().left), right: Math.round(element.getBoundingClientRect().right), text: element.textContent.trim().slice(0, 50)}))})`,
        returnByValue: true
      });
      const value = result.result.value;
      maxDocumentWidth = Math.max(maxDocumentWidth, value.document, value.body);
      if ((value.document > width || value.body > width) && !overflowRoute) overflowRoute = route;
      if (value.brokenImages.length && !brokenImageRoute) brokenImageRoute = `${route}: ${value.brokenImages.join(', ')}`;
      if (value.canonical !== route.canonical && route.path !== '/' && !route.legacy) failures.push(`${width}px ${route.path} canonical mismatch: ${value.canonical}`);
      if (width === 320 && (value.document > width || value.body > width)) console.log(`320px overflow at ${route.path}: document=${value.document}, body=${value.body}, viewport=${value.viewport}, elements=${JSON.stringify(value.overflowElements)}`);
      if (width === 320 && route.path === '/') {
        const menuResult = await cdp(socket, 'Runtime.evaluate', {
          expression: '(() => { const button = document.querySelector(".menu-toggle"); const nav = document.querySelector("#primary-nav"); button.click(); const opened = button.getAttribute("aria-expanded") === "true" && nav.classList.contains("is-open"); document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" })); const closed = button.getAttribute("aria-expanded") === "false" && !nav.classList.contains("is-open"); return { opened, closed }; })()',
          returnByValue: true
        });
        if (!menuResult.result.value.opened || !menuResult.result.value.closed) failures.push('320px mobile navigation did not open and close with Escape');
      }
    }
    console.log(`${width}px: tested ${routesAtWidth.length} routes, max document width=${maxDocumentWidth}${overflowRoute ? ` OVERFLOW at ${overflowRoute.path}` : ''}${brokenImageRoute ? ` BROKEN IMAGE at ${brokenImageRoute}` : ''}`);
    if (overflowRoute) failures.push(`${width}px horizontal overflow on ${overflowRoute.path} (${maxDocumentWidth}px)`);
    if (brokenImageRoute) failures.push(`${width}px broken image on ${brokenImageRoute}`);
  }
  socket.close();
  if (runtimeErrors.length) failures.push(`JavaScript runtime errors: ${runtimeErrors.join('; ')}`);
  if (failures.length) throw new Error(failures.join('\n'));
  console.log('Responsive check passed at all requested widths.');
} finally {
  if (browser && browser.exitCode === null) {
    browser.kill();
    await Promise.race([new Promise((resolve) => browser.once('exit', resolve)), delay(5000)]);
  }
  server.close();
  try {
    await rm(profile, { recursive: true, force: true, maxRetries: 12, retryDelay: 250 });
  } catch (error) {
    if (error.code !== 'EBUSY') throw error;
    console.warn('Chrome kept its temporary profile locked; the responsive checks still passed.');
  }
}
