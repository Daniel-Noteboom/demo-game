// Visits the Training Centre (js/hall.js): everyone finds something to do and stays in the room, in every view; and what you promise there holds in the arena.
//   node test/hall.mjs [words in a check's name]
import { openHall, close } from './arena-page.mjs';

const filter = process.argv[2] || '';

// Runs in the page: small helpers, then the check itself.
function runCheck(source) {
  const { game } = window;
  game.loop.stop();
  let t = game.loop.now || performance.now();
  const here = () => { window.s = window.__arena; window.p = s.player; window.h = s.tutorial; };
  Object.assign(window, {
    run(seconds, each = () => {}) { for (let i = 0; i < Math.ceil(seconds * 60); i++) { t += 1000 / 60; game.headlessStep(t, 1000 / 60); each(); } here(); },
    ok(value, what) { if (!value) throw new Error(what); },
    equal(got, want, what) { if (got !== want) throw new Error(`${what}: expected ${want}, got ${got}`); },
    put(o, x, y) { o.body.reset(x, y); o.setPosition(x, y); },
    rivals: () => s.tributes.filter((o) => !o.isPlayer),
    oneWho: (fits) => rivals().find(fits),
    stranger: () => oneWho((o) => sortOf(s, o) === 'bold' || sortOf(s, o) === 'shy'),
    hold(key, down = true) { if (down && !s.keys[key].isDown) s.keys[key]._justDown = true; s.keys[key].isDown = down; },
    promise(o, kind) { h.talkTo(o); h.pick(h.open.offers.findIndex((offer) => offer.kind === kind)); const made = h.promises.at(-1); h.close(); return made; },
    training: () => game.scene.getScene('training'),
    // out of the hall and into these Games, past the countdown
    begin() { h.leave(); run(0.6); training().enter(); run(0.6); here(); CFG.COUNTDOWN && s.countTo(0); s.countdown = null; run(0.1); },
  });
  here();
  run(0.1);
  try { (0, eval)(`(${source})`)(); return null; } catch (e) { return e.stack.split('\n').slice(0, 3).join(' '); }
}

