// What you did in these Games, remembered for the interview at the end.
// Mixed into GameScene.
const StoryMixin = {
  setupStory(saved) {
    this.story = saved || {
      kills: [], // names
      allies: [], // { name, end: died, killed, betrayed, left, parted or last }
      low: { hp: 100, day: 1, by: null }, // the closest call
      armed: false, // came out of the bloodbath with a real weapon
      gifts: 0, robbed: 0, raided: 0, repaid: 0, nights: 0, // raided: things stolen from the Careers, repaid: debts others paid you, nights: spent awake
      ruined: false, // destroyed the Careers' supplies
    };
  },
  updateStory() {
    const p = this.player, { low } = this.story;
    if (p.alive && p.hp < low.hp) Object.assign(low, { hp: p.hp, day: this.day, by: p.hurtBy || low.by });
  },
  allyEnds(end) { const ally = this.story.allies.at(-1); if (ally && !ally.end) ally.end = end; },
};

const listNames = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// The interview, as [host's words, your words] pairs. `day` and `retries` are how long it took and how many second chances.
function interview({ kills, allies, low, armed, gifts, robbed, nights, raided, ruined, repaid }, { day, retries, score, district }) {
  const said = [[`District ${district}, your victor! ${day === 1 ? 'One day' : `${day} days`}. Twenty-three others. And here you sit.`, 'Here I sit.']];
  said.push(score >= 9 ? [`A ${score} in training. The Careers had marked you before the gong.`, 'I noticed. Every time I stopped to drink.']
    : score <= 5 ? [`A ${score} in training. We all looked straight past you.`, 'That was the idea.']
      : [`A ${score} in training. Nobody lost any sleep over you.`, 'They should have.']);
  said.push(armed ? ['You went for the Cornucopia. A third of the field never left it.', 'I saw what was lying there, and I saw who else was looking at it. I was quicker.']
    : ['All those weapons, and you turned your back on them.', "A spear is no use if you die holding it. I counted the cannons from cover."]);

  if (!kills.length) said.push(['Twenty-three fell, and not one of them by your hand.', 'I outlasted them. The arena did the rest.']);
  else if (kills.length < 3) said.push([`${listNames(kills)}. Do you think about ${kills.length > 1 ? 'them' : 'that'}?`, 'Most days. More at night.']);
  else said.push([`${kills.length} of those cannons were yours. ${listNames(kills)}.`, 'You didn\'t have to read the list.']);

  const ends = {
    died: ({ name }) => [`We all saw what happened to ${name}.`, `${name} watched my back, and I didn't watch theirs well enough. I still put half my food aside.`],
    killed: ({ name }) => [`You shared your water with ${name}. And then you killed them.`, 'There is one victor. We both knew that the whole time.'],
    betrayed: ({ name }) => [`${name} walked beside you, and then turned on you.`, 'They went quiet first. They always go quiet first.'],
    left: ({ name }) => [`${name} slipped away and left you.`, 'I woke up and counted what was missing. I counted them first.'],
    parted: ({ name }) => [`You sent ${name} away. Why?`, 'Because I liked them. I didn\'t want to be there for the end of it.'],
    last: ({ name }) => [`In the end it was you and ${name}, who had been your ally.`, 'We gave each other a few seconds. It was the kindest thing anyone did in there.'],
  };
  const telling = ['last', 'killed', 'betrayed', 'died', 'left', 'parted'].map((end) => allies.find((a) => a.end === end)).find(Boolean); // the best story of them
  said.push(telling ? ends[telling.end](telling) : ['You never took an ally. Not once.', 'I would have had to bury them. Or run from them.']);

  const from = {
    cold: 'The cold. Nobody warns you how quiet it is.', water: 'Standing in a pond because it was safer than the bank. Think about that.', hunger: 'Hunger. You stop being scared, and that\'s the frightening part.',
    thirst: 'Thirst. I could hear water that wasn\'t there.', fire: 'Your fire. You sent it, so you tell me.', nightlock: 'Berries. A handful of berries. They were the wrong colour, and I was too hungry to look twice.', jackers: 'Tracker jackers. I still won\'t stand under a tree in summer.', fall: 'The drop. I looked at the one in front of me when I should have looked at my feet.', poison: 'The fog. I held my breath, and it wasn\'t enough.', bleeding: 'A cut I should have bound an hour before.',
    mine: 'One of the mines from under the plates. I heard it ticking, and I took one more step.',
    brindle: 'The ones that laugh. I hear it, and I still look for the red light.',
    wolf: 'Wolves. I still hear them when it\'s windy.', boar: 'A boar. Go ahead and laugh. I did, later.',
  };
  if (low.hp < 40) said.push([`Your closest call, on day ${low.day}. We thought we had lost you.`, from[low.by] || (low.by ? `${low.by}. A hand's width to the left and you'd be talking to ${low.by}.` : 'So did I.')]);
  else said.push(['You were hardly ever in danger.', 'You only see the parts you can film.']);

  if (ruined) said.push(["All that food, all those weapons, up in smoke. What did the Careers ever do to you?", 'They had never been hungry before. I wanted them to know what it was like.']);
  else if (raided) said.push([`You robbed the Careers. ${plural(raided, 'thing')}, from under their noses!`, 'They guard it from people who want to fight. I wanted the bread.']);
  else if (repaid) said.push(['You let someone go. Or you fed them. And they came back to pay for it.', 'You don\'t do it for that. But I have never been so glad to see anybody.']);
  else if (gifts) said.push([`The sponsors adored you. ${plural(gifts, 'parachute')}!`, 'You hear that chime and you remember somebody is watching. It helps, until you think about it.']);
  else if (robbed) said.push(['You robbed people in their sleep.', 'I let them sleep. Ask yourself who else would have.']);
  else if (nights) said.push([`You were up while the rest of the arena slept. ${plural(nights, 'whole night')}!`, 'I haven\'t got the habit back yet.']);

  said.push(retries ? [`Some of our viewers swear they saw you fall. ${plural(retries, 'time')}, they say.`, 'I dream about it. I wake up, and it\'s the same morning again.']
    : ['No second chances. You did it in one life, like everybody in there had to.', 'There was only ever the one.']);
  return said;
}
