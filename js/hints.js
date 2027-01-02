// The line at the bottom of the screen: what is happening to you, what E would do, and, unless you turn hints off in the menu, which command
// would help right now. It says only what you could see for yourself (docs/adr/0001). What shows at whoever you aim at is in js/aim.js.
// Mixed into GameScene.
const Hints = new Choice('Hints', { param: 'hints', key: 'arena-hints', options: { on: { label: 'on' }, off: { label: 'off' } }, usual: 'on' });

const HintMixin = {
  givesHints() { return Hints.id === 'on'; },

  // The one line that matters most right now.
  hintFor(p, around, talk) {
    const advises = this.givesHints() && !this.tutorial; // there the lesson says what to do
    if (this.dropping()) return this.dropHint(p);
    if (p.charging) return p.mark ? '' : this.chargeHint(p); // it's said at whoever you're locked on to
    return this.plightOf(p) || (advises && this.view.controls.hint()) || this.progressOf(p, around, talk) || (advises && this.aboveHint(p))
      || (around.reach.length ? around.reach[0].hint : '') || (advises && this.adviceFor(p, around, talk)) || '';
  },

  // ----- shown with hints off, too -----
  // While you hold G.
  dropHint(p) {
    const can = [p.pack.slots.some(Boolean) && `1-${CFG.PACK_SLOTS}  Drop from your pack`, p.weapon && `Q  Drop your ${labelOf(p.weapon).toLowerCase()}`].filter(Boolean);
    return can.join('   ·   ') || 'You have nothing to drop';
  },
  // What has hold of you.
  plightOf(p) {
    if (p.glassing) return `Look around for anyone hiding. ${p.pack.find('binoculars') + 1} puts the binoculars away`;
    if (p.up) return 'Up a tree. Only the strong, climbers and arrows reach you. R or any step takes you down';
    if (p.down) return 'You are down. Crawl for cover, or hold still and F to bind your wound';
    if (!this.isOnFeet(p)) return p.liesDown ? 'Lying low, and harder to spot. H or any step gets you up' : 'Getting up…';
    if (this.isCharged(p)) return this.metalIn(p) ? 'Your hair stands on end! Drop your metal and run: hold G, then Q or its number' : 'The air crackles! Get away from there';
    if (this.isHeld(p)) return { snare: 'Caught in a snare! Hold on…', arrow: 'The arrow pins you down! Guard yourself', net: 'You are under a net! Pull free…', trident: 'Their trident has you caught!' }[p.heldBy];
    if (p.swims) return this.swimHint(p);
    if (this.onBeam(p) && Math.abs(p.lean) > 0.45) return 'You are losing your balance! Press the other way, or slow down';
    if (this.isWading(p) && p.chill > CFG.CHILL_GRACE * 0.6) return 'The water is freezing. Get out!';
    return '';
  },
  swimHint(p) {
    if (p.action) return this.actionHint();
    const freezing = p.chill > CFG.CHILL_GRACE * 0.6;
    if (this.beamInReach(p)) return `${freezing ? 'The water is freezing!' : 'Swimming.'} R climbs back onto the beam`;
    return freezing ? 'The water is freezing. Get to a bank!' : 'Swimming. Make for a bank. Space swims harder';
  },
  // What you're in the middle of.
  progressOf(p, { source }, talk) {
    if (p.gather && source && !(this.talkHeld > 0)) return this.gatherHint(p, source);
    if (talk && talk.pressing) return talk.text;
    if (p.wounds.binding > 0) return `Binding your wound… ${Math.round((p.wounds.binding / this.bindSeconds(p)) * 100)}%`;
    return p.action ? this.actionHint() : '';
  },

  // ----- hints -----
  adviceFor(p, around, talk) { return this.battleHint(p, around) || this.stalkHint(p) || this.hintAround(p, around, talk); },
  // What the place you're in is good for, and what you carry.
  hintAround(p, { packFull, drink, water, drinkable, fire, source, climbable, crag }, talk) {
    if (drinkable && drink === 'snow') return 'Hold E  Eat snow. It chills you';
    if (drinkable && drink === 'melt') return p.pack.bottle && !p.pack.bottle.full ? 'Hold E  Melt snow, drink and fill your bottle' : 'Hold E  Melt snow and drink';
    if (drinkable) return p.pack.bottle && !p.pack.bottle.full ? 'Hold E  Drink and fill your bottle' : 'Hold E  Drink (you can reach from the bank)';
    if (crag) return this.cragAt(p) === crag ? 'V  Leap off   ·   R  Climb down   ·   H  Lie flat' : crag.base ? 'R  Climb higher' : 'R  Climb the crag';
    const hurdle = this.nearest(this.trees.filter((o) => o.hurdle), p, 56);
    if (hurdle) return `V  Jump over the ${hurdle.hurdle.name}`;
    const carried = this.packHint(p);
    if (carried) return carried;
    if (this.isBleeding(p)) return 'Hold F  Stand still and bind your wound, or sneak with a hand on it';
    if (fire) return 'C  Craft at the fire   ·   E  Stamp it out';
    const canBuild = p.pack.count('wood') >= CFG.WOOD_FOR_SHELTER;
    if (source && !(canBuild && !this.shelter)) return `${this.gatherHint(p, source)}${climbable ? '   ·   R  Climb' : ''}`;
    if (packFull) return `Your pack is full. 1-${CFG.PACK_SLOTS} uses something, G and a number drops it.`;
    if (canBuild && !this.shelter) return `Hold B  Build a shelter (${CFG.WOOD_FOR_SHELTER} wood)`;
    if (climbable && !p.sheltered) return 'R  Climb up and hide';
    if (canBuild) return `Hold B  Move your shelter here (${CFG.WOOD_FOR_SHELTER} wood)`;
    if (talk) return talk.text;
    if (this.isHigh(p) && !this.isNight()) return 'H  Lie flat, to be harder to spot';
    if (!p.hidden && this.strangerInSight(p)) return 'H  Lie flat, and they may pass you by';
    if (this.isNight()) return `Z  Sleep until dawn${this.isWarm(p) ? '' : '. You are getting cold'}`;
    if (p.sheltered) return 'In your shelter: hidden, healing faster, safe tonight';
    if (p.concealed && this.inCave(p)) return 'In the cave: hidden while you keep still, and out of the cold tonight';
    if (p.concealed && this.blendsIn(p)) return 'Painted, and as good as invisible while you lie still';
    if (p.concealed) return 'Hidden. Stay still, or hold Shift to sneak.';
    if (p.hidden) return 'Hold still or sneak (Shift) to hide here';
    return this.known.has('map') || this.isBloodbath() ? '' : 'M  Open the map';
  },
  // Someone you can see, near enough that they might see you.
  strangerInSight(p) {
    return !this.isBloodbath() && this.aliveTributes().some((t) => t !== p && !t.asleep && dist(t, p) < CFG.SIGHT && !this.isAlly(t) && !this.isFriendly(t) && this.view.shows(t) && this.canMakeOut(t));
  },
  // Something in your pack that you need now, by the number that uses it, or something you could make.
  packHint(p) {
    const { pack } = p, use = (what, ...kinds) => { const i = pack.find(...kinds); return i < 0 ? '' : `${i + 1}  ${what(labelOf(pack.slots[i].kind).toLowerCase())}`; };
    const makes = (id) => { const recipe = RECIPES.find((r) => r.id === id); return pack.has(recipe.cost) ? `C  Make a ${recipe.label.toLowerCase()}` : ''; };
    const bleeding = this.isBleeding(p), power = (kind) => this.rankFor(p, { kind, count: 0 });
    const better = pack.slots.filter((s) => s && WEAPONS[s.kind] && power(s.kind) > this.rank(p)).sort((a, b) => power(b.kind) - power(a.kind))[0];
    return (better && !this.hasFlame(p) && use((it) => `Switch to your ${it}`, better.kind))
      || ((bleeding || p.hp < CFG.HINT_HURT) && use((it) => `Use your ${it}`, 'salve', 'bandage'))
      || (bleeding && (use(() => 'Press herbs into the cut', 'herbs') || makes('bandage')))
      || (p.hunger < CFG.PECKISH && use((it) => `Eat your ${it}`, 'cooked', 'food', 'meat'))
      || (p.thirst < CFG.PECKISH && pack.bottle && pack.bottle.full && use(() => 'Drink from your bottle', 'water'))
      || (this.isNight() && !this.seesInDark(p) && use((it) => `Put on your ${it}`, 'nightglasses'))
      || (!p.weapon && makes('stoneknife')) || '';
  },
  aboveHint(p) {
    const above = this.aliveTributes().find((t) => this.isOverhead(p, t) && !this.isAlly(t));
    return above ? `${above.info.name} is in the tree above you. ${this.stats(p).ranged ? 'Click to shoot' : this.reachesUp(p) ? 'Click to strike' : 'Too high for you to strike, but an arrow would reach'}` : '';
  },

  // ----- in a fight -----
  chargeHint(p) {
    if (!this.givesHints()) return '';
    const { ranged, range } = this.stats(p);
    if (this.lockOf(p) < 1) return p.mark ? 'Locking on… keep holding' : 'Drawing back… point at someone to lock on';
    if (p.mark && !ranged && dist(p, p.mark) > range) return 'Locked on. Step closer, then let go';
    return `${p.mark ? 'Locked on. ' : ''}${this.chargeOf(p) < 1 ? 'Let go to strike, or hold to charge' : 'Fully charged: let go!'}`;
  },
  // What answers whoever is on you, or what to try when nobody is about to strike.
  battleHint(p, { crag, climbable } = {}) {
    const foe = this.nearest(this.attackers(p).filter((o) => this.canMakeOut(o) && (this.view.shows(o) || this.isSensed(o))), p), now = this.time.now;
    if (!foe || p.winded) return '';
    if (foe.isAnimal) return foe.crouchUntil > now ? 'Space  Roll aside before it leaps' : crag || climbable ? 'R  Climb out of its reach' : 'Click  Strike   ·   Space  Roll aside when it crouches';
    if (now < p.riposteUntil) return `Click  Strike back now, ${harder(this.riposteScale(p))} harder`;
    if (this.isHeld(foe)) return { net: 'They are netted and cannot defend. Hold click  Charge a blow, or get away', arrow: 'They are pinned. Shoot again, or get away' }[foe.heldBy] || 'They are caught fast. Click  Strike';
    const w = this.stats(foe), near = dist(foe, p) < this.blowOf(foe).range + CFG.GUARD_NEAR;
    const mine = this.stats(p);
    if (foe.windupUntil && near && !w.ranged) return this.isHeavy(foe) ? 'Space  Roll clear. No guard stops this' : foe.move && foe.move.hooks ? 'They mean to hook your guard down. Step aside' : foe.move ? 'Step aside, or guard at the last moment' : mine.slips ? 'Space  Roll clear, then strike back harder   ·   Right click  Guard' : mine.disarms && foe.weapon ? 'Right click at the last moment  Catch their weapon' : 'Right click  Guard';
    if (p.hp < CFG.HURT_LOOK || (!p.weapon && foe.weapon)) return 'Hold Space  Run, and get out of their sight';
    if (foe.guarding) return `Q  Break their guard   ·   Click while guarding  ${mine.thrust && mine.thrust.hooks ? 'Hook it down' : 'Thrust past it'}`;
    if (this.isStaggered(foe) || now < foe.openUntil) return 'Click  Strike while they are open';
    if (this.advantage(foe, p) > 0.5) return 'They hit harder from up there. Get level with them, or back off';
    const d = dist(foe, p), slot = (kind) => p.pack.find(kind) + 1;
    if (slot('net') && d < THROWN.net.range - 20) return `${slot('net')}  Throw your net over them`;
    if (slot('throwknife') && d > 70 && d < THROWN.throwknife.range - 20) return `${slot('throwknife')}  Throw a knife, past any guard`;
    return near && !w.ranged ? 'Click  Strike   ·   Hold click  Lock on and charge' : 'Hold click  Lock on and charge, before they reach you';
  },
  // Someone close by with their back to you. Whether they've heard you is for you to guess.
  stalkHint(p) {
    if (!p.weapon || this.stats(p).ranged || this.isBloodbath()) return '';
    const mark = this.nearest(this.aliveTributes().filter((t) => t !== p && !t.asleep && !this.packmates(p, t) && !this.isFriendly(t) && this.view.shows(t) && this.canMakeOut(t) && !this.faces(t, p, CFG.FIELD_OF_VIEW)), p, CFG.PARLEY_RANGE);
    if (!mark) return '';
    if (dist(mark, p) < this.stats(p).range) return 'Click  Strike before they turn round';
    return p.sneaking ? 'Keep behind them. An unseen blow does double' : 'Hold Shift  Sneak up from behind, and strike twice as hard';
  },
  // Your partner from home, or someone in your debt: not a target to point out.
  isFriendly(t) { return !t.isAnimal && (this.isPartner(t, this.player) || this.owes(t, this.player)); },
};
