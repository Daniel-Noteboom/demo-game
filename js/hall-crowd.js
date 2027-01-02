// What the rivals do in the Training Centre: they train for a while, walk on to something else, and stand about and talk in between. Whoever will keep
// together in the arena keeps together here, and everyone comes back most to what they're best at, which is worth noticing.
const CROWD = {
  STAYS: [14, 26], // seconds at one place
  GIVES_UP: 9, // seconds of trying to get somewhere
  BEAT_MS: [1300, 2100], // between one blow, shot or reach and the next
  CLIMB: 1.6, // seconds up a rope, and again hanging there
  RUN: { from: -310, to: 310 }, // the ends of the lane
};

// What someone at a post does there, each frame. `mate` is who they spar with, if anyone is there.
const DRILLS = {
  spar(crowd, t, { mate }) {
    const { arena } = crowd;
    if (mate) crowd.face(t, mate);
    crowd.onBeat(t, () => { if (!t.guarding) arena.windUp(t); });
    if (!t.windupUntil || arena.time.now < t.windupUntil) return;
    crowd.swings(t);
    if (!mate || mate.windupUntil) return;
    arena.setGuard(mate, true);
    arena.view.defended(mate, { blocked: true });
    arena.soundAt(mate, SFX.block);
    arena.time.delayedCall(420, () => { if (mate.active && !mate.isPlayer) arena.lowerGuard(mate); });
  },
  shoot(crowd, t) {
    const { arena } = crowd;
    crowd.onBeat(t, () => { t.arrows = 9; arena.windUp(t); });
    if (!t.windupUntil || arena.time.now < t.windupUntil) return;
    crowd.swings(t);
    crowd.letFly(t);
  },
  climb(crowd, t, { at }, dt) {
    const rope = crowd.arena.trees.find((o) => o.art === 'rope' && Math.abs(o.x - at.x) < 2), { CLIMB } = CROWD;
    if (!t.climbing && !t.up && crowd.arena.time.now > crowd.groupOf(t).until) return; // off somewhere else as soon as everyone is down
    t.climbFor = (t.climbFor || 0) + dt;
    const time = t.climbFor % (CLIMB * 3);
    t.climbing = time < CLIMB ? { tree: rope, time, seconds: CLIMB } : null;
    t.up = time >= CLIMB && time < CLIMB * 2 ? rope : null;
  },
  kneel(crowd, t) { t.action = t.action || { kneels: true }; },
  grab(crowd, t, { at }) { crowd.onBeat(t, () => crowd.arena.view.worked(t, { x: at.x, y: at.y - 26 })); },
  listen(crowd, t, { at }) { t.setRotation(at.facing + Math.sin(crowd.arena.time.now / 900 + t.index) * 0.8); },
  // there and back, over the logs
  run(crowd, t, post, dt) {
    const { arena } = crowd, { from, to } = CROWD.RUN, end = CENTER + (t.runsBack ? from : to);
    if (Math.abs(t.x - end) < 24) t.runsBack = !t.runsBack;
    t.running = true;
    arena.walkTo(t, end, post.at.y, arena.runSpeed(t) * 0.75, dt);
  },
  talk(crowd, t, { at }) { crowd.onBeat(t, () => { t.looksTo = crowd.dice.pick(crowd.groupOf(t).members); }); crowd.face(t, t.looksTo && t.looksTo !== t ? t.looksTo : at.middle); },
};

