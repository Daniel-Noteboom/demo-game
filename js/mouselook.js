// Looking around with the mouse. The browser hides the pointer and hands over its movements while you play. Esc gives it back, which pauses,
// and browsers may refuse to take it again until you click, so a line on screen asks you to.
const MouseSpeed = new Setting('Mouse', 'arena-mouse', [1, 1.5, 2, 3, 0.5, 0.7]);

class MouseLook {
  static TURN = 0.0024; // radians for each pixel the mouse moves
  static JUMP = 200; // px. Browsers now and then report one wild leap, which isn't you

  // turned(across, down) is told each movement, in radians.
  constructor(arena, turned) {
    const { canvas } = arena.game, middle = [CFG.WIDTH / 2, CFG.HEIGHT / 2];
    Object.assign(this, { arena, canvas, wanted: false, movedAt: -Infinity });
    this.crosshair = arena.add.circle(...middle, 2.5, 0xffffff, 0.85).setStrokeStyle(1.5, 0x000000, 0.5).setVisible(false);
    this.prompt = arena.add.text(middle[0], 150, 'Click to look around with the mouse', { fontFamily: UI.sans, fontSize: '16px', fontStyle: 'bold', color: UI.gold, stroke: '#000', strokeThickness: 4 }).setOrigin(0.5).setVisible(false);
    const moved = ({ movementX: x, movementY: y }) => {
      if (!this.wanted || !this.holds || (!x && !y) || Math.max(Math.abs(x), Math.abs(y)) > MouseLook.JUMP) return;
      this.movedAt = arena.time.now;
      turned(x * MouseLook.TURN * MouseSpeed.level, y * MouseLook.TURN * MouseSpeed.level);
    };
    const changed = () => { if (this.wanted && !this.holds) arena.pauseGame(); };
    const paused = () => this.hold(false), clicked = () => { if (this.wanted) this.take(); };
    document.addEventListener('mousemove', moved);
    document.addEventListener('pointerlockchange', changed);
    arena.input.on('pointerdown', clicked);
    arena.events.on('pause', paused);
    this.end = () => {
      this.hold(false);
      document.removeEventListener('mousemove', moved);
      document.removeEventListener('pointerlockchange', changed);
      arena.input.off('pointerdown', clicked);
      arena.events.off('pause', paused);
    };
  }
  get holds() { return document.pointerLockElement === this.canvas; }
  // How long the mouse has been still, in ms.
  get stillFor() { return this.arena.time.now - this.movedAt; }
  take() { if (!this.holds) Promise.resolve(this.canvas.requestPointerLock()).catch(() => {}); }
  // Call every frame with whether you're playing. A pause lets go by itself, so the next frame after it takes hold again.
  hold(wanted) {
    if (wanted !== this.wanted) {
      this.wanted = wanted;
      if (wanted) this.take();
      else if (this.holds) document.exitPointerLock();
    }
    this.crosshair.setVisible(wanted && this.holds);
    this.prompt.setVisible(wanted && !this.holds);
  }
}

// How far you look up or down, in radians: pitch, where more is farther down. The mouse moves it only a little, as where you look across is what
// matters most of the time. Hold Y, or look through binoculars, to look all the way up and down. After that it goes back to how it was.
class Nod {
  static SLIGHT = [-0.02, 0.22];
  static FULL = [-0.6, 0.95];
  static SLOW = 0.25; // how much of the mouse's movement counts while it's slight
  static EASE = 10; // how quickly it settles, as a share of the way each second
  constructor(arena) {
    Object.assign(this, { arena, pitch: 0.08, usual: 0.08, key: arena.input.keyboard.addKey('Y') });
  }
  get isFree() { return this.key.isDown || this.arena.player.glassing; }
  // The mouse moved this far down.
  by(down) {
    if (this.isFree) this.pitch = clamp(this.pitch + down, ...Nod.FULL);
    else this.usual = clamp(this.usual + down * Nod.SLOW, ...Nod.SLIGHT);
  }
  // Every frame.
  update(dt) {
    const { arena } = this, p = arena.player;
    if (!this.isFree) this.pitch += (this.usual - this.pitch) * Math.min(1, Nod.EASE * dt);
    if (!arena.over && !arena.frozen && (p.up || arena.isHigh(p))) arena.explain('nod', 'Hold Y and move the mouse to look all the way up or down.');
  }
}
