// What the title screen, the guide and the pages before the Games are made of: the picture behind them, flat buttons, and blocks of words
// and pictures that lay themselves out down a page, so that a page is only a list of what it says (js/guide.js).

// ----- the picture of you on your plate, as you'd see it with what you have chosen -----
class Backdrop {
  constructor(scene, shade) {
    this.scene = scene;
    scene.add.image(0, 0, 'menuBg').setOrigin(0).setDepth(-3); // until the picture is here
    scene.add.image(0, 0, shade).setOrigin(0).setDepth(-1);
    this.show();
  }
  get key() { return ['title', ChosenView.id, ...(is3D() ? [ChosenLook.id] : []), ChosenCharacter.id].join('-'); }
  show() {
    const { scene, key } = this;
    if (scene.textures.exists(key)) { this.hang(key); return; }
    scene.load.image(key, `art/${key}.webp`); // taken from the game by tools/title-pictures.mjs
    scene.load.once(`filecomplete-image-${key}`, () => { if (key === this.key) this.hang(key); }); // you may have chosen another since
    scene.load.start();
  }
  hang(key) {
    const { scene, picture: before } = this;
    this.picture = scene.add.image(0, 0, key).setOrigin(0).setDepth(-2).setDisplaySize(CFG.WIDTH, CFG.HEIGHT);
    scene.tweens.add({ targets: this.picture, alpha: { from: 0, to: 1 }, duration: 250, onComplete: () => before && before.destroy() });
  }
}

// ----- buttons -----
// A part of the screen you can press. over() hears when the pointer comes and goes.
function pressable(scene, x, y, w, h, onClick, over = () => {}) {
  return scene.add.zone(x, y, w, h).setOrigin(0).setInteractive({ useHandCursor: true })
    .on('pointerover', () => over(true)).on('pointerout', () => over(false)).on('pointerdown', () => { initAudio(); SFX.click(); onClick(); });
}
// A flat button with its top left corner at x, y, as wide as its words unless told. Lit, it is the one that is chosen, or the one to press next.
function flatButton(scene, x, y, words, onClick, { lit = false, width = 0, height = 42, size = 15, pad = 13 } = {}) {
  const label = scene.add.text(0, 0, words, { ...textStyle(size, false, lit ? '#1c1a10' : UI.cream), fontStyle: 'bold' });
  const wide = width || Math.ceil(label.width) + 2 * pad, plain = lit ? 0xffd166 : 0x2a3329, back = scene.add.rectangle(0, 0, wide, height, plain).setOrigin(0);
  label.setPosition(wide / 2, height / 2).setOrigin(0.5);
  const zone = pressable(scene, 0, 0, wide, height, onClick, (over) => back.setFillStyle(!over ? plain : lit ? 0xffdf94 : 0x3d4a3b));
  return Object.assign(scene.add.container(x, y, [back, label, zone]).setSize(wide, height), { label, press: () => zone.emit('pointerdown') });
}
// What a choice (js/settings.js) offers, in words.
const optionsOf = (choice) => Object.fromEntries(Object.entries(choice.options).map(([id, { label }]) => [id, capital(label)]));
// Options side by side, with the chosen one lit. options: { id: words }
function segments(scene, x, y, options, chosen, pick, look = {}) {
  let at = x;
  return Object.entries(options).map(([id, words]) => {
    const option = flatButton(scene, at, y, words, () => { if (id !== chosen) pick(id); }, { ...look, lit: id === chosen });
    at += option.width;
    return option;
  });
}
// Words you can press, with no button round them. Returns what it is made of.
function wordButton(scene, x, y, words, onClick, { size = 25, color = UI.cream, width = 200, height = 44 } = {}) {
  const text = scene.add.text(x, y, words, { fontFamily: UI.title, fontSize: `${size}px`, color }).setOrigin(0, 0.5);
  return [text, pressable(scene, x, y - height / 2, width, height, onClick, (over) => text.setX(x + (over ? 6 : 0)))];
}

// ----- the frame of a page: where you can go at the left, the page at the right, and what's next along the bottom -----
// top: where its words start under a title, and tabbed: where they do under tabs too.
const PAGE = { x: 236, width: 690, top: 92, tabbed: 138, bottom: 546, left: 40 };
// places: { id: words }, with the current one lit. Returns everything it drew.
function pageFrame(scene, heading, places, current, go) {
  const made = [scene.add.text(PAGE.left, 30, heading, { fontFamily: UI.title, fontSize: '20px', color: UI.muted })];
  Object.entries(places).forEach(([id, words], i) => made.push(...wordButton(scene, PAGE.left, 104 + i * 46, words, () => { if (id !== current) go(id); }, { size: 20, color: id === current ? UI.gold : UI.cream, width: PAGE.x - PAGE.left - 16 })));
  return made;
}
function pageTitle(scene, words) { return scene.add.text(PAGE.x, 20, words, { fontFamily: UI.title, fontSize: '38px', color: '#fff8e6' }); }

