// The studio of the victor's interview, painted, for the 2D view: js/studio3d.js is the same in 3D, and js/interview.js says what happens.
// It is painted once on a few layers, and a shot moves in on part of it.
const SHOTS2D = { wide: [480, 320, 1], both: [480, 290, 1.14], host: [310, 250, 1.52], you: [650, 250, 1.52], screen: [480, 232, 1.5], house: [480, 320, 1], crown: [690, 232, 1.62] }; // what is in the middle, and how close
const SEATS2D = { host: 236, you: 724 }, BUST = 2.05; // where they sit across the stage, and how big they're painted

class Studio2D {
  constructor(scene, screen, cast) {
    Object.assign(this, { scene, now: 0, mood: 'idle', moodAt: -10, speaker: null });
    const { add, textures } = scene, { WIDTH: W, HEIGHT: H } = CFG;
    if (textures.exists('studio-screen')) textures.remove('studio-screen');
    this.picture = textures.addCanvas('studio-screen', screen.canvas);
    canvasTex(scene, 'studio-set', W, H, (ctx) => Studio2D.paintSet(ctx, W, H));
    canvasTex(scene, 'studio-beam', 320, 420, (ctx) => {
      const down = ctx.createLinearGradient(0, 0, 0, 420);
      down.addColorStop(0, 'rgba(255, 240, 205, 0.028)'); down.addColorStop(1, 'rgba(255, 240, 205, 0.006)');
      ctx.fillStyle = down; // one inside another, so that the edges are soft
      for (let i = 0; i < 12; i++) { ctx.beginPath(); ctx.moveTo(140 + i * 1.5, 0); ctx.lineTo(180 - i * 1.5, 0); ctx.lineTo(320 - i * 8, 420); ctx.lineTo(i * 8, 420); ctx.fill(); }
    });
    this.back = add.image(0, 0, 'studio-set').setOrigin(0);
    this.shows = add.image(W / 2, 180, 'studio-screen').setDisplaySize(288, 192);
    this.people = Object.fromEntries(Object.entries(SEATS2D).map(([who, x]) => [who, this.seat(who, x, cast[who])]));
    this.beams = Object.values(SEATS2D).map((x) => add.image(x, -30, 'studio-beam').setOrigin(0.5, 0).setBlendMode('ADD'));
    this.stage = add.container(0, 0, [this.back, this.shows, ...Object.values(this.people).map(({ body }) => body), ...this.beams]);
    this.house = this.fillHouse();
    this.flashes = add.container(0, 0);
    this.shot('wide');
    this.place(1);
  }
  end() { this.scene.textures.remove('studio-screen'); }

  // ----- what js/interview.js asks for -----
  shot(name) {
    const [x, y, close] = SHOTS2D[name], cut = !this.framed || (name === 'house') !== (this.framed.name === 'house');
    this.framed = { name, x, y, close, since: this.now };
    this.house.faces.setVisible(name === 'house');
    this.stage.setVisible(name !== 'house');
    this.house.backs.setVisible(name === 'wide');
    if (cut) this.place(1);
  }
  speaks(who) { this.speaker = who; }
  react(mood) { Object.assign(this, { mood, moodAt: this.now }); }
  crown() {
    const { scene } = this;
    canvasTex(scene, 'studio-crown', 120, 70, (ctx) => {
      ctx.fillStyle = ctx.strokeStyle = '#e9b93c'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.ellipse(60, 46, 46, 13, 0, 0, Math.PI); ctx.stroke();
      for (let i = 0; i < 9; i++) { const a = Math.PI * (1 - i / 8), cx = 60 + Math.cos(a) * 46, cy = 46 + Math.sin(a) * 9, high = i % 2 ? 20 : 34; ctx.fillStyle = i % 2 ? '#d9a83c' : '#ffdf7d'; ctx.beginPath(); ctx.moveTo(cx - 6, cy); ctx.quadraticCurveTo(cx - 5, cy - high * 0.6, cx, cy - high); ctx.quadraticCurveTo(cx + 5, cy - high * 0.6, cx + 6, cy); ctx.fill(); }
    });
    this.wreath = scene.add.image(SEATS2D.you, 0, 'studio-crown').setScale(0.68);
    this.stage.add(this.wreath);
    this.crowned = this.now;
    this.confetti = Array.from({ length: 130 }, (_, i) => scene.add.rectangle(Math.random() * CFG.WIDTH, -20 - Math.random() * 500, 9, 5, [0xffd166, 0xff5fa8, 0x35c8d8, 0xfff6dc, 0xb06ae0][i % 5]).setData('falls', 60 + Math.random() * 70));
  }

