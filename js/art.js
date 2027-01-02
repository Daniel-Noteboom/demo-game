// All art is drawn in code on HTML canvas, then registered as Phaser textures.
// Characters get real sprite sheets: an 8-frame walk cycle and a 4-frame attack,
// one sheet per weapon held.

const FRAME = { W: 96, H: 64, CX: 30, CY: 32 }; // character frame (logical px); CX/CY = body centre
const ART_DOTS = 2; // art is drawn at twice its size in the game, so it stays sharp when the camera zooms in

// ---------- colour helpers ----------
function rgbOf(hex) { return [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255]; }
// shade > 0 lightens toward white, < 0 darkens toward black
function css(hex, a = 1, shade = 0) {
  let [r, g, b] = rgbOf(hex);
  const f = shade < 0 ? (c) => c * (1 + shade) : (c) => c + (255 - c) * shade;
  return `rgba(${Math.round(f(r))},${Math.round(f(g))},${Math.round(f(b))},${a})`;
}

// Draws a texture w by h. It has `dots` times as many dots each way, but to the game it's still w by h.
function canvasTex(scene, key, w, h, draw, dots = ART_DOTS) {
  if (scene.textures.exists(key)) scene.textures.remove(key);
  if (scene.sys.renderer.type !== Phaser.WEBGL) dots = 1; // drawing without WebGL can't tell the two sizes apart
  const tex = scene.textures.createCanvas(key, w * dots, h * dots), ctx = tex.getContext();
  Object.assign(tex.source[0], { width: w, height: h });
  tex.get().setSize(w, h);
  ctx.scale(dots, dots);
  draw(ctx, tex);
  tex.refresh();
  return tex;
}

function ellipse(ctx, x, y, rx, ry, rot = 0) { ctx.beginPath(); ctx.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); }
function circle(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); }
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function radial(ctx, x, y, r0, r1, stops, ox = 0, oy = 0) {
  const g = ctx.createRadialGradient(x + ox, y + oy, r0, x, y, r1);
  stops.forEach(([o, c]) => g.addColorStop(o, c));
  return g;
}

// ---------- characters ----------
// Seen from above, facing +x. pose.leg: -1..1 stride, pose.attack: 0..1, pose.weapon: a WEAPONS key, pose.climb: -1..1 which hand is higher up a trunk
function drawTribute(ctx, cx, cy, look, pose) {
  const { leg, attack } = pose;
  const weapon = pose.weapon || 'fists';
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';

  // Legs and shoes, peeking out ahead/behind the torso as you stride
  const stride = 7;
  [[-5, leg * stride], [5, -leg * stride]].forEach(([y, fwd]) => {
    ctx.strokeStyle = css(look.pants, 1, -0.05);
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(fwd, y); ctx.stroke();
    ellipse(ctx, fwd + 1.5, y, 4.2, 2.9);
    ctx.fillStyle = '#4a3626'; ctx.fill();
    ellipse(ctx, fwd + 3, y - 1, 2, 1.2);
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fill();
  });

  // Arms swing opposite the legs; the right arm (+y side) strikes when attacking
  const swing = 6;
  const shoulderL = [-1, -11], shoulderR = [-1, 11];
  const reach = attack;
  let handL = [-leg * swing + 3, -14];
  let handR = [leg * swing * (1 - reach) + 3 + reach * 17, 14 - reach * 9];
  if (isPole(weapon)) { handR = [9 + reach * 16, 8]; handL = [-3 + reach * 16, 7.5]; }
  if (weapon === 'axe') handR = [5 + reach * 10, 13 - reach * 8];
  if (weapon === 'bow') { handL = [14, -2]; handR = [10.5 - reach * 11, -1.5]; }
  if (pose.climb !== undefined) { handL = [10 + pose.climb * 4, -5]; handR = [10 - pose.climb * 4, 5]; }
  const arm = (s, h) => {
    ctx.strokeStyle = css(look.shirt, 1, -0.18);
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo((s[0] + h[0]) / 2, (s[1] + h[1]) / 2); ctx.stroke();
    ctx.strokeStyle = css(look.skin, 1, -0.05);
    ctx.lineWidth = 4.5;
    ctx.beginPath(); ctx.moveTo((s[0] + h[0]) / 2, (s[1] + h[1]) / 2); ctx.lineTo(h[0], h[1]); ctx.stroke();
    circle(ctx, h[0], h[1], 3.1);
    ctx.fillStyle = css(look.skin); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)'; ctx.lineWidth = 0.8; ctx.stroke();
  };
  arm(shoulderL, handL);
  arm(shoulderR, handR);

  drawHeldWeapon(ctx, weapon, handL, handR, reach);

  // Torso (shoulders seen from above), lit from the top-left
  ellipse(ctx, -1.5, 0, 8.5, 13);
  ctx.fillStyle = radial(ctx, -1.5, 0, 1, 14, [[0, css(look.shirt, 1, 0.4)], [0.55, css(look.shirt, 1, 0.08)], [1, css(look.shirt, 1, -0.3)]], -3, -5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1.1; ctx.stroke();
  // a pack and bedroll on their back
  roundRect(ctx, -12.5, -6.5, 7.5, 13, 2.5); ctx.fillStyle = radial(ctx, -9, 0, 1, 9, [[0, '#a5834f'], [1, '#6b5230']], -2, -3); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 0.9; ctx.stroke();
  roundRect(ctx, -14.6, -7.5, 4, 15, 2); ctx.fillStyle = '#93a06e'; ctx.fill(); ctx.stroke();
  // Head from above: face toward +x, hair over the crown and back
  const hx = 1.5;
  ellipse(ctx, hx - 0.5, -6.6, 1.7, 1.3); ctx.fillStyle = css(look.skin, 1, -0.15); ctx.fill();
  ellipse(ctx, hx - 0.5, 6.6, 1.7, 1.3); ctx.fill();
  circle(ctx, hx, 0, 6.8);
  ctx.fillStyle = radial(ctx, hx, 0, 1, 7.5, [[0, css(look.skin, 1, 0.22)], [0.7, css(look.skin)], [1, css(look.skin, 1, -0.22)]], 3, -2);
  ctx.fill();
  // hair cap, clipped to the head so a crescent of face shows at the front
  ctx.save();
  circle(ctx, hx, 0, look.hairStyle === 'long' ? 7.4 : 7.1); ctx.clip();
  const capX = look.hairStyle === 'buzz' ? hx - 3.4 : hx - 2.4;
  ellipse(ctx, capX, 0, 7, 7.6);
  ctx.fillStyle = radial(ctx, capX, 0, 0.5, 8, [[0, css(look.hair, 1, 0.28)], [0.6, css(look.hair)], [1, css(look.hair, 1, -0.3)]], -1, -2.5);
  if (look.hairStyle === 'buzz') ctx.globalAlpha = 0.85;
  ctx.fill();
  ctx.globalAlpha = 1;
  // soft sheen on the crown
  ellipse(ctx, capX - 1, -2.2, 3.2, 1.6, -0.3);
  ctx.fillStyle = 'rgba(255,255,255,0.13)'; ctx.fill();
  ctx.restore();
  if (look.hairStyle === 'long') {
    // ponytail trailing behind
    ellipse(ctx, hx - 9.5, 0.5, 4.2, 2.6, 0.1);
    ctx.fillStyle = radial(ctx, hx - 9.5, 0.5, 0.5, 4.5, [[0, css(look.hair, 1, 0.25)], [1, css(look.hair, 1, -0.3)]]);
    ctx.fill();
    circle(ctx, hx - 6.6, 0.3, 1.3); ctx.fillStyle = '#7a2a2a'; ctx.fill();
  }
  // brows and nose on the face side
  ctx.strokeStyle = css(look.hair, 0.85, -0.2); ctx.lineWidth = 0.9;
  ctx.beginPath(); ctx.moveTo(hx + 4.2, -3.4); ctx.lineTo(hx + 5.2, -1.6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hx + 4.2, 3.4); ctx.lineTo(hx + 5.2, 1.6); ctx.stroke();
  ellipse(ctx, hx + 6.9, 0, 1.4, 1.1); ctx.fillStyle = css(look.skin, 1, -0.1); ctx.fill();
  circle(ctx, hx, 0, 7); ctx.strokeStyle = 'rgba(0,0,0,0.28)'; ctx.lineWidth = 0.8; ctx.stroke();
  ctx.restore();
}

