// The cameras of the 3D view. Each says how wide and how far it sees, where it stands, what it aims at, and which controls suit it (js/controls.js).
//   follow   how quickly it catches up with you, as a share of the way each frame
//   reach    how far out the land is drawn, in units
//   sight    how far out people and animals are drawn
//   widest   how much farther it can see from high ground
//   crowds   whether people stand in front of each other, so that names need spacing out
//   opening  how wide leaves in front of you open, and opensFor how many they open for: you come first
//   clears   whether a tree's leaves, and the birds in them, are left out because you or the camera would be inside them
const NEAR = 21; // just past the corners of the tilted camera's screen, and as far as small plants are ever drawn

// High up and tilted, always facing north.
class TiltedCamera {
  static TILT = 0.995; // radians down from level
  static FAR = 27.7;
  static AIM_HEIGHT = 0.5; // the level the pointer aims at: a tribute's chest, so pointing at someone aims at them
  constructor(arena, view) {
    Object.assign(this, { arena, view, fov: 28, near: 4, far: 130, follow: 0.1, reach: NEAR, sight: NEAR, widest: Infinity, opening: 1.9, opensFor: MAX_CUTS, controls: new PointerControls(arena, view) });
  }
  heightOf(p) { return this.view.groundAt(p); }
  place(camera, focus, zoom) {
    const { TILT, FAR } = TiltedCamera;
    camera.position.set(focus.x, focus.y + Math.sin(TILT) * FAR * zoom, focus.z + Math.cos(TILT) * FAR * zoom);
    camera.lookAt(focus);
  }
  // Where in the arena the pointer is. Pointing at someone in a tree aims at them, unless someone on the ground is there too.
  aim(camera) {
    const { x, y } = this.arena.input.activePointer, spot = this.groundUnder(camera, x, y), climber = this.climberAt(x / DOTS, y / DOTS);
    const someone = climber && this.arena.aliveTributes().some((t) => !t.isPlayer && !t.up && dist(t, spot) < 24);
    return climber && !someone ? { x: climber.x, y: climber.y } : spot;
  }
  groundUnder(camera, x, y) {
    const ray = (this.ray = this.ray || new THREE.Raycaster()), spot = new THREE.Vector3();
    ray.setFromCamera({ x: (x / (CFG.WIDTH * DOTS)) * 2 - 1, y: 1 - (y / (CFG.HEIGHT * DOTS)) * 2 }, camera);
    ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -TiltedCamera.AIM_HEIGHT - this.view.groundAt(this.arena.player)), spot);
    return { x: spot.x * UNIT, y: spot.z * UNIT };
  }
  // Whoever is drawn up a tree at a spot on screen. The ground behind them there is somewhere else.
  climberAt(x, y) {
    const { arena, view } = this;
    return arena.aliveTributes().find((t) => {
      if (t.isPlayer || !t.up || arena.isUnseen(t)) return false;
      const at = view.figureAt(t), feet = view.toScreen(at, at.lift), head = view.toScreen(at, at.lift + 1.6), wide = Math.abs(feet.y - head.y) * 0.6;
      return Math.abs(x - feet.x) < wide && y > head.y - wide * 0.5 && y < feet.y + wide * 0.5;
    });
  }
  clears() { return false; }
  end() {}
}