  update(dt) {
    this.now += dt;
    this.picture.refresh();
    this.place(1 - Math.exp(-dt * 3.2));
    Object.entries(this.people).forEach(([who, person]) => this.sit(person, who, dt));
    this.moveHouse();
    if (this.wreath) this.wreath.setPosition(SEATS2D.you, this.people.you.body.y - 262 - 120 * (1 - Phaser.Math.Easing.Sine.InOut(clamp((this.now - this.crowned - 0.7) / 2.4, 0, 1)))).setAngle(this.people.you.body.angle);
    (this.confetti || []).forEach((bit, i) => {
      bit.y += bit.getData('falls') * dt;
      bit.x += Math.sin(this.now * 2 + i) * 14 * dt;
      bit.rotation += dt * (2 + (i % 3)); bit.scaleY = Math.cos(this.now * 4 + i);
      if (bit.y > CFG.HEIGHT) bit.y = -10;
    });
  }
  // Moves the stage so that the shot's middle is in the middle, k of the way there. It creeps closer while the shot lasts.
  place(k) {
    const { stage, framed: { x, y, close, since } } = this, scale = close * (1 + 0.05 * Math.min(1, (this.now - since) / 9));
    stage.setScale(stage.scale + (scale - stage.scale) * k);
    const left = CFG.WIDTH / 2 - x * stage.scale, top = CFG.HEIGHT * 0.42 - y * stage.scale + (close === 1 ? CFG.HEIGHT * 0.08 : 0);
    stage.setPosition(clamp(stage.x + (left - stage.x) * k, CFG.WIDTH * (1 - stage.scale), 0), clamp(stage.y + (top - stage.y) * k, CFG.HEIGHT * (1 - stage.scale), 0));
  }

