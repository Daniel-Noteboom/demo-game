// How to Play: what there is to know, in chapters, and the scene that shows it. "Learn more" beside the choices before the Games (js/training.js) opens it at a glance.
// A page is { title, blocks }, and blocks() lists what it says with the blocks of js/pages.js, which see to the layout.

// ----- at a glance -----
const LAKE_RULE = `Beams are the quick way over. Run and you sway, so press against the lean, or walk. Fall in and you swim: slow, cold and unable to fight. By a beam, R climbs back on, in ${CFG.BEAM_CLIMB_SECONDS} second.`;
// What you can pull from the pile, each with how far to turn its picture.
const PILE = [['knife', -0.5], ['spear', -0.3], ['axe', -0.3], ['bow', 0.6], ['sword', -0.5], ['throwknife', -0.5], ['net', 0]];
const hitsToKill = (kind) => { const { damage } = WEAPONS[kind] || THROWN[kind]; return damage ? Math.ceil(100 / damage) : 0; };
// How long a weapon takes to pull, so that you can choose whether to run for one.
const pullTimes = drawn(54, (s, width) => {
  const { trained, other } = CFG.PULL_SECONDS, yours = AbilityMixin.gripSeconds({ info: PLAYER_INFO });
  return [[`Hunters and ${TALENTS.hands.label.toLowerCase()}`, trained], ['Everyone else', other], ['You', yours, UI.gold]].flatMap(([who, seconds, color = UI.cream], i) => [
    s.add.text((i * width) / 3, 0, secondsText(seconds), { fontFamily: UI.title, fontSize: '28px', color }), s.add.text((i * width) / 3, 36, who, textStyle(14, false, color)),
  ]);
});
const CORNUCOPIA_PAGE = {
  title: 'The Cornucopia',
  blocks: () => [
    lead('Every weapon is wedged in the pile. Stand still to pull one free.'),
    pullTimes,
    rows(PILE.map(([kind, turn]) => {
      const hits = hitsToKill(kind), { trick } = WEAPONS[kind] || THROWN[kind];
      return { art: icon(kind, { turn }), name: labelOf(kind), text: `${hits ? `${hits} clean hits kill. ` : ''}${trick}.` };
    }), { columns: 2 }),
    note('Strength makes you quicker, or slower, than that. A blow makes you start over, and someone else can get there first.'),
  ],
};
const FIRST_MINUTE_PAGE = {
  title: 'The first minute',
  blocks: () => [
    rulesOf([
      ['The rush', 'Most rivals run for the pile, and a few sprint faster than you can. Hunters go for whoever has their back turned.'],
      ['Getting away', 'Get well clear of the Cornucopia and they let you go. Whoever runs for the trees is likely to live.'],
      ['Your partner', 'They name a pond, wait there by day and whistle when you are near. If it closes, try the next one clockwise.'],
      ['The lake', `In some Games the Cornucopia stands on an island in a lake. ${LAKE_RULE}`],
    ]),
  ],
};

// All you need to start with.
const OVERVIEW_PAGE = {
  title: 'Overview',
  blocks: () => [
    lead('Twenty-four go in and one comes out. First, decide: run for a weapon, or for the trees.'),
    subtitle('How long it takes to pull a weapon free, standing still'),
    pullTimes,
    drawn(64, (s, width) => PILE.flatMap(([kind, turn], i) => {
      const x = (i + 0.5) * (width / PILE.length), hits = hitsToKill(kind);
      return [...icon(kind, { turn, size: 32 })(s).map((o) => o.setPosition(x, 14)), s.add.text(x, 32, `${labelOf(kind)}\n${hits ? `${hits} hits kill` : 'Holds them'}`, { ...textStyle(13, true), lineSpacing: 1 }).setOrigin(0.5, 0)];
    })),
    rulesOf([
      ['The rush', 'Most rivals run for the pile. Get well clear of it, and they let you go.'],
      ['Staying alive', 'Drink, eat, and hide in trees or tall grass. Have a shelter by nightfall.'],
      ['Fighting', 'Click to strike. Against red, hold right click to guard. Blue: step aside. Orange: roll with Space.'],
      ['The arena', `It closes in, and by day ${factsOf(CFG.DIFFICULTY).closedBy} only the centre and one pond are left. Stay around one spot for two thirds of a day and the Gamemakers flush you out.`],
      ['Your partner', 'They name a pond, and wait there for you by day.'],
    ]),
  ],
};

// The modes side by side, and what each of their numbers is about.
const DIFFICULTY_PAGE = {
  title: 'Difficulty',
  blocks: () => [
    lead('Chosen before the Games, and kept until they end. The rules are the same in all four.'),
    drawn(142, (s, width) => [['', 'Hunters', 'Closed in by', 'Ponds', 'Food', 'Blows do you'], ...Object.entries(DIFFICULTIES).map(([id, mode]) => {
      const { hunters, closedBy, ponds, food, blows } = factsOf(id);
      return [mode.label, `${hunters} of 23`, `Day ${closedBy}`, String(ponds), capital(food), capital(blows)];
    })].flatMap((cells, y) => cells.map((words, x) => s.add.text((x * width) / 6, y * 29, words, textStyle(15, false, y && x ? UI.cream : UI.gold))))),
    rulesOf([
      ['Hunters', 'The six Careers, and loners who fight best of all. They go looking for people. The rest would rather hide.'],
      ['Closing in', 'How fast the arena shrinks. From that day on only the centre and one pond are left.'],
      ['Ponds', 'Five areas surround the centre. Where there are fewer ponds than that, some areas are dry, so keep a full bottle. The Badlands always have three.'],
      ['Food', 'How many berry bushes and rabbits there are, and bottles lying about.'],
      ['Blows', 'How much you lose to a blow, an arrow or a bite. Yours hurt others as much as ever.'],
    ]),
  ],
};

