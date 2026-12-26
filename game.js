// Demo Game — Milestone 1 playable slice.
// One day in a small arena: you + 4 AI tributes, hunger/thirst, one weapon (knife),
// cannon + sky portraits for the fallen. Plain JavaScript + Phaser 3.

const params = new URLSearchParams(location.search);

const CFG = {
  WIDTH: 960,
  HEIGHT: 640,
  WORLD: 2000,
  DAY_SECONDS: Number(params.get('day')) || 300, // one in-arena day (design target ~15 min; 5 min for the slice)
  COUNTDOWN: params.has('autoplay') ? 0 : 3,
  PLAYER_SPEED: 170,
  AI_SPEED: 140,
  HUNGER_PER_MIN: 14,
  THIRST_PER_MIN: 20,
  STARVE_DPS: 2,
  KNIFE: { range: 54, damage: 34, cooldown: 550 },
  FISTS: { range: 36, damage: 9, cooldown: 450 },
  SIGHT: 380,
  HUNT_RANGE: 260,
  AI_COOLDOWN_SCALE: 1.5, // AI swings slower than you
};

const CENTER = CFG.WORLD / 2;

const AI_ROSTER = [
  { name: 'Rowan', region: 2, type: 'hunter', color: 0xd9534f },
  { name: 'Mira', region: 5, type: 'hider', color: 0xf0ad4e },
  { name: 'Cole', region: 7, type: 'hunter', color: 0x9b59b6 },
  { name: 'Ash', region: 11, type: 'hider', color: 0x5bc0de },
];
const PLAYER_INFO = { name: 'You', region: 9, type: 'player', color: 0x3b82f6 };

// ---------- audio ----------
let audioCtx = null;
function initAudio() {
  if (audioCtx) return;
  try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
}
function playCannon() {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(90, t);
  osc.frequency.exponentialRampToValueAtTime(28, t + 0.9);
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.9, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 1.5);
  osc.connect(g).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + 1.6);

  const len = Math.floor(audioCtx.sampleRate * 0.6);
  const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const noise = audioCtx.createBufferSource();
  noise.buffer = buf;
  const lp = audioCtx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 380;
  const ng = audioCtx.createGain();
  ng.gain.value = 0.8;
  noise.connect(lp).connect(ng).connect(audioCtx.destination);
  noise.start(t);
}
function playSwish() {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(700, t);
  osc.frequency.exponentialRampToValueAtTime(200, t + 0.12);
  const g = audioCtx.createGain();
  g.gain.setValueAtTime(0.08, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
  osc.connect(g).connect(audioCtx.destination);
  osc.start(t);
  osc.stop(t + 0.15);
}

// ---------- helpers ----------
const dist = (a, b) => Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y);
const clamp = Phaser.Math.Clamp;

function makeTexture(scene, key, w, h, draw) {
  const g = scene.make.graphics({ x: 0, y: 0, add: false });
  draw(g);
  g.generateTexture(key, w, h);
  g.destroy();
}

function tributeTexture(scene, key, color) {
  makeTexture(scene, key, 32, 32, (g) => {
    g.fillStyle(0x000000, 0.25);
    g.fillCircle(17, 18, 12);
    g.fillStyle(color, 1);
    g.fillCircle(16, 16, 12);
    g.lineStyle(2, 0x111111, 0.8);
    g.strokeCircle(16, 16, 12);
    g.fillStyle(0xf5f5f5, 1);
    g.fillTriangle(25, 11, 31, 16, 25, 21);
  });
}

