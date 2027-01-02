// Visits the Training Centre (js/hall.js): everyone finds something to do and stays in the room, in every view; and what you promise there holds in the arena.
//   node test/hall.mjs [words in a check's name]
import { openHall, close } from './arena-page.mjs';

const filter = process.argv[2] || '';

// Runs in the page: small helpers, then the check itself.
function runCheck({ source, skilled }) {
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
    stranger: () => { const o = oneWho((one) => sortOf(s, one) === 'bold' || sortOf(s, one) === 'shy'); o.sawYou = 'well'; return o; },
    hold(key, down = true) { if (down && !s.keys[key].isDown) s.keys[key]._justDown = true; s.keys[key].isDown = down; },
    promise(o, kind) { h.talkTo(o); h.pick(h.open.offers.findIndex((offer) => offer.kind === kind)); const made = h.promises.at(-1); h.close(); return made; },
    training: () => game.scene.getScene('training'),
    // out of the hall and into these Games, past the countdown
    begin() { h.leave(); run(0.6); training().enter(); run(0.6); here(); CFG.COUNTDOWN && s.countTo(0); s.countdown = null; run(0.1); },
  });
  here();
  run(0.1);
  window.SKILLED = (0, eval)(`(${skilled})`);
  try { (0, eval)(`(${source})`)(); return null; } catch (e) { return e.stack.split('\n').slice(0, 3).join(' '); }
}

