// Plays every tutorial (js/lessons.js and those beside it) from start to finish, as someone who does just what it asks: in 2D, 3D and full 3D,
// whose controls are its own. They need a moment to see what is going on, and never walk quite straight, as people do. Fails if a lesson can't be finished that way, if something to make or use has no lesson, or if it touches the run
// you have saved.
//   node test/tutorial.mjs [tutorial] [lesson id]
import { openTutorial, close } from './arena-page.mjs';

const [which, only = ''] = process.argv.slice(2);

// Runs in the page. Returns what went wrong, or null, and how long each step took in seconds.
function learn({ only }) {
  const { game } = window, a = window.__arena, { tutorial: t, player: p, keys } = a, step = 1000 / 60, buttons = { left: false }, took = [];
  const all = [...Object.values(keys), ...Object.values(t.keys).flat()], angle = (to, from = p) => Math.atan2(to.y - from.y, to.x - from.x);
  const target = () => t.mark || (t.step.foe ? t.foe : null) || t.goal, ahead = () => ({ x: p.x + Math.cos(p.rotation) * 100, y: p.y + Math.sin(p.rotation) * 100 });
  const aim = () => { const { x, y } = target() || ahead(); return { x, y }; };
  Object.defineProperty(a.input, 'activePointer', { value: { get buttons() { return buttons.left ? 1 : 0; }, x: 0, y: 0, updateWorldPoint() {} }, configurable: true });
  a.view.aim = aim;
  game.loop.stop();
  let now = game.loop.now || performance.now(), down = false, heading = null;
  const { canLock, camera } = a.view.controls;
  if (canLock) camera.aim = aim;
  a.view.controls.steering = () => heading;
  const run = () => { if (canLock && !a.view.controls.locked) camera.yaw = angle(aim()); now += step; game.headlessStep(now, step); };
  run(); run(); // onto this clock
  const hold = (key, on = true) => { if (on && !key.isDown) key._justDown = true; key.isDown = on; };
  const letGo = () => { buttons.left = false; all.forEach((key) => hold(key, false)); };
  const number = (i) => ({ down: () => hold(t.keys[RECIPE_KEYS[i]][0]), event: () => a.pressNumber(i) }), left = () => { buttons.left = true; };
  // What each press holds down, and for how many ms. One that the arena hears of as it happens also has an event, for when nothing has stopped the game.
  const press = {
    click: { down: left, event: () => a.startSwing(p) }, guard: { down: () => hold(keys.X), ms: 500 }, thrust: { down: () => { hold(keys.X); left(); }, event: () => a.startSwing(p), ms: 420 },
    heavy: { down: () => hold(keys.Q) }, roll: { down: () => hold(keys.SPACE) }, aside: { down: () => hold(keys.SPACE) }, lock: { down: () => hold(t.keys.Tab[0]), event: () => a.view.controls.lockOnto(t.foe) },
    item: number(0), drop: { down: () => { hold(keys.G); hold(t.keys['1'][0]); }, event: () => a.pressNumber(0) }, panel: { down: () => hold(t.keys.C[0]), event: () => { a.craftOpen = true; } },
    talk: { down: () => hold(keys.T), ms: 1700 }, jump: { down: () => hold(keys.V), event: () => a.tryJump(p) }, sleep: { down: () => hold(keys.Z), event: () => a.trySleep() },
    map: { down: () => { hold(t.keys.M[0]); game.scene.getScene('hud').input.keyboard.emit('keydown-M', {}); } }, bindwalk: { down: () => { hold(keys.SHIFT); hold(keys.F); }, ms: 8000, walks: true },
    use: { down: () => hold(keys.E), ms: 8000 }, bind: { down: () => hold(keys.F), ms: 8000 }, build: { down: () => hold(keys.B), event: () => a.buildShelter(), ms: 8000 }, climb: { down: () => hold(keys.R), ms: 300 }, lie: { down: () => hold(keys.H), event: () => a.toggleLying(p), ms: 100 },
    ...Object.fromEntries(RECIPES.map(({ id }, i) => [`make-${id}`, number(i)])),
  };
  // Long enough a click for what the step is about.
  const clickFor = (cue) => (/full/.test(cue.say) ? CFG.CHARGE_MS + 60 : /closes/.test(cue.say) || t.step.name === 'Make it count' ? CFG.AIM_MS + 60 : 30);
  // What to press with nothing asked: what the step asked for before, or for a beast, whatever it takes to bring it down.
  const unasked = () => {
    const cues = t.step.cues || [], ready = cues.find((c, i) => i > 0 && c.when(t) && !(c.unless && c.unless(t))), [first] = cues, beast = t.mark && t.mark.isAnimal ? t.mark : null;
    if (t.step.name === 'Make it count' && a.isHeld(t.foe)) return dist(p, t.foe) < a.stats(p).range * 0.9 ? { press: 'click', say: '' } : null;
    if (beast && beast.crouchUntil && beast.crouchUntil - a.time.now < 200) return { press: 'aside', say: '' };
    if (beast && !a.stats(p).ranged && dist(p, beast) < a.stats(p).range && a.canStrike(p)) return { press: 'click', say: '' };
    if (ready) return ready;
    if (!first || !first.when(t) || (first.unless && first.unless(t)) || (t.step.foe && t.step.done && !a.canStrike(p)) || (first.press === 'heavy' && !a.canMove(p))) return null;
    return cues.length > 1 && a.time.now < p.riposteUntil ? null : first;
  };
  // Where to go with nothing asked.
  const wayTo = () => {
    const { step: now, goal, mark } = t, fetched = now.name === 'Fetch it back' && a.items.find((i) => i.kind === t.lesson.weapon);
    if (goal) return angle(goal);
    if (/whistle/.test(now.todo)) return angle(t.foe); // as the ripples say
    if (/prints/.test(now.todo)) { const [next] = a.tracks.filter(({ who, seen }) => who === t.foe && !seen); if (next && dist(p, next) < 20) next.seen = true; return next ? angle(next) : null; }
    if (fetched) return dist(p, fetched) > 24 ? angle(fetched) : null;
    if (now.name === 'Make it count' && a.isHeld(t.foe) && dist(p, t.foe) > 45) return angle(t.foe);
    return mark && mark.isAnimal && !a.stats(p).ranged && dist(p, mark) > a.stats(p).range * 0.7 ? angle(mark) : null;
  };
  // A moment to take in where you are, each time a step starts or starts over.
  const REACTS = 1200, LOOKS = 350, startStep = t.startStep.bind(t);
  let readyAt = 0, lookAt = 0;
  t.startStep = (at) => { startStep(at); readyAt = a.time.now + REACTS; };
  for (const { id } of t.lessons.filter((lesson) => !only || lesson.id === only)) {
    t.begin(t.lessons.findIndex((lesson) => lesson.id === id));
    for (let at = 0; at < t.steps.length; at++) {
      let frames = 0, releaseAt = 0, restUntil = 0, asked = null;
      for (; t.at === at && !t.finished; frames++) {
        const clock = a.time.now, { todo = '' } = t.step;
        if (frames > 60 * 60) return { problem: `${id}, ${t.step.name}: not done after a minute (${t.count} of ${t.times}, ${t.advice})`, took };
        if (p.hp < 1 || a.over) return { problem: `${id}, ${t.step.name}: someone died`, took };
        if (down && clock >= releaseAt && !t.cue) { letGo(); down = false; restUntil = clock + 250; }
        if (t.cue && t.cue !== asked) { letGo(); down = false; }
        asked = t.cue;
        const cue = t.cue || (!down && clock > restUntil && !t.nextAt && !(t.helping && t.cued < (t.step.cues || []).length && !(t.mark && t.mark.isAnimal)) ? unasked() : null);
        const ready = clock > readyAt;
        if (!down && (t.cue || !ready)) heading = null;
        else if (!down && (clock > lookAt || heading === null || wayTo() === null)) { const way = wayTo(); heading = way === null ? null : way + Math.sin(frames) * 0.15; lookAt = clock + LOOKS; }
        if (cue && !down && (ready || t.cue) && (!t.cue || t.armed)) {
          const { down: push, event, walks, ms = 60 } = press[cue.press];
          if (cue.press === 'aside') heading = angle(t.mark) + Math.PI / 2; else if (!walks && (ms > 1000 || (event && cue.press !== 'click'))) heading = null;
          push();
          if (!t.cue && event) event();
          down = true;
          releaseAt = clock + (cue.press === 'click' ? clickFor(cue) : /^Tap/.test(cue.say) ? 200 : ms);
        }
        const runs = /old Space/.test(todo) && t.goal && !t.cue && (t.memo.chased || !/^Walk in/.test(todo));
        if (!down && !t.cue) { hold(keys.SPACE, ready && !!runs); hold(keys.SHIFT, /Hold Shift/.test(todo)); }
        if (t.step.name === 'Fetch it back' && !down) hold(keys.E, frames % 20 < 5);
        run();
      }
      took.push([`${id}: ${t.steps[at].name}`, Math.round(frames / 6) / 10]);
      letGo(); down = false; heading = null;
    }
    for (let i = 0; i < 20; i++) run();
  }
  if (localStorage.getItem('arena-run') !== 'mine') return { problem: 'the saved run was touched', took };
  return { problem: null, took };
}

