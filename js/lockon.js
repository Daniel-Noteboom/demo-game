// Turning on someone who is after you, in full 3D. Tab swings the camera round to the nearest of them and keeps it on them, and with it your
// face, your guard and your blows. Tab again, or a flick of the mouse, lets go. It never points out anyone you couldn't make out by turning round.
class LockOn {
  static SWING = 9; // radians a second, at most
  static CLOSEST = 0.55; // radians. The camera stands to your right, so it has to turn in toward someone close: this far at most
  static REACH = 320; // px. Farther off than this, they've got away from you
  static FLICK = 0.35; // radians of mouse movement that let go
  static FLICK_FADE = 0.7; // radians forgotten each second, so that a nudge doesn't

  constructor(arena, crosshair) {
    Object.assign(this, { arena, crosshair, foe: null, pulled: 0 });
    this.key = arena.input.keyboard.addKey('TAB').on('down', () => { if (!arena.over && !arena.frozen) this.hold(this.foe ? null : this.nearest()); });
  }
  hold(foe) {
    Object.assign(this, { foe, pulled: 0 });
    this.crosshair.setFillStyle(foe ? 0xffc94d : 0xffffff, 0.85);
  }
  // The nearest of those attacking you, or of the ones that `suits` picks out.
  nearest(suits = () => true) {
    const { arena } = this, { player } = arena;
    return this.handsFree() ? arena.nearest(arena.attackers(player).filter((o) => this.canMakeOut(o) && suits(o)), player) : null;
  }
  // While whoever Tab would turn you on is behind the camera. Someone you haven't noticed isn't given away.
  hint() {
    const { arena } = this, foe = this.foe ? null : this.nearest();
    return foe && !arena.view.shows(foe) && arena.isSensed(foe) ? 'Tab  Turn on whoever is after you' : '';
  }
  handsFree() { const p = this.arena.player; return p.alive && !p.up && !p.down && !p.glassing; }
  canMakeOut(o) { const { arena } = this; return !arena.isUnseen(o) && arena.isLit(o) && !arena.isLostInMist(o); }
  // The mouse moved this far across, in radians.
  tug(across) { if (this.foe && (this.pulled += Math.abs(across)) > LockOn.FLICK) this.hold(null); }

  // Every frame, with the way the camera looks and how far to your right it stands, in px. Returns the way it should look now.
  update(dt, yaw, side) {
    const { arena, foe } = this, p = arena.player;
    if (!foe) return yaw;
    if (arena.over || !foe.alive || !this.handsFree() || dist(p, foe) > LockOn.REACH || !this.canMakeOut(foe) || arena.isAlly(foe)) { this.hold(null); return yaw; }
    this.pulled = Math.max(0, this.pulled - LockOn.FLICK_FADE * dt);
    const inward = Math.min(LockOn.CLOSEST, Math.asin(Math.min(1, side / Math.max(1, dist(p, foe)))));
    return Phaser.Math.Angle.RotateTo(yaw, Phaser.Math.Angle.Between(p.x, p.y, foe.x, foe.y) - inward, LockOn.SWING * dt);
  }
}
