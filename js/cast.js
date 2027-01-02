// Who is in the Games: you, as a girl or a boy, and everyone else.
const ChosenCharacter = new Choice('Play as', { param: 'character', key: 'arena-character', options: CHARACTERS, usual: 'boy' });
// Makes you this one of CHARACTERS, and your partner the other.
function playAs(id) {
  const { you, partner } = CHARACTERS[id];
  Object.assign(PLAYER_INFO, you, { character: id });
  Object.assign(AI_ROSTER.find((r) => r.district === PLAYER_INFO.district), partner);
}
playAs(ChosenCharacter.id);

// The cast: every Games deals the same faces new bodies, skills and tempers, so nobody can be known from last time.
// The Careers are always the Careers, and your partner always comes from home. Which of the others hunt, and how good
// anyone is, follows from the seed. Their scores hint at it, but some hold back in front of the judges, as you can.
function castGames(seed) {
  if (params.get('cast') === 'roster') return; // as written in js/config.js, for scripted tests
  const rnd = new Phaser.Math.RandomDataGenerator([`${seed}-cast`]);
  const others = AI_ROSTER.filter((r) => !r.pack && r.district !== PLAYER_INFO.district);
  const districts = rnd.shuffle([...new Set(others.map((r) => r.district))]).slice(0, CFG.LONE_HUNTERS);
  const hunters = districts.map((district) => rnd.pick(others.filter((r) => r.district === district))); // never two from one district
  const bold = rnd.shuffle(others.filter((r) => !hunters.includes(r))).slice(0, CFG.RUSHERS - hunters.length);
  const talents = rnd.shuffle(AI_ROSTER.map((_, i) => Object.keys(TALENTS)[i % Object.keys(TALENTS).length]));

  AI_ROSTER.forEach((info, i) => {
    const hunter = !!info.pack || hunters.includes(info);
    info.type = hunter ? 'hunter' : 'hider';
    info.bold = !info.pack && (hunter || bold.includes(info));
    info.talent = talents[i];
    info.stats = hunter ? { strength: 3, speed: 3, stealth: 2 } : { strength: 2, speed: 2, stealth: 2 };
    for (let points = rnd.between(2, 4); points > 0; points--) {
      info.stats[rnd.pick(Object.keys(info.stats).filter((stat) => info.stats[stat] < (stat === 'strength' && !hunter ? 4 : 5)))] += 1;
    }
    const { strength } = info.stats, holdsBack = !info.pack && rnd.frac() < CFG.HOLDS_BACK;
    info.score = info.pack ? clamp(strength + rnd.between(4, 6), 8, 10) : holdsBack ? rnd.between(3, 5) : strength + (hunter ? rnd.between(3, 4) : rnd.between(1, 3));
  });
  const natures = rnd.shuffle(Object.values(NATURES));
  AI_ROSTER.forEach((info, i) => {
    const { bold } = natures[i];
    info.nature = { ...natures[i], bold: info.type === 'hunter' || info.bold ? 0.5 + bold / 2 : bold }; // nobody timid hunts
  });
}
