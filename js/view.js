const POLES = 8; // in a shelter's roof
const TRUNK_SIDE = 14; // how far from the middle of a trunk a climber holds on, in px
const PERCH = 1.9, CRAG_HEIGHT = 1.5, HILL_HEIGHT = 2.1; // how high a climber sits in a tree, and how high the crags stand, in units of 32 px
const HIT_STOP = 0.075; // seconds a weapon stops in whoever it hits, for a solid blow
const SCRAMBLE_MS = 350, LEAP_MS = 320, BEAM_HEIGHT = 0.3; // the least time shown going all the way up a tree, and down

// What both ways of drawing the arena share (docs/adr/0004-one-game-two-views.md), and the choice between them.
// Each also has `controls`, from js/controls.js.
class View {
  constructor(arena) {
    this.arena = arena;
    this.camera = arena.cameras.main;
    this.drawings = {}; // by layer: each thing drawn there, and its { name: whatever draws it }
    this.figures = new WeakMap(); // where each tribute was last drawn: see moveFigure
    this.spots = new WeakMap(); // see placeOnPile
  }
  // Does it draw dusk, the dark and the weather itself? If not, the HUD lays them over the picture.
  get hasOwnLight() { return false; }

  // Draws every thing on a list: make() when it first appears, update() each frame, and gone once it leaves the list.
  draw(layer, things, make, update = () => {}) {
    const drawn = (this.drawings[layer] = this.drawings[layer] || new Map()), here = new Set(things);
    drawn.forEach((parts, thing) => {
      if (here.has(thing)) return;
      Object.values(parts).forEach((part) => this.remove(part));
      drawn.delete(thing);
    });
    here.forEach((thing) => {
      if (!drawn.has(thing)) drawn.set(thing, make(thing));
      update(drawn.get(thing), thing);
    });
  }
  // How far someone has started up, from 0 to 1, as they begin to stare at whoever they half saw.
  startle(t) { const k = (this.arena.time.now - t.stareUntil + CFG.STARE_MS) / 260; return k > 0 && k < 1 ? Math.sin(k * Math.PI) : 0; }
  drawingOf(layer, thing) { return this.drawings[layer].get(thing); }

  // How high the ground is, in units of 32 px.
  hillAt(point) { return this.arena.riseAt(point) * HILL_HEIGHT; }
  groundAt(point) { return this.arena.tierAt(point) * CRAG_HEIGHT + this.hillAt(point) + (!point.swims && this.arena.beamAt(point) ? BEAM_HEIGHT : 0); }

