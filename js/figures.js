// The tributes and animals of the 3D view: models from js/models.js with joints, and how they hold themselves.
// They know nothing of the arena. The view tells them each frame what someone is doing, and they move towards it.
const HOVER = 5.5; // and how high a hovercraft stops above the dead
const UPPER_ARM = 0.2, FOREARM = 0.26;
const ease = (from, to, k) => from + (to - from) * k;
const heading = (rotation) => Math.PI / 2 - rotation; // from the arena's angles to the stage's

class Figure {
  constructor(stage) {
    this.stage = stage;
    this.material = stage.material({ alphaHash: true, defines: stage.style.smooth ? { WOVEN: 1 } : {} }); // its own, so that it can flash and fade
    this.root = new THREE.Group();
    this.lean = this.group(this.root); // tips over when they lie down
    this.stride = Math.random() * 6;
    this.struck = 1; // how far through a blow: 0 as it starts, 1 when it's over
    this.shown = 1;
    this.named = 0;
    this.root.userData = { figure: this, own: [this.material] };
  }
  group(parent, x = 0, y = 0, z = 0) { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); return g; }
  part(parent, geometry) { const mesh = this.stage.mesh(geometry, this.material); parent.add(mesh); return mesh; }
  place({ x, y, rotation }, height) {
    this.root.position.set(x / UNIT, height, y / UNIT);
    this.root.rotation.y = heading(rotation);
  }
}

class Person extends Figure {
  constructor(stage, { look }) {
    super(stage);
    const model = personModel({ key: Object.values(look).join('-'), look });
    this.hips = this.group(this.lean, 0, 0.66);
    this.part(this.hips, model.body);
    this.head = this.group(this.hips, 0, 0.84);
    this.part(this.head, model.head);
    const limb = (x, y, length, upper, lower) => {
      const joint = this.group(this.hips, x, y), bend = this.group(joint, 0, -length);
      this.part(joint, upper); this.part(bend, lower);
      return { joint, bend };
    };
    this.legs = [-0.115, 0.115].map((x) => limb(x, 0, 0.27, model.thigh, model.shin));
    this.arms = [-0.25, 0.25].map((x) => { const arm = limb(x, 0.47, UPPER_ARM, model.upperArm, model.forearm); arm.grip = this.group(arm.bend, 0, -FOREARM); return arm; }); // the right one first
    this.fold = { crouch: 0, stoop: 0, tip: 0, guard: 0 };
  }

  // In the hand, or slung on the back when they need both hands.
  hold(weapon, slung) {
    if (weapon === this.weapon && slung === this.slung) return;
    Object.assign(this, { weapon, slung });
    if (this.held) this.held.removeFromParent();
    this.held = weapon && this.part(slung ? this.hips : this.arms[weapon === 'bow' ? 1 : 0].grip, gear(weapon));
    if (this.held && slung) { this.held.position.set(0, 0.3, -0.38); this.held.rotation.set(-1.2, 0, 0.5, 'ZXY'); }
  }

  // Body armor over the shirt, and night glasses.
  wear(name, on, parent, geometry) {
    this.worn = this.worn || {};
    if (on && !this.worn[name]) this.worn[name] = this.part(parent, geometry);
    if (this.worn[name]) this.worn[name].visible = !!on;
  }

  // Food, water or medicine in the left hand, up to the mouth or at the wound.
  take(thing) {
    if (thing === this.taken) return;
    this.taken = thing;
    if (this.thing) this.thing.removeFromParent();
    this.thing = thing && this.part(this.arms[1].grip, gear(thing));
  }

