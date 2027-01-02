// What is said at the victor's interview. Only words and what they do: js/interview.js puts it on, and tools/sound/voice.py records it from here,
// so record again after changing any of it.

// An answer of yours: what you say, how the audience takes it, what it does for you in the Capitol and in the districts, and what the host says to that.
const reply = (says, mood, capitol, districts, host) => ({ says, mood, capitol, districts, host });

// Each question and the three answers to choose from: one that plays to the Capitol, one that is honest, and one the Capitol won't like.
const QUESTIONS = {
  // ----- before the Games: the score, as you chose it or as the Gamemakers gave it (js/hall-session.js) -----
  score12: { asks: 'A twelve! An arrow, a full glass, and my dear friend\'s hand still holding the stem! What were you thinking?', answers: [
    reply('That it was getting late, and nobody had looked up.', 'laugh', 2, 1, 'They look up now! I promise you, they look up!'),
    reply('I wasn\'t. My hands were faster than I was. I shook all night.', 'hush', 1, 2, 'So did the one with the glass.'),
    reply('That it was the only time I would ever get to aim at one of you.', 'gasp', -2, 3, 'Well! Let us all keep our glasses down.')] },
  score11: { asks: 'An eleven! You shot at the Gamemakers\' table. In all my years! Did you mean to frighten them?', answers: [
    reply('I meant to hit the olive.', 'laugh', 2, 0, 'The olive! Next year, the olive!'),
    reply('I meant to be seen. I didn\'t think past that.', 'hush', 1, 2, 'Oh, you were seen.'),
    reply('Were they frightened? Good. Now they know how it feels.', 'gasp', -2, 3, 'For one moment, yes. I think they did.')] },
  score10: { asks: 'A ten in training! The Careers had marked you before the gong ever rang. Why show them?', answers: [
    reply('If you\'re going to be hunted, you may as well be worth the trouble.', 'laugh', 2, 0, 'Worth every minute!'),
    reply('I wanted a sponsor. I forgot that Careers can read, too.', 'laugh', 1, 1, 'They can! Slowly, but they can.'),
    reply('So that somebody up here would be nervous. Was anybody?', 'gasp', -1, 3, 'Ha! Well. Shall we go on?')] },
  score9: { asks: 'A nine in training, and every sponsor in this room sat up. Be honest. Were you showing off?', answers: [
    reply('I was holding back. I didn\'t want to scare you.', 'laugh', 2, 0, 'Too late! I was terrified!'),
    reply('I was thinking of home, and that I wanted to see it again.', 'weep', 1, 2, 'And now you shall.'),
    reply('I was showing them what they were about to throw away.', 'gasp', -1, 3, 'Hm! That one will keep me awake.')] },
  score8: { asks: 'An eight in training. Good, very good, and yet I heard no shouting. Did you want more?', answers: [
    reply('I left the last four points for the arena.', 'laugh', 2, 0, 'And you spent them so well!'),
    reply('I was glad to get out of that room without falling over.', 'laugh', 1, 1, 'You and me both, on most nights.'),
    reply('It\'s a number. They had already decided what I was worth.', 'gasp', -1, 3, 'And how wrong they were.')] },
  score7: { asks: 'A seven in training. Nobody here lost any sleep over you. So who is sorry tonight?', answers: [
    reply('Everyone who bet against me. Pay up!', 'laugh', 2, 0, 'I will be paying until spring!'),
    reply('Nobody should be. I wouldn\'t have bet on me either.', 'weep', 1, 1, 'And modest, too! We can cure that.'),
    reply('Anyone who puts money on children, I hope.', 'gasp', -2, 3, 'Well! Straight to the point, this one.')] },
  score6: { asks: 'A six in training. Right in the middle. Were you a little disappointed?', answers: [
    reply('A six is just a nine that knows when to lie down.', 'laugh', 2, 0, 'I am having that stitched on a cushion!'),
    reply('My mother would have said well done. So I said it for her.', 'weep', 1, 2, 'She can say it herself tomorrow.'),
    reply('I was busy counting who else was in the room, and who wouldn\'t be.', 'gasp', -1, 3, 'You counted well.')] },
  score5: { asks: 'A five in training. Oh, I remember the silence! What went through your head?', answers: [
    reply('That five was more than I ever got at school.', 'laugh', 2, 0, 'They should give you the school!'),
    reply('That my little brother would see it, and be frightened.', 'weep', 1, 2, 'He can sleep tonight.'),
    reply('That you can\'t measure it, what people do when they have to.', 'hush', 0, 3, 'No. No, I suppose we can\'t.')] },
  score4: { asks: 'A four in training. A four! I must confess, we all looked straight past you.', answers: [
    reply('So did everyone with a spear. I recommend it.', 'laugh', 2, 0, 'I shall try it at my next party!'),
    reply('I was shaking too hard to hold the knife. That part wasn\'t an act.', 'hush', 1, 2, 'You would never know it now.'),
    reply('I know. I was watching to see who was watching.', 'gasp', -1, 3, 'Oh, that gives me a chill.')] },
  score3: { asks: 'A three. Out of twelve! I have seen chairs score better. What on earth did you do in there?', answers: [
    reply('I waved. Then I left. I had a dinner to get to.', 'laugh', 2, 0, 'You have my kind of priorities!'),
    reply('I couldn\'t move. I stood there until they told me to go.', 'hush', 1, 2, 'And look where you are standing now.'),
    reply('I did nothing for them. I thought somebody should.', 'gasp', -2, 3, 'And nobody noticed. How very clever.')] },

  // ----- the gong -----
  armed: { asks: 'The gong! Everyone with any sense runs away. And there you go, straight for the Cornucopia!', answers: [
    reply('I saw something I liked, and I hate to queue.', 'laugh', 2, 0, 'A shopper! I knew it. One of us.'),
    reply('I don\'t remember choosing to. I remember the screaming, and that my hands were full.', 'hush', 1, 2, 'We heard it too. Even from here.'),
    reply('You put everything we needed in the one place we would die for it. Where else would I go?', 'gasp', -1, 3, 'It does make for a lively start, I grant you.')] },
  ran: { asks: 'The gong! All those lovely weapons, shining in the sun. And you turned your back on them!', answers: [
    reply('They weren\'t my colour.', 'laugh', 2, 0, 'I have sent back entire suits for less!'),
    reply('I counted the cannons from cover. I kept hoping I had lost count.', 'hush', 1, 2, 'So did some of us. So did some of us.'),
    reply('It was a trap with a bow on it. I don\'t take presents from you.', 'gasp', -1, 3, 'And we wrap them so nicely.')] },

  // ----- your partner from home -----
  partnerYou: { asks: 'Your own district. You came here on the same train. And it was you who did it.', answers: [
    reply('There was one seat home. I\'m told I snore, so it\'s better this way.', 'gasp', 2, -3, 'Oh, you are wicked. They love it!'),
    reply('I have to walk past their house. Ask me again when I\'ve done that.', 'hush', 1, 1, 'I will. I promise you, I will.'),
    reply('It was my hand. They were your rules.', 'gasp', -2, 3, 'Yes. Well. Rules are rules.')] },
  partnerAvenged: { asks: 'Somebody took your own district partner from you. And then you found them. We were on our feet!', answers: [
    reply('I hope you had a good view. I wanted you all to have a good view.', 'cheer', 3, 0, 'Front row, every one of us!'),
    reply('I thought it would help. It didn\'t bring anyone back.', 'weep', 1, 2, 'No. It never does, does it?'),
    reply('They only struck the blow. You know who took my partner.', 'gasp', -2, 3, 'Let us all take a breath, shall we?')] },
  partnerLost: { asks: 'Your own district. You came here on the same train. We never saw you say goodbye.', answers: [
    reply('We had a deal. Whoever got out would eat for two. I\'ve made a start.', 'laugh', 2, 1, 'Somebody bring this victor another plate!'),
    reply('I still turn round to tell them things.', 'weep', 1, 3, 'Oh, my dear.'),
    reply('You\'re right, you didn\'t. Play it again. Let everyone at home see why.', 'gasp', -1, 3, 'Perhaps not before supper.')] },

  // ----- whom you killed, once the host has read their names -----
  killsNone: { asks: 'Twenty-three cannons, and not one of them was yours. How do you win the Games without killing a soul?', answers: [
    reply('Very quietly. You should try it at parties.', 'laugh', 2, 1, 'Nobody has ever asked me to be quiet at a party!'),
    reply('I was frightened every minute, and I ran from all of them. That\'s all it was.', 'hush', 1, 2, 'It is a great deal more than that.'),
    reply('By remembering who put us in there. It wasn\'t any of them.', 'gasp', -2, 3, 'I am not sure the microphones caught that.')] },
  killsFew: { asks: 'There are people at home tonight who wanted a different ending. What do you say to them?', answers: [
    reply('That it was a good fight, and they should be proud. I was very good in it.', 'laugh', 2, -2, 'You were! You were marvellous!'),
    reply('That I\'m sorry. And that I know it\'s no use to them.', 'weep', 1, 3, 'I think they heard you.'),
    reply('That I never picked them. A glass bowl did, full of paper.', 'hush', -1, 3, 'It is a very old tradition.')] },
  killsMany: { asks: 'That is quite a list. Did you ever lose count?', answers: [
    reply('No. But read it again, I like how you say it.', 'cheer', 3, -3, 'You monster! I adore you.'),
    reply('You didn\'t have to read it out. I know it by heart.', 'hush', 1, 1, 'I am sorry. They make me read it.'),
    reply('You\'re the ones who count. I just see faces.', 'gasp', -1, 3, 'We do like our numbers here.')] },
  killsCareers: { asks: 'Careers! Trained from the cradle, every one of them. How did you do it?', answers: [
    reply('They had practised everything except losing.', 'cheer', 3, 0, 'Somebody write that down!'),
    reply('They were as scared as I was. I wasn\'t ready for that.', 'hush', 1, 2, 'No. I don\'t suppose anyone is.'),
    reply('They were children that somebody sharpened. Ask whoever did it.', 'gasp', -2, 3, 'Moving on, I think. Moving along.')] },

  // ----- your ally, by how it ended (see allyEnds in js/story.js) -----
  allyDied: { asks: 'You watched out for each other, as long as you could. What do you miss?', answers: [
    reply('Somebody to take the second watch. I haven\'t slept since.', 'laugh', 2, 1, 'Then we must find you a very good bed!'),
    reply('I still put half my food aside.', 'weep', 2, 3, 'Give me a moment. I\'m sorry. Give me a moment.'),
    reply('I\'ll miss them when I\'ve stopped being angry. Do you want to know who with?', 'gasp', -2, 3, 'I think we can all guess. Next question!')] },
  allyKilled: { asks: 'You walked side by side. You trusted each other. And then it was you who did it.', answers: [
    reply('One of us was going to. I\'ve always been punctual.', 'gasp', 2, -3, 'Oh, that is dreadful. Say another one!'),
    reply('We both knew there was one seat on this stage. I hate this chair.', 'hush', 1, 1, 'It is a terrible chair. Nobody has ever said so.'),
    reply('And then you got what you had been waiting for. Did you enjoy it?', 'hush', -2, 3, 'Do you know, I didn\'t. Not that one.')] },
  allyBetrayed: { asks: 'A friend, we all thought! You walked side by side. And then they turned on you.', answers: [
    reply('They went quiet first. They always do. Look to your left, everybody.', 'laugh', 3, 0, 'Nobody look at me!'),
    reply('I\'m not angry. I had thought about it too.', 'hush', 1, 2, 'How honest. How very honest.'),
    reply('Isn\'t that what you built the place for?', 'gasp', -1, 3, 'I believe it was designed by a committee.')] },
  allyLeft: { asks: 'You had a friend in there. And then one day you looked round, and there was only you.', answers: [
    reply('They might have left the blanket.', 'laugh', 2, 0, 'They never do! They never do.'),
    reply('I was glad. I wouldn\'t have to be there at the end of it.', 'hush', 1, 2, 'You were being kind. Even then.'),
    reply('Good for them. Somebody in there got to choose something.', 'hush', -1, 3, 'Choose. Yes. What an interesting word.')] },
  allyParted: { asks: 'You were safer together, and you sent them away! Whatever for?', answers: [
    reply('The snoring. You have no idea.', 'laugh', 2, 0, 'My first three marriages, in a nutshell!'),
    reply('Because I liked them.', 'weep', 2, 3, 'Oh. Oh, I see.'),
    reply('So that you wouldn\'t get to watch me do it.', 'gasp', -2, 3, 'We would never. Well. We would.')] },
  allyLast: { asks: 'Two of you left. Friends, all that way. And only one crown.', answers: [
    reply('We shook hands on it. I let go second.', 'gasp', 2, -2, 'Ooh, cold! Ice cold!'),
    reply('We gave each other a few seconds. It was the kindest thing anyone did in there.', 'weep', 1, 3, 'I timed it. It was eleven.'),
    reply('It was over. Two of us were alive, and it was over. You could have stopped it.', 'hush', -2, 3, 'That isn\'t how it works, I\'m afraid.')] },
  allyNone: { asks: 'You never took an ally. Not once, in all that time. Weren\'t you lonely?', answers: [
    reply('With all of you watching? I\'ve never had so much company.', 'cheer', 3, 0, 'We didn\'t dare to blink!'),
    reply('I would have had to bury them, or run from them.', 'hush', 1, 2, 'Better to be lonely. Yes.'),
    reply('That was your idea, wasn\'t it? Keep us too scared of each other to be angry with you.', 'gasp', -2, 3, 'I only read the cards, my dear.')] },

  // ----- how close it came. The honest answer to the first is one of CLOSE_CALLS -----
  low: { asks: 'Your closest call. We thought we had lost you! What goes through a person\'s head?', answers: [
    reply('Mostly whether my hair was all right.', 'laugh', 2, 0, 'It was! It was magnificent!'),
    reply('', 'hush', 1, 2, 'Goodness. I shall have to lie down.'),
    reply('That you would all be so sorry if it ended before supper.', 'gasp', -1, 3, 'We did hold supper, as a matter of fact.')] },
  untouched: { asks: 'You were hardly ever in danger! Was it as easy as it looked?', answers: [
    reply('Easier. The catering was the only hard part.', 'laugh', 2, -1, 'I shall speak to the kitchens!'),
    reply('You only see the parts you can film.', 'hush', 1, 2, 'I suppose that\'s true.'),
    reply('Ask the other twenty-three.', 'gasp', -1, 3, 'Ah. Yes. Quite.')] },

  // ----- the boldest or kindest thing you did -----
  ruined: { asks: 'All that food, all those weapons, up in smoke! What did the Careers ever do to you?', answers: [
    reply('They never once asked me to dinner.', 'laugh', 3, 1, 'So you brought the candles!'),
    reply('They had never been hungry before. I wanted them to know what it was like.', 'hush', 1, 2, 'And did they? Yes. I rather think they did.'),
    reply('That pile would have fed my street for a whole winter. You left it out in the sun.', 'gasp', -1, 3, 'A whole winter. Imagine.')] },
  raided: { asks: 'You robbed the Careers! Right from under their noses!', answers: [
    reply('They had so much of it. I was only tidying up.', 'laugh', 3, 1, 'Come and tidy my house!'),
    reply('They guard it from people who want to fight. I only wanted the bread.', 'hush', 1, 2, 'Only the bread.'),
    reply('In District Nine we grow the bread, and somebody else guards it. I know how that works.', 'gasp', -1, 3, 'We are all very grateful for the bread.')] },
  repaid: { asks: 'You let somebody live. And they came back, and paid you for it!', answers: [
    reply('The best investment I ever made. Sponsors, take note.', 'laugh', 3, 1, 'They are taking notes! I can see them!'),
    reply('You don\'t do it for that. But I\'ve never been so glad to see anybody.', 'weep', 1, 3, 'Nor had we. Nor had we.'),
    reply('It turns out we didn\'t all want to kill each other. That must have been so dull for you.', 'gasp', -1, 3, 'Not dull, no. Unexpected.')] },
  robbed: { asks: 'You crept into their camps, and you robbed people in their sleep!', answers: [
    reply('I tucked them in again afterwards.', 'laugh', 2, 0, 'Such manners!'),
    reply('I let them sleep. Ask yourself who else would have.', 'hush', 1, 2, 'Nobody else. That\'s true.'),
    reply('I took a bottle of water. You took twenty-four of us out of our beds.', 'gasp', -2, 3, 'Well, that is one way of putting it.')] },
  gifts: { asks: 'Silver parachutes! Our sponsors adored you. Anything to say to them?', answers: [
    reply('I love you all. Next time, send pudding.', 'laugh', 3, 0, 'Pudding! Did everyone hear that? Pudding!'),
    reply('You hear that chime, and for a second you aren\'t alone. Thank you for that.', 'weep', 2, 1, 'They are crying in the good seats. Look at them.'),
    reply('Yes. What does one of those cost? And how many would that feed, where I live?', 'hush', -2, 3, 'I couldn\'t tell you. I really couldn\'t tell you.')] },
  nights: { asks: 'Whole nights without sleep! What do you do, out there in the dark?', answers: [
    reply('Listen to somebody snore, and hope it isn\'t a wolf.', 'laugh', 2, 0, 'I have had that exact evening!'),
    reply('I said their names. The ones from the sky. So that somebody had.', 'weep', 1, 3, 'All of them? Oh, my dear.'),
    reply('I looked for your cameras. I found eleven.', 'gasp', -1, 2, 'Eleven! Somebody is losing their job.')] },

  // ----- how it ended -----
  retries: { asks: 'Now, here is something strange. Some of our viewers swear that they saw you fall.', answers: [
    reply('Then they must have blinked. I can\'t think why.', 'laugh', 2, 0, 'Nobody blinked, I promise you!'),
    reply('I dream about it. Then I wake up, and it\'s the same morning again.', 'hush', 1, 1, 'The same morning. How horrible.'),
    reply('Look at your tapes. Then ask who has been cutting them.', 'gasp', -1, 3, 'Let us not worry our viewers with tapes.')] },
  endYou: { asks: 'The very last cannon. What did you do, in that first second, when there was only you?', answers: [
    reply('I looked for a camera. I wanted you to get my good side.', 'laugh', 3, -1, 'They are both good! They are both good!'),
    reply('I waited for somebody to tell me it was over. Nobody does.', 'hush', 1, 2, 'It is over now. Truly.'),
    reply('I thought about who I\'d like to meet next. And here you all are.', 'gasp', -2, 3, 'Ha! Ha. Is it warm in here?')] },
  endOther: { asks: 'And then, the last cannon. You hadn\'t lifted a finger, and you had won! What did you do?', answers: [
    reply('I took a bow. I hope somebody got that.', 'laugh', 2, 0, 'We got it from four angles!'),
    reply('I stayed where I was until the hovercraft came. I didn\'t believe it.', 'hush', 1, 2, 'You may believe it now.'),
    reply('I looked over my shoulder. I still do. It was never them I had to get away from.', 'gasp', -2, 3, 'You are quite safe here. Quite safe.')] },
  closing: { asks: 'Before we crown you: we are live in every district. What do you want to say to Panem?', answers: [
    reply('Thank you for having me. I\'m going to be unbearable about this for years.', 'cheer', 4, 0, 'And we will love every minute of it!'),
    reply('District Nine, put the kettle on. I\'m coming home.', 'weep', 2, 3, 'They are putting it on now. I guarantee it.'),
    reply('To whoever is drawn next year: learn each other\'s names. All of them. They hate that.', 'gasp', -3, 4, 'The crown! Somebody bring out the crown!')] },
};

