// What the tutorials teach, one list of lessons each. js/tutorial.js runs them in the real arena, under the real rules, so a lesson only says
// what to ask of you and how to tell that you did it. To teach something else, add a tutorial here.
// The other tutorials are in js/lessons-*.js, in the order that index.html lists them.
//   about, end   what the tutorial is for, and what to say after its last lesson
//   at, log      for those that aren't about fighting: where a step starts unless it says so itself, and that the arena's hints and log show
//   crafts       in a lesson: C opens the crafting panel. Elsewhere the numbers always use what is in the pack
//   weapon   what you hold, with `pack` for what you carry besides. A step can have its own of either
//   steps    one thing to practise at a time:
//     say      what it is and why, beside the game. {name} is your sparring partner
//     who      'stranger' if it isn't your partner
//     foe      what they do meanwhile (SPARRING in js/tutorial.js), holding `armed`, and `gap` px away
//     cues     when to stop the game and ask for a key (PRESSES in js/tutorial.js): { when, press, say }, in the order they come.
//              lands brings their blow on, in ms from your press
//     done     whether a blow was what you were asked for: { mine, hit, def, missed }. hit is how it was judged (js/wounds.js, js/combat.js)
//     until    or, if it isn't about a blow, whether you've done it by now
//     times    how often, twice unless it says otherwise. Once you've done it with help, the game no longer stops for you
//     advice   what to say when you tried something else
//     needs    leaves the step out where this doesn't hold
//     at       where you start, as a spot on the PracticeGround (js/practice-ground.js), and foeAt where they do. Without a foe your partner is out of the way
//     set      puts out whatever else the step needs: animals, a fire, a wound. `memo` is the step's own to note things in
//     each     done every frame, say to keep an animal coming
//     goal     where to go now, which is marked, or null. aim is what to point at, if it isn't your partner
//     makes    the recipe it is about: you get what that costs
//     again    whether to hand out what you carry again, once it's used up. Usually it is
//     lost     whether it has gone wrong, and has to be set up again
//     warns    what to say while something is going wrong
//     hurts    your wounds stay until you treat them, and timed lets the day go on
//     keeps    your weapon and whatever lies about stay as they are from the step before

// ----- when to stop -----
const atOnce = ({ arena, you }) => arena.canStrike(you);
// Their blow lands this soon, and you aren't guarding already.
const blowIn = (ms) => ({ arena: a, foe, you }) => !!foe.windupUntil && foe.windupUntil - a.time.now <= ms && !you.guarding && !a.isDodging(you);
const inReach = ({ arena: a, foe, you }) => a.canStrike(you) && dist(foe, you) < a.stats(you).range && dist(foe, you) > (a.stats(you).tooClose || 0);
const canStrikeBack = (lesson) => lesson.canRiposte && inReach(lesson);
const isOpen = (lesson) => lesson.arena.isStaggered(lesson.foe) && inReach(lesson);

// At the last moment. Once you press it the blow lands at once, so that it's always in time, this once.
const parryNow = (say, ms = CFG.PARRY_MS) => ({ when: blowIn(ms * 0.7), press: 'guard', say, lands: 50 });

// ----- for those that aren't about a blow -----
const handsFree = ({ you }) => !you.action && !you.gather;
// Hurt, with a cut that bleeds.
const wounded = (hp) => ({ arena, you }) => { you.hp = hp; arena.wound(you, BLEED, null); };

// Long enough at it without finding the way: time to show it.
const isLost = ({ arena, startedAt }) => arena.time.now - startedAt > 15000;

// ----- what counts -----
const clean = ({ mine, hit }) => mine && !hit.graze && !hit.blocked && !hit.parried;
const withMove = (id) => (blow) => clean(blow) && blow.def.id === id;
const struckBack = ({ mine, hit }) => mine && !!hit.riposte;
const turnedAside = ({ mine, hit }) => !mine && !!hit.parried;
const aimed = (blow) => clean(blow) && !!blow.def.mark;

