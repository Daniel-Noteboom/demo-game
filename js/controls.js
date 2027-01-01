// How your keys and mouse become a way to go and a way to face. This is the one thing about playing that depends on the view, so each view
// brings the controls that suit its camera, as view.controls, and the rules in js/player.js ask no more than these three things of them:
//   steering()   the way you're pressing, as an angle in the arena, or null
//   turn(p, dt)  brings you round to face the way you should
//   locked       whether that is toward someone, so that you keep facing them even while you run. Only some can: canLock, and lockOnto(who)
// They also say what a key of their own would do for you right now: hint(), or ''. And they name those keys for the list of commands: commands.
// Which way is up on screen also settles which side you hear things from: pan(angle).
class Controls {
  constructor(arena) { this.arena = arena; }
  get locked() { return false; }
  get canLock() { return false; }
  hint() { return ''; }
  face() {} // brings the camera round to look this way, if it can turn
  get commands() { return []; } // [key, what it does]
  get ahead() { return -Math.PI / 2; } // the angle in the arena that "up" stands for
  // From -1, on your left, to 1.
  pan(angle) { return Math.sin(angle - this.ahead); }
  steering() {
    const { W, A, S, D, UP, LEFT, DOWN, RIGHT } = this.arena.keys, held = (...keys) => (keys.some((key) => key.isDown) ? 1 : 0);
    const x = held(D, RIGHT) - held(A, LEFT), y = held(S, DOWN) - held(W, UP);
    return x || y ? Math.atan2(y, x) + (this.ahead + Math.PI / 2) : null;
  }
}

// Seen from above: up is north, and you face the pointer whichever way you walk. view.aim() is where it points.
class PointerControls extends Controls {
  constructor(arena, view) { super(arena); this.view = view; }
  turn(p, dt) {
    const aim = this.view.aim();
    this.arena.turnTo(p, Phaser.Math.Angle.Between(p.x, p.y, aim.x, aim.y), dt);
  }
}

// Seen from behind: up is where the camera looks (its yaw), and you face the way you walk. A blow, a guard or binoculars go where the camera aims:
// you come round to it before the blow lands, however far you have to turn. While you're locked on to someone (js/lockon.js) you keep
// facing them, and up is toward them, so that sideways takes you round them.
class CameraControls extends Controls {
  constructor(arena, camera) { super(arena); this.camera = camera; }
  get ahead() {
    const { foe } = this.camera.lock, { player } = this.arena;
    return foe ? Phaser.Math.Angle.Between(player.x, player.y, foe.x, foe.y) : this.camera.yaw;
  }
  get locked() { return !!this.camera.lock.foe; }
  get canLock() { return true; }
  lockOnto(who) { this.camera.lock.hold(who); }
  face(angle) { this.camera.lock.hold(null); this.camera.yaw = angle; }
  hint() { return this.camera.lock.hint(); }
  get commands() { return [['Tab', 'Lock on to someone'], ['Hold Y', 'Look up and down']]; }
  turn(p, dt) {
    const { arena } = this, now = arena.time.now;
    if (p.windupUntil || p.guarding || p.glassing || now < p.attackingUntil) {
      const aim = this.camera.aim(), angle = Phaser.Math.Angle.Between(p.x, p.y, aim.x, aim.y), left = (p.windupUntil - now) / 1000 - dt;
      if (!p.windupUntil || p.charging) return arena.turnTo(p, angle, dt);
      const off = Phaser.Math.Angle.Wrap(angle - p.rotation);
      return p.setRotation(p.rotation + off * (left > dt ? dt / left : 1));
    }
    const way = this.locked ? this.ahead : this.steering();
    if (way !== null) arena.turnTo(p, way, dt);
  }
}
