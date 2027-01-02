// What people in the Training Centre say to you, and what you can offer them. What each offer means in the arena is in js/promises.js.
// Who someone is to you decides how they greet you and which offers they'd hear.
const sortOf = (arena, t) => (t === arena.partner ? 'partner' : t.info.pack ? 'career' : arena.packOf(t) ? 'band' : t.info.type === 'hunter' ? 'loner' : t.nature.bold >= 0.5 ? 'bold' : 'shy');
const GREETINGS = {
  partner: ['There you are. Do we stay together out there, or not?'],
  careerWell: ['We saw that. Not bad, for Nine.'],
  careerBadly: ['That was the funniest thing all day. Do it again.'],
  career: ['Are you lost? The children\'s table is over there.', 'You have until I get bored.'],
  band: ['We look after each other. Everyone else, we watch.'],
  loner: ['Say it quickly. I\'m working.', 'You\'re standing in my light.'],
  bold: ['You\'re the one from Nine. What do you want?', 'Go on, then. Everybody else just stares.'],
  boldWell: ['I saw that. Where did you learn it?'],
  lonerWell: ['You\'re better than you look.'],
  shy: ['Me? You want to talk to me?', 'Not so loud. They\'re watching.'],
};
// What they answer to an offer, by its kind.
const ANSWERS = {
  ally: { partner: 'Good. Then I\'m right behind you when it starts.', bold: 'Your pond, the first day. Don\'t be late.', shy: 'You mean it? I\'ll be at your pond. I won\'t go near the horn.', loner: 'You can fight. Fine. Your pond, day one.' },
  owes: { any: 'You\'re giving me yours? I won\'t forget that.' },
  truce: { any: 'Until the sun goes down. Then run.' },
  bluff: { any: 'Look at you. We\'ll leave you for last.' },
  enemy: { any: 'Keep smiling. I\'ll find you out there.', shy: 'Everybody laughed. You\'ll be sorry for that.' },
};
const DONE = 'We\'ve said all there is to say.';
// What the trainer says of how you did, and the Head Gamemaker at your private session (js/hall-session.js).
const STAFF = {
  well: 'Good. Do that out there.', fair: 'Better. Again, if you have the time.', badly: 'No. Watch how the others do it.',
  up: 'Time is up. The Gamemakers will see you now.', ready: 'The Gamemakers will see you whenever you are ready.',
  begin: 'Whenever you like. One station, if you please.', enough: 'Thank you. That will be all.', hit: 'Well! I was drinking that.', miss: 'We did notice that.', lowered: 'Very wise.',
};
// Why they won't hear of it, or '' if they would. `hall` is the visit under way.
const BARS = {
  ally(hall, t) {
    const { arena } = hall, sort = sortOf(arena, t), other = hall.promises.find(({ kind }) => kind === 'ally');
    if (other) return `You already promised ${arena.tributes[other.who].info.name}`;
    if (sort === 'band') return `They stay with ${hall.crowd.groupOf(t).members.filter((o) => o !== t).map((o) => o.info.name).join(' and ')}`;
    if (sort === 'loner' || sort === 'bold') return t.sawYou === 'well' ? '' : t.sawYou ? 'They saw that go badly' : 'They want to see you do well at a station first';
    return '';
  },
  owes(hall, t) {
    const sort = sortOf(hall.arena, t);
    return sort === 'partner' ? 'They would share with you anyway' : '';
  },
  truce: (hall, t) => dealBar(hall) || (t.sawYou === 'well' ? '' : 'They would have to see you do well at a station'),
  bluff: (hall, t) => dealBar(hall) || (t.sawYou === 'badly' ? '' : 'They would have to see you make a mess of a station'),
  enemy: (hall, t) => (t === hall.arena.partner ? 'Not someone from home' : ''),
};
const dealBar = ({ promises }) => (promises.some(({ kind }) => kind === 'truce' || kind === 'bluff') ? 'You have your deal with the Careers' : '');
// Everything you can say to someone: { kind, tag, color, says, gives, costs, bar }, and what they said to you.
const OFFERS = { ally: 'Ask them to join you', owes: 'Give them your supper', truce: 'Ask for a head start', bluff: 'Laugh along with them', enemy: 'Laugh at them, for everyone to hear' };
const offersTo = (sort) => (sort === 'career' ? ['truce', 'bluff', 'enemy'] : ['ally', 'owes', 'enemy']);
function talkWith(hall, t) {
  const { arena } = hall, { info } = t, home = t === arena.partner, had = hall.promises.find(({ who }) => who === t.index), sort = sortOf(arena, t), met = sort + capital(t.sawYou || '-'), key = GREETINGS[met] ? met : sort, lines = GREETINGS[key], n = t.index % lines.length;
  if (had) return { says: DONE, clip: 'hall-done', offers: [] };
  return {
    says: lines[n], clip: `hall-${key}-${n + 1}`,
    offers: offersTo(sort).map((kind) => { const says = OFFERS[kind], { tag, color, gives, costs } = PROMISES[kind]; return { kind, tag, color, says, gives: gives(info, home), costs: costs(kind === 'enemy' ? info : home), bar: BARS[kind](hall, t) }; }),
  };
}
const answerTo = (kind, sort) => { const key = ANSWERS[kind][sort] ? sort : 'any'; return { says: ANSWERS[kind][key], clip: `hall-${kind}-${key}` }; };
// Under the name of whoever saw you train.
const SAW_YOU = { well: '\nSaw you do well', badly: '\nSaw you fumble' };
// Everything above as tools/sound/voice.py records it, by the name of the file: what each sort of tribute may say, and the staff.
function hallLines() {
  const lines = (sorts) => Object.fromEntries([
    ...Object.entries(GREETINGS).filter(([key]) => sorts.some((sort) => key === sort || key === `${sort}Well` || key === `${sort}Badly`)).flatMap(([key, list]) => list.map((says, i) => [`hall-${key}-${i + 1}`, says])),
    ...Object.entries(ANSWERS).flatMap(([kind, by]) => Object.entries(by).filter(([key]) => (key === 'any' ? sorts.some((sort) => !by[sort] && offersTo(sort).includes(kind)) && !sorts.includes('partner') : sorts.includes(key))).map(([key, says]) => [`hall-${kind}-${key}`, says])),
    ['hall-done', DONE],
  ]);
  return { partner: lines(['partner']), career: lines(['career']), other: lines(['band', 'loner', 'bold', 'shy']), staff: STAFF };
}
