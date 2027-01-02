// Headless rule checks for the pack, crafting, snares, fires, biomes and Retry Day.
//   node test/crafting.mjs [name filter]
// Needs Playwright with Chromium.
import { close } from './arena-page.mjs';
import { runChecks } from './checks.mjs';

const CHECKS = {
  'crafting costs materials, takes time, and stops for free if you move'() {
    give({ fibre: 3 });
    press(RECIPES.findIndex((r) => r.id === 'bandage') + 1, { craft: true });
    run(1); keys.D.isDown = true; run(0.1); keys.D.isDown = false; run(3);
    equal(p.pack.count('fibre'), 3, 'fibre after moving away'); equal(p.pack.count('bandage'), 0, 'bandages after moving away');
    craft('bandage');
    equal(p.pack.count('fibre'), 1, 'fibre'); equal(p.pack.count('bandage'), 1, 'bandages');
  },
  'the craft panel lists the shelter, and B builds it from there'() {
    s.craftOpen = true; run(0.1); const row = game.scene.getScene('hud').craftPanel.rows.find((r) => r.recipe.id === 'shelter'), have = () => row.cost[0].have.text;
    equal(row.key.text, 'B', 'its key'); equal(have(), '0/6', 'wood'); give({ wood: 6 }); run(0.1); equal(have(), '6/6', 'wood');
    away(); keys.B.isDown = true; s.input.keyboard.emit('keydown-B'); run(CFG.BUILD_SECONDS + 0.2); keys.B.isDown = false; ok(s.shelter, 'built');
  },
  'the box of everything you can carry says what it does'() {
    const box = game.scene.getScene('hud').pack.slots[0], says = (slot) => { p.pack.slots[0] = slot; run(0.1); return box.effect.text; };
    Object.keys({ ...ITEMS, ...WEAPONS }).filter((kind) => kind !== 'fists').forEach((kind) => {
      ok(says({ kind, n: 1, full: true }), `${kind} says what it does`); ok(SORTS[effectOf(kind).sort], `${kind} has a colour`);
    });
    equal(says({ kind: 'food', n: 1 }), `+${CFG.FOOD_VALUE.food}`, 'a ration'); equal(says({ kind: 'water', n: 1, full: false }), 'Empty', 'an empty bottle'); equal(says(null), '', 'an empty slot');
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
    [0, 1, 2].forEach((i) => { s.useItem(i); run(CFG.USE_SECONDS + 0.1); }); run(1);
    equal(p.pack.count('food') + p.pack.count('bandage') + p.pack.count('herbs'), 3, 'items kept');
  },
  'a salve heals a rival as gradually as it heals you, and they wait for it'() {
    const t = loneHider(); s.updateAI = (o, dt) => s.updateUse(o, dt); Object.assign(t, { hp: 30, hunger: 49, thirst: 49, bag: new Pack() }); t.info.talent = p.info.talent = 'fire'; t.bag.add('salve', 2); p.hp = 30; p.hunger = p.thirst = 49; give({ salve: 1 });
    s.startUse(t, 'salve'); s.useItem(p.pack.find('salve')); run(CFG.USE_SECONDS + CFG.SALVE_SECONDS / 2); delete s.updateAI;
    ok(t.hp > 38 && t.hp < 50, `half way they have ${t.hp}`); ok(Math.abs(t.hp - p.hp) < 0.1, 'the same as you');
    s.useBag(t, null); ok(!t.action, 'no second one meanwhile'); run(CFG.SALVE_SECONDS); equal(t.mending, 0, 'all of it');
  },
  'one bottle: drink, refill at the bank, never two'() {
    s.pickUp(p, s.addItem('water', p.x, p.y)); p.thirst = 30; s.useItem(0); run(CFG.USE_SECONDS + 0.1);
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
  'nor does putting a bow on a pile of your own'() {
    s.isHolder = () => true; put(p, s.hoard.x + 30, s.hoard.y); s.hoard.ruined = false; give({ bow: 1 }); s.dropSlot(0); delete s.isHolder;
    const { kind, count } = s.hoard.goods.at(-1); equal(kind, 'bow', 'on the pile'); equal(count, 0, 'arrows with it');
  },
  'anything can be dropped at any time, with nothing else near'() {
    const q = () => { s.input.keyboard.emit('keydown', { code: 'KeyQ' }); keys.Q.isDown = true; run(0.1); keys.Q.isDown = false; }, lies = (kind) => s.items.some((i) => i.kind === kind && dist(i, p) < 40);
    s.items = []; give({ food: 1 }); p.weapon = 'knife'; keys.G.isDown = true; run(0.1); ok(/1-6.*Q  Drop your knife/.test(s.hintText), s.hintText);
    q(); ok(!p.weapon && lies('knife') && !p.windupUntil, 'the knife in your hands'); press(1); ok(!p.pack.count('food') && lies('food'), 'a ration');
    [['while crafting', () => { s.craftOpen = true; }], ['up a tree', () => { p.up = farTree(); }], ['lying flat', () => { p.up = null; p.lying = 1; }], ['when down', () => { p.lying = 0; p.down = { at: 0 }; }]].forEach(([when, get]) => {
      s.items = []; s.craftOpen = false; give({ stone: 1 }); get(); s.input.keyboard.emit('keydown', { code: 'Digit1' }); ok(!p.pack.count('stone') && lies('stone'), when);
    });
  },
  'what you drop while using it is not used'() {
    const hunger = p.hunger = 40; give({ food: 1, water: 1, snare: 1 }); p.pack.bottle.full = true; p.thirst = 40; const snares = s.snares.length;
    [0, 1, 2].forEach((i) => { s.useItem(i); ok(p.action, `using slot ${i + 1}`); keys.G.isDown = true; press(i + 1); keys.G.isDown = false; run(4); });
    ok(p.hunger <= hunger && p.thirst <= 40, 'not eaten or drunk'); equal(s.snares.length, snares, 'snares');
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
    const watch = () => { [sable, thorne].forEach((t, i) => { place(t, i ? 500 : -500, 0); Object.assign(t, { weapon: 'bow', arrows: 9, restUntil: 0, hunger: 100, thirst: 100, hp: 100, notice: {}, lastSeen: {}, aggro: null }); }); };
    watch(); s.lightFire(s.ahead()); run(4); s.stampOutFire(); run(3); equal(s.disturbances.length, 0, 'disturbances after 4 seconds');
    watch(); s.lightFire(s.ahead()); run(5.5); watch(); run(1); equal(parties(), 1, 'parties after smoke'); equal([sable, thorne].filter((t) => t.mode === 'investigate').length, 1, 'rivals coming');
    s.disturbances = []; p.body.reset(s.cave.x, s.cave.y); s.lightFire({ x: s.cave.x, y: s.cave.y }); run(8); equal(s.disturbances.length, 0, 'disturbances from the cave');
  },
  'walls block sight and arrows'() {
    const wall = s.walls[1], t = rival('Sable'), a = wall.turn + Math.PI / 2;
    const side = (who, d) => who.body.reset(wall.x + Math.cos(a) * d, wall.y + Math.sin(a) * d);
    away(); side(p, 60); side(t, -60); run(0.02); t.rotation = Math.atan2(p.y - t.y, p.x - t.x);
    equal(s.spotRange(t, p), 0, 'sight through a wall');
    Object.assign(p, { weapon: 'bow', arrows: 1, rotation: Math.atan2(t.y - p.y, t.x - p.x) }); const { hp } = t; s.shoot(p, WEAPONS.bow); s.physics.world.update(0, 16);
    for (let i = 0; i < 20; i++) { side(t, -60); run(0.02); } ok(t.hp >= hp - 0.5, 'the arrow stops');
  },
  'each biome changes how far off you are seen, and mud slows you'() {
    const t = rival('Sable'), seenIn = (biome) => { for (;;) { const at = s.somewhereIn(biome, false); if (s.inCover(at) || s.inPond(at.x, at.y) || s.cragAt(at)) continue; p.body.reset(at.x, at.y); p.hidden = p.concealed = p.sneaking = p.sheltered = false; p.setPosition(at.x, at.y); t.setPosition(at.x + 40, at.y); t.rotation = Math.PI; if (!s.wallBetween(t, p)) return s.spotRange(t, p); } };
    const plain = seenIn('meadow'); near(seenIn('forest') / plain, 0.7, 'forest'); near(seenIn('hills') / plain, 1.3, 'hills');
    const m = s.mud[0]; near(s.groundScale(m), CFG.MUD_SLOW, 'mud');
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
    s.dropItem({ kind: 'bow' }); s.placeSnare(p.x + 60, p.y, [3]); s.grass[0].left = 0; s.herbs[0].left = 0; s.trees.find((t) => t.gives === 'stone').left = 1; s.openCache(); s.explain('wood', 'x');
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

const failed = await runChecks(CHECKS, process.argv[2]);
await close();
process.exitCode = failed ? 1 : 0;
