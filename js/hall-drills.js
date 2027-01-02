// Training at a station of the Training Centre yourself. Each lasts well under half a minute and tests what it teaches: you fight, run, shoot and listen as in the
// arena, and the crafts are a small test of hand and eye, with the number keys or E. How well you do is a share from 0 to 1.
//   says     what you do there
//   seconds  how long you have
//   moves, turns, stands   whether you can walk, whether you can only look round, and whether begin sees to where you stand
//   begin(run), play(run, dt), end(run)   play returns true once you're done early
//   share(run)   how well you did, unless it's the share of run.tally that came off
const DRILL = {
  WELL: 0.7, FAIR: 0.35, // the share that takes
  AFTER_MS: 500, // to see how an answer went
  RING: 78, TOUCH_MS: 850, ANSWER_MS: [250, 900], // sparring: whoever lands a blow has to wait this long, and when the other strikes
  HITS: { arrows: 5, blows: 4 }, // what is as good as it gets: arrows in the targets, and blows landed beyond what you took
  LAPS: 2, LANE: 290, LAP_SECONDS: [4.5, 9], // the run: up to this fast is perfect, and this slow is nothing
  FACES: 0.5, LISTENS_FOR: 1.7, // radians, and seconds for each sound
  HOLDS: 6, SWING: [1.5, 0.95], HOLD_WIDE: 0.2, // climbing: seconds for the hand to cross, at first and at last, and how wide a hold is
  EMBER: { from: 0.52, to: 0.78, blow: 0.9, cools: 0.55 },
};
const PAINTS = [['Moss', '#4f6b35'], ['Bark', '#6b4a2f'], ['Clay', '#a5653f'], ['Sand', '#c9ad74'], ['Slate', '#5c666e'], ['Ash', '#9a9a90'], ['Fern', '#6f8f45'], ['Mud', '#4d3b2a']];
const PLANT_QUESTIONS = [
  ['Which of these kills you?', 'nightlock', ['bush', 'herbs', 'fibre']], ['Which one stops a cut from bleeding?', 'herbs', ['bush', 'nightlock', 'fibre']],
  ['Which one can you eat?', 'bush', ['nightlock', 'fibre', 'herbs']], ['Which one makes a snare?', 'fibre', ['herbs', 'bush', 'nightlock']],
];
const PLANT_NAMES = { bush: 'Nearly red', nightlock: 'Nearly black', herbs: 'Broad leaves', fibre: 'Long stalks' };

// A test in rounds: each shows something, and then wants the right numbers in the right order.
//   { ask, options: [{ label, icon or color }], swatch, show: [which light up first, one by one], wait, right: [numbers from 0], seconds }
const inRounds = (make) => ({
  begin(run) { Object.assign(run, { kneels: true, rounds: make(run), at: -1 }); nextRound(run); },
  play(run, dt) {
    const { round } = run;
    if (run.judged) { if ((run.pause -= dt * 1000) > 0) return false; return nextRound(run); }
    run.clock += dt;
    const shown = (round.wait || 0) + (round.show || []).length * 0.55;
    run.lit = run.clock < (round.wait || 0) ? null : run.clock < shown ? ((run.clock - (round.wait || 0)) % 0.55 < 0.42 ? round.show[Math.floor((run.clock - (round.wait || 0)) / 0.55)] : null) : round.flash ? round.right[0] : null;
    run.ready = run.clock >= shown;
    if (run.clock > shown + round.seconds) judge(run, false);
    return false;
  },
  answer(run, n) {
    const { round } = run;
    if (run.judged || n >= round.options.length || (!run.ready && !round.flash)) return;
    if (!run.ready || round.right[run.given] !== n) return judge(run, false, n);
    run.given += 1;
    run.pressed = n;
    SFX.pickup();
    if (run.given === round.right.length) judge(run, true, n);
  },
  total: (run) => run.rounds.length,
});
function nextRound(run) {
  run.at += 1;
  run.round = run.rounds[run.at];
  Object.assign(run, { clock: 0, given: 0, judged: null, pressed: null, lit: null, ready: false });
  return !run.round;
}
function judge(run, well, n = null) { run.tally.push(well); Object.assign(run, { judged: { well, n }, pause: DRILL.AFTER_MS, lit: null }); if (!well) SFX.block(); }