// What nearly killed you, by what the story has as story.low.by: see harm() in js/harm.js. Anyone not here is `someone`.
const CLOSE_CALLS = {
  cold: 'The cold. Nobody warns you how quiet it is.', water: 'Standing in cold water, because it was safer than the bank. Think about that.',
  hunger: 'Hunger. You stop being scared, and that\'s the frightening part.', thirst: 'Thirst. I could hear water that wasn\'t there.',
  fire: 'The fire. I could hear the trees before I could see it.', poison: 'The fog. I held my breath, and it wasn\'t enough.',
  nightlock: 'Berries. A handful of berries. I was too hungry to look twice.', jackers: 'Tracker jackers. I still won\'t stand under a tree in summer.',
  fall: 'The drop. I looked at the one in front of me when I should have looked at my feet.', bleeding: 'A cut I should have bound an hour before.',
  mine: 'One of the mines from under the plates. I heard it ticking, and I took one more step.', brindle: 'The ones that laugh. I hear it, and I still look for the red light.',
  wolf: 'Wolves. I still hear them when it\'s windy.', boar: 'A boar. Go ahead and laugh. I did, later.',
  someone: 'A hand\'s width to the left, and you would be talking to somebody else.',
};

// What else the host says. The line before the crown is the last that is the same for everyone.
const HOST_LINES = {
  welcome: 'Good evening, good evening, and welcome! I am Ambrose Pell, and this is the night you have all been waiting for.',
  victor: 'Twenty-four went in. One came out. From District Nine: your victor!',
  rest: 'And the rest.', // of a long list of names
  crown: 'And now, will you all please rise. The crown of the Games.',
};
const daysText = (day) => `${['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve'][day]} day${day === 1 ? '' : 's'}.`;

