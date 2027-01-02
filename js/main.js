// Boot: draw all the art, then show the title (or jump straight in with ?autoplay).
class BootScene extends Phaser.Scene {
  constructor() { super('boot'); }
  preload() { this.load.font('Marcellus', 'vendor/fonts/marcellus.woff2', 'woff2'); }
  create() {
    layOut(this);
    const t = this.add.text(CFG.WIDTH / 2, CFG.HEIGHT / 2, 'Preparing the arena…', { fontFamily: UI.sans, fontSize: '18px', color: UI.muted }).setOrigin(0.5);
    // let the loading text paint before the heavy drawing
    this.time.delayedCall(30, () => {
      generateArt(this);
      t.destroy();
      if (params.has('autoplay')) this.scene.start('game', { seed: params.get('seed') || 'arena-1' });
      else if (Object.hasOwn(TUTORIALS, params.get('tutorial'))) this.scene.start('game', Tutorial.start(params.get('tutorial'), Number(params.get('lesson')) || 0));
      else if (params.has('hall')) this.scene.start('game', TrainingHall.start(params.get('seed') || newSeed()));
      else if (params.has('howto')) this.scene.start('howto', { from: 'title' });
      else this.scene.start('title');
    });
  }
}

window.game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: CFG.WIDTH * DOTS,
  height: CFG.HEIGHT * DOTS,
  transparent: true, // the 3D view is drawn on a canvas beneath this one
  physics: { default: 'arcade', arcade: { debug: params.has('debug') } },
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  disableContextMenu: true,
  scene: [BootScene, TitleScene, TrainingScene, GameScene, HudScene, CoachScene, LessonsScene, PauseScene, CommandsScene, HowToScene, DayEndScene, InterviewScene, HallScene],
});