const DRILLED = {
  sparring: {
    says: 'Hit them, and don\'t get hit. Click to strike, hold right click or X to guard, Space rolls', seconds: 20, moves: true, stands: true,
    begin(run) {
      const { hall: { crowd, arena, you } } = run;
      run.foe = crowd.sparsWith(you);
      crowd.stand(you, { ...inHall([-45, -10]), facing: 0 });
      crowd.stand(run.foe, { ...inHall([45, -10]), facing: Math.PI });
      Object.assign(run, { mine: 0, theirs: 0, strikesAt: arena.time.now + 1500 });
      Object.assign(run.foe, { weapon: 'sword', thinkAt: Infinity, mode: 'fight', target: you, aggro: you });
      run.foe.notice[you.index] = 1;
      you.weapon = 'sword';
      arena.view.controls.face(0);
    },
    play(run, dt) {
      const { hall: { arena, you }, foe } = run;
      [you, foe].forEach((t) => { Object.assign(t, { hp: 100, down: null, stamina: t === foe ? 100 : t.stamina }); Object.assign(t.wounds, { bleed: null, legUntil: 0, poisonUntil: 0 }); });
      Object.assign(foe, { mode: 'fight', target: you, thinkAt: Infinity });
      if (!foe.weapon) foe.weapon = 'sword';
      if (!you.weapon) you.weapon = 'sword';
      arena.items.length = 0;
      arena.updateAI(foe, dt);
      arena.updateStamina(foe, dt);
    },
    // One touch at a time: then it's the other's turn to strike.
    // They keep to the ring, close enough to strike when it's their turn and out of reach when it isn't.
    footwork(run, speed) {
      const { hall: { arena, you, dice }, foe } = run, { now } = arena.time, { range } = arena.stats(foe), turn = now > run.strikesAt;
      foe.setRotation(Phaser.Math.Angle.RotateTo(foe.rotation, Phaser.Math.Angle.Between(foe.x, foe.y, you.x, you.y), 0.15));
      if (turn && dist(foe, you) < range * 0.9 && !arena.isStaggered(foe) && arena.faces(foe, you, 0.4)) { arena.windUp(foe); run.strikesAt = now + arena.cooldown(foe) + dice.between(...DRILL.ANSWER_MS); return [foe.x, foe.y, 0]; }
      const gap = turn ? range * 0.75 : range + 30, from = Phaser.Math.Angle.Between(you.x, you.y, foe.x, foe.y), ring = inHall([0, -10]);
      const at = { x: you.x + Math.cos(from) * gap, y: you.y + Math.sin(from) * gap }, out = Math.min(1, DRILL.RING / Math.max(1, dist(at, ring)));
      const to = { x: ring.x + (at.x - ring.x) * out, y: ring.y + (at.y - ring.y) * out };
      return [to.x, to.y, dist(to, foe) < 6 ? 0 : speed * 0.8];
    },
    saw(run, t, src, hit) {
      const { hall: { arena: { time: { now } }, dice, you }, foe } = run;
      if (![you, foe].includes(src) || ![you, foe].includes(t)) return;
      if (!hit.parried && !hit.blocked) run[src === you ? 'mine' : 'theirs'] += 1;
      src.openUntil = now + DRILL.TOUCH_MS;
      run.strikesAt = now + (src === you ? dice.between(...DRILL.ANSWER_MS) : DRILL.TOUCH_MS + dice.between(...DRILL.ANSWER_MS));
    },
    end({ hall: { crowd, arena, you }, foe }) { arena.dropWindup(foe); Object.assign(foe, { target: null, aggro: null }); foe.setVelocity(0, 0); crowd.letGo(foe); arena.items.length = 0; you.weapon = null; },
    share: ({ mine, theirs }) => (mine ? clamp(0.4 + (mine - theirs) / DRILL.HITS.blows, 0, 1) : 0),
    score: ({ mine, theirs }) => `${mine} to you, ${theirs} to them`,
  },
  archery: {
    says: 'Hit the targets. Click to shoot, and hold to draw further', seconds: 18, moves: true,
    begin(run) { const { you, arena } = run.hall; Object.assign(run, { hits: 0 }); Object.assign(you, { weapon: 'bow', arrows: 9 }); },
    play(run) { const { you, arena } = run.hall; return you.arrows < 1 && !arena.arrowGroup.getChildren().some(({ owner }) => owner === you); },
    landed(run, { y }) { if (STATIONS.archery.posts.some(([, post]) => Math.abs(y - CENTER - post) < 13)) { run.hits += 1; SFX.pickup(); } },
    end({ hall: { you } }) { Object.assign(you, { weapon: null, arrows: 0 }); },
    share: ({ hits }) => clamp(hits / DRILL.HITS.arrows, 0, 1),
    score: ({ hits }) => `${hits} in the target`,
  },
  run: {
    says: 'There and back. Hold Space to run, V jumps a log, and mind your breath', seconds: 16, moves: true, stands: true,
    begin(run) { const { hall } = run, { arena, you } = hall; hall.crowd.clear('run'); run.laps = 0; hall.crowd.stand(you, { ...inHall([-DRILL.LANE, 228]), facing: 0 }); you.stamina = 100; arena.view.controls.face(0); },
    play(run) { const { you } = run.hall, side = run.laps % 2 ? -1 : 1; if ((you.x - CENTER) * side > DRILL.LANE - 14) { run.laps += 1; SFX.pickup(); } return run.laps >= DRILL.LAPS; },
    share({ laps, time }) { const [fast, slow] = DRILL.LAP_SECONDS; return laps < DRILL.LAPS ? 0.1 * laps : clamp((slow - time / laps) / (slow - fast), 0.1, 1); },
    score: ({ laps }) => (laps ? 'Now back' : ''),
    aim(run) { return inHall([run.laps % 2 ? -DRILL.LANE : DRILL.LANE, 228]); },
  },
  listening: {
    says: 'Turn to face every sound, before the next one', seconds: 6 * DRILL.LISTENS_FOR + 1, turns: true,
    begin(run) { Object.assign(run, { clock: 0, next: 0.8, from: null, count: 0 }); },
    play(run, dt) {
      const { arena, you, dice } = run.hall;
      run.clock += dt;
      if (run.from !== null && Math.abs(Phaser.Math.Angle.Wrap(you.rotation - run.from)) < DRILL.FACES) run.held = (run.held || 0) + dt; else run.held = 0;
      if (run.from !== null && run.held > 0.2) { run.tally.push(true); run.from = null; SFX.pickup(); }
      if (run.clock < run.next) return false;
      if (run.from !== null) { run.tally.push(false); run.from = null; }
      if (run.count === 6) return true;
      run.from = Phaser.Math.Angle.Wrap(you.rotation + dice.pick([-1, 1]) * dice.realInRange(1.2, 2.9));
      Object.assign(run, { count: run.count + 1, next: run.clock + DRILL.LISTENS_FOR, held: 0 });
      arena.view.heard(run.from, 1 - run.count * 0.1);
      SFX.thud(1 - run.count * 0.08, arena.view.controls.pan(run.from));
      return false;
    },
    total: () => 6,
  },
  climbing: {
    says: 'Press E as your hand crosses the next hold', seconds: 14,
    begin(run) { Object.assign(run, { clock: 0, hold: 0.7, rope: run.hall.arena.nearest(run.hall.arena.trees.filter(({ art }) => art === 'rope'), run.hall.you) }); },
    play(run, dt) {
      const { you, dice } = run.hall, n = run.tally.length, [slow, quick] = DRILL.SWING, across = slow + ((quick - slow) * n) / (DRILL.HOLDS - 1);
      run.clock += dt / across;
      const at = run.clock % 2;
      run.meter = { at: at < 1 ? at : 2 - at, from: run.hold, to: run.hold + DRILL.HOLD_WIDE };
      you.climbing = { tree: run.rope, time: (n / DRILL.HOLDS) * 0.9 + 0.05, seconds: 1 };
      if (run.taps) { const { at: hand, from, to } = run.meter, well = hand > from - 0.02 && hand < to + 0.02; run.tally.push(well); run.hold = dice.realInRange(0.1, 0.7); run.meter = null; if (well) SFX.pickup(); else SFX.block(); }
      return run.tally.length >= DRILL.HOLDS;
    },
    end({ hall: { you } }) { you.climbing = null; },
    share: ({ tally }) => tally.filter(Boolean).length / DRILL.HOLDS,
    total: () => DRILL.HOLDS,
  },
  fire: {
    says: 'Blow on the embers with E. Keep them in the gold: too little goes out, too much burns away', seconds: 14,
    begin(run) { Object.assign(run, { kneels: true, heat: 0.3, glow: 0, gust: 0 }); },
    play(run, dt) {
      const { from, to, blow, cools } = DRILL.EMBER;
      run.gust = Phaser.Math.Linear(run.gust, run.holds ? blow : -cools, Math.min(1, dt * 7));
      run.heat = clamp(run.heat + run.gust * dt, 0, 1);
      if (run.heat > from && run.heat < to) run.glow += dt;
      run.meter = { at: run.heat, from, to };
    },
    share: ({ glow, seconds }) => clamp(glow / (seconds - 2.5), 0, 1),
    score: ({ glow }) => `${glow.toFixed(0)} s in the gold`,
  },
  snares: {
    says: 'Watch how the knot is tied, then tie it with the number keys', seconds: 45,
    ...inRounds(({ hall: { dice } }) => [3, 4, 5].map((long) => {
      const knot = []; while (knot.length < long) { const n = dice.between(0, 3); if (n !== knot.at(-1)) knot.push(n); }
      return { ask: 'Watch, then the same again', options: ['Over', 'Under', 'Round', 'Through'].map((label) => ({ label })), wait: 0.5, show: knot, right: knot, seconds: long * 1.6 };
    })),
  },
  plants: {
    says: 'Know your plants. Answer with the number keys', seconds: 40,
    ...inRounds(({ hall: { dice } }) => dice.shuffle(PLANT_QUESTIONS.slice()).map(([ask, right, others]) => {
      const list = dice.shuffle([right, ...others]);
      return { ask, options: list.map((icon) => ({ label: PLANT_NAMES[icon], icon })), right: [list.indexOf(right)], seconds: 5 };
    })),
  },
  camouflage: {
    says: 'Mix the paint that hides you against this. Answer with the number keys', seconds: 40,
    ...inRounds(({ hall: { dice } }) => [62, 46, 34, 24, 16].map((off) => {
      const [, hex] = dice.pick(PAINTS), base = Phaser.Display.Color.HexStringToColor(hex), right = dice.between(0, 3);
      const near = [[1, 0.2, -0.6], [-0.7, 0.9, 0.1], [0.2, -0.9, 0.8]], shade = (way) => `#${[base.red, base.green, base.blue].map((v, i) => Math.round(clamp(v + way[i] * off * (v > 190 ? -1 : 1), 10, 245)).toString(16).padStart(2, '0')).join('')}`;
      return { ask: 'Which one is it?', swatch: hex, options: [0, 1, 2, 3].map((i) => ({ label: '', color: i === right ? hex : shade(near[i > right ? i - 1 : i]) })), right: [right], seconds: 3.5 };
    })),
  },
  hands: {
    says: 'Press its number as soon as one comes loose. Not before', seconds: 40,
    ...inRounds(({ hall: { dice } }) => [1, 0.9, 0.8, 0.75, 0.7, 0.65, 0.6].map((seconds) => ({
      ask: 'Wait for it', options: ['knife', 'spear', 'axe', 'sword'].map((icon) => ({ label: '', icon })), wait: dice.realInRange(0.5, 1.5), flash: true, right: [dice.between(0, 3)], seconds: seconds + 0.15,
    }))),
  },
};

