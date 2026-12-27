// What both ways of drawing the arena share (docs/adr/0004-one-game-two-views.md), and the choice between them.
class View {
  constructor(arena) {
    this.arena = arena;
    this.camera = arena.cameras.main;
    this.drawings = {}; // by layer: each thing drawn there, and its { name: whatever draws it }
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
  drawingOf(layer, thing) { return this.drawings[layer].get(thing); }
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
