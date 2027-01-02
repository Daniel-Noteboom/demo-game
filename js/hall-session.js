// Your private session: at the end of a visit to the Training Centre everyone else leaves, and the Gamemakers watch you at one station of your choice. How well you
// do is your score for these Games, from 3 up, and from 7 there is one daring thing you can do for more. It uses the same drills as training does (js/hall-drills.js).
const SESSION = {
  LEAST: 3, BEST: 9, // what the station alone can bring
  DARES_FROM: 7, HIT: 11, PERFECT: 12, MISS: 5,
  SWAY: 44, SWAY_MS: 2600, // how far to each side the glass moves, and how long there and back takes
  CLOSE: [5, 15], // px off its middle that still breaks it, perfectly or at all
};
const scoreOf = (share) => SESSION.LEAST + Math.round((SESSION.BEST - SESSION.LEAST) * clamp(share, 0, 1));
// What a score means for you, in the arena and to the sponsors.
function meaningOf(score) {
  if (score <= 4) return 'The Careers will leave you for later. So will the sponsors.';
  if (score <= 6) return 'Nobody expects much of you, which has its uses.';
  if (score === 7) return 'Neither feared nor forgotten.';
  return score <= 9 ? 'Sponsors have noticed you. So have the Careers.' : 'Sponsors watch. So do the Careers.';
}

// The one daring thing: an arrow at the glass in the Head Gamemaker's hand.
DRILLED.glass = {
  says: 'One arrow. Shoot the glass out of the Head Gamemaker\'s hand', seconds: 20, moves: true, stands: true,
  begin(run) {
    const { hall: { crowd, arena, you } } = run;
    crowd.stand(you, { ...inHall([0, -105]), facing: -Math.PI / 2 });
    Object.assign(you, { weapon: 'bow', arrows: 1 });
    Object.assign(run, { off: Infinity, from: arena.time.now });
    arena.view.controls.face(-Math.PI / 2);
  },
  play(run) {
    const { arena, you } = run.hall, [arrow] = arena.arrowGroup.getChildren().filter(({ owner }) => owner === you);
    if (arrow) {
      arrow.body.checkCollision.none = true;
      run.shot = true;
      if (arrow.y > run.hall.glass.y) return false;
      run.off = Math.abs(arrow.x - run.hall.glass.x);
      arena.view.arrowLanded(arrow);
      arrow.destroy();
      if (run.off < SESSION.CLOSE[1]) SFX.ice(0.5); else SFX.thud(1, 0);
      return true;
    }
    return !!run.shot;
  },
  end({ hall: { you } }) { Object.assign(you, { weapon: null, arrows: 0 }); },
  share: ({ off }) => (off < SESSION.CLOSE[0] ? 1 : off < SESSION.CLOSE[1] ? 0.5 : 0),
};

// How it goes: you are asked in, show something at a station, and may dare one more.
class PrivateSession {
  constructor(hall) { Object.assign(this, { hall, score: null, dared: false }); }
  // At the door, or once your time is up, which is when they won't wait.
  static ask(hall, late) {
    hall.stop({
      title: 'The Gamemakers', says: `"${STAFF[late ? 'up' : 'ready']}"`, must: late,
      offers: [
        { tag: 'SHOW', color: '#ffd166', says: 'Go in, for a private session', gives: `You train at one station, and earn your score, from ${SESSION.LEAST} to ${SESSION.PERFECT}`, costs: 'You don\'t choose it yourself', act: () => { hall.close(); hall.session = new PrivateSession(hall); hall.session.begin(); } },
        { tag: 'SKIP', color: '#c3c8ba', says: 'Go without', gives: 'You choose your score before the Games, as always', costs: '', act: () => { hall.close(); hall.leave(); } },
      ],
    });
    hall.announce(late ? 'up' : 'ready');
  }
  begin() {
    const { hall } = this, { arena, crowd } = hall;
    crowd.dismiss();
    hall.left = Infinity;
    crowd.stand(hall.you, { ...inHall([0, 90]), facing: -Math.PI / 2 });
    arena.view.controls.face(-Math.PI / 2);
    arena.cameras.main.fadeIn(600, 0, 0, 0);
    Music.play('wary');
    hall.tell(`Seven faces look down at you.\n"${hall.announce('begin')}"`);
  }
  // What you do there, in words, or '' if you can't.
  offers(id) { return this.score === null ? `Show them: ${STATIONS[id].label.toLowerCase()}` : ''; }
  get status() { return this.score === null ? 'Show them one thing' : `Score  ${this.score}`; }
  live(share) { return scoreOf(share); }

  judged({ id, share, shot }) {
    const { hall } = this;
    if (id === 'glass') {
      if (!shot) return this.close('You lower the bow.', 'lowered');
      const hit = share === 1 ? SESSION.PERFECT : share ? SESSION.HIT : SESSION.MISS;
      this.score = hit;
      return share ? this.close('Glass everywhere, and not a sound.', 'hit') : this.close('The arrow goes into the wall, beside somebody\'s ear.', 'miss');
    }
    this.score = scoreOf(share);
    if (this.score < SESSION.DARES_FROM) return this.close(this.score <= 4 ? 'They have gone back to their dinner.' : 'A few of them write something down.', 'enough');
    hall.stop({
      title: 'The Gamemakers', aside: `Score  ${this.score}`, says: 'They nod, and go back to their dinner. The Head Gamemaker raises a glass.', must: true,
      offers: [
        { tag: 'DARE', color: '#ff8a6b', says: 'Shoot the glass out of that hand', gives: `One arrow. Hit it for ${SESSION.HIT}, or ${SESSION.PERFECT} through the middle`, costs: `Miss, and you get ${SESSION.MISS}`, act: () => { hall.close(); hall.practice = new Practice(hall, 'glass'); } },
        { tag: 'BOW', color: '#9fd68a', says: 'Bow, and leave', gives: `You keep your ${this.score}`, costs: '', act: () => this.end() },
      ],
    });
  }
  // What you see, and what the Head Gamemaker has to say.
  close(seen, line) {
    const says = `${seen} "${STAFF[line]}"`;
    this.hall.stop({ title: 'The Gamemakers', aside: `Score  ${this.score}`, says, must: true, offers: [{ tag: String(this.score), color: '#ffd166', says: 'Leave', gives: meaningOf(this.score).replace(/\.$/, ''), costs: '', act: () => this.end() }] });
    this.hall.announce(line);
  }
  end() { this.hall.close(); this.hall.leave(); }
}
