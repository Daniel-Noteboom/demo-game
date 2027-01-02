// The cameras of the 3D view. Each says how wide and how far it sees, where it stands, what it aims at, and which controls suit it (js/controls.js).
//   follow   how quickly it catches up with you, as a share of the way each frame
//   reach    how far out the land is drawn, in units
//   sight    how far out people and animals are drawn
//   update   called every frame, also once the day is over
//   widest   how much farther it can see from high ground
//   crowds   whether people stand in front of each other, so that names need spacing out
//   opening  how wide leaves in front of you open, and opensFor how many they open for: you come first
//   level    whether it looks along the ground, so that a room needs all its walls and a roof
//   magnifies whether binoculars bring things closer, rather than show more of the arena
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
    const { player } = this.arena, level = TiltedCamera.AIM_HEIGHT + this.view.groundAt(player) - this.view.hillAt(player), at = { x: player.x, y: player.y };
    for (let i = 0; i < 4; i++) { // on a hillside, a little closer each time
      ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -level - this.view.hillAt(at)), spot);
      Object.assign(at, { x: spot.x * UNIT, y: spot.z * UNIT });
    }
    return at;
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
  update() {}
  end() {}
}

// Close over your right shoulder at eye level, turned by the mouse (js/mouselook.js), or by whoever you're locked on to (js/lockon.js).
class FollowCamera {
  static BACK = 2.5; // units behind you
  static SIDE = 0.62; // to your right, so that you don't stand in front of what you aim at
  static OVER = 1.15; // above the middle of your body
  static OVER_LYING = 0.35; // the same once you lie flat: it comes down with you
  static AIM_FAR = 12; // where your aim and the middle of the screen meet when there's nobody there
  static TURNED_TO = 0.7; // radians. Someone within this of the way you walk or face is who you've turned to
  static TRAIL = 1.5; // radians a second, at most, that it swings round behind you
  static TRAIL_AFTER = 500; // once the mouse has been still this long, in ms
  static TRAIL_EASE = 500; // picking up speed over this long
  static SKYWARD = 0.36; // radians above level, for the fallen in the sky: the treetops stay in the picture
  static FOV = 62;
  static GLASS_FOV = 24; // through binoculars
  constructor(arena, view) {
    Object.assign(this, { arena, view, fov: FollowCamera.FOV, magnifies: true, level: true, near: 0.1, far: 120, haze: [15, 40], follow: 0.3, reach: 40, sight: 30, widest: 1.4, crowds: true, opening: 6, yaw: arena.player.rotation, nod: new Nod(arena), back: FollowCamera.BACK, controls: new CameraControls(arena, this) });
    this.mouse = new MouseLook(arena, (across, down) => {
      const steady = this.fov / FollowCamera.FOV; // magnified, the same turn sweeps past more
      this.lock.tug(across);
      if (!this.lock.foe) this.yaw = Phaser.Math.Angle.Wrap(this.yaw + across * steady);
      this.nod.by(down * steady);
    });
    this.lock = new LockOn(arena, this.mouse.crosshair);
  }
  get opensFor() { return this.arena.player.glassing ? MAX_CUTS : 1; } // through binoculars you see into the leaves
  update(dt) {
    const { arena } = this;
    this.mouse.hold(!arena.over);
    if (!arena.over && !arena.frozen) arena.explain('lock-on', 'Tab locks on to whoever is after you or in front of you: you face them even as you run, slower sideways and backwards. Tab again lets go.');
    this.nod.update(dt);
    this.yaw = this.lock.update(dt, this.yaw, FollowCamera.SIDE * UNIT);
    if (!arena.over && !this.lock.foe) this.trail(arena.player, dt);
  }
  // While you walk and leave the mouse alone, it swings round behind you, so the keys alone can steer. Not when you walk straight at it, nor
  // in the middle of a blow or behind a guard, which go where it looks.
  trail(p, dt) {
    const { TRAIL, TRAIL_AFTER, TRAIL_EASE } = FollowCamera, beam = this.arena.onBeam(p), ease = clamp((this.mouse.stillFor - TRAIL_AFTER) / TRAIL_EASE, 0, 1);
    let { steering } = this.arena;
    if (steering === null || steering === undefined || this.arena.frozen || p.up || p.guarding || p.windupUntil || p.glassing) return;
    if (beam) steering = beam.bearing + (Math.cos(steering - beam.bearing) < 0 ? Math.PI : 0); // keeping your balance is no reason to turn
    this.yaw = Phaser.Math.Angle.Wrap(this.yaw + Math.sin(steering - this.yaw) * TRAIL * ease * dt);
  }
  end() { this.mouse.end(); }
  heightOf(p) { return this.view.figureAt(p).lift; } // up a tree with you
  place(camera, focus) {
    const { SIDE, OVER, OVER_LYING, FOV, GLASS_FOV } = FollowCamera, { glassing, lying } = this.arena.player, most = glassing ? 0 : FollowCamera.BACK; // through binoculars, from your own eyes
    const over = OVER + (OVER_LYING - OVER) * lying, { pitch } = this.nod, level = Math.cos(pitch), ahead = new THREE.Vector3(Math.cos(this.yaw) * level, -Math.sin(pitch), Math.sin(this.yaw) * level);
    const from = focus.clone().add(new THREE.Vector3(-Math.sin(this.yaw) * SIDE, over, Math.cos(this.yaw) * SIDE)), room = this.roomBehind(from, ahead, most);
    this.back = Math.min(room, this.back + (room - this.back) * 0.08); // in at once, out again gently
    camera.position.copy(from).addScaledVector(ahead, -this.back);
    camera.lookAt(from.add(ahead));
    const fov = glassing ? GLASS_FOV : FOV;
    if (Math.abs(this.fov - fov) < 0.1) this.fov = fov; else this.fov += (fov - this.fov) * 0.15;
    if (camera.fov !== this.fov) { camera.fov = this.fov; camera.updateProjectionMatrix(); }
  }
  // Returns what tilts the camera that share of the way up to the sky.
  lookUp(camera) {
    const from = camera.quaternion.clone(), to = new THREE.Quaternion().setFromEuler(new THREE.Euler(FollowCamera.SKYWARD, -this.yaw - Math.PI / 2, 0, 'YXZ'));
    return (k) => { camera.quaternion.slerpQuaternions(from, to, k); camera.updateMatrixWorld(); };
  }
  // How far back it can stand before it meets the ground, a crag, the cave's rock or the wall of a room.
  roomBehind(from, ahead, most) {
    const { arena } = this, { cave } = arena, spot = new THREE.Vector3();
    for (let back = 0.4; back < most; back += 0.2) {
      spot.copy(from).addScaledVector(ahead, -back);
      const at = { x: spot.x * UNIT, y: spot.z * UNIT };
      if (spot.y < this.view.groundAt(at) + 0.3 || (arena.indoors && !arena.tutorial.isInside(at, 8)) || cave.stones.some((stone) => dist(stone, at) < CFG.CAVE_WALL.stone + 6)) return Math.max(0.4, back - 0.2);
    }
    return most;
  }
  // Where your blows go: at whoever you've turned on; or what the middle of the screen is on, whoever stands there or else a spot far ahead.
  // The camera is off to one side of you, so how far matters. With nobody close there, it's whoever is after you the way you walk or face,
  // out of the camera's sight: you turned to them, not away.
  aim() {
    const { foe } = this.lock;
    if (foe) return { x: foe.x, y: foe.y };
    const { arena } = this, { position } = this.view.stage.camera, x = position.x * UNIT, y = position.z * UNIT, cos = Math.cos(this.yaw), sin = Math.sin(this.yaw);
    const along = (o) => (o.x - x) * cos + (o.y - y) * sin, aside = (o) => Math.abs((o.y - y) * cos - (o.x - x) * sin);
    const inFront = [...arena.aliveTributes(), ...arena.aliveAnimals()].filter((o) => o !== arena.player && !arena.isUnseen(o) && aside(o) < 14 && along(o) > (this.back + 0.3) * UNIT);
    const p = arena.player, way = arena.steering ?? p.rotation, off = (o, angle) => Math.abs(Phaser.Math.Angle.Wrap(Phaser.Math.Angle.Between(p.x, p.y, o.x, o.y) - angle));
    const behind = !inFront.some((o) => dist(o, p) < CFG.PRESSED_RANGE) && this.lock.nearest((o) => off(o, this.yaw) > Math.PI / 2 && off(o, way) < FollowCamera.TURNED_TO);
    if (behind) return { x: behind.x, y: behind.y };
    const far = Math.min(FollowCamera.AIM_FAR * UNIT, ...inFront.map(along));
    return { x: x + cos * far, y: y + sin * far };
  }
  clears(tree) { const { position } = this.view.stage.camera; return !!tree.canopy && Math.min(dist(tree, this.arena.player), dist(tree, { x: position.x * UNIT, y: position.z * UNIT })) < tree.r + 10; }
}
