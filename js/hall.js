// The Training Centre: an optional visit before the Games (docs/adr/0019-the-training-centre-is-the-arena.md). It is the arena scene with the land cleared away and
// a hall in its place, so you walk, look and are drawn as in the Games. These are the same Games: the people training here are the ones you meet.
// It stands in for a tutorial: the arena asks it to play each frame. js/hall-crowd.js moves the others, js/hall-talks.js says what you can say, and HallScene draws the words.
// What you leave with is a prelude (js/promises.js), which goes back to the choices before the Games.
class TrainingHall {
  // What the arena needs to start one.
  static start(seed) { return { seed, tutorial: { visit: true } }; }

  constructor(arena) {
    Object.assign(this, { arena, left: CFG.HALL_SECONDS, talks: CFG.HALL_TALKS, promises: [], watched: [], trained: {}, skill: null, marked: false, practice: null, session: null, open: null, watching: null, ended: false, pressed: false });
    arena.indoors = true;
    this.clearTheLand();
    this.furnish();
    this.crowd = new HallCrowd(arena);
    const { x, y } = inHall([HALL.door.x + 40, HALL.door.y]);
    this.crowd.stand(arena.player, { x, y, facing: 0 });
  }
  get you() { return this.arena.player; }
  get title() { return 'The Training Centre'; }
  get exit() { return { label: 'Leave Now', to: ['training', { seed: this.arena.seed, prelude: this.prelude }] }; }
  get prelude() { const { promises, watched, trained, skill, marked, session } = this; return { promises, watched, trained, skill, marked, score: session && session.score }; }
  get dice() { return this.crowd.dice; }
  // While something is open to read, nothing moves.
  get cue() { return this.open; }
  listen() {}
  saw(t, src, hit) { const { practice } = this; if (practice && practice.drill.saw) practice.drill.saw(practice, t, src, hit); }
  landed(arrow) { const { practice } = this; if (practice && practice.drill.landed) practice.drill.landed(practice, arrow); }
  get wantsBlows() { return !!this.practice && !!this.practice.drill.moves && !!this.you.weapon; }
  footwork(t, speed) { return this.practice.drill.footwork(this.practice, speed); }
  isInside({ x, y }, margin = 0) { return Math.abs(x - CENTER) < HALL.halfWide - margin && Math.abs(y - CENTER) < HALL.halfTall - margin; }

  // ----- the place -----
  clearTheLand() {
    const { arena } = this;
    arena.aliveAnimals().forEach((a) => { a.alive = false; a.destroy(); });
    arena.obstacles.clear(true, true);
    arena.cave.stones = [];
    Object.assign(arena, {
      animals: [], wolfPacks: [], items: [], trees: [], bushes: [], grass: [], herbs: [], hurdles: [], crags: [], hills: [], ponds: [], mud: [], plates: [], nests: [], jays: [], river: null, shallows: null,
      bloodbathOver: true, elapsed: CFG.BLOODBATH_SECONDS + 1, forecast: { day: arena.day, spells: [] },
    });
    const inset = 12, { halfWide, halfTall } = HALL;
    arena.physics.world.setBounds(CENTER - halfWide + inset, CENTER - halfTall + inset, (halfWide - inset) * 2, (halfTall - inset) * 2); // its walls
  }
  furnish() {
    const { arena } = this;
    drawFurniture(arena);
    FURNITURE.forEach(([art, dx, dy, turn, r]) => { const { x, y } = inHall([dx, dy]); arena.trees.push({ x, y, art, turn, canopy: false, left: 0, solid: arena.addObstacle(x, y, r) }); });
    RUN_LOGS.forEach(({ x, y }) => arena.layHurdle({ ...inHall([x, y]), art: 'log', name: 'log', turn: Math.PI / 2, half: HURDLE_STEP / 2, n: 1, long: false }));
    const bowl = inHall([FIRE_BOWL.x, FIRE_BOWL.y]);
    arena.addObstacle(bowl.x, bowl.y, 15);
    arena.campfire = { ...bowl, smoking: false };
  }
  begin() {
    this.arena.view.cutTo(0);
    Music.play('hall');
  }

