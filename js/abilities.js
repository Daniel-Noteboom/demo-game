// What each tribute is good at: strength, speed and stealth from 1 to 5 (3 is ordinary), one skill, and a training score.
// You choose yours in training (js/training.js); everyone else's are in the roster. The same rules bind you and every rival.
// Mixed into GameScene.
const AbilityMixin = {
  // 1 for ordinary, more or less by `step` for each point above or below
  ability(t, stat, step) { return t.isAnimal ? 1 : 1 + (t.info.stats[stat] - 3) * step; },
  knows(t, talent) { return !t.isAnimal && t.info.talent === talent; },

  bindSeconds(t) { return CFG.BIND_SECONDS * (this.knows(t, 'healing') ? 0.5 : 1); },
  snareSeconds(t) { return CFG.SNARE_SECONDS * (this.knows(t, 'snares') ? 0.5 : 1); },
  snareLimit(t) { return t.isPlayer ? (this.knows(t, 'snares') ? CFG.TRAPPER_SNARE_MAX : CFG.SNARE_MAX) : CFG.AI_SNARE_MAX; },
  snareHold(owner) { return CFG.SNARE_HOLD_MS * (this.knows(owner, 'snares') ? 2 : 1); },
  craftSeconds(t, recipe) { return recipe.seconds * (this.knows(t, 'fire') && (recipe.atFire || recipe.id === 'campfire') ? 0.5 : 1); },
  smokeAfter(t) { return this.knows(t, 'fire') ? CFG.FIRECRAFT_SMOKE_AFTER : CFG.SMOKE_AFTER; },
  burn(t) { return this.knows(t, 'fire') ? 0.5 : 1; },

  // ----- the score -----
  // Whom a hunter goes for: the nearest, but Careers would rather have someone who scored well.
  prey(t, seen) {
    if (!t.info.pack || this.isOpening()) return this.nearest(seen, t);
    const worth = (o) => dist(t, o) * (1.35 - o.info.score * 0.05);
    return seen.reduce((best, o) => (!best || worth(o) < worth(best) ? o : best), null);
  },
  // how much farther (or less far) they'll go for them
  appeal(t, foe) { return t.info.pack ? 1 + (foe.info.score - 7) * CFG.SCORE_APPEAL : 1; },
  // Someone out there liked what they saw in training.
  sponsorGift() {
    const p = this.player;
    if (p.info.score < CFG.SPONSOR_SCORE) return;
    const kind = p.hp < 60 ? 'bandage' : p.hunger < p.thirst ? 'food' : 'water', at = this.landingSpot(p);
    this.addItem(kind, at.x, at.y);
    this.log(`A sponsor remembers your training score. A parachute lands near you: ${labelOf(kind).toLowerCase()}.`);
  },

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
  // Out of reach of blades, teeth and most eyes, but not of arrows or fire. Up there you can only wait.
  treeInReach(t) { return this.nearest(this.trees.filter((tr) => tr.canopy), t, CFG.CLIMB_REACH); },
  climb(t, tree) {
    if (t.up === tree) return;
    t.up = tree;
    t.setDepth(tree ? 21 : 10);
    t.setVelocity(0, 0);
    if (!t.isPlayer) return;
    this.dustFx.explode(4, t.x, t.y);
    SFX.chop();
    this.log(tree ? 'You climb into the branches. Only arrows and fire can reach you here.' : 'You climb down.');
  },
  // Both hands are on the branch. Says so, and returns true, if you're up a tree.
  handsFull() {
    if (!this.player.up) return false;
    this.log('You need both hands to hold on. Climb down first.');
    return true;
  },
  // Q goes up, and Q or any step comes down. `moving` is whether you're pressing a direction.
  updateClimbing(p, moving) {
    const pressed = Phaser.Input.Keyboard.JustDown(this.keys.Q);
    if (p.up) { if (pressed || moving) this.climb(p, null); return; }
    if (!pressed || p.action || this.isHeld(p)) return;
    const tree = this.treeInReach(p);
    if (!this.knows(p, 'climbing')) this.log("You never learned to climb. That was a choice you made in training.");
    else if (!tree) this.log('Stand by a trunk to climb it.');
    else if (this.isLame(p)) this.log("You can't climb on a hurt leg.");
    else this.startAction('Climbing', CFG.CLIMB_SECONDS, () => this.climb(p, tree));
  },
  // Rivals who climb go up once they reach the tree they were hiding or running to.
  updatePerch(t) {
    if (!this.knows(t, 'climbing')) return;
    const waiting = (t.mode === 'hide' && t.dest && dist(t, t.dest) < 16) || (t.mode === 'flee' && (t.up || (t.refuge && dist(t, t.refuge) < 20)));
    this.climb(t, waiting && !this.isLame(t) && !this.doomedAt(t) ? this.treeInReach(t) : null);
  },

  // ----- rivals who set snares -----
  // They lay one on the way in to wherever they've gone to ground.
  layTrap(t) {
    const now = this.time.now;
    if (!this.knows(t, 'snares') || t.mode !== 'hide' || !t.dest || dist(t, t.dest) > 16 || now < (t.trapAt || 0)) return;
    t.trapAt = now + CFG.AI_SNARE_EVERY_MS;
    if (this.snares.filter((s) => s.owner === t).length >= this.snareLimit(t)) return;
    const a = Math.atan2(CENTER - t.y, CENTER - t.x) + this.rnd.realInRange(-0.8, 0.8), spot = { x: t.x + Math.cos(a) * 55, y: t.y + Math.sin(a) * 55 };
    if (this.canPlace(spot) && !this.trees.some((tr) => dist(tr, spot) < 24)) this.placeSnare(spot.x, spot.y, [], t);
  },
};
