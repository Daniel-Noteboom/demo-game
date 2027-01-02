// The pack along the bottom of the screen, and the crafting panel (C). Both only read the arena's state.
const SLOT = { w: 57, h: 68, gap: 5, strip: 16 };

function fitIcon(image, texture, size = 30) {
  image.setTexture(texture);
  return image.setScale(Math.min(1.4, size / Math.max(image.width, image.height))).setRotation(image.width > 32 ? -0.6 : 0);
}

// What one of these does for you, in a word or a number with the sign of what it changes: { sort, icon, text }.
function effectOf(kind, healing = 1) {
  if (WEAPONS[kind]) return { sort: 'weapon', icon: 'ic_hit', text: String(WEAPONS[kind].damage) };
  const { sort, does = '' } = ITEMS[kind], heals = { bandage: CFG.BANDAGE_HEAL, salve: CFG.SALVE_HEAL }[kind];
  if (sort === 'food') return { sort, icon: 'ic_food', text: `+${CFG.FOOD_VALUE[kind]}` };
  if (sort === 'water') return { sort, icon: 'ic_water', text: `+${CFG.BOTTLE_VALUE}` };
  if (heals) return { sort, icon: 'ic_heart', text: `+${heals * healing}` };
  return { sort, icon: null, text: does };
}

