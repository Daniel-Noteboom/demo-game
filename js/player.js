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
    if (!this.followMark(p, dt) && !p.running) controls.turn(p, dt);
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
    if (p.running && !p.leap) this.turnTo(p, this.steering, dt);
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
  knowsName(t) { return this.frozen || this.isAlly(t) || ((dist(t, this.player) < CFG.NAME_RANGE || this.isFound(t)) && !this.isUnseen(t) && this.isLit(t) && (this.isFound(t) || !this.isLostInMist(t))); },

  // ----- what is around you -----
  // Everything E could do something with, most pressing first: { hint, act }. No act means it's only worth a warning.
  withinReach(p) {
    const reach = [];
    const offer = (thing, describe) => { if (thing) reach.push(describe(thing)); };
    offer(this.helplessInReach(p), (t) => ({ hint: t.down ? `E  Take what ${t.info.name} has` : `E  Rob ${t.info.name} while they sleep`, act: () => this.startRobbing(t) }));
    offer(this.nearest(this.mines, p, 38), (mine) => ({ hint: mine.owner === p ? 'E  Dig up your mine, carefully' : 'A mine! E  Dig it up, carefully', act: () => this.startLifting(mine) }));
    const body = this.bodyInReach(p), search = () => offer(body, () => ({ hint: `E  Search ${body.who.info.name}'s body`, act: () => this.startSearchingBody(body) }));
    if (p.weapon) search(); // unarmed, the weapon beside them comes first
    offer(this.nearest(this.items.filter((i) => this.canTouch(p, i, CFG.REACH) && !this.itemAction(i).full), p), (item) => ({ item, hint: `E  ${this.pullHint(p, item) || this.itemAction(item).verb}`, act: () => this.reachFor(item) }));
    if (!p.weapon) search();
    offer(this.atHoard(p) && this.pickFromHoard(p), (item) => ({ hint: this.hoardHint(p, item), act: () => this.startTaking(item) }));
    offer(!this.cache.open && dist(p, this.cache) < 44, () => ({ hint: `E  Force open the supply cache (${CFG.CACHE_SECONDS} seconds, and loud)`, act: () => this.startCache() }));
    offer(this.nearest(this.bushes.filter((b) => b.berries > 0), p, 36), (bush) => (this.spotsNightlock(p, bush) ? { hint: 'Nightlock. One handful could kill you' } : { hint: 'E  Eat berries', act: () => this.eatBush(p, bush) }));
    offer(this.nearest(this.minedPlates(), p, 34), (plate) => ({ hint: `E  Dig up the mine under this plate (${CFG.MINE_DIG_SECONDS} seconds)`, act: () => this.startDigging(plate) }));
    offer(this.emptyCamp(p), (camp) => ({ hint: 'E  Take over this empty shelter', act: () => this.claimCamp(camp) }));
    offer(this.nearest(this.snares, p, 34), (snare) => ({ hint: snare.owner === p ? 'E  Take back your snare' : 'E  Take this snare. Someone set it for you', act: () => this.takeSnare(snare) }));
    return reach;
  },
  surroundings(p) {
    const { bottle } = p.pack, water = this.inPond(p.x, p.y, 1.35);
    return {
      reach: this.withinReach(p),
      packFull: this.items.some((i) => this.canTouch(p, i, CFG.REACH) && this.itemAction(i).full),
      water, drinkable: water && (p.thirst < 99 || (!!bottle && !bottle.full)),
      fire: this.nearOwnFire(p, 34),
      source: this.nearSource(p),
      climbable: this.knows(p, 'climbing') && !!this.treeInReach(p),
      crag: this.cragInReach(p),
    };
  },

  // The one line that matters most right now.
  hintFor(p, { reach, packFull, water, drinkable, fire, source, climbable, crag }, talk) {
    if (p.glassing) return `Look around for anyone hiding. ${p.pack.find('binoculars') + 1} puts the binoculars away`;
    if (p.charging) return this.chargeHint(p);
    if (p.up) return 'Up a tree. Only the strong, climbers and arrows reach you. R or any step takes you down';
    if (p.down) return 'You are down. Crawl for cover, or hold still and F to bind your wound';
    if (!this.isOnFeet(p)) return p.liesDown ? 'Lying low, and harder to spot. H or any step gets you up' : 'Getting up…';
    if (this.isHeld(p)) return 'Caught in a snare! Hold on…';
    if (p.swims) return p.chill > CFG.CHILL_GRACE * 0.6 ? 'The lake is freezing. Get to a bank!' : 'Swimming. You can only get out at the shore or the island';
    if (this.onBeam(p) && Math.abs(p.lean) > 0.45) return 'You are losing your balance! Press the other way, or slow down';
    if (this.isWading(p) && p.chill > CFG.CHILL_GRACE * 0.6) return 'The water is freezing. Get out!';
    const chased = this.view.controls.hint();
    if (chased) return chased;
    if (p.gather && source && !(this.talkHeld > 0)) return this.gatherHint(p, source);
    if (talk && talk.pressing) return talk.text;
    const above = !p.action && !p.wounds.binding && this.aliveTributes().find((t) => this.isOverhead(p, t) && !this.isAlly(t));
    if (above) return `${above.info.name} is in the tree above you. ${this.stats(p).ranged ? 'Click to shoot' : this.reachesUp(p) ? 'Click to strike' : 'Too high for you to strike, but an arrow would reach'}`;
    if (p.wounds.binding > 0) return `Binding your wound… ${Math.round((p.wounds.binding / this.bindSeconds(p)) * 100)}%`;
    if (p.action) return this.actionHint();
    if (reach.length) return reach[0].hint;
    const advice = this.battleHint(p);
    if (advice) return advice;
    if (drinkable) return p.pack.bottle && !p.pack.bottle.full ? 'Hold E  Drink and fill your bottle' : 'Hold E  Drink (you can reach from the bank)';
    if (crag) return this.cragAt(p) === crag ? 'V  Leap off   ·   R  Climb down   ·   H  Lie flat' : crag.base ? 'R  Climb higher' : 'R  Climb the crag';
    const hurdle = this.nearest(this.trees.filter((o) => o.hurdle), p, 56);
    if (hurdle) return `V  Jump over the ${HURDLE_NAMES[hurdle.hurdle]}`;
    if (this.isHigh(p)) return 'H  Lie flat, to be harder to spot';
    if (this.isBleeding(p)) return 'Hold F  Stand still and bind your wound, or sneak with a hand on it';
    if (fire) return 'C  Craft at the fire   ·   E  Stamp it out';
    const canBuild = p.pack.count('wood') >= CFG.WOOD_FOR_SHELTER;
    if (source && !(canBuild && !this.shelter)) return `${this.gatherHint(p, source)}${climbable ? '   ·   R  Climb' : ''}`;
    if (packFull) return `Your pack is full. 1-${CFG.PACK_SLOTS} uses something, G and a number drops it.`;
    if (canBuild && !this.shelter) return `Hold B  Build a shelter (${CFG.WOOD_FOR_SHELTER} wood)`;
    if (climbable && !p.sheltered) return 'R  Climb up and hide';
    if (canBuild) return `Hold B  Move your shelter here (${CFG.WOOD_FOR_SHELTER} wood)`;
    if (talk) return talk.text;
    if (this.isNight()) return `Z  Sleep until dawn${this.isWarm(p) ? '' : '. You are getting cold'}`;
    if (p.sheltered) return 'In your shelter: hidden, healing faster, safe tonight';
    if (p.concealed && this.inCave(p)) return 'In the cave: hidden while you keep still, and out of the cold tonight';
    if (p.concealed && this.blendsIn(p)) return 'Painted, and as good as invisible while you lie still';
    if (p.concealed) return 'Hidden. Stay still, or hold Shift to sneak.';
    if (p.hidden) return 'Hold still or sneak (Shift) to hide here';
    return '';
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
    p.thirst = Math.min(100, p.thirst + 30 * dt);
    p.filling += dt;
    if (bottle && !bottle.full && p.filling >= CFG.BOTTLE_FILL_SECONDS) { bottle.full = true; this.log('You fill your bottle.'); }
    if (now <= (p.gulpAt || 0)) return;
    p.gulpAt = now + 450;
    SFX.gulp();
    this.view.drank(p);
  },

  buildShelter() {
    const p = this.player;
    if (this.over || this.frozen || !p.alive || this.handsFull() || (p.action && p.action.site)) return;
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