// The three points of a trident, from where they leave the shaft.
function drawProngs(ctx, x, y, long, wide) {
  for (const [color, width] of [['#56616a', 3.2], ['#dfe7ea', 1.9]]) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + long + 2, y);
    ctx.moveTo(x + long, y - wide); ctx.quadraticCurveTo(x - 1, y - wide, x, y); ctx.quadraticCurveTo(x - 1, y + wide, x + long, y + wide); ctx.stroke();
  }
}
// What burns at the end of a branch.
function drawFlame(ctx, x, y, size) {
  [['#e5542d', 1], ['#ff9a3c', 0.72], ['#ffe08a', 0.4]].forEach(([color, k]) => {
    const s = size * k;
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(x - s * 0.6, y - s * 0.8); ctx.quadraticCurveTo(x + s, y - s, x + s * 1.9, y); ctx.quadraticCurveTo(x + s, y + s, x - s * 0.6, y + s * 0.8); ctx.quadraticCurveTo(x - s * 1.2, y, x - s * 0.6, y - s * 0.8); ctx.fill();
  });
}
function drawHeldWeapon(ctx, weapon, handL, handR, reach) {
  const steel = (x0, y0, x1, y1) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, '#f4f7fa'); g.addColorStop(1, '#9aa5ae'); return g; };
  if (weapon === 'knife') {
    const [hx, hy] = handR;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-0.35 * reach);
    ctx.fillStyle = '#4a3020'; roundRect(ctx, -5, -1.6, 6, 3.2, 1.2); ctx.fill();
    ctx.fillStyle = '#9aa3aa'; ctx.fillRect(0.5, -2.6, 1.6, 5.2);
    ctx.fillStyle = steel(0, -2, 0, 2);
    ctx.beginPath(); ctx.moveTo(2, -1.8); ctx.lineTo(14, -0.4); ctx.lineTo(15.5, 0.4); ctx.lineTo(2, 1.8); ctx.closePath(); ctx.fill();
    ctx.restore();
  } else if (isPole(weapon)) {
    const y = handR[1], x0 = handL[0] - 10, x1 = handR[0] + 22;
    ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 0.7;
    ctx.beginPath(); ctx.moveTo(x0, y - 0.6); ctx.lineTo(x1, y - 0.6); ctx.stroke();
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(x1 - 2, y - 1.8, 3, 3.6);
    ctx.fillStyle = steel(0, y - 3, 0, y + 3);
    if (weapon === 'trident') { drawProngs(ctx, x1, y, 11, 5); return; }
    ctx.beginPath(); ctx.moveTo(x1, y - 3); ctx.lineTo(x1 + 11, y); ctx.lineTo(x1, y + 3); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,60,0.6)'; ctx.lineWidth = 0.6; ctx.stroke();
  } else if (weapon === 'axe') {
    const [hx, hy] = handR;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-1.0 + reach * 1.4);
    ctx.strokeStyle = '#6e4a28'; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-3, 0); ctx.lineTo(15, 0); ctx.stroke();
    ctx.fillStyle = steel(12, -7, 12, 2);
    ctx.beginPath(); ctx.moveTo(11, -1); ctx.lineTo(11, -4); ctx.quadraticCurveTo(14, -9.5, 19, -8.5); ctx.quadraticCurveTo(17, -4, 17, -1); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,60,0.7)'; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.fillStyle = '#5c6368'; ctx.fillRect(10.5, -1.8, 7, 3.6);
    ctx.restore();
  } else if (weapon === 'sword') {
    const [hx, hy] = handR;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-0.55 + reach * 0.35);
    ctx.fillStyle = '#4a2f22'; roundRect(ctx, -5, -1.5, 7, 3, 1.2); ctx.fill();
    circle(ctx, -5.5, 0, 2); ctx.fillStyle = '#b8923c'; ctx.fill();
    roundRect(ctx, 2, -5, 2.2, 10, 1); ctx.fill();
    ctx.fillStyle = steel(0, -2.2, 0, 2.2);
    ctx.beginPath(); ctx.moveTo(4, -2.2); ctx.lineTo(24, -1.7); ctx.lineTo(28, 0); ctx.lineTo(24, 1.7); ctx.lineTo(4, 2.2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,60,0.6)'; ctx.lineWidth = 0.6; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(23, 0); ctx.stroke();
    ctx.restore();
  } else if (weapon === 'sling') {
    // two cords and a pouch, hanging back until they let it fly
    const [hx, hy] = handR, px = hx + (reach > 0.2 ? 15 : -7), py = hy + (reach > 0.2 ? 0 : 9);
    ctx.strokeStyle = '#c9ad78'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo((hx + px) / 2 - 2, (hy + py) / 2 - 3, px, py); ctx.moveTo(hx, hy); ctx.quadraticCurveTo((hx + px) / 2 + 2, (hy + py) / 2 + 3, px, py); ctx.stroke();
    ellipse(ctx, px, py, 4.2, 3.2); ctx.fillStyle = '#7a5230'; ctx.fill();
    if (reach <= 0.2) { circle(ctx, px, py, 2.3); ctx.fillStyle = '#a3a299'; ctx.fill(); }
  } else if (weapon === 'branch') {
    const [hx, hy] = handR;
    ctx.save(); ctx.translate(hx, hy); ctx.rotate(-0.5 + reach * 0.3);
    ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-4, 0); ctx.lineTo(13, 0); ctx.moveTo(6, 0); ctx.lineTo(9, 3.5); ctx.stroke();
    ctx.strokeStyle = '#241a14'; ctx.lineWidth = 3.6;
    ctx.beginPath(); ctx.moveTo(13, 0); ctx.lineTo(18, 0); ctx.stroke();
    drawFlame(ctx, 18, 0, 6);
    ctx.restore();
  } else if (weapon === 'bow') {
    const [gx, gy] = handL;
    const top = [gx - 3, gy - 14], bot = [gx - 3, gy + 13];
    const pull = [handR[0], handR[1]];
    ctx.strokeStyle = 'rgba(240,235,220,0.9)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.lineTo(pull[0], pull[1]); ctx.lineTo(bot[0], bot[1]); ctx.stroke();
    ctx.strokeStyle = '#6b4222'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(top[0], top[1]); ctx.quadraticCurveTo(gx + 9, gy, bot[0], bot[1]); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,220,170,0.35)'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(top[0] + 0.5, top[1]); ctx.quadraticCurveTo(gx + 8, gy - 1, bot[0] + 0.5, bot[1]); ctx.stroke();
    if (reach > 0.2) {
      ctx.strokeStyle = '#c8a06a'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(pull[0], pull[1]); ctx.lineTo(gx + 8, gy); ctx.stroke();
      ctx.fillStyle = '#c9d1d8'; ctx.beginPath(); ctx.moveTo(gx + 8, gy - 1.6); ctx.lineTo(gx + 12, gy); ctx.lineTo(gx + 8, gy + 1.6); ctx.fill();
    }
  }
}

// Face down where they fell, head towards +x, with their pack still on.
// Someone flat on the ground. `out` is how far they've got in stretching out: 0 is still on hands and knees.
const SPRAWLED = { legs: [[[-6, -4], [-15, -7], [-23, -4]], [[-6, 4], [-16, 5], [-24, 9]]], arms: [[[9, -8], [17, -13], [25, -9]], [[8, 8], [4, 16], [-4, 15]]] };
function drawLying(ctx, cx, cy, look, { out, weapon }) {
  const legs = [-1, 1].map((side) => [[-4 * out, side * 4.5], [-4 - 10 * out, side * (6 + 1.5 * out)], [-9 - 14 * out, side * (5 + 3 * out)]]);
  const arms = [-1, 1].map((side) => [[4 + 5 * out, side * 9], [9 + 7 * out, side * (12 + out)], [15 + 10 * out, side * 8]]);
  drawFallen(ctx, cx, cy, look, { legs, arms, weapon, out });
}
function drawFallen(ctx, cx, cy, look, { legs, arms, weapon, out = 1 } = SPRAWLED) {
  const limb = (color, width, points) => { ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke(); };
  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = ctx.lineJoin = 'round';
  legs.forEach((leg) => {
    limb(css(look.pants, 1, -0.05), 6.5, leg);
    ellipse(ctx, leg[2][0] - 1.5, leg[2][1], 4, 2.8); ctx.fillStyle = '#4a3626'; ctx.fill();
  });
  if (weapon) drawHeldWeapon(ctx, weapon, arms[0][2], arms[1][2], 0);
  arms.forEach(([shoulder, elbow, hand]) => {
    limb(css(look.shirt, 1, -0.18), 6, [shoulder, elbow]);
    limb(css(look.skin, 1, -0.05), 4.5, [elbow, hand]);
    circle(ctx, ...hand, 3); ctx.fillStyle = css(look.skin); ctx.fill();
  });
  const shape = (draw, color, r) => { draw(); ctx.fillStyle = radial(ctx, 2, 0, 1, r, [[0, css(color, 1, 0.25)], [1, css(color, 1, -0.3)]], -3, -4); ctx.fill(); ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.lineWidth = 1; ctx.stroke(); };
  shape(() => ellipse(ctx, 2 * out, 0, 9 + 4 * out, 11.5 - 1.5 * out), look.shirt, 16);
  shape(() => roundRect(ctx, -9 + 4 * out, -6.5, 9 + 4 * out, 13, 3), 0x8a6b40, 12);
  shape(() => circle(ctx, 6 + 12 * out, out, 7), look.hair, 22);
  if (look.hairStyle === 'long') shape(() => ellipse(ctx, -1 + 12 * out, 4, 5, 2.8, -0.4), look.hair, 16);
  ctx.restore();
}

const STRIKES = [-0.5, 0.25, 0.5, 0.75, 1]; // how far the arm is out in each drawing of a blow, from drawn back to full stretch. For a bow, how far it is drawn
const WALK_FRAMES = 8, ATTACK_FRAMES = STRIKES.length, CLIMB_FRAMES = 4, LIE_FRAMES = 3; // climbers have their hands empty. All of them side by side must fit in a texture 4096 dots wide
// The drawing nearest to an arm this far out, or null for one at rest.
const strikeFrame = (out) => (Math.abs(out) < 0.13 ? null : `a${STRIKES.reduce((best, at, i) => (Math.abs(at - out) < Math.abs(STRIKES[best] - out) ? i : best), 0)}`);

// Someone with this in their hand, in every pose. Drawn when it's first needed: nobody holds everything.
function tributeSheet(scene, info, variant = 'fists') {
  const key = `${info.key}_${variant}`;
  if (!scene.textures.exists(key)) makeTributeSheet(scene, info, variant, key);
  return key;
}
function makeTributeSheet(scene, info, variant, key) {
  const climbs = variant === 'fists' ? CLIMB_FRAMES : 0, cols = WALK_FRAMES + ATTACK_FRAMES + LIE_FRAMES + (climbs && climbs + 1);
  const fw = FRAME.W, fh = FRAME.H;
  canvasTex(scene, key, fw * cols, fh, (ctx, tex) => {
    for (let i = 0; i < WALK_FRAMES; i++) {
      drawTribute(ctx, i * FRAME.W + FRAME.CX, FRAME.CY, info.look, { leg: Math.sin((i / WALK_FRAMES) * Math.PI * 2), attack: 0, weapon: variant });
      tex.add(`w${i}`, 0, i * fw, 0, fw, fh);
    }
    for (let i = 0; i < ATTACK_FRAMES; i++) {
      const x = (WALK_FRAMES + i) * FRAME.W;
      drawTribute(ctx, x + FRAME.CX, FRAME.CY, info.look, { leg: 0.25, attack: variant === 'bow' ? Math.max(0, STRIKES[i]) : STRIKES[i], weapon: variant });
      tex.add(`a${i}`, 0, (WALK_FRAMES + i) * fw, 0, fw, fh);
    }
    for (let i = 0; i < LIE_FRAMES; i++) {
      const x = (WALK_FRAMES + ATTACK_FRAMES + i) * FRAME.W;
      drawLying(ctx, x + FRAME.CX, FRAME.CY, info.look, { out: i / (LIE_FRAMES - 1), weapon: variant });
      tex.add(`l${i}`, 0, x, 0, fw, fh);
    }
    for (let i = 0; i < climbs; i++) {
      const x = (WALK_FRAMES + ATTACK_FRAMES + LIE_FRAMES + i) * FRAME.W, reach = Math.sin((i / CLIMB_FRAMES) * Math.PI * 2);
      drawTribute(ctx, x + FRAME.CX, FRAME.CY, info.look, { leg: -reach * 0.7, attack: 0, climb: reach });
      tex.add(`c${i}`, 0, x, 0, fw, fh);
    }
    if (!climbs) return;
    drawFallen(ctx, (cols - 1) * FRAME.W + FRAME.CX, FRAME.CY, info.look);
    tex.add('fallen', 0, (cols - 1) * fw, 0, fw, fh);
  });
  const frames = (prefix, n) => Array.from({ length: n }, (_, i) => ({ key, frame: `${prefix}${i}` }));
  if (!scene.anims.exists(`${key}_walk`)) scene.anims.create({ key: `${key}_walk`, frames: frames('w', WALK_FRAMES), frameRate: 12, repeat: -1 });
}

