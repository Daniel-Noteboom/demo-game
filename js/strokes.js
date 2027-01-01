// How a blow moves, in every view: the path of the hand and the weapon through each kind of blow, where along it someone is, and how
// whoever it hits gives way. js/figures.js bends people to it in 3D, and js/view2d.js picks from the drawings in js/art.js.
// Each stroke has three poses: drawn `back`, as it `lands`, and carried on `after`. A curve through the three joins them up. In each:
//   hand   where the right hand is, from the middle of the hips, as [right to left, up, ahead]
//   points which way the weapon points from there, whichever way the body turns
//   turn   how far the body is turned to their left, stoop how far it bends over, and step how far it moves ahead
// hands: 2 puts the left hand on the haft as well, and 'both' has it do the same as the right. `spins` goes right round after it
// lands, and `rolls` turns the weapon on its side, so that its edge goes first.
const STROKES = {
  slash: { trail: 1, back: { hand: [-0.52, 0.66, 0], points: [-0.75, 0.55, 0.1], turn: -0.75, stoop: -0.04, step: -0.05 }, lands: { hand: [-0.14, 0.44, 0.42], points: [-0.05, 0.05, 1], turn: 0.1, stoop: 0.12, step: 0.12 }, after: { hand: [0.12, 0.2, 0.26], points: [1, -0.35, 0.15], turn: 0.75, stoop: 0.22, step: 0.14 } },
  chop: { trail: 1, hands: 2, back: { hand: [-0.26, 0.86, -0.02], points: [-0.35, 0.75, -0.6], turn: -0.5, stoop: -0.18, step: -0.08 }, lands: { hand: [-0.08, 0.42, 0.4], points: [0, 0.15, 1], turn: 0.05, stoop: 0.26, step: 0.14 }, after: { hand: [0.06, 0.06, 0.3], points: [0.3, -0.75, 0.6], turn: 0.42, stoop: 0.5, step: 0.18 } },
  cleave: { trail: 1, hands: 2, spins: true, rolls: Math.PI / 2, back: { hand: [-0.42, 0.42, 0.12], points: [-1, 0.1, -0.35], turn: -0.95, stoop: 0.1, step: -0.04 }, lands: { hand: [-0.1, 0.34, 0.42], points: [0, 0, 1], turn: 0, stoop: 0.18, step: 0.05 }, after: { hand: [-0.05, 0.32, 0.42], points: [0.25, -0.05, 1], turn: 0.2, stoop: 0.2, step: 0.05 } },
  // the head goes out over their guard, and comes back with it
  hook: { hands: 2, back: { hand: [-0.3, 0.7, 0.05], points: [-0.2, 0.9, 0.3], turn: -0.35, stoop: -0.06, step: -0.04 }, lands: { hand: [-0.14, 0.52, 0.43], points: [0, 0.25, 1], turn: 0.15, stoop: 0.2, step: 0.2 }, after: { hand: [-0.24, 0.3, 0.1], points: [0.1, 0.15, 1], turn: -0.3, stoop: 0.02, step: -0.06 } },
  stab: { back: { hand: [-0.36, 0.3, -0.16], points: [0, 0.05, 1], turn: -0.55, stoop: 0.05, step: -0.08 }, lands: { hand: [-0.16, 0.44, 0.42], points: [0, 0, 1], turn: 0.4, stoop: 0.16, step: 0.26 }, after: { hand: [-0.16, 0.44, 0.42], points: [0, 0, 1], turn: 0.45, stoop: 0.18, step: 0.28 } },
  spear: { back: { hand: [-0.27, 0.23, 0], points: [0, 0, 1], turn: 0, stoop: 0, step: -0.08 }, lands: { hand: [-0.25, 0.33, 0.42], points: [0, 0, 1], turn: 0, stoop: 0.06, step: 0.24 }, after: { hand: [-0.25, 0.33, 0.43], points: [0, 0, 1], turn: 0, stoop: 0.06, step: 0.27 } },
  throw: { back: { hand: [-0.36, 0.82, -0.18], points: [0, 0.2, 1], turn: -0.6, stoop: -0.15, step: -0.1 }, lands: { hand: [-0.22, 0.78, 0.3], points: [0, 0, 1], turn: 0.25, stoop: 0.15, step: 0.18 }, after: { hand: [0, 0.16, 0.3], points: [0, -0.5, 1], turn: 0.6, stoop: 0.42, step: 0.24 } },
  punch: { back: { hand: [-0.32, 0.4, -0.06], points: [0, 0, 1], turn: -0.45, stoop: 0.05, step: -0.04 }, lands: { hand: [-0.12, 0.54, 0.44], points: [0, 0, 1], turn: 0.45, stoop: 0.12, step: 0.16 }, after: { hand: [-0.06, 0.52, 0.42], points: [0, 0, 1], turn: 0.6, stoop: 0.14, step: 0.18 } },
  shove: { hands: 'both', back: { hand: [-0.2, 0.4, 0.14], points: [0, 0, 1], turn: 0, stoop: -0.1, step: -0.1 }, lands: { hand: [-0.17, 0.48, 0.43], points: [0, 0, 1], turn: 0, stoop: 0.28, step: 0.24 }, after: { hand: [-0.17, 0.48, 0.44], points: [0, 0, 1], turn: 0, stoop: 0.34, step: 0.3 } },
};
// The kind of weapon something is drawn as: a stone knife is drawn as a knife.
const artOf = (weapon) => weapon && (WEAPONS[weapon].art || weapon);
// Held in both hands, and only ever thrust.
const isPole = (weapon) => weapon === 'spear' || weapon === 'trident';
// The stroke for a blow, from what it does (see blowOf in js/combat.js) and what they hold. Null for a bow's.
function strokeFor(w, held) {
  const weapon = artOf(held);
  if (w.thrown) return 'throw';
  if (w.ranged) return weapon === 'sling' ? 'throw' : null;
  if (['shove', 'cleave', 'hook'].includes(w.id)) return w.id;
  if (w.id === 'fell') return 'chop';
  if (isPole(weapon)) return 'spear';
  if (!weapon || WEAPONS[weapon].ranged) return 'punch';
  return isThrust(w) || w.id === 'lunge' ? 'stab' : weapon === 'axe' ? 'chop' : 'slash';
}

