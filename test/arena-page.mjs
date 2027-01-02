// Serves the game and opens arenas in headless Chromium, for the scripts in this folder.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mp3': 'audio/mpeg', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => {
  const file = path.join(ROOT, path.normalize(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  try { res.setHeader('Content-Type', TYPES[path.extname(file)] || 'text/plain'); res.end(await readFile(file)); }
  catch { res.statusCode = 404; res.end(); }
}).listen(0);
await new Promise((r) => server.once('listening', r));
const browsers = [];

// A page playing the given seed, past the title and countdown, and the errors it has thrown so far.
// cast: 'roster' keeps every rival as written in js/config.js, so a script can count on them
// view: '2d', '3d' or 'full', and look: how 3D is drawn, from js/styles3d.js
// character: 'boy' or 'girl', whom you play as
// width and height: of the window
// start: 'field', or 'lake' for the Cornucopia on an island
// plot: 'flood' or 'storm', from js/plots.js
// arena: one of ARENAS in js/arenas.js, whatever the seed says
// difficulty: one of DIFFICULTIES in js/config.js
export function openArena(seed, { cast = '', view = '2d', look = '', character = '', start = 'field', difficulty = 'medium', plot = '', arena = '', ...window } = {}) {
  return openPage(`autoplay&seed=${seed}&cast=${cast}&view=${view}&look=${look}&character=${character}&start=${start}&difficulty=${difficulty}&plot=${plot}&arena=${arena}`, window);
}
// The same for a tutorial, with a run already saved as 'mine'.
export function openTutorial(id, { view = '2d', look = '', ...window } = {}) {
  return openPage(`tutorial=${id}&view=${view}&look=${look}`, window, () => localStorage.setItem('arena-run', 'mine'));
}

// The same for a visit to the Training Centre before those Games.
export function openHall(seed, { view = '2d', look = '', cast = 'roster', ...window } = {}) {
  return openPage(`hall&seed=${seed}&cast=${cast}&view=${view}&look=${look}`, window, () => localStorage.setItem('arena-run', 'mine'));
}

async function openPage(query, { width = 1280, height = 720 }, before = () => {}) {
  // Pages in one browser share a processor core, and slow down as it ages.
  const browser = await chromium.launch(), page = await browser.newPage({ viewport: { width, height } }), errors = [];
  page.setDefaultTimeout(180000); // full playtests keep the processor busy
  page.on('pageerror', (e) => { errors.push(e.message); console.error('PAGE ERROR', e.message); });
  await page.addInitScript(before);
  await page.goto(`http://localhost:${server.address().port}/?${query}`);
  page.on('close', () => browser.close());
  browsers.push(browser);
  await page.waitForFunction(() => window.__arena && window.__arena.view);
  return { page, errors };
}

export async function close() {
  await Promise.all(browsers.map((browser) => browser.close()));
  server.close();
}
