// Headless rule checks for the pack, crafting, snares, fires, biomes and Retry Day.
//   node test/crafting.mjs [name filter]
// Needs Playwright with Chromium. Each check gets a fresh arena, and passes unless it throws.
import { openArena, close } from './arena-page.mjs';

const CHECKS = {
  'crafting costs materials, takes time, and stops for free if you move'() {
    give({ fibre: 3 });
    press(RECIPES.findIndex((r) => r.id === 'bandage') + 1, { craft: true });
    run(1); keys.D.isDown = true; run(0.1); keys.D.isDown = false; run(3);
    equal(p.pack.count('fibre'), 3, 'fibre after moving away'); equal(p.pack.count('bandage'), 0, 'bandages after moving away');
    craft('bandage');
    equal(p.pack.count('fibre'), 1, 'fibre'); equal(p.pack.count('bandage'), 1, 'bandages');
  },
  'being hit stops the work'() {
    give({ fibre: 2 }); s.craft(recipe('bandage')); run(1); s.damage(p, 5, null); run(3);
    equal(p.pack.count('fibre'), 2, 'fibre'); equal(p.pack.count('bandage'), 0, 'bandages');
  },
  'what does not fit lands at your feet'() {
    give({ fibre: 4, wood: 6, stone: 4, hide: 4, herbs: 4, axe: 1 }); craft('bandage');
    ok(s.items.some((i) => i.kind === 'bandage' && dist(i, p) < 40), 'the bandage is on the ground');
  },
  'a full pack: food is eaten when hungry, and nothing is lost'() {
    give({ wood: 36 }); p.hunger = 100;
    let item = s.addItem('food', p.x, p.y); s.pickUp(p, item); ok(s.items.includes(item), 'left alone when not hungry');
    p.hunger = 40; s.pickUp(p, item); ok(!s.items.includes(item) && p.hunger > 80, 'eaten when hungry');
  },
  'things with no use are not spent'() {
    give({ food: 1, bandage: 1, herbs: 1 }); p.hp = p.hunger = 100;
    [0, 1, 2].forEach((i) => s.useItem(i)); run(2);
    equal(p.pack.count('food') + p.pack.count('bandage') + p.pack.count('herbs'), 3, 'items kept');
  },
  'one bottle: drink, refill at the bank, never two'() {
    s.pickUp(p, s.addItem('water', p.x, p.y)); p.thirst = 30; s.useItem(0);
    ok(p.thirst > 75, 'drank'); ok(!p.pack.bottle.full, 'emptied');
    const bank = s.nearestPondPoint(p); p.body.reset(bank.x, bank.y); p.thirst = 100; keys.E.isDown = true; run(2); keys.E.isDown = false;
    ok(p.pack.bottle.full, 'refilled'); p.thirst = 100;
    const spare = s.addItem('water', p.x, p.y); s.pickUp(p, spare); equal(p.pack.count('water'), 1, 'bottles');
  },
  'dropping and retaking a bow adds no arrows'() {
    s.pickUp(p, s.addItem('bow', p.x, p.y)); equal(p.arrows, 6, 'arrows with a found bow');
    give({ wood: 36 }); s.pickUp(p, s.addItem('knife', p.x, p.y)); // full pack, so the bow is dropped
    equal(p.weapon, 'knife', 'weapon'); s.pickUp(p, s.items.find((i) => i.kind === 'bow' && dist(i, p) < 60)); equal(p.arrows, 6, 'arrows after retaking it');
  },
  'crafted weapons can be held, seen and swung'() {
    give({ stone: 2, fibre: 1, wood: 6 }); craft('stoneknife'); equal(p.weapon, 'stoneknife', 'weapon');
    s.attack(p); run(1); s.lightFire(s.ahead()); craft('woodspear'); equal(p.pack.count('woodspear'), 1, 'spear in the pack');
    s.useItem(p.pack.find('woodspear')); equal(p.weapon, 'woodspear', 'weapon after swapping'); equal(p.pack.count('stoneknife'), 1, 'knife in the pack'); run(1.2); s.attack(p); run(0.5);
  },
  'fire recipes need the fire'() {
    give({ meat: 1 }); craft('cooked'); equal(p.pack.count('cooked'), 0, 'cooked without a fire');
    s.lightFire(s.ahead()); craft('cooked'); equal(p.pack.count('cooked'), 1, 'cooked at a fire');
  },
  'a snare holds a rival once, and a hit frees them'() {
    const t = rival('Wren'); place(t, 120, 0); s.placeSnare(t.x, t.y, []); run(0.05);
    ok(s.isHeld(t), 'held'); const at = { x: t.x, y: t.y }; run(1); ok(dist(t, at) < 3, 'stays put');
    s.damage(t, 1, p, 0); ok(!s.isHeld(t), 'freed by the hit');
    s.placeSnare(t.x, t.y, []); run(0.05); ok(!s.isHeld(t), 'immune for a while');
  },
  'a rival who watched you set it, and you, are safe from a snare'() {
    const t = rival('Wren'); place(t, 120, 0); s.placeSnare(t.x, t.y, [t.index]); s.placeSnare(p.x, p.y, []); run(0.2); ok(!s.isHeld(t) && !s.isHeld(p), 'nobody is held');
  },
  'a snare catches a rabbit and leaves meat'() {
    const r = s.aliveAnimals().find((a) => a.kind === 'rabbit'); s.placeSnare(r.x, r.y, []); const at = { x: r.x, y: r.y }; run(0.05);
    ok(!r.alive && s.items.some((i) => i.kind === 'meat' && dist(i, at) < 30), 'meat');
  },
  'smoke draws one party; a fire put out early or in the cave draws nobody'() {
    const parties = () => s.disturbances.filter((d) => d.party.length).length;
    away(); const sable = rival('Sable'), thorne = rival('Thorne');
    const watch = () => { [sable, thorne].forEach((t, i) => { place(t, i ? 500 : -500, 0); Object.assign(t, { weapon: 'bow', arrows: 9, restUntil: 0, hunger: 100, thirst: 100, hp: 100 }); }); };
    watch(); s.lightFire(s.ahead()); run(4); s.stampOutFire(); run(3); equal(s.disturbances.length, 0, 'disturbances after 4 seconds');
    watch(); s.lightFire(s.ahead()); run(5.5); watch(); run(1); equal(parties(), 1, 'parties after smoke'); equal([sable, thorne].filter((t) => t.mode === 'investigate').length, 1, 'rivals coming');
    s.disturbances = []; p.body.reset(s.cave.x, s.cave.y); s.lightFire({ x: s.cave.x, y: s.cave.y }); run(8); equal(s.disturbances.length, 0, 'disturbances from the cave');
  },
  'walls block sight and arrows'() {
    const wall = s.walls[1], t = rival('Sable'), a = wall.sprite.rotation + Math.PI / 2;
    const side = (who, d) => who.body.reset(wall.x + Math.cos(a) * d, wall.y + Math.sin(a) * d);
    away(); side(p, 60); side(t, -60); run(0.02); t.rotation = Math.atan2(p.y - t.y, p.x - t.x);
    equal(s.spotRange(t, p), 0, 'sight through a wall');
    Object.assign(p, { weapon: 'bow', arrows: 1, rotation: Math.atan2(t.y - p.y, t.x - p.x) }); const { hp } = t; s.shoot(p, WEAPONS.bow); s.physics.world.update(0, 16);
    for (let i = 0; i < 20; i++) { side(t, -60); run(0.02); } ok(t.hp >= hp - 0.5, 'the arrow stops');
  },
  'each biome changes how far off you are seen, and mud slows you'() {
    const t = rival('Sable'), seenIn = (biome) => { for (;;) { const at = s.somewhereIn(biome, false); if (s.inCover(at) || s.inPond(at.x, at.y)) continue; p.body.reset(at.x, at.y); p.hidden = p.concealed = p.sneaking = p.sheltered = false; p.setPosition(at.x, at.y); t.setPosition(at.x + 40, at.y); t.rotation = Math.PI; if (!s.wallBetween(t, p)) return s.spotRange(t, p); } };
    const plain = seenIn('meadow'); near(seenIn('forest') / plain, 0.7, 'forest'); near(seenIn('hills') / plain, 1.3, 'hills');
    const m = s.mud[0]; near(s.groundScale(m.x, m.y), CFG.MUD_SLOW, 'mud');
  },
  'gathering uses things up, and stripped grass stops being cover'() {
    const g = s.grass[0]; away(); p.body.reset(g.x, g.y); keys.E.isDown = true; run(2.4); keys.E.isDown = false;
    equal(p.pack.count('fibre'), 2, 'fibre'); equal(g.left, 0, 'left'); ok(!s.standingGrass().includes(g), 'no longer cover');
  },
  'the cache opens once'() {
    away(); p.body.reset(s.cache.x, s.cache.y + 30); run(0.05); s.startCache(); run(4.2); ok(s.cache.open, 'open');
    ok(['food', 'salve'].every((k) => s.items.some((i) => i.kind === k && dist(i, s.cache) < 60)), 'its contents'); equal(s.disturbances.length, 1, 'noise');
  },
  'Retry Day restores the dawn exactly'() {
    away(); give({ wood: 4, herbs: 2, meat: 1 }); s.pickUp(p, s.addItem('water', p.x, p.y)); s.pickUp(p, s.addItem('bow', p.x, p.y)); p.cloak = true;
    s.dropItem('bow'); s.placeSnare(p.x + 60, p.y, [3]); s.setSourceLeft(s.grass[0], 0); s.setSourceLeft(s.herbs[0], 0); s.setSourceLeft(s.trees.find((t) => t.gives === 'stone'), 1); s.openCache(); s.explain('wood', 'x');
    s.elapsed = CFG.DAY_SECONDS; run(1); game.scene.stop('dayEnd'); s.nextDay();
    equal(p.pack.count('meat'), 0, 'raw meat at dawn');
    const before = JSON.stringify(s.snapshot); game.scene.start('game', { seed: s.seed, snapshot: s.snapshot }); run(0.1);
    s = window.__arena; const after = JSON.stringify(s.takeSnapshot(), (k, v) => v);
    const [a, b] = [JSON.parse(before), JSON.parse(after)];
    ['biomes', 'crafting', 'fallen', 'shelter'].forEach((k) => equal(JSON.stringify(b[k]), JSON.stringify(a[k]), k));
    equal(JSON.stringify(b.items), JSON.stringify(a.items), 'items');
  },
  'a cloak and the cave soften the night'() {
    away(); p.hp = 100; equal(s.nightOutcome().cost, CFG.NIGHT_COLD_DAMAGE, 'open'); p.cloak = true; equal(s.nightOutcome().cost, CFG.CLOAK_COLD_DAMAGE, 'cloak'); p.body.reset(s.cave.x, s.cave.y); p.setPosition(s.cave.x, s.cave.y); equal(s.nightOutcome().cost, 0, 'cave');
  },
};