// ---------- boot: generate textures ----------
class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  create() {
    makeTexture(this, 'grass', 128, 128, (g) => {
      g.fillStyle(0x3d5a2a, 1);
      g.fillRect(0, 0, 128, 128);
      const rnd = new Phaser.Math.RandomDataGenerator(['grass']);
      for (let i = 0; i < 180; i++) {
        g.fillStyle(rnd.pick([0x36512a, 0x46653a, 0x4a6b33, 0x324a24]), 1);
        g.fillRect(rnd.between(0, 127), rnd.between(0, 127), rnd.between(2, 4), rnd.between(2, 5));
      }
    });
    makeTexture(this, 'tree', 64, 64, (g) => {
      g.fillStyle(0x000000, 0.25);
      g.fillCircle(35, 36, 28);
      g.fillStyle(0x1f3d1c, 1);
      g.fillCircle(32, 32, 28);
      g.fillStyle(0x2b5226, 1);
      g.fillCircle(26, 26, 16);
      g.fillCircle(40, 36, 13);
      g.fillStyle(0x36652e, 1);
      g.fillCircle(24, 22, 7);
    });
    makeTexture(this, 'rock', 44, 44, (g) => {
      g.fillStyle(0x000000, 0.25);
      g.fillCircle(24, 24, 18);
      g.fillStyle(0x7a7a72, 1);
      g.fillCircle(22, 22, 18);
      g.fillStyle(0x93938a, 1);
      g.fillCircle(17, 17, 8);
    });
    makeTexture(this, 'bush', 32, 32, (g) => {
      g.fillStyle(0x2f6b2a, 1);
      g.fillCircle(16, 16, 13);
      g.fillStyle(0x3c8034, 1);
      g.fillCircle(12, 12, 6);
      g.fillStyle(0xc0392b, 1);
      [[10, 18], [19, 10], [21, 20], [14, 23]].forEach(([x, y]) => g.fillCircle(x, y, 2.5));
    });
    makeTexture(this, 'bush_empty', 32, 32, (g) => {
      g.fillStyle(0x2f6b2a, 1);
      g.fillCircle(16, 16, 13);
      g.fillStyle(0x3c8034, 1);
      g.fillCircle(12, 12, 6);
    });
    makeTexture(this, 'knife', 28, 12, (g) => {
      g.fillStyle(0x5b3a1e, 1);
      g.fillRect(1, 4, 9, 4);
      g.fillStyle(0xd8dde3, 1);
      g.fillTriangle(10, 2, 27, 6, 10, 10);
    });
    makeTexture(this, 'food', 18, 16, (g) => {
      g.fillStyle(0x8b5a2b, 1);
      g.fillRect(1, 2, 16, 12);
      g.lineStyle(1, 0x5a3a1a, 1);
      g.strokeRect(1, 2, 16, 12);
      g.fillStyle(0xe8d5a3, 1);
      g.fillRect(6, 6, 6, 4);
    });
    makeTexture(this, 'water', 12, 20, (g) => {
      g.fillStyle(0x2e86de, 1);
      g.fillRect(1, 5, 10, 14);
      g.fillStyle(0xdddddd, 1);
      g.fillRect(3, 1, 6, 4);
    });
    makeTexture(this, 'cornucopia', 150, 110, (g) => {
      g.fillStyle(0x000000, 0.25);
      g.fillEllipse(80, 62, 140, 90);
      g.fillStyle(0xb8860b, 1);
      g.fillEllipse(75, 55, 140, 90);
      g.fillStyle(0xdaa520, 1);
      g.fillEllipse(70, 50, 110, 66);
      g.fillStyle(0x3a2a08, 1);
      g.fillEllipse(30, 55, 34, 54);
    });
    tributeTexture(this, 'tr_player', PLAYER_INFO.color);
    AI_ROSTER.forEach((r, i) => tributeTexture(this, `tr_${i}`, r.color));

    if (params.has('autoplay')) this.scene.start('game', { seed: params.get('seed') || 'arena-1' });
    else this.scene.start('title');
  }
}

// ---------- title ----------
class TitleScene extends Phaser.Scene {
  constructor() { super('title'); }
  create() {
    const cx = CFG.WIDTH / 2;
    this.add.tileSprite(0, 0, CFG.WIDTH, CFG.HEIGHT, 'grass').setOrigin(0).setAlpha(0.35);
    this.add.text(cx, 150, 'THE ARENA', { fontFamily: 'Georgia, serif', fontSize: '64px', color: '#f2e6c9' }).setOrigin(0.5);
    this.add.text(cx, 210, 'Demo Game — Milestone 1: one day, five tributes', { fontSize: '18px', color: '#c9c2ad' }).setOrigin(0.5);
    const lines = [
      'WASD — move          Mouse — aim          Click — attack',
      'E — pick up / eat berries          Hold E in water — drink',
      'Canopies hide you. Fists are weak; grab a knife.',
      'Last one standing wins. Survive until nightfall.',
    ];
    this.add.text(cx, 320, lines.join('\n\n'), { fontSize: '17px', color: '#e6e6e6', align: 'center' }).setOrigin(0.5);
    const go = this.add.text(cx, 500, 'Click to enter the arena', { fontSize: '26px', color: '#ffd166' }).setOrigin(0.5);
    this.tweens.add({ targets: go, alpha: 0.35, duration: 800, yoyo: true, repeat: -1 });
    this.input.once('pointerdown', () => {
      initAudio();
      this.scene.start('game', { seed: String(Date.now()) });
    });
  }
}

// ---------- the arena ----------
class GameScene extends Phaser.Scene {
  constructor() { super('game'); }

  init(data) {
    this.seed = data.seed || 'arena-1';
    this.rnd = new Phaser.Math.RandomDataGenerator([this.seed]);
    this.over = false;
    this.frozen = CFG.COUNTDOWN > 0;
    this.elapsed = 0;
    this.fallen = [];
    this.items = [];
    this.bushes = [];
    this.ponds = [];
    this.trees = [];
    this.tributes = [];
    this.logLines = [];
  }

