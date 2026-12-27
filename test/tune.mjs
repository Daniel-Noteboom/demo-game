// Finds good WEIGHTS for the rivals (js/choices.js) by self-play, and measures whether a change makes them better.
//   node test/tune.mjs [--games 240]                              tunes the weights and says whether they do better on new arenas (about 30 minutes)
//   node test/tune.mjs --compare '{"hunt":0.8}' [--games 24]      the current weights against changed ones, half the rivals each
//   node test/tune.mjs --fights [--games 60]                      does looking ahead pick better fights than comparing strength?
import { close } from './arena-page.mjs';
import { play, inArena } from './bots.mjs';

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1]; };
const mean = (list) => (list.length ? list.reduce((a, b) => a + b, 0) / list.length : 0);
const signed = (x) => `${x >= 0 ? '+' : ''}${x.toFixed(3)}`;
const seeds = (name, n) => Array.from({ length: n }, (_, i) => `${name}-${i + 1}`);
const DAYS = 2, SWITCHES = ['foresight']; // on or off, so not tuned

// One game without you. Each rival thinks with weights[i], or as usual if there is none. Returns each one's score:
// the share of the field they outlived, and a quarter for each kill, so that hiding all day isn't the best answer.
const game = (seed, weights) => inArena(seed, async (page) => {
  await page.evaluate((all) => window.__arena.contenders.forEach((t, i) => { t.weights = { ...WEIGHTS, ...all[i] }; }), weights);
  await page.evaluate(play, { botName: 'ghost', days: DAYS });
  return page.evaluate(() => {
    const s = window.__arena, order = s.fallen.map((f) => f.info.name);
    return s.contenders.map((t) => (t.isPlayer ? null : (t.alive ? 1 : order.indexOf(t.info.name) / s.contenders.length) + 0.25 * s.fallen.filter((f) => f.cause === `killed by ${t.info.name}`).length));
  });
});

// Half the rivals think with `ours` and half with `theirs`, then they swap on the same arena, so neither gets the luckier start.
async function duel(ours, theirs, arenas) {
  const leads = await Promise.all(arenas.map(async (seed) => mean(await Promise.all([0, 1].map(async (swap) => {
    const scores = await game(seed, Array.from({ length: 24 }, (_, i) => (i % 2 === swap ? ours : theirs)));
    const half = (n) => mean(scores.filter((score, i) => score !== null && i % 2 === n));
    return half(swap) - half(1 - swap);
  })))));
  return { lead: mean(leads), error: Math.sqrt(mean(leads.map((x) => (x - mean(leads)) ** 2)) / (leads.length - 1)) };
}
const show = ({ lead, error }) => `${signed(lead)} ± ${error.toFixed(3)}`;

// Every rival in every game gets their own slightly different weights. Whatever the ones who did well had more of, turn up.
async function tune(weights, games) {
  const names = Object.keys(weights).filter((k) => !SWITCHES.includes(k));
  const nudge = () => Object.fromEntries(names.map((k) => [k, (Math.random() + Math.random() - 1) * 0.8]));
  const samples = (await Promise.all(seeds('tune', games).map(async (seed) => {
    const nudges = Array.from({ length: 24 }, nudge);
    const scores = await game(seed, nudges.map((n) => ({ ...weights, ...Object.fromEntries(names.map((k) => [k, weights[k] * Math.exp(n[k])])) })));
    return scores.map((score, who) => ({ who, score, nudges: nudges[who] })).filter((x) => x.score !== null);
  }))).flat();
  // some rivals are simply stronger, so compare each with their own average
  const usual = Array.from({ length: 24 }, (_, who) => mean(samples.filter((x) => x.who === who).map((x) => x.score)));
  const next = { ...weights };
  names.forEach((k) => {
    const size = mean(samples.map((x) => x.nudges[k] ** 2)), slope = mean(samples.map((x) => (x.score - usual[x.who]) * x.nudges[k])) / size;
    const error = Math.sqrt(mean(samples.map((x) => (x.score - usual[x.who]) ** 2)) / size / samples.length);
    const sure = slope / error; // with this many weights, some reach 1 by luck alone
    if (Math.abs(sure) > 2) next[k] = Number((weights[k] * Math.exp(Math.max(-0.5, Math.min(0.5, 0.15 * sure)))).toFixed(2));
    console.log(`  ${k.padEnd(9)} ${signed(slope)} ± ${error.toFixed(3)}${next[k] === weights[k] ? '' : `   ${weights[k]} to ${next[k]}`}`);
  });
  return next;
}