  // Where to draw a tribute: { x, y, rotation, lift, perched, climbing, leaping }. The rules leave a climber standing at the foot of the
  // tree or crag, so here they go to it and up it hand over hand. lift is how high they are, in units, and perched how far up a tree, from 0 to 1.
  moveFigure(t, dt) {
    const { arena } = this, tree = arena.treeOf(t), was = this.figures.get(t), climb = arena.climbOf(t), ground = this.groundAt(t);
    const now = { x: t.x, y: t.y, rotation: t.rotation, lift: ground, perched: 0, climbing: false, leaping: !!t.leap, tree: null, tilt: 0 };
    const beam = arena.onBeam(t);
    if (beam && !t.leap) { // out over the side they lean to; tilt is how far that is to their right
      const side = beam.bearing + Math.PI / 2;
      Object.assign(now, { x: t.x + Math.cos(side) * t.lean * 7, y: t.y + Math.sin(side) * t.lean * 7, tilt: t.lean * Math.sin(side - t.rotation) });
    }
    if (t.leap) now.lift = this.leapHeight(t.leap);
    else if (climb && climb.crag) {
      const { out, at } = arena.edgeOf(climb.crag, t), k = arena.heightUp(t), hold = Math.min(1, k * 6), face = at(TRUNK_SIDE);
      Object.assign(now, { x: t.x + (face.x - t.x) * hold, y: t.y + (face.y - t.y) * hold, rotation: Math.atan2(-out.y, -out.x), lift: ground + k * (CRAG_HEIGHT - 0.35), climbing: true });
    } else if (tree || (was && was.tree)) {
      const to = arena.heightUp(t), from = was ? was.perched : 0, perched = to > from ? Math.min(to, from + (dt * 1000) / SCRAMBLE_MS) : Math.max(to, from - (dt * 1000) / LEAP_MS);
      if (tree || perched) {
        const at = tree || was.tree, side = Phaser.Math.Angle.Between(at.x, at.y, t.x, t.y), climbing = !!tree && perched < 1;
        const hold = tree ? Math.min(1, perched * 6) : perched, mix = (a, b) => a + (b - a) * hold; // they step up to the trunk, and leap clear of it
        Object.assign(now, { tree: at, perched, climbing, lift: ground + perched * PERCH, x: mix(t.x, at.x + Math.cos(side) * TRUNK_SIDE), y: mix(t.y, at.y + Math.sin(side) * TRUNK_SIDE) });
        if (climbing) now.rotation = side + Math.PI;
      }
    }
    this.figures.set(t, now);
    return now;
  }
  // How far an animal is off the ground, in the middle of a jump.
  hopOf({ leap, x, y }) { return leap ? Math.max(0, this.leapHeight(leap) - this.groundAt({ x, y })) : 0; }
  leapHeight({ kind, from, to, at, ms }) {
    const k = clamp((this.arena.time.now - at) / ms, 0, 1), start = this.groundAt(from), end = this.groundAt(to);
    if (kind === 'mantle') return end - (from.swims ? BEAM_HEIGHT + SWIM_DEPTH : 0.35) * (1 - k);
    if (kind === 'lower') return start + (end - start) * clamp((k - 0.45) / 0.55, 0, 1); // over the edge first, then down
    return start + (end - start) * k * k + Math.sin(k * Math.PI) * (kind === 'jump' ? 0.9 : 0.3);
  }
  // How far someone is into a blow, for their Swing (js/strokes.js).
  blowPose(t) {
    const { arena } = this, left = t.windupUntil - arena.time.now;
    if (!t.windupUntil) return { stroke: null, drawn: 0 };
    // a quick blow of yours may still be held back, so only the rest are sure to land on time
    return { stroke: strokeFor(arena.blowOf(t), t.weapon), drawn: t.charging ? 1 : arena.windupDone(t), charge: arena.chargeOf(t), due: t.isPlayer && !arena.isHeavy(t) ? undefined : left / 1000 };
  }
  // What a blow that landed looks like: the angle it came along, where it met them, how heavy it was from 0 to about 2, and whether it cut.
  // `striker` is the Swing of whoever struck it, if they have one. It stops dead in what it hit for a moment, in the picture only.
  impactOf(t, src, hit, striker) {
    const angle = Phaser.Math.Angle.Between(src.x, src.y, t.x, t.y), stopped = !!(hit.parried || hit.blocked || hit.broken), close = dist(src, t) < CFG.PRESSED_RANGE;
    const weight = (hit.parried ? 0 : hit.graze ? 0.35 : hit.blocked ? 0.45 : hit.stagger || hit.ambush || hit.riposte || hit.broken ? 1.4 : 1) + (striker && !stopped ? striker.power * 0.5 : 0);
    if (striker && close) striker.meet(HIT_STOP * (0.4 + weight * 0.6), stopped);
    return { angle, stopped, weight, cuts: !stopped && !hit.graze && !!hit.wound, felt: src.isPlayer && close && !hit.graze, at: { x: t.x - Math.cos(angle) * 8, y: t.y - Math.sin(angle) * 8 } };
  }
  // The way a bolt of lightning takes, from the clouds down: for each step how high it is, from 1 to 0, and how far to either side, from -1 to 1.
  jagged(steps = 17) { return Array.from({ length: steps + 1 }, (_, i) => ({ up: 1 - i / steps, aside: i === steps ? 0 : Math.random() * 2 - 1 })); }
  // What the camera follows, seen from above: you, or ahead of you while you look through binoculars.
  lookingAt() {
    const p = this.arena.player, ahead = p.glassing ? CFG.BINOCULARS_AHEAD : 0;
    return { x: p.x + Math.cos(p.rotation) * ahead, y: p.y + Math.sin(p.rotation) * ahead };
  }
  // How wide the ground you search through binoculars is: { from, to } as angles, and how far it goes.
  searched(p) { return { from: p.rotation - CFG.BINOCULARS_ARC, to: p.rotation + CFG.BINOCULARS_ARC, r: CFG.BINOCULARS_RANGE * this.arena.clearness() }; }
  // Whether to ring someone: they're hidden, and only your binoculars show them.
  isPickedOut(t) { return !t.isPlayer && this.arena.isFound(t) && t.concealed; }
  // Does it show what binoculars do through their own lenses, instead of from above?
  get magnifies() { return false; }
  // The Careers' supplies: which drawing of the pile itself, or null if there is none...
  get pile() { const { goods, fire, ruined } = this.arena.hoard; return ruined && !fire ? 'pileBurnt' : goods.length || fire ? 'pile' : null; }
  // ...and where each thing lies round it: { x, y, turn }. It keeps its place while others are taken.
  placeOnPile(good) {
    const { hoard } = this.arena;
    if (!this.spots.has(good)) {
      const taken = new Set(hoard.goods.map((o) => this.spots.get(o)));
      let n = 0;
      while (taken.has(n)) n += 1;
      this.spots.set(good, n);
    }
    const n = this.spots.get(good), a = n * 2.4, r = 24 + (n % 3) * 6;
    return { x: hoard.x + Math.cos(a) * r, y: hoard.y + Math.sin(a) * r, turn: n * 1.3 };
  }
  // Who is caught under a net, and who is pinned by an arrow.
  heldBy(thing) { const { arena } = this; return [...arena.aliveTributes(), ...arena.aliveAnimals()].filter((who) => who.heldBy === thing && arena.isHeld(who)); }
  // The red light on a mine, there one moment and gone the next.
  get blinks() { return this.arena.time.now % 1000 < 350; }
  // A knife turns over in the air, and a net round.
  spinOf({ def, born }) { return def.item ? ((this.arena.time.now - born) / 1000) * (def.item === 'net' ? 7 : 26) : 0; }
  figureAt(who) { return this.figures.get(who) || { x: who.x, y: who.y, lift: this.groundAt(who) }; }

