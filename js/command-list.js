// Every command, listed down the left side of the screen while you play, if you turn Commands on in the menu. The craft, map and pause keys
// are always named in the corner. What would help right now is js/hints.js's business.
const Commands = new Choice('Commands', { param: 'commands', key: 'arena-commands', options: { on: { label: 'on' }, off: { label: 'off' } }, usual: 'off' });

// [key, what it does, or a function of the arena]. A view's controls add their own: see js/controls.js.
const COMMANDS = [
  ['WASD', 'Move'],
  ['Space', 'Roll'],
  ['Hold Space', 'Run'],
  ['Hold Shift', 'Sneak'],
  ['V', 'Jump'],
  ['H', 'Lie down, get up'],
  ['R', 'Climb'],
  ['Click', 'Strike'],
  ['Hold click', 'Lock on, charge'],
  ['Right click, X', 'Guard'],
  ['Guard + click', 'Thrust'],
  ['Q', (arena) => arena.stats(arena.player).move.label], // the heavy move of whatever is in your hands, such as a spear's throw
  ['E', 'Pick up, gather, drink'],
  ['Hold F', 'Bind a wound'],
  ['Hold B', 'Build a shelter'],
  ['T', 'Ally, share, part'],
  [`1-${CFG.PACK_SLOTS}`, 'Use from your pack'],
  [`G + 1-${CFG.PACK_SLOTS}`, 'Drop from your pack'],
  ['Z', 'Sleep, at night'],
];

class CommandList extends Phaser.GameObjects.Container {
  static X = 12;
  static Y = 206; // between your wounds and the log
  static WIDTH = 226;
  static ROW = 14.5;
  // Where it is on the screen, as [x, y, width, height], or null while it isn't.
  static box({ over, craftOpen, view }) { // the crafting panel takes its place
    return Commands.id === 'on' && !over && !craftOpen ? [this.X, this.Y, this.WIDTH, 12 + (COMMANDS.length + view.controls.commands.length) * this.ROW] : null;
  }

  constructor(scene, arena) {
    super(scene, CommandList.X, CommandList.Y);
    scene.add.existing(this);
    this.arena = arena;
    const { WIDTH, ROW } = CommandList, commands = [...COMMANDS, ...arena.view.controls.commands];
    const text = (x, i, color) => scene.add.text(x, 6 + (i + 0.5) * ROW, '', { fontFamily: UI.sans, fontSize: '12px', color }).setOrigin(0, 0.5);
    this.add(scene.add.graphics().fillStyle(0x0c100b, 0.82).fillRoundedRect(0, 0, WIDTH, 12 + commands.length * ROW, 12));
    this.rows = commands.map(([key, does], i) => {
      const row = { does, label: text(104, i, UI.cream) };
      this.add([text(12, i, UI.gold).setText(key), row.label]);
      return row;
    });
  }

  refresh() {
    const { arena } = this;
    this.setVisible(!!CommandList.box(arena));
    if (this.visible) this.rows.forEach(({ does, label }) => label.setText(typeof does === 'function' ? does(arena) : does));
  }
}