// What it takes to do well at each station, as someone with quick hands would.
const SKILLED = () => {
  const c = s.view.controls, face = (at) => { c.turn = (one) => one.setRotation(at); if (c.canLock) Object.defineProperty(c, 'ahead', { get: () => at, configurable: true }); }, tap = (key) => { hold(key); }, free = () => ['E', 'SPACE', 'X'].forEach((key) => hold(key, false));
  return {
    sparring(run) { const { foe } = run; face(Phaser.Math.Angle.Between(p.x, p.y, foe.x, foe.y)); c.steering = () => (dist(p, foe) > 50 ? p.rotation : null); hold('X', !!foe.windupUntil && foe.windupUntil - s.time.now < 220); if (!foe.windupUntil && dist(p, foe) < 62) s.startSwing(p); },
    archery() { face(Phaser.Math.Angle.Between(p.x, p.y, CENTER - 334, CENTER - 150)); c.steering = () => null; if (!p.windupUntil) s.startSwing(p); },
    run(run) { const at = run.drill.aim(run), way = Phaser.Math.Angle.Between(p.x, p.y, at.x, at.y); face(way); c.steering = () => way; hold('SPACE', !p.winded && p.stamina > (p.running ? 24 : 55)); const ahead = s.hurdles ? Math.cos(way) : 0; if (RUN_LOGS.some(({ x }) => { const d = (CENTER + x - p.x) * Math.sign(ahead || 1); return d > 20 && d < 52; })) s.tryJump(p); },
    listening(run) { face(run.from ?? p.rotation); },
    climbing(run) { hold('E', false); const { meter } = run; if (meter && run.time > 0.4 && meter.at > meter.from + 0.04 && meter.at < meter.to - 0.04) tap('E'); },
    fire(run) { hold('E', run.heat < 0.62); },
    crafts(run) { if (run.ready && !run.judged) h.pick(run.round.right[run.given]); },
    glass() { const { glass } = h, late = (p.windupUntil || s.time.now + 550) + 190, x = CENTER + GAMEMAKERS[3].x + Math.sin((late / SESSION.SWAY_MS) * Math.PI * 2) * SESSION.SWAY; face(Phaser.Math.Angle.Between(p.x, p.y, x, glass.y)); c.steering = () => null; if (!p.windupUntil && h.practice.time > 0.5) s.startSwing(p); },
    free,
  };
};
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
  'every station can be done well, or badly': () => {
    const bot = SKILLED(), shares = {}; rivals().forEach((o) => { o.sawYou = null; });
    Object.keys(STATIONS).forEach((id) => [true, false].forEach((tries) => {
      const { x, y } = inHall([STATIONS[id].x, STATIONS[id].y]); put(p, x, y); h.left = 180; h.train(id); const go = h.practice; let share = 0;
      for (let i = 0; i < 60 * 60 && h.practice; i++) { if (tries) (bot[id] || bot.crafts)(go); run(1 / 60); share = go.share; }
      bot.free(); ok(!h.practice, `${id} ends`); ok(!p.weapon && !p.climbing && !h.crowd.busy, `${id} leaves you as you were`); shares[`${id}${tries ? '' : ', idle'}`] = Math.round(share * 100); run(0.5);
    }));
    Object.keys(STATIONS).forEach((id) => { ok(shares[id] >= 70, `${id}: ${JSON.stringify(shares)}`); ok(shares[`${id}, idle`] < 35, `${id} idle: ${JSON.stringify(shares)}`); });
    if (h.open) h.close(); equal(Object.values(h.trained).reduce((a, b) => a + b, 0), CFG.HALL_POINTS, 'points'); ok(h.skill, 'a skill');
  },
  'a talk stops the clock, and only an offer taken costs one': () => {
    const o = stranger(); put(p, o.x + 30, o.y + 30); run(0.1); hold('T'); run(0.05); ok(h.open, 'T opens it'); const { left } = h; run(1); equal(h.left, left, 'time stands'); ok(h.close(), 'closed'); hold('T', false); equal(h.talks, CFG.HALL_TALKS, 'free so far');
    promise(o, 'enemy'); equal(h.talks, CFG.HALL_TALKS - 1, 'one less'); h.talkTo(o); equal(h.open.offers.length, 0, 'nothing more to say'); h.close();
  },
  'who would hear what': () => {
    const bars = (o) => { h.talkTo(o); const { offers } = h.open; h.close(); return Object.fromEntries(offers.map(({ kind, bar }) => [kind, bar])); }, career = oneWho((o) => o.info.pack), band = oneWho((o) => sortOf(s, o) === 'band');
    ok(bars(career).truce && bars(career).bluff && !bars(career).enemy && !('ally' in bars(career)), 'a Career'); career.sawYou = 'well'; ok(!bars(career).truce && bars(career).bluff, 'who saw you do well'); career.sawYou = 'badly'; ok(bars(career).truce && !bars(career).bluff, 'or badly'); ok(bars(band).ally && !bars(band).owes, 'a band'); ok(bars(s.partner).enemy && !bars(s.partner).ally, 'your partner');
    const [shy, bold] = rivals().filter((o) => ['shy', 'bold'].includes(sortOf(s, o))); shy.nature.bold = 0.2; bold.nature.bold = 0.8; ok(!bars(shy).ally, 'the shy join anyone'); ok(bars(bold).ally, 'the bold want to see something first'); bold.sawYou = 'badly'; ok(bars(bold).ally, 'something good'); bold.sawYou = 'well'; ok(!bars(bold).ally, 'and then they will');
    promise(shy, 'ally'); ok(bars(s.partner).ally, 'one alliance only');
  },
  'time runs out, and the choices show what you promised': () => {
    const o = stranger(); promise(o, 'owes'); const { seed } = s, names = ALL_TRIBUTES.slice(1).map(({ talent }) => talent).join(); h.left = 0.1; run(1); ok(h.open.must, 'the Gamemakers call'); h.pick(1); run(1);
    ok(training().scene.isActive(), 'back at the choices'); equal(training().seed, seed, 'the same Games'); equal(ALL_TRIBUTES.slice(1).map(({ talent }) => talent).join(), names, 'the same people');
    const words = () => training().made.map((one) => one.text || '').join('|'); ok(words().includes(`${o.info.name} won't attack you`), 'it says so'); equal(localStorage.getItem('arena-run'), 'mine', 'your saved run is untouched');
    training().change(() => training().drawLots()); ok(!words().includes('OWES YOU') && training().seed !== seed, 'other Games know nothing of it');
  },
  'people near enough see how you do, and think what they like of it': () => {
    const near = stranger(), career = oneWho((o) => o.info.pack); rivals().forEach((o) => { o.sawYou = null; o.body.reset(p.x + 400, p.y); }); h.train('plants'); put(near, p.x + 60, p.y); h.practice.tally = [true, true, true, true]; h.finish(); equal(near.sawYou, 'well', 'they saw'); ok(!career.sawYou && !h.marked, 'the Careers did not'); ok(s.view.labelOf(near).includes('Saw you do well'), 'it shows'); equal(h.skill, 'healing', 'your skill');
    h.train('hands'); put(career, p.x + 60, p.y); h.finish(); equal(career.sawYou, 'badly', 'and now they did'); equal(h.skill, 'healing', 'nothing learnt'); ok(!h.marked, 'no threat to them');
    h.train('hands'); h.practice.tally = Array(7).fill(true); h.finish(); ok(h.marked && h.skill === 'hands', 'now they look out for you');
    h.train('run'); h.stopPractice(); ok(!h.trained.speed && !h.practice, 'giving up counts for nothing');
  },
  'what you earn goes into these Games, and your own picks are back for the next': () => {
    Object.assign(PLAYER_INFO, { stats: { strength: 3, speed: 3, stealth: 3, hearing: 3 }, talent: 'climbing' }); Object.assign(h, { trained: { strength: 2, speed: 1 }, skill: 'fire' }); h.leave(); run(0.6);
    const now = JSON.stringify(PLAYER_INFO.stats); equal(Object.values(PLAYER_INFO.stats).reduce((a, b) => a + b), CFG.TRAINING_POINTS, 'as many points as ever'); equal(PLAYER_INFO.stats.strength, 4, `strength in ${now}`); equal(PLAYER_INFO.talent, 'fire', 'your skill');
    training().enter(); run(0.6); equal(s.player.info.stats.strength, 4, 'in the arena'); ok(s.knows(s.player, 'fire'), 'skill and all');
    s.scene.start('training'); run(0.2); equal(Object.values(PLAYER_INFO.stats).join(), '3,3,3,3', 'next Games'); equal(PLAYER_INFO.talent, 'climbing', 'and skill');
    const most = trainedStats({ strength: 5, speed: 5, stealth: 1, hearing: 1 }, { strength: 2, speed: 2 }); equal(Object.values(most).join(), '5,5,1,1', 'never more than 5 of anything');
  },
  'a truce holds until nightfall or blood, and a bluff makes them look less far': () => {
    const career = oneWho((o) => o.info.pack), { index } = career; h.marked = true; career.sawYou = 'well'; promise(career, 'truce'); begin(); const c = s.tributes[index];
    ok(s.keepsTruce(c, p) && s.leavesBe(c, p), 'they leave you be'); ok(s.appeal(c, p) > 1.5 * (1 + (p.info.score - 7) * CFG.SCORE_APPEAL), 'for now'); put(p, c.x + 50, c.y); s.damage(c, 5, p, 0, { def: s.stats(p), reach: 30, angle: 0 }); ok(!s.leavesBe(c, p), 'until you hurt one');
    s.careerTruce = true; s.day = 2; ok(!s.leavesBe(c, p), 'or the day is over');
    s.prelude = { ...noPrelude(), promises: [{ kind: 'bluff', who: index }] }; ok(s.appeal(c, p) < 0.75, 'harmless');
  },
  'the Gamemakers score you on one station, and dare you to do more': () => {
    const { bot, free } = { bot: SKILLED(), free: SKILLED().free }, drill = (id, tries) => { h.train(id); const go = h.practice; for (let i = 0; i < 3600 && h.practice; i++) { if (tries) (bot[id] || bot.crafts)(go); run(1 / 60); } free(); };
    Object.assign(PLAYER_INFO, { score: 7 }); h.left = 0.01; run(0.1); ok(h.open && h.open.must, 'they call you when time is up'); h.pick(0); ok(h.session, 'in you go'); equal(s.aliveTributes().length, 2, 'alone with a trainer'); ok(!h.near, 'with nobody to talk to');
    drill('plants', true); equal(h.session.score, 9, 'as good as it gets there'); ok(h.open && h.open.offers.length === 2, 'the glass is raised'); equal(h.open.offers[0].tag, 'DARE', 'a dare');
    const { open } = h; h.pick(0); equal(h.practice.id, 'glass', 'one arrow'); run(25); equal(h.session.score, 9, 'you need not shoot'); h.close(); h.session.judged({ id: 'glass', share: 0, shot: true }); equal(h.session.score, 5, 'but a miss costs you');
    const got = [0, 1, 2, 3, 4, 5].map(() => { h.close(); h.session.judged({ id: 'plants', share: 1 }); h.pick(0); run(Math.random()); for (let i = 0; i < 1300 && h.practice; i++) { bot.glass(); run(1 / 60); } return h.session.score; }); free(); ok(got.some((n) => n >= 11), `it can be hit: ${got}`);
    h.close(); h.session.judged({ id: 'plants', share: 0.2 }); equal(h.session.score, 4, 'or a poor show'); h.pick(0); run(0.7);
    equal(training().showing, 'scores', 'everyone hears theirs'); equal(PLAYER_INFO.score, 4, 'yours'); training().enter(); run(0.6); equal(s.player.info.score, 4, 'in the arena'); s.scene.start('training'); run(0.2); equal(PLAYER_INFO.score, 7, 'and the next Games are as you picked');
  },
  'you can go without a session, or walk out of it with what you have': () => {
    PrivateSession.ask(h, false); h.pick(2); ok(!h.open && !h.session, 'not yet'); PrivateSession.ask(h, false); h.pick(0); h.train('sparring'); ok(h.practice.foe.plays === 'Trainer', 'the trainer'); run(1); h.walkOut(); equal(h.session.score, 3, 'no show'); h.pick(0); run(0.7); equal(training().prelude.score, 3, 'kept');
  },
  'you hear the room, and everyone in it says what you read': () => {
    const { sayFrom } = TributeVoices, said = [], feet = [], { footstep } = SFX; TributeVoices.sayFrom = async (how, ...lines) => { said.push(...lines); return 0; }; SFX.footstep = (ground) => { feet.push(ground); };
    try {
      equal(Music.playing, 'hall', 'the room'); run(4); ok(feet.length && feet.every((ground) => ground === 'rock'), `feet on a hard floor: ${[...new Set(feet)]}`);
      const words = (clip) => { const [who, name] = clip.split('/'); return Object.values(hallLines()).some((lines) => lines[name] === (who === 'staff' ? STAFF[name] : h.open.says)); }, met = new Set();
      rivals().forEach((o) => ['', 'well', 'badly'].forEach((seen) => { o.sawYou = seen || null; h.promises.length = 0; said.length = 0; h.talkTo(o); ok(said.length === 1 && said[0].startsWith(`${o.info.name.toLowerCase()}/hall-`) && words(said[0]), `${o.info.name}: ${said}`); met.add(said[0]); h.close(); }));
      ok(met.size > 24, `${met.size} greetings`);
      said.length = 0; h.announce('well'); PrivateSession.ask(h, true); equal(said.join(), 'staff/well,staff/up', 'the staff'); h.pick(0); equal(said.at(-1), 'staff/begin', 'on the balcony'); equal(Music.playing, 'wary', 'and the room is empty');
    } finally { Object.assign(TributeVoices, { sayFrom }); Object.assign(SFX, { footstep }); }
    const lines = hallLines(), kind = (o) => (o === s.partner ? 'partner' : o.info.pack ? 'career' : 'other'), heard = (path) => { const ask = new XMLHttpRequest(); ask.open('HEAD', `sound/voice/${path}.mp3`, false); ask.send(); return ask.status === 200; };
    rivals().forEach((o) => offersTo(sortOf(s, o)).filter((offer) => !(offer === 'ally' ? sortOf(s, o) === 'band' : o === s.partner)).forEach((offer) => { const { says, clip } = answerTo(offer, sortOf(s, o)); equal(lines[kind(o)][clip], says, `${o.info.name} on ${offer}`); }));
    equal([...rivals().flatMap((o) => Object.keys(lines[kind(o)]).map((line) => `${o.info.name.toLowerCase()}/${line}`)), ...Object.keys(STAFF).map((line) => `staff/${line}`)].filter((path) => !heard(path)).join(), '', 'lines without a recording');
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

const views = { everyone: ['2d'], 'every station': ['2d', 'full'], 'the walls': ['2d', 'full'] }, jobs = Object.entries(CHECKS).filter(([name]) => name.includes(filter)).flatMap(([name, check]) => (Object.entries(views).find(([start]) => name.startsWith(start)) || [0, ['2d']])[1].map((view) => ({ name, check, view }))), total = jobs.length;
let failed = 0;
const worker = async () => {
  while (jobs.length) {
    const { name, check, view } = jobs.shift(), { page, errors } = await openHall('hall-1', { view, cast: '' });
    const problem = await page.evaluate(runCheck, { source: check.toString(), skilled: SKILLED.toString() }) || errors[0];
    await page.close();
    console.log(`${problem ? 'FAIL' : 'ok  '}  ${name} (${view})${problem ? `\n        ${problem}` : ''}`);
    failed += problem ? 1 : 0;
  }
};
await Promise.all([worker(), worker(), worker()]);
await close();
console.log(`${total - failed} of ${total} passed`);
process.exit(failed ? 1 : 0);