// Close over your right shoulder at eye level, turned by the mouse. The browser hides the pointer and hands over its movements while you play; Esc gives it back, which pauses.
class FollowCamera {
  static BACK = 2.5; // units behind you
  static SIDE = 0.62; // to your right, so that you don't stand in front of what you aim at
  static OVER = 1.15; // above the middle of your body
  static AIM_FAR = 12; // where your aim and the middle of the screen meet when there's nobody there
  static TURN = 0.0024; // radians for each pixel the mouse moves
  static PITCH = [-0.6, 0.95]; // from looking up to looking down
  constructor(arena, view) {
    Object.assign(this, { arena, view, fov: 62, near: 0.1, far: 120, haze: [15, 40], follow: 0.3, reach: 40, sight: 30, widest: 1.4, crowds: true, opening: 6, opensFor: 1, yaw: arena.player.rotation, pitch: 0.08, back: FollowCamera.BACK, controls: new CameraControls(arena, this) });
    const { canvas } = arena.game, middle = [CFG.WIDTH / 2, CFG.HEIGHT / 2];
    this.crosshair = arena.add.circle(...middle, 2.5, 0xffffff, 0.85).setStrokeStyle(1.5, 0x000000, 0.5);
    this.prompt = arena.add.text(middle[0], 150, 'Click to look around with the mouse', { fontFamily: UI.sans, fontSize: '16px', fontStyle: 'bold', color: UI.gold, stroke: '#000', strokeThickness: 4 }).setOrigin(0.5);
    const holds = () => document.pointerLockElement === canvas;
    const take = () => { if (!holds() && !arena.over) Promise.resolve(canvas.requestPointerLock()).catch(() => {}); }; // refused until you click: the prompt says so
    const release = () => { if (holds()) document.exitPointerLock(); };
    const look = ({ movementX, movementY }) => {
      if (!holds() || !arena.scene.isActive()) return;
      this.yaw = Phaser.Math.Angle.Wrap(this.yaw + movementX * FollowCamera.TURN);
      this.pitch = clamp(this.pitch + movementY * FollowCamera.TURN, ...FollowCamera.PITCH);
    };
    const changed = () => { this.prompt.setVisible(!holds()); if (!holds()) arena.pauseGame(); };
    document.addEventListener('mousemove', look);
    document.addEventListener('pointerlockchange', changed);
    arena.input.on('pointerdown', take);
    arena.events.on('pause', release).on('resume', take);
    this.prompt.setVisible(!holds());
    take();
    this.end = () => {
      [this.crosshair, this.prompt].forEach((sign) => sign.setVisible(false));
      document.removeEventListener('mousemove', look);
      document.removeEventListener('pointerlockchange', changed);
      arena.events.off('pause', release).off('resume', take);
      release();
    };
  }
  heightOf(p) { return this.view.figureAt(p).lift; } // up a tree with you
  place(camera, focus) {
    const { BACK, SIDE, OVER } = FollowCamera, level = Math.cos(this.pitch), ahead = new THREE.Vector3(Math.cos(this.yaw) * level, -Math.sin(this.pitch), Math.sin(this.yaw) * level);
    const from = focus.clone().add(new THREE.Vector3(-Math.sin(this.yaw) * SIDE, OVER, Math.cos(this.yaw) * SIDE)), room = this.roomBehind(from, ahead, BACK);
    this.back = Math.min(room, this.back + (room - this.back) * 0.08); // in at once, out again gently
    camera.position.copy(from).addScaledVector(ahead, -this.back);
    camera.lookAt(from.add(ahead));
  }
  // How far back it can stand before it meets the ground, a crag or the cave's rock.
  roomBehind(from, ahead, most) {
    const { cave } = this.arena, spot = new THREE.Vector3();
    for (let back = 0.4; back < most; back += 0.2) {
      spot.copy(from).addScaledVector(ahead, -back);
      const at = { x: spot.x * UNIT, y: spot.z * UNIT };
      if (spot.y < this.view.groundAt(at) + 0.3 || cave.stones.some((stone) => dist(stone, at) < CFG.CAVE_WALL.stone + 6)) return Math.max(0.4, back - 0.2);
    }
    return most;
  }
  // What the middle of the screen is on: whoever stands there, or else a spot far ahead. The camera is off to one side of you, so how far matters.
  aim() {
    const { arena } = this, { position } = this.view.stage.camera, x = position.x * UNIT, y = position.z * UNIT, cos = Math.cos(this.yaw), sin = Math.sin(this.yaw);
    const along = (o) => (o.x - x) * cos + (o.y - y) * sin, aside = (o) => Math.abs((o.y - y) * cos - (o.x - x) * sin);
    const inFront = [...arena.aliveTributes(), ...arena.aliveAnimals()].filter((o) => o !== arena.player && !arena.isUnseen(o) && aside(o) < 14 && along(o) > (this.back + 0.3) * UNIT);
    const far = Math.min(FollowCamera.AIM_FAR * UNIT, ...inFront.map(along));
    return { x: x + cos * far, y: y + sin * far };
  }
  clears(tree) { const { position } = this.view.stage.camera; return !!tree.canopy && Math.min(dist(tree, this.arena.player), dist(tree, { x: position.x * UNIT, y: position.z * UNIT })) < tree.r + 10; }
}