// Front-facing bust for menus, the HUD and the night sky
function drawPortrait(ctx, cx, cy, R, look) {
  ctx.save();
  circle(ctx, cx, cy, R);
  ctx.fillStyle = radial(ctx, cx, cy, 4, R, [[0, css(look.shirt, 1, 0.45)], [1, css(look.shirt, 1, -0.5)]], 0, -R * 0.4);
  ctx.fill();
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.scale(R / 46, R / 46);
  drawBust(ctx, look);
  ctx.restore();
  circle(ctx, cx, cy, R); ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2; ctx.stroke();
}
// Head and shoulders, with the nose at 0, 0 and the shoulders 88 across. They go down to `to`. `open` is how far the mouth is, from 0 to 1,
// and lids how far the eyes are closed.
function drawBust(ctx, look, { to = 50, open = 0, lids = 0 } = {}) {
  const hairC = (shade = 0) => css(look.hair, 1, shade);
  // long hair behind the shoulders
  if (look.hairStyle === 'long') {
    ctx.fillStyle = hairC(-0.15);
    roundRect(ctx, -21, -16, 42, 50, 14); ctx.fill();
  }
  // shoulders and shirt
  ctx.beginPath();
  ctx.moveTo(-44, 50); ctx.quadraticCurveTo(-40, 22, -16, 18); ctx.lineTo(16, 18); ctx.quadraticCurveTo(40, 22, 44, 50);
  if (to > 50) { ctx.quadraticCurveTo(34, to - 22, 30, to); ctx.lineTo(-30, to); ctx.quadraticCurveTo(-34, to - 22, -44, 50); }
  ctx.closePath();
  ctx.fillStyle = radial(ctx, 0, 30, 2, 46, [[0, css(look.shirt, 1, 0.2)], [1, css(look.shirt, 1, -0.35)]], -8, -10);
  ctx.fill();
  ctx.fillStyle = css(look.shirt, 1, -0.4);
  ctx.beginPath(); ctx.moveTo(-7, 18); ctx.lineTo(0, 28); ctx.lineTo(7, 18); ctx.closePath(); ctx.fill();
  // neck
  ctx.fillStyle = css(look.skin, 1, -0.18);
  roundRect(ctx, -6.5, 6, 13, 16, 4); ctx.fill();
  // ears
  ellipse(ctx, -16.5, -4, 3.5, 5); ctx.fillStyle = css(look.skin, 1, -0.08); ctx.fill();
  ellipse(ctx, 16.5, -4, 3.5, 5); ctx.fill();
  // face
  ellipse(ctx, 0, -5, 16, 19.5);
  ctx.fillStyle = radial(ctx, 0, -5, 2, 21, [[0, css(look.skin, 1, 0.2)], [0.75, css(look.skin)], [1, css(look.skin, 1, -0.2)]], -4, -6);
  ctx.fill();
  // hair on top
  ctx.fillStyle = radial(ctx, 0, -18, 1, 20, [[0, hairC(0.25)], [1, hairC(-0.2)]], -5, -4);
  if (look.hairStyle === 'buzz') {
    ctx.beginPath(); ctx.ellipse(0, -9, 16.5, 17.5, 0, Math.PI * 1.02, Math.PI * 1.98); ctx.closePath();
    ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1;
  } else if (look.hairStyle === 'long') {
    ctx.beginPath(); ctx.ellipse(0, -9, 18, 19, 0, Math.PI * 0.95, Math.PI * 2.05);
    ctx.quadraticCurveTo(10, -16, -2, -14); ctx.quadraticCurveTo(-12, -13, -18, -4); ctx.closePath(); ctx.fill();
  } else {
    ctx.beginPath(); ctx.ellipse(0, -9, 17.5, 18.5, 0, Math.PI * 0.98, Math.PI * 2.02);
    ctx.quadraticCurveTo(8, -18, 2, -15); ctx.quadraticCurveTo(-8, -18, -17, -8); ctx.closePath(); ctx.fill();
  }
  // brows
  ctx.strokeStyle = hairC(-0.25); ctx.lineWidth = 2.2; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-10, -10); ctx.quadraticCurveTo(-6.5, -12, -3, -10.5); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(10, -10); ctx.quadraticCurveTo(6.5, -12, 3, -10.5); ctx.stroke();
  // eyes
  [-6.5, 6.5].forEach((ex) => {
    ellipse(ctx, ex, -5.5, 3.6, 2.3); ctx.fillStyle = '#f7f3ea'; ctx.fill();
    circle(ctx, ex + 0.3, -5.4, 1.8); ctx.fillStyle = '#3b2a1e'; ctx.fill();
    circle(ctx, ex + 0.9, -6.1, 0.6); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.strokeStyle = 'rgba(40,25,15,0.6)'; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.ellipse(ex, -5.5, 3.6, 2.3, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
    if (lids) { ctx.fillStyle = css(look.skin, 1, -0.06); ctx.fillRect(ex - 4, -8.4, 8, 5.8 * lids); }
  });
  // nose and mouth
  ctx.strokeStyle = css(look.skin, 0.9, -0.35); ctx.lineWidth = 1.3;
  ctx.beginPath(); ctx.moveTo(0.5, -3); ctx.quadraticCurveTo(2.5, 2.5, -1, 3.2); ctx.stroke();
  ctx.strokeStyle = css(look.skin, 1, -0.45); ctx.lineWidth = 1.6;
  if (open) { ellipse(ctx, 0, 8.4, 4.2 - open * 0.9, 0.8 + open * 2.6); ctx.fillStyle = '#4a1518'; ctx.fill(); ctx.strokeStyle = css(look.skin, 1, -0.3); ctx.lineWidth = 1; ctx.stroke(); } else { ctx.beginPath(); ctx.moveTo(-4.5, 8); ctx.quadraticCurveTo(0, 9.8, 4.5, 8); ctx.stroke(); }
  // cheeks
  ctx.fillStyle = 'rgba(220,110,100,0.12)';
  circle(ctx, -9, 2.5, 3.5); ctx.fill(); circle(ctx, 9, 2.5, 3.5); ctx.fill();
}

// ---------- animals (top-down, facing +x) ----------
const ANIM_FRAME = { W: 72, H: 44, CX: 34, CY: 22 };

function drawQuadLegs(ctx, len, hipX, shoulderX, halfW, phase, color) {
  ctx.strokeStyle = color; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  [[shoulderX, -halfW, phase], [shoulderX, halfW, -phase], [hipX, -halfW, -phase], [hipX, halfW, phase]].forEach(([x, y, p]) => {
    ctx.beginPath(); ctx.moveTo(x, y * 0.7); ctx.lineTo(x + p * len, y * 1.15); ctx.stroke();
  });
}

