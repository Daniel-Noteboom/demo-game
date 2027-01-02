// The victor's interview: the end of a won Games. The host asks about what you really did, you choose what to say, and that decides how you are
// remembered. Interview works out what is asked and how your answers go down, from the words in js/interview-script.js. InterviewScene puts it on
// in the studio of the view you played in, and ends with the whole run on one card.
const HOST = { name: 'Ambrose Pell', look: { shirt: 0x6a2f86, pants: 0x222228, skin: 0xd9a77e, hair: 0xd8dde6, hairStyle: 'short' } };
const MOST_ASKED = 8; // questions, the last of them the closing one
// How an audience takes an answer: what it looks like in words. Each but silence has a sound, crowd-*.mp3.
const MOODS = { laugh: 'Laughter', cheer: 'They cheer', weep: 'A sigh goes round the house', hush: 'The house goes quiet', gasp: 'They gasp' };

class Interview {
  // As handed over by the last day: the story, the days and retries it took, your training score, and everyone who fell, in order.
  constructor({ story, day, retries, score, fallen = [] }) {
    Object.assign(this, { story, day, retries, score, fallen, said: [] });
    this.topics = this.chooseTopics();
    const { kills, allies, repaid } = story, best = (side) => this.topics.reduce((sum, { answers }) => sum + Math.max(...answers.map((a) => a[side])), 0);
    this.most = { capitol: best('capitol'), districts: best('districts') };
    // the Capitol likes blood, and the districts whoever stood by somebody
    this.before = { capitol: 0.24 + 0.02 * Math.min(6, kills.length), districts: 0.12 + (allies.length ? 0.05 : 0) + (repaid ? 0.05 : 0) + (kills.length ? 0 : 0.05) };
  }

