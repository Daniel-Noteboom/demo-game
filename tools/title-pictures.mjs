// Takes the pictures behind the title screen from the game itself: you on your plate at the gong, in every view, look and character.
// Run it again when people, plants or the Cornucopia look different: node tools/title-pictures.mjs
import { mkdir, writeFile } from 'node:fs/promises';
import { openArena, close } from '../test/arena-page.mjs';

const WIDTH = 1440, HEIGHT = 960, QUALITY = 0.82;

// Runs in the page: the arena before anyone moves, without names or the HUD.
async function picture({ width, height, quality }) {
  const { game } = window, a = window.__arena, canvas = Object.assign(document.createElement('canvas'), { width, height }), ctx = canvas.getContext('2d');
  game.loop.stop();
  let t = game.loop.time;
  for (let i = 0; i < 3; i++) { t += 1000 / 60; game.headlessStep(t, 1000 / 60); }
  const { stage } = a.view;
  if (stage) { stage.draw(); ctx.drawImage(stage.renderer.domElement, 0, 0, width, height); } else {
    game.scene.getScene('hud').cameras.main.setVisible(false);
    a.cameras.main.resetFX();
    const hide = (o) => (o.type === 'Text' ? o.setVisible(false) : (o.list || []).forEach(hide));
    a.children.list.forEach(hide);
    const shot = new Promise((done) => { game.renderer.snapshot(done); });
    t += 1000 / 60; game.step(t, 1000 / 60);
    ctx.drawImage(await shot, 0, 0, width, height);
  }
  return canvas.toDataURL('image/webp', quality).split(',')[1];
}

const folder = new URL('../art/', import.meta.url);
await mkdir(folder, { recursive: true });
for (const [view, look] of [['2d', ''], ['3d', 'smooth'], ['3d', 'classic'], ['full', 'smooth'], ['full', 'classic']]) {
  await Promise.all(['boy', 'girl'].map(async (character) => {
    const { page } = await openArena('arena-1', { view, look, character, width: WIDTH, height: HEIGHT }), name = ['title', view, look, character].filter(Boolean).join('-');
    await writeFile(new URL(`${name}.webp`, folder), await page.evaluate(picture, { width: WIDTH, height: HEIGHT, quality: QUALITY }), 'base64');
    console.log(name);
    await page.close();
  }));
}
await close();