function drawAnimal(ctx, cx, cy, kind, pose) {
  const { leg, attack } = pose;
  ctx.save(); ctx.translate(cx, cy);
  if (kind === 'rabbit') {
    const stretch = 1 + Math.abs(leg) * 0.25; // hop
    ctx.scale(stretch, 1 / stretch);
    ellipse(ctx, -6, 0, 3, 3); ctx.fillStyle = '#f4f1ea'; ctx.fill(); // tail
    ellipse(ctx, 0, 0, 7.5, 5.2);
    ctx.fillStyle = radial(ctx, 0, 0, 1, 8, [[0, '#c9ad8a'], [1, '#7d6447']], -2, -2); ctx.fill();
    circle(ctx, 6.5, 0, 3.8); ctx.fillStyle = '#b09372'; ctx.fill();
    ctx.fillStyle = '#a08262';
    ellipse(ctx, 2.5, -2.6, 5, 1.4, -0.35); ctx.fill();
    ellipse(ctx, 2.5, 2.6, 5, 1.4, 0.35); ctx.fill();
    ctx.fillStyle = '#e8b8b0'; ellipse(ctx, 2.8, -2.6, 3.6, 0.6, -0.35); ctx.fill(); ellipse(ctx, 2.8, 2.6, 3.6, 0.6, 0.35); ctx.fill();
    circle(ctx, 10, 0, 0.9); ctx.fillStyle = '#5a3a3a'; ctx.fill();
  } else if (kind === 'boar') {
    drawQuadLegs(ctx, 4, -8, 7, 8, leg, '#2e2118');
    ellipse(ctx, -14, 0, 3, 1.2); ctx.fillStyle = '#3a2a1e'; ctx.fill(); // tail
    ellipse(ctx, 0, 0, 14, 9);
    ctx.fillStyle = radial(ctx, 0, 0, 1, 15, [[0, '#7a5a40'], [0.7, '#5a412e'], [1, '#3a2a1e']], -4, -3); ctx.fill();
    ctx.strokeStyle = 'rgba(30,20,12,0.7)'; ctx.lineWidth = 1;
    for (let x = -10; x < 10; x += 2.5) { ctx.beginPath(); ctx.moveTo(x, -1.5); ctx.lineTo(x + 1.5, 1.5); ctx.stroke(); } // bristle ridge
    const hx = 13 + attack * 5;
    ctx.beginPath(); ctx.moveTo(hx - 5, -6.5); ctx.lineTo(hx + 7, -3); ctx.lineTo(hx + 7, 3); ctx.lineTo(hx - 5, 6.5); ctx.closePath();
    ctx.fillStyle = '#5a412e'; ctx.fill();
    ellipse(ctx, hx + 7.5, 0, 2.4, 3.2); ctx.fillStyle = '#c9928a'; ctx.fill();
    ctx.strokeStyle = '#f2ead8'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(hx + 4, -3); ctx.lineTo(hx + 7, -5.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(hx + 4, 3); ctx.lineTo(hx + 7, 5.5); ctx.stroke();
    ctx.fillStyle = '#3a2a1e'; ellipse(ctx, hx - 4, -6, 2.4, 1.4); ctx.fill(); ellipse(ctx, hx - 4, 6, 2.4, 1.4); ctx.fill();
  } else if (kind === 'brindle') { // high shoulders, a heavy head, dark stripes on sand
    drawQuadLegs(ctx, 5, -10, 8, 7.5, leg, '#3a2d20');
    ctx.beginPath(); ctx.moveTo(-13, -1.5); ctx.quadraticCurveTo(-19, leg * 3, -21, leg * 4); ctx.quadraticCurveTo(-17, 2 + leg, -13, 1.5); ctx.closePath(); ctx.fillStyle = '#2c2119'; ctx.fill(); // tail
    ellipse(ctx, -5, 0, 10, 6); ctx.fillStyle = '#a98a56'; ctx.fill();
    ellipse(ctx, 6, 0, 10, 8.5); ctx.fillStyle = radial(ctx, 6, 0, 1, 11, [[0, '#d0b27a'], [0.7, '#a98a56'], [1, '#6e5634']], -2, -2); ctx.fill();
    ctx.strokeStyle = '#2c2119'; ctx.lineWidth = 1.7;
    [-12, -8.5, -5, -1, 3].forEach((x, i) => [-1, 1].forEach((s) => { ctx.beginPath(); ctx.moveTo(x, s * 1.4); ctx.quadraticCurveTo(x - 1.5, s * 4, x - 0.5, s * (5 + i * 0.5)); ctx.stroke(); }));
    ellipse(ctx, 0, 0, 13, 1.3); ctx.fillStyle = '#2c2119'; ctx.fill(); // mane
    const hx = 16 + attack * 5;
    ctx.strokeStyle = '#23262a'; ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(hx - 5, -5.5); ctx.lineTo(hx - 5, 5.5); ctx.stroke(); // the collar
    circle(ctx, hx, 0, 5.6); ctx.fillStyle = '#b3945f'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(hx + 2, -4); ctx.lineTo(hx + 9.5, -2.4); ctx.lineTo(hx + 9.5, 2.4); ctx.lineTo(hx + 2, 4); ctx.closePath(); ctx.fillStyle = '#2c2119'; ctx.fill();
    [-1, 1].forEach((s) => { circle(ctx, hx - 2.5, s * 5.4, 2.3); ctx.fillStyle = '#6e5634'; ctx.fill(); circle(ctx, hx + 2.6, s * 2.6, 0.9); ctx.fillStyle = '#ffd98a'; ctx.fill(); });
  } else if (kind === 'wolf') {
    drawQuadLegs(ctx, 5, -8, 7, 6, leg, '#5c5b58');
    ctx.beginPath(); ctx.moveTo(-11, -2); ctx.quadraticCurveTo(-22, leg * 2, -24, leg * 3); ctx.quadraticCurveTo(-21, 2 + leg * 2, -11, 2.5); ctx.closePath();
    ctx.fillStyle = '#7d7a73'; ctx.fill(); // tail
    ellipse(ctx, 0, 0, 13, 6.5);
    ctx.fillStyle = radial(ctx, 0, 0, 1, 14, [[0, '#b3aea3'], [0.7, '#86827a'], [1, '#55524c']], -3, -2); ctx.fill();
    ellipse(ctx, -2, 0, 8, 2.5); ctx.fillStyle = 'rgba(60,58,54,0.5)'; ctx.fill(); // darker back
    const hx = 12 + attack * 5;
    circle(ctx, hx, 0, 5); ctx.fillStyle = '#9a958b'; ctx.fill();
    ctx.beginPath(); ctx.moveTo(hx + 3, -2.4); ctx.lineTo(hx + 10, -1); ctx.lineTo(hx + 10, 1); ctx.lineTo(hx + 3, 2.4); ctx.closePath();
    ctx.fillStyle = '#a7a297'; ctx.fill();
    circle(ctx, hx + 10, 0, 1.2); ctx.fillStyle = '#222'; ctx.fill();
    ctx.fillStyle = '#6a665e';
    ctx.beginPath(); ctx.moveTo(hx - 2, -3); ctx.lineTo(hx - 5, -7); ctx.lineTo(hx + 1, -4.5); ctx.fill();
    ctx.beginPath(); ctx.moveTo(hx - 2, 3); ctx.lineTo(hx - 5, 7); ctx.lineTo(hx + 1, 4.5); ctx.fill();
    ctx.fillStyle = '#e9d36a'; circle(ctx, hx + 3.2, -1.8, 0.8); ctx.fill(); circle(ctx, hx + 3.2, 1.8, 0.8); ctx.fill();
  }
  ctx.restore();
}

function makeAnimalSheets(scene, kind) {
  const key = `an_${kind}`;
  const fw = ANIM_FRAME.W, fh = ANIM_FRAME.H;
  canvasTex(scene, key, fw * 10, fh, (ctx, tex) => {
    for (let i = 0; i < 6; i++) {
      drawAnimal(ctx, i * ANIM_FRAME.W + ANIM_FRAME.CX, ANIM_FRAME.CY, kind, { leg: Math.sin((i / 6) * Math.PI * 2), attack: 0 });
      tex.add(`w${i}`, 0, i * fw, 0, fw, fh);
    }
    [0.5, 1, 1, 0.3].forEach((at, i) => {
      drawAnimal(ctx, (6 + i) * ANIM_FRAME.W + ANIM_FRAME.CX, ANIM_FRAME.CY, kind, { leg: 0.3, attack: at });
      tex.add(`a${i}`, 0, (6 + i) * fw, 0, fw, fh);
    });
  });
  const frames = (p, n) => Array.from({ length: n }, (_, i) => ({ key, frame: `${p}${i}` }));
  if (!scene.anims.exists(`${key}_walk`)) scene.anims.create({ key: `${key}_walk`, frames: frames('w', 6), frameRate: kind === 'rabbit' ? 14 : 10, repeat: -1 });
  if (!scene.anims.exists(`${key}_attack`)) scene.anims.create({ key: `${key}_attack`, frames: frames('a', 4), frameRate: 14, repeat: 0 });
}

// A lean-to of branches and leaves, seen from above, opening toward +y
function drawShelter(ctx, w, h) {
  const rnd = new Phaser.Math.RandomDataGenerator(['shelter']);
  ctx.fillStyle = 'rgba(0,0,0,0.35)'; ellipse(ctx, w / 2 + 4, h / 2 + 6, w * 0.46, h * 0.42); ctx.fill();
  // ridge pole
  ctx.strokeStyle = '#5a3c22'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(6, 14); ctx.lineTo(w - 6, 14); ctx.stroke();
  // sloping branches
  for (let i = 0; i < 13; i++) {
    const x = 10 + i * ((w - 20) / 12);
    ctx.strokeStyle = rnd.pick(['#6e4a2a', '#7d5631', '#5e3f24']);
    ctx.lineWidth = rnd.realInRange(2.5, 4);
    ctx.beginPath(); ctx.moveTo(x + rnd.between(-2, 2), 10); ctx.lineTo(x + rnd.between(-5, 5), h - 8); ctx.stroke();
  }
  // leaf thatch
  for (let i = 0; i < 70; i++) {
    const x = rnd.between(8, w - 8), y = rnd.between(12, h - 14);
    ctx.fillStyle = rnd.pick(['#3d6b2e', '#4f7f37', '#2f5526', '#66893f']);
    ellipse(ctx, x, y, rnd.realInRange(3, 6), rnd.realInRange(1.8, 3), rnd.frac() * 3); ctx.fill();
  }
  // dark opening along the front edge
  ctx.fillStyle = 'rgba(20,14,8,0.55)'; roundRect(ctx, 12, h - 14, w - 24, 8, 4); ctx.fill();
}

// ---------- nature ----------
// A dome of small clumps of leaves, the highest drawn last, lit from the top left like everything else.
function drawCanopy(ctx, cx, cy, r, base, rnd) {
  const clumps = Array.from({ length: 95 }, () => {
    const a = rnd.frac() * Math.PI * 2, out = Math.sqrt(rnd.frac()) * 0.84;
    return { x: Math.cos(a) * out, y: Math.sin(a) * out, height: 1 - out * out + rnd.realInRange(-0.3, 0.3), size: r * rnd.realInRange(0.13, 0.23) };
  }).sort((a, b) => a.height - b.height);
  clumps.forEach(({ x, y, size }) => { circle(ctx, cx + x * r, cy + y * r, size + 1.6); ctx.fillStyle = css(base, 1, -0.62); ctx.fill(); });
  clumps.forEach(({ x, y, height, size }) => {
    const px = cx + x * r, py = cy + y * r, sun = Phaser.Math.Clamp(-0.26 * (x + y) + height * 0.2 - 0.2 + rnd.realInRange(-0.07, 0.07), -0.5, 0.35);
    circle(ctx, px + 1, py + 1.4, size); ctx.fillStyle = css(base, 0.45, -0.7); ctx.fill();
    circle(ctx, px, py, size);
    ctx.fillStyle = radial(ctx, px, py, 0, size, [[0, css(base, 1, sun + 0.13)], [1, css(base, 1, sun - 0.09)]], -size * 0.4, -size * 0.4); ctx.fill();
    for (let i = 0; i < 6; i++) { // leaves
      const a = rnd.frac() * Math.PI * 2, d = Math.sqrt(rnd.frac()) * size;
      ellipse(ctx, px + Math.cos(a) * d, py + Math.sin(a) * d, rnd.realInRange(1, 2.1), rnd.realInRange(0.6, 1.1), rnd.frac() * 3);
      ctx.fillStyle = css(base, 0.7, Phaser.Math.Clamp(sun + rnd.pick([0.3, 0.2, -0.25]), -0.7, 0.7)); ctx.fill();
    }
  });
}

// A desert tree: grey, twisted boughs with a tuft of green at the end of each, and daylight in between.
function drawJuniper(ctx, cx, cy, r, base, rnd) {
  const boughs = Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2 + rnd.realInRange(-0.25, 0.25), out = r * rnd.realInRange(0.5, 0.68); return { a, out, x: cx + Math.cos(a) * out, y: cy + Math.sin(a) * out }; });
  ctx.lineCap = 'round';
  [['#3d3128', 6], ['#8a7761', 3.4]].forEach(([color, width]) => boughs.forEach(({ a, out, x, y }) => {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.quadraticCurveTo(cx + Math.cos(a + 0.5) * out * 0.6, cy + Math.sin(a + 0.5) * out * 0.6, x, y); ctx.stroke();
  }));
  [...boughs, { x: cx - 3, y: cy - 4 }].forEach(({ x, y }) => drawCanopy(ctx, x, y, r * rnd.realInRange(0.28, 0.36), base, rnd));
}
// A palm from above: long fronds arching out from the crown, every leaflet showing.
function drawPalm(ctx, cx, cy, r, base, rnd) {
  const fronds = 9, turn = rnd.frac() * 6;
  ctx.lineCap = 'round';
  [-0.6, 0].forEach((dark) => {
    for (let i = 0; i < fronds; i++) {
      const a = turn + (i / fronds) * Math.PI * 2 + rnd.realInRange(-0.12, 0.12), long = r * rnd.realInRange(0.82, 1), bend = rnd.realInRange(-0.3, 0.3), low = dark ? 2 : 0;
      for (let k = 0.12; k < 1; k += 0.045) {
        const way = a + bend * k, x = cx + Math.cos(way) * long * k + low, y = cy + Math.sin(way) * long * k + low, leaf = r * 0.19 * Math.sin(Math.PI * Math.min(1, k * 0.85 + 0.15));
        ctx.strokeStyle = css(base, 1, dark || rnd.realInRange(-0.25, 0.2) - 0.18 * (Math.cos(way) + Math.sin(way))); ctx.lineWidth = dark ? 3.4 : 2;
        ctx.beginPath(); [-1, 1].forEach((side) => { ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(way + side * 0.95) * leaf, y + Math.sin(way + side * 0.95) * leaf); }); ctx.stroke();
      }
    }
  });
  for (let i = 0; i < 4; i++) { const a = rnd.frac() * 6.3; circle(ctx, cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, 3.2); ctx.fillStyle = rnd.pick(['#6b4a24', '#7f5a2e']); ctx.fill(); }
}
// A pillar of red rock from above: shelf on shelf, each a little smaller and brighter.
function drawButte(ctx, cx, cy, r, rnd) {
  const sides = 11, corners = Array.from({ length: sides }, () => rnd.realInRange(0.8, 1.06)), turn = rnd.frac() * 6;
  [[1.1, '#4d2a1b'], [1, '#85472b'], [0.84, '#a35a36'], [0.68, '#b86b42'], [0.5, '#cb8253']].forEach(([s, color], level) => {
    ctx.beginPath();
    corners.forEach((corner, i) => { const a = (i / sides) * Math.PI * 2 + turn; ctx.lineTo(cx - level * 1.6 + Math.cos(a) * r * s * corner, cy - level * 1.6 + Math.sin(a) * r * s * corner); });
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    ctx.strokeStyle = 'rgba(60,28,14,0.45)'; ctx.lineWidth = 1.2; ctx.stroke();
  });
  for (let i = 0; i < 26; i++) { const a = rnd.frac() * 6.3, d = Math.sqrt(rnd.frac()) * r * 0.45; ctx.fillStyle = rnd.pick(['rgba(235,178,128,0.5)', 'rgba(110,56,32,0.4)']); ellipse(ctx, cx - 6 + Math.cos(a) * d, cy - 6 + Math.sin(a) * d, rnd.realInRange(1, 3), rnd.realInRange(0.8, 2)); ctx.fill(); }
}

