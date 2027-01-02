// Who travels with whom: the Careers, and the smaller bands other tributes form. A pack hunts, flees and camps as one until
// too few are left, and then it's everyone for themselves. Your own ally is in js/allies.js.
// Mixed into GameScene.
const PackMixin = {
  // District partners often stay together, and some take in a third. Who does depends on the seed.
  // Returns { tribute key: pack name } for everyone who starts in one.
  formBands() {
    const rnd = new Phaser.Math.RandomDataGenerator([`${this.seed}-bands`]), joined = {};
    const free = AI_ROSTER.filter((r) => !r.pack && r.district !== PLAYER_INFO.district);
    const districts = rnd.shuffle([...new Set(free.map((r) => r.district))]).slice(0, CFG.BANDS);
    districts.forEach((district) => free.filter((r) => r.district === district).forEach((r) => { joined[r.key] = `district ${district}`; }));
    const alone = rnd.shuffle(free.filter((r) => !joined[r.key] && r.type === 'hider'));
    districts.slice(0, CFG.BANDS_OF_THREE).forEach((district, i) => { if (alone[i]) joined[alone[i].key] = `district ${district}`; });
    return joined;
  },
  joinPack(t, name) {
    t.pack = name;
    if (!name) return;
    this.packs[name] = this.packs[name] || { name, careers: name === 'careers', target: null, until: 0, restUntil: 0, broken: false, killer: null, shakenUntil: 0 };
  },

  packSnapshot() { return Object.fromEntries(Object.entries(this.packs).map(([name, pack]) => [name, pack.broken])); },
  restorePacks(saved) { Object.entries(saved).forEach(([name, broken]) => { if (this.packs[name]) this.packs[name].broken = broken; }); },

  // The pack someone belongs to, or null if they never had one or it has fallen apart.
  packOf(t) { const pack = t.pack && this.packs[t.pack]; return pack && !pack.broken ? pack : null; },
  // on the same side: in one pack, or you and your ally
  packmates(a, b) {
    if ((a.isPlayer && this.isAlly(b)) || (b.isPlayer && this.isAlly(a))) return true;
    const pack = this.packOf(a);
    return !!pack && pack === this.packOf(b);
  },
  // Everyone alive in t's pack. The best fighter comes first, and leads.
  membersOf(name) { return this.aliveTributes().filter((t) => t.pack === name).sort((a, b) => (b.info.type === 'hunter') - (a.info.type === 'hunter')); },
  // Who t is moving with: the pack, or for the Careers by day, their half of it. Whoever guards their supplies is on their own.
  squad(t) {
    if (this.isGuard(t)) return [t];
    const members = this.membersOf(t.pack).filter((o) => !this.isGuard(o));
    if (!this.packs[t.pack].careers || !this.isScouting()) return members;
    const half = Math.ceil(members.length / 2), first = members.indexOf(t) < half;
    return first ? members.slice(0, half) : members.slice(half);
  },

  // After every death: does each pack still hold?
  updatePacks() {
    const field = this.aliveTributes().length;
    Object.values(this.packs).forEach((pack) => {
      if (pack.broken) return;
      const members = this.membersOf(pack.name);
      if (members.length > 1 && field > (pack.careers ? CFG.CAREERS_UNTIL : CFG.BANDS_UNTIL)) return;
      pack.broken = true;
      if (pack.careers) this.giveUpHold();
      if (members.length > 1) this.fallOut(pack, members);
    });
  },
  // Too few are left to share a victory. In the Careers someone always strikes first; others mostly just part.
  fallOut(pack, members) {
    this.breakCamp(members);
    const [first, ...rest] = members, near = this.nearest(rest, first, 500);
    members.forEach((t) => Object.assign(t, { target: null, dest: null, mode: 'wander', thinkAt: 0 }));
    if (!near || !(pack.careers || first.info.type === 'hunter')) return;
    first.restUntil = 0;
    this.provoke(first, near);
    this.provoke(near, first);
    if (dist(first, this.player) < CFG.SHOUTS_RANGE) this.log(`Shouting and steel, to the ${this.bearing(first)}. Someone's alliance is over.`);
  },

  // Losing one of their own scatters a pack for a while: the moment to press on, or slip away.
  shakePack(pack, killer) {
    const now = this.time.now;
    Object.assign(pack, { target: null, killer: killer && !killer.isAnimal ? killer : null, shakenUntil: now + CFG.PACK_SHAKEN_MS, restUntil: now + CFG.PACK_SHAKEN_MS + CFG.CHASE_REST_MS });
    if (killer && killer.isPlayer) this.log(pack.careers ? 'The Careers are shaken and fall back.' : 'Whoever was with them runs.');
  },

  // ----- the Careers' camp -----
  // At dusk they light a fire at the Cornucopia, which gives it away. So do other rivals who hold it.
  lightCampfire() {
    if (this.isStorming() || !this.holders().some((t) => !t.isPlayer && !this.isAlly(t))) return;
    const { x, y } = PACK_CAMP;
    this.campfire = { x, y, smoking: true };
    this.log('Smoke rises from the Cornucopia.');
  },
  douseCampfire() { this.campfire = null; },
};