// ----- steps that several weapons share -----
const strike = (say, more = {}) => ({ name: 'Strike', say, foe: 'stands', cues: [{ when: atOnce, press: 'click', say: 'Point at {name} and click to strike' }], done: clean, advice: 'Step closer, and point at them.', ...more });
const heavy = (kind, say, more = {}) => {
  const { id, label } = WEAPONS[kind].move;
  return { name: label, say, foe: 'stands', times: 1, cues: [{ when: atOnce, press: 'heavy', say: `Point at {name} and press Q: ${label.toLowerCase()}` }], done: withMove(id), advice: 'That was a click. This one is on Q.', ...more };
};
const shoot = (say) => strike(say, { name: 'Shoot', cues: [{ when: atOnce, press: 'click', say: 'Point at {name} and click to shoot' }], advice: 'Stand still to shoot straight.' });
const fetchBack = { name: 'Fetch it back', say: 'You have only your fists until you have it back, and anyone may pick it up first.', foe: 'stands', keeps: true, times: 1, until: ({ you }, { weapon }) => you.weapon === weapon, todo: 'Walk to your weapon and press E' };
// A thrust from behind your guard, which stays up. Spears and tridents.
const pointThrust = { name: 'Thrust', say: 'Only a spear or a trident thrusts with its guard still up. Keep them at the end of it: up close it only grazes.', foe: 'stands', cues: [{ when: atOnce, press: 'thrust', say: 'Hold X, and click while you guard' }], done: withMove('thrust'), advice: 'Keep X down when you click, and stay at arm\'s length.' };

// ----- lessons that the items tutorial has too -----
const LESSON_TRIDENT = {
  id: 'trident', label: 'Trident', weapon: 'trident',
  steps: [
    pointThrust,
    { name: 'Trap their weapon', say: 'Only ever a rare gift. Parry with it, and the prongs take their weapon and hold them fast. Then strike.', foe: 'slashes', armed: 'axe', cues: [parryNow('Press X now to trap it'), { when: canStrikeBack, press: 'click', say: 'They are caught. Click to strike' }], done: struckBack, advice: 'Too early. Press X only as it lands.' },
    heavy('trident', 'Thrown, like a spear, and it hits harder still.', { gap: 150 }),
    fetchBack,
  ],
};
const LESSON_NET = {
  id: 'net', label: 'Net', weapon: 'knife', pack: { net: 1 },
  steps: [
    { name: 'Throw it', say: 'It waits in your pack while you fight with something else. Its number throws it. Under it they can\'t move, strike or guard.', foe: 'stands', armed: 'sling', gap: 110, times: 1, cues: [{ when: atOnce, press: 'item', say: 'Point at {name} and press 1 to throw the net' }], done: ({ mine, hit }) => mine && hit.holds === 'net', advice: 'Press 1 to throw the net.' },
    { name: 'Make it count', say: `You have ${secondsText(CFG.HOLD_MS.net / 1000)}, or ${secondsText(CFG.NET_CUT_MS / 1000)} if they hold a blade to cut it. Your blow tears the net too, so make it a hard one: run in and charge it.`, foe: 'stands', armed: 'sling', gap: 90, times: 1, cues: [{ when: atOnce, press: 'item', say: 'Press 1 to throw the net' }], done: (blow) => clean(blow) && blow.def.item !== 'net' && !!blow.def.mark, sets: ({ mine, hit }) => mine && hit.holds === 'net', advice: 'Net them first with 1, then hold the click for a hard blow.' },
  ],
};
const LESSON_KNIVES = {
  id: 'throwknife', label: 'Throwing knives', weapon: 'knife', pack: { throwknife: 3 },
  steps: [
    { name: 'Throw them', say: 'Also thrown from your pack with their number, even at a run. No guard stops them. Fetch them back afterwards.', foe: 'guards', gap: 130, cues: [{ when: atOnce, press: 'item', say: '{name} is guarding. Point and press 1 to throw a knife' }], done: withMove('flick'), advice: 'Press 1 to throw one.' },
  ],
};