  // What everyone in the arena knows of a rival from the scores before the Games. It shows over those you can recognise.
  makeLabel(t, size) {
    return this.arena.add.text(0, 0, this.labelOf(t), { fontFamily: UI.sans, fontSize: `${size}px`, color: '#ffffff', stroke: '#000', strokeThickness: size / 4, align: 'center' }).setOrigin(0.5, 1);
  }
  // In the crowd of the Training Centre a name is enough, and nobody has a score yet. Whoever you watched there shows what they're good at from then on.
  labelOf(t) {
    const { info, index } = t, { indoors, prelude } = this.arena;
    return `${t.plays || info.name}${indoors ? '' : `\nDistrict ${info.district} · Score ${info.score}`}${SAW_YOU[t.sawYou] || ''}${prelude.watched.includes(index) ? `\n${TALENTS[info.talent].label}` : ''}`;
  }
  relabel(t) { this.drawingOf('people', t).label.setText(this.labelOf(t)); } // you know more of them than before
  // Green for your ally and whoever promised to be, red for an enemy you made, gold for whoever owes you, and blue for whoever you owe.
  labelColor(t) { const { arena } = this, p = arena.player; return arena.isAlly(t) || (t.sworn && !t.grudge) ? '#9fd68a' : t.feud ? '#ff8a6b' : arena.owes(t, p) ? UI.gold : arena.owes(p, t) ? '#8fd0ff' : '#ffffff'; }
  // Hands someone's drawing over to their body, which draws from here on (see drawBodies). False if there is nothing to hand over.
  layToRest(who) {
    const drawn = this.drawings.people, parts = drawn && drawn.get(who), body = this.arena.bodies.find((b) => b.who === who);
    if (!parts || !body) return false;
    drawn.delete(who);
    (this.drawings.bodies = this.drawings.bodies || new Map()).set(body, this.fall(parts));
    return true;
  }
  // The hovercraft's visit: `away` is how far off it is, from 1 as it comes through 0 overhead to -1 as it goes, and `up` how far it has drawn them up.
  visitOf(body) {
    const k = this.arena.liftOf(body), ease = (part) => clamp(part, 0, 1) ** 2;
    return { away: ease(1 - k / 0.3) - ease((k - 0.75) / 0.25), up: ease((k - 0.35) / 0.4) };
  }
  // The texture with someone's face, for the screens. Each view shows them as it draws them.
  portrait(info) { return `${info.key}_portrait`; }
  // What is on screen now, names and all, as a small JPEG. Only good while a frame is being drawn.
  picture({ width, height, quality }) {
    const canvas = Object.assign(document.createElement('canvas'), { width, height }), ctx = canvas.getContext('2d'), { renderer } = this.arena.game;
    if (renderer.flush) renderer.flush();
    this.layers.forEach((layer) => ctx.drawImage(layer, 0, 0, width, height));
    return canvas.toDataURL('image/jpeg', quality);
  }
  get layers() { return [this.arena.game.canvas]; } // the canvases it draws on, from the bottom
  // You're somewhere else all at once, looking this way.
  cutTo(facing) { this.controls.face(facing); }
  // Gets ready to turn to the sky, for the fallen. Returns what turns it that share of the way, from 0 to 1. Null where there is no sky to see.
  lookUp() { return null; }
  layerOf(who) { return who.isAnimal ? 'animals' : 'people'; }
}