// Runs in the page: small helpers, then the check itself.
function runCheck(source) {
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
    rival: (name) => s.tributes.find((o) => o.info.name === name),
    place(o, dx, dy) { o.body.reset(p.x + dx, p.y + dy); o.setPosition(p.x + dx, p.y + dy); },
    // everyone else, and every animal, far from the player
    away() { s.aliveTributes().forEach((o) => { if (o !== p) { o.body.reset(60, 60); o.restUntil = Infinity; } }); s.aliveAnimals().forEach((a) => a.body.reset(CFG.WORLD - 60, 60)); p.body.reset(CENTER, CENTER + 480); p.setPosition(CENTER, CENTER + 480); },
  });
  away();
  run(0.05);
  try { (0, eval)(`({ ${source} })`)[Object.keys((0, eval)(`({ ${source} })`))[0]](); return null; } catch (e) { return e.message; }
}

const queue = Object.entries(CHECKS).filter(([name]) => name.includes(process.argv[2] || ''));
const total = queue.length;
let failed = 0;
async function worker() {
  while (queue.length) {
    const [name, check] = queue.shift();
    const { page, errors } = await openArena('crafting');
    const problem = await page.evaluate(runCheck, check.toString()) || errors[0];
    await page.close();
    console.log(`${problem ? 'FAIL' : 'ok  '}  ${name}${problem ? `\n        ${problem}` : ''}`);
    failed += problem ? 1 : 0;
  }
}
await Promise.all([worker(), worker(), worker(), worker()]);
console.log(`${total - failed} of ${total} passed`);
await close();
process.exitCode = failed ? 1 : 0;