  // What there is to ask about, in the order it happened: { id, names to read out first, what the screen shows, answers }.
  chooseTopics() {
    const { kills, allies, low, stills = {}, ...story } = this.story, { score, retries, fallen, day } = this, topics = [];
    const find = (name) => ALL_TRIBUTES.find((info) => info.name === name), faces = (names) => names.map(find).filter(Boolean).slice(0, 8);
    // weight says what to keep when there is more than there is time for
    const add = (id, weight, screen, names = []) => topics.push({ id, weight, screen, names });
    const moment = (kind, caption, otherwise = {}) => (stills[kind] ? { still: stills[kind], caption: `Day ${stills[kind].day}  ·  ${caption}` } : otherwise);

    if (QUESTIONS[`score${score}`]) add(`score${score}`, score === 7 ? 4 : 5, { big: String(score), about: 'Training score, out of twelve' });
    add(story.armed ? 'armed' : 'ran', 6, moment(story.armed && stills.armed ? 'armed' : 'gong', 'The Cornucopia'));

    const partner = fallen.find(({ info, isPlayer }) => !isPlayer && info.district === PLAYER_INFO.district);
    const ally = ['last', 'killed', 'betrayed', 'died', 'left', 'parted'].map((end) => allies.find((a) => a.end === end)).find(Boolean); // the best story of them
    if (partner && !(ally && ally.name === partner.info.name)) {
      const { info: { name }, cause } = partner, killer = (cause.match(/^killed by (\w+)/) || [])[1];
      const how = kills.includes(name) ? 'You' : killer && kills.includes(killer) ? 'Avenged' : 'Lost';
      add(`partner${how}`, how === 'Lost' ? 7 : 9, { faces: faces([name]), caption: 'District 9' }, [name]);
    }

    const careers = kills.filter((name) => (find(name) || {}).pack === 'careers'), hunted = careers.length > 1, named = hunted ? careers : kills;
    add(!kills.length ? 'killsNone' : hunted ? 'killsCareers' : kills.length < 3 ? 'killsFew' : 'killsMany', kills.length && kills.length < 3 ? 8 : 9, kills.length ? { faces: faces(named), then: moment('kill', kills.at(-1)) } : moment('night', 'Still alive'), named);

    if (ally) add(`ally${ally.end[0].toUpperCase()}${ally.end.slice(1)}`, ['left', 'parted'].includes(ally.end) ? 7 : 9, moment('ally', `You and ${ally.name}`, { faces: faces([ally.name]) }), [ally.name]);
    else if (!allies.length) add('allyNone', 5, moment('gong', 'On your own'));

    if (low.hp < CFG.CLOSE_CALL) add('low', 7, moment('low', `${Math.max(1, Math.round(low.hp))} health`, { big: String(Math.max(1, Math.round(low.hp))), about: `Health left, on day ${low.day}` }));
    else add('untouched', 3, moment('kill', 'Never in danger'));

    const deed = ['ruined', 'raided', 'repaid', 'robbed', 'gifts', 'nights'].find((did) => story[did]);
    if (deed) {
      const [kind, caption] = { ruined: ['hoard', 'The Careers\' supplies'], raided: ['hoard', 'The Careers\' supplies'], repaid: ['ally', 'A debt'], robbed: ['camp', 'Somebody else\'s camp'], gifts: ['gift', 'A gift'], nights: ['night', 'Dawn'] }[deed];
      add(deed, { ruined: 8, raided: 7, repaid: 7, robbed: 6, gifts: 5, nights: 4 }[deed], moment(kind, caption));
    }
    if (retries) add('retries', 6, moment('low', 'What they saw', { big: String(retries), about: retries === 1 ? 'retry' : 'retries' }));
    const last = fallen.filter(({ isPlayer }) => !isPlayer).at(-1);
    if (last && !(ally && ally.end === 'last')) { const yours = kills.includes(last.info.name); add(yours ? 'endYou' : 'endOther', yours ? 7 : 5, moment('end', 'The last cannon', { big: String(day), about: day === 1 ? 'day' : 'days' })); }

    const kept = topics.toSorted((a, b) => b.weight - a.weight).slice(0, MOST_ASKED - 1);
    return [...topics.filter((topic) => kept.includes(topic)), { id: 'closing', screen: {}, names: [] }].map((topic) => ({ ...topic, answers: this.answersTo(topic.id) }));
  }
  answersTo(id) {
    const { by } = this.story.low, close = Object.hasOwn(CLOSE_CALLS, by) ? by : 'someone';
    return QUESTIONS[id].answers.map((answer, i) => (answer.says ? { ...answer, clip: `${id}-${i + 1}` } : { ...answer, says: CLOSE_CALLS[close], clip: `${id}-${close}` }));
  }

  // You say the i-th answer to a topic. Returns it.
  give(topic, i) { const answer = topic.answers[i]; this.said.push(answer); return answer; }
  // How far you have won over the 'capitol' or the 'districts', from 0 to 1.
  standing(side) { return clamp(this.before[side] + 0.75 * (this.said.reduce((sum, answer) => sum + answer[side], 0) / this.most[side]), 0, 1); }
  get ending() {
    const [capitol, districts] = ['capitol', 'districts'].map((side) => this.standing(side) >= CFG.WON_OVER);
    return capitol && districts ? 'pride' : capitol ? 'darling' : districts ? 'voice' : 'riddle';
  }
  // The line of yours that they'll repeat: the one that moved people most.
  get quote() { return this.said.toSorted((a, b) => Math.abs(b.capitol) + Math.abs(b.districts) - Math.abs(a.capitol) - Math.abs(a.districts))[0]; }
  // What becomes of you, and of whoever you left behind.
  get afterwards() {
    const { kills, allies } = this.story, partner = this.fallen.find(({ info, isPlayer }) => !isPlayer && info.district === PLAYER_INFO.district), lost = allies.find(({ end }) => end === 'died' || end === 'last');
    const home = !partner ? '' : kills.includes(partner.info.name) ? `You take the long way round the village, so as not to pass ${partner.info.name}'s house.`
      : lost && lost.name !== partner.info.name ? `Half of your winnings go to ${lost.name}'s family. You never tell anyone.`
        : `On the day of the next Games you sit on the step of ${partner.info.name}'s house, and somebody brings out two cups.`;
    return `${ENDINGS[this.ending].after} ${home}`.trim();
  }
}