  // ----- a frame of it -----
  play(dt) {
    const { arena, you } = this;
    this.left = Math.max(0, this.left - dt);
    arena.aliveTributes().forEach((t) => { arena.updateCover(t); arena.updateHeights(t, dt); });
    if (!this.practice) arena.movePlayer(you, dt); else if (this.practice.play(dt)) this.finish();
    arena.updateStamina(you, dt);
    Object.assign(you, { hp: 100, hunger: 100, thirst: 100 });
    this.crowd.update(dt);
    arena.hearFeet(dt);
    if (this.practice) { if (Phaser.Input.Keyboard.JustDown(arena.keys.T)) this.walkOut(); return; }
    if (this.session) { const { station } = this; if (station && this.session.offers(station) && Phaser.Input.Keyboard.JustDown(arena.keys.E)) this.train(station); return; }
    this.watch(dt);
    if (!this.left) return PrivateSession.ask(this, true);
    const { T, E } = arena.keys;
    if (this.near && Phaser.Input.Keyboard.JustDown(T)) this.talkTo(this.near);
    else if ((this.atDoor || this.station) && Phaser.Input.Keyboard.JustDown(E)) { if (this.atDoor) PrivateSession.ask(this, false); else this.train(this.station); }
  }
  // The station you stand at, by its name in STATIONS.
  get station() {
    const { you } = this;
    return Object.keys(STATIONS).find((id) => { const { x, y, r, w, h } = STATIONS[id], dx = Math.abs(you.x - CENTER - x), dy = Math.abs(you.y - CENTER - y); return r ? Math.hypot(dx, dy) < r + 4 : dx < w / 2 + 4 && dy < h / 2 + 4; }) || null;
  }
  get atDoor() { return dist(this.you, inHall([HALL.door.x, HALL.door.y])) < 48; }
  // Whoever you could speak to: close by, and in front of you rather than behind.
  get near() {
    const { arena, you } = this, cost = (t) => dist(t, you) * (arena.faces(you, t, 1.2) ? 1 : 1.8);
    return arena.tributes.filter((t) => !t.isPlayer && !t.up && !t.climbing && !t.leap && dist(t, you) < CFG.HALL_REACH).sort((a, b) => cost(a) - cost(b))[0] || null;
  }
  get hint() {
    const { near, atDoor, watching, station, practice } = this;
    if (practice) return '';
    if (this.session) return station && this.session.offers(station) ? `E  ${this.session.offers(station)}` : '';
    if (watching) return `Watching ${watching.t.info.name}…`;
    return [near && `T  Talk to ${near.info.name}`, atDoor ? 'E  Leave the Training Centre' : station && `E  ${trainsIn(station)}`].filter(Boolean).join('   ·   ');
  }

  // ----- watching -----
  // Stand still and look at someone who is training, and you learn what they're best at. It costs only time.
  watch(dt) {
    const { arena, you, watching } = this, still = arena.steering === null;
    const seen = (t) => !t.isPlayer && !this.watched.includes(t.index) && this.crowd.isTraining(t) && dist(t, you) < CFG.HALL_WATCH_RANGE && arena.faces(you, t, 0.5);
    if (watching && (!still || !seen(watching.t))) this.watching = null;
    if (!still) return;
    if (!this.watching) { const t = arena.nearest(arena.tributes.filter(seen), you); this.watching = t && { t, time: 0 }; return; }
    this.watching.time += dt;
    if (this.watching.time < CFG.HALL_WATCH_SECONDS) return;
    const { t } = this.watching, { name, talent } = t.info;
    this.watched.push(t.index);
    this.watching = null;
    arena.prelude = this.prelude;
    arena.view.relabel(t);
    SFX.pickup();
    this.tell(`${name}'s best skill: ${TALENTS[talent].label.toLowerCase()}. You'll see it under their name in the arena.`);
  }
  get watchShare() { return this.watching ? this.watching.time / CFG.HALL_WATCH_SECONDS : 0; }
  // The Head Gamemaker's glass, which is never quite still.
  get glass() { const [head] = GAMEMAKERS.slice(3), { now } = this.arena.time; return inHall([head.x + Math.sin((now / SESSION.SWAY_MS) * Math.PI * 2) * SESSION.SWAY, head.y + 12]); }
  tell(text) { this.news = { text, at: this.arena.time.now }; }

