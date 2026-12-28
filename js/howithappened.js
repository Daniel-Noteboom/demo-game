// How it happened: what led up to your death, for the screen that follows it. Each cause is noted at the moment it happens and never
// worked out afterwards, so it can only say what is true. It changes nothing in the Games. Mixed into GameScene.
const DOING = { [CFG.NOISE.pant]: 'catching your breath', [CFG.NOISE.walk]: 'walking', [CFG.NOISE.work]: 'at work', [CFG.NOISE.run]: 'running', [CFG.NOISE.fight]: 'fighting' };
const COUNTED = ['', '', 'Two', 'Three', 'Four', 'Five'];

const HowItHappenedMixin = {
  setupCauses() { this.causes = new Map(); }, // by kind, the latest only: { at, weight, who, text }
  // weight says how much it matters if there are more than there is room for. who, if anyone, did it.
  noteCause(kind, weight, text, who = null) { this.causes.set(kind, { at: this.time.now, weight, who, text }); },
  nameOf(who) { return who.isAnimal ? `The ${who.def.label.toLowerCase()}` : who.info.name; },

  noteHeard(t, from) {
    const what = from === this.player ? `heard you ${DOING[this.loudness(from)] || 'close by'}` : this.roosts.includes(from) ? 'saw the birds go up over you' : 'heard a mockingjay repeat you';
    this.noteCause('heard', 2, `${this.nameOf(t)} ${what}.`, t);
  },
  noteSeen(t) { this.noteCause('seen', 1, `${this.nameOf(t)} saw you${this.player.running ? ' running' : ''}.`, t); },
  noteTrail(t, sign) { this.noteCause('trail', 3, `${this.nameOf(t)} followed your ${this.tracks.includes(sign) ? 'footprints' : 'blood'}.`, t); },
  // As a blow lands on you, before it does its harm.
  noteStruck(src, hit) {
    const p = this.player, name = this.nameOf(src), now = this.time.now;
    if (hit.parried || hit.blocked) return;
    const others = this.tributes.filter((t) => t.alive && t.mode === 'fight' && t.target === p && dist(t, p) < 260).length;
    if (others > 1) this.noteCause('crowd', 6, `${COUNTED[others] || 'A crowd'} of them were on you at once.`);
    if (hit.broken) this.noteCause('guard', 4, `${name} broke your guard.`, src);
    else if (hit.running) this.noteCause('back', 4, `${name} caught you as you ran.`, src);
    else if (Math.abs(Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(p.x, p.y, src.x, src.y) - p.rotation)) > 2) this.noteCause('back', 4, `${name} struck from behind.`, src);
    if (p.winded) this.noteCause('winded', 5, 'You were out of breath.');
    const met = this.causes.get('met'), fresh = !met || met.who !== src || now - met.at > CFG.CAUSES_MS; // their first blow
    if (fresh && p.hp < CFG.ALREADY_HURT) this.noteCause('hurt', 5, `You were already down to ${Math.ceil(p.hp)} health.`);
    this.noteCause('met', 0, '', src);
  },
  // The two or three that matter most, in the order they happened. Whatever someone else did has nothing to do with it.
  howItHappened(killer) {
    const concerns = (who) => !who || !killer || who === killer || (!who.isAnimal && !killer.isAnimal && this.packmates(who, killer));
    return [...this.causes.values()].filter((c) => c.weight && this.time.now - c.at < CFG.CAUSES_MS && concerns(c.who))
      .sort((a, b) => b.weight - a.weight).slice(0, 3).sort((a, b) => a.at - b.at).map((c) => c.text);
  },
};