class HallCrowd {
  constructor(arena) {
    Object.assign(this, { arena, dice: new Phaser.Math.RandomDataGenerator([`${arena.seed}-hall`]) });
    const rivals = arena.tributes.filter((t) => !t.isPlayer), careers = arena.membersOf('careers'), half = Math.ceil(careers.length / 2);
    const bands = Object.values(arena.packs).filter((pack) => !pack.careers).map(({ name }) => arena.membersOf(name));
    const together = [careers.slice(0, half), careers.slice(half), ...bands];
    this.groups = [...together, ...rivals.filter((t) => !together.flat().includes(t)).map((t) => [t])].map((members) => ({ members, place: null, posts: new Map(), until: 0 }));
    this.groups.forEach((group) => { this.moveOn(group); group.posts.forEach((post, t) => this.stand(t, post.at)); });
  }
  groupOf(t) { return this.groups.find(({ members }) => members.includes(t)); }
  // What they're at, once they've got there: { place, does, at }, or null on the way.
  postOf(t) { const post = this.groupOf(t).posts.get(t); return post && post.there ? post : null; }
  // ----- making room for you -----
  // Somewhere to train at this station yourself. If everyone else has taken it, one group moves on.
  postFor(id) {
    const { posts } = this.places().find((place) => place.id === id), free = () => { const taken = this.taken(); return posts.find((at) => !taken.has(at)); };
    if (!free()) this.moveOn(this.groups.find(({ place }) => place === id));
    return this.mine = free();
  }
  // Everybody out of there.
  clear(id) { this.groups.filter(({ place }) => place === id).forEach((group) => this.moveOn(group)); }
  // Who fights you at the sparring: whoever is there, or else nearby. The rest of it is kept clear.
  sparsWith(you) {
    const up = (t) => !t.up && !t.climbing && !t.leap, here = this.groups.filter(({ place }) => place === 'sparring').flatMap(({ members }) => members).filter(up);
    const foe = this.arena.nearest(here.length ? here : this.arena.aliveTributes().filter((t) => !t.isPlayer && up(t)), you);
    this.groups.filter((group) => group.place === 'sparring' && !group.members.includes(foe)).forEach((group) => this.moveOn(group));
    this.letGo(foe);
    return this.busy = foe;
  }
  // Everyone goes, but for one to spar with.
  dismiss() {
    const { arena } = this, rivals = arena.tributes.filter((t) => !t.isPlayer), trainer = rivals.find((t) => t.info.type === 'hunter' && !t.info.pack) || rivals[0];
    this.groups = [];
    rivals.forEach((t) => { this.letGo(t); if (t !== trainer) arena.kill(t, '', null, true); });
    trainer.plays = 'Trainer';
    this.stand(trainer, { ...inHall([45, -10]), facing: Math.PI });
    trainer.setVelocity(0, 0);
    arena.view.relabel(trainer);
  }
  free() { this.busy = this.mine = null; }

  isTraining(t) { const post = this.postOf(t); return !!post && !!STATIONS[post.place]; }

  // ----- where to next -----
  // Every place there is: the stations, and the corners people rest in, as { id, posts }.
  places() {
    if (this.all) return this.all;
    const posts = (list) => list.map(([x, y, facing, does]) => ({ ...inHall([x, y]), facing, does })), rest = HALL.corners.map(([x, y], i) => {
      const middle = inHall([x, y]);
      return { id: `corner${i}`, posts: [0, 1, 2].map((n) => { const a = 0.6 + (n * Math.PI * 2) / 3; return { x: middle.x + Math.cos(a) * 24, y: middle.y + Math.sin(a) * 24, facing: a + Math.PI, does: 'talk', middle }; }) };
    });
    this.all = [...Object.entries(STATIONS).map(([id, station]) => ({ id, teaches: station.teaches, posts: posts(station.posts) })), ...rest];
    return this.all;
  }
  taken() { return new Set([this.mine, ...this.groups.flatMap(({ posts }) => [...posts.values()].map(({ at }) => at))]); }
  moveOn(group) {
    const { members } = group, now = this.arena.time.now, was = group.place;
    members.forEach((t) => this.letGo(t));
    group.posts.clear();
    const taken = this.taken(), free = ({ posts }) => posts.filter((at) => !taken.has(at));
    const options = this.places().filter((place) => place.id !== was && free(place).length >= members.length).map((place) => ({ place, pull: this.pullOf(place, members) }));
    let roll = this.dice.frac() * options.reduce((sum, { pull }) => sum + pull, 0);
    const { place } = options.find(({ pull }) => (roll -= pull) <= 0) || options[0];
    free(place).slice(0, members.length).forEach((at, i) => group.posts.set(members[i], { place: place.id, at, does: at.does, there: false, since: now }));
    Object.assign(group, { place: place.id, until: now + this.dice.realInRange(...CROWD.STAYS) * 1000 });
  }
  // How much they want to go there: to what they're good at, and the strong to where there are weapons.
  pullOf({ id, teaches }, members) {
    if (!STATIONS[id]) return 0.7;
    return members.reduce((sum, { info }) => sum + (info.talent === teaches ? 2.5 : 0) + (info.type === 'hunter' && ['sparring', 'archery'].includes(id) ? 1.5 : 0), 1);
  }
  // Empty-handed and on their feet again.
  letGo(t) {
    this.arena.dropWindup(t);
    this.arena.lowerGuard(t);
    Object.assign(t, { weapon: null, arrows: 0, action: null, climbing: null, up: null, running: false, looksTo: null, climbFor: 0 });
  }

