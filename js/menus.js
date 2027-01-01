// Title screen, How to Play, Pause and end-of-day screens.

const SMALL_BUTTON = { width: 120, height: 32, size: 14 };
// Steps a setting round.
function settingButton(scene, x, y, setting, look, changed = () => {}) {
  const toggle = button(scene, x, y, setting.label, () => { setting.next(); toggle.label.setText(setting.label); changed(); }, look);
  return toggle;
}
// Every option of a choice side by side, with the chosen one lit. Returns the buttons.
function choiceButtons(scene, place, choice, look, changed = () => {}) {
  const buttons = Object.entries(choice.options).map(([id, { label }], i) => button(scene, ...place(i), label, () => { choice.choose(id); light(); changed(); }, look));
  const light = () => Object.keys(choice.options).forEach((id, i) => buttons[i].light(id === choice.id));
  light();
  return buttons;
}
function volumeButtons(scene, place, look) { Object.values(Volumes).forEach((volume, i) => settingButton(scene, ...place(i), volume, look)); }

class TitleScene extends Phaser.Scene {
  constructor() { super('title'); }
  create() {
    layOut(this);
    const cx = CFG.WIDTH / 2;
    this.add.image(0, 0, 'menuBg').setOrigin(0);

    // Tributes strolling across the meadow
    ALL_TRIBUTES.filter((_, i) => i % 2 === 0).forEach((info, i) => {
      const y = 470 + (i % 2) * 34;
      const s = this.add.sprite(-60 - i * 150, y, `${info.key}_fists`, 'w0').setScale(1.3).setAlpha(0.85);
      s.anims.play(`${info.key}_fists_walk`);
      s.anims.timeScale = 0.7;
      this.tweens.add({ targets: s, x: CFG.WIDTH + 120, duration: 16000, delay: i * 1200, repeat: -1, onRepeat: () => { s.x = -60; } });
    });

    const title = this.add.text(cx, 128, 'THE ARENA', { fontFamily: UI.font, fontSize: '78px', color: UI.cream, stroke: '#2a1d06', strokeThickness: 8 }).setOrigin(0.5);
    title.setShadow(0, 4, '#000000', 12, true, true);
    this.add.text(cx, 190, 'A Demo Game  ·  twenty-four tributes, one victor', { fontFamily: UI.sans, fontSize: '17px', color: UI.muted }).setOrigin(0.5);
    const g = this.add.graphics();
    g.lineStyle(1.5, 0xc9a54a, 0.6).lineBetween(cx - 200, 215, cx + 200, 215);

    // pick up where you left off, if there is anything to pick up
    const run = Run.load();
    const main = run ? () => this.leaveFor('game', Run.resume(run)) : () => this.leaveFor('training');
    button(this, cx, run ? 268 : 290, run ? `Continue Day ${run.day}` : 'Enter the Arena', main, { width: 300, height: 58, size: 24, primary: true });
    if (run) {
      this.add.text(cx, 308, run.underway ? 'You left during the day, so it starts over and counts as a retry' : 'From dawn', textStyle(13, true, UI.muted)).setOrigin(0.5);
      button(this, cx, 346, 'New Games', () => this.leaveFor('training'), { width: 300, height: 44, size: 19 });
    }
    const small = { width: 145, height: run ? 44 : 50, size: 18 }, row = run ? 398 : 362, styled = { ...small, width: 175 };
    const howTo = button(this, cx, row, 'How to Play', () => this.scene.start('howto', { from: 'title' }), small);
    const views = choiceButtons(this, () => [cx, row], ChosenView, { ...small, width: 84, size: 17 }, () => arrange()), styleButton = settingButton(this, cx, row, ChosenLook, styled);
    // how 3D is drawn has a button only while 3D is chosen
    const arrange = () => {
      const left = is3D() ? -302 : -211; // the whole row, in the middle
      howTo.x = cx + left + 72.5; views.forEach((toggle, i) => { toggle.x = cx + left + 203 + i * 88; }); styleButton.x = cx + left + 516.5;
      styleButton.setVisible(is3D());
      mouse.setVisible(!!ChosenView.chosen.turnsWithMouse);
    };
    this.add.text(cx, run ? 436 : 420, Run.record().wins ? Run.recordText() : 'Esc pauses the game at any time', textStyle(14, true, UI.muted)).setOrigin(0.5);
    const corner = (i) => [890, 34 + i * 38];
    volumeButtons(this, corner, SMALL_BUTTON);
    settingButton(this, ...corner(3), Hints, SMALL_BUTTON);
    const mouse = settingButton(this, ...corner(4), MouseSpeed, SMALL_BUTTON);
    arrange();
    Music.play('anthem');

    this.input.keyboard.once('keydown-ENTER', main);
    this.cameras.main.fadeIn(400, 0, 0, 0);
  }
  leaveFor(scene, data) {
    initAudio();
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(scene, data));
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
      add(s.add.text(480, y0 + 40, 'Aim with the mouse, click to attack,\nhold to lock on and charge\nHold right click (or X) to guard', textStyle(15, true)).setOrigin(0.5, 0));

      add(...keyCap(s, 760, y0 - 12, 'E'));
      add(s.add.text(760, y0 + 40, 'Pick up items, eat berries\nHold by water to drink', textStyle(15, true)).setOrigin(0.5, 0));