const CHECKS = {
  'everyone trains, moves on and stays in the room': () => {
    const places = new Map(rivals().map((o) => [o, new Set()])), idle = new Map(rivals().map((o) => [o, 0])); let out = 0, worst = 0;
    run(100, () => rivals().forEach((o) => { if (!h.isInside(o)) out += 1; const post = h.crowd.postOf(o); if (post) { places.get(o).add(post.place); idle.set(o, 0); } else { idle.set(o, idle.get(o) + 1 / 60); worst = Math.max(worst, idle.get(o)); } }));
    equal(out, 0, 'frames outside'); ok(worst < 25, `someone wandered for ${worst.toFixed(0)} s`);
    const few = [...places].filter(([, seen]) => seen.size < 3); ok(!few.length, `${few.map(([o]) => o.info.name)} did too little`);
    ok(rivals().every((o) => o.alive && o.hp === 100), 'nobody is hurt'); ok(!s.items.length, 'nothing is left lying about');
  },
  'the walls hold, and the camera stays inside them': () => {
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([x, y]) => { put(p, CENTER + x * 120 - 20, CENTER + y * 90 + (x ? -75 : 0)); s.view.controls.steering = () => Math.atan2(y, x); run(4); ok(h.isInside(p, 5), `you walked out to ${p.x - CENTER}, ${p.y - CENTER}`); });
    const { lens, stage } = s.view; if (lens && lens.level) [0, 1, 2, 3, 4, 5].forEach((a) => { s.view.cutTo(a); run(1); const { x, z } = stage.camera.position; ok(h.isInside({ x: x * UNIT, y: z * UNIT }), `the camera is outside, looking ${a}`); });
  },
  'looking at someone who trains shows their best skill': () => {
    const o = oneWho((one) => h.crowd.isTraining(one) && !one.climbing && !one.up && one.body.velocity.length() < 1), a = h.crowd.postOf(o).at.facing + Math.PI;
    s.view.controls.turn = () => {}; rivals().forEach((one) => { if (one !== o) h.watched.push(one.index); });
    put(p, o.x + Math.cos(a) * 60, o.y + Math.sin(a) * 60); p.setRotation(a + Math.PI); run(CFG.HALL_WATCH_SECONDS + 0.5);
    ok(h.watched.includes(o.index), `it is known: ${JSON.stringify([o.info.name, h.crowd.postOf(o), dist(o, p), s.steering, p.rotation, a + Math.PI, h.watchShare, h.near && h.near.info.name])}`); ok(s.view.labelOf(o).includes(TALENTS[o.info.talent].label), 'it shows');
  },
  'a talk stops the clock, and only an offer taken costs one': () => {
    const o = stranger(); put(p, o.x + 30, o.y + 30); run(0.1); hold('T'); run(0.05); ok(h.open, 'T opens it'); const { left } = h; run(1); equal(h.left, left, 'time stands'); ok(h.close(), 'closed'); hold('T', false); equal(h.talks, CFG.HALL_TALKS, 'free so far');
    promise(o, 'enemy'); equal(h.talks, CFG.HALL_TALKS - 1, 'one less'); h.talkTo(o); equal(h.open.offers.length, 0, 'nothing more to say'); h.close();
  },
  'who would hear what': () => {
    const bars = (o) => { h.talkTo(o); const { offers } = h.open; h.close(); return Object.fromEntries(offers.map(({ kind, bar }) => [kind, bar])); }, career = oneWho((o) => o.info.pack), band = oneWho((o) => sortOf(s, o) === 'band');
    ok(bars(career).ally && bars(career).owes && !bars(career).enemy, 'a Career'); ok(bars(band).ally && !bars(band).owes, 'a band'); ok(bars(s.partner).enemy && !bars(s.partner).ally, 'your partner');
    promise(stranger(), 'ally'); ok(bars(s.partner).ally, 'one alliance only');
  },
  'time runs out, and the choices show what you promised': () => {
    const o = stranger(); promise(o, 'owes'); const { seed } = s, names = ALL_TRIBUTES.slice(1).map(({ talent }) => talent).join(); h.left = 0.1; run(1);
    ok(training().scene.isActive(), 'back at the choices'); equal(training().seed, seed, 'the same Games'); equal(ALL_TRIBUTES.slice(1).map(({ talent }) => talent).join(), names, 'the same people');
    const words = () => training().made.map((one) => one.text || '').join('|'); ok(words().includes(`${o.info.name} won't attack you`), 'it says so'); equal(localStorage.getItem('arena-run'), 'mine', 'your saved run is untouched');
    training().change(() => training().drawLots()); ok(!words().includes('OWES YOU') && training().seed !== seed, 'other Games know nothing of it');
  },
  'your partner runs with you from the gong': () => {
    promise(s.partner, 'ally'); begin(); ok(s.isAlly(s.partner), 'allies'); equal(Math.round(s.pact.loyalty), CFG.PROMISED_LOYALTY, 'loyalty'); ok(!s.indoors && s.trees.length > 50, 'in the arena');
    const [foe] = rivals().filter((one) => one !== s.partner); rivals().forEach((one) => { if (one !== s.partner && one !== foe) s.kill(one, '', null, true); }); put(foe, 60, 60); s.isFinale = () => false; let near = Infinity; run(8, () => { near = Math.min(near, dist(s.partner, p)); }); ok(near < 100, `they come to you, no nearer than ${near.toFixed(0)}`);
  },
  'a stranger who promised waits at your pond, and joins you': () => {
    const { index } = stranger(); promise(s.tributes[index], 'ally'); begin(); const o = s.tributes[index]; ok(!s.pact, 'not yet'); ok(o.sworn && !o.rushes, 'they skip the horn');
    rivals().forEach((one) => { if (one !== o && one !== s.partner) s.kill(one, '', null, true); }); CFG.PARTNER_UNTIL = 0; CFG.PACT_MIN_FIELD = 0; s.elapsed = CFG.BLOODBATH_SECONDS + 1; p.concealed = false; put(p, 60, 60); s.stirThingsUp = () => {}; s.sendGifts = () => {};
    let waited = false; for (let i = 0; i < 75 && !waited; i++) { run(1); Object.assign(p, { hp: 100, hunger: 100, thirst: 100 }); waited = o.choice === 'await' && s.isBeside(o, s.meetingPond()); } ok(waited, `they are at the pond, not ${Math.round(dist(o, s.meetingPond()))} px from it, ${o.choice} ${o.mode}`);
    put(p, o.x + 40, o.y); hold('T'); run(CFG.TALK_SECONDS + 0.3); ok(s.isAlly(o), 'allies');
  },
  'someone you fed leaves you be, and you start hungrier': () => {
    const { index } = stranger(); promise(s.tributes[index], 'owes'); begin(); const o = s.tributes[index]; ok(s.owes(o, p) && s.honours(o, p), 'owes you'); ok(Math.abs(p.hunger - 100 + CFG.SHARE_COST) < 2, `food ${p.hunger}`);
  },
  'an enemy comes looking for you': () => {
    const o = stranger(), { index } = o, favor = Math.max(0, s.firstImpression(p)); promise(o, 'enemy'); begin(); const foe = s.tributes[index]; equal(p.favor, favor + CFG.TAUNT_FAVOR, 'the crowd likes it');
    rivals().forEach((one) => { if (one !== foe) s.kill(one, '', null, true); }); s.isFinale = () => false; s.elapsed = CFG.BLOODBATH_SECONDS + 1; s.stirThingsUp = () => {}; put(p, 500, 500); put(foe, CFG.WORLD - 600, CFG.WORLD - 700); foe.weapon = 'knife';
    const far = dist(foe, p); let near = far; run(30, () => { Object.assign(p, { hp: 100, hunger: 100, thirst: 100 }); Object.assign(foe, { hp: 100, hunger: 100, thirst: 100 }); near = Math.min(near, dist(foe, p)); }); ok(near < far - 800, `${far.toFixed(0)} px away, then ${near.toFixed(0)}`);
  },
  'a retry of the first day keeps your promises, and so does a saved run': () => {
    const { index } = stranger(); promise(s.tributes[index], 'enemy'); promise(s.partner, 'ally'); begin(); const { seed, snapshot, prelude, retries } = s;
    s.scene.restart({ seed, snapshot, prelude, retries: retries + 1 }); run(0.2); ok(s.isAlly(s.partner) && s.tributes[index].feud && s.tributes[index].grudge, 'on a retry');
    const kept = Run.load(); s.scene.restart(Run.resume(kept)); run(0.2); ok(s.isAlly(s.partner) && s.tributes[index].feud, 'after a reload');
    const later = s.takeSnapshot(); s.scene.restart({ seed, snapshot: { ...later, day: 2 }, prelude, retries: 0 }); run(0.2); equal(s.day, 2, 'the next day'); ok(s.tributes[index].feud && p.favor < 60, 'still an enemy, and the favor counted once');
  },
};

const views = { everyone: ['2d'], 'the walls': ['2d', 'full'] }, jobs = Object.entries(CHECKS).filter(([name]) => name.includes(filter)).flatMap(([name, check]) => (Object.entries(views).find(([start]) => name.startsWith(start)) || [0, ['2d']])[1].map((view) => ({ name, check, view }))), total = jobs.length;
let failed = 0;
const worker = async () => {
  while (jobs.length) {
    const { name, check, view } = jobs.shift(), { page, errors } = await openHall('hall-1', { view, cast: '' });
    const problem = await page.evaluate(runCheck, check.toString()) || errors[0];
    await page.close();
    console.log(`${problem ? 'FAIL' : 'ok  '}  ${name} (${view})${problem ? `\n        ${problem}` : ''}`);
    failed += problem ? 1 : 0;
  }
};
await Promise.all([worker(), worker(), worker()]);
await close();
console.log(`${total - failed} of ${total} passed`);
process.exit(failed ? 1 : 0);