const SPONSORS_PAGE = {
  title: 'Sponsors',
  blocks() {
    const { hit, kill, robbed, ruined, escaped, saved, repaid, ungrateful } = CFG.FAVOR;
    const deeds = [
      [ruined, "Destroying the Careers' supplies"], [kill, 'A kill, by blade, arrow or mine'], [robbed, 'Robbing someone asleep or down, or the Careers\' pile'], [repaid, `Paying back a debt. Betraying one costs ${-ungrateful}`], [saved, 'Sparing or saving someone'], [escaped, 'Shaking off a hunter, or killing a boar or a wolf'],
      [hit, 'Each blow you land'], [CFG.FAVOR_PER_POINT, 'At the start, for each point you scored above 4'],
    ];
    return [
      lead('The bar at the top right is how much the crowd likes you. Be bold to fill it.'),
      beside(330, [subtitle('What wins favor'), ...rows(deeds.map(([worth, text]) => ({ art: figure(`+${worth}`, 17), text })), { gutter: 48, size: 14 })], [
        subtitle('What it brings'),
        ...[
          `A full bar brings help once a day, if you bleed or have under ${CFG.GIFT_HEALTH} health, or ${CFG.GIFT_HUNGER} food or water. Help empties it, and costs more each day.`,
          'Every day somebody gets a rare gift, by golden parachute. Twice the favor, twice the chance.',
          "Everyone hears its bells. Whoever gets there first has it, so you can take a rival's. The next page says what they are.",
        ].map((words) => paragraph(words, 15, UI.cream)),
      ]),
    ];
  },
};
const GIFTS_PAGE = {
  title: 'Rare gifts',
  blocks: () => [
    lead('One goes to somebody every day, by golden parachute.'),
    rows([
      ['armor', 'Four plates, and each takes one blow to the body. Not the legs: use a spear on it, or catch them running. You run slower and tire sooner.'],
      ['nightglasses', 'See far in the dark, if you stay up. Any flame close by blinds you.'],
      ['paint', 'Lie still anywhere and you all but vanish. Water, rain and running take it off.'],
      ['binoculars', 'They find people hiding in trees and grass.'],
      ['trident', 'Far reach, and a parry with it takes their weapon and holds them.'],
      ['mine', `Not a gift. ${CFG.MINES} plates at the Cornucopia still blink red: dig one up in ${CFG.MINE_DIG_SECONDS} seconds and bury it. It kills whoever steps on it, you too. Rivals do the same: listen for ticking.`],
    ].map(([kind, text]) => ({ art: icon(kind), name: labelOf(kind), text }))),
  ],
};

// What to know after the first minute, in short. A new rule goes in the group it belongs to, and in the overview only if nobody should start without it.
const RULE_PAGES = [
  {
    title: 'Staying hidden',
    blocks: () => rulesOf([
      ['Hiding out', 'Spend two thirds of a day around one spot and the Gamemakers close it, or send wolves. Move camp.'],
      ['Half seen', 'A rival who stops and stares has half seen you. Freeze, run, or strike while they wonder.'],
      ['Lying flat', 'H, on any dry ground. Spotted from half as far, except from above or in a chase. Up again takes a second.'],
      ['Roosting birds', 'Run or fight beneath them and the flock goes up. It gives away you, and them.'],
      ['Blood', 'A wound leaves a trail. Hold F while you sneak and a hand on it stops that, but binds half as fast.'],
      ['Crags', 'R climbs these rocks. What you see from the top stays on your map. You are easier to see, too.'],
    ]),
  },
  {
    title: 'In a fight',
    blocks: () => rulesOf([
      ['Locking on', `Hold a click for ${secondsText(CFG.AIM_MS / 1000)}, then let go: blades and arrows follow them, ${harder(CFG.AIMED_DAMAGE)} harder.`],
      ['Charging', `Hold it for ${secondsText(CFG.CHARGE_MS / 1000)}: ${harder(CFG.CHARGED_DAMAGE)} harder, and it breaks a guard. But you can't defend, and any hit spoils it.`],
      ['Guards', 'Click while guarding to get past one. Guard at the last moment to parry, then strike back 50% harder.'],
      ['Bait', 'Hunters hold some slashes back, and turn them into a thrust if you guard too early. Guard late.'],
      ['Roll', 'Space, in a fight. Nobody runs at once: turning your back and getting up to speed takes half a second.'],
      ['High ground', `From up a hill or crag, blows and arrows hit ${harder(CFG.DOWNHILL_DAMAGE)} harder. From below, ${Math.round((1 - CFG.UPHILL_DAMAGE) * 100)}% softer.`],
      ['Up a tree', `Hitting someone up there takes strength ${CFG.REACH_UP_STRENGTH}, the climbing skill or an arrow. The same goes for hitting you.`],
      ['Busy hands', `Using your pack takes ${CFG.USE_SECONDS} seconds, at a walk. Rivals need as long: catch them with their hands full.`],
    ]),
  },
  {
    title: 'Out there',
    blocks: () => rulesOf([
      ['Jumping', 'V clears long walls and fallen trees that take seconds to go round. Rivals and wolves jump them too. Boars can\'t.'],
      ['The river', 'More speed, faster swimming. Arrows mostly miss you and slow hunters go round, but it is cold.'],
      ['Far ground', 'Past the bones, Brindles hunt whoever they see. Frost kills slowly, less in a hide cloak. Both hold bait.'],
      ['Boars', 'One that snorts and paws the ground is warning you. Back away and it settles.'],
      ['The dead', `They keep their packs on until a hovercraft comes, ${CFG.BODY_SECONDS} seconds later. Searching one takes ${CFG.ROB_SECONDS}.`],
      ['Careers\' pile', 'What the bloodbath leaves. E steals, a campfire or mine destroys it. Smoke or noise lures its guard.'],
      ['Debts', 'Spare someone who is down, feed a stranger (tap T) or save them. They owe you, and the loyal pay up.'],
    ]),
  },
];
const rulesOf = (rules, look = { names: 130 }) => rows(rules.map(([name, text]) => ({ name, text })), look);
const subtitle = (words) => paragraph(words, 17, UI.gold);
const named = (items, look) => rows(items.map(([beside, name, text]) => ({ art: beside, name, text })), look);
// Each with its trick beside the name.
const weapons = (items) => rows(items.map(([kind, beside, text]) => ({ art: beside, name: WEAPONS[kind].label, aside: `${WEAPONS[kind].trick}.`, text })));
const steps = (items) => rows(items.map(([name, text], i) => ({ art: figure(String(i + 1), 30), name, text })));