function drawPine(ctx, cx, cy, r, base, rnd) {
  const layers = [1, 0.84, 0.68, 0.52, 0.36, 0.2];
  layers.forEach((s, li) => {
    const pts = 13 - li;
    const rot = rnd.frac();
    ctx.beginPath();
    for (let i = 0; i <= pts * 2; i++) {
      const a = (i / (pts * 2)) * Math.PI * 2 + rot;
      const rr = (i % 2 === 0 ? r : r * 0.66) * s;
      ctx.lineTo(cx - li * 0.9 + Math.cos(a) * rr, cy - li * 0.9 + Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = radial(ctx, cx, cy, 1, r * s, [[0, css(base, 1, 0.08 + li * 0.07)], [1, css(base, 1, -0.38 + li * 0.08)]], -r * s * 0.3, -r * s * 0.3);
    ctx.fill();
    ctx.strokeStyle = css(base, 0.6, -0.55); ctx.lineWidth = 1; ctx.stroke();
  });
  circle(ctx, cx - 5, cy - 5, 2); ctx.fillStyle = css(base, 1, 0.5); ctx.fill();
}

function drawRock(ctx, cx, cy, r, rnd) {
  const pts = [];
  const n = 9;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const rr = r * rnd.realInRange(0.78, 1.05);
    pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 0.85]);
  }
  ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath();
  ctx.fillStyle = radial(ctx, cx, cy, 1, r * 1.1, [[0, '#b9b8ae'], [0.6, '#8d8c83'], [1, '#5c5b55']], -r * 0.35, -r * 0.4);
  ctx.fill();
  ctx.strokeStyle = 'rgba(30,30,28,0.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  // facets
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(pts[5][0], pts[5][1]); ctx.lineTo(cx - r * 0.1, cy - r * 0.05); ctx.lineTo(pts[7][0], pts[7][1]); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,0.2)';
  ctx.beginPath(); ctx.moveTo(cx - r * 0.1, cy - r * 0.05); ctx.lineTo(pts[1][0], pts[1][1]); ctx.stroke();
  // moss
  for (let i = 0; i < 14; i++) {
    const a = rnd.realInRange(-2.6, -0.6), d = r * rnd.realInRange(0.3, 0.8);
    ctx.fillStyle = `rgba(${90 + rnd.between(0, 30)},${120 + rnd.between(0, 30)},60,0.55)`;
    circle(ctx, cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.85, rnd.realInRange(1, 2.6)); ctx.fill();
  }
}

// berries: 'red', 'black' (nightlock: darker, and no shine) or null
function drawBush(ctx, cx, cy, berries, rnd) {
  for (let i = 0; i < 11; i++) {
    const a = rnd.frac() * Math.PI * 2, d = rnd.realInRange(0, 9);
    const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, r = rnd.realInRange(5.5, 8);
    circle(ctx, x, y, r);
    ctx.fillStyle = radial(ctx, x, y, 0.5, r, [[0, '#5a9a45'], [1, '#22501f']], -2, -2);
    ctx.fill();
  }
  if (berries) {
    for (let i = 0; i < 7; i++) {
      const a = rnd.frac() * Math.PI * 2, d = rnd.realInRange(3, 11);
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d;
      circle(ctx, x, y, 2.4); ctx.fillStyle = berries === 'red' ? '#c0252e' : '#4a1238'; ctx.fill();
      if (berries === 'red') { circle(ctx, x - 0.7, y - 0.8, 0.8); ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.fill(); }
    }
  }
}

// A clump of waist-high grass seen from above: blades fanning out from a few roots.
function drawTallGrass(ctx, w, h, rnd) {
  ctx.lineCap = 'round';
  for (let i = 0; i < 150; i++) {
    const a = rnd.realInRange(0, Math.PI * 2), r = Math.sqrt(rnd.frac());
    const x = w / 2 + Math.cos(a) * r * (w / 2 - 16), y = h / 2 + Math.sin(a) * r * (h / 2 - 16);
    const lean = rnd.realInRange(-9, 9), len = rnd.between(9, 16);
    ctx.strokeStyle = css(rnd.pick([0x4f7a2c, 0x638f35, 0x7ba344, 0x94b455, 0x3f6625]), 0.95);
    ctx.lineWidth = rnd.realInRange(1.6, 3);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + lean * 0.2, y - len * 0.6, x + lean, y - len);
    ctx.stroke();
  }
}

// The Cornucopia: a great golden horn on its side, its mouth to the left and supplies spilling out.
function drawCornucopia(ctx) {
  const ribs = 34, along = (k) => ({ x: 52 + k * 116, y: 76 - Math.sin(k * 2.2) * 26 + k * k * 34, r: 46 * (1 - k) ** 0.85 + 3 });
  for (let i = ribs; i >= 0; i--) { // from the tail to the mouth
    const { x, y, r } = along(i / ribs), band = i % 6 === 0, tilt = 0.32 - (i / ribs) * 0.5;
    ellipse(ctx, x, y, r * 0.42, r, tilt);
    const g = ctx.createLinearGradient(x, y - r, x, y + r);
    (band ? ['#fff0b0', '#d9a93c', '#7a5312'] : ['#ffe58f', '#c9942c', '#6b4710']).forEach((c, n) => g.addColorStop([0.05, 0.45, 1][n], c));
    ctx.fillStyle = g; ctx.fill();
    if (band) { ctx.strokeStyle = 'rgba(70,42,6,0.75)'; ctx.lineWidth = 1.6; ctx.stroke(); }
  }
  const mouth = along(0);
  ellipse(ctx, mouth.x, mouth.y, mouth.r * 0.42, mouth.r, 0.32); ctx.strokeStyle = '#5c3c0a'; ctx.lineWidth = 6; ctx.stroke(); ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 3; ctx.stroke();
  ellipse(ctx, mouth.x, mouth.y, mouth.r * 0.36, mouth.r * 0.9, 0.32); ctx.fillStyle = radial(ctx, mouth.x + 6, mouth.y, 2, 44, [[0, '#0e0904'], [1, '#4a3210']]); ctx.fill();
  const crate = (x, y, w, base) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; roundRect(ctx, x + 3, y + 4, w, w * 0.85, 3); ctx.fill();
    ctx.fillStyle = radial(ctx, x + w / 2, y + w / 2, 1, w, [[0, css(base, 1, 0.25)], [1, css(base, 1, -0.3)]], -w * 0.3, -w * 0.3); roundRect(ctx, x, y, w, w * 0.85, 3); ctx.fill();
    ctx.strokeStyle = 'rgba(20,14,8,0.7)'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.strokeStyle = css(base, 0.9, -0.45); ctx.beginPath(); ctx.moveTo(x + 2, y + w * 0.42); ctx.lineTo(x + w - 2, y + w * 0.42); ctx.stroke();
  };
  crate(42, 88, 24, 0x8a6a40); crate(20, 96, 21, 0x5f7350); crate(26, 70, 20, 0x9a7444); crate(8, 78, 15, 0x5b7a94); crate(36, 52, 16, 0x5f7350);
}

