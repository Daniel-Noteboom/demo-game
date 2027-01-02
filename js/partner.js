// Your partner from home. Before the gong you agree on a pond to meet at, and they wait there by day until you come.
// If fire or poison takes it, they move on to the next pond clockwise. Near it, their whistle tells you roughly where they are.
// What you say to each other once you've met is in js/allies.js. Mixed into GameScene.
const PartnerMixin = {
  setupPartner() {
    this.whistleAt = 0;
    this.whistleFrom = ''; // the last direction you were told
    const apart = (pond) => dist(pond, this.plates[this.player.index]) + dist(pond, this.plates[this.partner.index]);
    this.meetingPonds = this.ponds.slice(); // they stay good places to meet when they have run dry
    this.agreedPond = this.ponds.reduce((a, b) => (apart(b) < apart(a) ? b : a));
  },
  // Which way the agreed pond lies from the Cornucopia. There is one pond in each direction.
  meetingPlace() { return WEDGES[wedgeOf(this.agreedPond)]; },
  // Where they are really waiting: the agreed pond, or the first one clockwise from it that isn't closing.
  meetingPond() {
    const from = this.meetingPonds.indexOf(this.agreedPond);
    return this.meetingPonds.map((_, i) => this.meetingPonds[(from + i) % this.meetingPonds.length]).find((pond) => !this.doomedAt(pond));
  },

  // You haven't found each other yet, and neither has given up on the other.
  // Someone you swore an alliance with in the Training Centre (js/promises.js) is there too, on the first day.
  stillToMeet(t = this.partner) { return this.isPartner(t, this.player) && !this.story.allies.some(({ name }) => name === t.info.name); },
  isWaiting(t) { return (t === this.partner || (!!t.sworn && this.day === 1)) && !this.pact && this.stillToMeet(t) && !this.isDusk() && !!this.meetingPond(); },
  isBeside(at, pond) { return dist(at, pond) < CFG.PARTNER_STRAYS; },
  // Out of sight a little way from the water, where others come to drink, or in the shelter they build there. They step out once they see it's you.
  waitForYou(t) {
    const p = this.player, pond = this.meetingPond();
    if (!this.isBloodbath() && !p.concealed && dist(t, p) < CFG.PARTNER_MEET_RANGE) return this.setMode(t, 'follow', null, { x: p.x, y: p.y });
    if (this.wantsShelter(t) && !this.isBloodbath() && (t.mode === 'work' || this.isBeside(t, pond)) && this.thinkChores(t, { only: (chore) => chore.id === 'shelter', range: CFG.PARTNER_STRAYS })) return;
    const cover = this.coverSpots().filter((s) => !this.doomedAt(s) && dist(s, pond) > pond.rx + CFG.PARTNER_FROM_WATER);
    const home = this.homeOf(t), spot = home && this.isBeside(home, pond) ? { x: home.x, y: home.y } : this.standIn(this.nearest(cover, pond));
    this.setMode(t, dist(t, spot) > 90 ? 'goto' : 'hide', null, spot);
  },

  // Four low notes, meant for you alone.
  updatePartner() {
    const p = this.player, now = this.time.now;
    if (now < this.whistleAt || this.isBloodbath()) return;
    const t = [this.partner, ...this.tributes.filter((o) => o.sworn)].find((o) => o.alive && o.choice === 'await' && this.isWaiting(o) && this.isBeside(o, this.meetingPond()));
    if (!t) return;
    const carries = CFG.WHISTLE_RANGE * this.muffled() * this.keenness(p), d = dist(t, p);
    if (d > carries) return;
    this.whistleAt = now + CFG.WHISTLE_EVERY_MS;
    const angle = Phaser.Math.Angle.Between(p.x, p.y, t.x, t.y), from = this.bearing(t), loud = clamp(1 - d / carries, 0.25, 1);
    this.view.heard(angle, 1, { color: 0xffd166, ms: CFG.WHISTLE_SEEN_MS });
    SFX.whistle(loud);
    Music.duck(1.5);
    if (!this.known.has('whistle')) this.explain('whistle', `Four low notes, to the ${from}. That is ${t.info.name}'s whistle.`);
    else if (from !== this.whistleFrom) this.log(`${t.info.name}'s whistle, to the ${from}.`);
    this.whistleFrom = from;
  },
};