// ----- the show -----
const WORDS = { x: 84, width: 792, top: 452 }; // where what they say is written, under the stage

class InterviewScene extends Phaser.Scene {
  constructor() { super('interview'); }
  init(info) { Object.assign(this, { info, done: false, typing: null, options: null, hurry: () => {} }); }
  preload() { preloadView(this); }
  create() {
    layOut(this);
    this.interview = new Interview({ ...this.info, score: PLAYER_INFO.score });
    this.screen = new StudioScreen((info) => this.faceOf(info));
    this.studio = openStudio(this, this.screen, { host: HOST.look, you: { ...PLAYER_INFO.look, shirt: 0x24489c } });
    this.events.once('shutdown', () => { TributeVoices.hush(); this.studio.end(); });
    this.drawWords();
    this.drawStandings();
    this.input.on('pointerdown', (pointer, over) => { initAudio(); if (!over.length) this.press(); });
    const { keyboard } = this.input;
    ['SPACE', 'ENTER'].forEach((key) => keyboard.on(`keydown-${key}`, (e) => { if (!e.repeat) this.press(); }));
    ['ONE', 'TWO', 'THREE', 'NUMPAD_ONE', 'NUMPAD_TWO', 'NUMPAD_THREE'].forEach((key, i) => keyboard.on(`keydown-${key}`, (e) => { if (!e.repeat && this.options) this.options.pick(i % 3); }));
    keyboard.on('keydown-ESC', () => this.showCard());
    this.cameras.main.fadeIn(900, 0, 0, 0);
    this.run();
  }
  // Somebody's face, drawn the way the view does: a canvas.
  faceOf(info) {
    const key = is3D() && window.THREE ? Portraits.of(this.textures, ChosenLook.chosen, info.look) : `${info.key}_portrait`;
    return this.textures.get(key).getSourceImage();
  }
  update(time, ms) {
    const dt = Math.min(0.05, ms / 1000);
    this.type(dt);
    this.screen.update(dt);
    this.studio.update(dt);
  }

  // ----- how it goes -----
  async run() {
    const { interview, studio, screen } = this;
    Music.play('showtime');
    this.ready('host', 'welcome', 'victor');
    this.react('applause');
    await this.wait(2600);
    studio.shot('host');
    await this.say('host', HOST_LINES.welcome, 'welcome');
    studio.shot('wide');
    screen.show({ faces: [PLAYER_INFO], caption: 'District 9' });
    await this.say('host', `${interview.day > 12 ? '' : daysText(interview.day)} ${HOST_LINES.victor}`.trim(), ...(interview.day > 12 ? [] : [`days-${interview.day}`]), 'victor');
    studio.shot('house');
    this.react('cheer');
    await this.wait(2400);
    this.tweens.add({ targets: this.title, alpha: 0, duration: 600 });
    this.meters.forEach(({ parts }) => this.tweens.add({ targets: parts, alpha: 1, duration: 600 }));
    for (const topic of interview.topics) await this.ask(topic);
    await this.beCrowned();
    this.showCard();
  }
  async ask(topic) {
    const { studio, screen, interview } = this, { id, names, answers } = topic;
    this.ready('host', id, ...names.slice(0, 8).map((name) => `name-${name.toLowerCase()}`), ...answers.map((_, i) => `${id}-${i + 1}`));
    this.ready('you', ...answers.map(({ clip }) => clip));
    screen.show(topic.screen);
    if (names.length) await this.readOut(names, topic.screen);
    else if (topic.screen.still || topic.screen.big) { studio.shot('screen'); await this.wait(1500); }
    studio.shot('host');
    await this.say('host', QUESTIONS[id].asks, id);
    studio.shot('you');
    const choice = await this.choose(topic), answer = interview.give(topic, choice);
    await this.say('you', answer.says, answer.clip);
    studio.shot('house');
    this.react(answer.mood);
    this.showStandings(answer);
    await this.wait(answer.mood === 'hush' ? 1900 : 2300);
    studio.shot(choice === 1 ? 'both' : 'host');
    await this.say('host', answer.host, `${id}-${choice + 1}`);
  }
  // The names first, one at a time, with each face picked out as it's read.
  async readOut(names, { faces, then }) {
    const { studio, screen } = this, read = names.slice(0, 8);
    studio.shot('screen');
    for (const [i, name] of read.entries()) {
      if (faces) screen.light(i);
      await this.say('host', `${name}.`, `name-${name.toLowerCase()}`);
    }
    if (names.length > read.length) await this.say('host', HOST_LINES.rest, 'rest');
    if (then && then.still) { screen.show(then); await this.wait(1300); }
  }
  async beCrowned() {
    const { studio, screen, interview: { ending } } = this;
    this.ready('host', 'crown', ending);
    screen.show();
    studio.shot('both');
    await this.say('host', HOST_LINES.crown, 'crown');
    this.write('', '');
    Music.play('anthem');
    studio.shot('crown');
    studio.crown();
    this.fanfare = true;
    await this.wait(3300);
    this.react('cheer');
    await this.wait(2200);
    studio.shot('wide');
    await this.say('host', ENDINGS[ending].host, ending);
    await this.wait(900);
  }

