// The big screen over the stage at the victor's interview: pictures of your Games, faces, a number, or the seal of the Games while there is
// nothing to show. It draws on a canvas of its own, which each studio hangs up in its own way (js/studio2d.js, js/studio3d.js).
class StudioScreen {
  static SIZE = [720, 480];
  // face(info) is a picture of somebody, as the view you played in draws them.
  constructor(face) {
    const [width, height] = StudioScreen.SIZE;
    Object.assign(this, { face, canvas: Object.assign(document.createElement('canvas'), { width, height }), shown: {}, age: 0, lit: -1 });
    this.ctx = this.canvas.getContext('2d');
    this.draw();
  }
  // still: { picture }, one of the story's. faces: who, as infos. big: a number or so, with `about` beneath it. All may have a caption.
  show(what = {}) {
    this.shown = { ...what };
    Object.assign(this, { age: 0, lit: -1 });
    if (!what.still) return;
    const image = new Image(), { shown } = this;
    image.onload = () => { shown.image = image; };
    image.src = what.still.picture;
  }
  // Picks out one of the faces, and then the next.
  light(i) { this.lit = i; }

  update(dt) { this.age += dt; this.draw(); }
  draw() {
    const { ctx, age, shown: { image, faces, big, about, caption } } = this, [w, h] = StudioScreen.SIZE;
    ctx.globalAlpha = 1;
    ctx.fillStyle = radial(ctx, w / 2, h * 0.45, 20, w * 0.62, [[0, '#2b3f7c'], [1, '#0a0f26']]);
    ctx.fillRect(0, 0, w, h);
    ctx.globalAlpha = clamp(age / 0.5, 0, 1); // what is new comes up out of the dark
    if (image) this.drawStill(image);
    else if (faces) this.drawFaces(faces);
    else if (big) { this.write(big, w / 2, h * 0.43, 210, UI.gold); this.write(about, w / 2, h * 0.73, 34, UI.cream); }
    else this.drawSeal();
    if (caption) {
      ctx.fillStyle = 'rgba(8, 10, 24, 0.72)';
      ctx.fillRect(0, h - 66, w, 44);
      ctx.fillStyle = UI.gold;
      ctx.fillRect(0, h - 66, 10, 44);
      this.write(caption, 28, h - 43, 26, UI.cream, 'left');
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(0, 0, 0, 0.13)';
    for (let y = Math.floor(age * 12) % 4; y < h; y += 4) ctx.fillRect(0, y, w, 1.5);
  }
  write(words, x, y, size, color, align = 'center') {
    Object.assign(this.ctx, { font: `${size}px ${UI.title}`, fillStyle: color, textAlign: align, textBaseline: 'middle' });
    this.ctx.fillText(words, x, y);
  }
  // Slowly closer, as they do when it's a sad one.
  drawStill(image) {
    const [w, h] = StudioScreen.SIZE, close = 1.02 + 0.16 * Math.min(1, this.age / 14);
    this.ctx.drawImage(image, (w - w * close) / 2, (h - h * close) * 0.45, w * close, h * close);
  }
  drawFaces(faces) {
    const { ctx, lit } = this, [w, h] = StudioScreen.SIZE, alpha = ctx.globalAlpha;
    const perRow = faces.length > 4 ? Math.ceil(faces.length / 2) : faces.length, rows = Math.ceil(faces.length / perRow), size = Math.min(w / (perRow + 0.5), (h - 110) / rows - 34, 250);
    faces.forEach((info, i) => {
      const row = Math.floor(i / perRow), inRow = Math.min(perRow, faces.length - row * perRow), step = Math.min(size * 1.25, w / perRow);
      const x = w / 2 + ((i % perRow) - (inRow - 1) / 2) * step, y = (h - 50) / 2 + (row - (rows - 1) / 2) * (size + 44) - 10, now = lit < 0 || lit === i;
      ctx.globalAlpha = alpha * (now ? 1 : i < lit ? 0.5 : 0.16);
      ctx.drawImage(this.face(info), x - size / 2, y - size / 2, size, size);
      this.write(info.name, x, y + size / 2 + 16, clamp(size / 6, 20, 30), now ? '#ffffff' : '#9fb0dc');
    });
    ctx.globalAlpha = alpha;
  }
  drawSeal() {
    const { ctx } = this, [w, h] = StudioScreen.SIZE, glow = 0.75 + 0.25 * Math.sin(this.age * 1.4);
    ctx.save();
    ctx.translate(w / 2, h * 0.47);
    ctx.strokeStyle = UI.gold; ctx.fillStyle = UI.gold;
    ctx.globalAlpha *= glow;
    ctx.lineWidth = 5; circle(ctx, 0, 0, 150); ctx.stroke();
    ctx.lineWidth = 2; circle(ctx, 0, 0, 138); ctx.stroke();
    [-1, 1].forEach((side) => { // a wreath
      for (let i = 0; i < 9; i++) {
        const a = Math.PI / 2 - side * (0.28 + i * 0.27);
        ctx.save(); ctx.translate(Math.cos(a) * 112, Math.sin(a) * 112); ctx.rotate(a - side * 1.15);
        ellipse(ctx, 0, 0, 21, 7.5); ctx.fill();
        ctx.restore();
      }
    });
    ctx.restore();
    this.write('XXIV', w / 2, h * 0.44, 74, UI.gold);
    this.write('THE GAMES', w / 2, h * 0.57, 24, UI.cream);
  }
}

// What the audience wears, in either studio: the fashion in the Capitol.
const CAPITOL = {
  hair: [0xff5fa8, 0x35c8d8, 0xb06ae0, 0xf4f0ff, 0xffb02e, 0x66d46e, 0xff6a4d], shirt: [0xe0408a, 0x1fa39a, 0x7a3fd0, 0xf0c020, 0xd8402f, 0x2f6fe0, 0xefe6ff], skin: [0xf0cdb0, 0x8d5a3c, 0xc68a63, 0xe7d3f2, 0x6f452b, 0xffdcc4, 0xbfe6dc],
};
