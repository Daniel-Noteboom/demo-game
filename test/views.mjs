// Checks that 2D, 3D and full 3D are one game (docs/adr/0004-one-game-two-views.md): each view answers everything the rules ask of it,
// and with the same controls the same seed plays out the same in all, however it is drawn.
import { readdir, readFile } from 'node:fs/promises';
import { openArena, close } from './arena-page.mjs';

const SECONDS = 75, SEEDS = ['arena-1', 'views-2'];
let failed = 0;
const report = (name, problem) => { console.log(`${problem ? 'FAIL' : 'ok  '} ${name}${problem ? `: ${problem}` : ''}`); if (problem) failed += 1; };

// What the rules and the HUD call on the view.
const folder = new URL('../js/', import.meta.url), asked = new Set();
for (const file of await readdir(folder)) {
  if (/^(view|cameras3d|controls|stage3d|models|figures)/.test(file)) continue;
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
  // each camera sees a little more or less of the arena, and full 3D has controls of its own, so here all look and steer alike
  Object.assign(a.view, { aim: () => ({ x: p.x + Math.cos(t / 900) * 100, y: p.y + Math.sin(t / 900) * 100 }), shows: (o) => dist(o, p) < 260 });
  a.view.controls = new PointerControls(a, a.view);
  p.setRotation(Math.atan2(Math.sin(t / 900), Math.cos(t / 900)));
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

// Runs in the page: carries a spear in 3D, slashes, thrusts and guards with it, and says how far its point strays from straight ahead, in degrees.
function spearStrays() {
  const { game } = window, a = window.__arena, p = a.player, step = 1000 / 60, strays = {};
  let t = 1e6;
  game.loop.stop();
  const run = () => { t += step; p.hp = 100; game.headlessStep(t, step); };
  Object.assign(a, { frozen: false });
  a.view.aim = () => ({ x: p.x + 100, y: p.y });
  p.weapon = 'spear';
  for (const act of ['carry', 'slash', 'thrust', 'guard']) {
    a.keys.X.isDown = act === 'thrust' || act === 'guard';
    for (let i = 0; i < 90; i++) run();
    if (act === 'slash' || act === 'thrust') a.startSwing(p);
    if (act !== 'carry' && !(act === 'guard' ? p.guarding : p.windupUntil)) return { [act]: 'never happened' };
    strays[act] = 0;
    for (let i = 0; i < 45; i++) {
      run();
      const { held, root } = a.view.figureOf(p);
      root.updateWorldMatrix(true, true);
      const { x, z } = new THREE.Vector3(0, 0, 1).transformDirection(held.matrixWorld);
      strays[act] = Math.max(strays[act], Math.round(Phaser.Math.RadToDeg(Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(z, x) - p.rotation)))));
    }
  }
  return strays;
}

// Runs in the page: in full 3D, walks each way from where the camera looks, then strikes while walking. Says how far, in degrees, your path and
// the way you face stray from the way you press, and how far the blow strays from where the camera aims as it lands.
function facesTheWayYouGo() {
  const { game } = window, a = window.__arena, p = a.player, step = 1000 / 60, { lens } = a.view;
  let t = 1e6;
  game.loop.stop();
  a.isUnseen = () => true; // or your aim would settle on them
  const run = (n) => { for (let i = 0; i < n; i++) { t += step; p.hp = 100; game.headlessStep(t, step); } };
  const off = (angle, from) => Math.round(Phaser.Math.RadToDeg(Math.abs(Phaser.Math.Angle.Wrap(angle - from))));
  return [0, 2, -1.5].flatMap((yaw) => [['W', 0], ['D', Math.PI / 2], ['S', Math.PI], ['A', -Math.PI / 2]].map(([key, way]) => {
    p.body.reset(CENTER, CENTER + 260);
    lens.yaw = yaw;
    a.keys[key].isDown = true;
    run(40);
    const { x, y } = p.effort, path = off(Math.atan2(y, x), yaw + way), face = off(p.rotation, yaw + way);
    let blow = 'never landed';
    a.view.swung = (who) => { const aim = lens.aim(); if (who === p) blow = off(p.rotation, Phaser.Math.Angle.Between(p.x, p.y, aim.x, aim.y)); };
    a.startSwing(p);
    run(30);
    delete a.view.swung;
    a.keys[key].isDown = false;
    return { key, path, face, blow };
  }));
}