  // ----- the set -----
  static paintSet(ctx, W, H) {
    const fold = (x, w, h, color) => { const g = ctx.createLinearGradient(x, 0, x + w, 0); [[0, -0.55], [0.35, 0.12], [0.55, 0.02], [1, -0.6]].forEach(([at, tone]) => g.addColorStop(at, css(color, 1, tone))); ctx.fillStyle = g; ctx.fillRect(x, 0, w + 0.5, h); };
    for (let i = 0; i < 32; i++) fold(i * 30, 30, 420, 0x8c1f3c);
    ctx.fillStyle = radial(ctx, W / 2, 190, 40, 560, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(6,2,12,0.82)']]); ctx.fillRect(0, 0, W, 420);
    for (let i = 0; i < 24; i++) { // the swags along the top
      const x = i * 40; ctx.fillStyle = css(0xb9324f, 1, i % 2 ? -0.18 : -0.32);
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 40, 0); ctx.lineTo(x + 40, 30); ctx.quadraticCurveTo(x + 20, 62, x, 30); ctx.fill();
    }
    ctx.strokeStyle = '#d9a83c'; ctx.lineWidth = 3; ctx.beginPath(); for (let i = 0; i < 24; i++) { ctx.moveTo(i * 40, 31); ctx.quadraticCurveTo(i * 40 + 20, 63, i * 40 + 40, 31); } ctx.stroke();
    // the screen's frame, with lamps in it
    ctx.shadowColor = 'rgba(90, 120, 255, 0.75)'; ctx.shadowBlur = 50; ctx.fillStyle = '#d9a83c'; roundRect(ctx, W / 2 - 156, 72, 312, 216, 8); ctx.fill(); ctx.shadowBlur = 0;
    ctx.fillStyle = '#7c5a1c'; roundRect(ctx, W / 2 - 148, 80, 296, 200, 5); ctx.fill();
    ctx.fillStyle = '#fff3cf'; for (let i = 0; i < 20; i++) [76, 284].forEach((y) => { circle(ctx, W / 2 - 146 + i * 15.4, y, 2); ctx.fill(); });
    // the floor, its strip of light and the lamps along its edge
    const floor = ctx.createLinearGradient(0, 372, 0, H); floor.addColorStop(0, '#5a3360'); floor.addColorStop(0.35, '#2c1830'); floor.addColorStop(1, '#0a0610');
    ctx.fillStyle = floor; ctx.fillRect(0, 380, W, H - 380);
    ellipse(ctx, W / 2, 420, 440, 46); ctx.fillStyle = '#6a3f70'; ctx.fill(); ctx.strokeStyle = '#ffc766'; ctx.lineWidth = 3; ctx.shadowColor = '#ffb84a'; ctx.shadowBlur = 16; ctx.stroke(); ctx.shadowBlur = 0;
    Object.values(SEATS2D).forEach((x) => { ellipse(ctx, x, 414, 150, 20); ctx.fillStyle = 'rgba(255, 240, 205, 0.22)'; ctx.fill(); });
    // a table between them, with flowers
    ctx.fillStyle = '#8f6b22'; ctx.fillRect(W / 2 - 4, 352, 8, 62); ellipse(ctx, W / 2, 414, 26, 6); ctx.fill();
    ellipse(ctx, W / 2, 350, 52, 11); ctx.fillStyle = '#e3b64c'; ctx.fill();
    ctx.fillStyle = '#7fd0d8'; roundRect(ctx, W / 2 - 9, 318, 18, 32, 5); ctx.fill();
    [[-12, 308, '#ff8fb0'], [10, 306, '#fff3e8'], [0, 298, '#ffd166'], [-4, 312, '#fff3e8'], [15, 316, '#ff8fb0']].forEach(([x, y, c]) => { circle(ctx, W / 2 + x, y, 8.5); ctx.fillStyle = c; ctx.fill(); circle(ctx, W / 2 + x, y, 3); ctx.fillStyle = 'rgba(150, 70, 40, 0.5)'; ctx.fill(); });
  }

