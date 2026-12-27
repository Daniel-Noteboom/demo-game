// You: moving, what is within reach, the hint that says so, and what E does about it.
// Mixed into GameScene.
const PlayerMixin = {
  updatePlayer(dt) {
    const p = this.player;
    this.movePlayer(p);
    this.drawGuard(p, p.guardG.clear());
    if (p.move) this.drawWindup(p, p.guardG, 0xffe9b0);
    this.drawStamina(p);
    this.fadeCover(p);

    const near = this.surroundings(p);
    const talk = p.up || p.down ? null : this.updateTalk(dt);
    this.updateBinding(p, this.keys.F.isDown && !p.up, dt);
    this.setHint(this.hintFor(p, near, talk));
    if (!p.up && !p.down) this.useSurroundings(p, near, dt);
  },

  movePlayer(p) {
    const k = this.keys, pointer = this.input.activePointer;
    pointer.updateWorldPoint(this.cameras.main);
    p.setRotation(Phaser.Math.Angle.Between(p.x, p.y, pointer.worldX, pointer.worldY));
    this.playerRing.setPosition(p.x, p.y);
    if (p.knockUntil && this.time.now < p.knockUntil) return;

    let vx = 0, vy = 0;
    if (k.A.isDown || k.LEFT.isDown) vx -= 1;
    if (k.D.isDown || k.RIGHT.isDown) vx += 1;
    if (k.W.isDown || k.UP.isDown) vy -= 1;
    if (k.S.isDown || k.DOWN.isDown) vy += 1;
    const len = Math.hypot(vx, vy) || 1;
    p.sneaking = k.SHIFT.isDown && !p.down;
    this.updateStance(p, vx, vy);
    p.running = k.SPACE.isDown && !p.guarding && !this.isCommitted(p) && (vx || vy) !== 0 && !p.sneaking && !p.winded && !p.down;
    this.updateClimbing(p, !!(vx || vy));
    const speed = this.isHeld(p) || p.up ? 0 : p.down ? CFG.CRAWL_SPEED : (p.running ? this.runSpeed(p) : CFG.PLAYER_SPEED * (p.sneaking ? CFG.SNEAK : 1)) * this.moveScale(p);
    if (this.isDodging(p)) this.dodgeVelocity(p);
    else p.setVelocity((vx / len) * speed, (vy / len) * speed);
  },

  // Canopies, grass and your shelter fade when you're under them, so you can still see yourself.
  fadeCover(p) {
    const fade = (sprite, target) => { sprite.alpha += (target - sprite.alpha) * 0.15; };
    for (const tr of this.trees) if (tr.canopy) fade(tr.sprite, dist(tr, p) < tr.r ? 0.45 : 1);
    for (const g of this.grass) {
      if (g.left) fade(g.sprite, dist(g, p) < g.r ? 0.55 : 1);
      else g.sprite.alpha = 1;
    }
    if (this.shelter) fade(this.shelter.sprite, p.sheltered ? 0.5 : 1);
  },
  // an arc around you while you're anything but fresh
  drawStamina(p) {
    const g = this.staminaArc.clear();
    if (p.stamina >= 100) return;
    const color = p.winded ? 0xe5484d : p.stamina < 35 ? 0xe8943a : 0x9fd68a;
    g.lineStyle(3.5, color, 0.95).beginPath().arc(p.x, p.y, 21, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (p.stamina / 100)).strokePath();
  },

  // ----- what is around you -----
  // Everything E could do something with, most pressing first: { hint, act }. No act means it's only worth a warning.
  withinReach(p) {
    const reach = [];
    const offer = (thing, describe) => { if (thing) reach.push(describe(thing)); };
    offer(this.helplessInReach(p), (t) => ({ hint: t.down ? `E  Take what ${t.info.name} has` : `E  Rob ${t.info.name} while they sleep`, act: () => this.startRobbing(t) }));
    offer(this.nearest(this.items.filter((i) => dist(i, p) < CFG.REACH && !this.itemAction(i).full), p), (item) => ({ hint: `E  ${this.itemAction(item).verb}`, act: () => this.pickUp(p, item) }));
    offer(!this.cache.open && dist(p, this.cache) < 44, () => ({ hint: `E  Force open the supply cache (${CFG.CACHE_SECONDS} seconds, and loud)`, act: () => this.startCache() }));
    offer(this.nearest(this.bushes.filter((b) => b.berries > 0), p, 36), (bush) => (this.spotsNightlock(p, bush) ? { hint: 'Nightlock. One handful could kill you' } : { hint: 'E  Eat berries', act: () => this.eatBush(p, bush) }));
    offer(this.emptyCamp(p), (camp) => ({ hint: 'E  Take over this empty shelter', act: () => this.claimCamp(camp) }));
    offer(this.nearest(this.snares, p, 34), (snare) => ({ hint: snare.owner === p ? 'E  Take back your snare' : 'E  Take this snare. Someone set it for you', act: () => this.takeSnare(snare) }));
    return reach;
  },
  surroundings(p) {
    const { bottle } = p.pack, water = this.inPond(p.x, p.y, 1.35);
    return {
      reach: this.withinReach(p),
      packFull: this.items.some((i) => dist(i, p) < CFG.REACH && this.itemAction(i).full),
      water, drinkable: water && (p.thirst < 99 || (!!bottle && !bottle.full)),
      fire: this.nearOwnFire(p, 34),
      source: this.nearSource(p),
      climbable: this.knows(p, 'climbing') && !!this.treeInReach(p),
    };
  },

  // The one line that matters most right now.
  hintFor(p, { reach, packFull, water, drinkable, fire, source, climbable }, talk) {
    if (p.up) return 'Up a tree. R or any step takes you down';
    if (p.down) return 'You are down. Crawl for cover, or hold still and F to bind your wound';
    if (this.isHeld(p)) return 'Caught in a snare! Hold on…';
    if (this.inPond(p.x, p.y) && p.chill > CFG.CHILL_GRACE * 0.6) return 'The water is freezing. Get out!';
    if (p.gather && source && !(this.talkHeld > 0)) return this.gatherHint(p, source);
    if (talk && talk.pressing) return talk.text;
    if (p.wounds.binding > 0) return `Binding your wound… ${Math.round((p.wounds.binding / this.bindSeconds(p)) * 100)}%`;
    if (p.action) return this.actionHint();
    if (reach.length) return reach[0].hint;
    if (drinkable) return p.pack.bottle && !p.pack.bottle.full ? 'Hold E  Drink and fill your bottle' : 'Hold E  Drink (you can reach from the bank)';
    if (this.isBleeding(p)) return 'Hold F  Stand still and bind your wound';
    if (fire) return 'C  Craft at the fire   ·   E  Stamp it out';
    const canBuild = p.pack.count('wood') >= CFG.WOOD_FOR_SHELTER;
    if (source && !(canBuild && !this.shelter)) return `${this.gatherHint(p, source)}${climbable ? '   ·   R  Climb' : ''}`;
    if (packFull) return `Your pack is full. 1-${CFG.PACK_SLOTS} uses something, G and a number drops it.`;
    if (canBuild && !this.shelter) return `B  Build a shelter (${CFG.WOOD_FOR_SHELTER} wood)`;
    if (climbable && !p.sheltered) return 'R  Climb out of reach';
    if (canBuild) return `B  Move your shelter here (${CFG.WOOD_FOR_SHELTER} wood)`;
    if (talk) return talk.text;
    if (this.isNight()) return `Z  Sleep until dawn${this.isWarm(p) ? '' : '. You are getting cold'}`;
    if (p.sheltered) return 'In your shelter: hidden, healing faster, safe tonight';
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
    this.splashFx.explode(2, p.x + Math.cos(p.rotation) * 10, p.y + Math.sin(p.rotation) * 10);
  },

  buildShelter() {
    const p = this.player;
    if (this.over || this.frozen || !p.alive || this.handsFull()) return;
    const wood = p.pack.count('wood');
    if (wood < CFG.WOOD_FOR_SHELTER) { this.log(`A shelter needs ${CFG.WOOD_FOR_SHELTER} wood. You have ${wood}. Hold E at a tree.`); return; }
    const x = p.x + Math.cos(p.rotation) * 10, y = p.y + Math.sin(p.rotation) * 10;
    if (!this.canPlace({ x, y }, CFG.STOCKPILE_CLEAR)) { this.log("You can't build here."); return; }
    if (this.shelter) { this.removeShelter(); this.log('You take down your old shelter and build a new one here.'); }
    else this.log('You build a lean-to shelter. Sleep in it at nightfall.');
    p.pack.remove('wood', CFG.WOOD_FOR_SHELTER);
    this.placeShelter(x, y);
    this.puffFx.explode(10, x, y);
    SFX.pickup();
  },
};
