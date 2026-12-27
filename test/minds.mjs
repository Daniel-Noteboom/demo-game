// Checks how rivals think: memory, personality, looking ahead, plans and working together. node test/minds.mjs [part of a name]
import { close } from './arena-page.mjs';
import { runChecks } from './checks.mjs';

const CHECKS = {
  'rivals judge you by what they can see'() {
    const t = rival('Thorne'); p.hp = 45; s.remember(t, p); equal(s.belief(t, p).health, 85, 'a hidden weakness');
    p.hp = 20; s.remember(t, p); equal(s.belief(t, p).health, 25, 'a limp'); equal(s.belief(t, p).rank, 0, 'empty hands');
    p.hp = 100; s.remember(t, p); s.noteHarm(p, t, 50); equal(s.belief(t, p).health, 50, 'they know what their own blows did');
  },
  'they remember where they saw someone, for a while'() {
    const t = rival('Mira'), o = rival('Rowan'); o.weapon = 'axe'; o.body.reset(700, 700); o.setPosition(700, 700); s.remember(t, o);
    equal(s.dangersNear(t, { x: 720, y: 700 }), 1, 'danger there'); equal(s.dangersNear(t, { x: 1500, y: 700 }), 0, 'none elsewhere');
    s.elapsed += CFG.MEMORY_SECONDS + 1; equal(s.dangersNear(t, { x: 720, y: 700 }), 0, 'forgotten');
  },
  'they hold a grudge against whoever hurt them or a friend, and it survives a retry'() {
    const t = rival('Hollis'), dead = rival('Pia'), friend = s.contenders.find((o) => o !== t && !o.isPlayer && !s.packOf(o) && o.nature.loyal >= 0.5);
    s.damage(t, 30, p, 0); near(s.grudge(t, p), 0.5, 'the one hurt'); s.teamUp(dead, friend); s.kill(dead, 'x', p); ok(s.grudge(friend, p) > 0.4, 'the friend');
    const kept = s.mindSnapshot()[t.index]; near(JSON.parse(JSON.stringify(kept)).wrongs[p.index], 30, 'saved');
  },
  'looking ahead tells a good fight from a bad one'() {
    let n = 7; const random = () => { n = (n * 16807) % 2147483647; return n / 2147483647; };
    const side = (extra) => ({ health: 100, damage: 16, every: 1.3, reach: 54, speed: 118, wind: 6, aim: 0.8, stops: 0.3, ranged: false, friends: 0, ...extra }), scene = { gap: 150, cover: 200, hidden: true, fierce: 0.8 };
    const easy = Foresight.consider(side({}), side({ health: 25, damage: 6, reach: 38 }), scene, random), grim = Foresight.consider(side({ health: 40 }), side({ friends: 2, damage: 20 }), scene, random);
    ok(easy.fight.mean > 0.2 && easy.fight.mean > easy.flee.mean, `easy: ${easy.fight.mean}`); ok(grim.fight.mean < 0 && grim.flee.mean > grim.fight.mean, `grim: ${grim.fight.mean} against ${grim.flee.mean}`);
  },
  'personality changes the choice'() {
    const t = rival('Thorne'), pond = s.nearestPondPoint(t), o = rival('Rowan'); o.weapon = 'axe'; o.setPosition(pond.x, pond.y); s.remember(t, o); t.thirst = 40;
    const score = (bold) => { t.nature = { ...t.nature, bold }; return OPTIONS.drink(s, t, {}).score; }; ok(score(1) > score(0) + 0.2, 'the bold drink anyway');
    const odds = { mean: 0.2, spread: 0.7 }; t.nature.bold = 1; ok(s.worth(t, odds) > 0, 'the bold fight'); t.nature.bold = 0; ok(s.worth(t, odds) < 0, 'the careful do not');
  },
  'someone patient makes a knife and lies in wait by a pond'() {
    const t = rival('Sable'); t.weapon = null; Object.assign(t, { restUntil: 0, plan: null, planAt: 0 }); t.setPosition(CENTER, CENTER); const spot = s.ambushSpot(t); ok(spot, 'a place to wait');
    s.items.slice().forEach((i) => s.removeItem(i)); const rock = s.trees.find((r) => r.gives === 'stone' && !s.doomedAt(r)); t.setPosition(rock.x + 50, rock.y);
    const made = s.findSteps(t, { spot }, 'ambushed'); equal(made.names.join(), 'knap,lieInWait', 'steps'); t.weapon = 'knife'; equal(s.findSteps(t, { spot }, 'ambushed').names.join(), 'lieInWait', 'steps when armed');
  },
  'an ambush is sprung on whoever comes close, and not before'() {
    const t = rival('Sable'); t.setPosition(CENTER, CENTER); const spot = s.ambushSpot(t); t.body.reset(spot.x, spot.y); t.setPosition(spot.x, spot.y); Object.assign(t, { weapon: 'axe', restUntil: 0, concealed: true }); p.setPosition(spot.x + 240, spot.y);
    const plan = { kind: 'ambush', steps: ['lieInWait'], spot, worth: 1, until: Infinity }; t.plan = plan; equal(s.lieInWait(t, plan, { near: p, nd: 240 }), 1, 'too far'); equal(t.mode, 'hide', 'still waiting');
    p.setPosition(spot.x + 80, spot.y); p.hp = 20; s.remember(t, p); equal(s.lieInWait(t, plan, { near: p, nd: 80 }), 'done', 'sprung'); equal(t.target, p, 'their target');
  },
  'a hurt player is followed at a distance, then struck when nearly done for'() {
    const t = rival('Bram'); place(t, 230, 0); t.setRotation(Math.PI); Object.assign(t, { weapon: 'knife', restUntil: 0 }); t.notice[p.index] = 1; t.lastSeen[p.index] = { x: p.x, y: p.y, at: s.time.now }; p.wounds.bleed = { bound: false, severity: 1 }; s.remember(t, p);
    equal(s.weakQuarry(t), p, 'their quarry'); const plan = { quarry: p }; s.shadow(t, plan, { near: p }); equal(t.mode, 'trail', 'what they do'); ok(Math.hypot(t.dest.x - p.x, t.dest.y - p.y) > 200, 'keeping back');
    p.hp = 20; s.remember(t, p); t.foresaw = null; s.shadow(t, plan, { near: p }); equal(t.target, p, 'their target');
  },
  'a pack comes at you from different sides, and cuts you off if you run'() {
    const [a, b] = ['Rowan', 'Cole'].map(rival); place(a, 200, 0); place(b, 230, 10); [a, b].forEach((t) => Object.assign(t, { mode: 'fight', target: p })); p.body.velocity.set(0, 0);
    const angle = (t) => { const [x, y] = s.approach(t, p); return Math.hypot(x - p.x, y - p.y) < 1 ? 0 : Math.atan2(y - p.y, x - p.x); }; equal(angle(a), 0, 'the first goes straight in'); ok(Math.abs(angle(b)) > 1, 'the second comes round');
    p.body.velocity.set(-150, 0); ok(s.approach(b, p)[0] < p.x - 100, 'ahead of you');
  },
  'a band sets out bait beside its ambush'() {
    const band = Object.values(s.packs).find((x) => !x.vanguard && s.membersOf(x.name).length > 1), [lead, mate] = s.membersOf(band.name); [lead, mate].forEach((t) => { t.weapon = 'knife'; });
    lead.setPosition(CENTER, CENTER); const spot = s.ambushSpot(lead); lead.setPosition(spot.x, spot.y); lead.plan = { steps: ['lieInWait'], spot }; const bait = s.membersOf(band.name).slice(1).find((t) => s.isBait(t)); ok(bait, 'someone is bait'); s.partInTrap(bait, {}).act(); equal(bait.mode, 'wander', 'in the open');
  },
  'two loners who trust each other team up, and it survives a retry'() {
    const [a, b] = s.contenders.filter((t) => !t.isPlayer && !t.info.pack && !s.packOf(t) && t.nature.loyal >= 0.5); ok(a && b, 'two loners'); ok(s.couldTrust(a, b), 'they could'); s.damage(a, 20, b, 0); ok(!s.couldTrust(a, b), 'not after a blow'); a.mind.wrongs = {}; a.aggro = null;
    s.teamUp(a, b); ok(s.packmates(a, b), 'together'); const snapshot = s.takeSnapshot(), names = [a, b].map((t) => t.info.name); s.scene.restart({ seed: s.seed, snapshot }); run(0.1); const [x, y] = names.map((name) => window.s.contenders.find((t) => t.info.name === name)); ok(s.packmates(x, y), 'still together');
  },
  'the disloyal turn on a partner, and the partner remembers'() {
    const [a, b] = [rival('Kit'), rival('Pia')]; [a, b].forEach((t) => { t.pack = null; }); s.teamUp(a, b); s.turnOn(a, b, s.packs[a.pack]); ok(!s.packmates(a, b), 'no longer together'); equal(a.aggro, b, 'their target'); equal(s.grudge(b, a), 1, 'grudge');
  },
};

process.exitCode = await runChecks(CHECKS, process.argv[2]) ? 1 : 0;
await close();
