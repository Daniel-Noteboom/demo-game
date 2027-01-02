// What each tribute is good at: strength, speed, stealth and hearing (js/hearing.js) from 1 to 5 (3 is ordinary), one skill, and a training score.
// You choose yours in training (js/training.js); everyone else's are in the roster. The same rules bind you and every rival.
// Mixed into GameScene.
const AbilityMixin = {
  // 1 for ordinary, more or less by `step` for each point above or below
  ability(t, stat, step) { return t.isAnimal ? 1 : 1 + (t.info.stats[stat] - 3) * step; },
  knows(t, talent) { return !t.isAnimal && t.info.talent === talent; },

  // To pull a weapon free of the pile. Those who came to fight know how, quick hands nearly do, and strength helps.
  gripSeconds(t) {
    const grip = t.info.type === 'hunter' ? 'fighter' : this.knows(t, 'hands') ? 'trained' : 'other';
    return CFG.PULL_SECONDS[grip] / this.ability(t, 'strength', CFG.STRENGTH_PULL);
  },
  bindSeconds(t) { return CFG.BIND_SECONDS * (this.knows(t, 'healing') ? 0.5 : 1); },
  snareSeconds(t) { return CFG.SNARE_SECONDS * (this.knows(t, 'snares') ? 0.5 : 1); },
  snareLimit(t) { return t.isPlayer ? (this.knows(t, 'snares') ? CFG.TRAPPER_SNARE_MAX : CFG.SNARE_MAX) : CFG.AI_SNARE_MAX * (this.knows(t, 'snares') ? 2 : 1); },
  snareHold(owner) { return CFG.SNARE_HOLD_MS * (this.knows(owner, 'snares') ? 2 : 1); },
  craftSeconds(t, recipe) { return recipe.seconds * (this.knows(t, 'fire') && (recipe.atFire || recipe.id === 'campfire') ? 0.5 : 1); },
  smokeAfter(t) { return this.knows(t, 'fire') ? CFG.FIRECRAFT_SMOKE_AFTER : CFG.SMOKE_AFTER; },
  burn(t) { return this.knows(t, 'fire') ? 0.5 : 1; },

  // ----- the score -----
  // Whom a hunter goes for: the nearest, but the Careers would rather have someone who scored well.
  prey(t, seen) {
    if (!t.info.pack || this.isBloodbath()) return this.nearest(seen, t);
    const worth = (o) => dist(t, o) * (1.35 - o.info.score * 0.05);
    return seen.reduce((best, o) => (!best || worth(o) < worth(best) ? o : best), null);
  },
  // how much farther (or less far) they'll go for them
  appeal(t, foe) { return t.info.pack ? 1 + (foe.info.score - 7) * CFG.SCORE_APPEAL : 1; },

  // Dry, open ground close to someone, or their own feet if there is none.
  landingSpot(near) {
    const start = this.rnd.realInRange(0, Math.PI * 2);
    for (let i = 0; i < 36; i++) { // three widening rings
      const a = start + (i * Math.PI) / 6, r = 70 * (1 + Math.floor(i / 12)), at = { x: near.x + Math.cos(a) * r, y: near.y + Math.sin(a) * r };
      const inside = Math.min(at.x, at.y) > 40 && Math.max(at.x, at.y) < CFG.WORLD - 40;
      if (inside && this.canPlace(at) && !this.doomedAt(at) && !this.trees.some((tr) => dist(tr, at) < 26)) return at;
    }
    return { x: near.x, y: near.y };
  },

  // ----- up a tree -----
  // Out of reach of animals, most eyes and most blades (see reachesUp), but not of arrows or fire. Up there you can only wait.
  treeInReach(t) { return this.nearest(this.trees.filter((tr) => tr.canopy && !this.shuns(t, tr)), t, CFG.CLIMB_REACH); },
  climb(t, tree) {
    if (t.up === tree) return;
    t.up = tree;
    t.setVelocity(0, 0);
    t.climbing = null;
    if (tree) this.stirNest(tree.nest, t);
    if (!t.isPlayer) return;
    this.view.climbed(t);
    SFX.chop();
    this.log(tree ? 'You climb into the branches. Only arrows, fire, the strong and other climbers can reach you here.' : 'You climb down.');
  },
  // The climb under way, for you or a rival: { tree, crag or beam, time, seconds }, or null. In a tree, halfway up is halfway safe.
  climbOf(t) { return t.isPlayer ? t.action && (t.action.tree || t.action.crag || t.action.beam) && t.action : t.climbing; },
  // The tree they're in or on the way up, and how far: 0 on the ground, 1 in the branches.
  treeOf(t) { const climb = this.climbOf(t); return t.up || (climb && climb.tree) || null; },
  heightUp(t) { const climb = this.climbOf(t); return t.up ? 1 : climb ? clamp(climb.time / climb.seconds, 0, 1) : 0; },
  // A blow from below lands, or they get their legs up in time. The higher they are, the likelier. True if they got away.
  pullsUp(t) {
    const climb = this.climbOf(t);
    if (!climb || !climb.tree) return false;
    const [low, high] = CFG.CLIMB_ESCAPE;
    if (this.rnd.frac() >= low + (high - low) * this.heightUp(t)) return false;
    t.action = null;
    this.climb(t, climb.tree);
    if (t.isPlayer) this.log('You pull your legs up just in time.');
    return true;
  },
  loseGrip(t) {
    if (!this.climbOf(t)) return;
    if (t.isPlayer) this.log('You lose your grip and drop back down.');
    Object.assign(t, { climbing: null, action: null });
  },
  // Says so, and returns true, if you can't use your hands: up a tree, lying flat, or on the ground.
  handsFull() {
    const { up, down } = this.player;
    if (!up && !down && this.isOnFeet(this.player)) return false;
    this.log(down ? 'It is all you can do to crawl.' : !up ? 'Get up first, with H or any step.' : 'You need both hands to hold on. Climb down first.');
    return true;
  },
  // R goes up a tree or a crag, and back down, or onto a beam from the water. In a tree, any step comes down too. `moving` is whether you're pressing a direction.
  updateClimbing(p, moving) {
    const pressed = Phaser.Input.Keyboard.JustDown(this.keys.R);
    if (p.up) { if (pressed || moving) this.climb(p, null); return; }
    if (!pressed || p.action || p.leap || this.isHeld(p) || p.down || !this.isOnFeet(p)) return;
    if (p.swims) return this.tryBeam(p);
    const tree = this.treeInReach(p);
    if (!(tree && this.knows(p, 'climbing')) && this.tryCrag(p)) return;
    if (!this.knows(p, 'climbing')) this.log("You never learned to climb. That was a choice you made in training.");
    else if (!tree) this.log('Stand by a trunk to climb it.');
    else if (this.isLame(p)) this.log("You can't climb on a hurt leg.");
    else {
      this.startAction('Climbing', CFG.CLIMB_SECONDS, () => this.climb(p, tree));
      if (p.action) p.action.tree = tree;
    }
  },
  // Close enough under someone in a tree to see them up there: right below them, or by the trunk.
  isBeneath(a, t) { return Math.min(dist(a, t), dist(a, t.up)) <= CFG.CLIMB_REACH; },
  // Whether they could strike someone in the tree above them. Anyone's arrow gets there.
  reachesUp(t) { return this.knows(t, 'climbing') || t.info.stats.strength >= CFG.REACH_UP_STRENGTH; },
  isOverhead(a, t) { return !!t.up && this.isBeneath(a, t); },
  // Whoever they're running from has found them, is right beneath and can hurt them: the tree is no refuge any more. Only other tributes count.
  isTreed(t) {
    const foe = t.mode === 'flee' && t.up && t.target;
    return !!foe && !!foe.info && (t.aggro === foe || foe.target === t) && dist(t, foe) < CFG.TREED && (this.reachesUp(foe) || !!this.stats(foe).ranged);
  },
  // Rivals who climb go up once they reach the tree they were hiding or running to.
  updatePerch(t, dt) {
    if (!this.knows(t, 'climbing') || t.leap || (t.climbing && !t.climbing.tree)) return;
    if (this.isTreed(t)) { t.refuge = null; return this.climb(t, null); }
    const waiting = (t.mode === 'hide' && t.dest && dist(t, t.dest) < 16) || (t.mode === 'flee' && (t.up || t.climbing || (t.refuge && dist(t, t.refuge) < 20)));
    const tree = waiting && !this.isLame(t) && !this.doomedAt(t) && !this.isHeld(t) && !this.swarmNear(t) ? t.up || this.treeInReach(t) : null;
    if (t.up || !tree) { t.climbing = null; this.climb(t, tree); return; }
    if (!t.climbing || t.climbing.tree !== tree) t.climbing = { tree, time: 0, seconds: CFG.CLIMB_SECONDS };
    t.climbing.time += dt;
    if (t.climbing.time >= t.climbing.seconds) this.climb(t, tree);
  },
};
