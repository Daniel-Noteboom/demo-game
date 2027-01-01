// Pause and end-of-day screens.

const SMALL_BUTTON = { width: 120, height: 32, size: 14 };
// Steps a setting round.
function settingButton(scene, x, y, setting, look) {
  const toggle = button(scene, x, y, setting.label, () => { setting.next(); toggle.label.setText(setting.label); }, look);
}

// ---------- Pause ----------
class PauseScene extends Phaser.Scene {
  constructor() { super('pause'); }
  init(data) { this.seed = data && data.seed; }
  create() {
    layOut(this);
    const cx = CFG.WIDTH / 2;
    const shade = this.add.rectangle(0, 0, CFG.WIDTH, CFG.HEIGHT, 0x05070a, 0.62).setOrigin(0);
    shade.setInteractive(); // swallow clicks
    panel(this, cx - 190, 18, 380, 502, { alpha: 0.94 });
    this.add.text(cx, 36, 'PAUSED', { fontFamily: UI.font, fontSize: '40px', color: UI.cream }).setOrigin(0.5, 0);
    const arena = this.scene.get('game');
    const night = arena.isNight(), left = Math.max(0, CFG.DAY_SECONDS + (night ? CFG.NIGHT_SECONDS : 0) - (arena.elapsed || 0));
    const { tutorial } = arena;
    this.add.text(cx, 90, tutorial ? tutorial.title : `Day ${arena.day}  ·  ${arena.bloodbathOver ? `${arena.aliveTributes().length} tributes left` : 'The bloodbath'}  ·  ${clockText(left)} to ${night ? 'dawn' : 'nightfall'}`, { fontFamily: UI.sans, fontSize: '13px', color: UI.muted }).setOrigin(0.5, 0);

    Object.values(Volumes).forEach((volume, i) => slider(this, cx - 140, 136 + i * 30, volume, { width: 280 }));
    const settings = [Hints, ...(ChosenView.chosen.turnsWithMouse ? [MouseSpeed] : [])];
    settings.forEach((setting, i) => settingButton(this, cx + (i - (settings.length - 1) / 2) * 126, 546, setting, SMALL_BUTTON));
    button(this, cx, 260, 'Resume', () => this.resumeGame(), { width: 280, primary: true });
    const over = (scene, data) => () => { this.scene.launch(scene, data); this.scene.bringToTop(scene); this.scene.pause(); }, half = { width: 136, size: 18 };
    button(this, cx - 72, 322, 'How to Play', over('howto', { from: 'pause' }), half);
    button(this, cx + 72, 322, 'Commands', over('commands'), half);
    if (tutorial) button(this, cx, 384, 'Choose a Lesson', () => { this.scene.stop('game'); this.scene.start('lessons', { tutorial: tutorial.id }); }, { width: 280 });
    else button(this, cx, 384, `Restart Day ${arena.day}`, () => { const { snapshot, retries } = arena; this.scene.stop('game'); this.scene.start('game', { seed: this.seed, snapshot, retries: retries + 1 }); }, { width: 280 });
    button(this, cx, 446, 'Quit to Title', () => { this.scene.stop('game'); this.scene.start('title'); }, { width: 280 });
    if (!tutorial) this.add.text(cx, 494, 'Restart or quit, and it\'s this dawn again, as a retry', { fontFamily: UI.sans, fontSize: '12px', color: UI.muted }).setOrigin(0.5, 0);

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
  init(data) { this.info = data; }
  create() {
    layOut(this);
    const { reason, how, fallen, remaining, seed, day, night, trouble, snapshot, retries, story } = this.info;
    const cx = CFG.WIDTH / 2;
    const bg = this.add.rectangle(0, 0, CFG.WIDTH, CFG.HEIGHT, 0x050818, 0).setOrigin(0);
    bg.setInteractive();
    this.tweens.add({ targets: bg, fillAlpha: 0.96, duration: 900 });

    const stars = this.add.graphics().setAlpha(0);
    const srnd = new Phaser.Math.RandomDataGenerator(['stars']);
    for (let i = 0; i < 160; i++) stars.fillStyle(0xffffff, srnd.realInRange(0.2, 0.9)).fillCircle(srnd.between(0, CFG.WIDTH), srnd.between(0, CFG.HEIGHT), srnd.realInRange(0.5, 1.7));
    this.tweens.add({ targets: stars, alpha: 1, duration: 1400 });
    this.tweens.add({ targets: stars, alpha: 0.7, duration: 1800, yoyo: true, repeat: -1, delay: 1400 });

    const { cause = '' } = fallen.find((f) => f.isPlayer) || {};
    const titles = {
      dead: ['You have fallen', `You ${/^(killed|mauled|choked)/.test(cause) ? 'were ' : ''}${cause}${cause.endsWith('night') ? '' : ` on day ${day}`}.`],
      victory: ['Last one standing', `You survived ${day} day${day > 1 ? 's' : ''}. You are the victor.`],
      nightfall: [`Night ${day}`, `${remaining} tributes remain.`],
    };
    const [title, sub] = titles[reason];
    const t = this.add.text(cx, 74, title, { fontFamily: UI.font, fontSize: '52px', color: UI.cream }).setOrigin(0.5).setAlpha(0);
    const st = this.add.text(cx, 126, sub, { fontFamily: UI.sans, fontSize: '18px', color: UI.muted }).setOrigin(0.5).setAlpha(0);
    const fade = [t, st];
    if (night) {
      const nt = this.add.text(cx, 154, trouble || night.text, { fontFamily: UI.sans, fontSize: '16px', color: night.sheltered && !trouble ? '#9fd68a' : '#e8a35a' }).setOrigin(0.5).setAlpha(0);
      fade.push(nt);
    }
    const told = reason === 'dead' ? how : [];
    told.forEach((line, i) => {
      const said = this.add.text(cx, 153 + i * 20, line, { fontFamily: UI.sans, fontSize: '15px', color: '#e8a35a' }).setOrigin(0.5).setAlpha(0);
      this.tweens.add({ targets: said, alpha: 1, duration: 600, delay: 900 + i * 500 });
    });
    this.tweens.add({ targets: fade, alpha: 1, duration: 900, delay: 300 });

    const down = told.length > 1 ? 20 : 0; // room for how it happened
    const shown = fallen.filter((f) => !(f.isPlayer && reason === 'dead'));
    const label = reason === 'nightfall' ? (shown.length ? 'Fallen today, projected in the sky' : 'No cannons sounded today') : (shown.length ? 'The fallen' : '');
    const cap = this.add.text(cx, 196 + down, label, { fontFamily: UI.sans, fontSize: '15px', color: '#9fb3d1' }).setOrigin(0.5).setAlpha(0);
    this.tweens.add({ targets: cap, alpha: 1, duration: 800, delay: 900 });
    // smaller and more to a row when there are many
    const small = shown.length > 6, many = shown.length > 12;
    const [perRow, spacing, scale, rowH, top] = many ? [8, 104, 0.46, 86 - down / 2, 238 + down] : small ? [6, 118, 0.62, 118, 258 + down] : [6, 150, 0.95, 0, 290 + down];
    const beat = Math.min(350, 4000 / shown.length);

    Music.play(reason === 'dead' || (reason === 'nightfall' && !shown.length) ? 'night' : 'anthem');
    if (reason === 'victory') Announcer.say('victor', `district-${PLAYER_INFO.district}`);
    if (reason === 'nightfall' && shown.length) Announcer.say('fallen', ...new Set(shown.map((f) => `district-${f.district}`)));
    this.events.once('shutdown', () => Announcer.hush());
    shown.forEach((f, i) => {
      const row = Math.floor(i / perRow), inRow = Math.min(perRow, shown.length - row * perRow);
      const x = cx - ((inRow - 1) * spacing) / 2 + (i % perRow) * spacing, y = top + row * rowH;
      const glow = this.add.circle(x, y, 62 * scale, 0x9fb3ff, 0.12).setAlpha(0);
      const img = this.add.image(x, y, `${f.key}_portrait`).setScale(scale).setAlpha(0);
      const lab = this.add.text(x, y + 50 * scale + 8, `${f.name}\nDistrict ${f.district}`, { fontFamily: UI.sans, fontSize: many ? '11px' : small ? '12px' : '14px', color: '#e6e6e6', align: 'center' }).setOrigin(0.5, 0).setAlpha(0);
      this.tweens.add({ targets: [glow, img, lab], alpha: { from: 0, to: 1 }, y: '-=6', duration: 1100, delay: 1200 + beat * i, ease: 'Sine.out' });
      this.tweens.add({ targets: glow, scale: 1.12, duration: 1600, yoyo: true, repeat: -1, delay: 1800 + beat * i });
    });

    const by = 500;
    const stopGame = () => this.scene.stop('game');
    if (reason === 'nightfall') {
      const back = (go) => () => { const g = this.scene.get('game'); this.scene.stop(); g[go](); };
      if (trouble) button(this, cx, by, 'Stay awake', back('stayAwake'), { width: 280, primary: true });
      else {
        button(this, cx - 150, by, 'Sleep until dawn', back('nextDay'), { width: 270, primary: !night.fatal });
        button(this, cx + 150, by, 'Stay awake', back('stayAwake'), { width: 270, primary: night.fatal });
      }
    } else if (reason === 'dead') {
      button(this, cx - 160, by, `Retry Day ${day}`, () => { stopGame(); this.scene.start('game', { seed, snapshot, retries: retries + 1 }); }, { width: 220, primary: true });
      if (!retries) this.add.text(cx, by + 100, 'You can retry as often as you like, but a true victory takes none.', textStyle(14, true, UI.muted)).setOrigin(0.5);
      button(this, cx + 160, by, 'New Games', () => { stopGame(); this.scene.start('training'); }, { width: 220 });
    } else {
      button(this, cx, by, 'The interview', () => { stopGame(); this.scene.start('interview', { story, day, retries }); }, { width: 260, primary: true });
      return;
    }
    if (trouble) this.add.text(cx, by + 100, 'Leave now, before you\'ve slept, and the day starts over as a retry.', textStyle(14, true, UI.muted)).setOrigin(0.5);
    // leaving at nightfall sleeps first if you can, so the day isn't lost
    const sleeps = reason === 'nightfall' && !trouble && !night.fatal;
    button(this, cx, by + 62, sleeps ? 'Sleep, then Main Menu' : 'Main Menu', () => { if (sleeps) this.scene.get('game').nextDay(); stopGame(); this.scene.start('title'); }, { width: sleeps ? 270 : 220, height: 44, size: 18 });
  }
}
