// The survival tutorial: what keeps you alive when nobody is after you. What a lesson can hold is at the top of js/lessons.js.
const bushHere = ({ arena, you }) => arena.nearest(arena.bushes, you);

TUTORIALS.survival = {
  label: 'Survival',
  about: 'Eat, drink, see to your wounds and last the night. Hunger and cold kill as surely as a sword. Nobody gets hurt for real.',
  end: 'You can keep yourself alive. What your pack does for you is in Items, and how to make it in Crafting.',
  at: (ground) => ground.open,
  log: true,
  lessons: [
    {
      id: 'eating', label: 'Eating and drinking',
      steps: [
        {
          name: 'Berries', say: 'Red berries are food you can\'t carry. A bush has two handfuls, and they grow back slowly. Above half food and water you heal by yourself. At nothing, you starve.', times: 1,
          at: (ground) => ground.beside(ground.arena.bushes.filter((bush) => !bush.nightlock), 90), set: (lesson) => { lesson.you.hunger = 40; lesson.memo.bush = bushHere(lesson); }, goal: ({ you, memo }) => (dist(you, memo.bush) > 32 ? memo.bush : null),
          cues: [{ when: (lesson) => handsFree(lesson) && !lesson.goal, press: 'use', say: 'Press E to eat a handful' }], until: ({ you }) => you.hunger > 45, todo: 'Walk to the bush and press E',
        },
        {
          name: 'Nightlock', say: `Look at this bush: the berries are nearly black. One handful takes ${Math.round(CFG.NIGHTLOCK_SECONDS * CFG.NIGHTLOCK_DPS)} health. You just had one. A bandage or salve stops the poison, so be quick.`, times: 1, hurts: true, pack: { bandage: 1 }, again: () => false,
          at: (ground) => ground.beside(ground.arena.bushes.filter((bush) => bush.nightlock), 70), set: ({ arena, you }) => arena.swallowNightlock(you),
          cues: [{ when: handsFree, press: 'item', say: 'Press 1 to use the bandage, and keep still' }], until: ({ arena, you }) => !arena.isPoisoned(you) && !you.pack.count('bandage'), lost: ({ arena, you }) => !arena.isPoisoned(you), todo: 'Press 1, and keep still', advice: 'Too late. Press 1 at once, and keep still.',
        },
        {
          name: 'Water', say: 'You can go without food for longer than without water. Drink from the bank, for a pond is freezing. Others come here too, so look round first and don\'t stay.', times: 1,
          at: (ground) => ground.byWater(75), set: ({ you }) => { you.thirst = 30; }, goal: ({ arena, you }) => (arena.inPond(you.x, you.y, 1.3) ? null : arena.nearestPondPoint(you)),
          cues: [{ when: (lesson) => !lesson.goal, press: 'use', say: 'Hold E to drink' }], until: ({ you }) => you.thirst > 85, todo: 'Walk to the bank and hold E',
        },
      ],
    },
    {
      id: 'wounds', label: 'Wounds',
      steps: [
        {
          name: 'Bind it on the move', say: 'An open wound costs you health and leaves a trail of blood. With hunters near you can\'t stop, so press a hand on it as you sneak. Standing still is faster.', times: 1, hurts: true,
          set: (lesson) => { wounded(80)(lesson); lesson.memo.to = ahead(lesson.you, 480, 0); }, goal: ({ memo }) => memo.to,
          cues: [{ when: ({ arena, you }) => arena.canBind(you), press: 'bindwalk', say: 'Hold Shift and F, and keep moving' }], until: ({ arena, you }) => !arena.isBleeding(you), lost: ({ you, memo }) => dist(you, memo.to) < 30, todo: 'Hold Shift and F as you go to the mark',
        },
        {
          name: 'Knocked down', say: `A blow that should have killed you sometimes only puts you on the ground. All you can do is crawl. Keep out of sight for ${CFG.DOWN_SECONDS} seconds and you get up again. Some rivals will walk away from you, and then you owe them.`, times: 1, hurts: true,
          at: (ground) => ground.beside(ground.arena.standingGrass(), 70), set: ({ arena, ground, you, memo }) => { memo.cover = arena.nearest(arena.standingGrass(), you); arena.putDown(you, ground.stranger); },
          goal: ({ you, memo }) => (dist(you, memo.cover) > 14 ? memo.cover : null), until: ({ you }) => !you.down, todo: 'Crawl into the grass and wait',
        },
      ],
    },
    {
      id: 'shelter', label: 'A roof',
      steps: [
        {
          name: 'The cave', say: 'There is one cave, in the hills. Inside you are out of sight while you keep still, and out of the cold. Everyone knows that, so look before you go in.', times: 1,
          at: ({ arena: { cave } }) => ({ x: cave.x, y: cave.y + 150, facing: -Math.PI / 2 }), goal: ({ arena, you }) => (dist(you, arena.cave) > 16 ? arena.cave : null), until: ({ arena, you }) => arena.inCave(you) && you.concealed, todo: 'Walk in by the mouth, and keep still',
        },
        {
          name: 'An empty shelter', say: `Nobody lives here any more, so it is yours for a key press. But keep moving: stay around one place for two thirds of a day, and the Gamemakers drive you out.`, times: 1,
          set: ({ arena, you, memo }) => { memo.camp = arena.placeCamp(ahead(you, 130, 0), []); }, goal: ({ you, memo }) => (dist(you, memo.camp) > 30 ? memo.camp : null),
          cues: [{ when: (lesson) => !lesson.goal && !lesson.arena.shelter, press: 'use', say: 'Press E to take it over' }], until: ({ arena }) => !!arena.shelter, todo: 'Walk to the shelter and press E',
        },
      ],
    },
    {
      id: 'night', label: 'The night',
      steps: [
        {
          name: 'Get warm', say: `A night in the open costs ${CFG.NIGHT_COLD_DAMAGE} health, asleep or awake. A shelter, the cave or a fire keeps the cold off. You see little in the dark, and whoever stands by a fire is seen by everyone.`, times: 1,
          set: ({ arena, ground, you }) => { ground.nightfall(); arena.lightFire(ahead(you, 230, 0)); }, goal: ({ arena, you }) => (dist(you, arena.fire) > 45 ? arena.fire : null), until: (lesson) => lasts(lesson, lesson.arena.isWarm(lesson.you)) > 1200, todo: 'Walk to the fire',
        },
        {
          name: 'Sleep', say: `Sleep in a shelter and you wake with ${CFG.NIGHT_SHELTER_HEAL} health more. You won't dare to with a hunter or wolves about. Stay awake the whole night and you tire sooner the next day.`, times: 1,
          set: ({ arena, ground, you }) => { ground.nightfall(); arena.placeShelter(you.x, you.y); }, cues: [{ when: ({ you }) => you.sheltered, press: 'sleep', say: 'Press Z to sleep until dawn' }], until: ({ slept }) => slept, todo: 'Press Z',
        },
      ],
    },
  ],
};
