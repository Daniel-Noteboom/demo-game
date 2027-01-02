// The pause screen.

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
    if (tutorial) button(this, cx, 384, tutorial.exit.label, () => { this.scene.stop('game'); this.scene.start(...tutorial.exit.to); }, { width: 280 });
    else button(this, cx, 384, `Restart Day ${arena.day}`, () => { const { snapshot, prelude, retries } = arena; this.scene.stop('game'); this.scene.start('game', { seed: this.seed, snapshot, prelude, retries: retries + 1 }); }, { width: 280 });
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