  // Lets some time pass, unless you hurry it along. Once the show is over nothing may follow, so whoever waits is never told to go on.
  wait(ms) {
    return new Promise((done) => {
      const go = () => { timer.remove(); this.hurry = () => {}; if (!this.done) done(); }, timer = this.time.delayedCall(ms, go);
      this.hurry = go;
    });
  }
  // A click, or a key: first the rest of the line, then on to the next.
  press() {
    if (this.typing) { this.words.setText(this.typing.line); this.typing = null; } else if (!this.options) this.hurry();
  }

  // ----- what is said -----
  drawWords() {
    const { x, top, width } = WORDS;
    canvasTex(this, 'interview-shade', 8, 270, (ctx) => {
      const down = ctx.createLinearGradient(0, 0, 0, 270);
      down.addColorStop(0, 'rgba(5, 3, 10, 0)'); down.addColorStop(0.32, 'rgba(5, 3, 10, 0.78)'); down.addColorStop(1, 'rgba(5, 3, 10, 0.92)');
      ctx.fillStyle = down; ctx.fillRect(0, 0, 8, 270);
    });
    this.shade = this.add.image(0, CFG.HEIGHT, 'interview-shade').setOrigin(0, 1).setDisplaySize(CFG.WIDTH, 270).setAlpha(0.25);
    this.speaker = this.add.text(x, top, '', { fontFamily: UI.title, fontSize: '21px', color: UI.gold });
    this.words = this.add.text(x, top + 31, '', { ...textStyle(23, false, '#fffaf0'), wordWrap: { width } });
    this.sounds = this.add.text(CFG.WIDTH / 2, 500, '', { ...textStyle(20, true, '#cfc6e8'), fontStyle: 'italic' }).setOrigin(0.5).setAlpha(0);
    this.title = this.add.text(CFG.WIDTH / 2, 22, 'THE VICTOR\'S INTERVIEW', { fontFamily: UI.title, fontSize: '17px', color: UI.cream, letterSpacing: 3 }).setOrigin(0.5, 0).setShadow(0, 1, '#000', 5);
    this.skip = flatButton(this, CFG.WIDTH - 104, 596, 'Skip', () => this.showCard(), { width: 76, height: 30, size: 13 });
    this.show = [this.shade, this.speaker, this.words, this.sounds, this.skip];
  }
  // The recordings of a line by the host, or by you.
  recorded(who, clips) { return clips.map((clip) => `interview/${who === 'host' ? 'host' : PLAYER_INFO.character}/${clip}`); }
  // Loads what may be said soon, so that it isn't late.
  ready(who, ...clips) { TributeVoices.ready(...this.recorded(who, clips)); }
  write(speaker, line) {
    this.speaker.setText(speaker);
    this.words.setText(line);
    this.tweens.killTweensOf(this.sounds);
    this.sounds.setAlpha(0);
    this.dim(!!speaker);
  }
  // Darkens the foot of the picture, to read against.
  dim(on) { this.tweens.add({ targets: this.shade, alpha: on ? 1 : 0.25, duration: 300 }); }
  // Says a line, and waits for it to be heard, or read if there's no sound.
  async say(who, line, ...clips) {
    const slow = new Promise((late) => { this.time.delayedCall(600, () => late(0)); });
    TributeVoices.hush();
    this.write(who === 'host' ? HOST.name : 'You', '');
    const heard = await Promise.race([TributeVoices.sayFrom({ pan: who === 'host' ? -0.2 : 0.2 }, ...this.recorded(who, clips)), slow]);
    if (this.done) return;
    const seconds = Math.max(heard, 0.7 + line.length * 0.045);
    this.studio.speaks(who);
    this.typing = { line, shown: 0, pace: line.length / (seconds * 0.82) };
    await this.wait(seconds * 1000);
    this.typing = null;
    this.words.setText(line);
    this.studio.speaks(null);
    await this.wait(380);
  }
  type(dt) {
    const { typing } = this;
    if (!typing) return;
    typing.shown += typing.pace * dt;
    this.words.setText(typing.line.slice(0, Math.ceil(typing.shown)));
    if (typing.shown >= typing.line.length) { this.typing = null; this.studio.speaks(null); }
  }

