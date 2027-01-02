// What people in the Training Centre say to you, and what you can offer them. What each offer means in the arena is in js/promises.js.
// Who someone is to you decides how they greet you and which offers they'd hear.
const sortOf = (arena, t) => (t === arena.partner ? 'partner' : t.info.pack ? 'career' : arena.packOf(t) ? 'band' : t.info.type === 'hunter' ? 'loner' : t.nature.bold >= 0.5 ? 'bold' : 'shy');
const GREETINGS = {
  partner: ['There you are. Do we stay together out there, or not?'],
  career: ['Are you lost? The children\'s table is over there.', 'You have until I get bored.'],
  band: ['We look after each other. Everyone else, we watch.'],
  loner: ['Say it quickly. I\'m working.', 'You\'re standing in my light.'],
  bold: ['You\'re the one from Nine. What do you want?', 'Go on, then. Everybody else just stares.'],
  shy: ['Me? You want to talk to me?', 'Not so loud. They\'re watching.'],
};
// What they answer to an offer, by its kind.
const ANSWERS = {
  ally: { partner: 'Good. Then I\'m right behind you when it starts.', bold: 'Your pond, the first day. Don\'t be late.', shy: 'You mean it? I\'ll be at your pond. I won\'t go near the horn.', loner: 'You can fight. Fine. Your pond, day one.' },
  owes: { any: 'You\'re giving me yours? I won\'t forget that.' },
  enemy: { any: 'Keep smiling. I\'ll find you out there.', shy: 'Everybody laughed. You\'ll be sorry for that.' },
};
// Why they won't hear of it, or '' if they would. `hall` is the visit under way.
const BARS = {
  ally(hall, t) {
    const { arena } = hall, sort = sortOf(arena, t), other = hall.promises.find(({ kind }) => kind === 'ally');
    if (other) return `You already promised ${arena.tributes[other.who].info.name}`;
    if (sort === 'career') return 'Careers only run with Careers';
    if (sort === 'band') return `They stay with ${hall.crowd.groupOf(t).members.filter((o) => o !== t).map((o) => o.info.name).join(' and ')}`;
    return sort === 'loner' ? 'They want to see you fight first' : '';
  },
  owes(hall, t) {
    const sort = sortOf(hall.arena, t);
    return sort === 'partner' ? 'They would share with you anyway' : sort === 'career' ? 'They think it is no more than their due' : '';
  },
  enemy: (hall, t) => (t === hall.arena.partner ? 'Not someone from home' : ''),
};
// Everything you can say to someone: { kind, tag, color, says, gives, costs, bar }, and what they said to you.
const OFFERS = { ally: 'Ask them to join you', owes: 'Give them your supper', enemy: 'Laugh at them, for everyone to hear' };
function talkWith(hall, t) {
  const { arena } = hall, { info } = t, home = t === arena.partner, had = hall.promises.find(({ who }) => who === t.index), lines = GREETINGS[sortOf(arena, t)];
  if (had) return { says: 'We\'ve said all there is to say.', offers: [] };
  return {
    says: lines[t.index % lines.length],
    offers: Object.entries(OFFERS).map(([kind, says]) => { const { tag, color, gives, costs } = PROMISES[kind]; return { kind, tag, color, says, gives: gives(info, home), costs: costs(kind === 'enemy' ? info : home), bar: BARS[kind](hall, t) }; }),
  };
}
const answerTo = (kind, sort) => ANSWERS[kind][sort] || ANSWERS[kind].any;