// How you are remembered, by who you won over, with what the host says to it, and what becomes of you.
const ENDINGS = {
  darling: { label: 'The Capitol\'s Darling', host: 'Panem, you saw it here first. The Capitol has a new darling!',
    after: 'They name a cocktail after you before the week is out. Every year they want you back on that stage, and every year you go, and every year it is a little harder to tell which jokes are yours.' },
  voice: { label: 'The Voice of the Districts', host: 'I think that is all we have time for. Goodnight, Panem. Goodnight.',
    after: 'In the Capitol the broadcast cut to the anthem early. In the districts they had heard enough. By morning your last words are painted on the wall of a grain store, and nobody seems to know who did it.' },
  pride: { label: 'The Pride of Panem', host: 'In forty years I have never heard this room so loud, or so quiet. Your victor!',
    after: 'The Capitol wears your colours all winter. At home they leave the lamps lit along the railway, so that you can see them from the train. You are careful, for a long time, about which of them you wave to.' },
  riddle: { label: 'The Riddle of District Nine', host: 'Well! I have no idea what to make of that. Do you? Goodnight, Panem!',
    after: 'Nobody could agree about you. The papers called you three different things in one week, and then they found somebody else to write about. You grow things. You sleep with the window open.' },
};

// Everything recorded, as { who: { clip: words } }, for tools/sound/voice.py: the host, and you, who says the same as a girl or a boy.
function recordedLines() {
  const host = {}, you = {};
  Object.entries(QUESTIONS).forEach(([id, { asks, answers }]) => {
    host[id] = asks;
    answers.forEach((answer, i) => { host[`${id}-${i + 1}`] = answer.host; if (answer.says) you[`${id}-${i + 1}`] = answer.says; });
  });
  Object.entries(CLOSE_CALLS).forEach(([by, words]) => { you[`low-${by}`] = words; });
  Object.assign(host, HOST_LINES);
  Object.entries(ENDINGS).forEach(([id, ending]) => { host[id] = ending.host; });
  for (let day = 1; day <= 12; day++) host[`days-${day}`] = daysText(day);
  return { host, you };
}
