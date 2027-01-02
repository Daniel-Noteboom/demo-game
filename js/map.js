// The arena map: small in the corner of the HUD, full size while toggled open with M.
const MAP_SMALL = 148;
const MAP_LARGE = 376; // fits between the survival and day panels

// The terrain is painted once per arena, and again when a plot has changed it overnight.
function paintMap(scene, arena) {
  canvasTex(scene, 'map', MAP_LARGE, MAP_LARGE, (ctx) => {
    ctx.scale(MAP_LARGE / CFG.WORLD, MAP_LARGE / CFG.WORLD); // paint in world coordinates
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(scene.textures.get('ground').getSourceImage(), LAND.from, LAND.from);
    if (arena.lake) arena.lake.beams.forEach((b) => { const [from, to] = ['island', 'shore'].map((bank) => arena.bankAt(bank, b, 0)); ctx.strokeStyle = '#a07d50'; ctx.lineWidth = 24; ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(to.x, to.y); ctx.stroke(); });
    if (arena.dial) arena.beds.ponds.forEach((p) => { ellipse(ctx, p.x, p.y, p.rx, p.ry); ctx.fillStyle = '#3c87a0'; ctx.fill(); }); // where the pools are, full or not
    const dots = (spots, color, radius) => spots.forEach((s) => { ctx.fillStyle = color; circle(ctx, s.x, s.y, radius(s)); ctx.fill(); });
    arena.hills.forEach((hill) => { ctx.save(); ctx.translate(hill.x - hill.rx, hill.y - hill.ry); drawHill(ctx, hill, (at) => arena.riseAt(at)); ctx.restore(); });
    arena.crags.forEach((c) => { ellipse(ctx, c.x, c.y, c.rx, c.ry); ctx.fillStyle = '#a5a091'; ctx.fill(); ctx.strokeStyle = '#4f4b40'; ctx.lineWidth = 12; ctx.stroke(); });
    dots(arena.grass, '#9aab55', (g) => g.r);
    dots(arena.trees.filter((t) => t.canopy), '#24401f', (t) => t.r);
    dots(arena.trees.filter((t) => !t.canopy && !t.hurdle), '#8c877a', () => 20);
    dots(arena.trees.filter((t) => t.hurdle), '#c2b48e', () => 17);
    dots([arena.cave], '#332c24', (c) => c.r);
    dots([{ x: CENTER, y: CENTER }], '#e3b84a', () => 48);
  });
}

class ArenaMap extends Phaser.GameObjects.Container {
  constructor(scene, arena) {
    super(scene);
    scene.add.existing(this);
    this.arena = arena;

    this.frame = scene.add.graphics();
    this.terrain = scene.add.image(0, 0, this.paint()).setOrigin(0);
    if (!scene.textures.exists('mapFog')) scene.textures.createCanvas('mapFog', EXPLORE_COLS, EXPLORE_COLS);
    this.fog = scene.add.image(0, 0, 'mapFog').setOrigin(0);
    // Scaled to the map, so anything drawn here uses world coordinates. Cleared every frame.
    this.areas = scene.add.graphics();
    this.shelter = scene.add.graphics(); // a hut
    this.shelter.fillStyle(0x10140f, 1).fillTriangle(-14, 1, 14, 1, 0, -14).fillRect(-10, -1, 20, 13);
    this.shelter.fillStyle(0xffffff, 1).fillTriangle(-10, -1, 10, -1, 0, -11).fillRect(-7, -1, 14, 10);
    this.shelter.fillStyle(0x10140f, 1).fillRect(-2, 3, 4, 6);
    this.you = scene.add.graphics();
    this.you.fillStyle(0x10140f, 1).fillTriangle(17, 0, -10, -10, -10, 10);
    this.you.fillStyle(0xffd166, 1).fillTriangle(12, 0, -7, -6.5, -7, 6.5);
    this.caption = scene.add.text(0, 0, '', { fontFamily: UI.sans, fontSize: '13px', color: UI.cream, stroke: '#000', strokeThickness: 3, align: 'center' }).setOrigin(0.5, 0);
    this.labels = arena.landNames().map(({ biome, x, y }) => scene.add.text(0, 0, BIOMES[biome].label, { fontFamily: UI.font, fontSize: '15px', fontStyle: 'bold', color: UI.cream, stroke: '#000', strokeThickness: 4 }).setOrigin(0.5)
      .setPosition(x * (MAP_LARGE / CFG.WORLD), y * (MAP_LARGE / CFG.WORLD)).setData('biome', biome));
    this.add([this.frame, this.terrain, this.fog, this.areas, ...this.labels, this.shelter, this.you, this.caption]);
    this.setOpen(false);
  }

  // The terrain, as it is today.
  paint() {
    this.relaid = this.arena.relaid;
    paintMap(this.scene, this.arena);
    return 'map';
  }

  toggle() { this.setOpen(!this.open); }

  setOpen(open) {
    this.open = open;
    const size = open ? MAP_LARGE : MAP_SMALL;
    this.unit = size / CFG.WORLD; // map pixels per world pixel
    if (open) this.setPosition(315, 62);
    else this.setPosition(CFG.WIDTH - size - 16, CFG.HEIGHT - size - 40);
    this.terrain.setDisplaySize(size, size);
    this.areas.setScale(this.unit);
    this.shelter.setScale(open ? 1 : 0.7);
    this.you.setScale(open ? 1 : 0.7);
    this.caption.setPosition(size / 2, size + 5).setVisible(open);
    this.fog.setDisplaySize(size, size);
    this.frame.clear();
    this.frame.fillStyle(0x0c100b, 0.85).fillRoundedRect(-6, -6, size + 12, size + (open ? 50 : 12), 8);
    this.frame.lineStyle(1.5, 0xc9a54a, 0.6).strokeRoundedRect(-6, -6, size + 12, size + (open ? 50 : 12), 8);
  }