// One box: its key and how many at the top, a picture, a name, and along the bottom what it does.
class PackSlot {
  constructor(scene, x, y, key) {
    Object.assign(this, { x, y, drawn: null });
    const text = (dx, dy, color, size) => scene.add.text(x + dx, y + dy, '', { fontFamily: UI.sans, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#000', strokeThickness: 3 });
    this.box = scene.add.graphics();
    this.icon = scene.add.image(x + SLOT.w / 2, y + 25, 'wood').setVisible(false);
    this.key = text(5, 2, UI.gold, 12).setText(key);
    this.count = text(SLOT.w - 4, 2, UI.cream, 13).setOrigin(1, 0);
    this.name = text(SLOT.w / 2, SLOT.h - SLOT.strip - 7, UI.cream, 10).setOrigin(0.5);
    this.sign = scene.add.image(0, y + SLOT.h - SLOT.strip / 2, 'ic_hit').setScale(0.5).setVisible(false);
    this.effect = text(0, SLOT.h - SLOT.strip / 2, '#ffffff', 11).setOrigin(0.5);
  }

  // Redrawn only when what it shows has changed.
  show(slot, healing) {
    const empty = !!slot && slot.kind === 'water' && !slot.full, state = slot ? `${slot.kind} ${slot.n} ${empty} ${healing}` : 'none';
    if (state === this.drawn) return;
    this.drawn = state;
    const { x, y, box, icon, name, sign, effect } = this, { w, h, strip } = SLOT, middle = x + w / 2;
    const does = !slot ? { icon: null, text: '' } : empty ? { sort: 'water', icon: null, text: 'Empty' } : effectOf(slot.kind, healing), color = slot ? SORTS[does.sort] : 0xc9a54a;
    box.clear().fillStyle(0x0c100b, slot ? 0.82 : 0.5).fillRoundedRect(x, y, w, h, 8);
    if (slot) {
      box.fillStyle(color, 0.2).fillRoundedRect(x, y, w, h - strip, { tl: 8, tr: 8, bl: 0, br: 0 });
      box.fillStyle(color, 0.45).fillRoundedRect(x, y + h - strip, w, strip, { tl: 0, tr: 0, bl: 8, br: 8 });
    }
    box.lineStyle(1.5, color, slot ? 0.9 : 0.35).strokeRoundedRect(x, y, w, h, 8);
    icon.setVisible(!!slot).setAlpha(empty ? 0.4 : 1);
    if (slot) fitIcon(icon, slot.kind, 34);
    this.count.setText(slot && slot.n > 1 ? `×${slot.n}` : '');
    const fit = (text, label, room) => { text.setText(label).setScale(1); text.setScale(Math.min(1, room / text.width)); };
    fit(name, slot ? (ITEMS[slot.kind] || {}).short || labelOf(slot.kind) : '', w - 4);
    fit(effect, does.text, w - 6);
    sign.setVisible(!!does.icon);
    if (does.icon) sign.setTexture(does.icon).setX(middle - effect.width / 2 - 1);
    effect.setX(middle + (does.icon ? 7 : 0));
  }
}

class PackBar {
  constructor(scene, arena) {
    this.arena = arena;
    const step = SLOT.w + SLOT.gap, width = CFG.PACK_SLOTS * step - SLOT.gap, x0 = (CFG.WIDTH - width) / 2, y = CFG.HEIGHT - 12 - SLOT.h;
    this.slots = Array.from({ length: CFG.PACK_SLOTS }, (_, i) => new PackSlot(scene, x0 + i * step, y, String(i + 1)));
    this.cloak = scene.add.text(x0 + width + 10, y + SLOT.h / 2, '', { fontFamily: UI.sans, fontSize: '12px', color: UI.muted, stroke: '#000', strokeThickness: 3 }).setOrigin(0, 0.5);
    this.faded = false;
  }

  refresh() {
    const { player } = this.arena, crafts = this.arena.craftOpen && !this.arena.dropping(), healing = this.arena.knows(player, 'healing') ? 2 : 1;
    this.slots.forEach((box, i) => box.show(player.pack.slots[i], healing));
    if (crafts !== this.faded) this.slots.forEach(({ key }) => key.setAlpha(crafts ? 0.3 : 1)); // the numbers now pick what to make
    this.faded = crafts;
    this.cloak.setText(player.cloak ? 'Wearing\na cloak' : '');
  }
}

class CraftPanel extends Phaser.GameObjects.Container {
  constructor(scene, arena) {
    super(scene, 12, 205);
    scene.add.existing(this);
    this.arena = arena;
    const recipes = [SHELTER_RECIPE, ...RECIPES.map((recipe, i) => ({ ...recipe, key: RECIPE_KEYS[i] }))];
    const width = 318, row = 24, height = 38 + recipes.length * row; // ends just above the pack
    const g = scene.add.graphics();
    g.fillStyle(0x0c100b, 0.88).fillRoundedRect(0, 0, width, height, 12);
    g.lineStyle(1.5, 0xc9a54a, 0.6).strokeRoundedRect(0, 0, width, height, 12);
    const text = (x, y, size, color, label = '') => scene.add.text(x, y, label, { fontFamily: UI.sans, fontSize: `${size}px`, color });
    this.add([g, text(14, 9, 15, UI.gold, 'Craft').setFontStyle('bold'), text(width - 12, 11, 12, UI.muted, 'hold B, or press a key  ·  C to close').setOrigin(1, 0)]);
    this.rows = recipes.map((recipe, i) => {
      const y = 36 + i * row;
      const parts = {
        recipe,
        name: text(40, y, 13, UI.cream, recipe.label).setFontStyle('bold'),
        key: text(8, y + 4, 12, UI.gold, String(recipe.key)).setFontStyle('bold'),
        picture: fitIcon(scene.add.image(28, y + 12, recipe.id), recipe.id, 20),
        blurb: text(40, y + 14, 10, UI.muted, recipe.atFire ? `at a fire · ${recipe.blurb}` : recipe.blurb),
        cost: Object.entries(recipe.cost).map(([kind, n], j) => {
          const x = width - 50 - j * 48;
          return { kind, n, icon: fitIcon(scene.add.image(x, y + 11, kind), kind, 18), have: text(x + 11, y + 4, 12, UI.cream) };
        }),
      };
      this.add([parts.key, parts.picture, parts.name, parts.blurb, ...parts.cost.flatMap((c) => [c.icon, c.have])]);
      return parts;
    });
  }

  refresh() {
    const { arena } = this, { pack } = arena.player;
    this.setVisible(arena.craftOpen && !arena.over);
    if (!this.visible) return;
    this.rows.forEach(({ recipe, name, blurb, cost }) => {
      const ready = !arena.craftBlock(recipe);
      name.setColor(ready ? '#9fd68a' : UI.cream).setAlpha(ready ? 1 : 0.65);
      blurb.setAlpha(ready ? 1 : 0.65);
      cost.forEach(({ kind, n, have }) => {
        const held = pack.count(kind);
        have.setText(`${Math.min(held, 9)}/${n}`).setColor(held >= n ? '#9fd68a' : '#d9a35a');
      });
    });
  }
}
