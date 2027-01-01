// The pack along the bottom of the screen, and the crafting panel (C). Both only read the arena's state.
const SLOT_SIZE = 44, SLOT_GAP = 6;
const ICON_FIT = 30; // longest side of an item's icon

function fitIcon(image, texture, size = ICON_FIT) {
  image.setTexture(texture);
  return image.setScale(Math.min(1.4, size / Math.max(image.width, image.height))).setRotation(image.width > 32 ? -0.6 : 0);
}

class PackBar {
  constructor(scene, arena) {
    this.arena = arena;
    const width = CFG.PACK_SLOTS * (SLOT_SIZE + SLOT_GAP) - SLOT_GAP;
    const x0 = (CFG.WIDTH - width) / 2, y = CFG.HEIGHT - 56;
    this.back = scene.add.graphics();
    this.slots = Array.from({ length: CFG.PACK_SLOTS }, (_, i) => {
      const x = x0 + i * (SLOT_SIZE + SLOT_GAP);
      this.back.fillStyle(0x0c100b, 0.72).fillRoundedRect(x, y, SLOT_SIZE, SLOT_SIZE, 8);
      this.back.lineStyle(1.5, 0xc9a54a, 0.5).strokeRoundedRect(x, y, SLOT_SIZE, SLOT_SIZE, 8);
      const text = (dx, dy, color, size) => scene.add.text(x + dx, y + dy, '', { fontFamily: UI.sans, fontSize: `${size}px`, fontStyle: 'bold', color, stroke: '#000', strokeThickness: 3 });
      return {
        icon: scene.add.image(x + SLOT_SIZE / 2, y + SLOT_SIZE / 2, 'wood').setVisible(false),
        key: text(4, 2, UI.muted, 11).setText(String(i + 1)),
        count: text(SLOT_SIZE - 3, SLOT_SIZE - 2, UI.cream, 13).setOrigin(1, 1),
      };
    });
    this.cloak = scene.add.text(x0 + width + 10, y + SLOT_SIZE / 2, '', { fontFamily: UI.sans, fontSize: '12px', color: UI.muted, stroke: '#000', strokeThickness: 3 }).setOrigin(0, 0.5);
  }

  refresh() {
    const { player, craftOpen } = this.arena;
    this.back.setAlpha(craftOpen ? 0.5 : 1);
    this.slots.forEach(({ icon, key, count }, i) => {
      const slot = player.pack.slots[i], empty = slot && slot.kind === 'water' && !slot.full;
      icon.setVisible(!!slot);
      if (slot) fitIcon(icon, slot.kind).setAlpha(empty ? 0.4 : craftOpen ? 0.6 : 1);
      key.setAlpha(craftOpen ? 0.3 : 1);
      count.setText(empty ? 'empty' : slot && slot.n > 1 ? String(slot.n) : '').setScale(empty ? 0.77 : 1);
    });
    this.cloak.setText(player.cloak ? 'Wearing\na cloak' : '');
  }
}

class CraftPanel extends Phaser.GameObjects.Container {
  constructor(scene, arena) {
    super(scene, 12, 205);
    scene.add.existing(this);
    this.arena = arena;
    const recipes = [SHELTER_RECIPE, ...RECIPES.map((recipe, i) => ({ ...recipe, key: RECIPE_KEYS[i] }))];
    const width = 318, row = 26, height = 40 + recipes.length * row;
    const g = scene.add.graphics();
    g.fillStyle(0x0c100b, 0.88).fillRoundedRect(0, 0, width, height, 12);
    g.lineStyle(1.5, 0xc9a54a, 0.6).strokeRoundedRect(0, 0, width, height, 12);
    const text = (x, y, size, color, label = '') => scene.add.text(x, y, label, { fontFamily: UI.sans, fontSize: `${size}px`, color });
    this.add([g, text(14, 9, 15, UI.gold, 'Craft').setFontStyle('bold'), text(width - 12, 11, 12, UI.muted, 'hold B, or press a key  ·  C to close').setOrigin(1, 0)]);
    this.rows = recipes.map((recipe, i) => {
      const y = 36 + i * row;
      const parts = {
        recipe,
        name: text(14, y, 13, UI.cream, `${recipe.key}  ${recipe.label}`).setFontStyle('bold'),
        blurb: text(27, y + 14, 10, UI.muted, recipe.atFire ? `at a fire · ${recipe.blurb}` : recipe.blurb),
        cost: Object.entries(recipe.cost).map(([kind, n], j) => {
          const x = width - 50 - j * 48;
          return { kind, n, icon: fitIcon(scene.add.image(x, y + 11, kind), kind, 18), have: text(x + 11, y + 4, 12, UI.cream) };
        }),
      };
      this.add([parts.name, parts.blurb, ...parts.cost.flatMap((c) => [c.icon, c.have])]);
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