      add(s.add.text(760, y0 + 90, 'Hold at trees, rocks, tall grass\nand herbs to gather', textStyle(13, true, UI.muted)).setOrigin(0.5, 0));
      const column = (x, rows) => rows.forEach(([key, about], i) => {
        add(...keyCap(s, x, 352 + i * 36, key, key.length > 1 ? { w: 54 } : {}));
        add(s.add.text(x + 40, 352 + i * 36, about, textStyle(15)).setOrigin(0, 0.5));
      });
      column(130, [
        ['Space', 'Tap to roll, hold to run'],
        ['Shift', 'Hold to sneak: harder to spot'],
        ['B', `Hold for ${CFG.BUILD_SECONDS} seconds to build a shelter (6 wood)`],
        ['M', 'Open or close the map. It fills in where you have been'],
        ['Esc', 'Pause (or P), see every command, or restart the day'],
      ]);
      column(620, [
        ['V', 'Jump over rocks and snares'],
        ['R', 'Climb a crag, or a tree if trained'],
        ['F', 'Hold to bind a wound'],
        ...(ChosenView.chosen.turnsWithMouse ? [['Tab', 'Turn on whoever is after you'], ['Y', 'Hold to look fully up or down']] : []),
      ]);
    },
  },
  {
    title: 'Training',
    draw(s, add) {
      add(s.add.text(480, 140, 'Before the Games you train. Everyone is good at something, and so are you.', textStyle(15, true, UI.muted)).setOrigin(0.5));
      const rows = [
        ...TRAINED_STATS.map(([, label, about]) => [label, `${about}.`]),
        ...Object.values(TALENTS).map(({ label, about }) => [label, about]),
      ];
      rows.forEach(([label, about], i) => {
        const y = 170 + i * 32 + (i >= TRAINED_STATS.length ? 12 : 0);
        add(s.add.text(130, y, label, textStyle(17, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(240, y, about, textStyle(14)).setOrigin(0, 0.5));
      });
      add(s.add.text(480, 486, 'Rivals have the same skills, but you only hear their scores. Mind the ground near shelters and berry bushes: they set snares.\nA high score gives you a head start with sponsors, and brings the Careers to you first.', textStyle(14, true, UI.gold)).setOrigin(0.5));
    },
  },
  {
    title: 'Stay alive',
    draw(s, add) {
      const rows = [
        ['ic_heart', 'Health', 'Lost to wounds, hunger and thirst. Slowly heals while you are fed and watered.'],
        ['ic_food', 'Hunger', 'Drains all day, and food is scarce. Berry bushes regrow slowly, so hunt and plan ahead.'],
        ['ic_water', 'Thirst', 'Drains faster than hunger. Drink from the bank: wading in will freeze you.'],
      ];
      rows.forEach(([icon, name, text], i) => {
        const y = 175 + i * 74;
        add(s.add.image(150, y, icon).setScale(1.6));
        add(s.add.text(185, y - 13, name, textStyle(18, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(185, y + 13, text, textStyle(15)).setOrigin(0, 0.5));
      });
      const y = 430;
      [['food', 'Ration'], ['water', 'Water bottle'], ['bush', 'Berries'], ['nightlock', 'Nightlock: deadly']].forEach(([k, label], i) => {
        const x = 180 + i * 140;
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
  { title: 'The Cornucopia', draw: drawBriefing },
  { title: 'After the bloodbath', draw: drawArenaRules },
  {
    title: 'Weapons',
    draw(s, add) {
      add(s.add.text(480, 140, 'Every real one starts at the Cornucopia. Or make a stone knife or wooden spear: 25% weaker.', textStyle(15, true, UI.muted)).setOrigin(0.5));
      const rows = [
        ['ic_fist', 1, 0, 'fists', 'Weak, but always with you. About 12 hits to win. Q shoves them away.'],
        ['knife', 1.6, -0.5, 'knife', 'Quick and reliable. Three clean hits kill. Q lunges at them.'],
        ['spear', 1, -0.3, 'spear', 'Only stabs: far but narrow. Three hits, weak up close. Q throws it, so fetch it back.'],
        ['axe', 1.4, -0.3, 'axe', 'Slow but brutal: wide swing, big knockback, 2 hits. Q sweeps all around you.'],
        ['bow', 1, 0.6, 'bow', 'Shoots from range. Comes with 6 arrows; find more. Q draws fully: farther, harder.'],
      ];
      rows.forEach(([key, sc, rot, kind, text], i) => {
        const y = 190 + i * 62, { label, trick } = WEAPONS[kind];
        add(s.add.image(180, y, key).setScale(sc).setRotation(rot));
        add(s.add.text(240, y - 11, label, textStyle(18, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(330, y - 11, `${trick}.`, textStyle(15, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(240, y + 12, text, textStyle(15)).setOrigin(0, 0.5));
      });
      add(s.add.text(480, 484, 'In gold, what only that weapon can do. Rivals do it too, so look at what they carry.', textStyle(14, true, UI.gold)).setOrigin(0.5));
      add(s.add.text(480, 506, 'A second weapon goes in your pack: press its number to swap. Rivals drop theirs when they fall.', textStyle(14, true, UI.muted)).setOrigin(0.5));
    },
  },
  {
    title: 'More weapons',
    draw(s, add) {
      add(s.add.text(480, 140, 'What these do, no other weapon can. Rivals use them on you, too.', textStyle(15, true, UI.muted)).setOrigin(0.5));
      const rows = [
        ['net', 1.3, 0, 'Press its number to throw it. For 2 seconds they can\'t move or defend, less with a knife or axe to cut it. A blow tears it, so make it count. At the Cornucopia, or made from 4 fibre.'],
        ['throwknife', 1.5, -0.5, 'Press their number to throw one, even at a run. No guard stops them, so roll when one comes at you. A belt of three, only at the Cornucopia. Fetch them back.'],
        ['sword', 1.1, -0.5, `There is only one, at the Cornucopia. You have ${secondsText(WEAPONS.sword.parry / 1000)} to parry instead of ${secondsText(CFG.PARRY_MS / 1000)}, and the strike back does double. Q cuts through a guard. Don't trade blows with whoever has it.`],
        ['trident', 0.85, -0.5, 'Only ever a rare gift. It thrusts past your guard with its own still up. Parry with it and the prongs rip their weapon away and hold them fast. Against it, roll, and never slash.'],
        ['sling', 1.2, 0, 'Made from 3 fibre, and hurls the stones in your pack. Light hits that stagger. A stone that hits nobody is heard, and draws hunters and the Careers\' guards to look where it fell.'],
        ['branch', 1.1, -0.5, `Lit at a campfire from 1 wood, and burns for a minute, less in rain. Wolves, boars and Brindles keep back. It lights the night, and shows you to everyone. Your weapon waits in your pack.`],
      ];
      rows.forEach(([kind, sc, rot, text], i) => {
        const y = 184 + i * 58;
        add(s.add.image(160, y, kind).setScale(sc).setRotation(rot));
        add(s.add.text(210, y - 20, labelOf(kind), textStyle(18, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(210, y - 8, text, { ...textStyle(13), lineSpacing: 0, wordWrap: { width: 620 } }).setOrigin(0, 0));
      });
    },
  },
  {
    title: 'Fighting',
    draw(s, add) {
      add(s.add.text(480, 140, 'Watch the other person, then answer what they do. Rivals do all of this too, except charge.', textStyle(15, true, UI.muted)).setOrigin(0.5));
      const rows = [
        ['Slash', 'Click', 'A guard stops it and leaves you open. A hunter\'s may be bait: it turns into a thrust if you guard early.'],
        ['Charge', 'Hold the click, then let go', `Locks on in ${secondsText(CFG.AIM_MS / 1000)}, full in ${secondsText(CFG.CHARGE_MS / 1000)}: ${harder(CFG.CHARGED_DAMAGE)} harder, and it breaks a guard. You can't defend, and a hit spoils it.`],
        ['Thrust', 'Click while guarding', 'Slower and narrow, but goes past a held guard. An axe hooks the guard down. Parry, or step aside.'],
        ['Heavy move', 'Q', 'Slowest, and breaks a guard. Each weapon has its own, back in a few seconds.'],
        ['Guard', 'Hold right click, or X', 'Stops most of a slash from the front, and its wound. Each one costs stamina.'],
        ['Parry', 'Guard at the last moment', 'Turns a slash or thrust aside and staggers them. Strike within a second to hit 50% harder.'],
        ['Roll', 'Space', 'Out of the way, the way you\'re moving. It takes a moment to get up, so roll past them.'],
      ];
      rows.forEach(([name, control, text], i) => {
        const y = 172 + i * 42;
        add(s.add.text(150, y - 9, name, textStyle(18, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(270, y - 9, control, textStyle(15, false, UI.muted)).setOrigin(0, 0.5));
        add(s.add.text(150, y + 10, text, textStyle(15)).setOrigin(0, 0.5));
      });
      add(s.add.text(480, 474, 'Rivals show where they will hit. Red slash: guard. Blue thrust or hook: parry or step aside. Orange, heavy: roll.\nWinded, you can neither guard nor roll. A guard is no use against arrows or someone behind you.', textStyle(14, true, UI.gold)).setOrigin(0.5));
    },
  },
  {
    title: 'Wounds',
    draw(s, add) {
      add(s.add.text(480, 140, 'What hits you decides the wound. How it lands decides how bad it is.', textStyle(15, true, UI.muted)).setOrigin(0.5));
      const rows = [
        ['Graze', 'The very edge of a swing, a spear thrust from too close, or an arrow from far off. Little harm, no wound.'],
        ['Bleeding', 'Blades, arrows and wolves. It won\'t stop by itself, and it can kill. Hold F to bind it, standing still. Sneaking, it leaves no trail.'],
        ['Leg hurt', 'Spears, and most hits on someone running away. Slower for a while, so sidestep instead of backing off.'],
        ['Staggered', 'Fists, axes, slings and boars. Slow and unable to strike for a moment. It breaks a rival\'s wind-up.'],
      ];
      rows.forEach(([name, text], i) => {
        const y = 182 + i * 66;
        add(s.add.text(150, y, name, textStyle(18, false, UI.gold)));
        add(s.add.text(290, y, text, { ...textStyle(15), wordWrap: { width: 530 } }));
      });
      add(s.add.text(480, 452, 'You don\'t heal while bleeding. Resting in your shelter closes a wound.', textStyle(14, true, UI.gold)).setOrigin(0.5));
      add(s.add.text(480, 474, 'Blood leaves a trail: hunters can follow yours, and you can follow theirs.\nRivals stop to bind their wounds too. That is a good moment to strike.', textStyle(14, true, UI.muted)).setOrigin(0.5, 0));
    },
  },
  {
    title: 'Hide',
    draw(s, add) {
      add(s.add.image(270, 300, 'treeShadow').setScale(1.8));
      add(s.add.sprite(262, 296, `${PLAYER_INFO.key}_fists`, 'w0').setScale(1.8));
      add(s.add.image(262, 290, 'tree0').setScale(1.8).setAlpha(0.5));
      add(s.add.image(262, 440, 'grass0').setScale(1.5));
      add(s.add.text(480, 160, 'Trees and tall grass hide you.', textStyle(20, false, UI.gold)));
      add(s.add.text(480, 192, [
        'Stay still in cover, or sneak with Shift, and',
        'rivals must almost step on you to notice.',
        'Running or attacking gives you away.',
        '',
        'Someone who glimpses you stops and stares',
        'for half a second. Freeze in cover, or act.',
        '',
        'They hear too: walking close by, running or',
        'chopping from farther. Sneaking is silent.',
        'Run or fight under roosting birds and the',
        'whole flock goes up. Everyone near knows.',
        '',
        'They hide too. Check the grass.',
        'Strike before they notice you for double damage.',
      ].join('\n'), textStyle(15)));
    },
  },
  {
    title: 'Run and hide',
    draw(s, add) {
      add(s.add.text(480, 160, 'You can outrun a hunter once. Then you have to lose them.', textStyle(20, true, UI.gold)).setOrigin(0.5));
      const steps = [
        ['Get a lead', 'Go early: turning your back and getting up to speed takes half a second. You can run for 5.'],
        ['Stop before you\'re empty', 'Run out and you\'re winded: slow, unable to run, and panting loud enough to hear close by.'],
        ['Then get into cover', 'Stop running first, because runners are seen even in cover. Tall grass hides you best.'],
        ['Move off the spot', 'They search where you vanished, follow any blood, then try the next cover. Sneak off, keep still.'],
      ];
      steps.forEach(([name, text], i) => {
        const y = 222 + i * 60;
        add(s.add.text(160, y, String(i + 1), textStyle(28, true, UI.gold)).setOrigin(0.5));
        add(s.add.text(195, y - 11, name, textStyle(18, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(195, y + 12, text, textStyle(15)).setOrigin(0, 0.5));
      });
      add(s.add.text(480, 484, 'A winded hunter pants, and gives up once you\'re well ahead. Rest: standing still brings your breath back fastest.', textStyle(14, true, UI.muted)).setOrigin(0.5));
    },
  },
  {
    title: 'Shelter and night',
    draw(s, add) {
      add(s.add.image(250, 250, 'shelter').setScale(1.9));
      add(s.add.image(210, 400, 'ic_wood').setScale(1.8));
      add(s.add.text(250, 400, '× 6', textStyle(20, false, UI.gold)).setOrigin(0, 0.5));
      add(s.add.text(470, 170, `Each day lasts ${clockText(CFG.DAY_SECONDS)}. Then night falls.`, textStyle(18, false, UI.gold)));
      add(s.add.text(470, 210, [
        'Hold E at a tree trunk to gather wood.',
        'An axe gathers twice as fast.',
        'With 6 wood, press B to build a lean-to.',
        '',
        'Inside your shelter you are hard to spot,',
        'and you heal three times faster.',
        '',
        'Sleep in it for +30 health. In the open the',
        'cold costs 20, or 5 in a hide cloak.',
        'A cave or a fire keeps the cold off.',
      ].join('\n'), textStyle(15)));
    },
  },
  {
    title: 'The night',
    draw(s, add) {
      add(s.add.text(480, 140, 'At nightfall the fallen appear in the sky. Then you choose.', textStyle(15, true, UI.muted)).setOrigin(0.5));
      const rows = [
        ['shelter', 0.62, 'Sleep until dawn', 'Only if nobody hunting is near. The better you are hidden, the closer they can pass.'],
        ['ic_moon', 1.6, 'Or stay awake', 'A minute in the dark. You see little, and so do they. Press Z when you want to sleep.'],
        ['ic_heart', 1.4, 'Mind the cold', 'Out in the open it wears you down. Shelter, a cave or a fire keeps it off.'],
        ['ic_wood', 1.6, 'A fire is a risk', 'It warms you, and shows you to every hunter for miles.'],
        ['ic_fist', 1.2, 'Others sleep', 'A good time to move, or to rob them. Half the Careers sleep too. The rest hunt with torches.'],
      ];
      rows.forEach(([key, scale, name, text], i) => {
        const y = 188 + i * 60;
        add(s.add.image(170, y, key).setScale(scale));
        add(s.add.text(230, y - 13, name, textStyle(18, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(230, y + 13, text, textStyle(14)).setOrigin(0, 0.5));
      });
      add(s.add.text(480, 490, 'Stay up the whole night and you tire sooner the next day.', textStyle(14, true, UI.gold)).setOrigin(0.5));
    },
  },
  {
    title: 'Your pack',
    draw(s, add) {
      add(s.add.text(480, 140, 'Six slots. What you carry is what you can do next.', textStyle(15, true, UI.muted)).setOrigin(0.5));
      const keys = [['1-6', 'Use what is in a slot: eat, drink, bandage, set a snare, swap weapon'], ['G', 'Hold it and press a number to drop that slot'], ['C', 'Open crafting: press a number to make something, or hold B to build a shelter']];
      keys.forEach(([key, text], i) => {
        const y = 184 + i * 44;
        add(...keyCap(s, 190, y, key, { w: 48 }));
        add(s.add.text(232, y - 2, text, textStyle(15)).setOrigin(0, 0.5));
      });
      const rows = [
        [['food', 'cooked', 'meat'], 'Food takes a slot each. Raw meat spoils overnight, so cook it.'],
        [['water'], 'One bottle. Hold E by water to refill it.'],
        [['wood', 'stone', 'fibre', 'herbs', 'hide'], 'From trees, rocks, tall grass, herb plants, boars and wolves.'],
        [['bandage', 'salve'], 'Close your wounds. Salve is stronger, but needs a fire.'],
        [RARE_GIFTS, 'Rare gifts. One goes to somebody every day. See "Sponsors".'],
      ];
      rows.forEach(([kinds, text], i) => {
        const y = 322 + i * 40;
        kinds.forEach((kind, j) => add(fitIcon(s.add.image(150 + j * 34, y, kind), kind, 26)));
        add(s.add.text(330, y, text, textStyle(15)).setOrigin(0, 0.5));
      });
    },
  },
  {
    title: 'Fires and snares',
    draw(s, add) {
      const rows = [
        ['ic_wood', 1.8, 'Campfire', 'Needed for cooked meat, salve, a wooden spear and a hide cloak. It keeps wolves off.'],
        ['fog', 0.6, 'Smoke', 'After 5 seconds hunters see it and come to look. Make one thing, stamp it out with E, and go.'],
        ['cave', 0.6, 'The cave', 'In the hills. A fire inside shows no smoke, and the night is not cold.'],
        ['snare', 1.6, 'Snares', 'Set one by a berry bush for rabbits. They hold a rival for a moment. You can keep four.'],
        ['cache', 1.1, 'Supply cache', 'In the ruins. It opens once, it takes 4 seconds, and it is loud.'],
      ];
      rows.forEach(([key, scale, name, text], i) => {
        const y = 168 + i * 70;
        add(s.add.image(170, y, key).setScale(scale));
        add(s.add.text(230, y - 14, name, textStyle(18, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(230, y + 13, text, textStyle(14)).setOrigin(0, 0.5));
      });
    },
  },
  {
    title: 'The land',
    draw(s, add) {
      add(s.add.text(480, 140, 'Five lands surround the centre, in a new order every Games. The map (M) names those you\'ve entered.', textStyle(15, true, UI.muted)).setOrigin(0.5));
      const found = { forest: 'Wood.', hills: 'Stone, and the cave.', marsh: 'Herbs and tall grass.', meadow: 'Berries, rabbits and tall grass.', ruins: 'Food, bandages and the supply cache.' };
      Object.entries(BIOMES).forEach(([biome, { label, rule, ground }], i) => {
        const y = 188 + i * 58, g = s.add.graphics();
        ground.forEach((c, j) => g.fillStyle(Phaser.Display.Color.HexStringToColor(c).color, 1).fillRect(140 + (j % 2) * 26, y - 20 + Math.floor(j / 2) * 20, 26, 20));
        add(g);
        add(s.add.text(220, y - 12, label, textStyle(18, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(330, y - 12, found[biome], textStyle(15)).setOrigin(0, 0.5));
        add(s.add.text(220, y + 11, rule, textStyle(14, false, UI.muted)).setOrigin(0, 0.5));
      });
      add(s.add.text(480, 484, 'The richest ground is far out, and the far zones close first.', textStyle(14, true, UI.gold)).setOrigin(0.5));
    },
  },
  { title: 'High ground', draw: drawHighGround },
  {
    title: 'Read the arena',
    draw(s, add) {
      const rows = [
        ['ic_water', 1.5, 'Rain', 'Drowns out half of every sound, and washes away blood and footprints within seconds.'],
        ['fog', 0.6, 'Mist', 'Some mornings nobody sees far. Good for slipping past people, and for walking into them.'],
        ['footprints', 1.6, 'Footprints', 'Marsh, pond banks and wet ground keep them. Hunters follow yours. Sneaking leaves none.'],
        ['mockingjay', 1.7, 'Mockingjays', 'They repeat what they hear, from where they sit. Listen for the whistle at the end.'],
        ['bandage', 1.4, 'Going down', 'A blow that should kill may not. Strike again, rob them (E), help them up (T), or walk away.'],
        ['ic_heart', 1.5, 'And you', 'If you go down, crawl. Some will spare you. The Careers won\'t.'],
      ];
      rows.forEach(([key, scale, name, text], i) => {
        const y = 162 + i * 58;
        if (['footprints', 'mockingjay'].includes(key)) add(s.add.ellipse(170, y, 66, 44, 0x8a7a52));
        add(s.add.image(170, y, key).setScale(scale));
        add(s.add.text(230, y - 13, name, textStyle(18, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(230, y + 1, text, textStyle(14)));
      });
    },
  },
  {
    title: 'The closing arena',
    draw(s, add) {
      const g = s.add.graphics();
      const cx = 270, cy = 300, wedge = (i, from, to, color, alpha) => {
        const mid = i * WEDGE_ANGLE, half = WEDGE_ANGLE / 2;
        g.fillStyle(color, alpha).beginPath().arc(cx, cy, to, mid - half, mid + half).arc(cx, cy, from, mid + half, mid - half, true).closePath().fillPath();
      };
      g.fillStyle(0x4b6b33, 1).fillCircle(cx, cy, 130);
      wedge(4, 78, 130, HAZARDS.frost.ground, 0.85);
      wedge(3, 78, 130, HAZARDS.brindles.edge, 0.95);
      wedge(2, 78, 130, HAZARDS.poison.edge, 0.8);
      wedge(1, 78, 130, HAZARDS.fire.edge, 0.85);
      wedge(1, 40, 78, HAZARDS.poison.edge, 0.8);
      g.lineStyle(2, 0xf2e6c9, 0.5).strokeCircle(cx, cy, 130).strokeCircle(cx, cy, 78).strokeCircle(cx, cy, 40);
      for (let i = 0; i < WEDGES.length; i++) {
        const a = (i + 0.5) * WEDGE_ANGLE;
        g.lineBetween(cx + Math.cos(a) * 40, cy + Math.sin(a) * 40, cx + Math.cos(a) * 130, cy + Math.sin(a) * 130);
      }
      add(g);
      add(s.add.text(cx, 450, 'A far zone closes first, then the near one\nbehind it. The centre never closes.', textStyle(14, true, UI.muted)).setOrigin(0.5, 0));
      add(s.add.text(470, 170, 'The arena closes, bit by bit.', textStyle(18, false, UI.gold)));
      add(s.add.text(470, 204, [
        'Nobody tells you which ground is next, but it\'s often',
        'where someone has hidden too long. Animals bolt,',
        'birds scatter, the ground rumbles, a haze builds.',
        'About 10 seconds later it sweeps in from the edge.',
        'Fire kills in seconds. Poison builds up: a short dash',
        'is survivable, and rivals won\'t follow you in.',
        'Three far zones can still be entered, and hold bait.',
        'Brindles own two, and hunt whoever they notice.',
        'Frost takes one. It kills slowly, but a hide cloak',
        'lets in only a quarter, and a fire none of it.',
        'Fire and poison take shelters, frost after a night.',
      ].join('\n'), textStyle(15)));
    },
  },
  {
    title: 'The show',
    draw(s, add) {
      add(s.add.text(480, 140, 'All of it is watched. Be worth watching.', textStyle(15, true, UI.muted)).setOrigin(0.5));
      const rows = [
        ['ic_moon', 1.6, 'Quiet bores them', 'No deaths for a while, and the Gamemakers send fire, poison or beasts to whoever hid longest.'],
        ['parachute', 0.85, 'Boldness wins sponsors', 'They send what you need when you need it, and rare gifts. The next page says how to win them.'],
        ['fog', 0.6, 'Everyone hears the chime', 'Hunters come to look, so be quick. Rivals get gifts too: follow the chime and take theirs.'],
        ['axe', 1.5, 'The feast', 'Once, when eight are left: weapons and supplies at the Cornucopia. You get 30 seconds\' notice.'],
      ];
      rows.forEach(([key, scale, name, text], i) => {
        const y = 194 + i * 72;
        add(s.add.image(165, y, key).setScale(scale));
        add(s.add.text(215, y - 13, name, textStyle(18, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(215, y + 13, text, textStyle(14)).setOrigin(0, 0.5));
      });
    },
  },
  { title: 'Sponsors', draw: drawSponsors },
  {
    title: 'Wild animals',
    draw(s, add) {
      const rows = [
        ['rabbit', 2.2, 'Rabbits', 'Faster than you, so sneak up on one. A good meal.'],
        ['boar', 1.6, 'Boars', 'One that snorts and paws the ground is warning you. Back away, or it charges.'],
        ['wolf', 1.6, 'Wolves', 'Hunt in threes, bolder at dusk. Sprint away, or kill one and the rest run.'],
        ['brindle', 1.5, 'Brindles', 'Faster than you, but their collars turn them back at the edge of their ground.'],
      ];
      rows.forEach(([k, sc, name, text], i) => {
        const y = 158 + i * 62;
        add(s.add.sprite(190, y, `an_${k}`, 'w1').setScale(sc));
        add(s.add.text(260, y - 13, name, textStyle(19, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(260, y + 14, text, textStyle(15)).setOrigin(0, 0.5));
      });
      add(s.add.image(190, 414, 'nest').setScale(1.3));
      add(s.add.text(260, 390, 'Tracker jackers', textStyle(19, false, UI.gold)).setOrigin(0, 0.5));
      add(s.add.text(260, 425, 'They nest in three trees, new ones every Games. Climb or chop one and they swarm.\nOutrun them, or reach water or a fire. An arrow brings one down on whoever is there.', textStyle(14)).setOrigin(0, 0.5));
      add(s.add.image(200, 484, 'meat').setScale(1.6));
      add(s.add.text(230, 484, 'Animals drop meat to cook. Boars and wolves also leave a hide.', textStyle(15)).setOrigin(0, 0.5));
    },
  },
  {
    title: 'Your rivals',
    draw(s, add) {
      const groups = [
        ['The Careers', 'Trained volunteers. Two parties by day, one smoky camp at the Cornucopia by dusk. They split when eight are left.', AI_ROSTER.filter((r) => r.pack)],
        ['Your partner', 'Waits by day at the pond you agreed on (it\'s on your map). Won\'t strike first, and joins you freely. Late on, beware.', AI_ROSTER.filter((r) => r.district === PLAYER_INFO.district)],
        ['Everyone else', 'Four are lone hunters, the best fighters here. Lose them in cover. The rest avoid fights unless cornered, and some travel in twos and threes.\nWho is who, and what they are good at, changes every Games. Anyone in plain sight nearby shows a name, district and score. Scores are a hint, but some hold back.', AI_ROSTER.filter((r) => !r.pack && r.district !== PLAYER_INFO.district)],
      ];
      groups.forEach(([name, text, list], gi) => {
        const y = 162 + gi * 94;
        add(s.add.text(120, y - 24, name, textStyle(19, false, UI.gold)));
        add(s.add.text(120, y + 4, text, { ...textStyle(14), wordWrap: { width: 420 } }));
        list.forEach((r, i) => {
          const x = 580 + (i % 6) * 52, py = y - 4 + Math.floor(i / 6) * 58;
          add(s.add.image(x, py, `${r.key}_portrait`).setScale(0.4));
          add(s.add.text(x, py + 21, r.name, textStyle(11, true, UI.muted)).setOrigin(0.5, 0));
        });
      });
    },
  },
  {
    title: 'How they live',
    draw(s, add) {
      add(s.add.text(480, 140, 'They need what you need: food, water, a weapon, and somewhere to sleep.', textStyle(15, true, UI.muted)).setOrigin(0.5));
      const rows = [
        ['food', 1.6, 'They gather and craft', 'By the same rules as you. When they fall it stays on them: search the body before a hovercraft takes it.'],
        ['shelter', 0.62, 'They make camp', 'They gather wood and build shelters out among the trees. Some risk a fire.'],
        ['fog', 0.6, 'Follow the smoke', 'You will notice a camp\'s smoke from far off. So will the hunters.'],
        ['ic_moon', 1.6, 'Sleepers may hear you', 'Sneak (Shift) and they won\'t. Pairs and threes take turns to keep watch.'],
        ['ic_fist', 1.2, 'Rob them, or strike', 'Hold still beside a sleeper and press E to take all they have. Empty shelters are yours to take.'],
      ];
      rows.forEach(([key, scale, name, text], i) => {
        const y = 192 + i * 64;
        add(s.add.image(170, y, key).setScale(scale));
        add(s.add.text(230, y - 13, name, textStyle(18, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(230, y + 13, text, textStyle(14)).setOrigin(0, 0.5));
      });
    },
  },
  {
    title: 'Allies',
    draw(s, add) {
      add(s.add.text(480, 140, 'You can have one ally at a time. The Careers, and those already in a band, take no outsiders.', textStyle(15, true, UI.muted)).setOrigin(0.5));
      const rows = [
        ['Approach slowly', 'Sneak up with Shift. They stop and face you for a few seconds before they run or attack.'],
        ['Make an offer', 'Hold T close by. It costs 20 food and water, except with your partner. Lone hunters want to see you armed.'],
        ['Or save them', 'Hit whoever is attacking them and they owe you: hold T and they join you for nothing, or leave it, and they repay you some other way.'],
        ['Fight together', 'They follow you, call out hunters, and fight if armed. Leave a weapon for them to pick up.'],
        ['Watch their loyalty', 'It fades faster as the field shrinks. Tap T to share supplies, or win fights together.'],
        ['Know when to leave', 'Once they are "watching you", they strike when you are weak, or rob you in the night. Hold T to part ways.'],
      ];
      rows.forEach(([h, t], i) => {
        const y = 186 + i * 56;
        add(s.add.text(120, y, h, textStyle(18, false, UI.gold)).setOrigin(0, 0.5));
        add(s.add.text(330, y, t, { ...textStyle(14), wordWrap: { width: 510 } }).setOrigin(0, 0.5));
      });
    },
  },
  {
    title: 'Winning',
    draw(s, add) {
      const items = [
        ['Last one standing wins.', 'Outlast the other twenty-three, however many days it takes.'],
        ['Each day ends at nightfall.', 'Sleep, or see the night through. Then it starts again, with less ground and fewer people.'],
        ['Every death fires a cannon.', 'In the bloodbath they wait until the fighting is over. At nightfall, the fallen appear in the sky.'],
        ['If you fall, retry the day.', 'From dawn, as often as you like. Leaving mid-day is a retry too. Win without any: a true victory.'],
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

const LAKE_RULE = 'Beams are the quick way over. Run and you sway, so press against the lean, or walk. Fall or get knocked in and you swim: slow, cold and unable to fight.';

// The rules of the first minute, with the weapons. Shown before every Games as well as here.
// onLake: whether these Games start on the lake, or undefined in the guide, which doesn't know.
function drawBriefing(s, add, onLake) {
  const { fighter, trained, other } = CFG.PULL_SECONDS, yours = AbilityMixin.gripSeconds({ info: PLAYER_INFO });
  add(s.add.text(480, 134, 'Every weapon is wedged in the pile. Stand still to pull one free.', textStyle(16, true, UI.cream)).setOrigin(0.5));
  [['Hunters', fighter, UI.cream], [`With ${TALENTS.hands.label.toLowerCase()}`, trained, UI.cream], ['Without', other, UI.cream], ['You', yours, UI.gold]].forEach(([who, seconds, color], i) => {
    const x = 210 + i * 180;
    add(s.add.text(x, 172, secondsText(seconds), { fontFamily: UI.font, fontSize: '28px', color }).setOrigin(0.5), s.add.text(x, 200, who, textStyle(14, true, color)).setOrigin(0.5));
  });
  const pile = [['knife', 1.6, -0.5], ['spear', 1, -0.3], ['axe', 1.4, -0.3], ['bow', 1, 0.6], ['sword', 1, -0.5], ['throwknife', 1.4, -0.5], ['net', 1.2, 0]], wide = 804 / pile.length;
  pile.forEach(([kind, scale, turn], i) => {
    const x = 78 + wide * (i + 0.5), { damage, trick } = WEAPONS[kind] || THROWN[kind];
    add(s.add.image(x, 240, kind).setScale(scale).setRotation(turn), s.add.text(x, 270, labelOf(kind), textStyle(16, true, UI.gold)).setOrigin(0.5));
    add(s.add.text(x, 282, `${damage ? `${Math.ceil(100 / damage)} clean hits kill. ` : ''}${trick}`, { ...textStyle(12, true), lineSpacing: 0, wordWrap: { width: wide - 8 } }).setOrigin(0.5, 0));
  });
  [
    'Strength makes you quicker, or slower, than that. A blow makes you start over, and someone else can get there first.',
    'Most rivals run for the pile, and a few sprint faster than you can. Hunters go for whoever has their back turned.',
    'Get well clear of the Cornucopia and they let you go. Whoever runs for the trees is likely to live.',
    'Your partner names a pond, waits there by day and whistles when you are near. If it closes, try the next one clockwise.',
  ].forEach((line, i) => add(s.add.text(480, (onLake === false ? 388 : 376) + i * (onLake === false ? 31 : 25), line, textStyle(14, true, i >= 2 ? UI.gold : UI.cream)).setOrigin(0.5)));
  if (onLake !== false) add(s.add.text(480, 494, `${onLake ? 'This time it' : 'In some Games it'} stands on an island in a lake. ${LAKE_RULE}`, { ...textStyle(14, true, '#8fd3ee'), lineSpacing: 2, wordWrap: { width: 760 } }).setOrigin(0.5));
}

// What wins favor, and what it brings. Shown before every Games as well as here.
function drawSponsors(s, add) {
  const { hit, kill, robbed, ruined, escaped, saved, repaid, ungrateful } = CFG.FAVOR, head = (x, y, text) => add(s.add.text(x, y, text, textStyle(17, false, UI.gold)).setOrigin(0, 0.5));
  add(s.add.text(480, 136, 'The bar at the top right is your favor with the crowd. Be bold, and it fills.', textStyle(15, true, UI.muted)).setOrigin(0.5));
  head(100, 168, 'What wins favor');
  [
    [`+${ruined}`, "Destroying the Careers' supplies"], [`+${kill}`, 'A kill, by blade, arrow or mine'], [`+${robbed}`, 'Robbing someone asleep or down, or the Careers\' pile'], [`+${repaid}`, `Paying back a debt. Betraying one costs ${-ungrateful}`], [`+${saved}`, 'Sparing or saving someone'], [`+${escaped}`, 'Shaking off a hunter, or killing a boar or a wolf'],
    [`+${hit}`, 'Each blow you land'], [`+${CFG.FAVOR_PER_POINT}`, 'At the start, for each point you scored above 4'],
  ].forEach(([worth, text], i) => add(s.add.text(134, 193 + i * 19, worth, { ...textStyle(15, false, UI.gold), fontStyle: 'bold' }).setOrigin(1, 0.5), s.add.text(146, 193 + i * 19, text, textStyle(14)).setOrigin(0, 0.5)));
  head(520, 168, 'What it brings');
  [
    "Past the white line, sponsors send help when you badly need it. Once a day, and it uses favor up.",
    "Every day somebody gets a rare gift, by golden parachute. Twice the favor, twice the chance.",
    "Everyone hears its bells. Whoever gets there first has it, so you can take a rival's.",
  ].forEach((text, i) => add(s.add.text(520, 186 + i * 47, text, { ...textStyle(13), lineSpacing: 1, wordWrap: { width: 350 } })));
  const kinds = [
    ['armor', 'Four plates, and each takes one blow to the body. Not the legs: use a spear on it, or catch them running. You run slower and tire sooner.'],
    ['nightglasses', 'See far in the dark, if you stay up. Any flame close by blinds you.'],
    ['paint', 'Lie still anywhere and you all but vanish. Water, rain and running take it off.'],
    ['binoculars', 'They find people hiding in trees and grass.'],
    ['trident', 'Far reach, and a parry with it takes their weapon and holds them.'],
    ['mine', `Not a gift. ${CFG.MINES} plates at the Cornucopia still blink red: dig one up in ${CFG.MINE_DIG_SECONDS} seconds and bury it. It kills whoever steps on it, you too. Rivals do the same: listen for ticking.`],
  ];
  kinds.forEach(([kind, text], i) => {
    const y = 354 + i * 30;
    add(fitIcon(s.add.image(118, y, kind), kind, 26), s.add.text(146, y, labelOf(kind), textStyle(15, false, UI.gold)).setOrigin(0, 0.5));
    add(s.add.text(290, y, text, { ...textStyle(13), lineSpacing: 0, wordWrap: { width: 590 } }).setOrigin(0, 0.5));
  });
}

// Climbing and jumping. The short of it is among the arena's rules, below.
function drawHighGround(s, add) {
  const crag = { rx: 105, ry: 62 };
  canvasTex(s, 'guide_crag', 260, 174, (ctx) => drawCrag(ctx, 130, 87, crag, BIOMES.hills.ground, 0));
  add(s.add.image(210, 230, 'guide_crag'));
  add(s.add.text(480, 140, 'Climb a crag to see who is where. Two of the six are double: climb twice for the widest view.', textStyle(15, true, UI.muted)).setOrigin(0.5));
  const rows = [
    ['R', 'Climb, up or down', `${CFG.CRAG_SECONDS} seconds up, or half that if you trained in climbing.\nAny blow breaks your grip.`],
    ['V', 'Jump', 'Over a wall, fallen tree, rock or snare, or off a crag. Leaping off\nleaves you off balance for a moment, unless you trained in climbing.'],
    ['H', 'Lie flat, anywhere', `Spotted from half as far, or a third up high, except from above or in\na chase. Down and up take a second each, and your hands aren't free.`],
  ];
  rows.forEach(([key, name, text], i) => {
    const y = 184 + i * 68;
    add(...keyCap(s, 380, y, key));
    add(s.add.text(420, y - 14, name, textStyle(18, false, UI.gold)).setOrigin(0, 0.5));
    add(s.add.text(420, y + 18, text, textStyle(14)).setOrigin(0, 0.5));
  });
  add(s.add.text(480, 416, `Hills you simply walk up. From above, blows and arrows hit ${harder(CFG.DOWNHILL_DAMAGE)} harder, and from below ${Math.round((1 - CFG.UPHILL_DAMAGE) * 100)}% softer.\nThe people and smoke you make out from the top stay on your map (M) for ${CFG.SIGHTING_MS / 1000} seconds. You're easier to spot, too.\nWolves and boars can't follow you up a crag, but people can. Blades don't reach up or down. Arrows do.\nA spear, an axe or a shove near the edge knocks you off, for ${CFG.FALL_DAMAGE} damage. It works on them too.`, { ...textStyle(14, true), lineSpacing: 7 }).setOrigin(0.5));
  add(s.add.text(480, 492, 'On a hurt leg you can climb down, but not up, and you can\'t jump.', textStyle(14, true, UI.gold)).setOrigin(0.5));
}

// What to know after the first minute. Shown before every Games as well as here.
const ARENA_RULES = [
  ['Half seen', 'A rival who stops and stares has half seen you. Freeze, run, or strike while they wonder.'],
  ['The dead', `They keep their packs on until a hovercraft comes, ${CFG.BODY_SECONDS} seconds later. Searching one takes ${CFG.ROB_SECONDS}.`],
  ['Careers\' pile', 'What the bloodbath leaves. E steals, a campfire or mine destroys it. Smoke or noise lures its guard.'],
  ['Debts', 'Spare someone who is down, feed a stranger (tap T) or save them. They owe you, and the loyal pay up.'],
  ['Crags', 'R climbs these rocks. What you see from the top stays on your map. You are easier to see, too.'],
  ['Lying flat', 'H, on any dry ground. Spotted from half as far, except from above or in a chase. Up again takes a second.'],
  ['The river', 'More speed, faster swimming. Arrows mostly miss you and slow hunters go round, but it is cold.'],
  ['High ground', `From up a hill or crag, blows and arrows hit ${harder(CFG.DOWNHILL_DAMAGE)} harder. From below, ${Math.round((1 - CFG.UPHILL_DAMAGE) * 100)}% softer.`],
  ['Up a tree', `Hitting someone up there takes strength ${CFG.REACH_UP_STRENGTH}, the climbing skill or an arrow. The same goes for hitting you.`],
  ['Jumping', 'V clears long walls and fallen trees that take seconds to go round. Rivals and wolves jump them too. Boars can\'t.'],
  ['Locking on', `Hold a click for ${secondsText(CFG.AIM_MS / 1000)}, then let go: blades and arrows follow them, ${harder(CFG.AIMED_DAMAGE)} harder.`],
  ['Charging', `Hold it for ${secondsText(CFG.CHARGE_MS / 1000)}: ${harder(CFG.CHARGED_DAMAGE)} harder, and it breaks a guard. But you can't defend, and any hit spoils it.`],
  ['Guards', 'Click while guarding to get past one. Guard at the last moment to parry, then strike back 50% harder.'],
  ['Bait', 'Hunters hold some slashes back, and turn them into a thrust if you guard too early. Guard late.'],
  ['Roll', 'Space, in a fight. Nobody runs at once: turning your back and getting up to speed takes half a second.'],
  ['Roosting birds', 'Run or fight beneath them and the flock goes up. It gives away you, and them.'],
  ['Far ground', 'Past the bones, Brindles hunt whoever they see. Frost kills slowly, less in a hide cloak. Both hold bait.'],
  ['Boars', 'One that snorts and paws the ground is warning you. Back away and it settles.'],
  ['Busy hands', `Using your pack takes ${CFG.USE_SECONDS} seconds, at a walk. Rivals need as long: catch them with their hands full.`],
  ['Blood', 'A wound leaves a trail. Hold F while you sneak and a hand on it stops that, but binds half as fast.'],
];
function drawArenaRules(s, add) {
  const row = Math.min(54, 384 / ARENA_RULES.length);
  ARENA_RULES.forEach(([name, text], i) => {
    const y = 144 + i * row;
    add(s.add.text(100, y, name, textStyle(16, false, UI.gold)).setOrigin(0, 0.5));
    add(s.add.text(236, y, text, { ...textStyle(13), lineSpacing: 0, wordWrap: { width: 660 } }).setOrigin(0, 0.5));
  });
}

// 2:30
function clockText(seconds) { return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`; }
// 1.25 is 25%
function harder(scale) { return `${Math.round((scale - 1) * 100)}%`; }
// 0.5 s, 0.75 s
function secondsText(seconds) { return `${Number(seconds.toFixed(2))} s`; }

function textStyle(size, center = false, color = UI.cream) {
  return { fontFamily: UI.sans, fontSize: `${size}px`, color, align: center ? 'center' : 'left', lineSpacing: 5 };
}

class HowToScene extends Phaser.Scene {
  constructor() { super('howto'); }
  init(data) { this.from = (data && data.from) || 'title'; this.page = 0; }
  create() {
    layOut(this);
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
    const gap = Math.min(20, 390 / n); // between the buttons
    for (let i = 0; i < n; i++) this.dots.fillStyle(i === this.page ? 0xffd166 : 0x5a5548, 1).fillCircle(cx + (i - (n - 1) / 2) * gap, 548, i === this.page ? 6 : 4.5);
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
    layOut(this);
    const cx = CFG.WIDTH / 2;
    const shade = this.add.rectangle(0, 0, CFG.WIDTH, CFG.HEIGHT, 0x05070a, 0.62).setOrigin(0);
    shade.setInteractive(); // swallow clicks
    panel(this, cx - 190, 120, 380, 400, { alpha: 0.94 });
    this.add.text(cx, 150, 'PAUSED', { fontFamily: UI.font, fontSize: '40px', color: UI.cream }).setOrigin(0.5, 0);
    const arena = this.scene.get('game');
    const night = arena.isNight(), left = Math.max(0, CFG.DAY_SECONDS + (night ? CFG.NIGHT_SECONDS : 0) - (arena.elapsed || 0));
    this.add.text(cx, 202, `Day ${arena.day}  ·  ${arena.bloodbathOver ? `${arena.aliveTributes().length} tributes left` : 'The bloodbath'}  ·  ${clockText(left)} to ${night ? 'dawn' : 'nightfall'}`, { fontFamily: UI.sans, fontSize: '13px', color: UI.muted }).setOrigin(0.5, 0);

    volumeButtons(this, (i) => [cx + (i - 1) * 126, 96], SMALL_BUTTON);
    const settings = [Hints, ...(ChosenView.chosen.turnsWithMouse ? [MouseSpeed] : [])];
    settings.forEach((setting, i) => settingButton(this, cx + (i - (settings.length - 1) / 2) * 126, 546, setting, SMALL_BUTTON));
    button(this, cx, 260, 'Resume', () => this.resumeGame(), { width: 280, primary: true });
    const over = (scene, data) => () => { this.scene.launch(scene, data); this.scene.bringToTop(scene); this.scene.pause(); }, half = { width: 136, size: 18 };
    button(this, cx - 72, 322, 'How to Play', over('howto', { from: 'pause' }), half);
    button(this, cx + 72, 322, 'Commands', over('commands'), half);
    button(this, cx, 384, `Restart Day ${arena.day}`, () => { const { snapshot, retries } = arena; this.scene.stop('game'); this.scene.start('game', { seed: this.seed, snapshot, retries: retries + 1 }); }, { width: 280 });
    button(this, cx, 446, 'Quit to Title', () => { this.scene.stop('game'); this.scene.start('title'); }, { width: 280 });
    this.add.text(cx, 494, 'Restart or quit, and it\'s this dawn again, as a retry', { fontFamily: UI.sans, fontSize: '12px', color: UI.muted }).setOrigin(0.5, 0);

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
