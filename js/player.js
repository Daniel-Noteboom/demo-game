// You: moving, what is within reach, the hint that says so, and what E does about it.
// Mixed into GameScene.
const PlayerMixin = {
  updatePlayer(dt) {
    const p = this.player;
    this.movePlayer(p, dt);

    const near = this.surroundings(p);
    const talk = p.up || p.down ? null : this.updateTalk(dt);
    this.updateBinding(p, this.keys.F.isDown && !p.up, dt);
    this.setHint(this.hintFor(p, near, talk));
    p.eyeing = p.up || p.down || !near.reach.length ? null : near.reach[0].item || null;
    if (!p.up && !p.down && this.isOnFeet(p)) this.useSurroundings(p, near, dt);
  },

  // You run the way you face. Otherwise your controls say which way that is (js/controls.js).
  movePlayer(p, dt) {
    const k = this.keys, { controls } = this.view;
    p.locked = controls.locked;
    if (!this.followMark(p, dt) && (p.locked || !p.running)) controls.turn(p, dt);
    if (p.knockUntil && this.time.now < p.knockUntil && !p.leap) return;

    this.steering = controls.steering(); // the way you're pressing, even if something holds you back
    const moving = this.steering !== null;
    if (!moving && !k.SPACE.isDown) p.haltsFirst = false;
    else if (!p.haltsFirst) p.liesDown = false;
    if (this.settle(p, dt)) { Object.assign(p, { sneaking: false, running: false }); return this.propel(p, p.rotation, 0, dt); }
    p.sneaking = k.SHIFT.isDown && !p.down;
    this.updateStance(p);
    p.running = k.SPACE.isDown && !p.guarding && !this.isCommitted(p) && moving && !p.sneaking && !p.winded && !p.down;
    this.updateClimbing(p, moving);
    const speed = this.isHeld(p) || p.up ? 0 : p.down ? CFG.CRAWL_SPEED : (p.running ? this.runSpeed(p) : CFG.PLAYER_SPEED * (p.sneaking ? CFG.SNEAK : 1)) * this.moveScale(p);
    if (p.leap) this.leapVelocity(p);
    else if (this.isDodging(p)) this.dodgeVelocity(p);
    else this.propel(p, this.steering ?? p.rotation, moving ? speed : 0, dt);
    if (p.running && !p.locked && !p.leap) this.turnTo(p, this.steering, dt);
  },

  // ----- what you can make out of others -----
  // You judge a rival by how they move, bleed and what they hold. You recognise anyone in plain sight nearby, but someone hiding, in the dark or lost in mist gives nothing away.
  isUnseen(t) {
    if (t.isPlayer || this.isAlly(t) || this.isFound(t)) return false;
    if (t.up) return t.concealed && !this.isBeneath(this.player, t);
    const overEdge = this.isFlat(t) && this.heightAt(this.player) < this.heightAt(t) - CFG.HIGH_GROUND; // flat on high ground above you
    return (t.concealed || overEdge) && dist(t, this.player) > 100;
  },
  canMakeOut(o) { return !this.isUnseen(o) && this.isLit(o) && !this.isLostInMist(o); },
  knowsName(t) { return (this.frozen && !this.tutorial) || this.isAlly(t) || ((dist(t, this.player) < CFG.NAME_RANGE || this.isFound(t)) && !this.isUnseen(t) && this.isLit(t) && (this.isFound(t) || !this.isLostInMist(t))); },

  // ----- what is around you -----
  // Everything E could do something with, most pressing first: { hint, act }. No act means it's only worth a warning.
  withinReach(p) {
    const reach = [];
    const offer = (thing, describe) => { if (thing) reach.push(describe(thing)); };
    offer(this.helplessInReach(p), (t) => ({ hint: t.down ? `E  Take what ${t.info.name} has` : `E  Rob ${t.info.name} while they sleep${this.sleepsLightly(t) ? '. They sleep lightly now' : ''}`, act: () => this.startRobbing(t) }));
    offer(this.nearest(this.mines, p, 38), (mine) => ({ hint: mine.owner === p ? 'E  Dig up your mine, carefully' : 'A mine! E  Dig it up, carefully', act: () => this.startLifting(mine) }));
    const body = this.bodyInReach(p), search = () => offer(body, () => ({ hint: `E  Search ${body.who.info.name}'s body`, act: () => this.startSearchingBody(body) }));
    if (p.weapon) search(); // unarmed, the weapon beside them comes first
    offer(this.nearest(this.items.filter((i) => this.canTouch(p, i, CFG.REACH) && !this.itemAction(i).full), p), (item) => ({ item, hint: `E  ${this.pullHint(p, item) || this.itemAction(item).verb}`, act: () => this.reachFor(item) }));
    if (!p.weapon) search();
    offer(this.atHoard(p) && this.pickFromHoard(p), (item) => ({ hint: this.hoardHint(p, item), act: () => this.startTaking(item) }));
    offer(!this.atHoard(p) && this.canTakeOver(p), () => ({ hint: 'Hold B  Take over the Cornucopia' }));
    offer(!this.cache.open && dist(p, this.cache) < 44, () => ({ hint: `E  Force open the supply cache (${CFG.CACHE_SECONDS} seconds, and loud)`, act: () => this.startCache() }));
    offer(this.nearest(this.bushes.filter((b) => b.berries > 0), p, 36), (bush) => (this.spotsNightlock(p, bush) ? { hint: 'Nightlock. One handful could kill you' } : { hint: 'E  Eat berries', act: () => this.eatBush(p, bush) }));
    offer(this.nearest(this.minedPlates(), p, 34), (plate) => ({ hint: `E  Dig up the mine under this plate (${CFG.MINE_DIG_SECONDS} seconds)`, act: () => this.startDigging(plate) }));
    offer(this.emptyCamp(p), (camp) => ({ hint: 'E  Take over this empty shelter', act: () => this.claimCamp(camp) }));
    offer(this.nearest(this.snares, p, 34), (snare) => ({ hint: snare.owner === p ? 'E  Take back your snare' : 'E  Take this snare. Someone set it for you', act: () => this.takeSnare(snare) }));
    return reach;
  },
  surroundings(p) {
    const { bottle } = p.pack, drink = this.drinkAt(p), source = this.nearSource(p), snow = drink === 'snow', water = !!drink && !snow && (drink === 'water' || p.thirst < 99 || (!!bottle && !bottle.full));
    return {
      reach: this.withinReach(p),
      packFull: this.items.some((i) => this.canTouch(p, i, CFG.REACH) && this.itemAction(i).full),
      drink, water, drinkable: snow ? p.thirst < (source ? CFG.PECKISH : CFG.SNOW_THIRST) : water && (p.thirst < 99 || (!!bottle && !bottle.full)),
      fire: this.nearOwnFire(p, 34),
      source,
      climbable: this.knows(p, 'climbing') && !!this.treeInReach(p),
      crag: this.cragInReach(p),
    };
  },

  // What E does here: tapped for whatever is in reach, held to drink or gather.
  useSurroundings(p, { reach, water, drinkable, fire, source }, dt) {
    const { E } = this.keys;
    if (Phaser.Input.Keyboard.JustDown(E) && !p.action) {
      const first = reach.find((r) => r.act);
      if (first) first.act();
      else if (fire && !water) this.stampOutFire();
    }
    const holding = E.isDown && !reach.length && !p.action;
    if (holding && drinkable) this.drinkHere(p, dt); else p.filling = 0;
    this.updateGather(p, holding && !fire && !water ? source : null, dt);
  },
  drinkHere(p, dt) {
    const { bottle } = p.pack, now = this.time.now;
    p.filling = this.swallow(p, dt) ? p.filling + dt : 0;
    if (bottle && !bottle.full && p.filling >= CFG.BOTTLE_FILL_SECONDS) { bottle.full = true; this.log('You fill your bottle.'); }
    if (now <= (p.gulpAt || 0)) return;
    p.gulpAt = now + 450;
    SFX.gulp();
    this.view.drank(p);
  },

  buildShelter() {
    const p = this.player;
    if (this.over || this.frozen || !p.alive || this.handsFull() || (p.action && p.action.site)) return;
    if (this.canTakeOver(p)) return this.startTakingOver();
    const wood = p.pack.count('wood');
    if (wood < CFG.WOOD_FOR_SHELTER) { this.log(`A shelter needs ${CFG.WOOD_FOR_SHELTER} wood. You have ${wood}. Hold E at a tree.`); return; }
    const x = p.x + Math.cos(p.rotation) * 10, y = p.y + Math.sin(p.rotation) * 10;
    if (!this.canPlace({ x, y }, CFG.CORNUCOPIA_CLEAR)) { this.log("You can't build here."); return; }
    const site = { x, y, progress: 0 };
    this.startAction('Building a shelter', CFG.BUILD_SECONDS, () => {
      if (p.pack.count('wood') < CFG.WOOD_FOR_SHELTER) return;
      if (this.shelter) this.log('You leave your old shelter for a new one here.');
      else this.log('You build a lean-to shelter. Sleep in it at nightfall.');
      p.pack.remove('wood', CFG.WOOD_FOR_SHELTER);
      this.placeShelter(x, y);
      this.view.shelterBuilt(site);
    }, { held: 'B', site });
  },
};
