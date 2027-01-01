// The allies and rivals tutorial: who to trust, what they do for you, and what you can take from the rest. What a lesson can hold is at the top of js/lessons.js.
const canTalk = ({ arena, you, foe }) => !arena.talkHeld && dist(you, foe) < CFG.TALK_RANGE - 15;
const comeClose = ({ you, foe }) => (dist(you, foe) > CFG.TALK_RANGE - 20 ? foe : null);
// The two of you have a pact already, and they stand beside you.
const allied = (loyalty) => ({ arena, ground, you }) => { arena.pact = { ally: arena.partner, loyalty, warned: false }; ground.put(arena.partner, { x: you.x, y: you.y + 50 }, you.rotation); };
const talkTo = ({ arena, you }) => (dist(you, arena.partner) > CFG.TALK_RANGE - 20 ? arena.partner : null);
const loot = (...kinds) => ({ you }) => kinds.every((kind) => you.pack.count(kind) > 0 || you.weapon === kind);

TUTORIALS.allies = {
  label: 'Allies and Rivals',
  about: 'Find your partner, make friends of strangers, and take what you need from the others. Nobody gets hurt for real.',
  end: 'You know who to trust, and for how long.',
  at: (ground) => ground.open,
  log: true,
  lessons: [
    {
      id: 'partner', label: 'Your partner',
      steps: [
        {
          name: 'Follow the whistle', say: '{name} is from your district. Before the gong you agree on a pond to meet at, and they wait there out of sight. Four low notes are their whistle, every few seconds once you are near. The golden ripple beside you, and here the arrow too, show where it came from.', times: 1,
          at: (ground) => meetingGround(ground).you, foe: 'walks', unseen: true, aim: () => null, foeAt: (spot, ground) => meetingGround(ground).them, walksTo: ({ you, memo }) => (memo.met ? you : null), set: ({ arena, foe }) => { foe.choice = 'await'; arena.whistleAt = 0; arena.known.delete('whistle'); },
          each: (lesson) => { if (dist(lesson.you, lesson.foe) < 220) lesson.memo.met = true; }, warns: ({ memo }) => memo.met && 'There they are. They have seen you too.',
          goal: (lesson) => (lesson.memo.met || isLost(lesson) || lesson.arena.time.now < lesson.arena.whistleAt - CFG.WHISTLE_EVERY_MS + CFG.WHISTLE_SEEN_MS ? lesson.foe : null), until: ({ you, foe }) => dist(you, foe) < 85, todo: 'Go where the whistle comes from',
        },
        {
          name: 'Team up', say: 'Your partner never strikes first until few are left, and a pact with them starts out strong.', times: 1, foe: 'meets',
          goal: comeClose, cues: [{ when: canTalk, press: 'talk', say: 'Hold T until you have a pact' }], until: ({ arena }) => !!arena.pact, todo: 'Hold T beside them',
        },
      ],
    },
    {
      id: 'strangers', label: 'Strangers',
      steps: [
        {
          name: 'Come slowly', say: 'Most tributes run from you or go for you. Sneak up where they can see you, and they wait to hear what you have to say. Never the Careers, and never in the bloodbath.', times: 1, who: 'stranger', foe: 'meets',
          foeAt: ({ x, y }) => ({ x: x + 240, y }), goal: ({ foe }) => foe, until: ({ you, foe }) => dist(you, foe) < 80, lost: ({ arena, you, foe }) => dist(you, foe) < CFG.PARLEY_RANGE && arena.noise(you) > 0, todo: 'Hold Shift and go up to them', advice: 'Too fast. They would have run. Hold Shift.',
        },
        {
          name: 'Offer a pact', say: `It costs you ${CFG.SHARE_COST} food and water, and you can only have one ally. A hunter wants to see a weapon first. When four are left, nobody trusts anybody.`, times: 1, who: 'stranger', foe: 'meets',
          goal: comeClose, cues: [{ when: canTalk, press: 'talk', say: 'Hold T until you have a pact' }], until: ({ arena }) => !!arena.pact, todo: 'Hold T beside them',
        },
        {
          name: 'Feed them', say: 'Or only give them something to eat. They go their own way, but they owe you, and the loyal pay it back: with a warning, or something left by your shelter.', times: 1, who: 'stranger', foe: 'meets',
          goal: comeClose, cues: [{ when: canTalk, press: 'talk', say: 'Tap T, and let go at once' }], until: ({ foe }) => !!foe.debt, lost: ({ arena }) => !!arena.pact, todo: 'Tap T beside them', advice: 'That was a pact. Only tap T this time.',
        },
      ],
    },
    {
      id: 'ally', label: 'Keeping an ally', weapon: 'sword',
      steps: [
        {
          name: 'Share', say: 'Their mood shows under the day. It sinks all the time, and faster as fewer are left. Share what you have to keep them loyal. Let it run out, and they turn on you or leave in the night with your weapon.', times: 1,
          set: allied(40), goal: talkTo, cues: [{ when: ({ arena, you }) => !arena.talkHeld && dist(you, arena.partner) < CFG.TALK_RANGE - 15, press: 'talk', say: 'Tap T to share your supplies' }],
          until: ({ arena }) => !!arena.pact && arena.pact.loyalty > 50, lost: ({ arena }) => !arena.pact, todo: 'Tap T beside them', advice: 'You held it and parted ways. Only tap T.',
        },
        {
          name: 'Fight side by side', say: 'An ally goes for whoever is after you, and for whoever you strike. They also see farther than you, and call out hunters. Winning together makes them trust you more.', times: 1, who: 'stranger', foe: 'slashes', armed: 'axe',
          foeAt: ({ x, y }) => ({ x: x + 200, y }), set: allied(80), until: ({ memo }) => !!memo.helped, todo: 'Fight, and let your ally get a blow in',
        },
        {
          name: 'Part ways', say: 'Only one of you can win. Part while you are still friends, and they keep away from you for a while.', times: 1,
          set: allied(80), goal: talkTo, cues: [{ when: ({ arena, you }) => !arena.talkHeld && dist(you, arena.partner) < CFG.TALK_RANGE - 15, press: 'talk', say: 'Hold T until you part' }], until: ({ arena }) => !arena.pact, todo: 'Hold T beside them',
        },
      ],
    },
    {
      id: 'mercy', label: 'Mercy', weapon: 'sword',
      steps: [
        {
          name: 'Walk away', say: '{name} is down. One more blow ends it, and E takes what they have. Leave them be instead, and they owe you their life. The crowd likes it too. Careers never thank you.', times: 1, who: 'stranger', foe: 'lies',
          foeAt: ({ x, y }) => ({ x: x + 70, y }), set: ({ arena, you, foe, memo }) => { arena.putDown(foe, you); foe.down.until = arena.time.now + 6000; memo.to = ahead(you, 220, Math.PI); },
          goal: ({ you, memo }) => (dist(you, memo.to) > 30 ? memo.to : null), until: ({ foe }) => !!foe.debt, lost: ({ foe }) => !foe.down && !foe.debt, todo: 'Walk away, and leave their things', advice: 'Nobody is grateful for that. Take nothing this time.',
        },
      ],
    },
    {
      id: 'taking', label: 'Taking from others',
      steps: [
        {
          name: 'Rob a sleeper', say: 'People sleep at night, and some by day. Get to them without a sound, and everything they carry is yours.', times: 1, who: 'stranger', foe: 'sleeps', unseen: true, aim: () => null,
          foeAt: ({ x, y }) => ({ x: x + 220, y }), set: ({ foe }) => { foe.bag.add('salve'); foe.bag.add('food'); }, goal: ({ you, foe }) => (dist(you, foe) > 34 ? foe : null), lost: isHeard, until: loot('salve'),
          cues: [{ when: (lesson) => handsFree(lesson) && !lesson.goal, press: 'use', say: 'Press E to go through their things, and keep still' }], todo: 'Hold Shift, go up to them and press E', advice: 'They woke up. Hold Shift all the way.',
        },
        {
          name: 'Search the fallen', say: 'The dead keep what they had until a hovercraft takes them, 40 seconds later. Others come looking too, and you are on your knees while you search.', times: 1,
          set: ({ arena, you, memo }) => { memo.body = bodyAt(arena, ahead(you, 130, 0), ['bandage', 'knife']); }, goal: ({ you, memo }) => (dist(you, memo.body) > 32 ? memo.body : null),
          cues: [{ when: (lesson) => handsFree(lesson) && !lesson.goal, press: 'use', say: 'Press E to search them, and keep still' }], until: loot('bandage'), todo: 'Walk to the body and press E',
        },
        {
          name: 'Raid the Careers', say: 'After the bloodbath the Careers pile up what is left at the Cornucopia and live off it. By day one of them guards it. Draw them off with noise or smoke, or wait until they look away. Burn the pile, and they go hungry.', times: 1,
          at: (ground) => ground.around(ground.arena.hoard, 190), set: ({ arena }) => { arena.hoard.goods = ['food', 'bandage', 'knife', 'water'].map((kind) => ({ kind })); }, goal: ({ arena, you }) => (arena.atHoard(you) ? null : arena.hoard),
          cues: [{ when: (lesson) => handsFree(lesson) && !lesson.goal, press: 'use', say: 'Hold E to take one thing after another' }], until: loot('food', 'bandage'), todo: 'Go to the pile and hold E',
        },
      ],
    },
  ],
};

// By the pond you agreed on: your partner in hiding near the water, and you within hearing of their whistle.
function meetingGround(ground) {
  const pond = ground.arena.meetingPond();
  return { you: ground.around(pond, 620) || ground.open, them: ground.around(pond, pond.rx + 90) || ground.byWater(60) };
}
function bodyAt(arena, { x, y }, kinds) {
  const body = { who: arena.tributes.find((t) => !t.alive), x, y, rest: { x, y }, bag: new Pack(), searchedBy: new Set(), liftAt: Infinity };
  kinds.forEach((kind) => body.bag.add(kind));
  arena.bodies.push(body);
  return body;
}
