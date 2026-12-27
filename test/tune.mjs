// Finds good WEIGHTS for the rivals (js/choices.js) by self-play: in each game half the rivals think with one set and half with
// another, then they swap sides on the same arena, so neither gets the luckier start.
//   node test/tune.mjs --compare '{"foresight":0}' [--games 24]   how the current weights do against a changed set
//   node test/tune.mjs [--rounds 8] [--games 8] [--tries 6]       evolves the weights, checks the result on new arenas and prints it
import { close } from './arena-page.mjs';
import { play, inArena } from './bots.mjs';

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1]; };
const DAYS = 3;

// Runs in the page: gives every other rival of each kind the weights `ours`, and the rest `theirs`.
function split({ ours, theirs, swap }) {
  const s = window.__arena, seen = {};
  s.contenders.filter((t) => !t.isPlayer).forEach((t) => {
    const kind = t.info.pack || t.info.type;
    seen[kind] = (seen[kind] || 0) + 1;
    t.ours = (seen[kind] % 2 === 1) !== swap;
    t.weights = { ...WEIGHTS, ...(t.ours ? ours : theirs) };
  });
}
// How our half did against theirs: average share of the field outlived, plus a little for each kill.
function result() {
  const s = window.__arena, order = s.fallen.map((f) => f.info.name), rivals = s.contenders.filter((t) => !t.isPlayer);
  const kills = (t) => s.fallen.filter((f) => f.cause === `killed by ${t.info.name}`).length;
  const score = (t) => (t.alive ? 1 : order.indexOf(t.info.name) / rivals.length) + 0.1 * kills(t);
  const mean = (list) => list.reduce((sum, t) => sum + score(t), 0) / list.length;
  return mean(rivals.filter((t) => t.ours)) - mean(rivals.filter((t) => !t.ours));
}
// The average lead of `ours` over `theirs`, with its standard error. Above zero is better.
async function duel(ours, theirs, seeds) {
  const leads = await Promise.all(seeds.map(async (seed) => {
    const both = await Promise.all([false, true].map((swap) => inArena(seed, async (page) => {
      await page.evaluate(split, { ours, theirs, swap });
      await page.evaluate(play, { botName: 'ghost', days: DAYS });
      return page.evaluate(result);
    })));
    return (both[0] + both[1]) / 2;
  }));
  const mean = leads.reduce((a, b) => a + b) / leads.length;
  return { mean, error: Math.sqrt(leads.reduce((sum, x) => sum + (x - mean) ** 2, 0) / (leads.length - 1) / leads.length) };
}
const show = ({ mean, error }) => `${mean >= 0 ? '+' : ''}${mean.toFixed(3)} ± ${error.toFixed(3)}`;
const seeds = (name, n) => Array.from({ length: n }, (_, i) => `${name}-${i + 1}`);

const compare = arg('compare', null);
if (compare) console.log(`current weights against ${compare}: ${show(await duel({}, JSON.parse(compare), seeds('compare', Number(arg('games', 24)))))}`);
else {
  const start = await inArena('weights', (page) => page.evaluate(() => WEIGHTS));
  const fixed = ['foresight']; // a switch, not an amount
  const vary = (weights) => Object.fromEntries(Object.entries(weights).map(([k, v]) => [k, fixed.includes(k) || Math.random() < 0.5 ? v : Number((v * Math.exp((Math.random() + Math.random() - 1) * 0.5)).toFixed(3))]));
  let best = start;
  const GAMES = Number(arg('games', 8)), TRIES = Number(arg('tries', 6));
  for (let round = 1; round <= Number(arg('rounds', 8)); round++) {
    const tries = Array.from({ length: TRIES }, () => vary(best)), arenas = seeds(`tune-${round}`, GAMES);
    const scores = await Promise.all(tries.map((w) => duel(w, best, arenas)));
    const top = scores.reduce((a, b, i) => (b.mean > scores[a].mean ? i : a), 0);
    const again = await duel(tries[top], best, seeds(`again-${round}`, GAMES * 2)); // the best of several is partly luck
    const kept = again.mean > again.error;
    if (kept) best = tries[top];
    console.log(`round ${round}: ${show(scores[top])}, again ${show(again)}${kept ? ', kept' : ''}`);
  }
  console.log(`on new arenas, against the weights we started from: ${show(await duel(best, start, seeds('final', GAMES * 4)))}`);
  console.log(JSON.stringify(best));
}
await close();