// Runs in the page: the countdown, with everyone on their plates. Which words run into each other?
function wordsCollide() {
  const { game } = window, a = window.__arena, hud = game.scene.getScene('hud');
  let t = 1e6;
  game.loop.stop();
  Object.assign(a, { frozen: true, centerText: '4', centerSub: 'One line\nand another\nand another\nand one more' });
  for (let i = 0; i < 60; i++) { t += 1000 / 60; game.headlessStep(t, 1000 / 60); }
  hud.center.setScale(1); // past its bounce
  const names = [...a.view.drawings.people.values()].map(({ label }) => label).filter((label) => label && label.visible && label.alpha > 0.1);
  const words = [...(a.view instanceof View3D && a.view.lens.crowds ? names : []), hud.center, hud.centerSub], clear = (o) => { const b = o.getBounds(); return b.setTo(b.x, b.y + b.height * 0.15, b.width, b.height * 0.7); }; // letters don't fill their box
  return words.flatMap((one, i) => words.slice(i + 1).filter((other) => Phaser.Geom.Rectangle.Overlaps(clear(one), clear(other))).map((other) => `${one.text.split('\n')[0]} and ${other.text.split('\n')[0]}`));
}

await Promise.all(SEEDS.map(async (seed) => {
  const [flat, ...deep] = await Promise.all(['2d', '3d', 'full'].map(async (view) => {
    const { page, errors } = await openArena(seed, { view }), result = await page.evaluate(play, { seed, seconds: SECONDS });
    const missing = await page.evaluate((names) => names.filter((name) => !(name in window.__arena.view)), [...asked]);
    await page.close();
    if (seed === SEEDS[0]) report(`${view} answers all ${asked.size} things the game asks of a view`, missing.length && `no ${missing.join(', ')}`);
    report(`${seed} in ${view} plays without errors`, errors[0] || (result.is3D !== (view !== '2d') && 'the wrong view was drawn'));
    return result;
  }));
  deep.forEach(({ story }, i) => {
    const parted = flat.story.findIndex((line, n) => line !== story[n]);
    report(`${seed} plays out the same in 2D and ${['3D', 'full 3D'][i]}`, (parted >= 0 || flat.story.length !== story.length) && `they part ways by second ${parted * 5}`);
  });
}));
{
  const { page, errors } = await openArena('arena-1', { view: '3d' }), closing = await page.evaluate(shadersWhileClosing);
  await page.close();
  closing.forEach(({ kind, built, stage }) => report(`${kind} closes in without building shaders as it goes`, errors[0] || (stage !== 'sweeping' && `the zone was ${stage}`) || (built && `${built} in 20 frames`)));
}
{
  const { page, errors } = await openArena('arena-1', { view: '3d' }), strays = await page.evaluate(spearStrays);
  await page.close();
  report('a spear points ahead, not sideways, in 3D', errors[0] || (!Object.values(strays).every((by) => by <= 30) && JSON.stringify(strays)));
}
{
  const { page, errors } = await openArena('arena-1', { view: 'full' }), walks = await page.evaluate(facesTheWayYouGo);
  await page.close();
  const astray = walks.filter(({ path, face, blow }) => !(path <= 5 && face <= 5 && blow <= 5));
  report('in full 3D you face the way you walk, and strike where the camera aims', errors[0] || (astray.length && JSON.stringify(astray)));
}
for (const view of ['2d', 'full']) {
  const { page, errors } = await openArena('arena-1', { view }), collisions = await page.evaluate(wordsCollide);
  await page.close();
  report(`no words overlap in the countdown in ${view}`, errors[0] || collisions.join(', '));
}
await close();
process.exitCode = failed ? 1 : 0;