// ----- blocks -----
// A block is a function of the scene and a width that returns a container, with how tall it is as `tall`.
const boxed = (scene, parts, tall) => Object.assign(scene.add.container(0, 0, parts), { tall });
const wrapped = (size, color, width) => ({ ...textStyle(size, false, color), lineSpacing: 3, wordWrap: { width } });
const paragraph = (words, size, color) => (scene, width) => { const text = scene.add.text(0, 0, words, wrapped(size, color, width)); return boxed(scene, [text], text.height); };
// What a page is about, and something to remember from it.
const lead = (words) => paragraph(words, 16, '#d3d6c8');
const note = (words) => paragraph(words, 15, UI.gold);
// Something drawn by hand: draw(scene, width) returns its parts, placed from the block's top left corner.
const drawn = (tall, draw) => (scene, width) => boxed(scene, draw(scene, width), tall);

// What stands beside a row: a function of the scene that returns its parts, around 0, 0.
const icon = (key, { frame, size = 40, turn = 0, on } = {}) => (scene) => {
  const image = scene.add.image(0, 0, key, frame).setRotation(turn);
  return [...(on ? [scene.add.ellipse(0, 0, 52, 38, on)] : []), image.setScale(Math.min(2.5, size / Math.max(image.width, image.height)))];
};
const cap = (key) => (scene) => keyCap(scene, 0, 0, key, { w: key.length > 1 ? 52 : 38 });
const mouse = () => (scene) => [mouseIcon(scene, 0, 0)];
const figure = (words, size = 26) => (scene) => [scene.add.text(0, 0, words, { fontFamily: UI.title, fontSize: `${size}px`, color: UI.gold }).setOrigin(0.5)];

// Things and what there is to know about them: { art, name, aside, text }, each part optional, in one or more columns. One block a line.
// names: how wide a column to give the names, beside the words. Without it they stand above them.
function rows(items, { columns = 1, gutter = 60, size = 15, names = 0 } = {}) {
  const lines = [];
  for (let i = 0; i < items.length; i += columns) {
    lines.push((scene, width) => {
      const gap = 22, wide = (width - gap * (columns - 1)) / columns, cells = items.slice(i, i + columns).map((item) => rowCell(scene, item, wide, { gutter, size, names }));
      cells.forEach((cell, n) => cell.setX(n * (wide + gap)));
      return boxed(scene, cells, Math.max(...cells.map((cell) => cell.tall)));
    });
  }
  return lines;
}
function rowCell(scene, { art: beside, name, aside, text }, width, { gutter, size, names }) {
  const x = (beside ? gutter : 0) + names, parts = [];
  let y = 0;
  if (name) {
    const title = scene.add.text(x - names, 0, name, textStyle(17, false, UI.gold));
    parts.push(title);
    if (aside) parts.push(scene.add.text(x + title.width + 12, 2, aside, textStyle(15, false, UI.muted)));
    y = names ? 0 : title.height + 1;
  }
  if (text) { const words = scene.add.text(x, y + (names ? 1 : 0), text, wrapped(size, UI.cream, width - x)); parts.push(words); y += words.height; }
  const tall = Math.max(y, beside && name ? 40 : 0);
  if (beside) parts.push(scene.add.container(gutter / 2 - 6, tall / 2, beside(scene)));
  return boxed(scene, parts, tall);
}
// Two columns of blocks, the left one as wide as told.
const beside = (leftWidth, left, right) => (scene, width) => {
  const gap = 30, [a, b] = [[left, leftWidth], [right, width - leftWidth - gap]].map(([blocks, wide]) => stack(scene, blocks, wide, 14));
  b.setX(leftWidth + gap);
  return boxed(scene, [a, b], Math.max(a.tall, b.tall));
};
function stack(scene, blocks, width, gap) {
  let y = 0;
  const parts = blocks.flat().map((block) => { const part = block(scene, width).setY(y); y += part.tall + gap; return part; });
  return boxed(scene, parts, y - gap);
}

// Lays blocks out down a page from y, closer together when there is a lot to say. Returns them, with how much didn't fit as `over`.
function layBlocks(scene, blocks, y) {
  const parts = blocks.flat().map((block) => block(scene, PAGE.width)), tall = parts.reduce((sum, part) => sum + part.tall, 0), room = PAGE.bottom - y;
  const gap = clamp((room - tall) / Math.max(1, parts.length - 1), 4, 18);
  let at = y;
  parts.forEach((part) => { part.setPosition(PAGE.x, at); at += part.tall + gap; });
  return Object.assign(parts, { over: Math.max(0, Math.ceil(at - gap - PAGE.bottom)) });
}