  create() {
    const W = CFG.WORLD;
    this.physics.world.setBounds(0, 0, W, W);
    this.add.tileSprite(0, 0, W, W, 'grass').setOrigin(0).setDepth(0);

    this.buildArena();
    this.spawnTributes();

    this.cameras.main.setBounds(0, 0, W, W);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.12);

    this.keys = this.input.keyboard.addKeys('W,A,S,D,E,UP,DOWN,LEFT,RIGHT');
    this.input.on('pointerdown', () => {
      initAudio();
      if (!this.over && !this.frozen) this.attack(this.player);
    });

    this.buildHud();
    if (this.frozen) this.runCountdown();
    else this.log('The Games begin. Rush the Cornucopia — or run.');

    window.__arena = this; // handy for debugging in the console
  }

  // ----- world generation -----
  buildArena() {
    const rnd = this.rnd;
    const pondG = this.add.graphics().setDepth(1);
    for (let i = 0; i < 4; i++) {
      const a = (Math.PI / 2) * i + rnd.realInRange(-0.4, 0.4);
      const d = rnd.between(520, 780);
      const p = { x: CENTER + Math.cos(a) * d, y: CENTER + Math.sin(a) * d, rx: rnd.between(90, 150), ry: rnd.between(60, 100) };
      this.ponds.push(p);
      pondG.fillStyle(0x24506b, 1).fillEllipse(p.x, p.y, p.rx * 2 + 14, p.ry * 2 + 14);
      pondG.fillStyle(0x2f6f95, 1).fillEllipse(p.x, p.y, p.rx * 2, p.ry * 2);
      pondG.fillStyle(0x4b93bd, 0.5).fillEllipse(p.x - p.rx * 0.25, p.y - p.ry * 0.3, p.rx * 0.8, p.ry * 0.5);
    }

    this.obstacles = this.physics.add.staticGroup();
    const corn = this.obstacles.create(CENTER, CENTER, 'cornucopia').setDepth(3);
    corn.body.setCircle(44, 31, 11);

    const free = (x, y, minCenter, gap) => {
      if (Math.hypot(x - CENTER, y - CENTER) < minCenter) return false;
      if (this.ponds.some((p) => this.pondValue(p, x, y) < 1.6)) return false;
      if (this.trees.some((t) => Math.hypot(t.x - x, t.y - y) < gap)) return false;
      return true;
    };

    let tries = 0;
    while (this.trees.length < 85 && tries++ < 5000) {
      const x = rnd.between(60, CFG.WORLD - 60), y = rnd.between(60, CFG.WORLD - 60);
      if (!free(x, y, 340, 70)) continue;
      const isRock = rnd.frac() < 0.22;
      const s = this.obstacles.create(x, y, isRock ? 'rock' : 'tree').setDepth(isRock ? 3 : 20);
      if (isRock) s.body.setCircle(16, 6, 6);
      else { s.body.setCircle(10, 22, 22); s.setAlpha(0.92); }
      this.trees.push({ x, y, canopy: !isRock });
    }

    tries = 0;
    while (this.bushes.length < 28 && tries++ < 3000) {
      const x = rnd.between(60, CFG.WORLD - 60), y = rnd.between(60, CFG.WORLD - 60);
      if (!free(x, y, 280, 40)) continue;
      const s = this.add.image(x, y, 'bush').setDepth(2);
      this.bushes.push({ x, y, sprite: s, berries: 3, regen: 0 });
    }

    // Cornucopia supplies: knives in the middle, food and water around it.
    const ring = (n, r0, r1, kind) => {
      for (let i = 0; i < n; i++) {
        const a = rnd.realInRange(0, Math.PI * 2), r = rnd.between(r0, r1);
        this.addItem(kind, CENTER + Math.cos(a) * r, CENTER + Math.sin(a) * r);
      }
    };
    ring(3, 75, 110, 'knife');
    ring(4, 90, 160, 'food');
    ring(3, 90, 160, 'water');
    // A few scattered supplies further out.
    ring(1, 550, 850, 'knife');
    ring(4, 450, 900, 'food');
    ring(2, 450, 900, 'water');
  }

  pondValue(p, x, y) {
    const dx = (x - p.x) / p.rx, dy = (y - p.y) / p.ry;
    return dx * dx + dy * dy; // < 1 means inside
  }
  inPond(x, y, margin = 1) { return this.ponds.some((p) => this.pondValue(p, x, y) <= margin); }
  underCanopy(t) { return this.trees.some((tr) => tr.canopy && Math.hypot(tr.x - t.x, tr.y - t.y) < 26); }

  addItem(kind, x, y) {
    const sprite = this.add.image(x, y, kind).setDepth(2).setRotation(this.rnd.realInRange(-0.6, 0.6));
    const item = { kind, x, y, sprite };
    this.items.push(item);
    return item;
  }
  removeItem(item) {
    item.sprite.destroy();
    this.items = this.items.filter((i) => i !== item);
  }

  // ----- tributes -----
  spawnTributes() {
    this.tribGroup = this.physics.add.group();
    const all = [PLAYER_INFO, ...AI_ROSTER];
    const offset = this.rnd.realInRange(0, Math.PI * 2);
    all.forEach((info, i) => {
      const a = offset + (Math.PI * 2 * i) / all.length;
      const x = CENTER + Math.cos(a) * 250, y = CENTER + Math.sin(a) * 250;
      const key = info.type === 'player' ? 'tr_player' : `tr_${i - 1}`;
      const s = this.physics.add.sprite(x, y, key).setDepth(10);
      this.tribGroup.add(s);
      s.body.setCircle(12, 4, 4);
      s.setCollideWorldBounds(true);
      s.setRotation(a + Math.PI); // face the Cornucopia
      Object.assign(s, {
        info, isPlayer: info.type === 'player', alive: true,
        hp: 100, hunger: 100, thirst: 100, weapon: false, lastAttack: -9999,
        mode: 'wander', dest: null, target: null, aggro: null, thinkAt: 0,
        stuckCheckAt: 0, lastPos: { x, y }, detourUntil: 0, detourAngle: 0,
      });
      if (!s.isPlayer) {
        s.label = this.add.text(x, y - 26, info.name, { fontSize: '12px', color: '#ffffff', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setDepth(30);
        s.hpBar = this.add.graphics().setDepth(30);
        // Hunters rush the Cornucopia; hiders run for the trees.
        if (info.type === 'hunter') s.dest = { x: CENTER + this.rnd.between(-60, 60), y: CENTER + this.rnd.between(-60, 60) };
        else s.dest = { x: CENTER + Math.cos(a) * 700, y: CENTER + Math.sin(a) * 700 };
        s.mode = 'goto';
      } else {
        this.player = s;
      }
      this.tributes.push(s);
    });
    this.physics.add.collider(this.tribGroup, this.obstacles);
    this.physics.add.collider(this.tribGroup, this.tribGroup);
  }

  aliveTributes() { return this.tributes.filter((t) => t.alive); }

  // ----- HUD -----
  buildHud() {
    const ui = (o, d = 0) => o.setScrollFactor(0).setDepth(1000 + d);
    this.nightShade = ui(this.add.rectangle(0, 0, CFG.WIDTH, CFG.HEIGHT, 0x0a1030, 0).setOrigin(0), -10);
    this.hudG = ui(this.add.graphics());
    this.hudText = ui(this.add.text(16, 12, '', { fontSize: '13px', color: '#fff', stroke: '#000', strokeThickness: 3, lineSpacing: 9 }));
    this.topRight = ui(this.add.text(CFG.WIDTH - 16, 12, '', { fontSize: '16px', color: '#fff', stroke: '#000', strokeThickness: 3, align: 'right' }).setOrigin(1, 0));
    this.hint = ui(this.add.text(CFG.WIDTH / 2, CFG.HEIGHT - 90, '', { fontSize: '16px', color: '#ffd166', stroke: '#000', strokeThickness: 4 }).setOrigin(0.5));
    this.logText = ui(this.add.text(16, CFG.HEIGHT - 16, '', { fontSize: '14px', color: '#f2e6c9', stroke: '#000', strokeThickness: 3 }).setOrigin(0, 1));
    this.center = ui(this.add.text(CFG.WIDTH / 2, CFG.HEIGHT / 2 - 60, '', { fontFamily: 'Georgia, serif', fontSize: '56px', color: '#fff', stroke: '#000', strokeThickness: 6 }).setOrigin(0.5), 5);
  }

  log(msg) {
    this.logLines.push(msg);
    if (this.logLines.length > 4) this.logLines.shift();
    this.logText.setText(this.logLines.join('\n'));
  }

  runCountdown() {
    let n = CFG.COUNTDOWN;
    this.center.setText(String(n));
    this.time.addEvent({
      delay: 1000, repeat: n, callback: () => {
        n -= 1;
        if (n > 0) this.center.setText(String(n));
        else if (n === 0) {
          this.center.setText('GO');
          this.frozen = false;
          this.log('The Games begin. Rush the Cornucopia — or run.');
        } else this.center.setText('');
      },
    });
  }

  drawHud() {
    const p = this.player, g = this.hudG;
    g.clear();
    const bar = (y, v, color) => {
      g.fillStyle(0x000000, 0.55).fillRect(90, y, 164, 12);
      g.fillStyle(color, 1).fillRect(92, y + 2, 160 * clamp(v, 0, 100) / 100, 8);
    };
    bar(14, p.hp, 0xe74c3c);
    bar(36, p.hunger, 0xe67e22);
    bar(58, p.thirst, 0x3498db);
    this.hudText.setText(`Health\nHunger\nThirst\nWeapon: ${p.weapon ? 'Knife' : 'Fists'}`);

    const left = Math.max(0, CFG.DAY_SECONDS - this.elapsed);
    const mm = Math.floor(left / 60), ss = String(Math.floor(left % 60)).padStart(2, '0');
    this.topRight.setText(`Day 1 — nightfall in ${mm}:${ss}\nTributes remaining: ${this.aliveTributes().length}`);

    const progress = this.elapsed / CFG.DAY_SECONDS;
    this.nightShade.setFillStyle(0x0a1030, progress > 0.7 ? ((progress - 0.7) / 0.3) * 0.5 : 0);
  }

  // ----- combat -----
  attack(a, wantTarget = null) {
    const w = a.weapon ? CFG.KNIFE : CFG.FISTS;
    const now = this.time.now;
    if (now - a.lastAttack < w.cooldown * (a.isPlayer ? 1 : CFG.AI_COOLDOWN_SCALE)) return false;
    a.lastAttack = now;

    const g = this.add.graphics().setDepth(25);
    g.lineStyle(a.weapon ? 4 : 3, a.weapon ? 0xe8eef2 : 0xffe0b0, 0.9);
    g.beginPath();
    g.arc(a.x, a.y, w.range, a.rotation - 0.7, a.rotation + 0.7);
    g.strokePath();
    this.tweens.add({ targets: g, alpha: 0, duration: 160, onComplete: () => g.destroy() });
    if (a.isPlayer || dist(a, this.player) < 450) playSwish();

    let hit = null, best = Infinity;
    for (const t of this.aliveTributes()) {
      if (t === a) continue;
      const d = dist(a, t);
      if (d > w.range + 12) continue;
      const ang = Phaser.Math.Angle.Between(a.x, a.y, t.x, t.y);
      if (Math.abs(Phaser.Math.Angle.Wrap(ang - a.rotation)) > 0.9) continue;
      if (wantTarget && t !== wantTarget && d > best) continue;
      if (d < best) { best = d; hit = t; }
    }
    if (hit) this.damage(hit, w.damage, a);
    return !!hit;
  }

  damage(t, amount, src) {
    if (!t.alive) return;
    t.hp -= amount;
    t.setTint(0xff6b6b);
    this.time.delayedCall(120, () => t.active && t.clearTint());
    if (src) {
      const ang = Phaser.Math.Angle.Between(src.x, src.y, t.x, t.y);
      t.body.velocity.x += Math.cos(ang) * 220;
      t.body.velocity.y += Math.sin(ang) * 220;
      t.knockUntil = this.time.now + 120;
      if (!t.isPlayer) t.aggro = src;
      if (t.isPlayer) this.cameras.main.shake(90, 0.004);
    }
    if (t.hp <= 0) this.kill(t, src ? `killed by ${src.isPlayer ? 'you' : src.info.name}` : 'starved', src);
  }

  kill(t, cause, src = null) {
    t.alive = false;
    t.hp = 0;
    t.body.enable = false;
    t.setVisible(false);
    if (t.label) t.label.destroy();
    if (t.hpBar) t.hpBar.destroy();
    if (t.weapon) this.addItem('knife', t.x, t.y);
    this.fallen.push({ info: t.info, cause, time: this.elapsed });
    playCannon();
    this.cameras.main.shake(250, 0.006);
    if (src && !src.isPlayer) src.restUntil = this.time.now + 25000; // a kill buys a breather
    if (!t.isPlayer) this.log(src && src.isPlayer ? `BOOM. You killed ${t.info.name}.` : 'BOOM. A cannon sounds.');
  }

  // ----- player -----
  updatePlayer(dt) {
    const p = this.player, k = this.keys;
    const pointer = this.input.activePointer;
    pointer.updateWorldPoint(this.cameras.main);
    p.setRotation(Phaser.Math.Angle.Between(p.x, p.y, pointer.worldX, pointer.worldY));

    if (p.knockUntil && this.time.now < p.knockUntil) return;
    let vx = 0, vy = 0;
    if (k.A.isDown || k.LEFT.isDown) vx -= 1;
    if (k.D.isDown || k.RIGHT.isDown) vx += 1;
    if (k.W.isDown || k.UP.isDown) vy -= 1;
    if (k.S.isDown || k.DOWN.isDown) vy += 1;
    const len = Math.hypot(vx, vy) || 1;
    const speed = CFG.PLAYER_SPEED * (this.inPond(p.x, p.y) ? 0.5 : 1);
    p.setVelocity((vx / len) * speed, (vy / len) * speed);

    // Interactions
    const nearItem = this.nearest(this.items, p, 38);
    const nearBush = this.nearest(this.bushes.filter((b) => b.berries > 0), p, 34);
    const nearWater = this.inPond(p.x, p.y, 1.35);
    let hint = '';
    if (nearItem) hint = `[E] Pick up ${nearItem.kind === 'knife' ? 'knife' : nearItem.kind === 'food' ? 'food pack' : 'water bottle'}`;
    else if (nearBush) hint = '[E] Eat berries';
    else if (nearWater) hint = p.thirst < 99 ? '[Hold E] Drink' : '';
    this.hint.setText(hint);

    if (Phaser.Input.Keyboard.JustDown(k.E)) {
      if (nearItem) this.pickUp(p, nearItem);
      else if (nearBush) this.eatBush(p, nearBush);
    }
    if (k.E.isDown && nearWater && !nearItem && !nearBush) p.thirst = Math.min(100, p.thirst + 35 * dt);
  }

  pickUp(t, item) {
    if (item.kind === 'knife') {
      if (t.weapon) { if (t.isPlayer) this.log('You already have a knife.'); return; }
      t.weapon = true;
      if (t.isPlayer) this.log('You grab a knife.');
    } else if (item.kind === 'food') {
      t.hunger = Math.min(100, t.hunger + 45);
      if (t.isPlayer) this.log('You eat a ration pack.');
    } else {
      t.thirst = Math.min(100, t.thirst + 50);
      if (t.isPlayer) this.log('You drink a bottle of water.');
    }
    this.removeItem(item);
  }

  eatBush(t, b) {
    b.berries -= 1;
    t.hunger = Math.min(100, t.hunger + 22);
    if (b.berries <= 0) b.sprite.setTexture('bush_empty');
    if (t.isPlayer) this.log('You eat a handful of berries.');
  }

  nearest(list, from, maxD = Infinity) {
    let best = null, bd = maxD;
    for (const o of list) {
      const d = dist(o, from);
      if (d < bd) { bd = d; best = o; }
    }
    return best;
  }

  nearestPondPoint(from) {
    let best = null, bd = Infinity;
    for (const p of this.ponds) {
      const a = Math.atan2((from.y - p.y) / p.ry, (from.x - p.x) / p.rx);
      const pt = { x: p.x + Math.cos(a) * p.rx * 0.9, y: p.y + Math.sin(a) * p.ry * 0.9 };
      const d = dist(pt, from);
      if (d < bd) { bd = d; best = pt; }
    }
    return best;
  }

  // ----- AI -----
  canSee(t, other) {
    const d = dist(t, other);
    const range = this.underCanopy(other) ? CFG.SIGHT * 0.4 : CFG.SIGHT;
    return d <= range;
  }

  think(t) {
    const others = this.aliveTributes().filter((o) => o !== t && this.canSee(t, o));
    const near = this.nearest(others, t);
    const nd = near ? dist(near, t) : Infinity;

    if (t.aggro && !t.aggro.alive) t.aggro = null;

    if (t.hp < 30 && near && nd < 300) return this.setMode(t, 'flee', near);
    if (t.aggro && dist(t, t.aggro) > 420) t.aggro = null; // lost them
    if (t.aggro) {
      return this.setMode(t, t.weapon || t.info.type === 'hunter' ? 'fight' : 'flee', t.aggro);
    }
    if (t.thirst < 40) return this.setMode(t, 'drink', null, this.nearestPondPoint(t));
    if (t.hunger < 40) {
      const food = this.nearest([...this.items.filter((i) => i.kind === 'food'), ...this.bushes.filter((b) => b.berries > 0)], t, 900);
      if (food) return this.setMode(t, 'goto', null, food);
    }
    if (!t.weapon) {
      const reach = t.info.type === 'hunter' ? 2000 : 420;
      const knife = this.nearest(this.items.filter((i) => i.kind === 'knife'), t, reach);
      if (knife && !(t.info.type === 'hider' && near && nd < 200)) return this.setMode(t, 'goto', null, knife);
    }
    const resting = t.restUntil && this.time.now < t.restUntil;
    if (t.info.type === 'hunter' && !resting && near && nd < CFG.HUNT_RANGE && (t.weapon || near.hp < t.hp)) return this.setMode(t, 'fight', near);
    if (t.info.type === 'hider' && near && nd < 260) return this.setMode(t, 'flee', near);
    if (t.hunger < 75 || t.thirst < 75) {
      const snack = this.nearest([...this.items.filter((i) => i.kind !== 'knife'), ...this.bushes.filter((b) => b.berries > 0)], t, 350);
      if (snack) return this.setMode(t, 'goto', null, snack);
    }

    if (t.mode !== 'wander' || !t.dest || dist(t, t.dest) < 30) {
      const hider = t.info.type === 'hider';
      const a = this.rnd.realInRange(0, Math.PI * 2);
      const r = hider ? this.rnd.between(500, 920) : this.rnd.between(150, 800);
      t.dest = { x: clamp(CENTER + Math.cos(a) * r, 60, CFG.WORLD - 60), y: clamp(CENTER + Math.sin(a) * r, 60, CFG.WORLD - 60) };
    }
    t.mode = 'wander';
    t.target = null;
  }

  setMode(t, mode, target = null, dest = null) {
    t.mode = mode;
    t.target = target;
    if (dest) t.dest = dest;
  }

  updateAI(t, dt) {
    const now = this.time.now;
    if (now >= t.thinkAt) { this.think(t); t.thinkAt = now + 250; }

    // Arrive at things
    if (t.mode === 'goto' && t.dest) {
      if (dist(t, t.dest) < 30) {
        if (this.items.includes(t.dest)) this.pickUp(t, t.dest);
        else if (this.bushes.includes(t.dest) && t.dest.berries > 0) this.eatBush(t, t.dest);
        t.dest = null;
        t.mode = 'wander';
      } else if (this.items.length && t.dest.kind && !this.items.includes(t.dest)) {
        t.dest = null; t.mode = 'wander'; // someone else took it
      }
    }
    if (t.mode === 'drink' && this.inPond(t.x, t.y, 1.35)) {
      t.thirst = Math.min(100, t.thirst + 35 * dt);
      if (t.thirst > 95) t.mode = 'wander';
    }

    // Where to move
    let tx = t.x, ty = t.y, speed = CFG.AI_SPEED;
    if (t.mode === 'fight' && t.target) {
      const d = dist(t, t.target);
      t.setRotation(Phaser.Math.Angle.Between(t.x, t.y, t.target.x, t.target.y));
      const range = (t.weapon ? CFG.KNIFE : CFG.FISTS).range;
      if (d < range + 4) this.attack(t, t.target);
      if (d > range - 10) { tx = t.target.x; ty = t.target.y; speed *= 1.08; }
    } else if (t.mode === 'flee' && t.target) {
      const a = Phaser.Math.Angle.Between(t.target.x, t.target.y, t.x, t.y);
      tx = t.x + Math.cos(a) * 200; ty = t.y + Math.sin(a) * 200;
      speed *= 1.1;
    } else if (t.dest) {
      tx = t.dest.x; ty = t.dest.y;
      if (t.mode === 'drink' && this.inPond(t.x, t.y, 1.35)) { tx = t.x; ty = t.y; }
    }

    if (t.knockUntil && now < t.knockUntil) return;
    let ang = Phaser.Math.Angle.Between(t.x, t.y, tx, ty);
    const want = Math.hypot(tx - t.x, ty - t.y) > 6;

    // Stuck detection: steer around obstacles for a moment.
    if (now >= t.stuckCheckAt) {
      if (want && dist(t, t.lastPos) < 10) { t.detourUntil = now + 700; t.detourAngle = (this.rnd.frac() < 0.5 ? 1 : -1) * Math.PI / 2; }
      t.lastPos = { x: t.x, y: t.y };
      t.stuckCheckAt = now + 600;
    }
    if (now < t.detourUntil) ang += t.detourAngle;

    if (want) {
      const s = speed * (this.inPond(t.x, t.y) ? 0.5 : 1);
      t.setVelocity(Math.cos(ang) * s, Math.sin(ang) * s);
      if (t.mode !== 'fight') t.setRotation(ang);
    } else t.setVelocity(0, 0);

    t.label.setPosition(t.x, t.y - 26);
    t.hpBar.clear();
    if (t.hp < 100) {
      t.hpBar.fillStyle(0x000000, 0.6).fillRect(t.x - 16, t.y - 19, 32, 5);
      t.hpBar.fillStyle(0xe74c3c, 1).fillRect(t.x - 15, t.y - 18, 30 * t.hp / 100, 3);
    }
  }

  // ----- main loop -----
  update(time, delta) {
    if (this.over) return;
    const dt = Math.min(delta, 100) / 1000;
    this.drawHud();
    if (this.frozen) { this.tributes.forEach((t) => t.body && t.setVelocity(0, 0)); return; }

    this.elapsed += dt;
    this.updatePlayer(dt);

    for (const t of this.aliveTributes()) {
      t.hunger = Math.max(0, t.hunger - (CFG.HUNGER_PER_MIN / 60) * dt);
      t.thirst = Math.max(0, t.thirst - (CFG.THIRST_PER_MIN / 60) * dt);
      if (t.hunger <= 0 || t.thirst <= 0) {
        t.hp -= CFG.STARVE_DPS * dt;
        if (t.hp <= 0) this.kill(t, t.thirst <= 0 ? 'died of thirst' : 'starved');
      }
      if (t.alive && !t.isPlayer) this.updateAI(t, dt);
    }

    for (const b of this.bushes) {
      if (b.berries >= 3) continue;
      b.regen += dt;
      if (b.regen > 60) { b.regen = 0; b.berries += 1; b.sprite.setTexture('bush'); }
    }

    if (!this.player.alive) return this.endDay('dead');
    if (this.aliveTributes().length === 1) return this.endDay('victory');
    if (this.elapsed >= CFG.DAY_SECONDS) return this.endDay('nightfall');
  }

  // ----- end of day -----
  endDay(reason) {
    this.over = true;
    this.physics.pause();
    this.hint.setText('');
    this.center.setText('');
    const ui = (o, d = 0) => o.setScrollFactor(0).setDepth(2000 + d);
    const cx = CFG.WIDTH / 2;

    ui(this.add.rectangle(0, 0, CFG.WIDTH, CFG.HEIGHT, 0x070b1f, 0.97).setOrigin(0));
    const stars = ui(this.add.graphics());
    const srnd = new Phaser.Math.RandomDataGenerator(['stars']);
    for (let i = 0; i < 120; i++) stars.fillStyle(0xffffff, srnd.realInRange(0.2, 0.9)).fillCircle(srnd.between(0, CFG.WIDTH), srnd.between(0, CFG.HEIGHT), srnd.realInRange(0.5, 1.6));

    const titles = {
      dead: ['You have fallen', `You were ${this.fallen.find((f) => f.info === PLAYER_INFO)?.cause || 'killed'}.`],
      victory: ['Last one standing', 'The arena falls silent. You are the victor.'],
      nightfall: ['Nightfall — Day 1', `${this.aliveTributes().length} tributes remain. Day 2 arrives in a later milestone.`],
    };
    const [title, sub] = titles[reason];
    ui(this.add.text(cx, 90, title, { fontFamily: 'Georgia, serif', fontSize: '48px', color: '#f2e6c9' }).setOrigin(0.5));
    ui(this.add.text(cx, 142, sub, { fontSize: '18px', color: '#c9c2ad' }).setOrigin(0.5));

    // The fallen, projected in the sky.
    const fallen = this.fallen.filter((f) => f.info !== PLAYER_INFO || reason !== 'dead');
    ui(this.add.text(cx, 200, fallen.length ? 'The fallen, in the sky tonight' : 'No cannons sounded today', { fontSize: '16px', color: '#9fb3d1' }).setOrigin(0.5));
    const spacing = 150, startX = cx - ((fallen.length - 1) * spacing) / 2;
    fallen.forEach((f, i) => {
      const x = startX + i * spacing, y = 290;
      const g = ui(this.add.graphics());
      g.fillStyle(f.info.color, 0.25).fillCircle(x, y, 52);
      g.fillStyle(f.info.color, 0.9).fillCircle(x, y, 38);
      g.lineStyle(2, 0xffffff, 0.5).strokeCircle(x, y, 52);
      ui(this.add.text(x, y, f.info.name[0], { fontFamily: 'Georgia, serif', fontSize: '36px', color: '#fff' }).setOrigin(0.5));
      ui(this.add.text(x, y + 66, `${f.info.name}\nRegion ${f.info.region}`, { fontSize: '14px', color: '#e6e6e6', align: 'center' }).setOrigin(0.5, 0));
      g.setAlpha(0);
      this.tweens.add({ targets: g, alpha: 1, duration: 900, delay: 300 * i });
    });

    const btn = (y, label, onClick) => {
      const b = ui(this.add.text(cx, y, label, { fontSize: '24px', color: '#ffd166', backgroundColor: '#00000088', padding: { x: 18, y: 8 } }).setOrigin(0.5));
      b.setInteractive({ useHandCursor: true }).on('pointerdown', onClick);
      return b;
    };
    if (reason === 'dead') btn(480, 'Retry day', () => this.scene.restart({ seed: this.seed }));
    btn(reason === 'dead' ? 540 : 500, 'New Games', () => this.scene.restart({ seed: String(Date.now()) }));
    this.result = reason; // for automated checks
  }
}

window.game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: CFG.WIDTH,
  height: CFG.HEIGHT,
  backgroundColor: '#0b0f0c',
  physics: { default: 'arcade', arcade: { debug: params.has('debug') } },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [BootScene, TitleScene, GameScene],
});