  // Put a marker at a spot in the arena.
  place(marker, spot) { marker.setPosition(spot.x * this.unit, spot.y * this.unit); }

  // Dark where you haven't been, and tinted where you've seen ground taken.
  drawFog() {
    const { explored, zones } = this.arena, tex = this.scene.textures.get('mapFog'), ctx = tex.getContext();
    const image = ctx.createImageData(EXPLORE_COLS, EXPLORE_COLS), size = CFG.EXPLORE_CELL;
    explored.forEach((state, i) => {
      if (state === SEEN) return;
      const at = { x: ((i % EXPLORE_COLS) + 0.5) * size, y: (Math.floor(i / EXPLORE_COLS) + 0.5) * size };
      const zone = state === CLOSED && zones.length && this.arena.zoneAt(at);
      const color = Phaser.Display.Color.IntegerToRGB(zone ? HAZARDS[zone.kind].edge : 0x12160f);
      image.data.set([color.r, color.g, color.b, zone ? 165 : 255], i * 4);
    });
    ctx.putImageData(image, 0, 0);
    tex.refresh();
  }

  // Yours: snares, mines, fire. And what you've found: the cave and the unopened cache.
  drawSpots() {
    const { cave, cache, snares, mines, fire, player, hoard } = this.arena, spot = (o, color, r) => this.areas.fillStyle(0x10140f, 1).fillCircle(o.x, o.y, r + 7).fillStyle(color, 1).fillCircle(o.x, o.y, r);
    if (this.open && this.arena.hasSeen(cave)) spot(cave, 0xb9b2a0, 20);
    if (this.open && !cache.open && this.arena.hasSeen(cache)) spot(cache, 0xffd166, 20);
    if (this.open && hoard.known && hoard.goods.length) spot(hoard, 0xc98a4b, 20);
    snares.filter((s) => s.owner === player).forEach((s) => spot(s, 0xe0cf98, 14));
    mines.filter((m) => m.owner === player).forEach((m) => spot(m, 0xe5484d, 14));
    if (fire) spot(fire, 0xff8a3c, 20);
  }

  // What you have seen the bell bring to each side of the arena, along the jungle's edge (js/hours.js).
  drawHours() {
    if (!this.open) return;
    this.arena.hoursKnown().forEach(({ wedge, kind }) => {
      const middle = wedge * WEDGE_ANGLE, half = WEDGE_ANGLE / 2 - 0.06;
      [[46, 0x10140f], [30, kind ? HAZARDS[kind].edge : 0x9fdc8a]].forEach(([wide, color]) => this.areas.lineStyle(wide, color, 1).beginPath().arc(CENTER, CENTER, CFG.CLOSE_MID, middle - half, middle + half).strokePath());
    });
  }

  // People and smoke you made out from a crag or through binoculars, where you last saw them, fading as that gets older.
  drawSightings() {
    const { sightings, time } = this.arena;
    sightings.forEach(({ x, y, at, smoke }) => {
      const fresh = 1 - (time.now - at) / CFG.SIGHTING_MS;
      if (fresh <= 0) return;
      this.areas.fillStyle(0x10140f, fresh).fillCircle(x, y, 27);
      if (smoke) this.areas.fillStyle(0xd8d4cc, fresh).fillCircle(x, y, 20).fillCircle(x + 14, y - 22, 14).fillCircle(x + 24, y - 40, 9);
      else this.areas.fillStyle(0xff5a4f, fresh).fillCircle(x, y, 20);
    });
  }

  refresh() {
    const { player, shelter, known, exploreCount } = this.arena;
    this.areas.clear();
    if (this.relaid !== this.arena.relaid) { this.terrain.setTexture(this.paint()); this.setOpen(this.open); }
    if (exploreCount !== this.fogDrawn) { this.fogDrawn = exploreCount; this.drawFog(); }
    this.labels.forEach((label) => label.setVisible(this.open && known.has(`biome-${label.getData('biome')}`)));
    this.drawHours();
    this.drawSpots();
    this.drawSightings();
    this.place(this.you, player);
    this.you.setRotation(player.rotation);
    this.shelter.setVisible(!!shelter);
    if (shelter) this.place(this.shelter, shelter);
    const hours = this.arena.hoursKnown().map(({ kind }) => (kind ? HAZARDS[kind].label.toLowerCase() : 'nothing'));
    this.caption.setText([hours.length && `Arcs: the bell brings ${hours.join(', ')}`, shelter && 'Hut: shelter', this.arena.hasSeen(this.arena.cave) && 'Grey: cave', this.arena.hasSeen(this.arena.cache) && 'Yellow: supplies', this.arena.hoard.known && this.arena.hoard.goods.length && `Brown: ${this.arena.hoardName()}`, this.arena.crags.some((c) => this.arena.hasSeen(c)) && 'Ringed: crags', this.arena.sightings.size && 'Red: people you made out', 'Dark: unexplored', this.arena.stillToMeet() && `${this.arena.partner.info.name}: ${this.arena.meetingPlace()} pond`].filter(Boolean).reduce((lines, note, i, all) => lines + (i ? (i === Math.ceil(all.length / 2) && all.length > 4 ? '\n' : '   ·   ') : '') + note, ''));
    this.caption.setScale(Math.min(1, MAP_LARGE / this.caption.width));
  }
}
