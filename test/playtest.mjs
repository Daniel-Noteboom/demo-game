// Headless pacing check: scripted players play whole days, much faster than real time.
//   node test/playtest.mjs [--seeds 6] [--days 1] [--bots idle,camper,bank,hider,brawler,tactician,ghost] [--json]
// Needs Playwright with Chromium. Add a bot to BOTS to try a new play style.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1]; };
const SEEDS = Number(arg('seeds', 6)), DAYS = Number(arg('days', 1));
const BOT_NAMES = arg('bots', 'idle,camper,bank,hider,brawler,tactician').split(',');

const TYPES = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer(async (req, res) => {
  const file = path.join(ROOT, path.normalize(new URL(req.url, 'http://x').pathname).replace(/\/$/, '/index.html'));
  try { res.setHeader('Content-Type', TYPES[path.extname(file)] || 'text/plain'); res.end(await readFile(file)); }
  catch { res.statusCode = 404; res.end(); }
}).listen(0);
await new Promise((r) => server.once('listening', r));

// Runs in the page: plays up to `days` days and reports what happened.
function play({ botName, days }) {
  const s = window.__arena, game = window.game, p = s.player;
  game.loop.stop();
  const pointer = { worldX: p.x, worldY: p.y, updateWorldPoint() {} };
  Object.defineProperty(s.input, 'activePointer', { value: pointer, configurable: true });
  const k = s.keys;
  const move = (to, stop = 12) => {
    const dx = to ? to.x - p.x : 0, dy = to ? to.y - p.y : 0, far = Math.hypot(dx, dy) > stop;
    k.A.isDown = far && dx < -3; k.D.isDown = far && dx > 3; k.W.isDown = far && dy < -3; k.S.isDown = far && dy > 3;
    if (far && p.body.velocity.length() < 25 && s.time.now % 1600 < 700) { k.A.isDown = !k.A.isDown; k.W.isDown = !k.W.isDown; } // unstick
  };
  const rivals = () => s.aliveTributes().filter((t) => t !== p && !t.concealed);
  const grab = (kinds, max = Infinity) => {
    const it = s.nearest(s.items.filter((i) => kinds.includes(i.kind)), p, max);
    if (it) { move(it); if (dist(p, it) < 34) s.pickUp(p, it); }
    return it;
  };
  const strike = (t) => {
    const w = s.stats(p), d = dist(p, t), lead = w.ranged ? d / w.speed : 0;
    pointer.worldX = t.x + t.body.velocity.x * lead; pointer.worldY = t.y + t.body.velocity.y * lead;
    p.setRotation(Math.atan2(pointer.worldY - p.y, pointer.worldX - p.x));
    if (d < (w.ranged ? 430 : w.range + 8)) s.attack(p, t);
  };
  const needs = () => {
    k.E.isDown = false;
    if (p.thirst < 45 || (p.drinking && p.thirst < 95)) {
      p.drinking = true; const w = s.nearestPondPoint(p); move(w, 4); k.E.isDown = s.inPond(p.x, p.y, 1.35); if (k.E.isDown) move(null); return true;
    }
    p.drinking = false;
    if (p.hunger < 50) {
      const b = s.nearest([...s.bushes.filter((x) => x.berries > 0), ...s.items.filter((i) => i.kind === 'food' || i.kind === 'meat')], p);
      if (b) { move(b); if (dist(p, b) < 30) (b.kind ? s.pickUp(p, b) : s.eatBush(p, b)); return true; }
    }
    return false;
  };
  // skip the scramble for the bow, so the camping itself is what's tested
  const armAtPond = () => {
    if (p.armed) return;
    const at = s.nearestPondPoint(p);
    p.body.reset(at.x, at.y); Object.assign(p, { armed: true, weapon: 'bow', arrows: 16 });
  };
  const BOTS = {
    idle() {},
    // the exploit: take the bow, stand in a pond, shoot everyone
    camper() {
      armAtPond();
      if (p.arrows < 1 && grab(['arrows'])) return;
      const pond = s.nearest(s.ponds, p); move(pond, 30);
      k.E.isDown = p.thirst < 90;
      const t = s.nearest(rivals(), p, 430); if (t) strike(t);
    },
    // the same cheat played smarter: shoot from the water's edge
    bank() {
      armAtPond();
      if (p.arrows < 1 && grab(['arrows'])) return;
      k.E.isDown = p.thirst < 90; move(s.nearestPondPoint(p), 14);
      const t = s.nearest(rivals(), p, 430); if (t) strike(t);
    },
    // can't die and stays in a corner: shows how the Games play out without you
    ghost() { p.hp = p.hunger = p.thirst = 100; move({ x: 40, y: 40 }); },
    // survival play: gather, build, stay in cover, keep away from people
    hider() {
      const near = s.nearest([...rivals().filter((t) => !p.concealed || dist(t, p) < 110), ...s.aliveAnimals().filter((a) => a.kind !== 'rabbit' && dist(a, p) < 190)], p, 240);
      if (near) {
        k.E.isDown = false;
        // run for open ground: away from the threat, but not into water or the arena edge
        let best = null, score = -Infinity;
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8, to = { x: p.x + Math.cos(a) * 130, y: p.y + Math.sin(a) * 130 };
          const bad = s.inPond(to.x, to.y, 1.2) || s.inPond(p.x + Math.cos(a) * 60, p.y + Math.sin(a) * 60, 1.1) || to.x < 40 || to.y < 40 || to.x > CFG.WORLD - 40 || to.y > CFG.WORLD - 40;
          const v = dist(to, near) - (bad ? 500 : 0); if (v > score) { score = v; best = to; }
        }
        return move(best);
      }
      if (needs()) return;
      if (!s.shelter && p.wood < CFG.WOOD_FOR_SHELTER) { const t = s.nearest(s.trees.filter((x) => x.canopy && x.wood > 0 && Math.hypot(x.x - CENTER, x.y - CENTER) > 700), p); move(t, 28); k.E.isDown = dist(p, t) < 34; return; }
      if (!s.shelter) s.buildShelter();
      move(s.shelter, 10);
    },
    // charges everyone with perfect aim
    brawler() {
      if (!p.weapon && grab(['axe', 'spear', 'knife', 'bow'])) return;
      if (p.hp < 45) return BOTS.hider();
      if (needs()) return;
      const t = s.nearest(rivals(), p); if (!t) return move({ x: CENTER, y: CENTER });
      move(t, s.stats(p).ranged ? 200 : s.stats(p).range - 12); strike(t);
    },
    // plays the way the guide teaches: ambush loners, step out of wind-ups, stay clear of groups, sleep in a shelter
    tactician() {
      const foes = rivals(), range = s.stats(p).range;
      k.SHIFT.isDown = false;
      // a human-like 220 ms to react to a wind-up
      const blow = foes.find((t) => t.windupUntil && t.target === p && dist(t, p) < s.stats(t).range + 25 && s.time.now > t.windupUntil - s.stats(t).windup + 220);
      if (blow && !s.stats(blow).ranged) return move({ x: p.x * 2 - blow.x, y: p.y * 2 - blow.y }, 0);
      const beast = p.weapon && s.nearest(s.aliveAnimals().filter((a) => a.aggro === p || a.target === p), p, 90);
      if (beast) { move(beast, range - 12); return strike(beast); }
      const crowd = foes.filter((t) => dist(t, p) < 330).length;
      if (crowd > 1 || p.hp < 50) return BOTS.hider();
      const alone = foes.filter((t) => !foes.some((o) => o !== t && dist(o, t) < 260));
      const close = s.nearest(alone, p, 160);
      if (!close && needs()) return;
      const far = (i) => Math.hypot(i.x - CENTER, i.y - CENTER) > 330;
      if (!p.weapon && !close) {
        const w = s.nearest(s.items.filter((i) => WEAPONS[i.kind] && i.kind !== 'bow' && far(i)), p);
        if (w) { k.E.isDown = false; move(w); if (dist(p, w) < 34) s.pickUp(p, w); return; }
      }
      const t = close || (p.hp > 75 && s.shelter && !s.isDusk() && s.nearest(alone, p));
      if (!t || !p.weapon) return BOTS.hider();
      k.E.isDown = false;
      const d = dist(p, t), ready = s.time.now - p.lastAttack > s.cooldown(p) - 150;
      k.SHIFT.isDown = d < 220 && d > range && !(t.notice[p.index] >= 1);
      if (d < range + 50 && !ready) return move({ x: p.x * 2 - t.x, y: p.y * 2 - t.y }, 0); // back off between swings
      move(t, range - 12); strike(t);
    },
  };
  const out = []; let t = game.loop.now || performance.now();
  const DT = 1000 / 60;
  while (out.length < days) {
    while (!s.over) { BOTS[botName](); t += DT; game.headlessStep(t, DT); }
    const today = s.fallen.filter((f) => f.day === s.day);
    out.push({ day: s.day, result: s.result, at: Math.round(s.elapsed), alive: s.aliveTributes().length, hp: Math.round(p.hp),
      left: s.aliveTributes().map((x) => x.info.name).join(' '),
      deaths: today.map((f) => `${Math.round(f.time)}s ${f.info.name} ${f.cause}`) });
    if (s.result !== 'nightfall') break;
    for (let i = 0; i < 30; i++) { t += DT; game.headlessStep(t, DT); } // let the nightfall screen open
    game.scene.stop('dayEnd'); s.nextDay();
    for (let i = 0; i < 3; i++) { t += DT; game.headlessStep(t, DT); }
  }
  return out;
}

const browser = await chromium.launch();
let errors = 0;
for (const botName of BOT_NAMES) {
  const runs = await Promise.all(Array.from({ length: SEEDS }, async (_, i) => {
    const page = await browser.newPage();
    page.on('pageerror', (e) => { errors += 1; console.error('PAGE ERROR', e.message); });
    await page.goto(`http://localhost:${server.address().port}/?autoplay&seed=play-${i + 1}`);
    await page.waitForFunction(() => window.__arena && window.__arena.keys);
    const days = await page.evaluate(play, { botName, days: DAYS });
    await page.close();
    return days;
  }));
  console.log(`\n${botName}`);
  runs.forEach((days, i) => days.forEach((d) => {
    console.log(`  seed ${i + 1} day ${d.day}: ${d.result.padEnd(9)} at ${String(d.at).padStart(3)}s, ${String(d.alive).padStart(2)}/12 alive, you ${d.hp} hp`);
    if (process.argv.includes('--deaths')) [...d.deaths, `left: ${d.left}`].forEach((x) => console.log(`       ${x}`));
  }));
}
await browser.close();
server.close();
process.exitCode = errors ? 1 : 0;
