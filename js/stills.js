// Pictures of your Games, for the screen at the victor's interview. There is one for each kind of moment, the latest, small enough to be
// saved with your story, so a day you play again gets its pictures again. Mixed into GameScene.
const PRINT = { width: 480, height: 320, quality: 0.7 };

const StillMixin = {
  // Takes one a moment from now, once there is something to see. The HUD is drawn after the arena, so it isn't in it.
  keepStill(moment, wait = 250) {
    if (this.tutorial) return;
    const { story, day } = this;
    this.time.delayedCall(wait, () => this.events.once('render', () => { story.stills[moment] = { day, picture: this.view.picture(PRINT) }; }));
  },
};