// ---------- the ground (built per arena, with ponds) ----------
function generateGround(arena) {
  const { ponds, seed, site: { look, creek } } = arena;
  const rnd = new Phaser.Math.RandomDataGenerator([`ground-${seed}`]);
  const { from, to, size } = LAND, spread = (size / CFG.WORLD) ** 2; // counts below are for the arena alone
  canvasTex(arena, 'ground', size, size, (ctx) => {
    ctx.translate(-from, -from); // paint in world coordinates
    ctx.fillStyle = look.soil;
    ctx.fillRect(from, from, size, size);
    for (let i = 0; i < 1100 * spread; i++) {
      const x = rnd.between(from, to), y = rnd.between(from, to), r = rnd.between(30, 170);
      const c = rnd.pick(look.patches);
      ctx.fillStyle = radial(ctx, x, y, 0, r, [[0, c.replace('#', '#') + '55'], [1, c + '00']]);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    paintBiomes(ctx, arena, rnd);
    // trampled earth around the Cornucopia
    ctx.fillStyle = radial(ctx, CENTER, CENTER, 0, 380, [[0, 'rgba(146,118,76,0.95)'], [0.55, 'rgba(128,104,66,0.7)'], [1, 'rgba(110,92,58,0)']]);
    ctx.fillRect(CENTER - 380, CENTER - 380, 760, 760);
    for (let i = 0; i < 40 * spread; i++) {
      const x = rnd.between(from, to), y = rnd.between(from, to), r = rnd.between(25, 70);
      ctx.fillStyle = radial(ctx, x, y, 0, r, [[0, 'rgba(120,98,62,0.55)'], [1, 'rgba(120,98,62,0)']]);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    if (creek) paintCreek(ctx, arena, rnd);
    paintBiomeDetails(ctx, arena, rnd);
    paintMud(ctx, arena.mud, rnd);
    if (arena.hasDrought()) paintDrought(ctx, arena, rnd);
    if (arena.dial) paintBeds(ctx, arena.beds, rnd); // the water in them comes and goes, so each view draws it (js/hours.js)
    if (arena.river) paintRiver(ctx, arena.river, false);
    // ponds: muddy bank, sand, depth gradient
    if (!arena.dial) ponds.forEach((p) => {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(1, p.ry / p.rx);
      circle(ctx, 0, 0, p.rx + 22);
      ctx.fillStyle = radial(ctx, 0, 0, p.rx, p.rx + 22, [[0, 'rgba(110,92,58,0.9)'], [1, 'rgba(110,92,58,0)']]);
      ctx.fill();
      circle(ctx, 0, 0, p.rx + 7); ctx.fillStyle = '#a8946a'; ctx.fill();
      circle(ctx, 0, 0, p.rx);
      ctx.fillStyle = radial(ctx, 0, 0, 0, p.rx, [[0, '#155577'], [0.6, '#1f7396'], [0.88, '#3f9db4'], [0.97, '#7cc6c8'], [1, '#cfeadf']]);
      ctx.fill();
      ctx.restore();
    });
    if (arena.river) paintRiver(ctx, arena.river, true);
    if (arena.lake) paintLake(ctx, arena.lake);
    // grass tufts, batched by colour for speed
    look.tufts.forEach((c) => {
      ctx.strokeStyle = c;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 2600 * spread; i++) {
        const x = rnd.between(from, to), y = rnd.between(from, to);
        if (Math.hypot(x - CENTER, y - CENTER) < 220 || arena.inPond(x, y) || arena.inBed({ x, y })) continue;
        if (ponds.some((p) => ((x - p.x) / (p.rx + 8)) ** 2 + ((y - p.y) / (p.ry + 8)) ** 2 < 1)) continue;
        for (let b = -1; b <= 1; b++) { ctx.moveTo(x + b * 1.5, y); ctx.lineTo(x + b * 3, y - rnd.between(3, 6)); }
      }
      ctx.stroke();
    });
    // flowers
    for (let i = 0; look.flowers.length && i < 450 * spread; i++) {
      const x = rnd.between(from, to), y = rnd.between(from, to);
      if (Math.hypot(x - CENTER, y - CENTER) < 300 || arena.inPond(x, y) || arena.inBed({ x, y })) continue;
      if (ponds.some((p) => ((x - p.x) / (p.rx + 10)) ** 2 + ((y - p.y) / (p.ry + 10)) ** 2 < 1)) continue;
      ctx.fillStyle = rnd.pick(look.flowers);
      circle(ctx, x, y, rnd.realInRange(1, 1.8)); ctx.fill();
    }
    // reeds along pond edges
    (arena.dial ? arena.beds.ponds : ponds).forEach((p) => {
      for (let i = 0; i < 26; i++) {
        const a = rnd.frac() * Math.PI * 2;
        const k = rnd.realInRange(0.95, 1.08);
        const x = p.x + Math.cos(a) * p.rx * k, y = p.y + Math.sin(a) * p.ry * k;
        ctx.strokeStyle = rnd.pick(['#4f6b2c', '#6b8a3a', '#3e5622']);
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        for (let b = 0; b < 4; b++) { ctx.moveTo(x, y); ctx.lineTo(x + rnd.between(-5, 5), y - rnd.between(6, 12)); }
        ctx.stroke();
      }
      for (let i = 0; i < 12; i++) {
        const a = rnd.frac() * Math.PI * 2;
        const x = p.x + Math.cos(a) * (p.rx + 9), y = p.y + Math.sin(a) * (p.ry + 9);
        ctx.fillStyle = rnd.pick(['#8c877a', '#a09a8a', '#6f6a5e']);
        ellipse(ctx, x, y, rnd.realInRange(2, 4), rnd.realInRange(1.5, 3)); ctx.fill();
      }
    });
    if (arena.isSnowy()) paintSnow(ctx, arena, rnd);
    paintBorder(ctx, arena, rnd);
  }, 1);
}

// ---------- everything else, generated once at boot ----------
function generateArt(scene) {
  const rnd = new Phaser.Math.RandomDataGenerator(['art']);

  const yours = Object.values(CHARACTERS).flatMap(({ you, partner }) => [you, partner]);
  new Map([...ALL_TRIBUTES, ...yours].map((info) => [info.key, info])).forEach((info) => {
    tributeSheet(scene, info);
    canvasTex(scene, `${info.key}_portrait`, 96, 96, (ctx) => drawPortrait(ctx, 48, 48, 46, info.look));
  });

  canvasTex(scene, 'shadow', 40, 24, (ctx) => {
    ctx.save(); ctx.translate(20, 12); ctx.scale(1, 0.6);
    circle(ctx, 0, 0, 19);
    ctx.fillStyle = radial(ctx, 0, 0, 2, 19, [[0, 'rgba(0,0,0,0.45)'], [1, 'rgba(0,0,0,0)']]);
    ctx.fill(); ctx.restore();
  });
  canvasTex(scene, 'treeShadow', 120, 96, (ctx) => {
    ctx.save(); ctx.translate(60, 48); ctx.scale(1, 0.78);
    circle(ctx, 0, 0, 58);
    ctx.fillStyle = radial(ctx, 0, 0, 20, 58, [[0, 'rgba(0,0,0,0.38)'], [1, 'rgba(0,0,0,0)']]);
    ctx.fill(); ctx.restore();
  });

  const leafColors = [0x4a8a35, 0x6b9a38, 0x35803f];
  leafColors.forEach((c, i) => canvasTex(scene, `tree${i}`, 104, 104, (ctx) => drawCanopy(ctx, 52, 52, 44, c, rnd)));
  [0x1f6b35, 0x2b7a34, 0x17592f].forEach((c, i) => canvasTex(scene, `jungle${i}`, 104, 104, (ctx) => drawCanopy(ctx, 52, 52, 49, c, new Phaser.Math.RandomDataGenerator([`jungle${i}`]))));
  [0x5f9a3c, 0x74a844].forEach((c, i) => canvasTex(scene, `palm${i}`, 104, 104, (ctx) => drawPalm(ctx, 52, 52, 48, c, new Phaser.Math.RandomDataGenerator([`palm${i}`]))));
  [0x8a9a58, 0x7c8f5a, 0x98a064].forEach((c, i) => canvasTex(scene, `juniper${i}`, 104, 104, (ctx) => drawJuniper(ctx, 52, 52, 43, c, new Phaser.Math.RandomDataGenerator([`juniper${i}`]))));
  for (let i = 0; i < 3; i++) canvasTex(scene, `butte${i}`, 120, 120, (ctx) => drawButte(ctx, 60, 60, 50, new Phaser.Math.RandomDataGenerator([`butte${i}`])));
  canvasTex(scene, 'pine0', 104, 104, (ctx) => drawPine(ctx, 52, 52, 48, 0x2c6a48, rnd));
  canvasTex(scene, 'pine1', 104, 104, (ctx) => drawPine(ctx, 52, 52, 42, 0x357a50, rnd));
  for (let i = 0; i < 3; i++) canvasTex(scene, `rock${i}`, 56, 56, (ctx) => drawRock(ctx, 28, 28, 21, rnd));

  canvasTex(scene, 'bush', 44, 44, (ctx) => drawBush(ctx, 22, 22, 'red', new Phaser.Math.RandomDataGenerator(['bush'])));
  canvasTex(scene, 'nightlock', 44, 44, (ctx) => drawBush(ctx, 22, 22, 'black', new Phaser.Math.RandomDataGenerator(['bush'])));
  canvasTex(scene, 'bush_empty', 44, 44, (ctx) => drawBush(ctx, 22, 22, null, new Phaser.Math.RandomDataGenerator(['bush'])));
  for (let i = 0; i < 3; i++) canvasTex(scene, `grass${i}`, 128, 116, (ctx) => drawTallGrass(ctx, 128, 116, new Phaser.Math.RandomDataGenerator([`grass${i}`])));
  canvasTex(scene, 'cornucopia', 196, 140, drawCornucopia);
  canvasTex(scene, 'trunk', 32, 32, (ctx) => {
    ctx.strokeStyle = '#5a3f28'; ctx.lineCap = 'round'; ctx.lineWidth = 5;
    for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; ctx.beginPath(); ctx.moveTo(16, 16); ctx.lineTo(16 + Math.cos(a) * 11, 16 + Math.sin(a) * 11); ctx.stroke(); } // roots
    circle(ctx, 16, 16, 9); ctx.fillStyle = radial(ctx, 16, 16, 0, 9, [[0, '#8a6644'], [1, '#5f4229']], -3, -3); ctx.fill();
  });
  // items
  canvasTex(scene, 'knife', 36, 16, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, 19, 11, 15, 3); ctx.fill();
    ctx.fillStyle = '#4a3020'; roundRect(ctx, 2, 5.5, 11, 5, 2); ctx.fill();
    ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 1;
    for (let x = 4; x < 13; x += 3) { ctx.beginPath(); ctx.moveTo(x, 5.5); ctx.lineTo(x + 1, 10.5); ctx.stroke(); }
    ctx.fillStyle = '#8d969d'; ctx.fillRect(13, 3, 2.5, 10);
    const g = ctx.createLinearGradient(0, 5, 0, 11);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#d5dce2'); g.addColorStop(1, '#8e99a2');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(15.5, 5.2); ctx.lineTo(32, 7.4); ctx.lineTo(34.5, 8.4); ctx.lineTo(15.5, 10.8); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,60,0.6)'; ctx.stroke();
  });
  canvasTex(scene, 'food', 26, 22, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, 14, 18, 11, 3); ctx.fill();
    ctx.fillStyle = radial(ctx, 13, 12, 1, 12, [[0, '#b48654'], [1, '#6e4a26']], -3, -3);
    roundRect(ctx, 3, 4, 20, 14, 4); ctx.fill();
    ctx.strokeStyle = '#4a3016'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.strokeStyle = '#d9c08a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(13, 4); ctx.lineTo(13, 18); ctx.stroke();
    ctx.fillStyle = '#e8d6a6'; roundRect(ctx, 6, 8, 5, 4, 1); ctx.fill();
  });
  canvasTex(scene, 'water', 18, 28, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, 10, 25, 7, 2.5); ctx.fill();
    const g = ctx.createLinearGradient(3, 0, 15, 0);
    g.addColorStop(0, 'rgba(60,150,220,0.95)'); g.addColorStop(0.4, 'rgba(150,210,250,0.95)'); g.addColorStop(1, 'rgba(40,110,180,0.95)');
    ctx.fillStyle = g; roundRect(ctx, 3, 8, 12, 17, 4); ctx.fill();
    ctx.strokeStyle = 'rgba(20,60,100,0.8)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.fillStyle = '#e2e6ea'; roundRect(ctx, 5.5, 2, 7, 6, 1.5); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fillRect(5, 11, 2, 10);
  });

  canvasTex(scene, 'spear', 64, 14, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, 33, 10, 28, 2.5); ctx.fill();
    ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(3, 7); ctx.lineTo(50, 7); ctx.stroke();
    ctx.fillStyle = '#3a2a1a'; ctx.fillRect(48, 4.5, 4, 5);
    const g = ctx.createLinearGradient(0, 3, 0, 11); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#8e99a2');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(51, 2.5); ctx.lineTo(63, 7); ctx.lineTo(51, 11.5); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,60,0.6)'; ctx.lineWidth = 1; ctx.stroke();
  });
  canvasTex(scene, 'axe', 40, 28, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, 21, 22, 16, 3); ctx.fill();
    ctx.strokeStyle = '#6e4a28'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(3, 20); ctx.lineTo(30, 14); ctx.stroke();
    const g = ctx.createLinearGradient(26, 2, 36, 16); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#8e99a2');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(25, 13); ctx.lineTo(25, 8); ctx.quadraticCurveTo(29, 1, 37, 2); ctx.quadraticCurveTo(34, 9, 35, 14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,60,0.7)'; ctx.lineWidth = 1; ctx.stroke();
  });
  canvasTex(scene, 'sword', 52, 18, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, 27, 14, 23, 2.5); ctx.fill();
    circle(ctx, 4, 8, 2.8); ctx.fillStyle = '#b8923c'; ctx.fill();
    ctx.fillStyle = '#4a2f22'; roundRect(ctx, 5, 6, 9, 4, 1.5); ctx.fill();
    ctx.fillStyle = '#b8923c'; roundRect(ctx, 13.5, 1.5, 3, 13, 1.4); ctx.fill();
    const g = ctx.createLinearGradient(0, 4, 0, 12); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#d5dce2'); g.addColorStop(1, '#8e99a2');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(16.5, 5); ctx.lineTo(44, 5.6); ctx.lineTo(50, 8); ctx.lineTo(44, 10.4); ctx.lineTo(16.5, 11); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(40,50,60,0.6)'; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(18, 8); ctx.lineTo(42, 8); ctx.stroke();
  });
  canvasTex(scene, 'trident', 66, 20, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, 33, 17, 28, 2.2); ctx.fill();
    ctx.strokeStyle = '#3f5a63'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(3, 9); ctx.lineTo(47, 9); ctx.stroke();
    drawProngs(ctx, 48, 9, 13, 6.5);
  });
  canvasTex(scene, 'sling', 34, 26, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(ctx, 18, 22, 13, 2.5); ctx.fill();
    ctx.strokeStyle = '#c9ad78'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(3, 4); ctx.quadraticCurveTo(10, 20, 23, 15); ctx.moveTo(8, 2); ctx.quadraticCurveTo(20, 2, 25, 11); ctx.stroke();
    ellipse(ctx, 25, 14, 6.5, 5, 0.6); ctx.fillStyle = '#7a5230'; ctx.fill();
    circle(ctx, 25, 13.5, 3.4); ctx.fillStyle = radial(ctx, 24, 12.5, 0.5, 4, [[0, '#c4c3ba'], [1, '#84837b']]); ctx.fill();
  });
  canvasTex(scene, 'pebble', 10, 10, (ctx) => { circle(ctx, 5, 5, 4); ctx.fillStyle = radial(ctx, 4, 4, 0.5, 5, [[0, '#d0cfc6'], [1, '#77766e']]); ctx.fill(); });
  canvasTex(scene, 'branch', 46, 22, (ctx) => {
    ctx.strokeStyle = '#6b4a2b'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(3, 13); ctx.lineTo(27, 11); ctx.moveTo(15, 12); ctx.lineTo(20, 17); ctx.stroke();
    ctx.strokeStyle = '#241a14'; ctx.lineWidth = 4.6;
    ctx.beginPath(); ctx.moveTo(25, 11); ctx.lineTo(31, 11); ctx.stroke();
    drawFlame(ctx, 31, 11, 7.5);
  });
  canvasTex(scene, 'bow', 26, 46, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(ctx, 14, 40, 9, 2.5); ctx.fill();
    ctx.strokeStyle = 'rgba(240,235,220,0.9)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(7, 3); ctx.lineTo(7, 42); ctx.stroke();
    ctx.strokeStyle = '#6b4222'; ctx.lineWidth = 3.4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(7, 3); ctx.quadraticCurveTo(30, 22, 7, 42); ctx.stroke();
    ctx.fillStyle = '#3a2412'; roundRect(ctx, 15, 19, 5, 7, 2); ctx.fill();
  });
  canvasTex(scene, 'arrows', 34, 20, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.25)'; ellipse(ctx, 17, 16, 14, 2.5); ctx.fill();
    [5, 9, 13].forEach((y, i) => {
      ctx.strokeStyle = '#c8a06a'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.moveTo(4 + i, y); ctx.lineTo(28 + i, y - 1); ctx.stroke();
      ctx.fillStyle = '#c9d1d8'; ctx.beginPath(); ctx.moveTo(28 + i, y - 3); ctx.lineTo(33, y - 1); ctx.lineTo(28 + i, y + 1); ctx.fill();
      ctx.fillStyle = '#d9483b'; ctx.beginPath(); ctx.moveTo(3 + i, y - 2.5); ctx.lineTo(8 + i, y); ctx.lineTo(3 + i, y + 2.5); ctx.fill();
    });
    ctx.fillStyle = '#5a3a1e'; ctx.fillRect(15, 3, 3, 12);
  });
  canvasTex(scene, 'arrow', 28, 8, (ctx) => {
    ctx.strokeStyle = '#d9b07a'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(3, 4); ctx.lineTo(22, 4); ctx.stroke();
    ctx.fillStyle = '#e6ecf0'; ctx.beginPath(); ctx.moveTo(21, 1); ctx.lineTo(28, 4); ctx.lineTo(21, 7); ctx.fill();
    ctx.fillStyle = '#e0503f'; ctx.beginPath(); ctx.moveTo(0, 1); ctx.lineTo(6, 4); ctx.lineTo(0, 7); ctx.fill();
  });

  canvasTex(scene, 'meat', 26, 20, (ctx) => {
    ctx.fillStyle = 'rgba(0,0,0,0.3)'; ellipse(ctx, 14, 16, 10, 3); ctx.fill();
    ctx.strokeStyle = '#efe6d2'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(4, 5); ctx.lineTo(10, 9); ctx.stroke();
    ellipse(ctx, 15, 10, 8.5, 6.5, 0.3);
    ctx.fillStyle = radial(ctx, 15, 10, 1, 9, [[0, '#d9605a'], [1, '#8a2f2a']], -2, -2); ctx.fill();
    ctx.strokeStyle = '#f3d6c8'; ctx.lineWidth = 1.2; ellipse(ctx, 15, 10, 8.5, 6.5, 0.3); ctx.stroke();
  });
  canvasTex(scene, 'ic_wood', 26, 22, (ctx) => {
    [[3, 13, '#7d5631'], [6, 7, '#6e4a2a']].forEach(([x, y, c]) => {
      ctx.fillStyle = c; roundRect(ctx, x, y, 18, 6, 3); ctx.fill();
      ellipse(ctx, x + 17, y + 3, 2.6, 3); ctx.fillStyle = '#d8b989'; ctx.fill();
      ctx.strokeStyle = '#9a7448'; ctx.lineWidth = 0.7; ellipse(ctx, x + 17, y + 3, 1.3, 1.6); ctx.stroke();
    });
  });
  generateLandArt(scene);
  canvasTex(scene, 'shelter', 96, 70, (ctx) => drawShelter(ctx, 96, 70));
  canvasTex(scene, 'chip', 8, 6, (ctx) => { ctx.fillStyle = '#c9a26a'; roundRect(ctx, 0, 1, 8, 4, 1.5); ctx.fill(); });
  Object.keys(ANIMALS).forEach((k) => makeAnimalSheets(scene, k));
  canvasTex(scene, 'bones', 44, 30, (ctx) => { // ribs, a long bone and a skull
    ctx.strokeStyle = '#e6dcc2'; ctx.lineCap = 'round'; ctx.lineWidth = 2;
    [0, 1, 2, 3].forEach((i) => { ctx.beginPath(); ctx.moveTo(8 + i * 5, 6); ctx.quadraticCurveTo(3 + i * 5, 13, 9 + i * 5, 19); ctx.stroke(); });
    ctx.lineWidth = 2.6; ctx.beginPath(); ctx.moveTo(6, 6); ctx.lineTo(26, 5); ctx.moveTo(24, 25); ctx.lineTo(39, 20); ctx.stroke();
    circle(ctx, 34, 9, 4.6); ctx.fillStyle = '#efe7d2'; ctx.fill(); ellipse(ctx, 38, 11, 3.4, 2.4, 0.4); ctx.fill();
    ctx.fillStyle = '#4a3a24'; circle(ctx, 34.5, 7.6, 1.2); ctx.fill(); circle(ctx, 33.4, 11, 1.2); ctx.fill();
  });

  // particles + effects
  canvasTex(scene, 'dust', 16, 16, (ctx) => { circle(ctx, 8, 8, 8); ctx.fillStyle = radial(ctx, 8, 8, 0, 8, [[0, 'rgba(200,180,140,0.9)'], [1, 'rgba(200,180,140,0)']]); ctx.fill(); });
  canvasTex(scene, 'flame', 24, 36, (ctx) => {
    ctx.beginPath(); ctx.moveTo(12, 0); ctx.quadraticCurveTo(26, 22, 12, 35); ctx.quadraticCurveTo(-2, 22, 12, 0);
    ctx.fillStyle = radial(ctx, 12, 25, 0, 24, [[0, 'rgba(255,240,170,1)'], [0.35, 'rgba(255,160,50,0.9)'], [1, 'rgba(210,50,20,0)']]); ctx.fill();
  });
  canvasTex(scene, 'fog', 96, 96, (ctx) => { circle(ctx, 48, 48, 48); ctx.fillStyle = radial(ctx, 48, 48, 0, 48, [[0, 'rgba(255,255,255,0.8)'], [1, 'rgba(255,255,255,0)']]); ctx.fill(); });
  canvasTex(scene, 'blood', 12, 12, (ctx) => { ctx.fillStyle = 'rgba(140,16,16,0.85)'; circle(ctx, 5, 6, 3.6); ctx.fill(); circle(ctx, 9, 3, 1.5); ctx.fill(); });
  canvasTex(scene, 'spark', 10, 10, (ctx) => { circle(ctx, 5, 5, 5); ctx.fillStyle = radial(ctx, 5, 5, 0, 5, [[0, 'rgba(255,255,255,1)'], [1, 'rgba(255,230,180,0)']]); ctx.fill(); });
  canvasTex(scene, 'splash', 12, 12, (ctx) => { circle(ctx, 6, 6, 6); ctx.fillStyle = radial(ctx, 6, 6, 0, 6, [[0, 'rgba(200,235,255,0.9)'], [1, 'rgba(200,235,255,0)']]); ctx.fill(); });
  canvasTex(scene, 'waves', 128, 128, (ctx) => {
    ctx.strokeStyle = 'rgba(220,240,255,0.7)';
    ctx.lineWidth = 1.4;
    const wr = new Phaser.Math.RandomDataGenerator(['waves']);
    for (let i = 0; i < 26; i++) {
      const x = wr.between(0, 128), y = wr.between(0, 128), len = wr.between(10, 22);
      ctx.beginPath();
      for (let k = 0; k <= len; k++) ctx.lineTo(x + k, y + Math.sin(k / 3) * 1.6);
      ctx.stroke();
    }
  }, 1); // tiled, and only a texture of plain size can be
  canvasTex(scene, 'grain', 256, 256, (ctx) => { // the fine texture of the ground, laid over the painted land
    const gr = new Phaser.Math.RandomDataGenerator(['grain']);
    for (let i = 0; i < 1500; i++) {
      const x = gr.between(4, 252), y = gr.between(8, 252);
      ctx.strokeStyle = gr.frac() < 0.5 ? 'rgba(255,255,210,0.2)' : 'rgba(10,20,5,0.2)'; ctx.lineWidth = gr.realInRange(0.8, 1.6);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + gr.realInRange(-2.5, 2.5), y - gr.realInRange(2, 6)); ctx.stroke();
    }
  }, 1);
  canvasTex(scene, 'clouds', 512, 512, (ctx) => { // their shadows. Wraps round at the edges.
    const cr = new Phaser.Math.RandomDataGenerator(['clouds']);
    for (let i = 0; i < 26; i++) {
      const cx = cr.pick([120, 370]) + cr.between(-90, 90), cy = cr.pick([130, 390]) + cr.between(-50, 50), r = cr.between(35, 80);
      [-512, 0, 512].forEach((dx) => [-512, 0, 512].forEach((dy) => { ctx.fillStyle = radial(ctx, cx + dx, cy + dy, 0, r, [[0, 'rgba(8,16,30,0.5)'], [1, 'rgba(8,16,30,0)']]); ctx.fillRect(cx + dx - r, cy + dy - r, r * 2, r * 2); }));
    }
  }, 1);
  canvasTex(scene, 'vignette', CFG.WIDTH, CFG.HEIGHT, (ctx) => {
    const g = ctx.createRadialGradient(CFG.WIDTH / 2, CFG.HEIGHT / 2, CFG.HEIGHT * 0.35, CFG.WIDTH / 2, CFG.HEIGHT / 2, CFG.WIDTH * 0.62);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.38)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, CFG.WIDTH, CFG.HEIGHT);
  });
  canvasTex(scene, 'eyepieces', CFG.WIDTH, CFG.HEIGHT, (ctx) => { // what binoculars leave of the view: two circles run together
    ctx.fillStyle = '#05070a'; ctx.fillRect(0, 0, CFG.WIDTH, CFG.HEIGHT);
    ctx.globalCompositeOperation = 'destination-out';
    [-150, 150].forEach((dx) => { const x = CFG.WIDTH / 2 + dx; ctx.fillStyle = radial(ctx, x, CFG.HEIGHT / 2, 0, 290, [[0, '#000'], [0.94, '#000'], [1, 'rgba(0,0,0,0)']]); circle(ctx, x, CFG.HEIGHT / 2, 290); ctx.fill(); });
  });

  // HUD icons (24px)
  canvasTex(scene, 'ic_heart', 24, 24, (ctx) => {
    ctx.fillStyle = '#e5484d';
    ctx.beginPath(); ctx.moveTo(12, 20); ctx.bezierCurveTo(2, 13, 2, 5, 7.5, 5); ctx.bezierCurveTo(10, 5, 12, 7, 12, 9);
    ctx.bezierCurveTo(12, 7, 14, 5, 16.5, 5); ctx.bezierCurveTo(22, 5, 22, 13, 12, 20); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; circle(ctx, 8, 9, 2); ctx.fill();
  });
  canvasTex(scene, 'ic_food', 24, 24, (ctx) => {
    ctx.fillStyle = '#d98a3a'; ellipse(ctx, 10, 10, 7, 6, -0.6); ctx.fill();
    ctx.fillStyle = '#f2e2c4'; ctx.save(); ctx.translate(15, 15); ctx.rotate(-0.6); ctx.fillRect(-1.5, 0, 3, 6); circle(ctx, -2, 6, 2); ctx.fill(); circle(ctx, 2, 6, 2); ctx.fill(); ctx.restore();
  });
  canvasTex(scene, 'ic_water', 24, 24, (ctx) => {
    ctx.fillStyle = '#3ea0e8';
    ctx.beginPath(); ctx.moveTo(12, 3); ctx.bezierCurveTo(12, 3, 5, 11, 5, 15); ctx.arc(12, 15, 7, Math.PI, 0, true); ctx.bezierCurveTo(19, 11, 12, 3, 12, 3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; circle(ctx, 9.5, 15, 2); ctx.fill();
  });
  canvasTex(scene, 'ic_stamina', 24, 24, (ctx) => {
    ctx.fillStyle = '#8fc45a';
    ctx.beginPath(); [[14, 2], [5, 13.5], [11, 13.5], [9, 22], [19, 9.5], [12.5, 9.5]].forEach(([x, y]) => ctx.lineTo(x, y)); ctx.closePath(); ctx.fill();
  });
  canvasTex(scene, 'ic_fist', 32, 32, (ctx) => {
    ctx.fillStyle = '#e0b48f'; roundRect(ctx, 7, 9, 18, 15, 5); ctx.fill();
    ctx.strokeStyle = '#8a5f42'; ctx.lineWidth = 1.2; ctx.stroke();
    for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(12 + i * 4.5, 9); ctx.lineTo(12 + i * 4.5, 15); ctx.stroke(); }
    ctx.fillStyle = '#d29f7b'; roundRect(ctx, 4, 13, 6, 9, 3); ctx.fill(); ctx.stroke();
  });
  canvasTex(scene, 'ic_hit', 24, 24, (ctx) => { // a burst, where a blow lands
    ctx.beginPath();
    for (let i = 0; i < 16; i++) { const r = i % 2 ? 5 : 11, a = (i * Math.PI) / 8; ctx.lineTo(12 + Math.cos(a) * r, 12 + Math.sin(a) * r); }
    ctx.closePath(); ctx.fillStyle = radial(ctx, 12, 12, 0, 11, [[0, '#fff6c8'], [0.5, '#ffc83d'], [1, '#f07a24']]); ctx.fill();
  });
  canvasTex(scene, 'campfire', 28, 30, (ctx) => {
    ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(4, 27); ctx.lineTo(24, 21); ctx.moveTo(4, 21); ctx.lineTo(24, 27); ctx.stroke();
    [['#f07a24', 1], ['#ffd166', 0.55]].forEach(([color, k]) => {
      ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(14, 23 - 22 * k); ctx.quadraticCurveTo(14 + 13 * k, 23 - 8 * k, 14 + 5 * k, 23); ctx.lineTo(14 - 5 * k, 23); ctx.quadraticCurveTo(14 - 13 * k, 23 - 8 * k, 14, 23 - 22 * k); ctx.fill();
    });
  });
  canvasTex(scene, 'cloak', 28, 30, (ctx) => {
    ctx.beginPath(); ctx.moveTo(10, 3); ctx.lineTo(18, 3); ctx.quadraticCurveTo(25, 12, 26, 27); ctx.quadraticCurveTo(14, 31, 2, 27); ctx.quadraticCurveTo(3, 12, 10, 3);
    ctx.fillStyle = radial(ctx, 14, 12, 1, 18, [[0, '#a87c50'], [1, '#6e4b2b']]); ctx.fill(); ctx.strokeStyle = '#4a3018'; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, 8); ctx.lineTo(14, 28); ctx.stroke();
    ellipse(ctx, 14, 5, 7, 3.6); ctx.fillStyle = '#d9c3a0'; ctx.fill();
  });
  canvasTex(scene, 'ic_sun', 20, 20, (ctx) => {
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2;
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; ctx.beginPath(); ctx.moveTo(10 + Math.cos(a) * 6, 10 + Math.sin(a) * 6); ctx.lineTo(10 + Math.cos(a) * 9, 10 + Math.sin(a) * 9); ctx.stroke(); }
    ctx.fillStyle = '#ffd166'; circle(ctx, 10, 10, 4.5); ctx.fill();
  });
  canvasTex(scene, 'ic_moon', 20, 20, (ctx) => {
    ctx.fillStyle = '#cfd8ff'; circle(ctx, 10, 10, 7); ctx.fill();
    ctx.globalCompositeOperation = 'destination-out'; circle(ctx, 13.5, 7.5, 6); ctx.fill(); ctx.globalCompositeOperation = 'source-over';
  });

  // Title / menu backdrop: a meadow with trees
  canvasTex(scene, 'menuBg', CFG.WIDTH, CFG.HEIGHT, (ctx) => {
    const mr = new Phaser.Math.RandomDataGenerator(['menu']);
    ctx.fillStyle = '#3f5f2b'; ctx.fillRect(0, 0, CFG.WIDTH, CFG.HEIGHT);
    for (let i = 0; i < 260; i++) {
      const x = mr.between(0, CFG.WIDTH), y = mr.between(0, CFG.HEIGHT), r = mr.between(30, 130);
      const c = mr.pick(['#3f5f2b', '#56763a', '#5f7f3e', '#47672f']);
      ctx.fillStyle = radial(ctx, x, y, 0, r, [[0, c + '66'], [1, c + '00']]);
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 26; i++) {
      const x = mr.between(-30, CFG.WIDTH + 30), y = mr.pick([mr.between(-30, 130), mr.between(520, 680)]);
      if (mr.frac() < 0.4) drawPine(ctx, x, y, mr.between(38, 52), 0x2c6a48, mr);
      else drawCanopy(ctx, x, y, mr.between(38, 54), mr.pick(leafColors), mr);
    }
    const g = ctx.createLinearGradient(0, 0, 0, CFG.HEIGHT);
    g.addColorStop(0, 'rgba(5,8,15,0.55)'); g.addColorStop(0.5, 'rgba(5,8,15,0.75)'); g.addColorStop(1, 'rgba(5,8,15,0.55)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, CFG.WIDTH, CFG.HEIGHT);
  });
  // Over that picture behind a page of words
  canvasTex(scene, 'pageShade', CFG.WIDTH, CFG.HEIGHT, (ctx) => { ctx.fillStyle = 'rgba(10,16,12,0.88)'; ctx.fillRect(0, 0, CFG.WIDTH, CFG.HEIGHT); });
  // Over the title's picture, so that its words can be read: the name, the menu at the right and the choices along the bottom
  canvasTex(scene, 'titleShade', CFG.WIDTH, CFG.HEIGHT, (ctx) => {
    const shade = (x0, y0, x1, y1, stops) => {
      const g = ctx.createLinearGradient(x0, y0, x1, y1);
      stops.forEach(([at, alpha]) => g.addColorStop(at, `rgba(10,16,12,${alpha})`));
      ctx.fillStyle = g; ctx.fillRect(0, 0, CFG.WIDTH, TITLE_STRIP.y);
    };
    shade(0, 0, 0, 180, [[0, 0.72], [0.7, 0.45], [1, 0]]);
    shade(400, 0, CFG.WIDTH, 0, [[0, 0], [0.32, 0.55], [0.7, 0.84], [1, 0.84]]);
    ctx.fillStyle = 'rgba(10,16,12,0.9)'; ctx.fillRect(0, TITLE_STRIP.y, CFG.WIDTH, TITLE_STRIP.height);
  });
  // Light round a face in the sky
  canvasTex(scene, 'skyGlow', 150, 150, (ctx) => { ctx.fillStyle = radial(ctx, 75, 75, 40, 75, [[0, 'rgba(159,190,255,0.55)'], [0.35, 'rgba(159,190,255,0.2)'], [1, 'rgba(159,190,255,0)']]); ctx.fillRect(0, 0, 150, 150); });
  // Over the arena at the end of a day, for the fallen and the words round them
  canvasTex(scene, 'nightShade', CFG.WIDTH, CFG.HEIGHT, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, CFG.HEIGHT);
    [[0, 0.84], [0.28, 0.6], [0.7, 0.5], [0.8, 0.78], [1, 0.88]].forEach(([at, alpha]) => g.addColorStop(at, `rgba(5,9,26,${alpha})`));
    ctx.fillStyle = g; ctx.fillRect(0, 0, CFG.WIDTH, CFG.HEIGHT);
  });
}
