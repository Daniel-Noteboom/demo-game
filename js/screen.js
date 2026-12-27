// How finely the game is drawn. Everything is laid out on a screen of CFG.WIDTH by CFG.HEIGHT, but the picture has up to twice as many dots
// each way, to suit the window and the display, so text and art aren't blurred when they're blown up to fit.
const DOTS = Phaser.Math.Clamp(Math.ceil(Math.min(window.innerWidth / CFG.WIDTH, window.innerHeight / CFG.HEIGHT) * (window.devicePixelRatio || 1) * 2) / 2, 1, 2);

// Lays a scene out in the screen's own units. Call it first thing in create().
function layOut(scene) { scene.cameras.main.setOrigin(0).setZoom(DOTS); }

// Text is drawn as finely as everything else.
const { text: addText } = Phaser.GameObjects.GameObjectFactory.prototype;
Phaser.GameObjects.GameObjectFactory.prototype.text = function text(x, y, words, style) { return addText.call(this, x, y, words, { resolution: DOTS, ...style }); };
