// Checks that 2D and 3D are one game (docs/adr/0004-one-game-two-views.md): each view answers everything the rules ask of it,
// and the same seed plays out the same in both, however it is drawn.
import { readdir, readFile } from 'node:fs/promises';
import { openArena, close } from './arena-page.mjs';

const SECONDS = 75, SEEDS = ['arena-1', 'views-2'];
let failed = 0;
const report = (name, problem) => { console.log(`${problem ? 'FAIL' : 'ok  '} ${name}${problem ? `: ${problem}` : ''}`); if (problem) failed += 1; };

// What the rules and the HUD call on the view.
const folder = new URL('../js/', import.meta.url), asked = new Set();
for (const file of await readdir(folder)) {
  if (/^(view|stage3d|models|figures)/.test(file)) continue;
  for (const [, name] of (await readFile(new URL(file, folder), 'utf8')).matchAll(/\bview\.(\w+)/g)) asked.add(name);
}

// Runs in the page: plays a fresh arena on a clock of its own, with a restless player, and says how everything stands every few seconds.
function play({ seed, seconds }) {
  const { game } = window, step = 1000 / 60, story = [];
  let t = 1e6;
  game.loop.stop();
  const run = () => { t += step; game.headlessStep(t, step); };
  window.__arena.scene.start('game', { seed });
  run(); run();
  const a = window.__arena, p = a.player;
  // the two cameras see a little more or less of the arena, so here both look alike
  Object.assign(a.view, { aim: () => ({ x: p.x + Math.cos(t / 900) * 100, y: p.y + Math.sin(t / 900) * 100 }), shows: (o) => dist(o, p) < 260 });
  p.setRotation(a.aimAngle(p));
  for (let i = 0; i < seconds * 60 && !a.over; i++) {
    const turn = Math.floor(i / 110) % 4;
    ['W', 'D', 'S', 'A'].forEach((key, n) => { a.keys[key].isDown = turn === n; });
    a.keys.E.isDown = i % 240 < 90;
    a.keys.X.isDown = i % 400 > 330;
    if (i % 70 === 0 && !a.frozen) a.startSwing(p);
    if (i === 1500) { a.placeShelter(p.x + 60, p.y); a.lightFire({ x: p.x - 60, y: p.y }); }
    if (i === 2400) a.elapsed = CFG.DAY_SECONDS * 0.8; // on to dusk
    run();
    if (i % 300 === 0) story.push(JSON.stringify([i, a.fallen.map((f) => f.info.name), a.tributes.map((o) => [o.x, o.y, o.rotation, o.hp, o.stamina, o.weapon, o.mode]), a.aliveAnimals().map((o) => [o.x, o.y])]));
  }
  return { story, is3D: a.view instanceof View3D };
}

// Runs in the page: draws a zone closing around the player in 3D, and counts the shaders built for it once the first frames are done.
// Building them is slow, and doing it every frame can crash the browser's graphics.
function shadersWhileClosing() {
  const { game } = window, a = window.__arena, { stage, focus } = a.view, gl = stage.renderer.getContext(), link = gl.linkProgram.bind(gl), step = 1000 / 60;
  let t = 1e6, built = 0;
  gl.linkProgram = (program) => { built += 1; link(program); };
  game.loop.stop();
  const frames = (n) => { for (let i = 0; i < n; i++) { t += step; a.player.hp = 100; game.headlessStep(t, step); stage.renderer.render(stage.scene, stage.camera); } };
  return ['fire', 'poison'].map((kind) => {
    const zone = a.zones.find((z) => z.kind === kind), angle = zone.wedge * WEDGE_ANGLE, r = (zone.inner + zone.rim) / 2;
    zone.at = a.clock() - CFG.CLOSE_SWEEP / 2; // half way across
    a.player.body.reset(CENTER + Math.cos(angle) * r, CENTER + Math.sin(angle) * r);
    focus.set(a.player.x / UNIT, focus.y, a.player.y / UNIT);
    frames(5);
    built = 0;
    frames(20);
    return { kind, built, stage: zone.stage };
  });
}

await Promise.all(SEEDS.map(async (seed) => {
  const [flat, deep] = await Promise.all(['2d', '3d'].map(async (view) => {
    const { page, errors } = await openArena(seed, { view }), result = await page.evaluate(play, { seed, seconds: SECONDS });
    const missing = await page.evaluate((names) => names.filter((name) => !(name in window.__arena.view)), [...asked]);
    await page.close();
    if (seed === SEEDS[0]) report(`${view} answers all ${asked.size} things the game asks of a view`, missing.length && `no ${missing.join(', ')}`);
    report(`${seed} in ${view} plays without errors`, errors[0] || (result.is3D !== (view === '3d') && 'the wrong view was drawn'));
    return result;
  }));
  const parted = flat.story.findIndex((line, i) => line !== deep.story[i]);
  report(`${seed} plays out the same in 2D and 3D`, (parted >= 0 || flat.story.length !== deep.story.length) && `they part ways by second ${parted * 5}`);
}));
{
  const { page, errors } = await openArena('arena-1', { view: '3d' }), closing = await page.evaluate(shadersWhileClosing);
  await page.close();
  closing.forEach(({ kind, built, stage }) => report(`${kind} closes in without building shaders as it goes`, errors[0] || (stage !== 'sweeping' && `the zone was ${stage}`) || (built && `${built} in 20 frames`)));
}
await close();
process.exitCode = failed ? 1 : 0;