  pose(now) {
    const { legs, arms, hips, head, lean, fold } = this, { dt } = now, k = 1 - Math.exp(-dt * 14), lying = now.asleep || now.down || now.lying;
    this.hold(now.weapon || null, now.climbing);
    this.place(now, now.swimming ? -0.75 : now.wading && !now.lift ? -0.22 : now.lift);
    this.take(now.using || null);
    this.wear('armor', now.armor, this.hips, gear('vest'));
    this.wear('goggles', now.goggles, this.head, gear('goggles'));

    this.stride += now.speed * dt * 3.2;
    const amount = lying || now.perched || now.leaping ? 0 : Math.min(1, now.speed / 2.6), swing = Math.sin(this.stride) * amount, lift = Math.cos(this.stride), breath = Math.sin(now.now * (now.winded ? 6 : 2) + this.root.id);
    fold.crouch = ease(fold.crouch, now.kneeling ? 2.2 : now.sneaking ? 1 : now.dodging ? 1.3 : now.guarding ? 0.45 : 0, k);
    fold.stoop = ease(fold.stoop, now.up ? 0.1 : (now.winded ? 0.5 : 0) + (now.kneeling ? 0.7 : now.sneaking ? 0.45 : 0) + (now.roll ? 1.1 : 0) + amount * 0.13, k);
    fold.tip = ease(fold.tip, now.asleep ? -1 : now.down ? 0.86 : now.lying * 0.97, dt ? 0.12 : 1);
    lean.rotation.set(fold.tip * (Math.PI / 2), 0, now.tilt * 0.7);
    lean.position.set(0, Math.abs(fold.tip) * 0.2, -fold.tip * 0.75);
    if (now.roll) this.tumble(now.roll);
    hips.position.y = 0.66 - fold.crouch * 0.13 + Math.abs(lift) * 0.05 * amount + breath * 0.006 + now.startled * 0.16;
    hips.rotation.set(fold.stoop, 0, now.limping ? 0.05 + Math.max(0, swing) * 0.22 : 0);
    head.rotation.set(-fold.stoop * 0.6 - (now.down ? 0.5 : now.lying * 0.6) - now.startled * 0.3, 0, 0);
    legs.forEach(({ joint, bend }, i) => {
      const side = i ? -1 : 1, bent = fold.crouch * 0.75;
      joint.rotation.x = now.up ? -1.35 : now.leaping ? (i ? -1.1 : 0.25) : side * swing * 0.75 - bent - fold.stoop * 0.5;
      bend.rotation.x = now.up ? 1.3 : now.leaping ? (i ? 1.2 : 0.9) : 0.06 + Math.max(0, -side * lift) * 1.1 * amount + bent * 1.7;
    });
    if (now.climbing) this.poseClimb(now.lift); else if (now.weapon === 'spear') this.poseSpear(now, swing, amount); else this.poseArms(now, swing, amount);
    this.struck = Math.min(1, this.struck + dt / (now.weapon === 'spear' ? 0.45 : 0.3));
  }

  // Hand over hand: one side reaches up while the other pushes.
  poseClimb(lift) {
    const reach = Math.sin(lift * 9);
    this.hips.rotation.set(-0.12, 0, reach * 0.12);
    this.head.rotation.set(-0.45, 0, 0);
    this.arms.forEach(({ joint, bend }, i) => { const up = i ? reach : -reach; joint.rotation.set(-2.15 - up * 0.6, 0, i ? 0.12 : -0.12); bend.rotation.x = -0.6 + up * 0.5; });
    this.legs.forEach(({ joint, bend }, i) => { const up = i ? -reach : reach; joint.rotation.x = -0.95 - up * 0.55; bend.rotation.x = 1.35 + up * 0.5; });
  }

  // Head over heels, round the middle of the body. `towards` is the way they roll, from the way they face.
  tumble({ progress, towards }) {
    const { lean } = this, middle = new THREE.Vector3(0, 0.5, 0);
    lean.quaternion.setFromAxisAngle(new THREE.Vector3(Math.cos(towards), 0, Math.sin(towards)), progress * Math.PI * 2);
    lean.position.copy(middle).sub(middle.clone().applyQuaternion(lean.quaternion)).y -= 0.12 * Math.sin(progress * Math.PI);
  }

  // The arms, and the turn of the body behind a blow. `blow` runs from -1, drawn right back, through 0, at rest, to 1, at full stretch.
  poseArms(now, swing, amount) {
    const [right, left] = this.arms, k = this.struck, blow = k < 1 ? (k < 0.35 ? -1 + (k / 0.35) * 2 : 1 - (k - 0.35) / 0.65) : -Math.sin((now.drawn * Math.PI) / 2);
    const set = (arm, x, z, bend) => { arm.joint.rotation.set(x, 0, z); arm.bend.rotation.x = bend; };
    set(left, swing * 0.7, 0.14, -0.3 - amount * 0.8);
    set(right, now.weapon ? -0.15 - swing * 0.2 : -swing * 0.7, -0.14, now.weapon ? -1.05 : -0.3 - amount * 0.8);
    let across = 0;
    if (now.guarding) {
      set(right, -1.15, 0.5, -1.0); set(left, -1.15, -0.5, -1.0);
      across = 1.2;
    } else if (now.weapon === 'bow') {
      const drawn = k < 1 ? 0 : now.drawn;
      set(left, -0.35 - Math.max(drawn, 1 - k) * 1.15, 0.1, -0.35 * (1 - Math.max(drawn, 1 - k)));
      if (drawn || k < 1) set(right, -1.45 + drawn * 0.2, -0.3 - drawn * 0.5, -0.5 - drawn * 1.6);
    } else if (blow && now.thrusts) {
      set(right, -0.15 - blow * 1.2, -0.1, -1.05 + blow * 0.85);
      this.hips.rotation.y = blow * 0.4;
    } else if (blow) {
      const over = now.weapon === 'axe' ? 1 : 0.35; // an axe comes down, the rest come across
      set(right, -1.35 + (blow < 0 ? blow : 0) * over * 1.3 + Math.max(0, blow) * over * 0.5, -0.45 + blow * 0.35, -0.55 + Math.min(0, blow) * 0.5);
      this.hips.rotation.y = blow * 0.8;
    }
    this.busyHand(now);
    if (!this.held) return;
    const arm = now.weapon === 'bow' ? left : right;
    this.held.rotation.set(-arm.joint.rotation.x - arm.bend.rotation.x - this.hips.rotation.x, across, 0); // level, whatever the arm does
  }
  // What the left hand does besides fighting.
  busyHand(now) {
    const { joint, bend } = this.arms[1], set = (x, z, elbow) => { joint.rotation.set(x, 0, z); bend.rotation.x = elbow; };
    if (now.pressing) { set(-0.35, -0.5, -1.55); this.hips.rotation.z += 0.12; } // a hand on their side
    if (now.using) set(-1.35 + Math.sin(now.now * 14) * 0.12, -0.55, -1.75);
  }