const TUTORIALS = {
  attack: {
    label: 'Attack',
    end: 'You have practised every move and every weapon.',
    about: 'Practise every move and every weapon with your partner from home. The game stops and tells you what to press. Nobody gets hurt for real.',
    lessons: [
      {
        id: 'striking', label: 'Striking', weapon: 'knife',
        steps: [
          strike('A click is a quick slash. You strike where you point, so keep the mouse on them.'),
          { name: 'Lock on a blow', say: `Keep the button down and a ring closes round them. After ${secondsText(CFG.AIM_MS / 1000)} you are locked on: the blow follows them and hits ${harder(CFG.AIMED_DAMAGE)} harder.`, foe: 'paces', cues: [{ when: atOnce, press: 'click', say: 'Hold the click until the ring closes, then let go' }], done: aimed, advice: 'Hold it a little longer before you let go.' },
          { name: 'Charge', say: `Hold on for ${secondsText(CFG.CHARGE_MS / 1000)} and the ring fills: ${harder(CFG.CHARGED_DAMAGE)} harder, and no guard stops it. You can't defend meanwhile, and being hit spoils it.`, foe: 'stands', times: 1, cues: [{ when: atOnce, press: 'click', say: 'Hold the click until the ring is full, then let go' }], done: (blow) => clean(blow) && blow.def.power === 1, advice: 'Not full yet. Hold on until the ring turns orange.' },
          { name: 'Keep facing them', say: 'Tab locks you on to one person. You face them whichever way you walk or run, so you can circle them. Tab again lets go.', foe: 'paces', times: 1, needs: (arena) => arena.view.controls.canLock, cues: [{ when: atOnce, press: 'lock', say: 'Press Tab to lock on to {name}' }], until: ({ arena }) => arena.view.controls.locked, todo: 'Press Tab' },
        ],
      },
      {
        id: 'defending', label: 'Defending', weapon: 'knife',
        steps: [
          { name: 'Guard', say: 'Red means a slash is coming. Hold X, or the right button, before it lands. A guard stops most of it and leaves them open, but costs you stamina. It covers only the way you face.', foe: 'slashes', armed: 'axe', cues: [{ when: blowIn(450), press: 'guard', say: 'A slash is coming. Hold X' }], done: ({ mine, hit }) => !mine && !!(hit.blocked || hit.parried), advice: 'Hold X while you face them, and keep it down until the blow lands.' },
          { name: 'Parry, and strike back', say: `Raise the same guard only at the last moment, in the final ${secondsText(CFG.PARRY_MS / 1000)}, and it becomes a parry: no harm, no stamina, and your next strike hits ${harder(CFG.RIPOSTE_DAMAGE)} harder. Let go of X between tries.`, foe: 'slashes', armed: 'axe', cues: [parryNow('Now! Press X as it lands'), { when: canStrikeBack, press: 'click', say: 'Parried. Click to strike back' }], done: struckBack, advice: 'Too early, so you only blocked it. Let go of X and wait until it is almost on you.' },
          { name: 'Turn a thrust aside', say: 'Blue means a thrust. It goes past a guard you are already holding. Parry it at the last moment, or step aside.', foe: 'thrusts', armed: 'knife', cues: [parryNow('A thrust. Press X as it lands')], done: turnedAside, advice: 'A held guard doesn\'t stop a thrust. Raise it at the last moment.' },
          { name: 'Roll', say: 'Orange means a heavy move. No guard stops it, so get out of the way. Space rolls the way you walk, or straight back.', foe: 'heaves', armed: 'axe', cues: [{ when: blowIn(420), press: 'roll', say: 'A heavy blow. Press Space to roll clear' }], done: ({ missed, rolled }) => missed && rolled, advice: 'Get clear of it with Space.' },
        ],
      },
      {
        id: 'guards', label: 'Beating a guard', weapon: 'knife',
        steps: [
          { name: 'Thrust', say: 'Strike a guard and it is you who is left open. Hold your own guard and click instead: a thrust is slower and narrower, and goes past it.', foe: 'guards', cues: [{ when: atOnce, press: 'thrust', say: '{name} is guarding. Hold X, and click' }], done: ({ mine, hit }) => mine && !!hit.pierced, advice: 'Their guard stopped it. Keep X down when you click.' },
          { name: 'Heavy move', say: 'Every weapon has a heavy move on Q. It is slow to start and takes a few seconds to come back, but it breaks a guard and staggers them.', foe: 'guards', gap: 70, cues: [{ when: atOnce, press: 'heavy', say: 'Press Q to break their guard' }], done: ({ mine, hit, def }) => mine && !!hit.broken && def.id === 'lunge', advice: 'Their guard stopped it. Use Q.' },
          { name: 'Charge through it', say: 'A fully charged blow breaks a guard too. Use it when they wait behind one.', foe: 'guards', times: 1, cues: [{ when: atOnce, press: 'click', say: 'Hold the click until the ring is full, then let go' }], done: ({ mine, hit, def }) => mine && !!hit.broken && def.power === 1, advice: 'Not full yet. Hold on until the ring turns orange.' },
        ],
      },
      {
        id: 'fists', label: 'Fists', weapon: null,
        steps: [
          strike('You start with these. They are weak, but they stagger.', { times: 3 }),
          { name: 'Catch a weapon', say: 'Only bare hands can do this: parry a blow and you wrench the weapon away. It falls to the ground, for anyone to take.', foe: 'slashes', armed: 'axe', cues: [parryNow('Press X now to catch it')], done: turnedAside, advice: 'Too early. Press X only as it lands.' },
          heavy('fists', 'Shove them off to get away, or into water.'),
        ],
      },
      {
        id: 'knife', label: 'Knife', weapon: 'knife',
        steps: [
          { name: 'Slip', say: `Only a knife can do this: roll clear just before a blow lands, and your next strike hits ${harder(CFG.RIPOSTE_DAMAGE)} harder. You can strike while you are still getting up.`, foe: 'slashes', armed: 'axe', cues: [{ when: blowIn(300), press: 'roll', say: 'Press Space to roll out of it' }, { when: canStrikeBack, press: 'click', say: 'Slipped. Click to strike back' }], done: struckBack, advice: 'Roll only once the blow is on its way.' },
          heavy('knife', 'You dash at them, so it reaches farther than anything else you do with a knife.', { gap: 95 }),
        ],
      },
      {
        id: 'spear', label: 'Spear', weapon: 'spear',
        steps: [
          strike('It reaches far, but straight and narrow. Up close it only grazes, so back off when they come near.', { advice: 'Too close or too far. Strike with the point, from a step away.' }),
          pointThrust,
          heavy('spear', 'You throw it. It hits hard, but then it is gone.', { gap: 150 }),
          fetchBack,
        ],
      },
      {
        id: 'axe', label: 'Axe', weapon: 'axe',
        steps: [
          strike('Slow, wide and brutal: two clean hits kill, and each one staggers.'),
          { name: 'Hook', say: 'Only an axe can do this: click while you guard to hook their guard and drag it down. It hardly hurts, but they are open long enough for a real blow.', foe: 'guards', cues: [{ when: atOnce, press: 'thrust', say: '{name} is guarding. Hold X, and click to hook it' }, { when: isOpen, press: 'click', say: 'Their guard is down. Let go of X and click' }], done: (blow) => clean(blow) && !blow.hit.hooked && !blow.hit.broken, sets: ({ mine, hit }) => mine && !!hit.hooked, advice: 'Their guard is up again. Hook it down first.' },
          heavy('axe', 'It sweeps all the way round you and breaks every guard. Best when several are on you.'),
        ],
      },
      {
        id: 'sword', label: 'Sword', weapon: 'sword',
        steps: [
          strike('There is only one, at the Cornucopia. Quick, strong and wide.'),
          { name: 'Parry, and strike back', say: `You have ${secondsText(WEAPONS.sword.parry / 1000)} to parry instead of ${secondsText(CFG.PARRY_MS / 1000)}, and the strike back does double.`, foe: 'slashes', armed: 'axe', cues: [parryNow('Press X now to parry', WEAPONS.sword.parry), { when: canStrikeBack, press: 'click', say: 'Parried. Click to strike back' }], done: struckBack, advice: 'Too early, so you only blocked it. Wait a little longer.' },
          heavy('sword', 'Quicker than other heavy moves, and it cuts straight through a guard.', { foe: 'guards' }),
        ],
      },
      {
        id: 'bow', label: 'Bow', weapon: 'bow',
        steps: [
          shoot('Each shot takes an arrow. Stand still: on the move you shoot wide.'),
          { name: 'Lead them', say: 'Hold the click to lock on, and you aim where they will be when the arrow gets there.', foe: 'paces', cues: [{ when: atOnce, press: 'click', say: 'Hold the click until the ring closes, then let go' }], done: aimed, advice: 'Hold it until the ring closes.' },
          heavy('bow', 'Only a bow can do this: a full draw pins them to the spot for a second. Shoot again, or get away.', { foe: 'stands' }),
        ],
      },
      {
        id: 'sling', label: 'Sling', weapon: 'sling', pack: { stone: 4 },
        steps: [
          shoot('Made from 3 fibre, and it hurls the stones in your pack. Light hits, but they stagger. A stone that hits nobody draws hunters to where it lands.'),
          heavy('sling', 'A long cast goes farther and hits harder. You stand still for it.'),
        ],
      },
      LESSON_TRIDENT,
      {
        id: 'branch', label: 'Burning branch', weapon: 'branch',
        steps: [
          strike('Lit at a campfire, and it burns for a minute. A weak weapon, but wolves, boars and Brindles keep back from it, and it lights the night.'),
          heavy('branch', 'Scorch them: it staggers and throws them back.'),
        ],
      },
      LESSON_NET,
      LESSON_KNIVES,
    ],
  },
};