  // ----- the two of you -----
  // Painted with the mouth closed, half open and open, and with the eyes shut.
  seat(who, x, look) {
    const { scene } = this, size = [330, 330], poses = [{}, { open: 0.45 }, { open: 1 }, { lids: 1 }];
    poses.forEach((pose, i) => canvasTex(scene, `studio-${who}-${i}`, ...size, (ctx) => {
      ctx.translate(165, 118);
      const plush = (w, h, r, y, color) => { ctx.fillStyle = color; roundRect(ctx, -w / 2, y, w, h, r); ctx.fill(); };
      plush(236, 260, 44, -36, '#125553'); plush(212, 250, 36, -24, '#1f8a86');
      ctx.fillStyle = '#176a68'; [-64, 0, 64].forEach((bx) => [6, 58].forEach((by) => { circle(ctx, bx, by, 4); ctx.fill(); }));
      ctx.save(); ctx.scale(BUST, BUST);
      drawBust(ctx, look, { to: 88, ...pose });
      // gold lapels and a bow
      ctx.strokeStyle = '#d9b25c'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(-9, 19); ctx.lineTo(-3, 58); ctx.moveTo(9, 19); ctx.lineTo(3, 58); ctx.stroke();
      ctx.fillStyle = '#e9c878'; [-1, 1].forEach((s) => { ctx.beginPath(); ctx.moveTo(0, 21); ctx.lineTo(s * 8, 17.5); ctx.lineTo(s * 8, 25.5); ctx.fill(); });
      ctx.restore();
      // the front of the chair, their legs, and an arm along each side
      plush(214, 60, 18, 158, '#2aa39d'); plush(214, 40, 14, 182, '#1a7875');
      [-1, 1].forEach((s) => {
        ctx.fillStyle = css(look.pants, 1, 0.12); roundRect(ctx, s * 32 - 23, 150, 46, 58, 17); ctx.fill();
        ctx.fillStyle = '#131017'; ellipse(ctx, s * 36, 207, 25, 7); ctx.fill();
        ctx.fillStyle = '#176a68'; roundRect(ctx, s * 128 - 24, 92, 48, 122, 20); ctx.fill();
        ctx.fillStyle = '#2aa39d'; roundRect(ctx, s * 128 - 24, 88, 48, 26, 13); ctx.fill();
        ctx.strokeStyle = css(look.shirt, 1, -0.22); ctx.lineWidth = 36; ctx.lineCap = ctx.lineJoin = 'round';
        ctx.beginPath(); ctx.moveTo(s * 66, 66); ctx.quadraticCurveTo(s * 88, 124, s * 114, 94); ctx.stroke();
        ctx.strokeStyle = '#d9b25c'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(s * 117, 76); ctx.lineTo(s * 129, 94); ctx.stroke(); // the cuff
        ellipse(ctx, s * 131, 82, 13, 11, s * 0.5); ctx.fillStyle = css(look.skin, 1, -0.06); ctx.fill();
      });
    }));
    return { body: scene.add.image(x, 412, `studio-${who}-0`).setOrigin(0.5, 1), rest: 412, blinkAt: 2, pose: 0 };
  }
  sit(person, who) {
    const { now } = this, { body, rest } = person, talks = this.speaker === who, glee = (this.mood === 'laugh' || this.mood === 'cheer') ? this.since(0.3, 2.6) : 0, grave = (this.mood === 'hush' || this.mood === 'weep') ? this.since(0.3, 2.6) : 0;
    if (now > person.blinkAt + 0.13) person.blinkAt = now + 1.5 + Math.random() * 3;
    const open = Math.sin(now * 17) * 0.6 + Math.sin(now * 11.3) * 0.6, pose = talks ? (open > 0.55 ? 2 : open > -0.1 ? 1 : 0) : now > person.blinkAt ? 3 : 0;
    if (pose !== person.pose) { person.pose = pose; body.setTexture(`studio-${who}-${pose}`); }
    body.setY(rest + Math.sin(now * 1.6) * 1.2 + (talks ? Math.sin(now * 5.3) * 2 : 0) + grave * 5 - glee * Math.abs(Math.sin(now * 9)) * 5);
    body.setAngle((who === 'host' ? 1 : -1) * (talks ? 0.9 + Math.sin(now * 2.7) * 0.9 : 0.3));
    body.setTint(this.speaker && !talks ? 0xb9b0c8 : 0xffffff);
  }
  since(comes, lasts) { const t = this.now - this.moodAt; return clamp(t / comes, 0, 1) * clamp((lasts - t) / 0.8, 0, 1); }

