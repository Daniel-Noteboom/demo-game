// The tributes and animals of the 3D view: models from js/models.js with joints, and how they hold themselves.
// They know nothing of the arena. The view tells them each frame what someone is doing, and they move towards it.
const HOVER = 5.5; // and how high a hovercraft stops above the dead
const SWIM_DEPTH = 0.75; // how far a swimmer's feet are below the land, in units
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

// Getting down on the ground: standing, squatting with both hands down, on hands and knees, and flat with the head up. Getting up is the same way back.
//   up, on       where the hips are, above the ground and ahead
//   bow          how far the body tips forwards
//   thigh, knee  which way the thighs point, from straight down to behind them, and how far the knees bend
//   apart        how far the legs are spread
const GOING_DOWN = {
  up: [0.66, 0.36, 0.37, 0.19], on: [0, -0.12, -0.14, -0.12], bow: [0, 0.85, 1.3, 1.45],
  thigh: [0, -1.3, -0.05, 1.42], knee: [0.06, 2.1, 1.5, 0.3], apart: [0, 0.12, 0.1, 0.24],
};
const HANDS_DOWN = { aside: 0.27, up: 0.08, ahead: 0.6 }; // where they hold the ground all the while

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
    this.fold = { crouch: 0, stoop: 0, tip: 0, guard: 0, aim: 0, daze: 0, flat: 0 };
    this.swing = new Swing();
    this.knock = new Knock();
  }
  strike(stroke, power) { this.swing.release(stroke, power); }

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
    const { legs, arms, hips, head, lean, fold } = this, { dt } = now, k = 1 - Math.exp(-dt * 14), lying = now.asleep || now.down || now.lying, blow = this.swing;
    blow.update(dt, now);
    this.knock.update(dt);
    this.hold(now.weapon || null, now.climbing);
    this.place(now, now.swimming ? -SWIM_DEPTH : now.wading && !now.lift ? -0.22 : now.lift);
    this.take(now.using || null);
    this.wear('armor', now.armor, this.hips, gear('vest'));
    this.wear('goggles', now.goggles, this.head, gear('goggles'));

    this.stride += now.speed * dt * (now.backward ? -3.2 : 3.2);
    const amount = lying || now.perched || now.leaping ? 0 : Math.min(1, now.speed / 2.6), swing = Math.sin(this.stride) * amount, lift = Math.cos(this.stride), breath = Math.sin(now.now * (now.winded ? 6 : 2) + this.root.id);
    fold.crouch = ease(fold.crouch, now.kneeling ? 2.2 : now.sneaking ? 1 : now.dodging ? 1.3 : now.guarding ? 0.45 : now.staggered ? 0.5 : now.charge * 0.5 || 0, k);
    fold.daze = ease(fold.daze, now.staggered ? 1 : 0, k);
    fold.stoop = ease(fold.stoop, now.up ? 0.1 : (now.winded ? 0.5 : 0) + (now.kneeling ? 0.7 : now.sneaking ? 0.45 : 0) + (now.roll ? 1.1 : 0) + amount * 0.13, k);
    fold.tip = ease(fold.tip, now.asleep ? -1 : 0, dt ? 0.12 : 1);
    fold.flat = now.lying && !now.asleep ? now.lying : ease(fold.flat, now.down ? 1 : 0, dt ? 1 - Math.exp(-dt * 7) : 1);
    lean.rotation.set(fold.tip * (Math.PI / 2) - (now.slope || 0) * fold.flat, 0, now.tilt * 0.7);
    lean.position.set(0, Math.abs(fold.tip) * 0.2, -fold.tip * 0.75);
    if (now.roll) this.tumble(now.roll);
    hips.position.z = 0;
    hips.position.y = 0.66 - fold.crouch * 0.13 + Math.abs(lift) * 0.05 * amount + breath * 0.006 + now.startled * 0.16;
    hips.rotation.set(fold.stoop, 0, now.limping ? 0.05 + Math.max(0, swing) * 0.22 : 0);
    head.rotation.set(-fold.stoop * 0.6 - now.startled * 0.3, 0, 0);
    legs.forEach(({ joint, bend }, i) => {
      const side = i ? -1 : 1, bent = fold.crouch * 0.75;
      joint.rotation.z = 0;
      joint.rotation.x = now.up ? -1.35 : now.leaping ? (i ? -1.1 : 0.25) : side * swing * 0.75 - bent - fold.stoop * 0.5;
      bend.rotation.x = now.up ? 1.3 : now.leaping ? (i ? 1.2 : 0.9) : 0.06 + Math.max(0, -side * lift) * 1.1 * amount + bent * 1.7;
    });
    if (fold.flat) this.getDown(now);
    if (now.climbing) this.poseClimb(now.lift); else this.poseArms(now, swing, amount);
    this.giveWay(now);
  }

  // On the way down to the ground, flat on it, or crawling.
  getDown({ down, speed }) {
    const { hips, head, legs, fold: { flat } } = this, at = (name) => Phaser.Math.Interpolation.CatmullRom(GOING_DOWN[name], flat), share = Math.min(1, flat * 3), crawl = down ? Math.min(1, speed) * Math.sin(this.stride * 2) : 0;
    hips.position.y = ease(hips.position.y, at('up'), share);
    hips.position.z = at('on');
    hips.rotation.x = ease(hips.rotation.x, at('bow'), share);
    head.rotation.x = ease(head.rotation.x, -at('bow') * 0.8, share);
    legs.forEach(({ joint, bend }, i) => {
      const side = i ? 1 : -1, push = Math.max(0, side * crawl);
      joint.rotation.x = ease(joint.rotation.x, at('thigh') - at('bow') - push * 0.3, share);
      joint.rotation.z = side * (at('apart') + push * 0.5);
      bend.rotation.x = ease(bend.rotation.x, at('knee') + push * 0.5, share);
    });
    this.crawl = crawl;
  }
  // Both hands on the ground, and what they hold along it.
  holdGround() {
    const { hips, fold: { flat } } = this, { aside, up, ahead } = HANDS_DOWN, spot = new THREE.Vector3();
    hips.updateMatrix();
    const inverse = hips.matrix.clone().invert();
    this.arms.forEach((arm, i) => {
      spot.set((i ? 1 : -1) * aside, up, ahead + (i ? -1 : 1) * this.crawl * 0.12).applyMatrix4(inverse);
      this.reachFor(arm, spot.x, spot.y, spot.z, Math.min(1, flat * 3));
    });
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

  // The arms at rest, on guard or drawing a bow, and over that as much of a blow as they're in.
  poseArms(now, swing, amount) {
    const { fold, hips, swing: blow } = this, [right, left] = this.arms, quick = 1 - Math.exp(-now.dt * 18), spear = isPole(now.weapon), bow = now.weapon === 'bow';
    fold.guard = ease(fold.guard, now.guarding && !blow.busy ? 1 : 0, quick);
    fold.aim = ease(fold.aim, bow && !now.guarding && blow.shoots && (now.drawn || blow.since < 0.25) ? 1 : 0, quick);
    const set = (arm, ...angles) => { arm.joint.rotation.set(angles[0], 0, angles[1]); arm.bend.rotation.x = angles[2]; };
    const towards = (from, to, share) => from.map((v, i) => ease(v, to[i], share));
    let ours = [swing * 0.7, 0.14, -0.3 - amount * 0.8], theirs = now.weapon ? [-0.15 - swing * 0.2, -0.14, -1.05] : [-swing * 0.7, -0.14, -0.3 - amount * 0.8]; // the left arm, and the right
    if (bow) {
      const pull = blow.shoots ? now.drawn : 0;
      ours = towards(ours, [-1.5, 0.1, 0], fold.aim); theirs = towards(theirs, [-1.45 + pull * 0.2, -0.3 - pull * 0.5, -0.5 - pull * 1.6], fold.aim);
    }
    ours = towards(ours, spear ? [-1, -0.5, -0.6] : [-1.15, -0.5, -1], fold.guard); theirs = towards(theirs, [-1.15, 0.5, -1], fold.guard);
    ours = towards(ours, [0.35, 0.75, -0.5], fold.daze * 0.8); if (!spear) theirs = towards(theirs, [0.2, -0.8, -0.6], fold.daze * 0.8); // their arms fly out for balance
    set(left, ...ours);
    if (spear) this.reach(right, 0.27 + swing * 0.03, 0.29); else set(right, ...theirs);
    this.busyHand(now);
    if (blow.share > 0.01) this.poseBlow(blow, now.now);
    if (fold.flat) this.holdGround();
    if (!this.held) return;
    // Undo every turn of the body and arm, so that it points ahead, or across them on guard; or else where the blow has it.
    const points = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, fold.guard * (spear ? 0.3 : 1.2), 0)), arm = bow ? left : right;
    if (blow.share > 0.01 && !bow) points.slerp(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...blow.at('points')).normalize()), blow.share);
    this.held.quaternion.copy(hips.quaternion).multiply(arm.joint.quaternion).multiply(arm.bend.quaternion).invert().multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), blow.spin)).multiply(points).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), (blow.stroke.rolls || 0) * blow.share + fold.flat * (Math.PI / 2)));
    if (blow.share > 0.01 && blow.stroke.hands === 2) this.grip(left, blow);
  }
  // The body behind a blow, and the arm that strikes it.
  poseBlow(blow, seconds) {
    const { hips, head, lean, legs, arms: [right, left] } = this, { share, stroke } = blow, turn = blow.at('turn') * share, step = blow.at('step') * share, hand = blow.at('hand');
    const strain = blow.charge * 0.012 * Math.sin(seconds * 60); // held at full charge, they tremble
    hips.rotation.x += blow.at('stoop') * share;
    hips.rotation.y += turn + blow.spin;
    head.rotation.y -= turn * 0.85; // eyes on whoever it's for
    lean.position.z += step;
    legs[0].joint.rotation.x += step * 1.8; legs[1].joint.rotation.x -= step * 2.2;
    this.reachFor(right, hand[0] + strain, hand[1] + strain, hand[2], share);
    if (stroke.hands === 'both') this.reachFor(left, -hand[0], hand[1], hand[2], share);
    else if (stroke.hands !== 2) { left.joint.rotation.x += (blow.along * 0.7 - 0.35) * share; left.bend.rotation.x -= 0.7 * share; } // the other arm swings against it
  }
  // The left hand takes the haft, a little below the right.
  grip(left, { share }) {
    const { held, hips, arms: [right] } = this, spot = new THREE.Vector3(0, 0, -0.17);
    right.joint.updateMatrix(); right.bend.updateMatrix(); right.grip.updateMatrix(); held.updateMatrix();
    [held, right.grip, right.bend, right.joint].forEach((part) => spot.applyMatrix4(part.matrix));
    this.reachFor(left, spot.x, spot.y, spot.z, share);
  }
  // Bends an arm so that its hand is at this spot, from the middle of the hips, or as near as it goes; `share` of the way there from how it was.
  reachFor({ joint, bend }, x, y, z, share) {
    const to = new THREE.Vector3(x, y, z).sub(joint.position), far = clamp(to.length(), 0.12, UPPER_ARM + FOREARM - 0.004);
    const elbow = Math.acos(clamp((far ** 2 - UPPER_ARM ** 2 - FOREARM ** 2) / (2 * UPPER_ARM * FOREARM), -1, 1));
    const from = new THREE.Vector3(0, -UPPER_ARM - FOREARM * Math.cos(elbow), FOREARM * Math.sin(elbow)).normalize();
    joint.quaternion.slerp(new THREE.Quaternion().setFromUnitVectors(from, to.normalize()), share);
    bend.rotation.x = ease(bend.rotation.x, -elbow, share);
  }
  // Knocked back by a blow, or reeling from one.
  giveWay(now) {
    const { hips, head, lean, knock, fold: { daze } } = this, reel = Math.sin(now.now * 9) * daze;
    hips.rotation.x += knock.ahead + daze * 0.22; hips.rotation.z -= knock.aside - reel * 0.12; hips.rotation.y += knock.twist;
    head.rotation.x += knock.ahead * 0.7 + daze * 0.35; head.rotation.z -= knock.aside * 0.7 - reel * 0.15;
    lean.position.z += knock.ahead * 0.35; lean.position.x += knock.aside * 0.35;
  }
  // Where the business end of what they hold is now, from its middle to its tip, for the trail it leaves.
  edge() {
    if (!this.held || this.slung) return null;
    this.root.updateWorldMatrix(true, true);
    const { min, max } = this.held.geometry.boundingBox || (this.held.geometry.computeBoundingBox(), this.held.geometry.boundingBox);
    return [min.z + (max.z - min.z) * 0.55, max.z].map((z) => new THREE.Vector3(0, 0, z).applyMatrix4(this.held.matrixWorld));
  }
  // What the left hand does besides fighting.
  busyHand(now) {
    const { joint, bend } = this.arms[1], set = (x, z, elbow) => { joint.rotation.set(x, 0, z); bend.rotation.x = elbow; };
    if (now.pressing) { set(-0.35, -0.5, -1.55); this.hips.rotation.z += 0.12; } // a hand on their side
    if (now.using) set(-1.35 + Math.sin(now.now * 14) * 0.12, -0.55, -1.75);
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
    this.struck = 1; // how far through its lunge: 0 as it starts, 1 when it's over
    this.knock = new Knock();
  }
  strike() { this.struck = 0; }
  pose(now) {
    const { lean, legs, knock } = this, amount = Math.min(1, now.speed / 2.5), lunge = this.struck < 1 ? Math.sin(this.struck * Math.PI) : 0;
    this.place(now, now.lift);
    this.stride += now.speed * now.dt * (now.hopping ? 0 : this.hops ? 3 : 2.6);
    this.crouch = ease(this.crouch, now.crouching ? 1 : 0, 0.2);
    this.struck = Math.min(1, this.struck + now.dt / 0.35);
    const bound = Math.sin(this.stride);
    lean.position.y = (this.hops ? Math.abs(bound) * 0.32 : Math.abs(bound) * 0.05) * amount - this.crouch * 0.16 + lunge * 0.25;
    lean.position.z = -this.crouch * 0.18 + lunge * 0.35;
    lean.rotation.x = (this.hops ? -Math.cos(this.stride) * 0.3 : bound * 0.04) * amount - lunge * 0.3 + this.crouch * 0.12;
    knock.update(now.dt);
    lean.position.z += knock.ahead * 0.5; lean.position.x = knock.aside * 0.5;
    lean.rotation.x += knock.ahead * 0.35; lean.rotation.z = -knock.aside * 0.6; lean.rotation.y = knock.twist * 0.6;
    if (now.pawing) lean.rotation.x += 0.16 + Math.sin(now.now * 5) * 0.05; // head down
    legs.forEach((leg, i) => { leg.rotation.x = now.pawing && i === 0 ? Math.sin(now.now * 9) * 0.7 - 0.3 : this.hops ? -bound * 0.8 * amount : Math.sin(this.stride + (i % 3 ? Math.PI : 0)) * 0.7 * amount - lunge * (i < 2 ? 1.1 : -0.8) + this.crouch * (i < 2 ? -0.5 : 0.4); });
  }
}
