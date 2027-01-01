// Shared UI pieces for menus and overlays (screen-space scenes, no camera scroll).
const UI = {
  font: 'Georgia, "Times New Roman", serif',
  title: 'Marcellus, Georgia, "Times New Roman", serif', // vendor/fonts, for the title screen
  sans: '"Trebuchet MS", "Segoe UI", sans-serif',
  gold: '#ffd166',
  cream: '#f2e6c9',
  muted: '#b9b2a0',
};

// Phaser redraws a text whenever its colour is set, even to the same one. This doesn't.
function recolor(text, color) { if (text.style.color !== color) text.setColor(color); }

function panel(scene, x, y, w, h, { alpha = 0.82, radius = 14, depth = 0 } = {}) {
  const g = scene.add.graphics().setDepth(depth);
  g.fillStyle(0x000000, 0.35).fillRoundedRect(x + 4, y + 6, w, h, radius);
  g.fillStyle(0x10140f, alpha).fillRoundedRect(x, y, w, h, radius);
  g.lineStyle(1.5, 0xc9a54a, 0.55).strokeRoundedRect(x, y, w, h, radius);
  return g;
}

function button(scene, x, y, label, onClick, { width = 260, height = 50, size = 22, primary = false, depth = 0 } = {}) {
  const c = scene.add.container(x, y).setDepth(depth);
  const bg = scene.add.graphics();
  let lit = primary;
  const draw = (hover) => {
    bg.clear();
    bg.fillStyle(lit ? 0x8a6416 : 0x1b2119, hover ? 1 : 0.92).fillRoundedRect(-width / 2, -height / 2, width, height, 10);
    bg.lineStyle(2, hover ? 0xffd166 : 0xc9a54a, hover ? 1 : 0.7).strokeRoundedRect(-width / 2, -height / 2, width, height, 10);
  };
  const text = scene.add.text(0, 0, label, { fontFamily: UI.sans, fontSize: `${size}px`, color: UI.cream, fontStyle: 'bold' }).setOrigin(0.5);
  c.add([bg, text]);
  c.setSize(width, height);
  c.setInteractive({ useHandCursor: true });
  c.on('pointerover', () => { draw(true); c.setScale(1.03); });
  c.on('pointerout', () => { draw(false); c.setScale(1); });
  c.on('pointerdown', () => { initAudio(); SFX.click(); onClick(); });
  c.label = text;
  c.light = (on) => { lit = on; draw(false); recolor(text, lit ? '#fff6dc' : UI.cream); };
  c.light(primary);
  return c;
}

// A keyboard key cap, for the instructions
function keyCap(scene, x, y, label, { w = 38, depth = 0 } = {}) {
  const g = scene.add.graphics().setDepth(depth);
  g.fillStyle(0x000000, 0.4).fillRoundedRect(x - w / 2 + 1, y - 17 + 3, w, 34, 6);
  g.fillStyle(0xe9e4d6, 1).fillRoundedRect(x - w / 2, y - 17, w, 32, 6);
  g.fillStyle(0xffffff, 1).fillRoundedRect(x - w / 2 + 3, y - 15, w - 6, 24, 5);
  const t = scene.add.text(x, y - 3, label, { fontFamily: UI.sans, fontSize: label.length > 2 ? '13px' : '17px', color: '#26221b', fontStyle: 'bold' }).setOrigin(0.5).setDepth(depth);
  return [g, t];
}

function mouseIcon(scene, x, y, { depth = 0, leftHighlight = true } = {}) {
  const g = scene.add.graphics().setDepth(depth);
  g.fillStyle(0xe9e4d6, 1).fillRoundedRect(x - 15, y - 22, 30, 44, 14);
  if (leftHighlight) g.fillStyle(0xffd166, 1).fillRoundedRect(x - 15, y - 22, 15, 18, { tl: 14, tr: 0, bl: 0, br: 0 });
  g.lineStyle(2, 0x26221b, 1).strokeRoundedRect(x - 15, y - 22, 30, 44, 14);
  g.lineBetween(x, y - 22, x, y - 4);
  g.lineBetween(x - 15, y - 4, x + 15, y - 4);
  return g;
}

// ----- words -----
const capital = (words) => words[0].toUpperCase() + words.slice(1);
// 2:30
function clockText(seconds) { return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`; }
// 1.25 is 25%
function harder(scale) { return `${Math.round((scale - 1) * 100)}%`; }
// 0.5 s, 0.75 s
function secondsText(seconds) { return `${Number(seconds.toFixed(2))} s`; }

function textStyle(size, center = false, color = UI.cream) {
  return { fontFamily: UI.sans, fontSize: `${size}px`, color, align: center ? 'center' : 'left', lineSpacing: 5 };
}