  // ----- training yourself (js/hall-drills.js) -----
  train(id) { this.watching = null; this.practice = new Practice(this, id); }
  // Given up, which earns nothing and nobody notices.
  walkOut() { if (this.session) this.finish(); else this.stopPractice(); }
  stopPractice() { this.practice.end(); this.practice = null; this.crowd.free(); }
  finish() {
    const { practice } = this, { id, share } = practice;
    if (this.session) { this.stopPractice(); return this.session.judged(practice); }
    const { label, teaches } = STATIONS[id], grade = share >= DRILL.WELL ? 'well' : share >= DRILL.FAIR ? 'fair' : 'badly';
    this.stopPractice();
    const earned = this.earn(teaches, grade), seenBy = this.showed(grade);
    this.tell(`"${this.announce(grade)}"\n${label}: ${earned || (teaches ? 'nothing learnt.' : grade === 'badly' ? 'nothing to look at.' : 'worth watching.')} ${seenBy}`);
    if (grade !== 'badly') SFX.chime();
  }
  // Each of the last few points of your training goes where you earn it, and a skill is yours once you can do it.
  earn(teaches, grade) {
    if (!teaches || grade === 'badly') return '';
    if (TALENTS[teaches]) { this.skill = teaches; return `Your skill is now ${TALENTS[teaches].label.toLowerCase()}.`; }
    const left = CFG.HALL_POINTS - Object.values(this.trained).reduce((a, b) => a + b, 0), had = this.trained[teaches] || 0, points = Math.min(left + had, Math.max(had, { well: 2, fair: 1 }[grade]));
    if (points === had) return had ? '' : 'You can\'t get any fitter in one visit.';
    this.trained[teaches] = points;
    return `+${points} ${teaches}.`;
  }
  // Whoever was near enough to see it thinks the more of you, or the less. Returns who, in words.
  showed(grade) {
    const { arena, you } = this, seenBy = arena.tributes.filter((t) => !t.isPlayer && dist(t, you) < CFG.HALL_SEEN_RANGE);
    if (grade === 'fair' || !seenBy.length) return grade === 'fair' ? '' : 'Nobody saw.';
    seenBy.forEach((t) => { t.sawYou = grade; arena.view.relabel(t); });
    const career = grade === 'well' && seenBy.find((t) => t.info.pack), names = seenBy.map((t) => t.info.name);
    if (career) { this.marked = true; return `${career.info.name} saw, and the Careers will look out for you.`; }
    return `${names.slice(0, 3).join(', ')}${names.length > 3 ? ` and ${names.length - 3} more` : ''} saw it.`;
  }

  // ----- talking -----
  talkTo(t) {
    this.crowd.held = t;
    this.you.setRotation(Phaser.Math.Angle.Between(this.you.x, this.you.y, t.x, t.y));
    const talk = talkWith(this, t);
    this.stop({ who: t, ...talk });
    this.arena.speak(t, talk.clip);
  }
  // The trainers, and whoever speaks from the balcony: no one you could point at.
  announce(line) { TributeVoices.hush(); TributeVoices.say(`staff/${line}`); return STAFF[line]; }
  // Something to read and answer. offers: what you can pick, each with its `bar` if you can't.
  stop(open) { this.open = open; this.arena.frozen = true; this.arena.physics.pause(); }
  // Closes what's open. False if nothing was.
  close() {
    if (!this.open) return false;
    this.open = null;
    TributeVoices.hush();
    this.crowd.held = null;
    this.arena.frozen = false;
    this.arena.physics.resume();
    return true;
  }
  // Takes the offer with that number, from 0. One past the last walks on.
  pick(n) {
    if (this.practice) return this.practice.answer(n);
    const { open, arena } = this, offer = open && open.offers[n];
    if (!open) return;
    if (!offer) { if (n === open.offers.length && !open.must) this.close(); return; }
    if (offer.act) return offer.act();
    if (offer.bar || !this.talks) return;
    const { who } = open;
    this.talks -= 1;
    this.promises.push({ kind: offer.kind, who: who.index });
    if (offer.kind === 'ally') who.sworn = true; else if (offer.kind === 'enemy') who.feud = true;
    SFX.pickup();
    const answer = answerTo(offer.kind, sortOf(arena, who));
    this.open = { who, says: answer.says, offers: [], made: offer };
    TributeVoices.hush();
    arena.speak(who, answer.clip);
  }

  leave() {
    if (this.ended) return;
    this.ended = true;
    const { arena } = this, [scene, data] = this.exit.to;
    arena.cameras.main.fadeOut(400, 0, 0, 0);
    arena.time.delayedCall(420, () => arena.scene.start(scene, data));
  }
}
