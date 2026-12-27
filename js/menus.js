// Title screen, How to Play, Pause and end-of-day screens.

class TitleScene extends Phaser.Scene {
  constructor() { super('title'); }
  create() {
    const cx = CFG.WIDTH / 2;
    this.add.image(0, 0, 'menuBg').setOrigin(0);

    // Tributes strolling across the meadow
    ALL_TRIBUTES.forEach((info, i) => {
      const y = 470 + (i % 2) * 34;
      const s = this.add.sprite(-60 - i * 150, y, `${info.key}_fists`, 'w0').setScale(1.3 / RES).setAlpha(0.85);
      s.anims.play(`${info.key}_u_walk`);
      s.anims.timeScale = 0.7;
      this.tweens.add({ targets: s, x: CFG.WIDTH + 120, duration: 16000, delay: i * 1200, repeat: -1, onRepeat: () => { s.x = -60; } });
    });

    const title = this.add.text(cx, 128, 'THE ARENA', { fontFamily: UI.font, fontSize: '78px', color: UI.cream, stroke: '#2a1d06', strokeThickness: 8 }).setOrigin(0.5);
    title.setShadow(0, 4, '#000000', 12, true, true);
    this.add.text(cx, 190, 'A Demo Game  ·  Milestone 1: one day, five tributes', { fontFamily: UI.sans, fontSize: '17px', color: UI.muted }).setOrigin(0.5);
    const g = this.add.graphics();
    g.lineStyle(1.5, 0xc9a54a, 0.6).lineBetween(cx - 200, 215, cx + 200, 215);

    button(this, cx, 290, 'Enter the Arena', () => this.startGame(), { width: 300, height: 58, size: 24, primary: true });
    button(this, cx, 362, 'How to Play', () => this.scene.start('howto', { from: 'title' }), { width: 300 });
    this.add.text(cx, 420, 'Esc pauses the game at any time', { fontFamily: UI.sans, fontSize: '14px', color: UI.muted }).setOrigin(0.5);

    this.input.keyboard.once('keydown-ENTER', () => this.startGame());
    this.cameras.main.fadeIn(400, 0, 0, 0);
  }
  startGame() {
    initAudio();
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('game', { seed: String(Date.now()) }));
  }
}