// ----- pictures drawn for a page -----
// A far zone closes first, then the near one behind it.
function drawZones(s) {
  const g = s.add.graphics(), cx = 125, cy = 125, [near, far, rim] = [38, 74, 124];
  const wedge = (i, from, to, color, alpha) => {
    const mid = i * WEDGE_ANGLE, half = WEDGE_ANGLE / 2;
    g.fillStyle(color, alpha).beginPath().arc(cx, cy, to, mid - half, mid + half).arc(cx, cy, from, mid + half, mid - half, true).closePath().fillPath();
  };
  g.fillStyle(0x4b6b33, 1).fillCircle(cx, cy, rim);
  wedge(4, far, rim, HAZARDS.frost.ground, 0.85);
  wedge(3, far, rim, HAZARDS.brindles.edge, 0.95);
  wedge(2, far, rim, HAZARDS.poison.edge, 0.8);
  wedge(1, far, rim, HAZARDS.fire.edge, 0.85);
  wedge(1, near, far, HAZARDS.poison.edge, 0.8);
  g.lineStyle(2, 0xf2e6c9, 0.5).strokeCircle(cx, cy, rim).strokeCircle(cx, cy, far).strokeCircle(cx, cy, near);
  WEDGES.forEach((_, i) => {
    const a = (i + 0.5) * WEDGE_ANGLE;
    g.lineBetween(cx + Math.cos(a) * near, cy + Math.sin(a) * near, cx + Math.cos(a) * rim, cy + Math.sin(a) * rim);
  });
  return [g];
}
function drawGuideCrag(s) {
  canvasTex(s, 'guide_crag', 260, 174, (ctx) => drawCrag(ctx, 130, 87, { rx: 105, ry: 62 }, BIOMES.hills.ground, 0));
  return [s.add.image(0, 0, 'guide_crag').setOrigin(0).setScale(0.86)];
}
function drawHiding(s) {
  return [
    s.add.image(95, 110, 'treeShadow').setScale(1.6), s.add.sprite(87, 106, `${PLAYER_INFO.key}_fists`, 'w0').setScale(1.6), s.add.image(87, 100, 'tree0').setScale(1.6).setAlpha(0.5),
    s.add.image(87, 260, 'grass0').setScale(1.4),
  ];
}
// Ground in a land's own colours.
const patch = (colors) => (s) => colors.map((color, i) => s.add.rectangle(-22 + (i % 2) * 24, -18 + Math.floor(i / 2) * 19, 24, 19, Phaser.Display.Color.HexStringToColor(color).color).setOrigin(0));
const faces = (people, across) => drawn(Math.ceil(people.length / across) * 56, (s) => people.flatMap(({ key, name }, i) => {
  const x = 20 + (i % across) * 53, y = 20 + Math.floor(i / across) * 56;
  return [s.add.image(x, y, `${key}_portrait`).setScale(0.4), s.add.text(x, y + 20, name, textStyle(11, true, UI.muted)).setOrigin(0.5, 0)];
}));
// Things side by side, with what to know about them all.
const kinds = (items) => rows(items.map(([list, text]) => ({ art: (s) => list.map((kind, i) => fitIcon(s.add.image((i - 2) * 34, 0, kind), kind, 26)), text })), { gutter: 190 });