  // The three answers, by key or by click. Gives the one you chose.
  choose({ id, answers }) {
    const { x, width } = WORDS, asked = QUESTIONS[id].asks, first = !this.interview.said.length;
    this.write('', '');
    this.dim(true);
    const question = this.add.text(x, 424, asked, { ...textStyle(16, false, '#cfc6e8'), wordWrap: { width } }).setOrigin(0, 0);
    const parts = [question], top = Math.max(454, question.y + question.height + 8);
    if (first) parts.push(this.add.text(CFG.WIDTH / 2, 606, 'The Capitol wants a show, and the districts are listening. What you say decides how you are remembered.', textStyle(14, true, UI.gold)).setOrigin(0.5));
    return new Promise((done) => {
      const pick = (i) => {
        if (!this.options) return;
        this.options = null;
        parts.forEach((part) => part.destroy());
        if (!this.done) done(i);
      };
      answers.forEach(({ says }, i) => {
        const y = top + i * 46, back = this.add.rectangle(x - 14, y, width + 28, 40, 0x241a36, 0.9).setOrigin(0).setStrokeStyle(1, 0xc9a54a, 0.35);
        const number = this.add.text(x + 4, y + 20, String(i + 1), { fontFamily: UI.title, fontSize: '22px', color: UI.gold }).setOrigin(0.5), words = this.add.text(x + 28, y + 20, says, textStyle(17, false, UI.cream)).setOrigin(0, 0.5);
        if (words.width > width - 30) words.setFontSize(Math.floor((17 * (width - 30)) / words.width));
        parts.push(back, number, words, pressable(this, x - 14, y, width + 28, 40, () => pick(i), (over) => { back.setFillStyle(over ? 0x4a3468 : 0x241a36, over ? 1 : 0.9).setStrokeStyle(1, 0xffd166, over ? 1 : 0.35); recolor(words, over ? '#ffffff' : UI.cream); }));
      });
      this.tweens.add({ targets: parts.filter((part) => part.type !== 'Zone'), alpha: { from: 0, to: 1 }, duration: 260 });
      this.options = { pick, parts };
    });
  }