// ---------- How to Play ----------
const HOWTO_PAGES = [
  {
    title: 'Controls',
    draw(s, add) {
      const y0 = 210;
      add(...keyCap(s, 200, y0 - 40, 'W'));
      add(...keyCap(s, 158, y0, 'A'));
      add(...keyCap(s, 200, y0, 'S'));
      add(...keyCap(s, 242, y0, 'D'));
      add(s.add.text(200, y0 + 40, 'Move\n(or arrow keys)', textStyle(15, true)).setOrigin(0.5, 0));

      add(mouseIcon(s, 480, y0 - 12));
      add(s.add.text(480, y0 + 40, 'Aim with the mouse\nClick to attack', textStyle(15, true)).setOrigin(0.5, 0));

      add(...keyCap(s, 760, y0 - 12, 'E'));
      add(s.add.text(760, y0 + 40, 'Pick up items\nEat berries\nHold in water to drink', textStyle(15, true)).setOrigin(0.5, 0));

      add(...keyCap(s, 330, 410, 'Esc', { w: 54 }));
      add(s.add.text(370, 410, 'Pause, see this guide, or restart the day', textStyle(15)).setOrigin(0, 0.5));
      add(...keyCap(s, 330, 462, 'P'));
      add(s.add.text(370, 462, 'Also pauses', textStyle(15)).setOrigin(0, 0.5));
    },
  },
  {
    title: 'Stay alive',
    draw(s, add) {
      const rows = [
        ['ic_heart', 'Health', 'Lost to wounds, hunger and thirst. Slowly heals while you are fed and watered.'],
        ['ic_food', 'Hunger', 'Drains all day. Eat ration packs, or berries from red-dotted bushes.'],
        ['ic_water', 'Thirst', 'Drains faster than hunger. Drink from ponds, or grab water bottles.'],
      ];
      rows.forEach(([icon, name, text], i) => {
        const y = 175 + i * 74;
        add(s.add.image(150, y, icon).setScale(1.6));
        add(s.add.text(185, y - 12, name, textStyle(18, false, UI.gold)));
        add(s.add.text(185, y + 12, text, textStyle(15)).setOrigin(0, 0.5));
      });
      const y = 430;
      [['food', 'Ration pack'], ['water', 'Water bottle'], ['bush', 'Berry bush']].forEach(([k, label], i) => {
        const x = 220 + i * 170;
        add(s.add.image(x, y, k).setScale(1.8));
        add(s.add.text(x, y + 36, label, textStyle(14, true)).setOrigin(0.5, 0));
      });
      const pond = s.add.graphics();
      pond.fillStyle(0xa8946a, 1).fillEllipse(730, y, 120, 62);
      pond.fillStyle(0x215a7c, 1).fillEllipse(730, y, 104, 50);
      pond.fillStyle(0xffffff, 0.12).fillEllipse(715, y - 8, 46, 14);
      add(pond);
      add(s.add.text(730, y + 36, 'Pond', textStyle(14, true)).setOrigin(0.5, 0));
    },
  },
  {
    title: 'Weapons',
    draw(s, add) {
      add(s.add.text(480, 140, 'The Cornucopia holds one of each. More are scattered around the arena.', textStyle(15, true, UI.muted)).setOrigin(0.5));
      const rows = [
        ['ic_fist', 1, 0, 'Fists', 'Weak, but always with you. About 17 hits to win.'],
        ['knife', 1.6, -0.5, 'Knife', 'Quick and reliable. About 7 hits.'],
        ['spear', 1, -0.3, 'Spear', 'Longest reach. Narrow thrust, so aim straight at them.'],
        ['axe', 1.4, -0.3, 'Axe', 'Slow but brutal: wide swing, big knockback, 4 hits.'],
        ['bow', 1, 0.6, 'Bow', 'Shoots from range. Comes with 6 arrows; find more in bundles.'],
      ];
      rows.forEach(([key, sc, rot, name, text], i) => {
        const y = 192 + i * 62;
        add(s.add.image(190, y, key).setScale(sc).setRotation(rot));
        add(s.add.text(250, y - 11, name, textStyle(18, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(250, y + 12, text, textStyle(15)).setOrigin(0, 0.5));
      });
      add(s.add.text(480, 506, 'Press E on a weapon to swap; you drop the one you were holding. Rivals drop theirs when they fall.', textStyle(14, true, UI.muted)).setOrigin(0.5));
    },
  },
  {
    title: 'Hide',
    draw(s, add) {
      add(s.add.image(270, 300, 'treeShadow').setScale(1.8));
      add(s.add.sprite(262, 296, `${PLAYER_INFO.key}_fists`, 'w0').setScale(1.8 / RES));
      add(s.add.image(262, 290, 'tree0').setScale(1.8).setAlpha(0.5));
      add(s.add.text(500, 210, 'Tree canopies hide you.', textStyle(20, false, UI.gold)));
      add(s.add.text(500, 250, 'Under a tree, other tributes can only spot\nyou from very close. The canopy fades\nso you can still see yourself.\n\nHiders use the forest edges. Hunters\nprowl in the open. Pick your moment.', textStyle(16)));
    },
  },
  {
    title: 'Your rivals',
    draw(s, add) {
      const blurbs = {
        hunter: 'Hunter. Rushes the Cornucopia for a knife, then stalks anyone nearby.',
        hider: 'Hider. Runs for the trees and avoids fights unless cornered.',
      };
      AI_ROSTER.forEach((r, i) => {
        const y = 165 + i * 88;
        add(s.add.image(150, y, `${r.key}_portrait`).setScale(0.72));
        add(s.add.text(205, y - 22, `${r.name}  ·  Region ${r.region}`, textStyle(18, false, UI.gold)));
        add(s.add.text(205, y + 6, blurbs[r.type], textStyle(15)));
      });
    },
  },
  {
    title: 'Winning',
    draw(s, add) {
      const items = [
        ['Last one standing wins.', 'Outlast the other four tributes.'],
        ['Or survive until nightfall.', 'The day lasts 5 minutes. The sky darkens as night comes.'],
        ['Every death fires a cannon.', 'At nightfall, the fallen appear in the sky.'],
        ['If you fall, retry the day.', 'Same arena and same rivals, so learn from it.'],
      ];
      items.forEach(([h, t], i) => {
        const y = 170 + i * 82;
        const g = s.add.graphics();
        g.fillStyle(0xc9a54a, 1).fillCircle(150, y + 10, 16);
        add(g);
        add(s.add.text(150, y + 10, String(i + 1), textStyle(17, true, '#1b1406')).setOrigin(0.5));
        add(s.add.text(185, y - 6, h, textStyle(19, false, UI.gold)));
        add(s.add.text(185, y + 22, t, textStyle(15)));
      });
    },
  },
];

function textStyle(size, center = false, color = UI.cream) {
  return { fontFamily: UI.sans, fontSize: `${size}px`, color, align: center ? 'center' : 'left', lineSpacing: 5 };
}

class HowToScene extends Phaser.Scene {
  constructor() { super('howto'); }
  init(data) { this.from = (data && data.from) || 'title'; this.page = 0; }
  create() {
    const cx = CFG.WIDTH / 2;
    if (this.from === 'title') this.add.image(0, 0, 'menuBg').setOrigin(0);
    else this.add.rectangle(0, 0, CFG.WIDTH, CFG.HEIGHT, 0x05070a, 0.7).setOrigin(0);
    panel(this, 60, 40, CFG.WIDTH - 120, CFG.HEIGHT - 80, { alpha: 0.92 });
    this.add.text(cx, 62, 'HOW TO PLAY', { fontFamily: UI.font, fontSize: '16px', color: UI.muted }).setOrigin(0.5, 0);
    this.titleText = this.add.text(cx, 84, '', { fontFamily: UI.font, fontSize: '34px', color: UI.cream }).setOrigin(0.5, 0);
    this.pageObjs = [];
    this.dots = this.add.graphics();

    this.prev = button(this, 190, 548, 'Back', () => this.go(-1), { width: 140, height: 44, size: 18 });
    this.next = button(this, CFG.WIDTH - 190, 548, 'Next', () => this.go(1), { width: 140, height: 44, size: 18, primary: true });
    button(this, CFG.WIDTH - 98, 72, 'X', () => this.close(), { width: 40, height: 40, size: 18 });

    this.input.keyboard.on('keydown-RIGHT', () => this.go(1));
    this.input.keyboard.on('keydown-LEFT', () => this.go(-1));
    this.input.keyboard.on('keydown-ESC', () => this.close());
    this.show();
  }
  go(d) {
    const n = this.page + d;
    if (n >= HOWTO_PAGES.length) return this.close();
    if (n < 0) return;
    this.page = n;
    this.show();
  }
  show() {
    this.pageObjs.forEach((o) => o.destroy());
    this.pageObjs = [];
    const p = HOWTO_PAGES[this.page];
    this.titleText.setText(p.title);
    p.draw(this, (...objs) => objs.forEach((o) => {
      this.pageObjs.push(o);
      const target = o.alpha; // fade in to whatever alpha the page set
      o.setAlpha(0);
      this.tweens.add({ targets: o, alpha: target, duration: 220 });
    }));
    this.prev.setVisible(this.page > 0);
    this.next.label.setText(this.page === HOWTO_PAGES.length - 1 ? 'Done' : 'Next');
    const cx = CFG.WIDTH / 2, n = HOWTO_PAGES.length;
    this.dots.clear();
    for (let i = 0; i < n; i++) this.dots.fillStyle(i === this.page ? 0xffd166 : 0x5a5548, 1).fillCircle(cx - (n - 1) * 11 + i * 22, 548, i === this.page ? 6 : 4.5);
  }
  close() {
    if (this.from === 'pause') { this.scene.resume('pause'); this.scene.stop(); }
    else this.scene.start('title');
  }
}

// ---------- Pause ----------
class PauseScene extends Phaser.Scene {
  constructor() { super('pause'); }
  init(data) { this.seed = data && data.seed; }
  create() {
    const cx = CFG.WIDTH / 2;
    const shade = this.add.rectangle(0, 0, CFG.WIDTH, CFG.HEIGHT, 0x05070a, 0.62).setOrigin(0);
    shade.setInteractive(); // swallow clicks
    panel(this, cx - 190, 120, 380, 400, { alpha: 0.94 });
    this.add.text(cx, 150, 'PAUSED', { fontFamily: UI.font, fontSize: '40px', color: UI.cream }).setOrigin(0.5, 0);
    const arena = this.scene.get('game');
    const left = Math.max(0, CFG.DAY_SECONDS - (arena.elapsed || 0));
    this.add.text(cx, 202, `Day 1  ·  ${arena.aliveTributes ? arena.aliveTributes().length : '?'} tributes left  ·  ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} to nightfall`, { fontFamily: UI.sans, fontSize: '13px', color: UI.muted }).setOrigin(0.5, 0);

    button(this, cx, 260, 'Resume', () => this.resumeGame(), { width: 280, primary: true });
    button(this, cx, 322, 'How to Play', () => { this.scene.launch('howto', { from: 'pause' }); this.scene.bringToTop('howto'); this.scene.pause(); }, { width: 280 });
    button(this, cx, 384, 'Restart Day', () => { this.scene.stop('game'); this.scene.start('game', { seed: this.seed }); }, { width: 280 });
    button(this, cx, 446, 'Quit to Title', () => { this.scene.stop('game'); this.scene.start('title'); }, { width: 280 });
    this.add.text(cx, 494, 'Esc to resume', { fontFamily: UI.sans, fontSize: '12px', color: UI.muted }).setOrigin(0.5, 0);

    this.input.keyboard.on('keydown-ESC', () => this.resumeGame());
    this.input.keyboard.on('keydown-P', () => this.resumeGame());
  }
  resumeGame() {
    this.scene.resume('game');
    this.scene.stop();
  }
}

// ---------- End of day ----------
class DayEndScene extends Phaser.Scene {
  constructor() { super('dayEnd'); }
  init(data) { this.data_ = data; }
  create() {
    const { reason, fallen, remaining, seed } = this.data_;
    const cx = CFG.WIDTH / 2;
    const bg = this.add.rectangle(0, 0, CFG.WIDTH, CFG.HEIGHT, 0x050818, 0).setOrigin(0);
    bg.setInteractive();
    this.tweens.add({ targets: bg, fillAlpha: 0.96, duration: 900 });

    const stars = this.add.graphics().setAlpha(0);
    const srnd = new Phaser.Math.RandomDataGenerator(['stars']);
    for (let i = 0; i < 160; i++) stars.fillStyle(0xffffff, srnd.realInRange(0.2, 0.9)).fillCircle(srnd.between(0, CFG.WIDTH), srnd.between(0, CFG.HEIGHT), srnd.realInRange(0.5, 1.7));
    this.tweens.add({ targets: stars, alpha: 1, duration: 1400 });
    this.tweens.add({ targets: stars, alpha: 0.7, duration: 1800, yoyo: true, repeat: -1, delay: 1400 });

    const me = fallen.find((f) => f.isPlayer);
    const titles = {
      dead: ['You have fallen', `You were ${me ? me.cause : 'killed'}.`],
      victory: ['Last one standing', 'The arena falls silent. You are the victor.'],
      nightfall: ['Nightfall · Day 1', `${remaining} tributes remain. Day 2 arrives in a later milestone.`],
    };
    const [title, sub] = titles[reason];
    const t = this.add.text(cx, 84, title, { fontFamily: UI.font, fontSize: '52px', color: UI.cream }).setOrigin(0.5).setAlpha(0);
    const st = this.add.text(cx, 138, sub, { fontFamily: UI.sans, fontSize: '18px', color: UI.muted }).setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: [t, st], alpha: 1, duration: 900, delay: 300 });

    const shown = fallen.filter((f) => !(f.isPlayer && reason === 'dead'));
    const cap = this.add.text(cx, 200, shown.length ? 'The fallen, projected in the sky' : 'No cannons sounded today', { fontFamily: UI.sans, fontSize: '15px', color: '#9fb3d1' }).setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: cap, alpha: 1, duration: 800, delay: 900 });
    const spacing = 160, startX = cx - ((shown.length - 1) * spacing) / 2;
    shown.forEach((f, i) => {
      const x = startX + i * spacing, y = 300;
      const glow = this.add.circle(x, y, 62, 0x9fb3ff, 0.12).setAlpha(0);
      const img = this.add.image(x, y, `${f.key}_portrait`).setScale(1.05).setAlpha(0);
      const label = this.add.text(x, y + 66, `${f.name}\nRegion ${f.region}`, { fontFamily: UI.sans, fontSize: '14px', color: '#e6e6e6', align: 'center' }).setOrigin(0.5, 0).setAlpha(0);
      this.tweens.add({ targets: [glow, img, label], alpha: { from: 0, to: 1 }, y: '-=6', duration: 1100, delay: 1200 + 500 * i, ease: 'Sine.out' });
      this.tweens.add({ targets: glow, scale: 1.12, duration: 1600, yoyo: true, repeat: -1, delay: 1800 + 500 * i });
    });

    const by = 470;
    const stopGame = () => this.scene.stop('game');
    if (reason === 'dead') {
      button(this, cx - 160, by, 'Retry Day', () => { stopGame(); this.scene.start('game', { seed }); }, { width: 220, primary: true });
      button(this, cx + 160, by, 'New Games', () => { stopGame(); this.scene.start('game', { seed: String(Date.now()) }); }, { width: 220 });
    } else {
      button(this, cx, by, 'New Games', () => { stopGame(); this.scene.start('game', { seed: String(Date.now()) }); }, { width: 260, primary: true });
    }
    button(this, cx, by + 66, 'Main Menu', () => { stopGame(); this.scene.start('title'); }, { width: 220, height: 44, size: 18 });
  }
}
