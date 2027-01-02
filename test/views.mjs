// Checks that 2D, 3D and full 3D are one game (docs/adr/0004-one-game-two-views.md): each view answers everything the rules ask of it,
// and with the same controls the same seed plays out the same in all, however it is drawn, in every style of js/styles3d.js.
import { readdir, readFile } from 'node:fs/promises';
import { openArena, close } from './arena-page.mjs';

const SECONDS = 75, SEEDS = ['arena-1', 'views-2', 'views-3~clock'], STARTS = { 'views-2': 'lake' };
let failed = 0;
const report = (name, problem) => { console.log(`${problem ? 'FAIL' : 'ok  '} ${name}${problem ? `: ${problem}` : ''}`); if (problem) failed += 1; };

// What the rules and the HUD call on the view.
const folder = new URL('../js/', import.meta.url), asked = new Set();
for (const file of await readdir(folder)) {
  if (/^(view|cameras3d|mouselook|lockon|controls|stage3d|styles3d|finish3d|models|plants3d|people3d|figures)/.test(file)) continue;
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
  const frames = (n) => { for (let i = 0; i < n; i++) { t += step; a.player.hp = 100; game.headlessStep(t, step); stage.draw(); } };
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

// Runs in the page: goes through the styles in one visit, back to the first, and says how bright the picture is on average in each, from 0 to 255,
// in the dark and in thick mist.
async function brightness() {
  const { game } = window, step = 1000 / 60, small = Object.assign(document.createElement('canvas'), { width: 48, height: 30 }), ctx = small.getContext('2d', { willReadFrequently: true });
  let t = 1e6;
  game.loop.stop();
  const results = [];
  for (const look of [...Object.keys(STYLES), Object.keys(STYLES)[0]]) {
    const last = window.__arena.view;
    params.set('look', look);
    window.__arena.scene.start('game', { seed: 'arena-1' });
    for (let i = 0; i < 3 || window.__arena.view === last; i++) { t += step; game.headlessStep(t, step); await new Promise((r) => { setTimeout(r); }); } // a style may have to load first
    const { stage } = window.__arena.view, { uniforms } = stage, [dark, mist] = ['dark', 'mist'].map((what) => {
      Object.assign(uniforms.dark, { value: 0 }); Object.assign(uniforms.mist, { value: 0 });
      uniforms[what].value = what === 'dark' ? 0.93 : 1;
      stage.setLamps([], stage.camera.position);
      stage.draw();
      ctx.drawImage(stage.canvas, 0, 0, 48, 30);
      const { data } = ctx.getImageData(0, 0, 48, 30);
      return data.reduce((sum, v, i) => sum + (i % 4 < 3 ? v : 0), 0) / (48 * 30 * 3);
    });
    results.push({ look, dark, mist, drawn: stage.style.label });
  }
  return results;
}

// Runs in the page: closes every zone part way, and says where its soft-edged picture misleads: bare ground that hurts, or stained ground far from any that does.
function edgesMislead() {
  const a = window.__arena, wrong = [];
  a.zones.forEach((zone) => {
    zone.at = a.clock() - CFG.CLOSE_SWEEP * (zone.outer ? 2 : 0.4);
    zone.stage = zone.outer ? 'closed' : 'sweeping';
  });
  const pictures = a.zones.map((zone) => { const picture = new HazardPicture(a, zone); picture.update(); return picture; }), step = 13;
  const taken = (x, y) => !!a.takenAt({ x, y }), around = Array.from({ length: 8 }, (_, i) => [Math.cos((i * Math.PI) / 4) * 75, Math.sin((i * Math.PI) / 4) * 75]);
  for (let x = 0; x < CFG.WORLD; x += step) {
    for (let y = 0; y < CFG.WORLD; y += step) {
      const cover = Math.max(...pictures.map((picture) => picture.coverAt({ x, y })));
      if (taken(x, y) ? cover < 0.1 : cover > 0 && !around.some(([dx, dy]) => taken(x + dx, y + dy))) wrong.push([x, y, cover]);
    }
  }
  return wrong;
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

// Runs in the page: a rival goes through each weapon's quick blow, thrust and heavy move at you in 3D. Says which don't arrive as they land or
// jump from one place to another, and which don't move you.
function blowsAstray() {
  const { game } = window, a = window.__arena, p = a.player, step = 1000 / 60, wrong = [];
  let t = 1e6, landed = false;
  game.loop.stop();
  Object.assign(a, { frozen: false, elapsed: CFG.BLOODBATH_SECONDS, updateAI: (o) => o.setVelocity(0, 0) });
  const rival = a.tributes.find((o) => o !== p), swung = a.view.swung.bind(a.view), figure = a.view.figureOf(rival), tip = new THREE.Vector3();
  a.view.swung = (who, w) => { swung(who, w); if (who === rival) landed = true; };
  a.aliveTributes().forEach((o) => { if (o !== p && o !== rival) o.body.reset(60, 60); });
  a.aliveAnimals().forEach((o) => o.body.reset(60, 60));
  // where the end of the weapon is, from their feet, a frame later
  const run = () => {
    t += step; p.hp = rival.hp = 100;
    game.headlessStep(t, step);
    const { held, arms, root } = figure;
    root.updateWorldMatrix(true, true);
    if (held) held.geometry.computeBoundingBox();
    return tip.set(0, 0, held ? held.geometry.boundingBox.max.z : 0).applyMatrix4((held || arms[0].grip).matrixWorld).clone().sub(root.position);
  };
  for (const weapon of [null, 'knife', 'axe', 'spear']) for (const act of ['quick', 'thrust', 'move']) {
    if (weapon === 'spear' && act === 'move') continue; // it leaves their hand
    const place = () => { p.body.reset(CENTER, CENTER + 260); rival.body.reset(CENTER + (weapon ? 46 : 36), CENTER + 260); rival.setRotation(Math.PI); };
    Object.assign(rival, { weapon, lastAttack: -Infinity, wounds: a.freshWounds() });
    let was, farthest = 0, bent = 0;
    for (let i = 0; i < 40; i++) { place(); was = run(); }
    a.windUp(rival, act === 'quick' ? null : a.stats(rival)[act]);
    for (let i = 0; i < 110; i++) {
      if (rival.windupUntil) place();
      if (rival.windupUntil && a.time.now >= rival.windupUntil) a.landBlow(rival);
      const at = run();
      farthest = Math.max(farthest, at.distanceTo(was));
      bent = Math.max(bent, Math.abs(a.view.figureOf(p).knock.ahead));
      was = at;
      if (landed && (at.x > -0.4 || Math.abs(Math.atan2(at.z, -at.x)) > 0.5)) wrong.push(`${weapon} ${act} landed with its end at ${at.x.toFixed(2)}, ${at.z.toFixed(2)}`);
      landed = false;
    }
    if (farthest > 0.75) wrong.push(`${weapon} ${act} jumps ${farthest.toFixed(2)} in a frame`);
    if (bent < 0.1) wrong.push(`${weapon} ${act} doesn't move you`);
  }
  return wrong;
}

// Runs in the page: in full 3D, walks each way from where the camera looks, then strikes while walking. Says how far, in degrees, your path and
// the way you face stray from the way you press, and how far the blow strays from where the camera aims as it lands.
function facesTheWayYouGo() {
  const { game } = window, a = window.__arena, p = a.player, step = 1000 / 60, { lens } = a.view;
  let t = 1e6;
  game.loop.stop();
  a.isUnseen = () => true; // or your aim would settle on them
  const run = (n) => { for (let i = 0; i < n; i++) { t += step; p.hp = 100; lens.mouse.movedAt = a.time.now; game.headlessStep(t, step); } }; // a busy mouse, so the camera stays put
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

// Runs in the page: in full 3D, someone comes at you from behind. Says what went wrong when you turn on them with Tab, and with S.
function turnsOnChasers() {
  const { game } = window, a = window.__arena, p = a.player, step = 1000 / 60, { lens } = a.view, wrong = [];
  let t = 1e6, blow = null;
  game.loop.stop();
  a.forecast = { day: a.day, spells: [] };
  a.elapsed = CFG.BLOODBATH_SECONDS;
  const foe = a.tributes.find((o) => o !== p && !a.isAlly(o)), other = a.tributes.find((o) => o !== p && o !== foe && !a.isAlly(o));
  const attackers = [foe];
  a.attackers = () => attackers;
  a.updateAI = (o) => o.setVelocity(0, 0);
  a.aliveTributes().forEach((o) => { if (o !== p) o.body.reset(60, 60); });
  a.aliveAnimals().forEach((o) => o.body.reset(60, 60));
  const run = (n) => { for (let i = 0; i < n; i++) { t += step; p.hp = foe.hp = 100; lens.mouse.movedAt = a.time.now; game.headlessStep(t, step); } };
  const off = (angle, o) => Math.abs(Phaser.Math.Angle.Wrap(angle - Phaser.Math.Angle.Between(p.x, p.y, o.x, o.y)));
  const tab = () => { lens.lock.key.emit('down'); }, check = (ok, what) => { if (!ok) wrong.push(what); };
  const start = (dx = -60) => { lens.lock.hold(null); p.body.reset(CENTER, CENTER + 260); foe.body.reset(p.x + dx, p.y); p.setRotation(0); lens.yaw = 0; p.lastAttack = -Infinity; p.windupUntil = 0; run(1); };
  a.view.swung = (who) => { if (who === p) blow = off(p.rotation, foe); };

  start(); tab(); run(30);
  check(lens.lock.foe === foe && off(p.rotation, foe) < 0.1 && off(lens.yaw, foe) < 0.6, 'Tab does not turn you to them');
  a.keys.D.isDown = true; run(40); a.keys.D.isDown = false;
  check(off(p.rotation, foe) < 0.15, 'you do not keep facing them as you circle');
  a.startSwing(p); run(30);
  check(blow !== null && blow < 0.15, 'a blow goes past them');
  lens.lock.tug(0.1); check(lens.lock.foe, 'a nudge of the mouse lets go');
  lens.lock.tug(0.4); check(!lens.lock.foe, 'a flick of the mouse does not let go');
  start(); tab(); tab(); check(!lens.lock.foe, 'Tab again does not let go');
  start(); tab(); foe.body.reset(p.x - 400, p.y); run(2); check(!lens.lock.foe, 'it holds on to someone far away');
  const hint = () => { a.sensedAt.clear(); a.listenAt = Infinity; return (known) => { if (known) a.sense(foe); run(1); return a.hintText.startsWith('Tab'); }; };
  start(-90); check(!hint()(false), 'the hint gives away someone you have not noticed'); check(hint()(true), 'no hint that Tab turns you to a chaser');
  tab(); run(30); check(!hint()(true), 'the hint stays once you have turned'); start(90); check(!hint()(true), 'it says so of someone in front of you');
  start(); a.isUnseen = () => true; tab(); check(!lens.lock.foe, 'it finds someone hidden'); delete a.isUnseen;
  start(); attackers.length = 0; tab(); check(!lens.lock.foe, 'it finds someone behind you who is not after you');
  start(150); run(20); tab(); check(lens.lock.foe === foe, 'it does not find someone in front of you who is not after you');
  // Locked on, you run any way you like and still face them, slower sideways and slowest backwards.
  const runs = (key) => {
    start(150); run(20); tab(); Object.assign(p, { stamina: 100, winded: false }); a.keys[key].isDown = a.keys.SPACE.isDown = true; run(50);
    const found = { off: off(p.rotation, foe), pace: p.body.velocity.length() / a.runSpeed(p), running: p.running, hint: a.hintText };
    a.keys[key].isDown = a.keys.SPACE.isDown = false; run(20); return found;
  };
  ['A', 'D', 'S'].forEach((key) => { const { off, pace, running } = runs(key), wanted = key === 'S' ? CFG.BACKWARD_PACE : CFG.SIDEWAYS_PACE; check(running && off < 0.3 && Math.abs(pace - wanted) < 0.06, `locked on, running with ${key}: ${off.toFixed(2)} off them at ${pace.toFixed(2)} of full speed`); });
  check(runs('S').hint.startsWith('Tab  Let go'), 'backing off at a run, nothing says how to run faster');
  lens.lock.hold(null); attackers.push(foe);

  const withS = () => { blow = null; a.keys.S.isDown = true; run(15); a.startSwing(p); run(20); a.keys.S.isDown = false; };
  start(-90); withS(); check(blow !== null && blow < 0.15, 'turned back with S, you strike away from them');
  start(-90); other.body.reset(p.x + 60, p.y + 20); run(1); withS(); check(blow > 2, 'backing off, you no longer strike whoever is in front of the camera');
  return wrong;
}

// Runs in the page: in full 3D, walks each way for two seconds without touching the mouse, and says how far the camera swung round, in degrees.
function trails() {
  const { game } = window, a = window.__arena, p = a.player, step = 1000 / 60, { lens } = a.view;
  let t = 1e6;
  game.loop.stop();
  return Object.fromEntries(['W', 'D', 'S', 'A'].map((key) => {
    p.body.reset(CENTER, CENTER + 260);
    Object.assign(lens, { yaw: 1 });
    lens.mouse.movedAt = a.time.now;
    a.keys[key].isDown = true;
    for (let i = 0; i < 120; i++) { t += step; p.hp = 100; game.headlessStep(t, step); }
    a.keys[key].isDown = false;
    return [key, Math.round(Phaser.Math.RadToDeg(Phaser.Math.Angle.Wrap(lens.yaw - 1)))];
  }));
}

// Runs in the page: in full 3D, sweeps the mouse up and down, alone, with Y held, after that and through binoculars. Says how far, in degrees,
// the camera tilts between the two, and how far from where it was it ends up.
function nods() {
  const { game } = window, a = window.__arena, { lens } = a.view, look = new THREE.Vector3(), step = 1000 / 60;
  let t = 1e6;
  game.loop.stop();
  a.canGlass = () => true;
  const tilt = () => { a.view.stage.camera.getWorldDirection(look); return Phaser.Math.RadToDeg(Math.asin(look.y)); };
  const sweep = (down) => { for (let i = 0; i < 40; i++) { t += step; a.player.hp = 100; lens.nod.by(down); game.headlessStep(t, step); } return tilt(); };
  const range = () => Math.round(sweep(-0.1) - sweep(0.1)), settle = () => sweep(0), alone = range(), before = settle();
  const freely = (on) => { on(true); const far = range(); on(false); return far; };
  const held = freely((on) => { lens.nod.key.isDown = on; }), strayed = Math.round(Math.abs(settle() - before)), glasses = freely((on) => { a.player.glassing = on; });
  return { alone, held, strayed, glasses };
}

// In full 3D, played for real: does the mouse still turn the camera after everything that lets go of it?
async function mouseStopsAfter(page) {
  const stops = [], ready = () => page.waitForFunction(() => { const a = window.__arena; return a.scene.isActive() && !a.over && document.pointerLockElement; }, null, { timeout: 8000 });
  const tries = async (after, between) => {
    try {
      await between();
      await ready();
      const yaw = () => page.evaluate(() => window.__arena.view.lens.yaw), before = await yaw();
      await page.mouse.move(300, 300); await page.mouse.move(420, 300, { steps: 4 });
      await page.waitForTimeout(100);
      if (await yaw() === before) stops.push(after);
    } catch (e) { stops.push(`${after} (${e.message.split('\n')[0]})`); }
  };
  const nightfall = () => page.evaluate(() => { const a = window.__arena; Object.assign(a.player, { hp: 100, hunger: 100, thirst: 100 }); a.endDay('nightfall'); });
  const asleep = () => page.waitForFunction(() => window.game.scene.isActive('dayEnd')), go = (what) => page.evaluate((name) => { window.game.scene.stop('dayEnd'); window.__arena[name](); }, what);
  await tries('the start', async () => {});
  await tries('a pause', async () => {
    await page.keyboard.press('p');
    await page.waitForFunction(() => window.game.scene.isActive('pause'));
    await page.evaluate(() => window.game.scene.getScene('pause').resumeGame());
  });
  await tries('a night asleep', async () => { await nightfall(); await asleep(); await go('nextDay'); });
  await tries('choosing to stay awake', async () => { await nightfall(); await asleep(); await go('stayAwake'); });
  await tries('a night awake', () => page.evaluate(() => window.__arena.dawn()));
  return stops;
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

// Runs in the page: nightfall with someone fallen, then a night awake. Says what is wrong with the fallen, and with the arena once play goes on.
function theFallen({ view, look }) {
  const { game } = window, a = window.__arena, hud = game.scene.getScene('hud'), step = 1000 / 60, wrong = [], check = (ok, what) => { if (!ok) wrong.push(what); };
  let t = 1e6;
  game.loop.stop();
  const since = Date.now() - t;
  Date.now = () => since + t; // tweens go by it
  const run = (seconds) => { for (let i = 0; i < seconds * 60; i++) { t += step; game.headlessStep(t, step); } };
  const up = () => (view === 'full' ? a.view.stage.camera.getWorldDirection(new THREE.Vector3()).y : 0), hidden = () => hud.children.list.filter((o) => o.cameraFilter).length;
  Object.assign(a, { frozen: false, trySleep() {}, sleepTrouble: () => null });
  a.fallen.push({ info: AI_ROSTER[0], cause: 'killed', day: a.day, time: 1 });
  run(0.2);
  a.endDay('nightfall'); run(6);
  const end = game.scene.getScene('dayEnd'), pictures = end.children.list.filter((o) => o.type === 'Image').map((o) => o.texture.key);
  check(pictures.some((key) => (view === '2d' ? key === `${AI_ROSTER[0].key}_portrait` : key.toLowerCase().startsWith(`portrait-${look}-`))), `faces from another view: ${pictures}`);
  check(hidden() > 10 && !hud.mist.cameraFilter, 'the HUD is still in the picture, or the mist is not');
  if (view === 'full') check(up() > 0.3, 'the camera does not turn to the sky');
  const words = end.children.list.find((o) => o.text === 'Stay awake'), zone = end.children.list.find((o) => o.type === 'Zone' && Math.abs(o.x + o.width / 2 - words.x - words.width / 2) < 2);
  zone.emit('pointerdown'); run(0.5);
  check(!game.scene.isActive('dayEnd') && game.scene.isActive('game') && !a.over, 'play does not go on');
  check(!hidden(), 'the HUD stays away');
  check(up() < 0.1, 'the camera stays turned to the sky');
  return wrong;
}

// Runs in the page: wins, goes to the interview and answers everything, or leaves half way, then starts over. Says what is wrong with it.
async function theInterview({ view, leaves }) {
  const { game } = window, a = window.__arena, step = 1000 / 30, wrong = [], check = (ok, what) => { if (!ok) wrong.push(what); };
  let t = 1e6;
  game.loop.stop();
  const since = Date.now() - t;
  Date.now = () => since + t; // tweens go by it
  // what is said waits for its recording, so the page gets a moment in between
  let how = 'step'; // drawn, while pictures are kept
  const run = async (seconds, until = () => false) => { for (let i = 0; i < seconds * 30 && !until(); i++) { t += step; game[how](t, step); await new Promise((r) => { setTimeout(r); }); } return until(); };
  Object.assign(a, { frozen: false });
  a.keepStill('gong', 0); await run(0.2);
  const [partner, foe] = [a.partner, a.tributes.find((o) => o !== a.player && o !== a.partner)];
  if (partner) a.kill(partner, `killed by ${foe.info.name}`, foe, true);
  a.kill(foe, 'killed by you', a.player); await run(0.5);
  a.aliveTributes().forEach((o) => { if (o !== a.player) a.kill(o, 'starved', null, true); });
  await run(1);
  const { stills } = a.story;
  how = 'headlessStep'; await run(3);
  check(['gong', 'kill', 'end'].every((kind) => stills[kind] && stills[kind].picture.startsWith('data:image/jpeg') && stills[kind].picture.length > 3000), `pictures kept: ${Object.keys(stills)}`);
  const end = game.scene.getScene('dayEnd'), words = end.children.list.find((o) => o.text === 'The interview');
  end.children.list.find((o) => o.type === 'Zone' && Phaser.Geom.Rectangle.Overlaps(o.getBounds(), words.getBounds())).emit('pointerdown');
  const show = game.scene.getScene('interview');
  await run(2, () => show.studio);
  if (show.studio.stage.draw) { const { stage } = show.studio, draw = stage.draw.bind(stage); let n = 0; stage.draw = (...how) => { n += 1; if (n % 40 === 1) draw(...how); }; } // slow without a graphics card
  check((show.studio instanceof Studio3D) === (view !== '2d'), 'the studio is from another view');
  for (let i = 0; i < 20 && !show.done; i++) {
    await run(40, () => { show.press(); return show.options || show.done; });
    if (leaves && i === 2) { show.showCard(); break; }
    if (show.options) show.options.pick(i % 3);
  }
  const { said, topics } = show.interview;
  check(show.done, 'it does not end'); check(leaves || said.length === topics.length, `${said.length} of ${topics.length} questions were asked`);
  await run(3);
  const title = leaves ? 'The Victor of District Nine' : ENDINGS[show.interview.ending].label;
  check(show.children.list.some((o) => o.text === title), 'the last card is missing'); check(show.children.list.filter((o) => o.type === 'Image' && o.texture.key.startsWith('still-')).length === 3, 'or its pictures');
  show.children.list.find((o) => o.type === 'Container' && o.list.some((part) => part.text === 'New Games')).emit('pointerdown');
  await run(1);
  check(game.scene.isActive('training') && !game.scene.isActive('interview'), 'the next Games do not begin');
  game.scene.getScene('training').scene.start('game', { seed: 'after' }); await run(1);
  check(game.scene.isActive('game') && !a.over, 'nor does the arena');
  return wrong;
}

// Runs in the page: on to day 3 of Games with a plot, when it is at its height, and a while into the day, some of it drawn.
function atItsHeight({ seed }) {
  const { game } = window, step = 1000 / 60; let t = 1e6;
  game.loop.stop();
  window.__arena.scene.start('game', { seed });
  const run = (seconds, how = 'headlessStep') => { for (let i = 0; i < seconds * 60; i++) { t += step; game[how](t, step); } };
  run(0.1);
  const a = window.__arena, p = a.player;
  Object.assign(a.view, { aim: () => ({ x: p.x, y: p.y + 100 }), shows: (o) => dist(o, p) < 260 });
  a.view.controls = new PointerControls(a, a.view);
  p.hp = 1e6;
  while (a.day < 3) { a.elapsed = CFG.DAY_SECONDS * 0.9; run(0.2, 'step'); a.elapsed = CFG.DAY_SECONDS + 1; a.nextDay(); game.scene.stop('dayEnd'); a.over = false; run(0.1); }
  if (a.hasStorm()) a.view.lightningStruck({ x: p.x + 60, y: p.y });
  run(0.5, 'step');
  run(12);
  return JSON.stringify([...a.aliveTributes(), ...a.aliveAnimals()].map((o) => [Math.round(o.x), Math.round(o.y), Math.round(o.hp)]));
}

const told = {}; // how each seed went in 2D
await Promise.all(SEEDS.map(async (seed) => {
  const [flat, ...deep] = await Promise.all(['2d', '3d', 'full'].map(async (view) => {
    const { page, errors } = await openArena(seed, { view, start: STARTS[seed] }), result = await page.evaluate(play, { seed, seconds: SECONDS });
    const missing = await page.evaluate((names) => names.filter((name) => !(name in window.__arena.view)), [...asked]);
    await page.close();
    if (seed === SEEDS[0]) report(`${view} answers all ${asked.size} things the game asks of a view`, missing.length && `no ${missing.join(', ')}`);
    report(`${seed} in ${view} plays without errors`, errors[0] || (result.is3D !== (view !== '2d') && 'the wrong view was drawn'));
    return result;
  }));
  told[seed] = flat.story;
  deep.forEach(({ story }, i) => {
    const parted = flat.story.findIndex((line, n) => line !== story[n]);
    report(`${seed} plays out the same in 2D and ${['3D', 'full 3D'][i]}`, (parted >= 0 || flat.story.length !== story.length) && `they part ways by second ${parted * 5}`);
  });
}));
await Promise.all(['3d', 'full'].map(async (view) => {
  const look = 'classic';
  const { page, errors } = await openArena(SEEDS[0], { view, look }), { story, is3D } = await page.evaluate(play, { seed: SEEDS[0], seconds: SECONDS }), parted = told[SEEDS[0]].findIndex((line, n) => line !== story[n]);
  await page.close();
  report(`${SEEDS[0]} plays out the same in ${look} ${view}`, errors[0] || (!is3D && 'the wrong view was drawn') || (parted >= 0 && `they part ways by second ${parted * 5}`));
}));
{
  const { page, errors } = await openArena('arena-1', { view: 'full' }), [classic, ...others] = await page.evaluate(brightness);
  await page.close();
  others.forEach(({ look, dark, mist, drawn }) => report(`the dark and the mist hide as much in ${look} as in classic`, errors[0] || (drawn.toLowerCase() !== look && `${drawn} was drawn`)
    || ((Math.abs(dark - classic.dark) > 3 || Math.abs(mist - classic.mist) > 12) && JSON.stringify({ classic, dark, mist }))));
}
{
  const { page, errors } = await openArena('arena-1'), wrong = await page.evaluate(edgesMislead);
  await page.close();
  report('what takes the ground shows wherever it has, and nowhere far from it', errors[0] || (wrong.length && `${wrong.length} spots, such as ${wrong[0]}`));
}
for (const look of ['classic', 'smooth']) {
  const { page, errors } = await openArena('arena-1', { view: '3d', look });
  await page.setViewportSize({ width: 480, height: 300 }); // drawing is slow without a graphics card
  const closing = await page.evaluate(shadersWhileClosing);
  await page.close();
  closing.forEach(({ kind, built, stage }) => report(`in ${look}, ${kind} closes in without building shaders as it goes`, errors[0] || (stage !== 'sweeping' && `the zone was ${stage}`) || (built && `${built} in 20 frames`)));
}
{
  const { page, errors } = await openArena('arena-1', { view: '3d' }), strays = await page.evaluate(spearStrays);
  await page.close();
  report('a spear stabs straight ahead in 3D, without turning sideways or shaking', errors[0] || (!(strays.carry <= 3 && strays.slash <= 3 && strays.thrust <= 20 && strays.guard <= 20) && JSON.stringify(strays)));
}
{
  const { page, errors } = await openArena('arena-1', { view: '3d' }), wrong = await page.evaluate(blowsAstray);
  await page.close();
  report('in 3D every weapon arrives as its blow lands, without a jump, and moves whoever it hits', errors[0] || wrong.join(', '));
}
for (const plot of ['flood', 'storm', 'drought', 'snow']) {
  const [flat, ...deep] = await Promise.all(['2d', '3d', 'full'].map(async (view) => {
    const { page, errors } = await openArena('plots', { view }), end = await page.evaluate(atItsHeight, { seed: `views-1~${plot}` });
    await page.close();
    return { end, error: errors[0] };
  }));
  report(`Games with the plot '${plot}' are drawn in every view, and play out the same in all`, flat.error || deep.map(({ error }) => error).find(Boolean) || (deep.some(({ end }) => end !== flat.end) && 'they part ways'));
}
{
  const { page, errors } = await openArena('arena-1', { view: 'full' }), walks = await page.evaluate(facesTheWayYouGo);
  await page.close();
  const astray = walks.filter(({ path, face, blow }) => !(path <= 5 && face <= 5 && blow <= 5));
  report('in full 3D you face the way you walk, and strike where the camera aims', errors[0] || (astray.length && JSON.stringify(astray)));
}
{
  const { page, errors } = await openArena('arena-1', { view: 'full' }), wrong = await page.evaluate(turnsOnChasers);
  await page.close();
  report('in full 3D you can turn on someone chasing you', errors[0] || wrong.join(', '));
}
{
  const { page, errors } = await openArena('arena-1', { view: 'full' }), { W, D, S, A } = await page.evaluate(trails);
  await page.close();
  report('in full 3D the camera swings round behind you when the mouse is still', errors[0] || (!(Math.abs(W) < 5 && Math.abs(S) < 5 && D > 40 && A < -40) && JSON.stringify({ W, D, S, A })));
}
{
  const { page, errors } = await openArena('arena-1', { view: 'full' }), nod = await page.evaluate(nods);
  await page.close();
  report('in full 3D the mouse looks up and down only slightly, unless you hold Y', errors[0] || (!(nod.alone > 5 && nod.alone < 20 && nod.held > 70 && nod.strayed <= 1 && nod.glasses > 70) && JSON.stringify(nod)));
}
{
  const { page, errors } = await openArena('arena-1', { view: 'full' });
  await page.setViewportSize({ width: 480, height: 320 }); // it is played as it runs, which is too slow at full size without a graphics card
  const stops = await mouseStopsAfter(page);
  await page.close();
  report('in full 3D the mouse turns the camera again after every pause and night', errors[0] || stops.join(', '));
}
await Promise.all([['2d', ''], ['3d', 'classic'], ['full', 'smooth']].map(async ([view, look]) => {
  const { page, errors } = await openArena('arena-1', { view, look }), wrong = await page.evaluate(theFallen, { view, look });
  await page.close();
  report(`the fallen are shown as ${view} draws them, and play goes on after`, errors[0] || wrong.join(', '));
}));
await Promise.all([['2d', 'smooth', false], ['3d', 'classic', true], ['full', 'smooth', false]].map(async ([view, look, leaves]) => {
  const { page, errors } = await openArena('arena-1', { view, look, width: 480, height: 320 }), wrong = await page.evaluate(theInterview, { view, leaves });
  if (view === '2d') {
    const lines = await page.evaluate(() => recordedLines()), there = { host: 'host', boy: 'you', girl: 'you' };
    for (const [who, whose] of Object.entries(there)) {
      const kept = new Set(await readdir(new URL(`../sound/voice/interview/${who}/`, import.meta.url))), silent = Object.keys(lines[whose]).filter((line) => !kept.has(`${line}.mp3`));
      if (silent.length) wrong.push(`no recording for ${who} of ${silent.join(', ')}`);
    }
  }
  await page.close();
  report(`the victor's interview plays in ${view}${leaves ? ', and can be left' : ''}`, errors[0] || wrong.join(', '));
}));
for (const view of ['2d', 'full']) {
  const { page, errors } = await openArena('arena-1', { view }), collisions = await page.evaluate(wordsCollide);
  await page.close();
  report(`no words overlap in the countdown in ${view}`, errors[0] || collisions.join(', '));
}
await close();
process.exitCode = failed ? 1 : 0;
