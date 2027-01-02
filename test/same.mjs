// Shows that a change to the code changes nothing about play: the same Games, played on this code and on another commit, have to go the same way.
// node test/same.mjs [commit, origin/main if left out] [days, 2 if left out]
import { execFileSync } from 'node:child_process';
import { mkdtemp } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'), [commit = 'origin/main', days = '2'] = process.argv.slice(2);
// Whoever is `stocked` starts with a full pack, as all the others do, and keeps using what is in it.
const GAMES = [['crafter', 'arena-1'], ['tactician', 'arena-2', { stocked: true }], ['diplomat', 'arena-3', { stocked: true }], ['hider', 'arena-4', { stocked: true, start: 'lake' }]];

// Runs in the page: starts the arena over on a clock that doesn't depend on how long the page took to load, and notes every 2 seconds how everyone is.
function prepare({ seed, stocked }) {
  const { game } = window, notes = window.notes = [];
  game.loop.stop();
  let chance = 12345, steps = 0, now = 100000;
  Math.random = () => (chance = (Math.imul(chance, 1103515245) + 12345) & 0x7fffffff) / 0x80000000;
  window.__arena.scene.restart({ seed });
  for (let i = 0; i < 3; i++) game.headlessStep(now += 1000 / 60, 1000 / 60);
  game.loop.now = now;
  const s = window.__arena, { headlessStep } = game, carried = (t) => s.bagOf(t).slots.map((slot) => slot && `${slot.kind} ${slot.n}${slot.full ? ' full' : ''}`);
  if (stocked) {
    const kinds = Object.keys(ITEMS);
    s.tributes.forEach((t, i) => { for (let n = 0; n < CFG.PACK_SLOTS - 1; n++) s.bagOf(t).add(kinds[(i * 5 + n * 3) % kinds.length], 2); });
  }
  game.headlessStep = (...step) => {
    steps += 1;
    if (stocked && steps % 400 === 0) s.useItem((steps / 400) % CFG.PACK_SLOTS);
    headlessStep.apply(game, step);
    if (steps % 120) return;
    notes.push([`day ${s.day}, ${Math.round(s.elapsed)}s`, Object.fromEntries([
      ...s.tributes.map((t) => [t.info.name, [t.x, t.y, t.hp, t.hunger, t.thirst, t.stamina, t.weapon, t.arrows, t.mode, t.cloak, t.heldUntil, t.wounds, carried(t)]]),
      ...s.animals.map((a, i) => [`${a.kind} ${i}`, [a.x, a.y, a.hp, a.mode]]),
      ['things on the ground', s.items.map((i) => [i.kind, i.x, i.y, i.count])], ['what you were told', s.logLines.map((line) => line.text ?? line)],
    ].map(([who, state]) => [who, JSON.stringify(state)]))]);
  };
}

async function playOn(root, [botName, seed, { stocked = false, start = 'field' } = {}]) {
  const { openArena } = await import(path.join(root, 'test/arena-page.mjs')), { play } = await import(path.join(root, 'test/bots.mjs'));
  const { page, errors } = await openArena(seed, { start });
  await page.evaluate(prepare, { seed, stocked });
  const result = await page.evaluate(play, { botName, days: Number(days) }), notes = await page.evaluate(() => window.notes);
  await page.close();
  return { notes: [...notes, ['the end', { result: JSON.stringify(result) }]], errors };
}

// Where the two first part ways, or null.
function parting(before, after) {
  for (let i = 0; i < Math.max(before.length, after.length); i++) {
    const [when, was] = before[i] || ['', {}], [then, is] = after[i] || ['', {}], who = Object.keys({ ...was, ...is }).find((key) => was[key] !== is[key]);
    if (!who) continue;
    const [old = '', now = ''] = [was[who], is[who]], at = [...old].findIndex((letter, n) => letter !== now[n]), near = (text) => text.slice(Math.max(0, at - 80), at + 80);
    return `${when || then}, ${who}\n    before ${near(old)}\n    after  ${near(now)}`;
  }
  return null;
}

const other = path.join(await mkdtemp(path.join(os.tmpdir(), 'same-')), 'other');
execFileSync('git', ['worktree', 'add', '--detach', other, commit], { cwd: HERE, stdio: 'ignore' });
try {
  const waiting = [...GAMES], play = async () => {
    for (let game = waiting.shift(); game; game = waiting.shift()) {
      const [before, after] = await Promise.all([playOn(other, game), playOn(HERE, game)]), wrong = after.errors[0] || parting(before.notes, after.notes);
      console.log(`${wrong ? 'FAIL' : 'ok  '} ${game[0]} in ${game[1]} plays the same as on ${commit}, ${after.notes.length} notes${wrong ? `\n    ${wrong}` : ''}`);
      if (wrong) process.exitCode = 1;
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.floor(os.availableParallelism() / 2)) }, play));
} finally {
  execFileSync('git', ['worktree', 'remove', '--force', other], { cwd: HERE });
}
for (const root of [HERE, other]) await (await import(path.join(root, 'test/arena-page.mjs'))).close();