// ----- the guide -----
const GUIDE = {
  'The basics': [
    {
      title: 'Controls',
      blocks: () => named([
        [cap('WASD'), 'Move', 'Or the arrow keys.'],
        [cap('E'), 'Pick up, drink, gather', 'Eat berries too. Hold it by water, trees, rocks, tall grass and herbs.'],
        [mouse(), 'Aim and attack', 'Click to attack, hold to lock on and charge.'],
        [cap('X'), 'Guard', 'Or hold right click.'],
        [cap('Space'), 'Roll and run', 'Tap to roll, hold to run.'],
        [cap('Shift'), 'Sneak', 'Hold it: harder to spot.'],
        [cap('V'), 'Jump', 'Over rocks and snares.'],
        [cap('R'), 'Climb', 'A crag, a beam, or a tree if trained.'],
        [cap('F'), 'Bind a wound', 'Hold it.'],
        [cap('B'), 'Build a shelter', `Hold for ${CFG.BUILD_SECONDS} seconds, with 6 wood.`],
        [cap('M'), 'Map', 'It fills in where you have been.'],
        [cap('Esc'), 'Pause', 'Or P. See every command, or restart the day.'],
        ...(ChosenView.chosen.turnsWithMouse ? [[cap('Tab'), 'Lock on', 'Face them even as you run.'], [cap('Y'), 'Look', 'Hold to look fully up or down.']] : []),
      ], { columns: 2, size: 14 }),
    },
    {
      title: 'Stay alive',
      blocks: () => [
        named([
          [icon('ic_heart'), 'Health', 'A full bar is 100, here and for the rest. Lost to wounds, hunger and thirst. Slowly heals while you are fed and watered.'],
          [icon('ic_food'), 'Hunger', 'Drains all day, and food is scarce. Berry bushes regrow slowly, so hunt and plan ahead.'],
          [icon('ic_water'), 'Thirst', 'Drains faster than hunger. Drink from the bank: wading in will freeze you.'],
        ]),
        drawn(110, (s, width) => {
          const pond = s.add.graphics(), step = width / 5, x = (i) => step * (i + 0.5);
          pond.fillStyle(0xa8946a, 1).fillEllipse(x(4), 44, 112, 58).fillStyle(0x215a7c, 1).fillEllipse(x(4), 44, 97, 47).fillStyle(0xffffff, 0.12).fillEllipse(x(4) - 14, 36, 42, 13);
          return [pond, ...['food', 'water', 'bush', 'nightlock'].map((kind, i) => s.add.image(x(i), 44, kind).setScale(1.8)), ...['Ration', 'Water bottle', 'Berries', 'Nightlock: deadly', 'Pond'].map((words, i) => s.add.text(x(i), 82, words, textStyle(14, true)).setOrigin(0.5, 0))];
        }),
      ],
    },
    {
      title: 'Training',
      blocks: () => [
        lead('Before the Games you train. Everyone is good at something, and so are you.'),
        rows(TRAINED_STATS.map(([, name, about]) => ({ name, text: `${about}.` })), { names: 130 }),
        note('A high score gives you a head start with sponsors, and brings the Careers to you first.'),
      ],
    },
    {
      title: 'Training Centre',
      blocks: () => [
        lead(`A visit before the Games, if you like: ${CFG.HALL_SECONDS / 60} minutes, and ${CFG.HALL_TALKS} talks that come to something.`),
        rulesOf([
          ['Watching', 'Stand and look at someone who is training, and you learn their best skill.'],
          ['Training', `E at a station. Your skill, and your last ${CFG.HALL_POINTS} points, go where you do well.`],
          ['Being seen', 'Do well in front of people, and they will hear you out. But if a Career sees it, they all look out for you.'],
          ...Object.values(PROMISES).map(({ tag, about }) => [capital(tag.toLowerCase()), about]),
          ['Your score', `Then show the Gamemakers one station, for a score from ${SESSION.LEAST} to ${SESSION.BEST}. From ${SESSION.DARES_FROM} you can risk it on one shot.`],
        ]),
      ],
    },
    {
      title: 'Skills',
      blocks: () => [
        lead('You bring one of these with you. Rivals have them too, but you only hear their scores.'),
        rows(Object.values(TALENTS).map(({ label, icon: picture, about }) => ({ art: icon(picture, { size: 32 }), name: label, text: about }))),
        note('Mind the ground near shelters and berry bushes: rivals set snares.'),
      ],
    },
    DIFFICULTY_PAGE,
    {
      title: 'Winning',
      blocks: () => steps([
        ['Last one standing wins.', 'Outlast the other twenty-three, however many days it takes.'],
        ['Each day ends at nightfall.', 'Sleep, or see the night through. Then it starts again, with less ground and fewer people.'],
        ['Every death fires a cannon.', 'In the bloodbath they wait until the fighting is over. At nightfall, the fallen appear in the sky.'],
        ['If you fall, retry the day.', 'From dawn, as often as you like. Leaving mid-day is a retry too. Win without any: a true victory.'],
      ]),
    },
  ],
  'At a glance': [OVERVIEW_PAGE, CORNUCOPIA_PAGE, FIRST_MINUTE_PAGE, ...RULE_PAGES],
  Fighting: [
    {
      title: 'Weapons',
      blocks: () => [
        lead('Every real one starts at the Cornucopia. Or make a stone knife or wooden spear: 25% weaker.'),
        weapons([
          ['fists', icon('ic_fist'), 'Weak, but always with you. About 12 hits to win. Q shoves them away.'],
          ['knife', icon('knife', { turn: -0.5 }), 'Quick and reliable. Three clean hits kill. Q lunges at them.'],
          ['spear', icon('spear', { turn: -0.3, size: 52 }), 'Only stabs: far but narrow, so aim. Three hits, weak up close. Q throws it, always where you can fetch it.'],
          ['axe', icon('axe', { turn: -0.3 }), 'Slow but brutal: wide swing, big knockback, 2 hits. Q sweeps all around you.'],
          ['bow', icon('bow', { turn: 0.6 }), 'Shoots from range. Comes with 6 arrows; find more. Q draws fully: farther, harder.'],
        ]),
        note('Beside each name, what only that weapon can do. Rivals do it too, so look at what they carry.'),
        lead('A second weapon goes in your pack: press its number to swap. Rivals drop theirs when they fall.'),
      ],
    },
    {
      title: 'More weapons',
      blocks: () => [
        named([
          [icon('net'), 'Net', 'Press its number to throw it. For 2 seconds they can\'t move or defend, less with a knife or axe to cut it. A blow tears it, so make it count. At the Cornucopia, or made from 4 fibre.'],
          [icon('throwknife', { turn: -0.5 }), 'Throwing knives', 'Press their number to throw one, even at a run. No guard stops them, so roll when one comes at you. Three, only at the Cornucopia. Fetch them back.'],
          [icon('sword', { turn: -0.5 }), 'Sword', `There is only one, at the Cornucopia. You have ${secondsText(WEAPONS.sword.parry / 1000)} to parry instead of ${secondsText(CFG.PARRY_MS / 1000)}, and the strike back does double. Q cuts through a guard. Don't trade blows with whoever has it.`],
          [icon('trident', { turn: -0.5, size: 52 }), 'Trident', 'Only ever a rare gift. It thrusts past your guard with its own still up. A parry rips their weapon away and holds them fast. Against it, roll, never slash.'],
          [icon('sling'), 'Sling', 'Made from 3 fibre, and hurls the stones in your pack. Light hits that stagger. One that hits nobody draws hunters and the Careers\' guards to where it fell.'],
          [icon('branch', { turn: -0.5 }), 'Burning branch', 'Lit at a campfire from 1 wood, and burns for a minute, less in rain. Wolves, boars and Brindles keep back. It lights the night, and shows everyone where you are.'],
        ], { size: 14 }),
      ],
    },
    {
      title: 'Attacks',
      blocks: () => [
        lead('Watch the other person, then answer what they do. Rivals do all of this too, except charge.'),
        rows([
          ['Slash', 'Click', 'Quick and wide, but a guard stops it and leaves you open. A hunter\'s may be bait: it turns into a thrust if you guard early.'],
          ['Charge', 'Hold the click, then let go', `Locks on in ${secondsText(CFG.AIM_MS / 1000)}, full in ${secondsText(CFG.CHARGE_MS / 1000)}: ${harder(CFG.CHARGED_DAMAGE)} harder, and it breaks a guard. You can't defend, and a hit spoils it.`],
          ['Thrust', 'Click while guarding', 'Slower and narrow, but longer, and it goes past a held guard. An axe hooks the guard down instead. Parry, or step aside.'],
          ['Heavy move', 'Q', 'Slowest, and breaks a guard. Each weapon has its own, back in a few seconds.'],
        ].map(([name, aside, text]) => ({ name, aside, text }))),
      ],
    },
    {
      title: 'Defence',
      blocks: () => [
        rows([
          ['Guard', 'Hold right click, or X', 'Stops most of a slash from the front, and its wound. Each one costs stamina.'],
          ['Parry', 'Guard at the last moment', 'Turns a slash or thrust aside and staggers them. Strike within a second to hit 50% harder.'],
          ['Roll', 'Space', 'Out of the way, the way you\'re moving. It takes a moment to get up, so roll past them.'],
        ].map(([name, aside, text]) => ({ name, aside, text }))),
        subtitle('Rivals show where they will hit'),
        rows([['#ff5a4f', 'Red slash', 'Guard.'], ['#6fc8ff', 'Blue thrust or hook', 'Parry or step aside.'], ['#ffa02e', 'Orange, heavy', 'Roll.']].map(([color, name, text]) => ({ art: (s) => [s.add.rectangle(0, 0, 26, 26, Phaser.Display.Color.HexStringToColor(color).color)], name, text })), { columns: 3, gutter: 46 }),
        note('Winded, you can neither guard nor roll. A guard is no use against arrows or someone behind you.'),
      ],
    },
    {
      title: 'Wounds',
      blocks: () => [
        lead('What hits you decides the wound. How it lands decides how bad it is.'),
        rulesOf([
          ['Graze', 'The very edge of a swing, a spear thrust from too close, or an arrow from far off. Little harm, no wound.'],
          ['Bleeding', 'Blades, arrows and wolves. It won\'t stop by itself, and it can kill. Hold F to bind it, standing still. Sneaking, it leaves no trail.'],
          ['Leg hurt', 'Spears, and most hits on someone running away. Slower for a while, so sidestep instead of backing off.'],
          ['Staggered', 'Fists, axes, slings and boars. Slow and unable to strike for a moment. It breaks a rival\'s wind-up.'],
        ]),
        note('You don\'t heal while bleeding. Resting in your shelter closes a wound.'),
        lead('Blood leaves a trail: hunters can follow yours, and you can follow theirs. Rivals stop to bind their wounds too. That is a good moment to strike.'),
      ],
    },
  ],
  'Hide and run': [
    {
      title: 'Hide',
      blocks: () => [beside(180, [drawn(340, drawHiding)], [
        rulesOf([
          ['Trees and tall grass hide you', 'Stay still in cover, or sneak with Shift, and rivals must almost step on you to notice. Running or attacking gives you away.'],
          ['Half seen', 'Someone who glimpses you stops and stares for half a second. Freeze in cover, or act.'],
          ['They hear too', 'Walking close by, running or chopping from farther. Sneaking is silent. Run or fight under roosting birds and the whole flock goes up. Everyone near knows.'],
          ['Listen for them', 'The steps of someone coming your way fall heavier, and louder as they near. Someone who sneaks makes no sound.'],
          ['They hide too', 'Check the grass. Strike before they notice you for double damage.'],
        ], {}),
      ])],
    },
    {
      title: 'Lose a hunter',
      blocks: () => [
        lead('You can outrun a hunter once. Then you have to lose them.'),
        steps([
          ['Get a lead', 'Go early: turning your back and getting up to speed takes half a second. You can run for 5.'],
          ['Stop before you\'re empty', 'Run out and you\'re winded: slow, unable to run, and panting loud enough to hear close by.'],
          ['Then get into cover', 'Stop running first, because runners are seen even in cover. Tall grass hides you best.'],
          ['Move off the spot', 'They search where you vanished, follow any blood, then try the next cover. Sneak off, keep still.'],
        ]),
        note('A winded hunter pants, and gives up once you\'re well ahead. Rest: standing still brings your breath back fastest.'),
      ],
    },
  ],
  'Camp and pack': [
    {
      title: 'Shelter',
      blocks: () => [
        lead(`Each day lasts ${clockText(CFG.DAY_SECONDS)}. Then night falls.`),
        named([
          [icon('ic_wood'), 'Gather 6 wood', 'Hold E at a tree trunk. An axe gathers twice as fast.'],
          [icon('shelter', { size: 52 }), 'Build a lean-to', 'With 6 wood, press B. Inside your shelter you are hard to spot, and you heal three times faster.'],
          [icon('ic_moon'), 'Sleep in it', 'For +30 health. In the open the cold costs 20, or 5 in a hide cloak. A cave or a fire keeps the cold off.'],
        ]),
      ],
    },
    {
      title: 'The night',
      blocks: () => [
        lead('At nightfall the fallen appear in the sky. Then you choose.'),
        named([
          [icon('shelter', { size: 52 }), 'Sleep until dawn', 'Only if nobody hunting is near. The better you are hidden, the closer they can pass.'],
          [icon('ic_moon'), 'Or stay awake', 'A minute in the dark. You see little, and so do they. Press Z when you want to sleep.'],
          [icon('ic_heart'), 'Mind the cold', 'Out in the open it wears you down. Shelter, a cave or a fire keeps it off.'],
          [icon('ic_wood'), 'A fire is a risk', 'It warms you, and shows you to every hunter for miles.'],
          [icon('ic_fist'), 'Others sleep', 'A good time to move, or to rob them. Half the Careers sleep too. The rest hunt with torches.'],
        ]),
        note('Stay up the whole night and you tire sooner the next day.'),
      ],
    },
    {
      title: 'Your pack',
      blocks: () => [
        lead('Six slots. What you carry is what you can do next.'),
        rows([['1-6', 'Use what is in a slot: eat, drink, bandage, set a snare, swap weapon.'], ['G', 'Hold it and press a number to drop that slot, or Q to drop your weapon.'], ['C', 'Open crafting: press a number to make something, or hold B to build a shelter.']].map(([key, text]) => ({ art: cap(key), text }))),
        kinds([
          [['food', 'cooked', 'meat'], 'Food takes a slot each. Raw meat spoils overnight, so cook it.'],
          [['water'], 'One bottle. Hold E by water to refill it.'],
          [['wood', 'stone', 'fibre', 'herbs', 'hide'], 'From trees, rocks, tall grass, herb plants, boars and wolves.'],
          [['bandage', 'salve'], 'Close your wounds. Salve is stronger, but needs a fire.'],
          [RARE_GIFTS, 'Rare gifts. One goes to somebody every day. See "The show".'],
        ]),
      ],
    },
    {
      title: 'Fires and snares',
      blocks: () => named([
        [icon('ic_wood'), 'Campfire', 'Needed for cooked meat, salve, a wooden spear and a hide cloak. It keeps wolves off.'],
        [icon('fog'), 'Smoke', 'After 5 seconds hunters see it and come to look. Make one thing, stamp it out with E, and go.'],
        [icon('cave', { size: 52 }), 'The cave', 'In the hills or on the tableland. A fire inside shows no smoke, and the night is not cold.'],
        [icon('snare'), 'Snares', 'Set one by a berry bush for rabbits. They hold a rival for a moment. You can keep four.'],
        [icon('cache', { size: 46 }), 'Supply cache', 'In the ruins, on the flats or in the jungle. It opens once, it takes 4 seconds, and it is loud.'],
      ]),
    },
  ],
  'Which arena': Object.values(ARENAS).flatMap(({ label, about, lands, hours }) => [{
    title: `The ${label}`,
    blocks: () => [
      lead(about),
      rows(lands.map((id) => BIOMES[id]).map(({ label: name, found, rule, ground }) => ({ art: patch(ground), name, aside: found, text: rule }))),
      note('The richest ground is far out, and the far zones close first.'),
      lead('You choose the arena before the Games. Left to chance, nobody says which it is, and your first Games are in the Wilds.'),
    ],
  }, ...(hours ? [{
    title: `The hours of the ${label}`,
    blocks: () => [
      rulesOf([
        ['The bell', `It tolls every ${Math.round((hours.at[1] - hours.at[0]) * CFG.DAY_SECONDS)} seconds from the end of the bloodbath, never at night, and carries on in the morning where it stopped. You have ${CFG.CLOSE_SIGNS} seconds to step aside, and it passes after ${CFG.HOUR_LASTS}. Shelters and trees survive it.`],
        ['What comes', 'Fire, poison, Brindles, frost, or nothing at all. Which comes where changes from Games to Games, and never during them. Your map shows what you have seen.'],
        ['The pools', `One in each wedge, full for ${CFG.POOL_LASTS} seconds after its hour has passed. Then it is dry until the bell comes round again. All are full at first. The sea round the Cornucopia is salt.`],
        ['The end', 'The ground closes a day sooner than in the other arenas. With two wedges left, the bell stops and the pools stay full.'],
      ]),
    ],
  }] : [])]),
  'The arena': [
    {
      title: 'Climbing',
      blocks: () => [
        lead('Climb a crag to see who is where. Some are double: climb twice for the widest view.'),
        beside(225, [drawn(150, drawGuideCrag)], named([
          [cap('R'), 'Climb, up or down', `${CFG.CRAG_SECONDS} seconds up, or half that if you trained in climbing. Any blow breaks your grip.`],
          [cap('V'), 'Jump', 'Over a wall, fallen tree, rock or snare, or off a crag. Leaping off leaves you off balance for a moment, unless you trained in climbing.'],
          [cap('H'), 'Lie flat, anywhere', 'Spotted from half as far, or a third up high, except from above or in a chase. Down and up take a second each, and your hands aren\'t free.'],
        ])),
        note('On a hurt leg you can climb down, but not up, and you can\'t jump.'),
      ],
    },
    {
      title: 'High ground',
      blocks: () => rulesOf([
        ['Hills', `You simply walk up. From above, blows and arrows hit ${harder(CFG.DOWNHILL_DAMAGE)} harder, and from below ${Math.round((1 - CFG.UPHILL_DAMAGE) * 100)}% softer.`],
        ['What you see', `The people and smoke you make out from the top stay on your map (M) for ${CFG.SIGHTING_MS / 1000} seconds. You're easier to spot, too.`],
        ['Who follows', 'Wolves and boars can\'t follow you up a crag, but people can. Blades don\'t reach up or down. Arrows do.'],
        ['The edge', `A spear, an axe or a shove near the edge of a crag knocks you off, for ${CFG.FALL_DAMAGE} damage. It works on them too.`],
      ]),
    },
    {
      title: 'Signs',
      blocks: () => named([
        [icon('ic_water'), 'Rain', 'Drowns out half of every sound, and washes away blood and footprints within seconds.'],
        [icon('fog'), 'Mist', 'Some mornings nobody sees far. Good for slipping past people, and for walking into them.'],
        [icon('footprints', { on: 0x8a7a52 }), 'Footprints', 'Marsh, sand, pond banks and wet ground keep them. Hunters follow yours. Sneaking leaves none.'],
        [icon('mockingjay', { on: 0x8a7a52 }), 'Mockingjays', 'They repeat what they hear, from where they sit. Listen for the whistle at the end.'],
        [icon('bandage'), 'Going down', 'A blow that should kill may not. Strike again, rob them (E), help them up (T), or walk away.'],
        [icon('ic_heart'), 'And you', 'If you go down, crawl. Some will spare you. The Careers won\'t.'],
      ]),
    },
    {
      title: 'Surprise plots',
      blocks: () => [
        lead('In surprise Games the Gamemakers have a plan. Nobody tells you which one. It shows a little on day 1, and grows from there.'),
        rulesOf([
          ['The drought', 'Ponds sink, and then are gone. By day 3 the only water is in the middle, for everyone.'],
          ['First snow', 'It takes every footprint, until more falls. No more berries grow. Water freezes: eat snow (hold E), or melt it at a fire, which doesn\'t chill you. Make a hide cloak: without one you move and heal more slowly.'],
          ['Lightning', 'It goes for metal, carried or lying about, a heap most of all. If your hair stands on end, drop yours (hold G, then Q) and run. Lay some by a camp and it may strike there. Only the cave and the Cornucopia are safe. Wood and stone draw none.'],
          ['The storm', 'Nobody hears or sees far, arrows drift, and no fire burns in the open. Most rivals sit it out.'],
          ['High water', 'A new river cuts the arena in two and rises every night. Swim, or be on the side you want.'],
        ]),
      ],
    },
    {
      title: 'Closing in',
      blocks: () => [beside(250, [drawn(250, drawZones), lead(`Far zones close before the near ones behind them. By day ${factsOf(CFG.DIFFICULTY).closedBy} only the centre and one pond are left.`)], [
        rulesOf([
          ['It closes faster every day', 'One zone on day 1, two on day 2, then three a day. Nobody tells you which ground is next, but it\'s often where someone has hidden too long. Animals bolt, birds scatter, the ground rumbles, a haze builds. About 10 seconds later it sweeps in from the edge.'],
          ['Fire and poison', 'Fire kills in seconds. Poison builds up: a short dash is survivable, and rivals won\'t follow you in. Both take shelters.'],
          ['Brindles and frost', 'Three far zones can still be entered, and hold bait. Brindles own two, and hunt whoever they notice. Frost takes one. It kills slowly, but a hide cloak lets in only a quarter, and a fire none of it. It takes shelters after a night.'],
        ], {}),
      ])],
    },
  ],
  'The show': [
    {
      title: 'Being watched',
      blocks: () => [
        lead('All of it is watched. Be worth watching.'),
        named([
          [icon('ic_moon'), 'Quiet bores them', 'No deaths for a while, or someone hiding in one place for two thirds of a day, and the Gamemakers send fire, poison or beasts.'],
          [icon('sword', { turn: -0.5 }), 'Fights find you', 'Have a calm spell, and they may drive two rivals into a fight near you. Follow the noise to rob the winner or save someone, or use it to slip away.'],
          [icon('parachute', { size: 48 }), 'Boldness wins sponsors', 'They send what you need when you need it, and rare gifts. The next page says how to win them.'],
          [icon('fog'), 'Everyone hears the chime', 'Hunters come to look, so be quick. Rivals get gifts too: follow the chime and take theirs.'],
          [icon('axe', { turn: -0.3 }), 'The feast', 'Once, when eight are left: weapons and supplies at the Cornucopia. You get 30 seconds\' notice.'],
        ]),
      ],
    },
    SPONSORS_PAGE, GIFTS_PAGE,
  ],
  'Who is out there': [
    {
      title: 'Your rivals',
      blocks: () => {
        const from = (test) => AI_ROSTER.filter(test), home = (r) => r.district === PLAYER_INFO.district;
        return [
          beside(330,
            [rulesOf([['The Careers', 'Trained volunteers. Two parties by day, one smoky camp at the Cornucopia by dusk. They split when eight are left.']], {}), faces(from((r) => r.pack), 6)],
            [rulesOf([['Your partner', 'Waits by day at the pond you agreed on (it\'s on your map). Won\'t strike first, and joins you freely. Late on, beware.']], {}), faces(from(home), 6)]),
          rulesOf([['Everyone else', 'Some are lone hunters, the best fighters here: more of them the harder the Games. Lose them in cover. The rest avoid fights unless cornered, and some travel in twos and threes.\nWho is who, and what they are good at, changes every Games. Anyone in plain sight nearby shows a name, district and score. Scores are a hint, but some hold back.']], {}),
          faces(from((r) => !r.pack && !home(r)), 12),
        ];
      },
    },
    {
      title: 'How they live',
      blocks: () => [
        lead('They need what you need: food, water, a weapon, and somewhere to sleep.'),
        named([
          [icon('food'), 'They gather and craft', 'By the same rules as you. When they fall it stays on them: search the body before a hovercraft takes it.'],
          [icon('shelter', { size: 52 }), 'They make camp', 'They gather wood and build shelters out among the trees. Some risk a fire.'],
          [icon('fog'), 'Follow the smoke', 'You will notice a camp\'s smoke from far off. So will the hunters.'],
          [icon('ic_moon'), 'Sleepers may hear you', 'Sneak (Shift) and they won\'t. Pairs and threes take turns to keep watch.'],
          [icon('ic_fist'), 'Rob them, or strike', 'Hold still beside a sleeper and press E to take all they have. Empty shelters are yours to take.'],
        ]),
      ],
    },
    {
      title: 'The pile',
      blocks: () => [
        lead('The Careers stack what is left at the Cornucopia, and live off it. It doesn\'t stay theirs.'),
        rulesOf([
          ['Rob it', 'By day one of them stands guard, and smoke or noise draws them off. Hold E to take one thing after another. They notice three.'],
          ['Ruin it', 'A campfire or a landmine beside the pile destroys it for good.'],
          ['Take it over', `Once the Careers fall apart it is anyone\'s. Hold B beside it for ${CFG.HOLD_SECONDS} seconds. Rivals go for it too.`],
          ['What you get', 'More supplies every dawn you are there, and room for what you can\'t carry: G and a number puts it by. The horn keeps the wind off at night.'],
          ['What it costs', 'Everyone knows where you are. Hunters come to look and thieves creep in, by night as well, and a bigger pile draws more of them.'],
          ['Keeping it', 'Go far from it, and whoever walks in has it.'],
        ]),
      ],
    },
    {
      title: 'They learn',
      blocks: () => [
        lead('Whoever sees one of your ruses, and lives, won\'t fall for it again. Seconds later they tell their friends.'),
        rulesOf([
          ['From a tree', 'Strike from up there and they stop to look up into trees. They can spot you in one.'],
          ['From tall grass', 'They walk wide of it, and stop to look into it.'],
          ['By the water', 'They look the bank over before they drink, and watch their back.'],
          ['Snares', 'They prod the ground, and step round yours.'],
          ['In their sleep', 'Rob or strike a sleeper and they sleep lightly. Even sneaking may wake them.'],
          ['Leave no witness', 'Anyone near who was facing your way saw it. Kill the only one before they tell, and nobody learns a thing.'],
        ], { names: 176 }),
      ],
    },
    {
      title: 'Allies',
      blocks: () => [
        lead('You can have one ally at a time. The Careers, and those already in a band, take no outsiders.'),
        rulesOf([
          ['Approach slowly', 'Sneak up with Shift. They stop and face you for a few seconds before they run or attack.'],
          ['Make an offer', 'Hold T close by. It costs 20 food and water, except with your partner. Lone hunters want to see you armed.'],
          ['Or save them', 'Hit whoever is attacking them and they owe you: hold T and they join you for nothing, or leave it, and they repay you some other way.'],
          ['Fight together', 'They follow you, call out hunters, and fight if armed. Leave a weapon for them to pick up.'],
          ['Watch their loyalty', 'It fades faster as the field shrinks. Tap T to share supplies, or win fights together.'],
          ['Know when to leave', 'Once they are "watching you", they strike when you are weak, or rob you in the night. Hold T to part ways.'],
        ], { names: 176 }),
      ],
    },
    {
      title: 'Animals',
      blocks: () => {
        const animal = (kind) => icon(`an_${kind}`, { frame: 'w1', size: 84 });
        return [
          named([
            [animal('rabbit'), 'Rabbits', 'Faster than you, so sneak up on one. A good meal.'],
            [animal('boar'), 'Boars', 'One that snorts and paws the ground is warning you. Back away, or it charges.'],
            [animal('wolf'), 'Wolves', 'Hunt in threes, bolder at dusk. Sprint away, or kill one and the rest run.'],
            [animal('brindle'), 'Brindles', 'Faster than you, but their collars turn them back at the edge of their ground.'],
            [icon('nest', { size: 46 }), 'Tracker jackers', 'They nest in three trees, new ones every Games. Climb or chop one and they swarm. Outrun them, or reach water or a fire. An arrow brings one down on whoever is there.'],
            [icon('meat'), 'Meat and hide', 'Animals drop meat to cook. Boars and wolves also leave a hide.'],
          ]),
        ];
      },
    },
  ],
};
const HOWTO_PAGES = Object.entries(GUIDE).flatMap(([chapter, pages]) => pages.map((page) => ({ ...page, chapter })));