  // ----- a frame of it -----
  update(dt) {
    const { arena } = this, now = arena.time.now;
    this.groups.forEach((group) => {
      if (now > group.until && !group.members.some((t) => t.up || t.climbing || t.leap || t === this.held || t === this.busy)) this.moveOn(group);
      group.posts.forEach((post, t) => this.play(t, post, group, dt));
    });
    this.updateArrows();
  }
  play(t, post, group, dt) {
    const { arena } = this, { at } = post, now = arena.time.now;
    if (t === this.busy) return;
    Object.assign(t, { hp: 100, stamina: 100, winded: false, mode: 'wander' });
    if (t.leap) return arena.leapVelocity(t);
    if (t === this.held && !t.up && !t.climbing) { t.setVelocity(0, 0); return this.face(t, arena.player); } // you are talking to them
    if (!post.there) {
      if (dist(t, at) < 14) { post.there = true; if (post.does !== 'run') this.takeUp(t, post); } else {
        if (now - post.since > CROWD.GIVES_UP * 1000) return this.moveOn(group);
        return arena.walkTo(t, at.x, at.y, CFG.AI_SPEED * 0.7, dt);
      }
    }
    if (post.does !== 'run') {
      t.setVelocity(0, 0);
      if (dist(t, at) > 20 && !t.up) { post.there = false; post.since = now; return this.letGo(t); } // someone walked into them
      if (!['spar', 'talk', 'listen'].includes(post.does)) arena.turnTo(t, at.facing, dt);
    }
    DRILLS[post.does](this, t, { ...post, mate: this.mateOf(post) }, dt);
  }
  takeUp(t, { does, at }) {
    const arms = { spar: this.dice.pick(['spear', 'sword', 'axe']), shoot: 'bow' };
    t.weapon = arms[does] || null;
    t.drillAt = this.arena.time.now + this.dice.between(200, 1500);
    t.setRotation(at.facing);
  }
  stand(t, at) { t.body.reset(at.x, at.y); t.setPosition(at.x, at.y).setRotation(at.facing); }
  face(t, { x, y }) { t.setRotation(Phaser.Math.Angle.RotateTo(t.rotation, Phaser.Math.Angle.Between(t.x, t.y, x, y), 0.12)); }
  // Who stands opposite at the sparring: posts come in pairs.
  mateOf({ place, at }) {
    if (place !== 'sparring') return null;
    const { posts } = this.places().find(({ id }) => id === place), other = posts[posts.indexOf(at) ^ 1];
    const [mate] = this.groups.flatMap(({ posts: theirs }) => [...theirs].filter(([, post]) => post.at === other && post.there).map(([t]) => t));
    return mate || null;
  }
  onBeat(t, act) {
    const { now } = this.arena.time;
    if (now < t.drillAt) return;
    t.drillAt = now + this.dice.between(...CROWD.BEAT_MS);
    act();
  }

  // ----- blows and arrows that hurt nobody -----
  swings(t) {
    const { arena } = this, blow = arena.blowOf(t);
    arena.dropWindup(t);
    t.lastAttack = arena.time.now;
    arena.view.swung(t, blow);
    if (!blow.ranged) arena.soundAt(t, SFX.swish);
  }
  letFly(t) {
    this.arena.shoot(t, this.arena.stats(t));
  }
  // They go past everyone, and stop in the targets. Yours count (js/hall-drills.js).
  updateArrows() {
    const { arena } = this;
    arena.arrowGroup.getChildren().slice().forEach((arrow) => {
      arrow.body.checkCollision.none = true;
      if (arrow.x > CENTER - HALL.halfWide + 22 && arena.time.now - arrow.born < 2000) return;
      if (arrow.owner === arena.player) arena.tutorial.landed(arrow);
      arena.view.arrowLanded(arrow);
      arena.soundAt(arrow, SFX.thud);
      arrow.destroy();
    });
  }
}
