// The Games are a show. When the arena goes quiet the Gamemakers stir it up near whoever has hidden longest,
// and drive out whoever won't leave one place (js/hideouts.js).
// Sponsors send gifts to whoever puts on a good one, and late on there is a feast.
// Mixed into GameScene.
const ShowMixin = {
  setupShow(saved) {
    this.quiet = 0; // seconds since anything worth watching
    this.showCheckAt = 0;
    this.packsReleased = saved ? saved.packsReleased : 0; // wolf packs, so far
    this.wolvesOn = 0; // the last day that had one
    this.feast = saved ? saved.feast : null; // { at: clock, laid, over }
    this.gifts = []; // on their way down
    this.rareSent = (saved && saved.rareSent) || (saved && saved.binocularsSent ? { binoculars: 1 } : {}); // how many of each, so far
    this.rareDay = (saved && saved.rareDay) || 0; // the last day that had one
    this.praise = null; // what last won you favor: { text, at }
    this.tributes.forEach((t, i) => Object.assign(t, saved ? saved.tributes[i] : { favor: this.firstImpression(t), lull: 0 }));
  },
  showSnapshot() {
    return { packsReleased: this.packsReleased, feast: this.feast, rareSent: this.rareSent, rareDay: this.rareDay, tributes: this.tributes.map(({ favor, lull }) => ({ favor, lull })) };
  },

  updateShow(dt) {
    this.updateGifts();
    if (this.isBloodbath()) return;
    this.updateHideouts(dt);
    this.quiet += dt;
    this.aliveTributes().forEach((t) => { t.lull += dt; });
    this.updateFeast();
    this.updateStagedFight();
    if (this.time.now < this.showCheckAt) return;
    this.showCheckAt = this.time.now + 500;
    this.sendGifts();
    this.sendRareGift();
    this.stirThingsUp();
  },

  // ----- the Gamemakers -----
  // Late in the day they leave things be, so you know where it's safe to sleep.
  stirThingsUp() {
    const share = this.elapsed / CFG.DAY_SECONDS;
    if (share < CFG.SHOW_FROM || share > CFG.SHOW_UNTIL || this.flushOut()) return;
    const toClose = this.leftToClose(), due = toClose > 0 && share > CFG.CLOSE_BY - (toClose - 1) * CFG.CLOSE_GAP; // the later ones can't wait for quiet
    if (!due && (this.quiet < CFG.SHOW_QUIET || (this.feast && !this.feast.over))) return;
    const target = this.dullest(), zone = toClose > 0 && this.zoneToClose(target);
    const wolves = this.packsReleased < this.day && this.hasRoomForWolves();
    if (!zone && !wolves) return;
    if (zone && (due || !wolves || this.rnd.frac() > CFG.WOLVES_CHANCE)) this.closeZone(zone); else this.releaseWolves(target);
    target.lull = 0;
    this.quiet = 0;
  },
  // How many more zones have to go today to keep to the schedule. Ground closed on someone hiding counts too.
  leftToClose() { const schedule = closingIn(this.site); return schedule[Math.min(this.day, schedule.length) - 1] - this.zones.filter((z) => z.at !== null).length; },
  // Whoever has gone longest without a fight, or anything else worth watching.
  dullest() { return this.aliveTributes().reduce((a, b) => (b.lull > a.lull ? b : a)); },
  hasRoomForWolves() { return this.aliveAnimals().filter((a) => a.kind === 'wolf').length <= CFG.WOLVES_MAX - ANIMALS.wolf.packSize; },
  // True if there was room for them.
  releaseWolves(target) {
    if (!this.hasRoomForWolves()) return false;
    const spots = Array.from({ length: 16 }, (_, i) => ({ x: target.x + Math.cos((i * Math.PI) / 8) * CFG.WOLVES_FROM, y: target.y + Math.sin((i * Math.PI) / 8) * CFG.WOLVES_FROM }));
    const open = spots.filter((at) => Math.min(at.x, at.y) > 60 && Math.max(at.x, at.y) < CFG.WORLD - 60 && !this.inPond(at.x, at.y, 1.4) && !this.doomedAt(at) && !this.trees.some((tr) => dist(tr, at) < 45));
    if (!open.length) return false;
    const from = open.reduce((a, b) => (dist(b, this.player) > dist(a, this.player) ? b : a)), pack = this.wolfPacks.length; // never where you'd see them appear
    for (let i = 0; i < ANIMALS.wolf.packSize; i++) {
      const wolf = this.spawnAnimal('wolf', from.x + this.rnd.between(-30, 30), from.y + this.rnd.between(-30, 30), pack);
      wolf.dest = { x: target.x, y: target.y }; // set on their trail, no more: cover still works
    }
    this.packsReleased += 1;
    this.wolvesOn = this.day;
    if (dist(from, this.player) > CFG.GIFT_CHIME) return true;
    SFX.howl();
    this.log('Howls, all at once. The Gamemakers have let something loose.');
    return true;
  },

  // ----- the crowd -----
  // A good training score is a head start.
  firstImpression(t) { return (t.info.score - 4) * CFG.FAVOR_PER_POINT; },
  giftPrice() { return CFG.GIFT_PRICE + CFG.GIFT_PRICE_RISE * (this.day - 1); },
  // Something bold, one of DEEDS: sponsors like it, and the Gamemakers look elsewhere.
  pleaseCrowd(t, deed) {
    const before = t.favor, price = this.giftPrice(), amount = CFG.FAVOR[deed];
    t.lull = 0;
    if (t.isPlayer) this.praise = { text: `${amount > 0 ? '+' : ''}${amount}  ${DEEDS[deed]}`, at: this.time.now };
    t.favor = clamp(t.favor + amount, 0, price * 2);
    if (t.isPlayer && before < price && t.favor >= price) this.log('The crowd likes you. When you need something badly, a sponsor may send it.');
  },
  // What a sponsor would send them now, or null if they're doing fine.
  needOf(t) {
    const loved = t.favor >= this.giftPrice() * 1.5;
    if (t.hp < CFG.GIFT_HEALTH || this.isBleeding(t)) return loved ? 'salve' : 'bandage';
    if (t.thirst < CFG.GIFT_HUNGER && !this.isParched()) return 'water'; // in a drought they want to see you go and get it
    if (t.hunger < CFG.GIFT_HUNGER) return 'food';
    return loved && !t.weapon ? 'knife' : null;
  },
  sendGifts() {
    for (const t of this.aliveTributes()) {
      const price = this.giftPrice(), need = this.needOf(t);
      if (t.favor < price || this.hazardAt(t)) continue;
      if (!need || t.giftDay === this.day) continue;
      t.giftDay = this.day;
      t.favor -= price;
      this.sendGift(t, need);
    }
  },
  // Every day one rare gift goes to somebody, whether they need it or not, and costs them nothing. Twice the favor is twice the chance.
  sendRareGift() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-rare-${this.day}`]), hour = rnd.realInRange(...CFG.RARE_GIFT);
    if (this.rareDay === this.day || this.elapsed < hour * CFG.DAY_SECONDS) return;
    const able = this.aliveTributes().filter((t) => !t.down && !this.hazardAt(t) && this.rareGiftFor(t)), weight = (t) => Math.max(t.favor, CFG.RARE_LEAST);
    if (!able.length) return;
    let left = rnd.frac() * able.reduce((sum, t) => sum + weight(t), 0);
    const to = able.find((t) => (left -= weight(t)) <= 0) || able.at(-1), kind = this.rareGiftFor(to);
    this.rareDay = this.day;
    this.rareSent[kind] = (this.rareSent[kind] || 0) + 1;
    this.sendGift(to, kind, true);
  },
  // The one sent least so far, in an order set by the seed. Rivals have no use for binoculars.
  rareGiftFor(t) {
    const order = new Phaser.Math.RandomDataGenerator([`${this.seed}-rare`]).shuffle(RARE_GIFTS.slice()), sent = (kind) => this.rareSent[kind] || 0;
    return order.filter((kind) => !this.carries(t, kind) && (t.isPlayer || kind !== 'binoculars')).sort((a, b) => sent(a) - sent(b))[0];
  },
  sendGift(to, kind, rare = false) {
    const { x, y } = this.landingSpot(to);
    this.gifts.push({ to, kind, rare, x, y, lands: this.elapsed + CFG.GIFT_FALL, chimeAt: 0 });
    if (rare) SFX.bells();
    if (to.isPlayer) { this.story.gifts += 1; this.keepStill('gift', 1200); }
    if (to.isPlayer && rare) this.log('Bells above you. The crowd has sent you a rare gift. Everyone heard it.');
    else if (rare) this.log(`Bells ring out. A rare gift is falling to the ${this.bearing({ x, y })}, for somebody the crowd likes.`);
    else if (to.isPlayer) this.log('A chime above you. Something silver is drifting down.');
    else if (dist({ x, y }, this.player) < CFG.GIFT_CHIME) this.log('A chime, not far off. A sponsor has sent somebody a gift.');
  },
  // It chimes all the way down, so whoever is near comes to look. First there gets it.
  updateGifts() {
    for (const g of this.gifts.slice()) {
      if (this.elapsed >= g.chimeAt && dist(g, this.player) < CFG.GIFT_CHIME) { g.chimeAt = this.elapsed + 0.9; SFX.chime(); }
      if (this.giftHeight(g) <= 0) this.landGift(g);
    }
  },
  giftHeight(g) { return clamp((g.lands - this.elapsed) / CFG.GIFT_FALL, 0, 1); }, // 1 when it's sent, 0 on the ground
  landGifts() { this.gifts.slice().forEach((g) => this.landGift(g)); },
  landGift(g) {
    this.gifts = this.gifts.filter((o) => o !== g);
    const item = this.addItem(g.kind, g.x, g.y);
    if (ITEMS[g.kind] && ITEMS[g.kind].comes) item.count = ITEMS[g.kind].comes;
    if (g.to.isPlayer) this.log(`The parachute lands beside you: ${labelOf(g.kind).toLowerCase()}.`); else g.to.gift = item;
    this.disturb(g, CFG.GIFT_HEARD, [g.to]);
  },
  // A rival fetches what was sent to them, or caught in their snare, unless someone else has. True if they're on their way.
  fetchGift(t) {
    if (!t.gift || !this.items.includes(t.gift) || this.doomedAt(t.gift)) t.gift = null;
    if (t.gift) this.setMode(t, 'goto', null, t.gift);
    return !!t.gift;
  },

  // ----- the feast -----
  // Once, when few are left: something each of them needs, at the Cornucopia, and time enough to get there.
  updateFeast() {
    const f = this.feast, now = this.clock(), left = this.aliveTributes();
    if (!f) {
      if (left.length > CFG.FEAST_AT || left.length < 3 || this.elapsed < 6 || this.elapsed > CFG.DAY_SECONDS * CFG.FEAST_BEFORE) return;
      this.feast = { at: now + CFG.FEAST_NOTICE, laid: false, over: false };
      this.quiet = 0;
      left.forEach((t) => { t.feasting = !t.isPlayer && this.willFeast(t); });
      SFX.fanfare();
      this.time.delayedCall(1400, () => Announcer.say('feast'));
      this.announce('A feast', `At the Cornucopia, in ${CFG.FEAST_NOTICE} seconds. Something each of you needs.`);
      this.log(`A voice fills the sky: a feast, at the Cornucopia, in ${CFG.FEAST_NOTICE} seconds.`);
    } else if (!f.laid && now >= f.at) this.layFeast();
    else if (f.laid && !f.over && now >= f.at + CFG.FEAST_LASTS) { f.over = true; left.forEach((t) => { t.feasting = false; }); }
  },
  // Fighters go to fight, the desperate because they must, and some of the rest take the chance.
  willFeast(t) {
    if (t.info.type === 'hunter' || t.info.bold || Math.min(t.hunger, t.thirst) < 40 || (t.hp < 50 && !t.bag.count('bandage') && !t.bag.count('salve'))) return true;
    return t.hp > 60 && this.rnd.frac() < 0.35;
  },
  layFeast() {
    const needs = this.aliveTributes().map((t) => this.needOf(t) || (t.hunger < t.thirst ? 'cooked' : 'water')), table = [...needs, ...CFG.FEAST_TABLE], turn = this.rnd.realInRange(0, Math.PI * 2);
    table.forEach((kind, i) => {
      const a = turn + (Math.PI * 2 * i) / table.length, r = i % 2 ? 100 : 130;
      this.addItem(kind, CENTER + Math.cos(a) * r, CENTER + Math.sin(a) * r);
    });
    this.feast.laid = true;
    this.quiet = 0;
    if (dist(this.player, { x: CENTER, y: CENTER }) < CFG.GIFT_CHIME) this.log('The feast is laid out around the Cornucopia.');
  },
  // They wait out of sight of each other until it's laid, run in for something, and get out. False once they've had their fill.
  thinkFeast(t) {
    const middle = { x: CENTER, y: CENTER }, a = Math.atan2(t.y - CENTER, t.x - CENTER);
    if (!this.feast.laid) {
      this.setMode(t, 'wander', null, { x: CENTER + Math.cos(a) * CFG.FEAST_WAIT, y: CENTER + Math.sin(a) * CFG.FEAST_WAIT });
      return true;
    }
    const wants = (i) => dist(i, middle) < 200 && (WEAPONS[i.kind] ? this.rankFor(t, i) > this.rank(t) : this.hasRoomFor(t, i.kind));
    const pick = t.grabbed === 2 ? null : this.nearest(this.items.filter(wants), t);
    if (!pick) { t.feasting = false; return false; }
    if (dist(pick, t) < 34) t.grabbed = (t.grabbed || 0) + 1;
    this.setMode(t, 'goto', null, pick);
    return true;
  },
};
