const TRUNK_SIDE = 14; // how far from the middle of a trunk a climber holds on, in px
const SCRAMBLE_MS = 350, LEAP_MS = 320; // the least time shown going all the way up a tree, and down

// What both ways of drawing the arena share (docs/adr/0004-one-game-two-views.md), and the choice between them.
class View {
  constructor(arena) {
    this.arena = arena;
    this.camera = arena.cameras.main;
    this.drawings = {}; // by layer: each thing drawn there, and its { name: whatever draws it }
    this.perches = new WeakMap(); // whoever is off the ground: see perchOf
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

  // Where to draw a tribute: { x, y, rotation, height, climbing }. The rules leave a climber standing by the tree, so here they go to the trunk,
  // up it hand over hand, and leap down again. height runs from 0 on the ground to 1 in the branches.
  moveOnTree(t, dt) {
    const { arena } = this, tree = arena.treeOf(t), to = arena.heightUp(t), was = this.perches.get(t);
    if (!tree && !was) return;
    const from = was ? was.height : 0, height = to > from ? Math.min(to, from + (dt * 1000) / SCRAMBLE_MS) : Math.max(to, from - (dt * 1000) / LEAP_MS);
    if (!tree && !height) { this.perches.delete(t); return; }
    const at = tree || was.tree, side = Phaser.Math.Angle.Between(at.x, at.y, t.x, t.y), climbing = !!tree && height < 1;
    const hold = tree ? Math.min(1, height * 6) : height; // they step up to the trunk, and leap clear of it
    const mix = (a, b) => a + (b - a) * hold;
    this.perches.set(t, { tree: at, height, climbing, x: mix(t.x, at.x + Math.cos(side) * TRUNK_SIDE), y: mix(t.y, at.y + Math.sin(side) * TRUNK_SIDE), rotation: climbing ? side + Math.PI : t.rotation });
  }
  perchOf(t) { return this.perches.get(t) || { x: t.x, y: t.y, rotation: t.rotation, height: 0, climbing: false }; }

  // What everyone in the arena knows of a rival from the scores before the Games. It shows over those you can recognise.
  makeLabel({ info }, size) {
    return this.arena.add.text(0, 0, `${info.name}\nDistrict ${info.district} · Score ${info.score}`, { fontFamily: UI.sans, fontSize: `${size}px`, color: '#ffffff', stroke: '#000', strokeThickness: size / 4, align: 'center' }).setOrigin(0.5, 1);
  }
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
  layerOf(who) { return who.isAnimal ? 'animals' : 'people'; }
}

// 2D or 3D, as chosen in the menu and remembered in this browser. ?view=3d chooses for one visit.
const Look = {
  KEY: 'arena-view',
  get is3D() {
    try { return (params.get('view') || localStorage.getItem(this.KEY)) === '3d'; } catch (e) { return false; }
  },
  choose(is3D) {
    params.delete('view');
    try { localStorage.setItem(this.KEY, is3D ? '3d' : '2d'); } catch (e) { /* private window: it lasts until you leave */ params.set('view', is3D ? '3d' : '2d'); }
  },
  // three.js is large, so only those who play in 3D fetch it.
  preload(scene) { if (this.is3D && !window.THREE) scene.load.script('three', 'vendor/three.min.js'); },
  createView(arena) {
    if (this.is3D) {
      try { return new View3D(arena); } catch (e) {
        console.error(e);
        arena.log('3D could not start in this browser, so this is the 2D version.');
      }
    }
    return new View2D(arena);
  },
};