const smoothly = (part) => { const k = clamp(part, 0, 1); return k * k * (3 - 2 * k); };

// Where one person is in their blow. They draw back, swing so that the weapon arrives just as the rules say the blow lands, carry on through,
// and ease back to how they stood. `along` runs from -1, drawn back, through 0, as it lands, to 1; `share` is how much of the pose is the blow's.
class Swing {
  static SNAP = 0.1; // seconds from drawn back to landing, for a blow you can see coming
  static LATE = 0.035; // the same for one let go of without warning
  static THROUGH = 0.15; // from landing to the end of the follow-through
  static HOLD = 0.22; // when they start to ease back, after it was let go
  static OVER = 0.52;
  constructor() { Object.assign(this, { stroke: STROKES.punch, shoots: false, along: -1, share: 0, since: Infinity, charge: 0, power: 0, stop: 0, spin: 0 }); }

  get busy() { return this.since < Swing.OVER; }
  // How fast it cuts through the air: only then does it leave a trail.
  get cutting() { return !!this.stroke.trail && this.share > 0.5 && this.along > -0.9 && (this.stroke.spins ? this.since < 0.3 : this.along < 0.97); }

  // The blow is let go. If the weapon isn't there yet, it still has to come through.
  release(name, power = 0) {
    this.shoots = !name; // a bow has no stroke
    if (name) this.stroke = STROKES[name];
    if (this.share < 0.3) this.along = -1; // no warning at all, as when they chop wood
    Object.assign(this, { from: this.along > -0.5 ? 0 : -1, since: 0, power, bounced: false });
    if (!this.from) this.along = 0;
  }
  // The weapon meets something, and stops dead in it for a moment. A guard or a parry throws it back.
  meet(seconds, bounced) { Object.assign(this, { stop: seconds, bounced }); }

  // `drawn` is how far through the wind-up they are, 0 if they aren't, and `due` how many seconds until it lands, if that is settled.
  update(dt, { stroke, drawn, due, charge = 0 }) {
    if (this.stop > 0 && this.along >= 0) { this.stop -= dt; return; }
    this.since += dt;
    this.charge += ((drawn ? charge : 0) - this.charge) * (1 - Math.exp(-dt * 20));
    let share = 0, rate = 40;
    if (drawn) { this.shoots = !stroke; this.since = Infinity; }
    if (this.shoots) this.spin = 0;
    else if (drawn) {
      this.stroke = STROKES[stroke];
      this.along = due < Swing.SNAP ? -(clamp(due / Swing.SNAP, 0, 1) ** 0.6) : -1; // ever faster
      share = smoothly(drawn * 2);
    } else if (this.busy) {
      const late = this.from ? Swing.LATE : 0, on = clamp((this.since - late) / Swing.THROUGH, 0, 1);
      if (this.since < late) this.along = -1 + this.since / late;
      else if (this.stop > 0) this.along = 0;
      else this.along = this.bounced ? -0.75 * (1 - (1 - on) ** 3) : 1 - (1 - on) ** 3;
      share = 1 - smoothly((this.since - Swing.HOLD) / (Swing.OVER - Swing.HOLD));
      this.spin = this.stroke.spins && !this.bounced ? (1 - (1 - clamp((this.since - late) / 0.45, 0, 1)) ** 1.5) * Math.PI * 2 : 0;
    } else { rate = 14; this.spin = 0; }
    this.share += (share - this.share) * (1 - Math.exp(-dt * rate));
  }

  // One part of the pose right now: a number, or a list of them.
  at(part) {
    const { back, lands, after } = this.stroke, p = this.along, a = (p * (p - 1)) / 2, b = 1 - p * p, c = (p * (p + 1)) / 2;
    const mix = (x, y, z) => x * a * (1 + this.charge * 0.35) + y * b + z * c;
    return typeof lands[part] === 'number' ? mix(back[part], lands[part], after[part]) : lands[part].map((v, i) => back[part][i] * a + v * b + after[part][i] * c);
  }
}

// Someone knocked by a blow: they give way to it, and spring back. `ahead` is how far they are bent the way they face, and `aside` to their left.
class Knock {
  static STIFF = 190; static DAMP = 15;
  constructor() { Object.assign(this, { ahead: 0, aside: 0, twist: 0, vAhead: 0, vAside: 0, vTwist: 0 }); }
  // Pushed along `angle`, measured from the way they face, clockwise from above.
  push(angle, force) { this.vAhead += Math.cos(angle) * force; this.vAside -= Math.sin(angle) * force; this.vTwist += (Math.random() < 0.5 ? -1 : 1) * force * 0.45; }
  update(dt) {
    for (const [at, speed] of [['ahead', 'vAhead'], ['aside', 'vAside'], ['twist', 'vTwist']]) {
      this[speed] += (-Knock.STIFF * this[at] - Knock.DAMP * this[speed]) * dt;
      this[at] = clamp(this[at] + this[speed] * dt, -0.9, 0.9);
    }
  }
}