  // ----- how it goes down -----
  react(mood) {
    this.studio.react(mood);
    if (mood !== 'hush') Effects.play(`crowd-${mood}`);
    if (!MOODS[mood]) return;
    if (mood === 'hush' || mood === 'gasp') Music.duck(2.6);
    if (this.fanfare) return;
    this.write('', '');
    this.sounds.setText(`[ ${MOODS[mood]} ]`);
    this.tweens.add({ targets: this.sounds, alpha: { from: 0, to: 1 }, duration: 250, hold: 1500, yoyo: true });
  }
  // A bar each for the Capitol and the districts, in the top corners.
  drawStandings() {
    const long = 190, y = 46;
    this.meters = [['capitol', 'The Capitol', 30, 0, 0xffd166], ['districts', 'The districts', CFG.WIDTH - 30 - long, 1, 0x7fd6a0]].map(([side, name, x, right, color]) => {
      const back = this.add.rectangle(x, y, long, 7, 0x000000, 0.6).setOrigin(0).setStrokeStyle(1, 0xffffff, 0.25), fill = this.add.rectangle(x, y, long * this.interview.standing(side), 7, color).setOrigin(0), mark = this.add.rectangle(x + long * CFG.WON_OVER, y - 3, 2, 13, 0xffffff, 0.85).setOrigin(0.5, 0);
      const label = this.add.text(x + right * long, 22, name, { fontFamily: UI.title, fontSize: '17px', color: UI.cream }).setOrigin(right, 0).setShadow(0, 1, '#000', 5), says = this.add.text(x + right * long, 60, '', { ...textStyle(14, false, UI.cream), fontStyle: 'italic' }).setOrigin(right, 0).setShadow(0, 1, '#000', 5);
      const parts = [back, fill, mark, label, says].map((part) => part.setAlpha(0));
      return { side, long, fill, says, parts };
    });
  }
  showStandings(answer) {
    const feelings = { capitol: [[3, 'adores you'], [2, 'is charmed'], [1, 'will allow it'], [0, 'looks at its nails'], [-1, 'is not amused'], [-9, 'is furious']], districts: [[3, 'turn up the sound'], [2, 'lean closer'], [1, 'nod'], [0, 'say nothing'], [-1, 'look away'], [-9, 'switch off']] };
    this.meters.forEach(({ side, long, fill, says }) => {
      const [, feels] = feelings[side].find(([from]) => answer[side] >= from);
      this.tweens.add({ targets: fill, displayWidth: Math.max(1, long * this.interview.standing(side)), duration: 1100, ease: 'Cubic.out' });
      says.setText(feels).setColor(answer[side] > 0 ? '#bff0c8' : answer[side] < 0 ? '#ffab9a' : UI.muted);
      this.tweens.add({ targets: says, alpha: { from: 0, to: 1 }, duration: 300, hold: 3800, yoyo: true });
    });
  }