// One go at a station.
class Practice {
  constructor(hall, id) {
    Object.assign(this, { hall, id, drill: DRILLED[id], time: 0, tally: [], meter: null, lit: null, round: null, judged: null, holds: false, taps: false });
    this.seconds = this.drill.seconds;
    const { you, crowd } = hall;
    hall.arena.dropWindup(you);
    Object.assign(you, { running: false, action: null });
    hall.arena.cameras.main.fadeIn(300, 0, 0, 0); // while everybody takes their place
    if (!this.drill.stands) { const post = crowd.postFor(id); crowd.stand(you, post); hall.arena.view.controls.face(post.facing); }
    you.setVelocity(0, 0);
    this.drill.begin(this);
    if (this.kneels) you.action = { kneels: true };
  }
  get title() { return STATIONS[this.id] ? STATIONS[this.id].label : 'The glass'; }
  // True once it's over.
  play(dt) {
    const { arena, you } = this.hall, { E } = arena.keys;
    this.time += dt;
    this.taps = Phaser.Input.Keyboard.JustDown(E) && this.time > 0.3; // not the press that began it
    this.holds = E.isDown && this.time > 0.3;
    if (this.drill.moves) arena.movePlayer(you, dt); else { you.setVelocity(0, 0); if (this.drill.turns) this.look(dt); }
    return this.drill.play(this, dt) === true || this.time >= this.seconds;
  }
  // Standing still, you face where the mouse looks, whichever way the view has it.
  look(dt) { const { controls } = this.hall.arena.view, { you } = this.hall; if (controls.canLock) you.setRotation(controls.ahead); else controls.turn(you, dt); }
  answer(n) { if (this.drill.answer) this.drill.answer(this, n); }
  end() { const { you } = this.hall; if (this.drill.end) this.drill.end(this); this.hall.arena.dropWindup(you); this.hall.arena.lowerGuard(you); you.action = null; }
  get share() { return this.drill.share ? this.drill.share(this) : this.tally.filter(Boolean).length / this.drill.total(this); }
  // What there is to see of it: HallScene draws this.
  get card() {
    const { drill, round, tally, meter, lit, judged, time, seconds, hall: { session } } = this, sofar = drill.score ? drill.score(this) : '';
    return { title: this.title, says: round && this.ready !== false ? round.ask : drill.says, left: 1 - time / seconds, tally, of: drill.total ? drill.total(this) : 0, score: session && this.id !== 'glass' ? `${sofar}${sofar ? '     ' : ''}Score  ${session.live(this.share)}` : sofar, stop: this.id === 'glass' ? 'Lower the bow' : session ? 'Walk out' : 'Stop', meter, options: round ? round.options : null, swatch: round && round.swatch, lit, judged };
  }
}