class HowToScene extends Phaser.Scene {
  constructor() { super('howto'); }
  // from: the scene to go back to, and chapter: where to open it.
  init({ from = 'title', chapter } = {}) { Object.assign(this, { from, page: Math.max(0, HOWTO_PAGES.findIndex((p) => p.chapter === chapter)), made: [] }); }
  create() {
    layOut(this);
    new Backdrop(this, 'pageShade');
    Object.entries({ RIGHT: () => this.go(this.page + 1), LEFT: () => this.go(this.page - 1), ESC: () => this.close() }).forEach(([key, act]) => this.input.keyboard.on(`keydown-${key}`, act));
    this.show();
  }
  go(page) {
    if (page >= HOWTO_PAGES.length) { this.close(); return; }
    this.page = Math.max(0, page);
    this.show();
  }
  show() {
    const page = HOWTO_PAGES[this.page], { chapter } = page, tabs = GUIDE[chapter], open = (title) => this.go(HOWTO_PAGES.findIndex((p) => p.chapter === chapter && p.title === title));
    const named = (ids) => Object.fromEntries(ids.map((id) => [id, id])), last = this.page === HOWTO_PAGES.length - 1;
    this.made.forEach((o) => o.destroy());
    const words = layBlocks(this, page.blocks(), PAGE.tabbed);
    this.made = [
      ...pageFrame(this, 'How to Play', named(Object.keys(GUIDE)), chapter, (id) => this.go(HOWTO_PAGES.findIndex((p) => p.chapter === id))), pageTitle(this, page.title),
      ...segments(this, PAGE.x, 80, named(tabs.map(({ title }) => title)), page.title, open, { height: 36, size: 14 }), ...words,
      flatButton(this, PAGE.left, 578, 'Close', () => this.close(), { width: 110 }),
      this.add.text(PAGE.x + PAGE.width - 262, 599, `${this.page + 1} of ${HOWTO_PAGES.length}`, textStyle(14, false, UI.muted)).setOrigin(1, 0.5),
      flatButton(this, PAGE.x + PAGE.width - 120, 578, last ? 'Done' : 'Next', () => this.go(this.page + 1), { width: 120, lit: true }),
    ];
    if (this.page) this.made.push(flatButton(this, PAGE.x + PAGE.width - 246, 578, 'Back', () => this.go(this.page - 1), { width: 120 }));
    this.over = words.over;
    this.tweens.add({ targets: words, alpha: { from: 0, to: 1 }, duration: 180 });
  }
  close() {
    if (this.from === 'title') this.scene.start('title'); else { this.scene.resume(this.from); this.scene.stop(); }
  }
}