  // A spear only ever stabs: drawn straight back, driven straight out with the body behind it, held there a moment and drawn in again.
  poseSpear(now, swing, amount) {
    const { hips, legs, lean, fold, struck: k } = this, [right, left] = this.arms, smooth = (part) => part * part * (3 - 2 * part);
    const stab = k >= 1 ? -smooth(now.drawn) : k < 0.25 ? 1 - 2 * (1 - k / 0.25) ** 2 : k < 0.4 ? 1 : 1 - smooth((k - 0.4) / 0.6); // -1 drawn back, 0 at rest, 1 at full stretch
    const out = Math.max(0, stab), back = Math.max(0, -stab);
    fold.guard = ease(fold.guard, now.guarding && k >= 1 ? 1 : 0, 1 - Math.exp(-now.dt * 18));
    lean.position.z += out * 0.26 - back * 0.08;
    legs[0].joint.rotation.x += out * 0.45; legs[1].joint.rotation.x -= out * 0.55;
    this.reach(right, 0.27 + out * 0.16 - back * 0.27 + swing * 0.03, 0.29 - out * 0.14 - back * 0.04);
    left.joint.rotation.set(ease(swing * 0.7 + out * 0.6, -1, fold.guard), 0, ease(0.14, -0.5, fold.guard));
    left.bend.rotation.x = ease(-0.3 - amount * 0.8, -0.6, fold.guard);
    this.busyHand(now);
    // Undo every turn of the body and arm, so that it points ahead, or a little across them on guard.
    this.held.quaternion.copy(hips.quaternion).multiply(right.joint.quaternion).multiply(right.bend.quaternion).invert().multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, fold.guard * 0.3, 0)));
  }
  // Bends an arm so that its hand is this far ahead of the shoulder and below it, however far they stoop.
  reach({ joint, bend }, ahead, below) {
    const elbow = Math.acos(clamp((ahead ** 2 + below ** 2 - UPPER_ARM ** 2 - FOREARM ** 2) / (2 * UPPER_ARM * FOREARM), -1, 1));
    joint.rotation.set(Math.atan2(FOREARM * Math.sin(elbow), UPPER_ARM + FOREARM * Math.cos(elbow)) - Math.atan2(ahead, below) - this.hips.rotation.x, 0, 0);
    bend.rotation.x = -elbow;
  }
}

class Beast extends Figure {
  constructor(stage, kind) {
    super(stage);
    const model = beastModel(kind);
    this.hops = kind === 'rabbit';
    this.part(this.lean, model.body);
    this.legs = model.legs.map(([x, y, z]) => { const joint = this.group(this.lean, x, y, z); this.part(joint, model.leg); return joint; });
    this.crouch = 0;
  }
  pose(now) {
    const { lean, legs } = this, amount = Math.min(1, now.speed / 2.5), lunge = this.struck < 1 ? Math.sin(this.struck * Math.PI) : 0;
    this.place(now, 0);
    this.stride += now.speed * now.dt * (this.hops ? 3 : 2.6);
    this.crouch = ease(this.crouch, now.crouching ? 1 : 0, 0.2);
    this.struck = Math.min(1, this.struck + now.dt / 0.35);
    const bound = Math.sin(this.stride);
    lean.position.y = (this.hops ? Math.abs(bound) * 0.32 : Math.abs(bound) * 0.05) * amount - this.crouch * 0.16 + lunge * 0.25;
    lean.position.z = -this.crouch * 0.18 + lunge * 0.35;
    lean.rotation.x = (this.hops ? -Math.cos(this.stride) * 0.3 : bound * 0.04) * amount - lunge * 0.3 + this.crouch * 0.12;
    if (now.pawing) lean.rotation.x += 0.16 + Math.sin(now.now * 5) * 0.05; // head down
    legs.forEach((leg, i) => { leg.rotation.x = now.pawing && i === 0 ? Math.sin(now.now * 9) * 0.7 - 0.3 : this.hops ? -bound * 0.8 * amount : Math.sin(this.stride + (i % 3 ? Math.PI : 0)) * 0.7 * amount - lunge * (i < 2 ? 1.1 : -0.8) + this.crouch * (i < 2 ? -0.5 : 0.4); });
  }
}