// Runs in the page too: what there is to make or carry that no lesson has you make or use.
function untaught() {
  const steps = Object.values(TUTORIALS).flatMap(({ lessons }) => lessons.flatMap((lesson) => lesson.steps.map((step) => ({ ...lesson, ...step })))), said = JSON.stringify(steps.map(({ label, name, say }) => [label, name, say])).toLowerCase();
  const handled = new Set(steps.flatMap(({ makes, pack, weapon, armed }) => [makes && makes.id, ...Object.keys({ ...(makes && makes.cost), ...pack }), weapon, armed]));
  return [...RECIPES.filter(({ id }) => !steps.some(({ makes }) => makes && makes.id === id)).map(({ id }) => `making ${id}`), ...Object.keys(ITEMS).filter((id) => !handled.has(id) && !said.includes(labelOf(id).toLowerCase()))];
}

const play = async (tutorial, view) => {
  const { page, errors } = await openTutorial(tutorial, { view }), { problem, took } = await page.evaluate(learn, { only });
  const missing = await page.evaluate(untaught);
  await page.close();
  took.forEach(([name, seconds]) => console.log(`      ${String(seconds).padStart(5)} s  ${name}`));
  const wrong = problem || errors[0] || (missing.length ? `no lesson for ${missing.join(', ')}` : null);
  console.log(`${wrong ? 'FAIL' : 'ok  '}  the ${tutorial} tutorial, in ${view}${wrong ? `\n        ${wrong}` : ''}`);
  return !wrong;
};
const passed = [];
for (const tutorial of which ? [which] : ['attack', 'moving', 'survival', 'crafting', 'items', 'animals', 'allies', 'dangers']) passed.push(...await Promise.all(['2d', '3d', 'full'].map((view) => play(tutorial, view)))); // all at once runs out of memory
await close();
process.exit(passed.every(Boolean) ? 0 : 1);
