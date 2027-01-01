// Which music plays in the arena. It follows only what you can see and hear for yourself, so it never gives away someone who
// is sneaking up on you. It changes nothing in the Games. Mixed into GameScene.
const ScoreMixin = {
  setupScore() {
    this.moodUntil = { battle: 0, bolt: 0, wary: 0, fierce: 0 };
    this.scoreAt = 0;
    Music.play(this.mood());
  },
  // Something happened that sets a mood, which lingers for a while.
  stir(mood) { this.moodUntil[mood] = this.time.now + CFG.MOOD_MS[mood]; },
  updateScore() {
    const now = this.time.now;
    if (now < this.scoreAt) return;
    this.scoreAt = now + CFG.SCORE_EVERY_MS;
    const foes = this.foesOnYou();
    if (foes.length) this.stir('battle');
    if (foes.length >= CFG.OUTNUMBERED || (foes.length && this.player.hp < CFG.HURT_LOOK)) this.stir('fierce');
    if (this.aliveAnimals().some((a) => a.mode === 'evacuate' && this.inPlainSight(a))) this.stir('bolt');
    if (this.aliveTributes().some((t) => this.isComing(t))) this.stir('wary');
    Music.play(this.mood());
  },
  mood() {
    const now = this.time.now, out = dist(this.player, { x: CENTER, y: CENTER });
    if (this.isBloodbath() && out < CFG.BLOODBATH_GROUND) return 'cornucopia';
    const stirred = ['fierce', 'battle', 'bolt', 'wary'].find((mood) => now < this.moodUntil[mood]);
    return stirred || (out < CFG.CORNUCOPIA_AREA ? 'cornucopia' : this.isNight() ? 'night' : 'calm');
  },
  // Whoever is on you, as far as you can see.
  foesOnYou() {
    const p = this.player, close = (o) => dist(o, p) < CFG.PRESSED_RANGE && this.inPlainSight(o);
    return [...this.aliveTributes().filter((t) => t.mode === 'fight' && t.target === p && close(t)), ...this.aliveAnimals().filter((a) => a.aggro === p && close(a))];
  },
  // Walking your way in plain sight, whatever they have in mind: you can't know that, so nor does the music.
  isComing(t) {
    return t !== this.player && !this.isAlly(t) && dist(t, this.player) <= CFG.WARY_RANGE && t.body.velocity.length() >= CFG.WARY_SPEED && this.inPlainSight(t) && this.isHeadedForYou(t);
  },
  isHeadedForYou(t) {
    const p = this.player, { x, y } = t.body.velocity;
    return x * (p.x - t.x) + y * (p.y - t.y) > 0.7 * Math.hypot(x, y) * dist(t, p);
  },
};