// Runs in the page: forces fights between random pairs, and says what each way of judging thought of them and how they went for
// the one who started it: 1 for a kill, -1 for dying, less the health it cost.
function fights(n) {
  const s = window.__arena, { game } = window, rnd = new Phaser.Math.RandomDataGenerator([s.seed]), kinds = [null, 'stoneknife', 'woodspear', 'knife', 'spear', 'axe', 'bow'];
  let now = performance.now();
  game.loop.stop();
  s.elapsed = CFG.OPENING_SECONDS + 1;
  Object.assign(s, { endDay() {}, updateShow() {}, updateTrust() {}, killsDue: () => Infinity, kill(t) { t.hp = 0; } });
  s.aliveAnimals().forEach((a) => { a.alive = false; a.body.enable = false; });
  const rivals = s.contenders.filter((t) => !t.isPlayer);
  rivals.forEach((t) => { t.pack = null; });
  return Array.from({ length: n }, () => {
    s.elapsed = 70;
    s.items.slice().forEach((i) => s.removeItem(i));
    s.player.body.reset(CFG.WORLD - 60, CFG.WORLD - 60);
    Object.assign(s.player, { hp: 100, hunger: 100, thirst: 100 });
    const pair = rnd.shuffle([...rivals]).slice(0, 2), [a, b] = pair, gap = rnd.between(90, 260), angle = rnd.realInRange(0, Math.PI * 2);
    rivals.forEach((t) => { t.alive = pair.includes(t); t.body.reset(60, 60); });
    let at;
    do at = { x: rnd.between(500, 2100), y: rnd.between(500, 2100) }; while (s.inPond(at.x, at.y, 1.5));
    pair.forEach((t, i) => {
      const weapon = rnd.pick(kinds), x = at.x + i * Math.cos(angle) * gap, y = at.y + i * Math.sin(angle) * gap;
      t.body.reset(x, y);
      t.setPosition(x, y);
      Object.assign(t, {
        hp: rnd.pick([100, 90, 70, 55, 40, 20]), hunger: 100, thirst: 100, stamina: 100, winded: false, weapon, arrows: weapon === 'bow' ? 6 : 0, bag: new Pack(), wounds: s.freshWounds(),
        mode: 'wander', aggro: null, lost: null, target: null, dest: null, plan: null, foresaw: null, choice: null, job: null, up: null, climbing: null, windupUntil: 0, restUntil: 0, thinkAt: 0, notice: {}, mind: { people: {}, wrongs: {} },
      });
    });
    s.remember(a, b);
    s.remember(b, a);
    const judge = (foresight) => { a.weights = { ...WEIGHTS, foresight }; return s.wantsFight(a, b); };
    const ahead = judge(1), strength = judge(0), { hp } = a;
    s.startFight(a, b);
    for (let i = 0; i < 60 * 24 && a.hp > 0 && b.hp > 0; i++) { now += 1000 / 60; game.headlessStep(now, 1000 / 60); }
    return { ahead, strength, killed: b.hp <= 0, value: a.hp <= 0 ? -1 : (b.hp <= 0 ? 1 : 0) + Math.min(0, a.hp - hp) / 100 };
  });
}

const start = await inArena('weights', (page) => page.evaluate(() => WEIGHTS));
if (process.argv.includes('--fights')) {
  const all = (await Promise.all(seeds('fights', 4).map((seed) => inArena(seed, (page) => page.evaluate(fights, Number(arg('games', 60))))))).flat();
  [['looking ahead', 'ahead'], ['comparing strength', 'strength']].forEach(([name, key]) => {
    const chosen = all.filter((f) => f[key]);
    console.log(`${name}: starts ${chosen.length} of ${all.length} fights, kills in ${Math.round(mean(chosen.map((f) => (f.killed ? 1 : 0))) * 100)}%, worth ${signed(mean(chosen.map((f) => f.value)))}`);
  });
} else if (arg('compare', null)) {
  console.log(`current weights against the change: ${show(await duel(start, { ...start, ...JSON.parse(arg('compare')) }, seeds('compare', Number(arg('games', 24)))))}`);
} else {
  const games = Number(arg('games', 240)), tuned = await tune(start, games);
  const result = await duel(tuned, start, seeds('final', Math.ceil(games / 4)));
  console.log(`on new arenas, tuned against untuned: ${show(result)}, so ${result.lead > 2 * result.error ? 'use these' : 'no clear gain: keep the old ones'}`);
  console.log(JSON.stringify(tuned));
}
await close();