// Whether a rival's wind-up is drawn as a warning. Those who train in the hall are no threat to you.
const isThreat = (arena, t) => !!t.windupUntil && (!arena.indoors || t.aggro === arena.player);
// A rival's wind-up is drawn in the colour of the answer it needs: guard against red, parry or sidestep blue, dodge out of orange.
const blowColor = (t) => (!t.move ? 0xff5a4f : t.move.pierces || t.move.hooks ? 0x6fc8ff : 0xffa02e);
// A stab or a throw, not a swing.
const isThrust = (w) => !!w.thrown || w.arc < 0.5;

// The views to choose from, in the menu's order: ?view= and its name there, and how it starts. All but 2D need three.js.
const VIEWS = {
  '2d': { label: '2D', start: (arena) => new View2D(arena) },
  '3d': { label: '3D', start: (arena) => new View3D(arena, TiltedCamera) },
  full: { label: 'Full 3D', turnsWithMouse: true, start: (arena) => new View3D(arena, FollowCamera) },
};
const ChosenView = new Choice('View', { param: 'view', key: 'arena-view', options: VIEWS, usual: '2d' });
const is3D = () => ChosenView.id !== '2d';
// three.js is large, so only those who play in 3D fetch it, and what finishes the picture only for a style that needs it.
function preloadView(scene) {
  const files = [...(window.THREE ? [] : ['vendor/three.min.js']), ...(window.FINISH || !ChosenLook.chosen.finish ? [] : ['vendor/finish.min.js'])];
  if (is3D() && files.length) scene.load.scripts(files.join(), files); // one after the other, as the second needs the first
}
function createView(arena) {
  try { return ChosenView.chosen.start(arena); } catch (e) {
    if (!is3D()) throw e;
    console.error(e);
    arena.log('3D could not start in this browser, so this is the 2D version.');
    return VIEWS['2d'].start(arena);
  }
}