  // ----- the house: backs of heads in front of the stage, and faces when the camera turns round -----
  fillHouse() {
    const { scene } = this, rnd = new Phaser.Math.RandomDataGenerator(['house']), { hair, shirt, skin } = CAPITOL, kinds = 9;
    for (let i = 0; i < kinds; i++) {
      const look = { hair: hair[i % hair.length], shirt: shirt[(i * 3) % shirt.length], skin: skin[(i * 2) % skin.length], hairStyle: i % 3 === 1 ? 'long' : 'short' };
      [[0, {}], [1, { open: 1 }], [2, { lids: 1 }]].forEach(([k, pose]) => canvasTex(scene, `studio-fan-${i}-${k}`, 120, 130, (ctx) => {
        ctx.translate(60, 44); ctx.scale(1.2, 1.2); drawBust(ctx, look, { to: 75, ...pose });
        for (let b = 0; b < 3; b++) { circle(ctx, -9 + b * 9, -27 - (b === 1 ? 5 : 0), 7.5 + (i % 3)); ctx.fillStyle = css(look.hair, 1, b === 1 ? 0.18 : -0.08); ctx.fill(); } // as they wear it in the Capitol
      }));
      canvasTex(scene, `studio-back-${i}`, 90, 90, (ctx) => { ctx.translate(45, 42); ctx.fillStyle = '#0b0712'; roundRect(ctx, -38, 26, 76, 50, 20); ctx.fill(); circle(ctx, 0, 6, 21); ctx.fillStyle = css(look.hair, 1, -0.72); ctx.fill(); circle(ctx, 0, -14, 11); ctx.fill(); ctx.strokeStyle = css(look.hair, 0.5, -0.2); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(0, 6, 21, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); });
    }
    const { add } = scene, row = (count, y, scale, draw) => Array.from({ length: count }, (_, i) => draw(-20 + (i / (count - 1)) * (CFG.WIDTH + 40) + rnd.between(-9, 9), y + rnd.between(-6, 6), scale * rnd.realInRange(0.92, 1.08), (i * 4 + Math.round(y / 40)) % kinds));
    const fan = (x, y, scale, kind) => Object.assign(add.image(x, y, `studio-fan-${kind}-0`).setScale(scale), { kind, rest: { x, y }, phase: rnd.frac() * 6.28, eager: rnd.frac() }), tiers = [[13, 120, 0.72], [11, 205, 0.95], [9, 312, 1.25], [7, 455, 1.7]];
    const people = tiers.flatMap(([count, y, scale], t) => row(count, y, scale, fan).map((one) => one.setTint([0x6f6590, 0xa59bc0, 0xe6dff2, 0xffffff][t])));
    const dark = add.rectangle(0, 0, CFG.WIDTH, CFG.HEIGHT, 0x0a0612).setOrigin(0), seats = tiers.flatMap(([, y, scale], t) => [add.rectangle(0, y + 64 * scale, CFG.WIDTH, 200, [0x1a0d1c, 0x2a1326, 0x3a1a30, 0x4a2038][t]).setOrigin(0)]);
    const layers = [dark, ...tiers.flatMap(([count], t) => { const from = tiers.slice(0, t).reduce((sum, [n]) => sum + n, 0); return [...people.slice(from, from + count), seats[t]]; })];
    const backs = add.container(0, 0, row(12, 470, 1.15, (x, y, scale, kind) => Object.assign(add.image(x, y, `studio-back-${kind}`).setScale(scale), { rest: { x, y }, phase: rnd.frac() * 6.28, eager: rnd.frac() })));
    return { people, faces: add.container(0, 0, layers), backs };
  }
  moveHouse() {
    const { now, mood, house: { people, faces, backs } } = this, strength = this.since(0.2, mood === 'cheer' || mood === 'applause' ? 4.4 : 3);
    (faces.visible ? people : backs.visible ? backs.list : []).forEach((one) => {
      const a = now + one.phase, move = { cheer: [Math.abs(Math.sin(a * 6)) * -22, Math.sin(a * 5) * 5], applause: [Math.abs(Math.sin(a * 9)) * -4, 0], laugh: [Math.abs(Math.sin(a * 10)) * -7, Math.sin(a * 5) * 7], gasp: [-9, one.eager > 0.5 ? 5 : -5], weep: [5, Math.sin(a * 1.6) * 6], hush: [3, 0] }[mood] || [0, 0];
      one.setPosition(one.rest.x, one.rest.y + move[0] * strength + Math.sin(a * 1.2)).setAngle(move[1] * strength);
      if (one.kind !== undefined) one.setTexture(`studio-fan-${one.kind}-${strength < 0.3 || mood === 'hush' ? 0 : mood === 'weep' ? 2 : mood === 'laugh' && Math.sin(a * 9) < 0 ? 0 : 1}`);
    });
    const often = { cheer: 0.2, applause: 0.1, gasp: 0.25 }[mood] || 0;
    if (Math.random() < often * strength && !this.stage.visible) {
      const flash = this.scene.add.image(Math.random() * CFG.WIDTH, 110 + Math.random() * 220, 'skyGlow').setBlendMode('ADD').setScale(1 + Math.random());
      this.flashes.add(flash);
      this.scene.tweens.add({ targets: flash, alpha: 0, duration: 260, onComplete: () => flash.destroy() });
    }
  }
}
