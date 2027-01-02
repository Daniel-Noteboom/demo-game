// Headless pacing check: scripted players play whole days, much faster than real time.
//   node test/playtest.mjs --drill [--seeds 30]   chases only: how often each way of escaping works
//   node test/playtest.mjs [--seeds 6] [--days 1] [--bots idle,camper,bank,hider,crafter,diplomat,brawler,tactician,ghost] [--difficulty medium]
// Needs Playwright with Chromium.
import { close } from './arena-page.mjs';
import { play, chase, CHASES, inArena } from './bots.mjs';

const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i < 0 ? fallback : process.argv[i + 1]; };
const SEEDS = Number(arg('seeds', 6)), DAYS = Number(arg('days', 1));
const BOT_NAMES = arg('bots', 'idle,camper,bank,hider,crafter,diplomat,brawler,tactician').split(',');

if (process.argv.includes('--drill')) {
  const POLICIES = ['walk', 'run', 'hide', 'edge'];
  console.log('escapes without a scratch (lowest stamina along the way)');
  // one page per way of escaping
  const table = await Promise.all(POLICIES.map((policy) => inArena('chase', async (page) => {
    const cells = [];
    for (const [, setup] of CHASES) {
      const runs = [];
      for (let i = 1; i <= SEEDS; i++) runs.push(await page.evaluate(chase, { policy, seed: `chase-${i}`, ...setup }));
      const won = runs.filter((r) => r.escaped);
      const left = won.length ? Math.round(won.reduce((sum, r) => sum + r.left, 0) / won.length) : 0;
      cells.push(`${policy} ${String(Math.round((won.length / runs.length) * 100)).padStart(3)}% (${left})`.padEnd(16));
    }
    return cells;
  })));
  CHASES.forEach(([name], i) => console.log(`  ${name.padEnd(24)} ${table.map((cells) => cells[i]).join(' ')}`));
  BOT_NAMES.length = 0;
}
for (const botName of BOT_NAMES) {
  const runs = await Promise.all(Array.from({ length: SEEDS }, (_, i) => inArena(`play-${i + 1}`, (page) => page.evaluate(play, { botName, days: DAYS }), { difficulty: arg('difficulty', 'medium') })));
  const wins = runs.filter(({ days }) => days.at(-1).result === 'victory').length;
  const survived = runs.reduce((n, { days }) => n + days.length - 1 + (days.at(-1).result === 'dead' ? days.at(-1).share : 1), 0) / SEEDS;
  console.log(`\n${botName}: ${wins} of ${SEEDS} won, ${survived.toFixed(1)} days survived on average`);
  runs.forEach(({ days }, i) => days.forEach((d) => {
    console.log(`  seed ${i + 1} day ${d.day}: ${d.result.padEnd(9)} at ${String(d.at).padStart(3)}s, ${String(d.alive).padStart(2)}/24 alive, you ${d.hp} hp${d.pacts.length ? `  [${d.pacts.join(', ')}]` : ''}`);
    if (process.argv.includes('--deaths')) [...d.deaths, `left: ${d.left}`].forEach((x) => console.log(`       ${x}`));
  }));
  ['yours', 'theirs'].forEach((whose, i) => {
    const total = {};
    runs.forEach(({ hits }) => Object.entries(hits[i]).forEach(([key, n]) => { total[key] = (total[key] || 0) + n; }));
    console.log(`  hits (${whose}): ${Object.entries(total).map(([key, n]) => `${key} ${n}`).join(', ')}`);
  });
}
await close();
