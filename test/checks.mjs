// Runs rule checks: small scripted scenes in a fresh arena each. A check passes unless it throws.
import { openArena } from './arena-page.mjs';

// Runs in the page: small helpers, then the check itself.
function runCheck({ source, helpers }) {
  window.s = window.__arena; window.p = s.player; window.keys = s.keys;
  const game = window.game; game.loop.stop();
  let t = game.loop.now || performance.now();
  Object.defineProperty(s.input, 'activePointer', { value: { worldX: p.x + 100, worldY: p.y, updateWorldPoint() {} }, configurable: true });
  Object.assign(window, {
    run(seconds) { for (let i = 0; i < Math.ceil(seconds * 60); i++) { t += 1000 / 60; game.headlessStep(t, 1000 / 60); } },
    ok(value, what) { if (!value) throw new Error(what); },
    equal(got, want, what) { if (got !== want) throw new Error(`${what}: expected ${want}, got ${got}`); },
    near(got, want, what) { if (Math.abs(got - want) > 0.01) throw new Error(`${what}: expected ${want}, got ${got}`); },
    give(kinds) { Object.entries(kinds).forEach(([kind, n]) => p.pack.add(kind, n)); },
    recipe: (id) => RECIPES.find((r) => r.id === id),
    craft(id) { s.craft(recipe(id)); run(recipe(id).seconds + 0.1); },
    press(n, { craft = false } = {}) { s.craftOpen = craft; s.input.keyboard.emit('keydown', { code: `Digit${n}` }); },
    single: (n) => s.crags.filter((c) => !c.base && !s.crags.some((o) => o.base === c))[n], // crags of the ordinary height: the first is in the hills
    rival: (name) => s.tributes.find((o) => o.info.name === name),
    place(o, dx, dy) { o.body.reset(p.x + dx, p.y + dy); o.setPosition(p.x + dx, p.y + dy); },
    put(o, x, y) { o.body.reset(x, y); o.setPosition(x, y); },
    loneHider: () => s.tributes.find((o) => o.info.type === 'hider' && !o.pack && !s.isPartner(o, p) && !s.knows(o, 'climbing')),
    farTree: () => s.trees.find((o) => o.canopy && Math.hypot(o.x - CENTER, o.y - CENTER) > 800 && !s.doomedAt(o) && !s.inPond(o.x, o.y, 3)),
    // other Games: { seed, snapshot }
    begin(data) { s.scene.restart(data); run(0.1); window.p = s.player; window.keys = s.keys; },
    // straight on to the next morning, with nobody the worse for it
    dawn() { s.elapsed = CFG.DAY_SECONDS + 1; s.nextDay(); game.scene.stop('dayEnd'); s.over = false; run(0.05); },
    // the storm at its height from here on, with no lightning of its own
    stormy() { s.quiet = -1e6; s.elapsed = 70; s.forecast = { day: s.day, spells: ['storm', 'rain', 'wind'].map((kind) => ({ kind, from: 0, to: 1e4 })) }; s.strikeAt = Infinity; },
    // everyone else, and every animal, far from the player, with the bloodbath over
    // and a clear sky, with today's rare gift behind you
    away() { s.rareDay = s.day; s.forecast = { day: s.day, spells: [] }; s.elapsed = Math.max(s.elapsed, CFG.BLOODBATH_SECONDS); s.aliveTributes().forEach((o) => { if (o !== p) { o.body.reset(60, 60); Object.assign(o, { restUntil: Infinity, notice: {}, aggro: null, mode: 'wander', target: null, dest: null }); } }); s.aliveAnimals().forEach((a) => a.body.reset(CFG.WORLD - 60, 60)); p.body.reset(CENTER, CENTER + 480); p.setPosition(CENTER, CENTER + 480); },
  });
  (0, eval)(helpers);
  away();
  run(0.05);
  try { (0, eval)(`({ ${source} })`)[Object.keys((0, eval)(`({ ${source} })`))[0]](); return null; } catch (e) { return e.message; }
}

// Returns how many of the checks failed, after printing each result.
// `helpers` is more script for the checks to use.
export async function runChecks(checks, filter = '', helpers = '') { // a check whose name starts with 'lake: ' gets an arena with one
  const queue = Object.entries(checks).filter(([name]) => name.includes(filter)), total = queue.length;
  let failed = 0;
  const worker = async () => {
    while (queue.length) {
      const [name, check] = queue.shift();
      const { page, errors } = await openArena('crafting', { cast: 'roster', start: name.startsWith('lake: ') ? 'lake' : 'field' });
      const problem = await page.evaluate(runCheck, { source: check.toString(), helpers }) || errors[0];
      await page.close();
      console.log(`${problem ? 'FAIL' : 'ok  '}  ${name}${problem ? `\n        ${problem}` : ''}`);
      failed += problem ? 1 : 0;
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  console.log(`${total - failed} of ${total} passed`);
  return failed;
}