  // ----- the whole run on one card -----
  showCard() {
    if (this.done) return;
    this.done = true;
    TributeVoices.hush();
    this.time.removeAllEvents();
    if (this.options) this.options.parts.forEach((part) => part.destroy());
    this.tweens.killAll();
    [...this.show, this.title, ...this.meters.flatMap(({ parts }) => parts)].forEach((part) => part.destroy());
    Object.assign(this, { typing: null, options: null });
    Music.play('anthem');
    this.studio.speaks(null);
    this.studio.shot('wide');
    this.screen.show();
    const { interview, info: { story, day, retries } } = this, told = interview.said.length === interview.topics.length, cx = CFG.WIDTH / 2; // no one is remembered for an interview they walked out of
    const made = [this.add.rectangle(0, 0, CFG.WIDTH, CFG.HEIGHT, 0x06040c, 0.86).setOrigin(0)], put = (part) => { made.push(part); return part; };
    const line = (y, words, size, color, font = UI.title) => put(this.add.text(cx, y, words, { fontFamily: font, fontSize: `${size}px`, color, align: 'center', lineSpacing: 4, wordWrap: { width: 760 } }).setOrigin(0.5, 0));
    const victory = retries ? `Victory, with ${retries === 1 ? 'one retry' : `${retries} retries`}` : 'True victory, without a single retry';
    line(26, victory, 19, retries ? UI.cream : UI.gold);
    let y = line(50, told ? ENDINGS[interview.ending].label : 'The Victor of District Nine', 44, '#fff8e6').getBounds().bottom + 6;
    if (told) y = line(y, `“${interview.quote.says}”`, 18, UI.gold).getBounds().bottom + 8;
    y = line(y, told ? interview.afterwards : 'You left before the questions were over. Nobody ever found out what you would have said.', 15, '#d9d2e6', UI.sans).getBounds().bottom + 16;
    y = this.showStills(story.stills || {}, y, put);
    this.showRecord(y, put);
    put(this.add.text(cx, 556, Run.recordText(), textStyle(13, true, UI.muted)).setOrigin(0.5));
    put(button(this, cx - 140, 598, 'New Games', () => this.scene.start('training'), { width: 250, height: 46, primary: true }));
    put(button(this, cx + 140, 598, 'Main Menu', () => this.scene.start('title'), { width: 250, height: 46 }));
    this.tweens.add({ targets: made, alpha: { from: 0, to: 1 }, duration: 700 });
  }
  // Up to five of the pictures, as prints in a row. Returns how far down they reach.
  showStills(stills, y, put) {
    const names = { gong: 'The gong', armed: 'Armed', ally: 'An ally', gift: 'A gift', camp: 'A camp', hoard: 'The supplies', low: 'Closest call', kill: 'A kill', night: 'A night', end: 'The end' };
    const best = ['end', 'low', 'ally', 'gong', 'hoard', 'kill', 'armed', 'gift', 'camp', 'night'].filter((kind) => stills[kind]).slice(0, 5), shown = Object.keys(names).filter((kind) => best.includes(kind)).toSorted((a, b) => stills[a].day - stills[b].day);
    if (!shown.length) return y + 10;
    const w = 156, h = 104, gap = 14, left = CFG.WIDTH / 2 - (shown.length * (w + gap) - gap) / 2;
    shown.forEach((kind, i) => {
      const x = left + i * (w + gap) + w / 2, tilt = [-1.6, 1.1, -0.7, 1.5, -1.2][i], key = `still-${kind}`;
      put(this.add.rectangle(x, y + h / 2 + 10, w + 10, h + 30, 0xf3ecdd).setAngle(tilt));
      put(this.add.text(x, y + h + 14, `Day ${stills[kind].day}  ·  ${names[kind]}`, textStyle(12, true, '#3a3026')).setOrigin(0.5).setAngle(tilt));
      if (this.textures.exists(key)) this.textures.remove(key);
      this.textures.once(`addtexture-${key}`, () => put(this.add.image(x, y + h / 2 + 2, key).setDisplaySize(w, h).setAngle(tilt)));
      this.textures.addBase64(key, stills[kind].picture);
    });
    return y + h + 40;
  }
  showRecord(y, put) {
    const { story, day } = this.info, { kills, allies, low, gifts } = story, fates = { died: 'fell beside you', killed: 'killed by you', betrayed: 'turned on you', left: 'slipped away', parted: 'you parted', last: 'the last one left' };
    const facts = [
      ['Survived', plural(day, 'day')],
      ['Closest call', low.hp < 100 ? `${Math.max(1, Math.round(low.hp))} health, on day ${low.day}` : 'Never touched'],
      ['Sponsors', gifts ? plural(gifts, 'gift') : 'No gifts'],
      ['Killed', kills.length ? listNames(kills.length > 8 ? [...kills.slice(0, 7), `${kills.length - 7} more`] : kills) : 'Nobody'],
      ['Allies', allies.length ? allies.slice(-3).map(({ name, end }) => `${name} (${fates[end] || 'still with you'})`).join(', ') : 'None'],
    ];
    const room = Math.max(0, Math.min(16, (540 - y - 96) / 3));
    facts.forEach(([name, value], i) => {
      const narrow = i < 3, x = narrow ? 130 : 480, at = y + (narrow ? i : i - 3) * (narrow ? 26 + room / 3 : 48);
      put(this.add.text(x, at, name, textStyle(15, false, UI.gold)));
      put(this.add.text(x + (narrow ? 104 : 62), at, value, { ...textStyle(15), lineSpacing: 1, wordWrap: { width: narrow ? 220 : 300 } }));
    });
  }
}

// The studio of the view you played in. If 3D can't start, it's the painted one.
function openStudio(scene, screen, cast) {
  if (is3D() && window.THREE) { try { return new Studio3D(scene, screen, cast); } catch (e) { console.error(e); } }
  return new Studio2D(scene, screen, cast);
}
