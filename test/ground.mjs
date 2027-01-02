// Checks the ground that beasts or frost take in place of fire and poison.
//   node test/ground.mjs [part of a name]
import { close } from './arena-page.mjs';
import { runChecks } from './checks.mjs';

const CHECKS = {
  'Brindles get two far zones and frost one, and the near ones all burn or fill with poison'() {
    const far = s.zones.filter((z) => z.outer), near = s.zones.filter((z) => !z.outer);
    equal(far.filter((z) => z.kind === 'brindles').length, CFG.BRINDLE_ZONES, 'theirs'); ok(near.every((z) => HAZARDS[z.kind].deadly), 'near zones');
    ok(far.filter((z) => z.kind === 'brindles').every((z) => s.site.closing.brindles.lands.includes(z.biome)), 'on land that suits them');
    const cold = far.filter((z) => z.kind === 'frost'); equal(cold.length, CFG.FROST_ZONES, 'frozen'); ok(cold.every((z) => s.site.closing.frost.lands.includes(z.biome)), 'on land that suits it');
    s.setupClosing(s.zones.map(() => null)); ok(s.zones.every((z) => HAZARDS[z.kind].deadly), 'a run saved before them keeps its fire and poison');
  },
  'they come in from the rim, keep to their ground, and leave you alone outside it'() {
    const z = brindleGround(); equal(s.brindlesOf(z).length, CFG.BRINDLE_PACK, 'a full pack'); ok(!s.hazardAt(inside(z, 80)), 'the ground itself is harmless');
    stand(z, -90); let out = 0;
    for (let i = 0; i < 60; i++) { run(0.5); stand(z, -90); out = Math.max(out, ...s.brindlesOf(z).map((a) => s.outsideBy(z, a))); }
    equal(p.hp, 100, 'health'); ok(out < CFG.BRINDLE_LEASH[0], `${Math.round(out)} px outside`); ok(s.brindlesOf(z).some((a) => dist(a, p) < 200), 'one keeps level with you');
  },
  'a chase carries them past the edge, but never far'() {
    const z = brindleGround(); let out = 0, bitten = 0;
    for (let n = 0; n < 6; n++) {
      stand(z, 70); const [a] = s.brindlesOf(z), at = inside(z, 150); put(a, at.x, at.y); a.heeledUntil = 0; a.thinkAt = 0; run(0.3); equal(a.mode, 'chase', 'it sees you');
      for (let i = 0; i < 40; i++) { stand(z, 70 - i * 9); run(0.1); out = Math.max(out, ...s.brindlesOf(z).map((o) => s.outsideBy(z, o))); }
      bitten += p.hp < 100 ? 1 : 0; p.hp = 100; run(3);
    }
    ok(out > 60, `only ${Math.round(out)} px past the edge`); ok(out < CFG.BRINDLE_LEASH[1] + 90, `${Math.round(out)} px past the edge`);
    run(4); ok(s.brindlesOf(z).every((a) => s.outsideBy(z, a) <= CFG.BRINDLE_LEASH[0]), 'back on their ground');
  },
  'one step outside, an archer is not safe, and there is no meat in it'() {
    const z = brindleGround(); stand(z, -120); const [a] = s.brindlesOf(z), at = inside(z, 60); put(a, at.x, at.y);
    s.damage(a, 20, p); run(2.6); ok(p.hp < 100, 'it came for the archer'); run(6);
    p.hp = 100; const favor = p.favor, b = s.brindlesOf(z)[1], far = inside(z, 90); put(b, far.x, far.y); s.damage(b, 200, p); ok(!b.alive, 'dead'); equal(p.favor <= favor + CFG.FAVOR.hit, true, 'no favor for it');
    stand(z, -500); ok(s.items.some((i) => i.kind === 'meat' && s.takenAt(i) === z), 'meat'); const others = s.brindlesOf(z); others.forEach((o, i) => put(o, far.x + 60 + i * 20, far.y)); run(9);
    ok(!s.items.some((i) => i.kind === 'meat' && dist(i, far) < 40), 'the others ate it');
  },
  'sneaking gets you closer, and raw meat keeps them busy'() {
    const z = brindleGround(), [a] = s.brindlesOf(z); s.brindlesOf(z).slice(1).forEach((o) => s.killAnimal(o)); s.items.filter((i) => i.kind === 'meat').forEach((i) => s.removeItem(i));
    const at = inside(z, 120), hold = () => { put(a, at.x, at.y); a.quarry = null; a.thinkAt = 0; }; stand(z, 120); const side = { x: at.x - CENTER, y: at.y - CENTER }, len = Math.hypot(side.x, side.y); // 140 px along
    put(p, at.x - (side.y / len) * 140, at.y + (side.x / len) * 140); keys.SHIFT.isDown = true; hold(); run(0.1); ok(a.mode !== 'chase', 'sneaking at 140 px'); keys.SHIFT.isDown = false; hold(); run(0.1); equal(a.mode, 'chase', 'upright at 140 px');
    hold(); s.addItem('meat', at.x + 30, at.y); s.addItem('meat', at.x + 34, at.y); run(1); equal(a.mode, 'chew', 'eating'); run(1); equal(p.hp, 100, 'you are left alone');
  },
  'they are kept through the night, and make up their number at dawn'() {
    const z = brindleGround(); s.killAnimal(s.brindlesOf(z)[0]); stand(z, 60); s.placeShelter(p.x, p.y); s.elapsed = CFG.DAY_SECONDS - 0.05; s.stayAwake(); ok(/laughing/.test(s.sleepTrouble()), 'no sleep on their ground'); ok(!!s.shelter, 'the shelter stands');
    s.brindlesOf(z).forEach((a) => put(a, 60, 60)); stand(z, -300); s.over = false; s.elapsed = CFG.DAY_SECONDS + 5; s.nextDay(); game.scene.stop('dayEnd'); run(0.2); equal(s.brindlesOf(z).length, CFG.BRINDLE_PACK, 'at dawn');
    const kinds = s.zones.map((o) => o.kind).join(); game.scene.start('game', { seed: s.seed, snapshot: s.takeSnapshot() }); run(0.2); s = window.__arena;
    equal(s.zones.map((o) => o.kind).join(), kinds, 'the same ground after loading'); equal(s.brindles().length, CFG.BRINDLE_PACK, 'and the same number of them');
  },
  'the bold follow you in and get bitten, and the rest break off'() {
    const z = brindleGround(), t = loneHider(); t.weapon = 'knife';
    const chase = (bold) => {
      t.nature = { ...t.nature, bold }; Object.assign(t, { hp: 100, restUntil: 0, alive: true, choice: null, dest: null, mode: 'wander' }); stand(z, 60); const o = inside(z, -90); put(t, o.x, o.y); s.provoke(t, p); t.hp = 100;
      s.brindlesOf(z).forEach((a) => { const at = inside(z, 170); put(a, at.x, at.y); Object.assign(a, { heeledUntil: Infinity, thinkAt: 0 }); }); let deep = 0;
      for (let i = 0; i < 25; i++) { p.hp = 100; t.notice[p.index] = 1; stand(z, 60 + i * 3); run(0.1); if (s.takenAt(t) === z) deep += 1; } return deep;
    };
    equal(chase(0.2), 0, 'the timid stay out'); ok(chase(0.95) > 5, 'the bold come in');
    s.brindlesOf(z).forEach((a) => { a.heeledUntil = 0; }); t.hp = 100; const full = CFG.ANIMAL_VS_AI_DAMAGE; s.damage(t, 10, s.brindlesOf(z)[0]); near(t.hp, 90, 'and they are hurt as much as you'); ok(full < 1, 'unlike by wolves');
  },
  'the greedy go in for the bait, creeping'() {
    const z = brindleGround(), t = loneHider(); s.brindles().forEach((a) => { a.heeledUntil = Infinity; const at = inside(z, 60); put(a, 60, CFG.WORLD - 60); }); s.items.slice().forEach((i) => s.removeItem(i)); stand(z, -700); p.hp = 100;
    const at = inside(z, 60), from = inside(z, -60); s.addItem('axe', at.x, at.y); t.nature = { ...t.nature, greedy: 0.2 }; Object.assign(t, { hp: 100, hunger: 100, thirst: 100, restUntil: 0, weapon: 'stoneknife' }); put(t, from.x, from.y); run(3); ok(t.weapon !== 'axe', 'not the modest');
    t.nature = { ...t.nature, greedy: 0.95 }; t.thinkAt = 0; put(t, from.x, from.y); let crept = false; for (let i = 0; i < 60 && t.weapon !== 'axe'; i++) { run(0.2); crept = crept || t.sneaking; } equal(t.weapon, 'axe', 'taken'); ok(crept, 'creeping');
    for (let i = 0; i < 30 && s.takenAt(t); i++) run(0.2); ok(!s.takenAt(t), 'and out again');
  },
  'the frost gets into you the longer you stay, less in a cloak and not at all by a fire'() {
    const z = frostGround(), cost = (more = {}) => { stand(z, -100); Object.assign(p, { hp: 100, chill: 0, cloak: false, ...more }); for (let i = 0; i < 100; i++) { stand(z, 100); run(0.1); } return 100 - p.hp; };
    ok(!s.hazardAt(inside(z, 100)) && s.inFrost(inside(z, 100)), 'it can be entered'); const bare = cost(), cloaked = cost({ cloak: true }); ok(bare > 25 && bare < 45, `${bare.toFixed(1)} health in 10 seconds, bare`); ok(cloaked < bare * 0.45, `${cloaked.toFixed(1)} in a cloak`);
    const { nearFire } = s; s.nearFire = () => true; near(cost(), 0, 'by a fire'); s.nearFire = nearFire;
    p.chill = CFG.CHILL_MAX; stand(z, -100); run(1); ok(p.chill < CFG.CHILL_MAX && p.hp > 0, 'you warm up outside'); const hp = p.hp; run(2); ok(p.hp >= hp - 0.5, 'and it stops hurting');
  },
  'it shows before it comes, and turns the land white'() {
    away(); s.elapsed = 70; const z = s.zones.find((o) => o.kind === 'frost'); stand(z, 100); ok(!s.breathShows(p), 'no breath yet'); z.at = s.clock() + CFG.CLOSE_SIGNS - 1; run(0.1); ok(s.breathShows(p), 'breath'); ok(s.hazardFelt() && !s.hazardFelt().text, 'a haze, and no words'); equal(p.chill, 0, 'not cold yet');
    z.at = s.clock() - CFG.CLOSE_SWEEP - 1; run(0.1); ok(z.scenery.length && z.scenery.every((o) => o.frozen && !o.ruinedBy), 'all of it white, and still standing'); const bushes = s.bushes.filter((b) => s.inFrost(b)); s.regrowBushes(); ok(bushes.every((b) => !b.berries), 'no berries'); ok(s.isSoft(s.spotOn(z, 60)), 'footprints');
  },
  'a shelter lasts one night in it, a cloak costs you, and without either you die'() {
    const z = frostGround(); stand(z, 100); Object.assign(p, { hp: 80, cloak: false, sheltered: false }); ok(s.nightOutcome().fatal, 'bare'); p.cloak = true; const night = s.nightOutcome(); ok(!night.fatal && night.cost > CFG.CLOAK_COLD_DAMAGE, `${night.cost} in a cloak`);
    s.placeShelter(p.x, p.y); run(0.1); ok(!!s.shelter && s.nightOutcome().sheltered, 'it shelters you'); s.over = false; s.elapsed = CFG.DAY_SECONDS + 5; s.nextDay(); game.scene.stop('dayEnd'); ok(!s.shelter, 'gone by morning'); ok(p.hp > 75, `${p.hp} health`);
  },
  'rivals follow you into the frost only in a cloak'() {
    const z = frostGround(), t = loneHider(); t.weapon = 'knife';
    const chase = (cloak) => {
      Object.assign(t, { hp: 100, cloak, chill: 0, restUntil: 0, choice: null, dest: null, mode: 'wander' }); t.nature = { ...t.nature, bold: 0.9 }; stand(z, 60); const o = inside(z, -90); put(t, o.x, o.y); s.provoke(t, p); t.hp = 100; let deep = 0;
      for (let i = 0; i < 25; i++) { p.hp = 100; t.notice[p.index] = 1; stand(z, 60 + i * 3); run(0.1); if (s.takenAt(t) === z) deep += 1; } return deep;
    };
    equal(chase(false), 0, 'not without one'); ok(chase(true) > 5, 'in a cloak'); stand(z, -700); const at = inside(z, 80); s.items.slice().forEach((i) => s.removeItem(i)); s.addItem('axe', at.x, at.y); put(t, at.x, at.y);
    t.weapon = 'stoneknife'; ok(s.baitFor(t), 'the bait is worth it in a cloak'); t.cloak = false; ok(!s.baitFor(t), 'and not without'); ok(s.escapeFrom(t), 'who gets out');
  },
  'bait falls once on ground you can enter, and never on deadly ground'() {
    const z = frostGround(); equal(s.gifts.length, 1, 'bait'); ok(s.inFrost(s.gifts[0]), 'in the frost'); run(0.5); equal(s.gifts.length, 1, 'once'); const deadly = s.zones.find((o) => o.outer && HAZARDS[o.kind].deadly); deadly.at = s.clock() - CFG.CLOSE_SWEEP - 1; run(0.5); equal(s.gifts.length, 1, 'none in fire or poison');
  },
  'fire sent for the near zone takes the far one first, and the Brindles with it'() {
    const z = brindleGround(), near = s.zones.find((o) => !o.outer && o.wedge === z.wedge); s.closeZone(near); equal(z.kind, near.kind, 'the same'); run(0.1); equal(s.brindles().length, 0, 'called off');
    ok(near.at >= z.at + CFG.CLOSE_SWEEP, 'far before near'); const at = inside(z, 100); s.elapsed += CFG.CLOSE_SIGNS + CFG.CLOSE_SWEEP + 1; run(0.1); ok(s.hazardAt(at), 'deadly now');
  },
};
// Ground that has been taken and is quiet, on the first day.
const helpers = `
  window.takenBy = (kind) => { away(); s.elapsed = 70; const z = s.zones.find((o) => o.kind === kind && s.zoneAt({ x: 60, y: 60 }) !== o) || s.zones.find((o) => o.kind === kind); z.at = s.clock() - CFG.CLOSE_SWEEP - 1; Object.assign(s, { stirThingsUp() {}, sendGifts() {} }); run(0.1); return z; };
  window.brindleGround = () => takenBy('brindles');
  window.frostGround = () => takenBy('frost');
  window.inside = (z, depth) => { const a = z.wedge * WEDGE_ANGLE; return { x: CENTER + Math.cos(a) * (z.inner + depth), y: CENTER + Math.sin(a) * (z.inner + depth) }; };
  window.stand = (z, depth) => { const at = inside(z, depth); put(p, at.x, at.y); };`;

const failed = await runChecks(CHECKS, process.argv[2], helpers);
await close();
process.exitCode = failed ? 1 : 0;
