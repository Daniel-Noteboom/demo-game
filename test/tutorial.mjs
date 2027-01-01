// Plays every tutorial (js/lessons.js) from start to finish, as someone who does just what it asks: in 2D, and in full 3D, whose controls
// are its own. Fails if a lesson can't be finished that way, or if it touches the run you have saved.
//   node test/tutorial.mjs [lesson id]
import { openTutorial, close } from './arena-page.mjs';

const [only = ''] = process.argv.slice(2);

// Runs in the page. Returns what went wrong, or null, and how long each step took in seconds.
function learn({ only }) {
  const { game } = window, a = window.__arena, { tutorial: t, player: p, keys } = a, step = 1000 / 60, buttons = { left: false, right: false }, took = [];
  const aim = () => ({ x: t.foe.x, y: t.foe.y }), pointer = { get buttons() { return (buttons.left ? 1 : 0) + (buttons.right ? 2 : 0); }, x: 0, y: 0, updateWorldPoint() {} };
  Object.defineProperty(a.input, 'activePointer', { value: pointer, configurable: true });
  a.view.aim = aim;
  game.loop.stop();
  let now = game.loop.now || performance.now(), down = false;
  const { canLock, camera } = a.view.controls;
  if (canLock) camera.aim = aim;
  const run = () => { if (canLock && !a.view.controls.locked) camera.yaw = Math.atan2(t.foe.y - p.y, t.foe.x - p.x); now += step; game.headlessStep(now, step); };
  run(); run(); // onto this clock
  let closing = false; // walking up to them
  a.view.controls.steering = () => (closing ? Math.atan2(t.foe.y - p.y, t.foe.x - p.x) : null);
  const key = (k, on) => { k.isDown = on; };
  const let_go = () => { buttons.left = false; [keys.X, keys.Q, keys.SPACE, keys.E, keys.W, t.oneKey, t.tabKey].forEach((k) => key(k, false)); };
  const press = {
    click() { buttons.left = true; }, guard() { key(keys.X, true); }, thrust() { key(keys.X, true); buttons.left = true; }, heavy() { key(keys.Q, true); },
    roll() { key(keys.SPACE, true); }, item() { key(t.oneKey, true); }, lock() { key(t.tabKey, true); },
  };
  // A press when nothing has stopped the game also has to reach what listens for it as it happens.
  const event = { click: () => a.startSwing(p), thrust: () => a.startSwing(p), item: () => a.useItem(0), lock: () => a.view.controls.lockOnto(t.foe) };
  // Long enough a click for what the step is about.
  const clickFor = (cue) => (/full/.test(cue.say) ? CFG.CHARGE_MS + 60 : /closes/.test(cue.say) ? CFG.AIM_MS + 60 : t.step.name === 'Make it count' ? CFG.AIM_MS + 60 : 30);
  const lessons = t.lessons.map(({ id }, i) => [id, i]).filter(([id]) => !only || id === only);
  for (const [id, index] of lessons) {
    t.begin(index);
    for (let at = 0; at < t.steps.length; at++) {
      let frames = 0, next = 0, releaseAt = 0, restUntil = 0, asked = null;
      for (; t.at === at && !t.finished; frames++) {
        if (frames > 60 * 60) return { problem: `${id}, ${t.step.name}: not done after a minute (${t.count} of ${t.times}, ${t.advice})`, took };
        const cues = t.step.cues || [], clock = a.time.now;
        if (p.hp < 1 || a.over) return { problem: `${id}, ${t.step.name}: someone died`, took };
        if (down && clock >= releaseAt && !t.cue) { let_go(); down = false; restUntil = clock + 250; }
        if (t.cue && t.cue !== asked) { let_go(); down = false; }
        asked = t.cue;
        const netted = t.step.name === 'Make it count' && a.isHeld(t.foe);
        closing = netted && dist(p, t.foe) > 45;
        let cue = t.cue;
        if (!cue && !down && clock > restUntil && !t.nextAt && !(t.helping && t.cued < cues.length)) { // on your own now
          cue = netted ? { press: 'click', say: '', alone: true } : cues.find((c, i) => i > 0 && c.when(t)) || (cues[0] && cues[0].when(t) && a.canStrike(p) && (cues[0].press !== 'heavy' || a.canMove(p)) ? cues[0] : null);
          if (cue && !netted && cues.length > 1 && cue === cues[0] && clock < p.riposteUntil) cue = null;
        } else if (!cue && netted && !down) cue = { press: 'click', say: '', alone: true };
        if (cue && !down && (!t.cue || t.armed)) {
          press[cue.press]();
          if (!t.cue && event[cue.press]) event[cue.press]();
          down = true;
          releaseAt = clock + (cue.press === 'guard' ? 500 : cue.press === 'click' ? clickFor(cue) : cue.press === 'thrust' ? 420 : 60);
        }
        if (t.step.name === 'Fetch it back') { // walk over and press E
          const item = a.items.find((i) => i.kind === t.lesson.weapon);
          if (item && frames === 90) { p.body.reset(item.x, item.y); p.setPosition(item.x, item.y); }
          if (frames > 95) { key(keys.E, frames % 20 < 5); keys.E._justDown = frames % 20 === 0; }
        }
        run();
      }
      took.push([`${id}: ${t.steps[at].name}`, Math.round(frames / 6) / 10]);
      let_go(); down = false;
    }
    for (let i = 0; i < 20; i++) run();
  }
  if (localStorage.getItem('arena-run') !== 'mine') return { problem: 'the saved run was touched', took };
  return { problem: null, took };
}

const play = async (view) => {
  const { page, errors } = await openTutorial('attack', { view }), { problem, took } = await page.evaluate(learn, { only });
  await page.close();
  took.forEach(([name, seconds]) => console.log(`      ${String(seconds).padStart(5)} s  ${name}`));
  const wrong = problem || errors[0];
  console.log(`${wrong ? 'FAIL' : 'ok  '}  the attack tutorial, in ${view}${wrong ? `\n        ${wrong}` : ''}`);
  return !wrong;
};
const passed = await Promise.all(['2d', 'full'].map(play));
await close();
process.exit(passed.every(Boolean) ? 0 : 1);
