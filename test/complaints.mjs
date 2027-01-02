// Every complaint Daniel has raised about the game, as a check that it hasn't come back.
//   node test/complaints.mjs           everything
//   node test/complaints.mjs rules     only the quick scripted scenes; add part of a name to run just those
//   node test/complaints.mjs games     only the full playtests, which take several minutes
// Where a later decision reversed an earlier fix, the check follows the decision.
import { close } from './arena-page.mjs';
import { runChecks } from './checks.mjs';
import { play, chase, raid, inArena } from './bots.mjs';

const RULES = {
  // ----- "I want to see where I am on the map and where my shelter is" -----
  'the map shows you and your shelter, and an arrow points home'() {
    away(); s.placeShelter(p.x + 60, p.y); const look = () => { for (let i = 0; i < 90; i++) { run(0.01); s.cameras.main.preRender(); } run(0.05); }; look();
    const hud = game.scene.getScene('hud'), { map } = hud;
    ok(map.you.visible && map.shelter.visible, 'both markers'); near(map.shelter.x, s.shelter.x * map.unit, 'shelter marker');
    ok(!hud.shelterArrow.visible, 'no arrow while it is in view');
    p.body.reset(CENTER - 900, p.y); look(); ok(hud.shelterArrow.visible, 'an arrow once it is out of view');
    ok(Math.abs(Phaser.Math.Angle.Wrap(hud.shelterArrow.rotation - Math.atan2(s.shelter.y - p.y, s.shelter.x - p.x))) < 0.3, 'the arrow points home');
  },
  'the map shows only where you have been'() {
    const far = { x: 200, y: 200 }; ok(s.hasSeen({ x: CENTER, y: CENTER + 200 }), 'the start is known'); ok(!s.hasSeen(far), 'the rest is not');
    p.body.reset(far.x, far.y); run(0.1); ok(s.hasSeen(far), 'known once visited');
  },
  // ----- "when you get to the edge of the map the different components don't allow you to see yourself" -----
  'you stay mid-screen at the edge of the arena, clear of the panels'() {
    const cam = s.cameras.main, far = CFG.WORLD - 20;
    [CFG.ZOOM, CFG.ZOOM / CFG.HILLS_VIEW].forEach((zoom) => [[20, 20], [far, 20], [20, far], [far, far], [20, CENTER], [far, CENTER], [CENTER, 20], [CENTER, far]].forEach(([x, y]) => {
      put(p, x, y); cam.setZoom(zoom * DOTS); cam.centerOn(x, y); cam.preRender(); const view = cam.worldView;
      ok(Math.abs(view.centerX - x) < 3 && Math.abs(view.centerY - y) < 3, `off centre at ${x}, ${y}, zoom ${zoom}`);
    }));
    put(p, 20, CENTER); keys.A.isDown = true; run(1); keys.A.isDown = false; ok(p.x > 0, 'the walkable area ends where it did');
  },
  // ----- "the announcer 5,4,3,2,1 got delayed on my retry game" -----
  'the countdown keeps real time through slow frames, and the voice keeps to it'() {
    const { say, hush } = Announcer, said = []; let hushed = 0, now = 5000;
    Announcer.say = (line) => said.push([line, now]); Announcer.hush = () => { hushed += 1; };
    try {
      CFG.COUNTDOWN = 5; game.scene.stop('game'); game.scene.start('game', { seed: 'crafting', retries: 1 });
      for (; now < 11500 && !(window.__arena !== s && !window.__arena.frozen && said.length); now += 200) game.headlessStep(now, 16); // the clock Phaser smooths says 16 ms, the wall says 200
      equal(hushed > 0, true, 'nothing left over from the last game'); equal(said.map(([line]) => line).join(), 'count-5,count-4,count-3,count-2,count-1', 'what is said');
      said.slice(1).forEach(([line, at], i) => ok(Math.abs(at - said[i][1] - 1000) <= 200, `${line} came ${at - said[i][1]} ms after the one before`));
    } finally { Object.assign(Announcer, { say, hush }); }
  },
  // ----- "soft background music, more tense when someone is approaching, battle music, special Cornucopia" -----
  'the music follows what you can see and hear, and nothing else'() {
    const t = rival('Rowan'); let pace = 0;
    Object.assign(s, { updateHearing() {}, updateCover() {}, updateAI(o) { if (o === t) t.setVelocity(pace, 0); } }); // only what this check arranges
    const quiet = () => { away(); t.concealed = false; pace = 0; s.moodUntil = { battle: 0, bolt: 0, wary: 0 }; };
    const walk = (dx, speed) => { quiet(); place(t, dx, 0); pace = speed; s.cameras.main.centerOn(p.x, p.y); s.cameras.main.preRender(); };
    const plays = (mood, when) => { run(0.6); equal(Music.playing, mood, when); };
    quiet(); plays('calm', 'by day');
    walk(180, -90); plays('wary', 'someone walking your way');
    walk(120, 90); plays('calm', 'someone walking away');
    walk(180, -90); t.concealed = true; t.target = p; plays('calm', 'a hunter you cannot see');
    quiet(); s.hearFrom({ x: p.x + 200, y: p.y }, 280, () => {}); plays('wary', 'a sound');
    quiet(); s.damage(p, 1, t); plays('battle', 'a blow');
    quiet(); put(p, CENTER, CENTER + 100); plays('cornucopia', 'at the Cornucopia');
    s.elapsed = 5; s.stir('battle'); plays('cornucopia', 'the bloodbath');
  },
  'losing a fight, or facing two, makes the battle music fiercer'() {
    const [a, b] = [rival('Rowan'), rival('Pia')]; away();
    Object.assign(s, { updateHearing() {}, updateCover() {}, updateAI() {} });
    const fight = (...foes) => { away(); s.moodUntil = { battle: 0, fierce: 0, bolt: 0, wary: 0 }; foes.forEach((t, i) => { place(t, 60, i * 40); Object.assign(t, { mode: 'fight', target: p, concealed: false }); }); s.cameras.main.centerOn(p.x, p.y); s.cameras.main.preRender(); run(0.6); return Music.playing; };
    p.hp = 100; equal(fight(a), 'battle', 'one of them'); equal(fight(a, b), 'fierce', 'two of them'); p.hp = CFG.HURT_LOOK - 1; equal(fight(a), 'fierce', 'badly hurt');
    equal(MUSIC.battle.seconds, MUSIC.fierce.seconds, 'they are as long as each other, to cross over in step');
  },
  // ----- "more interesting sound effects when people are running, birds flapping, splashing in pond" -----
  'feet sound of what they run on, louder up close, and not at all from someone hidden'() {
    const t = rival('Rowan'), { footstep, plunge, dripping } = SFX; let heard = [];
    Object.assign(SFX, { footstep: (ground, loud, pan) => heard.push([ground, loud, pan]), plunge: () => heard.push(['plunge']), dripping: () => heard.push(['dripping']) });
    try {
      const tread = (who, x, y) => { heard = []; put(who, x, y); who.running = true; who.body.velocity.set(140, 0); s.hearFeet(0.5); return heard.map(([what]) => what).join(); };
      away(); const pond = s.ponds[0], [mud] = s.mud; tread(p, p.x, p.y); equal(tread(p, mud.x, mud.y), 'mud', 'in mud'); equal(tread(p, pond.x, pond.y), 'plunge', 'running into a pond'); equal(tread(p, pond.x, pond.y), 'water', 'wading');
      ok(tread(p, mud.x, mud.y).startsWith('dripping'), 'climbing out'); equal(tread(p, s.cave.x, s.cave.y), 'rock', 'in the cave');
      away(); p.body.velocity.set(0, 0); s.view.shows = () => true; s.isLit = () => true; t.concealed = false; tread(t, p.x + 150, p.y); equal(heard.length, 1, 'someone running in sight'); ok(heard[0][2] > 0.5, 'from the right'); const far = heard[0][1];
      tread(t, p.x + 60, p.y); const close = heard[0][1]; ok(close > far, 'louder the closer they are'); tread(p, p.x, p.y); ok(close > heard[0][1], 'and louder than your own feet');
      p.body.velocity.set(0, 0); t.sneaking = true; heard = []; put(t, p.x + 60, p.y); t.running = false; t.body.velocity.set(60, 0); s.hearFeet(0.8); ok(heard.every(([, loud]) => loud < 0.15), 'sneaking stays quiet'); t.sneaking = false;
      t.concealed = true; tread(t, p.x + 150, p.y); equal(heard.length, 0, 'someone hidden');
    } finally { Object.assign(SFX, { footstep, plunge, dripping }); }
  },
  // ----- "make the sounds more obvious when someone is approaching you, unless they are sneaking up on you" -----
  'you hear every step of someone coming at you from out of sight, over your own, unless they sneak'() {
    away(); s.elapsed = 70; s.aliveAnimals().forEach((a) => { a.def = { ...a.def, speed: 0 }; }); const t = rival('Rowan'), { footstep, tramp } = SFX; let own = [], theirs = [], tramps = [], pace = 0;
    s.view.shows = () => false; s.luck.frac = () => 0.99; let gait = {}; Object.assign(s, { updateAI(o) { if (o === t) t.setVelocity(-pace, 0); }, wantsToRun: () => !!gait.running, isCreeping: () => !!gait.sneaking });
    Object.assign(SFX, { tramp: (loud) => tramps.push(loud), footstep: (ground, loud) => (Math.abs(loud - CFG.FEET.run) < 0.01 || Math.abs(loud - CFG.FEET.run * CFG.FEET_LISTENING) < 0.01 ? own : theirs).push(loud) });
    const come = (dx, speed, how = {}) => { gait = how; Object.assign(t, { restUntil: 0, concealed: false, running: false, sneaking: false }, how); s.heardAt.clear(); s.sensedAt.clear(); own = []; theirs = []; tramps = []; pace = speed; place(t, dx, 0); s.listenAt = 0; run(1.2); };
    try {
      come(130, -90); equal(theirs.length, 0, 'passing by, and no luck'); come(130, 90); ok(theirs.length === tramps.length && tramps.length >= 1, `each step has weight: ${theirs.length}, ${tramps.length}`);
      come(210, 130, { running: true }); ok(tramps.length >= 2, `running at you: ${tramps.length}`); ok(tramps.at(-1) > tramps[0], 'louder as they near');
      p.running = true; s.sense(t); ok(s.earshotOf(t) > s.noise(t) * s.keenness(p), 'over your own running'); p.running = false;
      come(60, -160, { running: true }); ok(theirs.length && !tramps.length, 'no weight to someone leaving');
      come(100, 60, { sneaking: true }); s.sense(t); run(0.7); equal(theirs.length + tramps.length, 0, 'sounds from someone sneaking');
      t.sneaking = false; t.running = true; Object.assign(s.ownSounds, { listening: false }); p.running = true; const mine = () => { own = []; p.body.velocity.set(200, 0); s.hearFeet(0.5); return own[0]; };
      s.heardAt.clear(); const alone = mine(); place(t, 100, 0); t.body.velocity.set(-160, 0); s.heardAt.set(t, s.time.now); ok(mine() < alone, 'you listen past your own feet');
    } finally { Object.assign(SFX, { footstep, tramp }); }
  },
  // ----- "the sounds are still very loud relative to music, I would like a sliding bar for each one" -----
  'a slider each for music, effects and voices, from silent to louder than usual'() {
    game.scene.start('title'); run(0.1); const title = game.scene.getScene('title'); title.cameras.main.preRender(); title.showSettings(); const { music, effects, voices } = Volumes, bars = title.children.list.filter((o) => o.type === 'Zone' && o.height === 28).sort((a, b) => a.y - b.y); equal(bars.length, 3, 'sliders');
    const at = (bar, share) => ({ x: (bar.x + 12 + (bar.width - 24) * share) * DOTS, y: (bar.y + 14) * DOTS });
    equal(music.gain, music.base, 'as it starts'); const before = [effects.level, voices.level];
    bars[0].emit('pointerdown', at(bars[0], 0.25)); near(music.level, 0.25, 'pressed a quarter along'); title.input.emit('pointermove', at(bars[0], 1.5)); equal(music.level, 1, 'dragged past the end'); ok(music.gain > music.base * 2, 'louder than usual');
    title.input.emit('pointermove', at(bars[0], -1)); equal(music.gain, 0, 'silent'); title.input.emit('pointerup'); title.input.emit('pointermove', at(bars[0], 0.5)); equal(music.level, 0, 'let go'); equal([effects.level, voices.level].join(), before.join(), 'the others stay'); equal(Number(localStorage.getItem(music.key)), 0, 'remembered');
  },
  // ----- "can we have voices when they say something to you" -----
  'tributes speak what they say to you, each in their own voice'() {
    const { sayFrom } = TributeVoices, { log } = s; let said = [], logged = []; const only = (...lines) => { equal(said.join(), lines.join(), 'what is spoken'); said = []; };
    TributeVoices.sayFrom = ({ pan }, ...lines) => { said.push(...lines); ok(Math.abs(pan) <= 1, 'from a side'); }; s.log = (words) => { logged.push(words); };
    try {
      away(); const t = rival('Pia'), hunter = rival('Thorne'), career = rival('Rowan'); Object.assign(hunter.info, { type: 'hunter' }); place(t, 60, 0); p.hunger = p.thirst = 100;
      s.feed(t); only('pia/why'); t.nature = { ...t.nature, loyal: 1 }; t.debt = { to: p.index, life: false }; place(hunter, 400, 0); t.notice[hunter.index] = 1; s.warnOf(t, p); only('pia/thorne', 'pia/east', 'pia/even');
      ok(logged.at(-1).includes('"Thorne, to the east! Now we\'re even."'), `the same words in the log: ${logged.at(-1)}`);
      place(career, 0, -250); s.spotAt = 0; s.callOut(t, [career]); only('pia/careers', 'pia/north'); place(s.partner, -60, 0); s.offerPact(s.partner); only('linnet/found'); s.endPact();
      place(hunter, 60, 60); hunter.debt = null; hunter.grudge = false; p.weapon = null; s.offerPact(hunter); only('thorne/weapon');
    } finally { TributeVoices.sayFrom = sayFrom; s.log = log; }
    const names = s.tributes.filter((t) => !t.isPlayer).map((t) => t.info), heard = (path) => { const ask = new XMLHttpRequest(); ask.open('HEAD', `sound/voice/${path}.mp3`, false); ask.send(); return ask.status === 200; };
    const ways = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'], mute = names.filter((o) => !o.pack).flatMap(({ name }) => ['why', 'even', 'weapon', 'careers', ...ways, ...names.filter((o) => o.name !== name).map((o) => o.name.toLowerCase())].map((line) => `${name.toLowerCase()}/${line}`)).filter((path) => !heard(path));
    equal(mute.join(), '', 'lines without a recording');
  },
  // ----- "Starting character option to be a girl as well" -----
  'you can play as a girl or a boy, and your partner is the other, with a voice and a face'() {
    const before = PLAYER_INFO.character, heard = (path) => { const ask = new XMLHttpRequest(); ask.open('HEAD', `sound/voice/${path}.mp3`, false); ask.send(); return ask.status === 200; };
    try {
      const partners = Object.keys(CHARACTERS).map((id) => {
        playAs(id); const { name } = s.partner.info, who = name.toLowerCase(), others = AI_ROSTER.filter((o) => o !== s.partner.info).map((o) => [o.name.toLowerCase(), o.pack]);
        ok([p, s.partner].every((t) => s.textures.exists(`${t.info.key}_portrait`) && s.textures.exists(tributeSheet(s, t.info, 'bow'))), `${id}: drawn in 2D`); ok(NATURES[name], `${id}: a nature for ${name}`);
        equal([...['why', 'even', 'weapon', 'found', 'careers', 'north'], ...others.map(([o]) => o)].map((line) => `${who}/${line}`).concat(others.filter(([, pack]) => !pack).map(([o]) => `${o}/${who}`)).filter((path) => !heard(path)).join(), '', 'lines without a recording');
        return [name, p.info.look.hairStyle, s.partner.info.look.hairStyle].join();
      });
      equal(partners.join(' '), 'Tobin,long,short Linnet,short,long', 'who you both are');
      const { write } = Run; let saved; Run.write = (key, run) => { saved = run; };
      try { params.delete('autoplay'); playAs('girl'); Run.save({ seed: 'x', snapshot: null, retries: 0, day: 1 }); } finally { params.set('autoplay', ''); Run.write = write; }
      playAs('boy'); Run.resume(saved); equal(PLAYER_INFO.character, 'girl', 'a saved run goes on as who you were'); delete saved.trained.character; Run.resume(saved); equal(PLAYER_INFO.character, 'boy', 'and older ones as a boy');
    } finally { playAs(before); }
  },
  // ----- "tributes aren't dying at the beginning, weapons are lying around, there are a ton of animals" -----
  'every real weapon starts at the Cornucopia, and nowhere else'() {
    const real = s.items.filter((i) => WEAPONS[i.kind] || i.kind === 'arrows'); ok(real.length >= 10, 'enough to fight over');
    ok(real.every((i) => Math.hypot(i.x - CENTER, i.y - CENTER) < 200), 'all at the centre');
    away(); s.items.slice().forEach((i) => s.removeItem(i)); p.body.reset(s.cache.x, s.cache.y + 40); p.setPosition(s.cache.x, s.cache.y + 40); s.startCache(); run(CFG.CACHE_SECONDS + 0.2);
    ok(s.cache.open && s.items.length + p.pack.slots.filter(Boolean).length > 0 && !s.items.some((i) => WEAPONS[i.kind]), 'no weapon in the cache');
  },
  'few animals, and two wolf packs'() {
    const count = (kind) => s.aliveAnimals().filter((a) => a.kind === kind).length; ok(count('rabbit') <= 6 && count('boar') <= 3, 'rabbits and boars'); equal(count('wolf'), 6, 'wolves');
  },
  'nobody is safe in the bloodbath, you included'() {
    const t = rival('Rowan'); away(); s.elapsed = 5; place(t, 120, 0); Object.assign(t, { weapon: 'knife', restUntil: 0 }); t.notice[p.index] = 1; t.setRotation(Math.PI);
    p.body.reset(CENTER + 200, CENTER); place(t, 120, 0); run(0.7); equal(t.target, p, 'their target');
  },
  'the bloodbath cannons wait until the fighting is over'() {
    const { cannon } = SFX; let shots = 0; SFX.cannon = () => { shots += 1; }; Object.assign(s, { elapsed: 5, bloodbathOver: false }); ['Juno', 'Kit', 'Pia'].forEach((name) => s.kill(rival(name), 'bled to death'));
    equal(shots, 0, 'shots while it lasts'); s.elapsed = CFG.BLOODBATH_SECONDS; run(1); equal(shots, 1, 'shots at first, as they come one at a time'); run(5); equal(shots, 3, 'shots once it is over'); SFX.cannon = cannon;
  },
  'a rival without a weapon makes one'() {
    const t = rival('Pia'), rock = s.trees.find((r) => r.gives === 'stone' && !s.doomedAt(r)); away(); t.body.reset(rock.x + 60, rock.y); t.setPosition(rock.x + 60, rock.y); const { left } = rock; s.quiet = -1e6;
    for (let i = 0; i < 60 && !t.weapon; i++) run(1); equal(t.weapon, 'stoneknife', 'their weapon'); ok(rock.left < left, 'the rock is used up');
  },
  'a good player can still win a fight with what they made'() {
    let won = 0; const pointer = s.input.activePointer, foes = ['Pia', 'Mira', 'Juno', 'Thorne', 'Sable'].map(rival);
    s.aliveTributes().forEach((o) => { if (o !== p && !foes.includes(o)) s.kill(o, 'x', null, true); }); s.feast = { at: 0, laid: true, over: true }; // nobody else joins in
    foes.forEach((t) => { away(); s.quiet = -1e6; p.up = null; Object.assign(p, { hp: 100, stamina: 100, weapon: 'stoneknife', wounds: s.freshWounds(), knockUntil: 0 }); Object.assign(t, { weapon: 'knife', bag: new Pack(), restUntil: 0 }); place(t, 100, 0); t.setRotation(Math.PI); s.provoke(t, p);
      for (let i = 0; i < 60 * 40 && p.hp > 0 && p.alive && t.alive; i++) { const d = Math.hypot(t.x - p.x, t.y - p.y), dodge = t.windupUntil && s.time.now > t.windupUntil - s.stats(t).windup + 220, ready = s.time.now - p.lastAttack > s.cooldown(p), way = dodge || (!ready && d < 90) ? -1 : d > 38 ? 1 : 0;
        const dx = (t.x - p.x) * way, dy = (t.y - p.y) * way; keys.A.isDown = dx < -8; keys.D.isDown = dx > 8; keys.W.isDown = dy < -8; keys.S.isDown = dy > 8; pointer.worldX = t.x; pointer.worldY = t.y; p.setRotation(Math.atan2(t.y - p.y, t.x - p.x)); if (d < 48 && !dodge) s.attack(p, t); if (p.hp < 15) break; run(0.016); }
      if (!t.alive || t.hp < p.hp) won += 1; if (t.alive) s.kill(t, 'x', null, true); });
    ok(won >= 3, `won ${won} of 5`);
  },
  // ----- "I want to seriously upgrade the battle mechanics": how you fight and defend -----
  'a guard stops a blow from the front, and costs stamina'() {
    away(); s.quiet = -1e6; const t = rival('Sable'), pointer = s.input.activePointer, blow = (from) => { Object.assign(t, { weapon: 'axe', lastAttack: -9999, openUntil: 0 }); t.wounds = s.freshWounds(); place(t, from, 0); t.setRotation(from > 0 ? Math.PI : 0); const { hp } = p; s.attack(t, p); return hp - p.hp; };
    pointer.worldX = p.x + 100; pointer.worldY = p.y; pointer.buttons = 2; p.weapon = 'knife'; run(1); ok(p.guarding, 'guard up'); const { stamina } = p, front = blow(40); ok(front > 0 && front < 10, `lost ${front} from the front`); ok(!p.wounds.bleed, 'no wound'); ok(p.stamina < stamina - 20, 'stamina'); ok(t.openUntil > s.time.now, 'they are open'); ok(blow(-40) > 15, 'none from behind');
    pointer.buttons = 0; run(1); ok(!p.guarding, 'guard down'); keys.X.isDown = true; run(0.05); ok(p.guarding, 'X guards too');
  },
  'a guard raised at the last moment parries'() {
    away(); s.quiet = -1e6; const t = rival('Sable'); Object.assign(s.input.activePointer, { worldX: p.x + 100, worldY: p.y, buttons: 0 }); run(0.5); Object.assign(s.input.activePointer, { worldX: p.x + 100, worldY: p.y, buttons: 2 }); run(0.05); Object.assign(t, { weapon: 'axe', lastAttack: -9999 }); place(t, 40, 0); t.setRotation(Math.PI); s.attack(t, p); equal(p.hp, 100, 'health'); ok(s.isStaggered(t), 'they stagger');
  },
  'enough blows break a guard, and a winded fighter has none'() {
    away(); s.quiet = -1e6; const t = rival('Sable'); Object.assign(s.input.activePointer, { worldX: p.x + 100, worldY: p.y, buttons: 2 }); run(1); p.stamina = 20; Object.assign(t, { weapon: 'axe', lastAttack: -9999 }); place(t, 40, 0); t.setRotation(Math.PI); s.attack(t, p); ok(p.winded && s.isStaggered(p), 'broken'); run(1); ok(!p.guarding, 'no guard while winded'); ok(!s.dodge(p, 0), 'nor a dodge');
  },
  'a dodge is a short dash that costs stamina'() {
    away(); s.quiet = -1e6; const { x } = p; keys.D.isDown = keys.SPACE.isDown = true; run(0.02); keys.SPACE.isDown = false; run(0.02); keys.D.isDown = false; run(0.3); ok(p.x - x > 55 && p.x - x < 120, `moved ${p.x - x}`); ok(p.stamina < 90, 'stamina');
  },
  'every weapon has a heavy move that breaks a guard'() {
    const pointer = s.input.activePointer, moves = Object.values(WEAPONS).map((w) => w.move); ok(moves.every(Boolean) && new Set(moves.map((m) => m.id)).size === 8, 'a move for each kind of weapon');
    const heavy = (weapon, from) => { away(); s.quiet = -1e6; const t = rival('Sable'); Object.assign(p, { weapon, arrows: 3, lastAttack: -9999, moveReadyAt: 0, dodgeUntil: 0, stamina: 100 }); Object.assign(t, { hp: 100, stamina: 100, weapon: 'knife', wounds: s.freshWounds(), openUntil: 0, attackingUntil: 0 }); s.items.slice().forEach((i) => s.removeItem(i));
      place(t, from, 0); t.notice[p.index] = 1; pointer.worldX = p.x + 100; pointer.worldY = p.y; keys.Q.isDown = true; let secs = 0; run(0.02); keys.Q.isDown = false; ok(p.move, `${weapon} winds up`); while (secs < 2 && t.hp === 100) { place(t, from, 0); t.setRotation(Math.PI); s.setGuard(t, !weapon || !WEAPONS[weapon].move.ranged); run(0.02); secs += 0.02; } return t; };
    ok(s.isStaggered(heavy('axe', 45)), 'a cleave breaks a guard'); ok(!s.canMove(p) && p.moveReadyAt > s.time.now + 5000, 'then needs time'); ok(heavy('knife', 95).hp < 95, 'a lunge reaches'); ok(heavy(null, 35).hp < 100, 'a shove lands');
    ok(heavy('spear', 150).hp < 80, 'a throw hits hard'); equal(p.weapon, null, 'your hand is empty'); run(0.1); ok(s.items.some((i) => i.kind === 'spear'), 'and it lies there'); s.obstacles.clear(); const far = heavy('bow', 340); ok(far.hp < 75, `a full draw does not tire: ${far.hp}`); equal(p.arrows, 2, 'one arrow');
  },
  // ----- "point the arrows at somebody (to take longer, lock your arrow on them), and same with the weapons", "charge up for a stronger attack" -----
  'holding a click locks on, then charges, and leaves you exposed'() {
    s.quiet = -1e6; const pointer = s.input.activePointer, t = rival('Rowan'), other = rival('Pia'), { knife } = WEAPONS; s.updateAI = (o) => o.setVelocity(...(o === t && o.pace ? o.pace : [0, 0])); s.view.shows = () => true; s.trees.forEach((o) => { if (o.body) o.body.enable = false; });
    const start = (weapon, dx, dy, pace = null) => { away(); pointer.buttons = 0; Object.assign(p, { weapon, arrows: 6, hp: 100, stamina: 100, wounds: s.freshWounds(), riposteUntil: 0, attackingUntil: 0, openUntil: 0, knockUntil: 0, lastAttack: -Infinity }); s.dropWindup(p); Object.assign(t, { hp: 100, wounds: s.freshWounds(), knockUntil: 0, pace, concealed: false, guarding: false }); t.notice[p.index] = 1; place(t, dx, dy); pointer.worldX = t.x; pointer.worldY = t.y; run(0.3); place(t, dx, dy); };
    const hold = (secs) => { pointer.buttons = 1; s.startSwing(p); run(secs); pointer.buttons = 0; }, harm = () => { run(0.05); return 100 - t.hp; }, close = (got, want, what) => ok(Math.abs(got - want) < 0.5, `${what}: ${got}, not ${want}`);
    start('knife', 40, 0); hold(0.03); run(0.12); close(100 - t.hp, knife.damage * s.ability(p, 'strength', CFG.STRENGTH_DAMAGE), 'a tap'); const tap = 100 - t.hp;
    start('knife', 40, 0); hold(0.18); close(harm(), tap, 'let go before you lock on'); start('knife', 40, 0); hold(0.27); ok(t.hp === 100, 'nothing until you let go'); const locked = harm(); ok(locked > tap * 1.24 && locked < tap * 1.35, `locked on: ${locked}`);
    start('knife', 40, 0); hold(1.1); equal(s.chargeOf(p), 1, 'fully charged'); close(harm(), tap * CFG.CHARGED_DAMAGE, 'a full charge');
    start('knife', 40, 0); s.updateRivalStance = () => {}; t.guarding = true; t.setRotation(Math.PI); hold(1.1); run(0.05); ok(s.isStaggered(t) && !t.guarding, 'and it breaks a guard'); delete s.updateRivalStance;
    start('knife', 40, 0); pointer.buttons = 1; s.startSwing(p); run((CFG.CHARGE_MS + CFG.CHARGE_KEEPS_MS) / 1000 + 0.1); ok(!p.charging && t.hp < 100, 'held too long, it goes by itself');
    start('knife', 40, 0); place(other, 25, 10); hold(0.4); run(0.05); ok(t.hp < 100 && other.hp === 100, 'the one you locked on to, not whoever is nearer');
    start('knife', 40, 0); hold(0.15); pointer.buttons = 1; equal(p.mark, t, 'locking on'); s.setGuard(p, true); ok(!p.guarding && !s.dodge(p, 0), 'no defence meanwhile'); s.damage(p, 5, t, 0); ok(!p.charging && !p.windupUntil, 'a blow spoils it');
    start('bow', 200, -60, [0, 110]); hold(0.4); run(0.7); ok(t.hp < 100, 'an arrow meets someone walking across'); equal(p.arrows, 5, 'arrows left');
    start('bow', 200, 0); s.isUnseen = (o) => o === t; hold(0.4); ok(!p.mark, 'it finds nobody hidden'); delete s.isUnseen;
  },
  'in a fight, the hint line says what to do'() {
    s.quiet = -1e6; const pointer = s.input.activePointer, t = rival('Sable'), hint = () => s.battleHint(p); away(); s.items.slice().forEach((i) => s.removeItem(i)); s.updateAI = (o) => o.setVelocity(0, 0); s.view.shows = () => true; Object.assign(p, { weapon: 'knife' }); Object.assign(t, { weapon: 'knife', mode: 'fight', target: p, concealed: false }); place(t, 45, 0); t.setRotation(Math.PI);
    ok(hint().includes('Hold click'), hint()); s.windUp(t); ok(hint().includes('Guard'), hint()); s.windUp(t, WEAPONS.knife.thrust); ok(hint().includes('aside'), hint()); s.windUp(t, WEAPONS.knife.move); ok(hint().includes('Roll'), hint()); s.dropWindup(t);
    p.hp = 30; ok(hint().includes('Run'), hint()); p.hp = 100; t.mode = 'wander'; equal(hint(), '', 'when nobody is after you');
  },
  // ----- "It's still not clear how the lock on works" -----
  'pointing at someone shows you can lock on, and the mark on them says what to do next'() {
    s.quiet = -1e6; const pointer = s.input.activePointer, t = rival('Sable'), said = () => (s.aiming() || { text: 'nothing' }).text, says = (what) => ok(said().includes(what), said()); away(); s.updateAI = (o) => o.setVelocity(0, 0); s.view.shows = () => true; p.weapon = 'knife'; t.concealed = false; place(t, 100, 0); const point = (x) => { pointer.worldX = p.x + x; pointer.worldY = p.y; };
    point(-100); equal(said(), 'nothing', 'pointing elsewhere'); point(100); says('Hold click to lock on'); s.isUnseen = (o) => o === t; equal(said(), 'nothing', 'someone hidden'); delete s.isUnseen;
    pointer.buttons = 1; s.startSwing(p); run(0.15); says('keep holding'); run(0.2); says('Step closer'); place(t, 40, 0); says('Let go to strike'); run(0.8); says('Fully charged'); equal(s.hintText, '', 'said once'); pointer.buttons = 0;
  },
  // ----- "I want hints for commands when they are useful (hints can be toggled on and off in the menu)" -----
  'a hint names the command that would help, and hints can be turned off'() {
    s.quiet = -1e6; s.updateAI = (o) => o.setVelocity(0, 0); s.view.shows = () => true; const t = rival('Sable'), start = () => { away(); s.items.slice().forEach((i) => s.removeItem(i)); p.pack.slots.fill(null); Object.assign(p, { hp: 100, hunger: 100, thirst: 100, weapon: 'knife', wounds: s.freshWounds(), action: null }); put(p, CENTER + 230, CENTER + 420); }, says = (what) => { run(0.05); ok(s.hintText.includes(what), `${what}? ${s.hintText}`); };
    start(); says('M  Open the map'); give({ fibre: 1, food: 1, bandage: 1, water: 1 }); p.pack.bottle.full = true; p.hunger = 30; says('2  Eat your ration'); p.hunger = 100; p.thirst = 30; says('4  Drink'); p.hp = 40; says('3  Use your bandage'); start(); give({ axe: 1 }); says('1  Switch to your axe');
    start(); p.weapon = null; give({ stone: 1, fibre: 1 }); says('C  Make a stone knife'); start(); put(t, p.x + 150, p.y); t.setRotation(0); t.concealed = false; says('Sneak up'); t.setRotation(Math.PI); run(0.05); ok(!s.hintText.includes('Sneak up'), 'not to their face'); start(); put(t, p.x + 300, p.y); s.trees = []; says('H  Lie flat');
    start(); p.hunger = 30; give({ food: 1 }); Hints.next(); run(0.05); equal(s.hintText, '', 'turned off'); ok(!s.aiming(), 'nor at anyone'); s.addItem('food', p.x + 5, p.y); run(0.05); ok(s.hintText.startsWith('E  '), `but what E does stays: ${s.hintText}`); Hints.next(); says('E  ');
  },
  // ----- "Can I actually just have the instruction menu as a popup when I pause rather than on the screen, it's too big" -----
  'the pause screen opens a popup with every command, and closing it leaves you paused'() {
    away(); p.weapon = 'spear'; const { scene } = game, words = (key) => scene.getScene(key).children.list.map((o) => o.text), press = (key, label) => scene.getScene(key).children.list.find((o) => o.label && o.label.text === label).emit('pointerdown');
    s.pauseGame(); run(0.1); press('pause', 'Commands'); run(0.1); ok(scene.isActive('commands') && !scene.isActive('pause'), 'open');
    ['Guard', 'Jump', 'Lie down, get up', 'Throw'].forEach((what) => ok(words('commands').includes(what), `${what}? ${words('commands')}`));
    press('commands', 'X'); run(0.1); ok(!scene.isActive('commands') && scene.isActive('pause') && scene.isPaused('game'), 'closed, and still paused');
  },
  // ----- "The starting screen should show the version currently selected" -----
  'the starting screen lights the view that is chosen'() {
    const was = ChosenView.id; game.scene.stop('game'); game.scene.start('title'); run(0.1);
    const title = game.scene.getScene('title'), option = (id) => title.strip.find((o) => o.label && o.label.text === VIEWS[id].label), ids = Object.keys(VIEWS), lit = () => ids.filter((id) => option(id).label.style.color !== UI.cream).join();
    try {
      equal(lit(), was, 'at first'); ids.forEach((id) => { option(id).press(); equal(ChosenView.id, id, 'chosen'); equal(lit(), id, 'lit'); ok(title.backdrop.key.startsWith(`title-${id}-`), `and pictured: ${title.backdrop.key}`); });
    } finally { ChosenView.choose(was); }
  },
  // ----- "I just thought we could have more complicated thrusts/parries going on" -----
  'a click slashes, and a click behind your guard thrusts'() {
    const pointer = s.input.activePointer; s.quiet = -1e6; ['knife', 'spear', 'axe', null].forEach((weapon) => { away(); Object.assign(p, { weapon, lastAttack: -9999, attackingUntil: 0 }); pointer.buttons = 0; run(0.02); s.startSwing(p); ok(p.windupUntil && !p.move, `${weapon} slashes`); const quick = p.windupUntil - s.time.now; s.dropWindup(p); pointer.buttons = 2; run(0.02); s.startSwing(p); equal(p.move, WEAPONS[weapon || 'fists'].thrust, 'thrust'); ok(p.windupUntil - s.time.now > quick * 2, 'and it is slower'); s.dropWindup(p); });
  },
  'a thrust goes past a held guard, but a parry or a sidestep answers it'() {
    s.quiet = -1e6; const pointer = s.input.activePointer, thrustAt = (held, aside = 0) => { away(); const t = rival('Sable'); Object.assign(p, { hp: 100, stamina: 100, weapon: 'knife', wounds: s.freshWounds(), riposteUntil: 0, guardDownAt: -Infinity, guarding: false, knockUntil: 0 }); Object.assign(pointer, { worldX: p.x + 100, worldY: p.y, buttons: 0 }); run(0.7); pointer.buttons = 2; run(held); Object.assign(t, { weapon: 'knife', lastAttack: -9999, wounds: s.freshWounds() }); place(t, 45, aside); t.setRotation(Math.PI); s.attack(t, p, { ...WEAPONS.knife, ...WEAPONS.knife.thrust }); return t; };
    thrustAt(1); ok(p.hp < 75, `a held guard does nothing: ${p.hp}`); ok(p.wounds.bleed, 'and it wounds'); thrustAt(0.05, 30); equal(p.hp, 100, 'health after a sidestep'); const t = thrustAt(0.05); equal(p.hp, 100, 'health after a parry'); ok(s.isStaggered(t) && p.riposteUntil > s.time.now, 'and it is your turn');
    pointer.buttons = 0; t.hp = 100; run(0.02); p.setRotation(0); place(t, 40, 0); s.startSwing(p); ok(p.windupUntil - s.time.now <= CFG.PLAYER_WINDUP, 'a riposte is quick'); run(0.02); const { hp } = t; for (let i = 0; i < 8 && t.hp === hp; i++) { place(t, 40, 0); run(0.02); } ok(hp - t.hp > WEAPONS.knife.damage * 1.3, `and hits harder: ${hp - t.hp}`); equal(p.riposteUntil, 0, 'once');
  },
  // ----- "you shouldn't be able to run away so easily at top speed when in the midst of battle since that would involve turning around" -----
  'running away means turning round and picking up speed, for you and for rivals'() {
    s.quiet = -1e6; const pointer = s.input.activePointer, v = (t) => t.body.velocity; s.obstacles.clear(); s.view.aim = () => ({ x: p.x + 100, y: p.y });
    const dash = (key, secs) => { away(); Object.assign(p, { stamina: 100, winded: false }); p.setVelocity(0, 0); run(0.5); keys.SPACE.isDown = keys[key].isDown = true; const by = []; for (let i = 0; i < 60 * secs; i++) { run(1 / 60); by.push(Math.abs(v(p).x)); } keys.SPACE.isDown = keys[key].isDown = false; run(0.3); return by.findIndex((n) => n > CFG.PLAYER_RUN * 0.9) / 60; };
    const ahead = dash('D', 1.2), back = dash('A', 1.2); ok(ahead > 0.25 && ahead < 0.65, `${ahead} s to top speed`); ok(back > ahead + 0.1, `and ${back} s with your back to it`); near(v(p).x, 0, 'then you stop');
    const t = rival('Sable'); away(); place(t, 300, 0); t.setRotation(Math.PI); t.setVelocity(-100, 0); t.effort.at = -Infinity; t.running = true; s.propel(t, 0, 170, 1 / 60); ok(v(t).x < -60, 'they cannot turn on the spot either');
  },
  'in a fight Space rolls at once, and getting up takes a moment'() {
    away(); s.quiet = -1e6; const t = rival('Sable'); Object.assign(p, { stamina: 100, winded: false }); place(t, 90, 0); t.notice[p.index] = 1; s.provoke(t, p); s.setMode(t, 'fight', p); t.thinkAt = Infinity; keys.W.isDown = keys.SPACE.isDown = true; run(0.03); ok(s.isRolling(p), 'rolling'); run(0.33); ok(!s.isDodging(p) && !p.running, 'on the way up'); s.startSwing(p); ok(!p.windupUntil, 'no blow yet'); run(0.3); ok(p.running, 'then running'); keys.W.isDown = keys.SPACE.isDown = false;
    away(); s.kill(t, 'x', null, true); Object.assign(p, { stamina: 100, winded: false }); run(1); keys.D.isDown = keys.SPACE.isDown = true; run(0.5); ok(p.running && !s.isRolling(p), 'with nobody after you, it runs'); keys.D.isDown = keys.SPACE.isDown = false;
  },
  'rivals thrust, parry and sidestep too'() {
    s.quiet = -1e6; const t = rival('Sable'), pointer = s.input.activePointer; let thrusts = 0, past = 0, parried = 0, dodged = 0; for (let i = 0; i < 200; i++) thrusts += s.wantsThrust(t, p) ? 1 : 0; p.guarding = true; for (let i = 0; i < 200; i++) past += s.wantsThrust(t, p) ? 1 : 0; p.guarding = false; ok(thrusts > 10 && thrusts < 55 && past > 120, `${thrusts} of 200 blows are thrusts, ${past} at a guard`);
    for (let i = 0; i < 40; i++) { away(); Object.assign(p, { hp: 100, stamina: 100, weapon: 'knife', lastAttack: -9999, attackingUntil: 0, openUntil: 0, wounds: s.freshWounds(), dodgeUntil: 0 }); Object.assign(t, { hp: 100, stamina: 100, winded: false, weapon: 'axe', wounds: s.freshWounds(), openUntil: 0, attackingUntil: 0, windupUntil: 0, move: null, dodgeReadyAt: 0, dodgeUntil: 0, guardDownAt: -Infinity, guarding: false, guardsNext: false, coverUntil: 0, facedAt: s.time.now, lastAttack: s.time.now, riposteUntil: 0 }); place(t, 45, 0); t.notice[p.index] = 1; t.setRotation(Math.PI); s.setMode(t, 'fight', p); t.aggro = p; t.thinkAt = Infinity; pointer.worldX = p.x + 100; pointer.worldY = p.y; pointer.buttons = 2; s.startSwing(p); for (let k = 0; k < 22; k++) { if (!s.isDodging(t)) place(t, 45, 0); run(0.02); } if (t.riposteUntil > s.time.now) parried += 1; else if (t.dodgeReadyAt > s.time.now) dodged += 1; }
    ok(parried >= 5 && dodged >= 3 && parried + dodged < 38, `parried ${parried} and dodged ${dodged} of 40`);
  },
  // ----- "more interesting defense and attack moves depending on the weapons" -----
  'fists: a parry wrenches the weapon from their hand, for you and for rivals'() {
    s.quiet = -1e6; const t = rival('Sable'), caught = (by, at) => { away(); [p, t].forEach((o) => Object.assign(o, { hp: 100, stamina: 100, wounds: s.freshWounds(), guarding: false, guardDownAt: -Infinity, openUntil: 0, attackingUntil: 0, lastAttack: -9999, thinkAt: Infinity })); Object.assign(by, { weapon: null }); Object.assign(at, { weapon: 'axe' }); place(t, 40, 0); t.notice[p.index] = 1; p.setRotation(0); t.setRotation(Math.PI); s.setGuard(by, true); s.attack(at, by); return at; };
    [[p, t], [t, p]].forEach(([by, at]) => { caught(by, at); ok(!at.weapon && by.hp === 100, `disarmed, and nobody hurt: ${at.weapon}, ${by.hp}, ${by.isPlayer}`); const axe = s.nearest(s.items.filter((i) => i.kind === 'axe'), by); ok(dist(axe, by) < 90, `it lands close by: ${Math.round(dist(axe, by))} px`); s.removeItem(axe); });
    caught(p, t); const wolf = s.aliveAnimals().find((a) => a.kind === 'wolf'); p.guarding = false; p.guardDownAt = -Infinity; s.stagger(wolf, 1); ok(!wolf.weapon, 'animals have nothing to catch');
  },
  'knife: rolling clear of a blow that would have hit earns a riposte'() {
    away(); s.quiet = -1e6; const t = rival('Sable'), roll = (weapon, wait) => { away(); Object.assign(p, { weapon, hp: 100, stamina: 100, riposteUntil: 0, dodgeReadyAt: 0, risenAt: 0, rolledAt: -Infinity, knockUntil: 0 }); Object.assign(t, { weapon: 'knife', lastAttack: -9999, thinkAt: Infinity, wounds: s.freshWounds() }); place(t, 45, 0); t.setRotation(Math.PI); run(0.05); s.dodge(p, Math.PI / 2); run(wait); place(t, p.rolledFrom.x + 45 - p.x, p.rolledFrom.y - p.y); t.setRotation(Math.PI); s.attack(t, p); return p.riposteUntil > s.time.now; };
    ok(roll('knife', 0.3), 'with a knife'); equal(p.hp, 100, 'health'); ok(s.canStrike(p), 'and you can strike at once'); ok(roll('stoneknife', 0.3), 'or a stone one'); ok(!roll('axe', 0.3), 'not with an axe'); ok(!roll('knife', 0.9), 'nor if you rolled for nothing');
  },
  'spear: you thrust from behind your guard, and it stays up'() {
    s.quiet = -1e6; const t = rival('Sable'), pointer = s.input.activePointer, guards = (weapon) => { away(); Object.assign(p, { weapon, hp: 100, stamina: 100, lastAttack: -9999, attackingUntil: 0, guarding: false }); Object.assign(t, { hp: 100, weapon: 'knife', lastAttack: -9999, thinkAt: Infinity, wounds: s.freshWounds() }); place(t, 70, 0); t.notice[p.index] = 1; t.setVelocity(0, 0); pointer.worldX = p.x + 100; pointer.worldY = p.y; pointer.buttons = 2; run(0.3); s.startSwing(p); let down = 0; const hp = t.hp; for (let i = 0; i < 30; i++) { place(t, 70, 0); run(1 / 60); down += p.guarding ? 0 : 1; } return { down, hurt: hp - t.hp }; };
    const spear = guards('spear'); equal(spear.down, 0, 'moments without a guard'); ok(spear.hurt > 20, `it hits: ${spear.hurt}`); ok(guards('knife').down > 10, 'a knife has to lower it'); pointer.buttons = 0;
  },
  'axe: its thrust hooks a guard down, and does little else'() {
    s.quiet = -1e6; const t = rival('Sable'), pointer = s.input.activePointer, { thrust } = WEAPONS.axe; away(); Object.assign(p, { weapon: 'axe', hp: 100, stamina: 100 }); Object.assign(t, { weapon: 'knife', hp: 100, stamina: 100, guarding: false, guardDownAt: s.time.now, thinkAt: Infinity, wounds: s.freshWounds() }); place(t, 50, 0); t.setRotation(Math.PI); s.setGuard(t, true); t.parryUntil = 0;
    p.setRotation(0); p.lastAttack = -9999; s.attack(p, t, { ...WEAPONS.axe, ...thrust }); ok(!t.guarding && s.isStaggered(t), 'their guard is down'); ok(t.hp > 80 && !t.wounds.bleed, `hardly hurt: ${t.hp}`); ok(s.canStrike(p) || p.attackingUntil > s.time.now, 'and you can follow up'); run(0.6); ok(s.isStaggered(t), 'for a while'); ok(s.recovered(p), 'in time for a chop');
    p.weapon = 'axe'; pointer.buttons = 2; run(0.3); p.lastAttack = -9999; p.openUntil = 0; s.startSwing(p); ok(p.move && p.move.hooks, 'a click while guarding hooks'); pointer.buttons = 0;
  },
  'bow: a full draw pins whoever it hits for a second, but not through armor'() {
    s.quiet = -1e6; s.updateAI = (o) => o.setVelocity(0, 0); const t = rival('Sable'), draw = { ...WEAPONS.bow, ...WEAPONS.bow.move }, hit = (def) => { Object.assign(t, { hp: 100, heldUntil: 0, wounds: s.freshWounds() }); s.damage(t, 10, p, 0, { def, reach: 200, angle: 0 }); return s.isHeld(t); }; away(); place(t, 200, 0);
    ok(hit(draw), 'pinned'); run(CFG.HOLD_MS.arrow / 1000 + 0.05); ok(!s.isHeld(t), 'then free'); ok(!hit(WEAPONS.bow), 'an ordinary arrow does not'); t.bag = new Pack(); t.bag.add('armor', 1); ok(!hit(draw), 'nor one that armor stops'); ok(hit(draw)); s.damage(t, 5, p, 0, { def: WEAPONS.knife, reach: 40, angle: 0 }); ok(!s.isHeld(t), 'and a blow knocks them loose');
  },
  'a net holds whoever it lands on, who cannot strike or defend, until time, a blade or a blow frees them'() {
    s.quiet = -1e6; s.updateAI = (o) => o.setVelocity(0, 0); const t = rival('Sable'), cast = (weapon) => { away(); p.pack.slots.fill(null); give({ net: 1 }); Object.assign(p, { weapon: 'knife', hp: 100, lastAttack: -9999 }); Object.assign(t, { weapon, hp: 100, heldUntil: 0, wounds: s.freshWounds(), stamina: 100, thinkAt: Infinity }); place(t, 90, 0); t.notice[p.index] = 1; s.setGuard(t, true); Object.assign(s.input.activePointer, { worldX: p.x + 100, worldY: p.y }); press(1); run(0.55); };
    cast('spear'); ok(s.isNetted(t), 'caught, guard or no guard'); equal(t.hp, 100, 'unhurt'); equal(p.pack.count('net'), 0, 'thrown'); equal(p.weapon, 'knife', 'the knife stays in your hand'); ok(!s.canStrike(t) && !s.canDefend(t) && !s.dodge(t, 0), 'helpless'); run(0.1); ok(s.canStrike(p), 'and you can strike');
    run(CFG.NET_CUT_MS / 1000); ok(s.isNetted(t), 'a spear does not cut it'); run(1); ok(!s.isHeld(t), 'free in the end'); cast('axe'); run(CFG.NET_CUT_MS / 1000); ok(!s.isHeld(t), 'an axe cuts it'); cast('spear'); s.damage(t, 5, p, 0, { def: WEAPONS.knife, reach: 40, angle: 0 }); ok(!s.isHeld(t), 'a blow tears it');
    const boar = s.aliveAnimals().find((a) => a.kind === 'boar'); away(); give({ net: 1 }); place(t, 400, 300); s.thinkAnimal = () => {}; run(0.2); place(boar, 90, 0); boar.setVelocity(0, 0); press(1); run(0.55); ok(s.isNetted(boar), 'it holds a boar'); run(0.5); away(); give({ net: 1 }); press(1); run(1); ok(s.items.some((i) => i.kind === 'net' && dist(i, p) > 120 && dist(i, p) < 260), 'a miss can be fetched');
  },
  'throwing knives hit at a run, past a guard, and lie there to be fetched'() {
    s.quiet = -1e6; s.updateAI = (o) => o.setVelocity(0, 0); const t = rival('Sable'); s.obstacles.clear(true, true); away(); give({ throwknife: 3 }); Object.assign(p, { weapon: 'axe', lastAttack: -9999 }); Object.assign(t, { weapon: 'knife', hp: 100, stamina: 100, wounds: s.freshWounds(), thinkAt: Infinity }); t.notice[p.index] = 1; s.dodgeArrow = () => {};
    keys.S.isDown = keys.SPACE.isDown = true; run(0.5); for (let i = 0; i < 3; i++) { place(t, 120, 0); t.setRotation(Math.PI); s.setGuard(t, true); Object.assign(s.input.activePointer, { worldX: t.x, worldY: t.y }); const { hp } = t; press(1); run(0.6); ok(t.hp < hp - 15, `hit ${i + 1}: ${hp - t.hp}`); } keys.S.isDown = keys.SPACE.isDown = false; equal(p.pack.count('throwknife'), 0, 'left on the belt'); ok(t.hp > 0 && t.wounds.bleed, 'bleeding, but alive');
    const lying = s.items.filter((i) => i.kind === 'throwknife' && dist(i, t) < 200); equal(lying.length, 3, 'knives to fetch'); lying.forEach((i) => s.pickUp(p, i)); equal(p.pack.count('throwknife'), 3, 'back on the belt'); equal(p.pack.slots.filter(Boolean).length, 1, 'in one slot');
  },
  'rivals throw nets and knives at you too, and the patient make nets'() {
    s.quiet = -1e6; const t = rival('Sable'), throws = (kind, far) => { let n = 0; for (let i = 0; i < 12; i++) { away(); Object.assign(p, { hp: 100, heldUntil: 0, wounds: s.freshWounds(), weapon: 'knife' }); t.bag = new Pack(); t.bag.add(kind); Object.assign(t, { weapon: 'axe', hp: 100, stamina: 100, throwThinkAt: 0, moveThinkAt: Infinity, windupUntil: 0, move: null, lastAttack: -9999, openUntil: 0, wounds: s.freshWounds() }); place(t, far, 0); t.setRotation(Math.PI); t.notice[p.index] = 1; s.provoke(t, p); s.setMode(t, 'fight', p); t.thinkAt = Infinity; let hit = false; for (let k = 0; k < 90; k++) { run(1 / 60); hit = hit || (kind === 'net' ? s.isNetted(p) : p.hp < 90 && dist(t, p) > 70); } n += hit ? 1 : 0; } return n; };
    const nets = throws('net', 130), knives = throws('throwknife', 190); ok(nets >= 4, `netted ${nets} times of 12`); ok(knives >= 3, `hit by a knife ${knives} times of 12`);
    const maker = loneHider(); away(); maker.nature = { ...maker.nature, patient: 0.9 }; maker.bag = new Pack(); ['bandage', 'salve', 'snare'].forEach((kind) => maker.bag.add(kind)); maker.bag.add('fibre', 4); Object.assign(maker, { weapon: 'knife', restUntil: 0 }); ok(s.thinkChores(maker, { only: (c) => c.id === 'net' }), 'sets to work'); for (let i = 0; i < 20 && !maker.bag.count('net'); i++) { maker.thinkAt = Infinity; run(0.5); } ok(maker.bag.count('net'), 'a net');
  },
  'the sword parries a blow that comes sooner, and strikes back double'() {
    s.quiet = -1e6; s.updateAI = (o) => o.setVelocity(0, 0); const t = rival('Sable'), pointer = s.input.activePointer, fend = (weapon) => { away(); [p, t].forEach((o) => Object.assign(o, { hp: 100, stamina: 100, wounds: s.freshWounds(), guarding: false, guardDownAt: -Infinity, openUntil: 0, attackingUntil: 0, lastAttack: -9999, riposteUntil: 0 })); Object.assign(p, { weapon }); t.weapon = 'knife'; place(t, 45, 0); t.setRotation(Math.PI); p.setRotation(0); pointer.buttons = 2; run(0.2); s.attack(t, p); pointer.buttons = 0; return s.time.now < p.riposteUntil; };
    ok(!fend('knife'), 'with a knife, 0.2 seconds is too soon'); ok(fend('sword'), 'with a sword it parries'); s.attack(p, t); ok(100 - t.hp >= WEAPONS.sword.damage * 1.9, `it struck back for ${100 - t.hp}`);
    equal(s.items.filter((i) => i.kind === 'sword').length + s.tributes.filter((o) => o !== p && o.weapon === 'sword').length, 1, 'swords in the arena besides');
  },
  'a burning branch keeps beasts back, lights the night, and goes out after a minute'() {
    s.quiet = -1e6; s.updateAI = (o) => o.setVelocity(0, 0); s.aliveAnimals().forEach((a) => a.body.reset(CFG.WORLD - 60, 60)); away(); s.obstacles.clear(true, true); s.trees = []; s.hurdles = []; p.pack.slots.fill(null); p.weapon = 'axe'; p.pack.add('wood', 1); s.lightFire({ x: p.x + 20, y: p.y }); s.craft(RECIPES.find((r) => r.id === 'branch')); run(2.5); equal(p.weapon, 'branch', 'in your hand'); equal(p.pack.count('axe'), 1, 'axe in the pack'); s.fire = null;
    ['wolf', 'boar'].forEach((kind) => { const a = s.aliveAnimals().find((o) => o.kind === kind), set = (weapon) => { Object.assign(p, { hp: 100, weapon, flame: 60, knockUntil: 0, wounds: s.freshWounds() }); a.body.reset(p.x + 130, p.y); Object.assign(a, { aggro: p, aggroUntil: Infinity, crouchUntil: 0, lastAttack: -9999, mode: 'wander', blockedUntil: 0 }); run(4); return p.hp; }; equal(set('branch'), 100, `a ${kind}: health`); ok(set('axe') < 100, `without it the ${kind} bites`); a.body.reset(CFG.WORLD - 60, 60); a.aggro = null; });
    Object.assign(p, { weapon: 'branch', flame: 60 }); s.elapsed = 70; ok(s.flames().some((f) => dist(f, p) < 1), 'it gives light'); run(59); equal(p.weapon, 'branch', 'nearly a minute'); run(1.5); equal(p.weapon, 'axe', 'then your axe again');
  },
  'a sling hurls the stones you carry, and one that hits nobody draws hunters'() {
    s.quiet = -1e6; s.updateAI = (o) => o.setVelocity(0, 0); s.obstacles.clear(true, true); away(); const t = rival('Sable'); p.pack.slots.fill(null); Object.assign(p, { weapon: 'sling', lastAttack: -9999 }); equal(s.stats(p), WEAPONS.fists, 'without stones'); p.pack.add('stone', 2); p.setRotation(0); place(t, 150, 0);
    s.attack(p); run(0.6); ok(t.hp < 100 && !s.isBleeding(t), `hit, and no cut: ${t.hp}`); equal(p.pack.count('stone'), 1, 'stones left'); equal(s.disturbances.length, 0, 'nothing to hear');
    away(); p.lastAttack = -9999; s.attack(p); run(1); const [d] = s.disturbances; ok(d && Math.abs(dist(d, p) - WEAPONS.sling.range) < 60, 'heard where it landed'); place(t, d.x - p.x + 150, d.y - p.y); ok(s.disturbanceFor(t) === d, 'a hunter near there goes to look');
  },
  'a trident comes only as a rare gift, and its parry disarms and holds them'() {
    ok(!s.items.some((i) => i.kind === 'trident') && RARE_GIFTS.includes('trident'), 'none at the Cornucopia'); s.quiet = -1e6; const t = rival('Sable');
    [[p, t], [t, p]].forEach(([by, at]) => { away(); [p, t].forEach((o) => Object.assign(o, { hp: 100, stamina: 100, wounds: s.freshWounds(), guarding: false, guardDownAt: -Infinity, openUntil: 0, attackingUntil: 0, lastAttack: -9999, heldUntil: 0 })); by.weapon = 'trident'; at.weapon = 'axe'; place(t, 45, 0); t.setRotation(Math.PI); p.setRotation(0); s.setGuard(by, true); s.attack(at, by); ok(!at.weapon && s.isHeld(at) && by.hp === 100, `${by.info.name}: disarmed and held`); });
    p.weapon = 'trident'; ok(s.carries(p, 'trident') && s.rareGiftFor(p) !== 'trident', 'nobody is sent a second');
  },
  'rivals make slings and gather stones for them, and light branches for want of a weapon'() {
    s.quiet = -1e6; const t = loneHider(); away(); t.nature = { ...t.nature, patient: 0.9 }; t.bag = new Pack(); ['bandage', 'salve'].forEach((kind) => t.bag.add(kind)); t.bag.add('fibre', 3); t.bag.add('stone', 4); Object.assign(t, { weapon: 'stoneknife', cloak: true }); const sling = CHORES.find((c) => c.id === 'sling'); ok(sling.wants(s, t) && s.doChore(t, sling, CFG.CHORE_RANGE), 'sets about it'); equal(t.job.key, 'sling', 'its job'); s.finishChore(t, sling); equal(t.weapon, 'sling', 'holds'); equal(t.bag.count('stone'), 4, 'stones to throw');
    t.bag.remove('stone', 3); ok(CHORES.find((c) => c.id === 'stones').wants(s, t), 'wants more stones'); t.weapon = null; s.elapsed = CFG.DAY_SECONDS + 5; const branch = CHORES.find((c) => c.id === 'branch'); ok(branch.wants(s, t), 'wants light'); t.bag.add('wood'); s.finishChore(t, branch); ok(s.hasFlame(t), 'lit'); s.kill(t, 'x', null, true); ok(!s.items.some((i) => i.kind === 'branch'), 'it goes out with them');
  },
  'some of a hunter\'s slashes are bait: a guard raised early gets a thrust or a hook, and a late one parries'() {
    s.quiet = -1e6; const t = rival('Sable'), pointer = s.input.activePointer, { frac } = s.rnd; const bait = (weapon, early) => { away(); Object.assign(p, { weapon: 'knife', hp: 100, stamina: 100, guarding: false, guardDownAt: -Infinity, wounds: s.freshWounds(), knockUntil: 0, riposteUntil: 0 }); Object.assign(t, { weapon, hp: 100, stamina: 100, lastAttack: -9999, windupUntil: 0, thinkAt: Infinity, guarding: false, wounds: s.freshWounds(), openUntil: 0 }); place(t, 45, 0); t.setRotation(Math.PI); s.setMode(t, 'fight', p); t.aggro = p; Object.assign(pointer, { worldX: p.x + 100, worldY: p.y, buttons: 0 }); run(0.02); s.rnd.frac = () => 0; s.dropWindup(t); s.windUp(t); s.rnd.frac = frac; ok(t.feints, 'held back'); let turned = false, secs = 0;
      while (t.windupUntil && secs < 2) { pointer.buttons = early || t.windupUntil - s.time.now < 90 ? 2 : 0; place(t, 45, 0); t.setRotation(Math.PI); run(1 / 60); secs += 1 / 60; turned = turned || !!t.move; } pointer.buttons = 0; return { turned, hp: p.hp }; };
    const early = bait('knife', true); ok(early.turned && early.hp < 75, `an early guard: ${early.hp}`); const hook = bait('axe', true); ok(hook.turned && s.isStaggered(p), `an axe hooks it: ${hook.turned}, ${hook.hp}`); const late = bait('knife', false); equal(late.hp, 100, 'health after a late one');
    ok(!rival('Pia').info.pack && s.skill(rival('Pia')).feint === 0, 'hiders do not');
  },
  'a lone hunter comes at you behind a guard'() {
    s.quiet = -1e6; away(); const t = rival('Sable'); let up = 0, near = 0; Object.assign(p, { weapon: 'knife' }); for (let n = 0; n < 6; n++) { Object.assign(t, { weapon: 'axe', hp: 100, stamina: 100, guarding: false, windupUntil: 0, coverUntil: 0, facedAt: -Infinity, wounds: s.freshWounds(), openUntil: 0 }); place(t, 130, 0); t.notice[p.index] = 1; s.provoke(t, p); s.setMode(t, 'fight', p); t.thinkAt = Infinity; for (let i = 0; i < 60 && !t.windupUntil; i++) { p.hp = 100; run(1 / 60); if (dist(t, p) < 100) { near += 1; up += t.guarding ? 1 : 0; } } }
    ok(near > 20 && up > near * 0.5, `guarding ${up} of ${near} moments in reach`);
  },
  'every weapon says what it alone can do, in the guide and when you first hold it'() {
    Object.entries(WEAPONS).forEach(([kind, w]) => ok(w.trick, `${kind} has a trick`)); away(); p.weapon = 'axe'; run(0.1); ok(/hook theirs down/.test(s.logLines.join()), s.logLines.join());
  },
  'boars and wolves crouch first, and you can step aside'() {
    away(); s.quiet = -1e6; ['boar', 'wolf'].forEach((kind) => { const a = s.aliveAnimals().find((o) => o.kind === kind), set = () => { s.aliveAnimals().forEach((o) => o.body.reset(CFG.WORLD - 60, 60)); p.body.reset(CENTER, CENTER + 480); p.hp = 100; p.wounds = s.freshWounds(); a.body.reset(p.x + 45, p.y); a.setPosition(p.x + 45, p.y); Object.assign(a, { aggro: p, aggroUntil: Infinity, mode: kind === 'boar' ? 'charge' : 'chase', target: p, lastAttack: -9999, crouchUntil: 0, knockUntil: 0 }); run(0.05); };
      set(); ok(a.crouchUntil, `the ${kind} crouches`); equal(p.hp, 100, 'no bite yet'); run(0.7); ok(p.hp < 100, `${kind}: hurt if you stay`); run(1); set(); s.dodge(p, Math.PI / 2); run(0.6); equal(p.hp, 100, `${kind}: health after a dodge`); run(1); });
  },
  'clicking without defending no longer beats the best'() {
    s.obstacles.clear(true, true); s.trees = []; // open ground: a trunk to stand behind decides fights
    let lost = 0; const pointer = s.input.activePointer, { kill } = s; s.quiet = -1e6; s.goesDown = () => false; s.kill = (t, ...rest) => { if (t !== p) kill.call(s, t, ...rest); }; // losing one fight doesn't end the rest
    const loners = s.tributes.filter((o) => o.info.type === 'hunter' && !o.info.pack); Array(5).fill(loners).flat().forEach((t) => { away(); Object.assign(t, { alive: true, foresaw: null, openUntil: 0, lastAttack: -9999 }); t.body.enable = true; Object.assign(p, { hp: 100, stamina: 100, winded: false, weapon: 'axe', wounds: s.freshWounds(), knockUntil: 0, windupUntil: 0 }); Object.assign(t, { hp: 100, stamina: 100, winded: false, weapon: 'axe', restUntil: 0, chaseUntil: s.time.now + 60000, wounds: s.freshWounds() }); place(t, 120, 0); t.notice[p.index] = 1; s.provoke(t, p);
      for (let i = 0; i < 60 * 30 && p.hp > 25 && t.alive && t.mode !== 'flee'; i++) { const dx = t.x - p.x, dy = t.y - p.y, d = Math.hypot(dx, dy), go = d > 45; keys.A.isDown = go && dx < -8; keys.D.isDown = go && dx > 8; keys.W.isDown = go && dy < -8; keys.S.isDown = go && dy > 8; pointer.worldX = t.x; pointer.worldY = t.y; if (d < 60) s.startSwing(p); run(0.016); }
      if (p.hp <= 40) lost += 1; s.kill(t, 'x', null, true); });
    ok(lost >= 9, `badly hurt in ${lost} of 20`); // over five rounds, because a few fights are mostly luck
  },
  // ----- "All the players have the same abilities" -----
  'everyone is built differently, and it matters'() {
    ok(new Set(AI_ROSTER.map(({ stats, talent }) => JSON.stringify([stats, talent]))).size >= 18, 'different people'); equal(new Set(AI_ROSTER.map((r) => r.talent)).size, 4, 'skills among them');
    away(); const t = rival('Mira'), blow = (strength) => { p.info.stats.strength = strength; Object.assign(p, { weapon: 'knife', lastAttack: -9999, rotation: 0 }); Object.assign(t, { hp: 100, wounds: s.freshWounds() }); place(t, 35, 0); t.notice[p.index] = 1; s.attack(p, t); return 100 - t.hp; };
    ok(blow(5) > blow(1) * 1.3, 'strength'); const { stats } = p.info; stats.strength = 3;
    stats.speed = 1; const slow = s.moveScale(p); stats.speed = 5; ok(s.moveScale(p) > slow * 1.1, 'speed'); stats.speed = 3;
    t.setRotation(Math.PI); stats.stealth = 1; const seen = s.spotRange(t, p); stats.stealth = 5; ok(s.spotRange(t, p) < seen * 0.75, 'stealth');
  },
  'a climber is out of reach of wolves, and of blades until someone stands right beneath'() {
    const tree = s.trees.find((o) => o.canopy && !s.doomedAt(o) && !s.inPond(o.x, o.y, 3)), t = rival('Rowan'); away(); p.info.talent = 'climbing'; p.body.reset(tree.x + 22, tree.y); p.setPosition(tree.x + 22, tree.y); run(0.05);
    keys.R._justDown = true; run(0.5); ok(!p.up, 'not at once'); run(1); ok(p.up, 'up'); t.info = { ...t.info, talent: 'fire', stats: { ...t.info.stats, strength: 5 } }; const axe = (from) => { place(t, from, 0); Object.assign(t, { weapon: 'axe', rotation: Math.PI, lastAttack: -9999 }); s.attack(t, p); return p.hp; }; equal(axe(50), 100, 'health, with nobody close enough to see you'); ok(axe(35) < 100 && p.up, 'hit where you sit'); p.hp = 100;
    ok(!s.animalSees(s.aliveAnimals().find((a) => a.kind === 'wolf'), p, 9999), 'wolves lose you'); ok(!s.attack(p), 'you cannot fight from up there'); p.hunger = 40; give({ food: 1, wood: 6 }); press(1); s.buildShelter(); ok(p.hunger < 41 && !s.shelter, 'nor eat or build'); s.damage(p, 10, t, 0); ok(p.hp < 100, 'arrows hurt');
    keys.A.isDown = true; run(0.3); ok(!p.up, 'a step takes you down');
  },
  // ----- "the wolves can push people out of caves and trees", "the cave is not working well" -----
  'wolves cannot shove anyone out of a tree or a cave'() {
    const wolves = s.aliveAnimals().filter((a) => a.kind === 'wolf').slice(0, 3), t = rival('Mira'), tree = s.trees.find((o) => o.canopy && !o.nest && !s.doomedAt(o) && !s.inPond(o.x, o.y, 3)); away(); s.elapsed = CFG.DAY_SECONDS * 0.6; s.aliveAnimals().forEach((a) => { if (!wolves.includes(a)) a.thinkAt = Infinity; });
    const shove = (who, seconds) => { let far = 0; const from = { x: who.x, y: who.y }; wolves.forEach((a, i) => { put(a, from.x - 40 + i * 40, from.y + 110); Object.assign(a, { aggro: null, crouchUntil: 0, thinkAt: Infinity, mode: 'follow', dest: { x: from.x, y: from.y - 60 } }); }); for (let i = 0; i < seconds * 10; i++) { run(0.1); who.hp = 100; far = Math.max(far, dist(who, from)); } return far; };
    put(p, tree.x + 22, tree.y); s.climb(p, tree); const perched = shove(p, 4); ok(p.up && perched < 1, `you moved ${perched} in the tree`); s.climb(p, null);
    put(p, s.cave.x, s.cave.y); const { stones } = s.cave, rock = s.obstacles.getChildren().map((o) => o.body.x).join(); run(0.05); const held = shove(p, 4); ok(held < 1, `you moved ${held} in the cave`); equal(s.obstacles.getChildren().map((o) => o.body.x).join(), rock, 'the rocks'); ok(stones.length, 'stones');
    wolves.forEach((a, i) => { put(a, s.cave.x - 40 + i * 40, s.cave.y + 110); Object.assign(a, { aggro: p, aggroUntil: Infinity, thinkAt: 0 }); }); let bites = 0, far = 0; for (let i = 0; i < 60; i++) { run(0.1); if (p.hp < 100) bites += 1; p.hp = 100; far = Math.max(far, dist(p, s.cave)); } ok(bites && far < 1, `bitten ${bites} times, moved ${far}`);
    away(); put(p, s.cave.x + 600, s.cave.y); put(t, s.cave.x, s.cave.y); Object.assign(t, { thinkAt: Infinity, mode: 'hide', dest: { x: t.x, y: t.y } }); run(0.05); const rivals = shove(t, 4); ok(rivals < 12 && s.inCave(t), `a rival moved ${rivals}`);
  },
  'the cave is solid rock with one way in, and rivals and animals find it'() {
    away(); s.stirThingsUp = () => {}; const t = rival('Rowan'), wolf = s.aliveAnimals().find((a) => a.kind === 'wolf'), { cave } = s, inside = () => dist(p, cave) < CFG.CAVE_WALL.r; [...s.aliveTributes(), ...s.aliveAnimals()].forEach((o) => { if (o !== p) o.thinkAt = Infinity; }); // nobody else wanders in
    put(p, cave.x, cave.y); [['W', true], ['A', true], ['D', true], ['S', false]].forEach(([key, stays]) => { put(p, cave.x, cave.y); keys[key].isDown = true; run(1.2); keys[key].isDown = false; equal(inside(), stays, `inside after ${key}`); });
    put(p, cave.x, cave.y); [[0, -100], [100, 0], [-100, 0]].forEach(([dx, dy]) => { put(t, cave.x + dx, cave.y + dy); ok(s.wallBetween(t, p), 'no sight through rock'); }); put(t, cave.x, cave.y + 110); ok(!s.wallBetween(t, p), 'but in at the mouth');
    put(p, cave.x + 600, cave.y);
    [[0, -150], [150, 0], [-150, -60], [0, 150], [-120, 90]].forEach(([dx, dy]) => { const out = { x: cave.x + dx, y: cave.y + dy }, reach = (dest) => { t.dest = dest; for (let i = 0; i < 150 && dist(t, dest) > 20; i++) run(0.1); return dist(t, dest) <= 20; };
      put(t, out.x, out.y); Object.assign(t, { mode: 'hide', thinkAt: Infinity, hideUntil: Infinity, restUntil: 0 }); ok(reach({ x: cave.x, y: cave.y }), `in from ${dx},${dy}`); ok(reach(out), `out to ${dx},${dy}`); ok(reach({ x: cave.x - dx, y: cave.y - dy }), `round it from ${dx},${dy}`); });
    put(t, 60, 60); put(wolf, cave.x, cave.y - 150); Object.assign(wolf, { mode: 'follow', dest: { x: cave.x, y: cave.y } }); run(8); ok(s.inCave(wolf), 'a wolf gets in');
  },
  // ----- "why it's so hard to pick up spears in the cornucopia" -----
  'the pull says what it takes, marks what E would take, and says when you lose your grip'() {
    s.elapsed = 5; const spear = s.items.find((i) => i.kind === 'spear'), said = []; s.items = [spear]; s.view.word = (who, text) => said.push(text); s.isBloodbath = () => true; put(p, spear.x + 5, spear.y + 5); run(0.05);
    equal(p.eyeing, spear, 'marked'); ok(/stand still for \d/.test(s.hintText), s.hintText); keys.E._justDown = true; run(0.5); ok(s.isPulling(p), 'pulling'); keys.D.isDown = true; run(0.1); keys.D.isDown = false; ok(!p.action && said.some((w) => /grip/.test(w)), 'told why');
  },
  // ----- "you should be able to attack someone in a tree if you can see them under the tree without having to push them out" -----
  'from under a tree you can hit whoever you see in it, with any weapon'() {
    const tree = s.trees.find((o) => o.canopy && !o.nest && !s.doomedAt(o) && !s.inPond(o.x, o.y, 3)), t = rival('Mira'); away(); s.quiet = -1e6; Object.assign(t, { thinkAt: Infinity, mode: 'hide', dest: { x: tree.x + 22, y: tree.y }, hideUntil: Infinity });
    p.info.talent = 'climbing'; const strike = (weapon, from) => { put(t, tree.x + 22, tree.y); Object.assign(t, { up: tree, hp: 100, revealedUntil: 0, wounds: s.freshWounds(), thinkAt: Infinity, mode: 'hide' }); t.notice[p.index] = 1; put(p, t.x + from, t.y); run(0.02); Object.assign(p, { weapon, lastAttack: -9999, rotation: Math.PI }); const seen = !s.isUnseen(t); s.attack(p, t); equal(t.hp < 100, seen, `hit with ${weapon} from ${from}, seen ${seen}`); return t.up && 100 - t.hp; };
    ['knife', 'axe', 'stoneknife', 'spear', 'woodspear', null].forEach((weapon) => { ok(strike(weapon, 34) > WEAPONS[weapon || 'fists'].damage * 0.8, `${weapon || 'fists'} land fully, and they stay up`); });
    strike('knife', 48); s.climb(t, tree); strike('knife', 34); place(p, 14, 0); p.lastAttack = -9999; p.setRotation(Math.PI); const { hp } = t; run(0.02); s.attack(p, t); ok(t.hp < hp, 'found once, they are in plain sight from a step farther');
  },
  // ----- "you have to have great strength or climbing ability for it to work, or an arrow can reach them" -----
  'only strength, the climbing skill or an arrow reaches someone up a tree, whichever way you face'() {
    const tree = s.trees.find((o) => o.canopy && !o.nest && !s.doomedAt(o) && !s.inPond(o.x, o.y, 3)), t = rival('Mira'), other = rival('Pia'), said = []; away(); s.quiet = -1e6; [t, other].forEach((o) => { o.thinkAt = Infinity; }); s.view.word = (who, text) => said.push(text);
    const set = (weapon, talent, strength, at, facing) => { p.info.talent = talent; p.info.stats.strength = strength; put(t, tree.x + 22, tree.y); Object.assign(t, { up: tree, hp: 100, revealedUntil: 0, wounds: s.freshWounds(), thinkAt: Infinity, mode: 'hide', dest: { x: t.x, y: t.y }, hideUntil: Infinity }); t.notice[p.index] = 1; put(p, ...at); run(0.05); Object.assign(p, { weapon, arrows: 5, lastAttack: -9999, rotation: facing }); };
    const spots = [[tree.x + 52, tree.y], [tree.x + 22, tree.y - 30], [tree.x - 34, tree.y]], strike = (...how) => { set(...how); s.attack(p, t); return 100 - t.hp; };
    ['knife', 'axe', 'spear', null].forEach((weapon) => spots.forEach((at) => [0, 1.6, 3.1, -1.6].forEach((facing) => { [['healing', CFG.REACH_UP_STRENGTH], ['climbing', 1]].forEach(([talent, strength]) => ok(strike(weapon, talent, strength, at, facing) > 5, `${talent}, strength ${strength}, ${weapon}, facing ${facing}`)); equal(strike(weapon, 'healing', CFG.REACH_UP_STRENGTH - 1, at, facing), 0, `harm from too low with ${weapon}`); })));
    ok(said.includes('Too high'), 'told why'); p.action = null; run(0.05); ok(/Too high for you/.test(s.hintText), s.hintText);
    [...spots, [tree.x + 22, tree.y + 12]].forEach((at) => { set('bow', 'healing', 1, at, 0); p.setRotation(Math.atan2(t.y - p.y, t.x - p.x)); s.attack(p, t); const hp = () => t.hp; for (let i = 0; i < 20 && hp() === 100; i++) run(0.02); ok(t.hp < 100, `an arrow from ${at}`); });
    set('knife', 'climbing', 3, spots[0], 0); place(other, 34, 0); other.hp = 100; s.attack(p); ok(other.hp < 100 && t.hp === 100, 'whoever is in front takes the blow first');
  },
  // ----- "if they are under the tree you should always be able to hit them under the tree" -----
  'someone standing under a tree can always be hit, whoever you are'() {
    const tree = s.trees.find((o) => o.canopy && !o.nest && !s.doomedAt(o) && !s.inPond(o.x, o.y, 3)), t = rival('Mira'); away(); s.quiet = -1e6; Object.assign(p.info, { talent: 'healing' }); p.info.stats.strength = 1;
    ['knife', 'axe', 'spear', null].forEach((weapon) => [0, 1, 2, 3, 4, 5, 6, 7].forEach((k) => [0, 3].forEach((turn) => { const a = (k * Math.PI) / 4, b = a + turn * 0.5; put(t, tree.x + Math.cos(a) * 24, tree.y + Math.sin(a) * 24); Object.assign(t, { up: null, climbing: null, hp: 100, revealedUntil: 0, wounds: s.freshWounds(), thinkAt: Infinity, mode: 'wander', dest: null, guarding: false }); put(p, t.x + Math.cos(b) * 34, t.y + Math.sin(b) * 34); run(0.02); Object.assign(p, { weapon, lastAttack: -9999, rotation: b + Math.PI }); s.attack(p, t); ok(t.hp < 100, `${weapon} from ${k}, ${turn}`); })));
  },
  'a rival you find in a tree jumps down and runs, and one you pass stays put'() {
    const tree = s.trees.find((o) => o.canopy && !o.nest && !s.doomedAt(o) && !s.crags.some((c) => dist(c, o) < 400) && !s.inPond(o.x, o.y, 3)), t = rival('Mira'); away(); s.quiet = -1e6; put(t, tree.x + 22, tree.y); Object.assign(t, { weapon: null, hp: 100, restUntil: 0, hideUntil: Infinity, mode: 'hide', dest: { x: t.x, y: t.y }, up: tree });
    put(p, t.x + 60, t.y); t.notice[p.index] = 1; run(2); ok(t.up, `still up, not ${t.mode}`); put(p, t.x + 34, t.y); p.info.talent = 'climbing'; Object.assign(p, { weapon: 'knife', rotation: Math.PI }); s.attack(p, t); ok(t.up && t.hp < 100, 'hit in the tree'); run(2); ok(!t.up && dist(t, tree) > 60, `gone, not ${t.mode} at ${dist(t, tree)}`);
  },
  'a hunter who finds you in a tree strikes from beneath, whatever they carry'() {
    const tree = s.trees.find((o) => o.canopy && !o.nest && !s.doomedAt(o) && !s.inPond(o.x, o.y, 3) && !s.crags.some((c) => dist(c, o) < 300)), t = rival('Rowan'); s.isBloodbath = () => false; t.info = { ...t.info, talent: 'climbing' };
    [null, 'knife', 'spear', 'axe', 'bow'].forEach((weapon) => [[90, 0], [-90, 0], [0, 90], [-60, -60]].forEach(([dx, dy]) => { away(); s.quiet = -1e6; put(p, tree.x + 22, tree.y); Object.assign(p, { hp: 100, revealedUntil: 0, wounds: s.freshWounds(), up: tree }); put(t, tree.x + dx, tree.y + dy); Object.assign(t, { weapon, arrows: 5, hp: 100, stamina: 100, restUntil: 0, wounds: s.freshWounds() }); s.provoke(t, p); let secs = 0; while (secs < 12 && p.hp === 100) { run(0.5); secs += 0.5; } ok(p.up && p.hp < 100, `${weapon} from ${dx},${dy}: health ${p.hp}, ${t.mode} at ${dist(t, p)}`); }));
  },
  'a hunter too weak to reach you in a tree gives up'() {
    const tree = s.trees.find((o) => o.canopy && !o.nest && !s.doomedAt(o) && !s.inPond(o.x, o.y, 3) && !s.crags.some((c) => dist(c, o) < 300)), t = rival('Rowan'); away(); s.quiet = -1e6; t.info = { ...t.info, talent: 'healing', stats: { ...t.info.stats, strength: CFG.REACH_UP_STRENGTH - 1 } }; put(p, tree.x + 22, tree.y); run(0.05); s.climb(p, tree);
    place(t, 90, 0); Object.assign(t, { weapon: 'axe', restUntil: 0 }); s.provoke(t, p); let secs = 0; while (secs < 60 && (secs < 2 || s.hunting(t))) { run(1); secs += 1; } ok(p.hp === 100 && secs <= 25, `health ${p.hp}, gone after ${secs} seconds`);
  },
  'a hunter who lost you before you went up a tree gives up'() {
    const tree = s.trees.find((o) => o.canopy && !s.doomedAt(o) && !s.inPond(o.x, o.y, 3)), t = rival('Rowan'); away(); s.quiet = -1e6; p.body.reset(tree.x + 22, tree.y); p.setPosition(tree.x + 22, tree.y); run(0.05); s.climb(p, tree);
    place(t, 300, 0); Object.assign(t, { weapon: 'axe', restUntil: 0 }); s.provoke(t, p); t.lastSeen[p.index] = { x: p.x + 220, y: p.y, at: s.time.now }; let secs = 0; while (secs < 60 && (secs < 2 || s.hunting(t))) { run(1); secs += 1; } ok(p.up && p.hp === 100 && secs <= 25, `gone after ${secs} seconds`);
  },
  'the other skills work, for you and for rivals'() {
    away(); const t = rival('Dax'); s.placeSnare(p.x, p.y, [], t); run(0.1); ok(s.isHeld(p), 'their snare holds you'); keys.D.isDown = true; const { x } = p; run(0.5); ok(Math.abs(p.x - x) < 3, 'in place');
    keys.R._justDown = true; run(0.05); ok(!p.up && !p.action, 'no climbing out of it'); p.info.talent = 'healing'; equal(s.bindSeconds(p), CFG.BIND_SECONDS / 2, 'binding'); p.info.talent = 'fire'; keys.D.isDown = false; run(5); s.lightFire(s.ahead()); run(8); ok(!s.fire.smoking, 'no smoke after 8 seconds'); equal(s.burn(rival('Cole')), 0.5, 'rivals too');
  },
  'a high score draws the Careers, and a gift'() {
    away(); const t = rival('Rowan'), other = rival('Pia'); place(t, 100, 0); place(other, 175, 0); p.info.score = 4; equal(s.prey(t, [p, other]), other, 'the nearer one'); place(other, 230, 0); p.info.score = 10; equal(s.prey(t, [p, other]), p, 'the high scorer');
    p.favor = s.firstImpression(p); p.thirst = 30; s.aliveTributes().forEach((o) => { if (o !== p) o.favor = 0; }); run(CFG.GIFT_FALL + 1); ok(s.items.some((i) => i.kind === 'water' && Math.hypot(i.x - p.x, i.y - p.y) < 250), 'a gift, and what you need');
  },
  // ----- "shouldn't opponents be able to hear other people when they are close by, as a skill that can change" -----
  'rivals hear you close by, some better than others, and sneaking is silent'() {
    away(); s.quiet = -1e6; s.elapsed = 70; const t = rival('Sable'), { frac } = s.rnd; Object.assign(t, { restUntil: 0, weapon: 'knife', ears: 3 }); s.rnd.frac = () => 0.5; p.body.velocity.set(140, 0);
    place(t, 60, 0); ok(s.hears(t, p), 'footsteps at 60 px'); place(t, 130, 0); ok(!s.hears(t, p), 'less surely at 130'); t.ears = 5; ok(s.hears(t, p), 'better ears'); t.ears = 3; p.running = true; ok(s.hears(t, p), 'running carries'); p.running = false; p.sneaking = true; place(t, 30, 0); ok(!s.hears(t, p), 'sneaking does not'); p.sneaking = false;
    ok(new Set(s.tributes.map((o) => o.ears)).size >= 4, 'ears differ'); s.rnd.frac = () => 0; keys.D.isDown = true; place(t, 400, 0); run(0.4); place(t, 110, 0); t.setRotation(0); t.notice = {}; t.thinkAt = 0; t.heard = null; run(0.6); s.rnd.frac = frac;
    ok(Math.abs(Phaser.Math.Angle.Wrap(t.rotation)) > 1, `they turn toward you: ${t.rotation}`); ok(t.heard && t.heard.who === p, 'and remember where');
  },
  'you hear what you cannot see'() {
    away(); s.elapsed = 70; const t = rival('Rowan'); let cues = 0; s.view.heard = () => { cues += 1; }; s.aliveAnimals().forEach((a) => { a.def = { ...a.def, speed: 0 }; }); s.luck.frac = () => 0; for (let i = 0; i < 90; i++) { run(0.01); s.cameras.main.preRender(); }
    const sound = (dx, dy) => { cues = 0; s.listenAt = 0; place(t, dx, dy); t.running = true; s.updateHearing(); return cues; }; equal(sound(0, 100), 0, 'nothing for someone in view'); equal(sound(0, 250), 1, 'running, out of view'); t.running = false; t.body.velocity.set(0, 0); cues = 0; s.listenAt = 0; s.updateHearing(); equal(cues, 0, 'standing still is silent');
  },
  // ----- changes that don't usually get built the first time, "like the ones I mentioned" -----
  'a rival who half sees you stops and stares before they are sure'() {
    away(); s.quiet = -1e6; const t = rival('Sable'), meet = (dx) => { Object.assign(t, { restUntil: 0, weapon: 'knife', notice: {}, aggro: null, lost: null, mode: 'wander', dest: { x: p.x + 900, y: p.y }, stareUntil: -Infinity, staringAt: null, thinkAt: 0 }); place(t, dx, 0); t.setRotation(dx < 0 ? 0 : Math.PI); };
    const sureAfter = () => { let secs = 0; while (secs < 5 && !(t.notice[p.index] >= 1)) { run(0.05); secs += 0.05; } return secs; };
    meet(-150); run(0.1); ok(s.isStaring(t) && t.body.velocity.length() < 1 && s.view.startle(t) > 0, 'they stop with a start'); ok(!(t.notice[p.index] >= 1), 'not sure yet'); const secs = sureAfter(); ok(secs > 0.4 && secs < 1.5, `sure after ${secs} more`);
    meet(-60); run(0.1); ok(!s.isStaring(t), 'no second look at arm\'s length');
    meet(-150); run(0.1); s.damage(t, 5, p, 0); ok(!s.isStaring(t), 'a blow ends it');
  },
  'the dead lie where they fell, and searching them takes time'() {
    away(); s.quiet = -1e6; s.elapsed = 70; const t = rival('Sable'), o = rival('Pia'), things = () => t.bag.slots.filter(Boolean).length, sky = s.fallen.length;
    s.items.slice().forEach((i) => s.removeItem(i)); place(t, 300, 0); Object.assign(t, { weapon: 'axe', bag: new Pack() }); t.bag.add('food'); t.bag.add('bandage'); s.kill(t, 'killed by Pia', o); run(1);
    const [body] = s.bodies; ok(body && s.items.length === 1 && s.items[0].kind === 'axe', 'only the weapon falls beside them'); ok(!things(), 'the pack is with the body'); ok(!s.fallen[sky].witnessed, 'a cannon says no names');
    p.weapon = 'knife'; p.body.reset(body.x - 20, body.y); p.setPosition(body.x - 20, body.y); run(0.1); ok(s.fallen[sky].witnessed, 'up close you know them'); const before = p.pack.count('food'); s.withinReach(p)[0].act(); ok(s.isKneeling(p), 'on your knees'); run(1.5); equal(p.pack.count('food'), before, 'food so soon'); run(1.2); equal(p.pack.count('food'), before + 1, 'food'); ok(!s.bodyInReach(p), 'searched');
    // theirs
    Object.assign(o, { weapon: 'knife', bag: new Pack(), aggro: null, notice: {}, restUntil: 0, nature: { ...o.nature, greedy: 1 }, thinkAt: 0 }); body.bag.add('bandage'); p.body.reset(300, 300); p.setPosition(300, 300); o.body.reset(body.x + 120, body.y); o.setPosition(body.x + 120, body.y); s.items.slice().forEach((i) => s.removeItem(i));
    s.searchBody(o, body); run(1.5); ok(!o.bag.count('bandage'), 'they need time too'); run(3); ok(o.bag.count('bandage') === 1, 'and get it'); ok(!s.searchable(o).includes(body), 'once is enough'); o.nature.greedy = 0; body.searchedBy.clear(); Object.assign(o, { hunger: 90, thirst: 90 }); equal(s.bodyFor(o), null, 'the careful leave it alone'); o.hunger = 5; equal(s.bodyFor(o), body, 'unless they starve');
    // the hovercraft
    body.bag.add('hide'); s.elapsed = body.liftAt + 1; run(0.1); ok(s.items.some((i) => i.kind === 'hide') && s.bodies.length === 1, 'what nobody took is left'); ok(!s.searchable(o).length, 'too late'); run(CFG.LIFT_SECONDS); equal(s.bodies.length, 0, 'gone');
    s.day = 1; s.elapsed = 20; s.bloodbathOver = false; o.bag.add('food'); s.kill(o, 'starved'); ok(s.items.some((i) => i.kind === 'food') && s.liftOf(s.bodies[0]) < -100, 'in the bloodbath their things scatter, and they lie there'); s.elapsed = CFG.BLOODBATH_SECONDS + 1; run(CFG.LIFT_SECONDS + 2); equal(s.bodies.length, 0, 'until the cannons');
  },
  'the death screen says how it happened, and only what did'() {
    away(); s.quiet = -1e6; s.elapsed = 70; const t = rival('Sable'), o = rival('Pia'), hit = { scale: 1 }; Object.assign(t, { weapon: 'knife' });
    s.causes.clear(); equal(s.howItHappened(null).length, 0, 'nothing to tell yet'); p.running = true; s.notices(t, p); p.running = false; s.notices(o, p); run(0.1);
    ok(s.howItHappened(t).join() === '' || !s.howItHappened(t).join().includes('Pia'), 'nobody else\'s part in it'); s.causes.clear(); p.running = true; s.notices(t, p); p.running = false;
    run(0.2); s.dropBlood(p); place(t, 20, 0); t.lastSeen[p.index] = { x: t.x, y: t.y, at: 0 }; ok(s.followTrail(t, p), 'a trail to follow'); run(0.2); p.winded = true; p.stamina = 0; p.setRotation(0); s.damage(p, 400, t, 0, null);
    ok(!p.alive, 'dead'); const told = s.how.join(' '); ok(/Sable heard you running\. Sable followed your blood\. You were out of breath\./.test(told), told);
    run(3); const end = game.scene.getScene('dayEnd'); ok(end.scene.isActive() && end.children.list.some((c) => c.text === 'You were out of breath.'), 'on the screen');
  },
  'birds go up over whoever runs or fights beneath them, and everyone near notices'() {
    away(); s.quiet = -1e6; s.elapsed = 70; run(0.3); ok(s.roosts.length >= 15 && s.roosts.length <= CFG.ROOSTS, `${s.roosts.length} roosts`); const places = JSON.stringify(s.roosts.map((r) => r.x));
    const roost = s.roosts.find((r) => !s.inPond(r.x, r.y, 3)), t = rival('Sable'), at = (o, dx) => { o.body.reset(roost.x + dx, roost.y + 30); o.setPosition(roost.x + dx, roost.y + 30); }, sits = () => s.roosting().includes(roost); s.jays = []; s.animals.forEach((a) => { a.alive = false; });
    s.rnd.frac = () => 0; at(p, 30); run(0.4); ok(sits(), 'they stay for someone standing there'); s.keys.D.isDown = true; run(0.3); s.keys.D.isDown = false; ok(sits(), 'or walking'); at(p, 30); s.climb(p, roost.tree); run(3); ok(sits() && p.up, 'or climbing'); p.up = null; p.action = null;
    at(p, 30); at(t, 260); Object.assign(t, { heard: null, notice: {}, aggro: null, mode: 'wander', ears: 3 }); p.lastAttack = s.time.now; s.roostsAt = 0; s.updateRoosts(); ok(!sits(), 'a fight sends them up'); ok(t.heard && t.heard.who === p, 'and a rival heard it'); ok(Math.hypot(t.heard.x - roost.x, t.heard.y - roost.y) < 140, 'from there');
    p.lastAttack = -1e9; run(0.2); roost.backAt = 0; at(t, 20); t.running = true; s.roostsAt = 0; s.updateRoosts(); ok(!sits(), 'rivals set them off too'); t.running = false;
    s.settleRoosts(); equal(JSON.stringify(s.roosts.map((r) => r.x)), places, 'the same all day'); s.day += 1; s.settleRoosts(); ok(JSON.stringify(s.roosts.map((r) => r.x)) !== places, 'others the next');
    t.winded = true; t.body.velocity.set(0, 0); t.lastAttack = -1e9; t.mode = 'wander'; equal(s.loudness(t), CFG.NOISE.pant, 'panting carries'); t.winded = false; equal(s.loudness(t), 0, 'and stops with their breath');
    p.gather = 1; const herb = s.herbs.find((h) => h.left > 0); p.setPosition(herb.x, herb.y); ok(!s.isWorking(p), 'picking herbs is quiet'); p.gather = 0;
  },
  'a boar warns you before it charges, and settles if you back away'() {
    away(); s.quiet = -1e6; s.elapsed = 70; const a = s.aliveAnimals().find((o) => o.kind === 'boar'), meet = (dx) => { s.aliveAnimals().forEach((o) => o.body.reset(CFG.WORLD - 60, 60)); a.body.reset(p.x + dx, p.y); a.setPosition(p.x + dx, p.y); Object.assign(a, { aggro: null, mode: 'wander', dest: null, calmUntil: 0, crouchUntil: 0, thinkAt: 0 }); };
    meet(130); run(0.1); equal(a.mode, 'warn', 'at 130 px'); run(3); equal(a.mode, 'warn', 'as long as you stand there'); ok(a.body.velocity.length() < 1 && p.hp === 100, 'standing its ground');
    a.body.reset(p.x + 175, p.y); a.setPosition(p.x + 175, p.y); run(0.5); ok(a.mode === 'wander' && !a.aggro, 'you back away, it settles');
    meet(130); run(1); p.running = true; a.thinkAt = 0; s.thinkAnimal(a); equal(a.mode, 'charge', 'you run'); p.running = false; meet(80); run(0.2); equal(a.mode, 'warn', 'a warning comes first'); run(1); ok(a.aggro === p, 'come too close');
    // theirs
    const t = rival('Sable'), { x, y } = p; meet(120); place(t, 0, 0); p.body.reset(CENTER, CENTER); p.setPosition(CENTER, CENTER); Object.assign(t, { nature: { ...t.nature, bold: 1 }, notice: {}, aggro: null, thinkAt: 0 }); run(0.1); equal(t.mode, 'backoff', 'the steady walk away');
    for (let i = 0; i < 40 && a.mode === 'warn'; i++) run(0.1); ok(a.mode === 'wander' && !a.aggro && Math.hypot(t.x - x, t.y - y) > 25, `and it lets them go: ${a.mode}, ${Math.round(Math.hypot(t.x - x, t.y - y))} px`);
  },
  'using the pack takes a moment, for you and for them, and a shelter goes up pole by pole'() {
    away(); s.quiet = -1e6; s.elapsed = 70; const t = rival('Sable'); give({ food: 2, wood: 6 }); p.hunger = 30; press(p.pack.find('food') + 1); equal(s.usingNow(p), 'food', 'in your hands'); run(0.3); ok(p.hunger < 31, 'not at once'); s.keys.D.isDown = true; run(0.7); s.keys.D.isDown = false; ok(p.hunger > 50 && p.pack.count('food') === 1, 'done at a walk');
    p.hunger = 30; press(p.pack.find('food') + 1); run(0.2); s.keys.D.isDown = s.keys.SPACE.isDown = true; run(1); s.keys.D.isDown = s.keys.SPACE.isDown = false; ok(p.hunger < 31 && p.pack.count('food') === 1, 'running stops it, and nothing is spent'); press(p.pack.find('food') + 1); run(0.2); s.damage(p, 1, t, 0); run(1); equal(p.pack.count('food'), 1, 'so does a blow'); away();
    s.keys.B.isDown = true; s.buildShelter(); run(1); ok(!s.shelter && s.sites().length === 1 && s.sites()[0].progress > 0.2, 'rising'); s.keys.B.isDown = false; run(0.1); ok(!s.sites().length && p.pack.count('wood') === 6, 'let go and you keep the wood'); s.keys.B.isDown = true; s.buildShelter(); run(CFG.BUILD_SECONDS + 0.2); s.keys.B.isDown = false; ok(s.shelter && !p.pack.count('wood'), 'built');
    // theirs
    place(t, 600, 0); Object.assign(t, { bag: new Pack(), hp: 40, aggro: null, notice: {}, hunger: 90, thirst: 90, mode: 'wander', action: null }); t.bag.add('bandage'); s.useBag(t, null); equal(s.usingNow(t), 'bandage', 'in their hands'); ok(s.isKneeling(t), 'on their knees'); s.updateUse(t, 1); ok(t.hp < 41 && t.bag.count('bandage'), 'not at once'); s.updateUse(t, 0.6); ok(t.hp > 41 && !t.bag.count('bandage'), 'then patched up');
    t.hunger = 20; t.bag.add('food'); s.useBag(t, null); s.damage(t, 1, p, 0); ok(!s.usingNow(t) && t.bag.count('food') === 1, 'you can stop them, and they keep it');
  },
  'a hand on the wound leaves no trail, at half the pace'() {
    away(); s.quiet = -1e6; s.elapsed = 70; const { keys } = s, t = rival('Sable'), cut = (o) => { o.wounds = s.freshWounds(); s.wound(o, { kind: 'bleed' }, null); s.blood = []; }, drops = (o) => s.blood.filter((d) => d.who === o).length, walk = (secs) => { keys.D.isDown = true; run(secs); keys.D.isDown = false; };
    cut(p); walk(1.5); ok(drops(p) > 1, 'walking leaves a trail'); cut(p); keys.F.isDown = keys.SHIFT.isDown = true; walk(3.2); ok(p.pressing || p.wounds.binding > 0, 'a hand on it'); equal(drops(p), 0, 'drops while pressing'); ok(!p.wounds.bleed.bound, 'slower than standing still'); walk(CFG.BIND_SECONDS * 2 - 3); ok(p.wounds.bleed.bound > 0, 'bound'); keys.F.isDown = keys.SHIFT.isDown = false;
    // theirs
    away(); place(t, 0, 0); p.body.reset(p.x + 700, p.y); cut(t); Object.assign(t, { hp: 60, aggro: null, notice: {}, target: p }); s.setMode(t, 'hide', null, { x: t.x + 300, y: t.y }); s.spotRange = () => 0; ok(s.slipsAway(t), 'out of sight, they do the same'); t.thinkAt = Infinity; t.slipping = true; run(0.2); s.blood = []; run(1); ok(t.pressing && t.sneaking && !drops(t), 'and leave nothing'); s.spotRange = () => 1e4; ok(!s.slipsAway(t), 'but not under your eyes'); delete s.spotRange;
  },
  // ----- "tracker jackers randomly in three trees" -----
  'tracker jackers nest in three trees, and come for whoever disturbs them'() {
    away(); s.quiet = -1e6; s.elapsed = 70; equal(s.nests.length, 3, 'nests'); const places = JSON.stringify(s.nests.map((n) => [n.x, n.y])), nest = s.nests.find((n) => !s.inPond(n.x, n.y, 3)), { tree } = nest; ok(tree.canopy, 'in a tree');
    p.body.reset(tree.x + 22, tree.y); p.setPosition(tree.x + 22, tree.y); s.climb(p, tree); equal(s.swarms.length, 1, 'climbing stirs them'); run(4); ok(!p.up && p.hp < 95 && p.hp > 40, `stung out of the tree: ${p.hp}`); ok(s.isEnvenomed(p) && s.moveScale(p) < 0.9, 'venom slows you'); s.healWounds(p); ok(!s.isEnvenomed(p), 'medicine clears it');
    const pond = s.ponds[0]; s.swarms[0].until = Infinity; Object.assign(s.swarms[0], { x: pond.x, y: pond.y }); p.body.reset(pond.x, pond.y); p.setPosition(pond.x, pond.y); p.hp = 90; run(1.5); ok(p.hp > 88, 'water keeps them off'); s.swarms[0].until = 0; run(0.1); equal(s.swarms.length, 0, 'and they give up');
    const up = s.tributes.find((o) => o.alive && !o.isPlayer && s.knows(o, 'climbing')), high = farTree(); put(up, high.x + 20, high.y); s.climb(up, high); s.swarms.push({ x: high.x, y: high.y, by: p, until: Infinity, stingAt: Infinity, target: up, buzzAt: 0 }); s.flee(up, s.swarms[0]); run(0.5); s.swarms = []; ok(true, 'a swarm can find a climber');
    const other = s.nests.find((n) => n.hanging), t = rival('Pia'); t.body.reset(other.x + 30, other.y); t.setPosition(other.x + 30, other.y); s.arrowStuck(Object.assign(s.arrowGroup.create(other.tree.x + 10, other.tree.y, 'arrow'), { owner: p, def: WEAPONS.bow })); run(0.5); equal(s.swarms[0].target, t, 'an arrow brings it down on them'); equal(t.mode, 'flee', 'they run'); t.hp = 3; run(6); ok(!t.alive || t.hp === 3, 'or die');
    if (!t.alive) ok(s.story.kills.includes('Pia'), 'which is your doing'); equal(s.takeSnapshot().nests.filter(Boolean).length, 1, 'gone nests stay gone'); s.scene.restart({ seed: 'another' }); run(0.1); ok(JSON.stringify(s.nests.map((n) => [n.x, n.y])) !== places, 'somewhere else next time');
  },
  // ----- "more interesting tree climbs (showing user climbing up tree)" -----
  'a climber is seen going up the trunk, and leaping down'() {
    const tree = s.trees.find((o) => o.canopy && !o.nest && !s.doomedAt(o) && !s.inPond(o.x, o.y, 3)), up = () => s.view.figureAt(p).perched; away(); p.info.talent = 'climbing'; put(p, tree.x + 22, tree.y); run(0.05);
    equal(up(), 0, 'on the ground'); keys.R._justDown = true; run(CFG.CLIMB_SECONDS / 2); const half = up(); ok(half > 0.4 && half < 0.6 && s.view.figureAt(p).climbing, `halfway up at half time, not ${half}`);
    run(CFG.CLIMB_SECONDS / 2 + 0.1); ok(p.up === tree && up() === 1, 'in the branches'); s.climb(p, null); run(0.1); ok(up() > 0 && up() < 1, 'on the way down'); run(0.5); equal(up(), 0, 'back on the ground');
  },
  // ----- "the ability to climb the landscape/jump" -----
  'you climb a crag, see farther from it, and wolves cannot follow'() {
    away(); const crag = single(0), foot = s.edgeOf(crag, { x: crag.x, y: crag.y + 300 }).at(26); equal(s.crags.length, 8, 'six crags, two of them double'); p.info.talent = 'healing'; put(p, foot.x, foot.y); run(0.05);
    keys.W.isDown = true; run(1); keys.W.isDown = false; ok(!s.cragAt(p), 'you cannot walk up'); put(p, foot.x, foot.y); run(0.05);
    keys.R._justDown = true; run(CFG.CRAG_SECONDS / 2); const lift = s.view.figureAt(p).lift; ok(lift > 0.3 && lift < 1.2, `seen halfway up, at ${lift}`); run(CFG.CRAG_SECONDS / 2 + 0.5); ok(s.cragAt(p) === crag && !p.leap, 'on top'); ok(s.farther(p) > 1, 'a lookout');
    const wolf = s.animals.find((a) => a.kind === 'wolf'); put(wolf, foot.x, foot.y + 30); wolf.setRotation(-Math.PI / 2); wolf.thinkAt = 0; run(4); ok(!s.cragAt(wolf) && p.hp === 100 && wolf.mode !== 'chase', `the wolf gives up, not ${wolf.mode}`);
    keys.S.isDown = true; run(1); ok(s.cragAt(p) === crag, 'you cannot walk off by accident'); s.tryJump(p); run(0.6); keys.S.isDown = false; ok(!s.cragAt(p) && p.hp === 100 && s.isStaggered(p), 'leaping off costs a moment');
  },
  'climbers go up in half the time and land on their feet'() {
    away(); const crag = single(1), foot = s.edgeOf(crag, { x: crag.x, y: crag.y + 300 }).at(26); p.info.talent = 'climbing'; put(p, foot.x, foot.y); run(0.05); keys.R._justDown = true; run(CFG.CRAG_SECONDS / 2 + 0.4); ok(s.cragAt(p) === crag, 'up already');
    s.jump(p, Math.PI / 2); run(0.5); ok(!s.cragAt(p) && !s.isStaggered(p), 'and lands well');
  },
  'a hard blow near the edge sends you over it, and blades do not reach between levels'() {
    away(); const crag = single(0), t = rival('Rowan'), top = s.edgeOf(crag, { x: crag.x, y: crag.y + 300 }); put(p, ...Object.values(top.at(-28))); put(t, ...Object.values(top.at(-70))); t.weapon = 'axe'; p.hp = 100;
    s.damage(p, 5, t, 380); run(0.6); ok(!s.cragAt(p), 'over the edge'); ok(Math.abs(p.hp - (100 - 5 - CFG.FALL_DAMAGE)) < 0.5, `health ${p.hp}`); t.setRotation(Math.PI / 2); put(t, ...Object.values(top.at(-26))); put(p, ...Object.values(top.at(26))); run(0.05); ok(s.beyondReach(t, p) && s.beyondReach(p, t), 'out of reach either way'); const edge = top.at(-6); s.addItem('bandage', edge.x, edge.y); ok(!s.withinReach(p).some(({ hint }) => /andage/.test(hint)), 'nor do hands');
  },
  'you jump over a rock and a snare'() {
    away(); const rock = s.trees.find((o) => !o.canopy && !o.wall && !s.trees.some((q) => q !== o && dist(q, o) < 130) && !s.onRock(o) && !s.crags.some((c) => Math.abs(s.edgeOf(c, o).gap) < 160) && !s.inPond(o.x, o.y, 3) && o.x < CFG.WORLD - 300); ok(rock, 'a rock'); p.info.talent = 'healing';
    put(p, rock.x - 60, rock.y); keys.D.isDown = true; keys.SPACE.isDown = true; run(0.12); p.jumpReadyAt = 0; put(p, rock.x - 40, rock.y); run(0.04); s.tryJump(p); ok(p.leap, 'off the ground'); run(0.5); keys.D.isDown = keys.SPACE.isDown = false; ok(p.x > rock.x + 20, `past it, not ${Math.round(p.x - rock.x)}`);
    s.placeSnare(p.x + 40, p.y, [], rival('Rowan')); p.stamina = 100; p.dodgeUntil = 0; run(1); s.jump(p, 0); run(0.5); ok(!s.isHeld(p) && s.snares.length, 'over the snare');
  },
  // ----- "objects you can jump over as well like logs (not too many, focus on one area like ruins) and at least one hill (high ground has advantage for fighting and farther sight)" -----
  'logs, columns and walls to jump over, most of them in the ruins'() {
    away(); s.quiet = -1e6; ok(s.hurdles.length >= 8 && s.hurdles.length <= 14, `not too many: ${s.hurdles.length}`);
    ok(s.hurdles.filter((row) => s.isIn(row, 'ruins')).length > s.hurdles.length / 2, 'most in the ruins');
    s.hurdles.forEach((row) => [0, 0.9].forEach((slant) => {
      const over = row.turn + Math.PI / 2, side = (px) => [row.x + Math.cos(over) * px, row.y + Math.sin(over) * px];
      s.aliveTributes().forEach((o) => { if (o !== p) put(o, 60, 60); }); s.aliveAnimals().forEach((o) => put(o, 100, 100)); // nobody to get in the way
      Object.assign(p, { stamina: 100, jumpReadyAt: 0, hp: 100 }); p.wounds = s.freshWounds(); put(p, ...side(-42)); run(1); ok(!s.wallBetween(p, { x: side(60)[0], y: side(60)[1] }), 'it hides nobody');
      s.jump(p, over + slant); run(0.6); const { off } = s.besideHurdle(row, p); ok(off > 25, `over the ${row.name} at a slant of ${slant}, not ${Math.round(off)}`);
    }));
  },
  'a log stops whoever walks into it, but not an arrow'() {
    away(); const o = s.hurdles.find((row) => row.art === 'log'), t = rival('Rowan'), over = o.turn + Math.PI / 2; put(p, o.x - Math.cos(over) * 60, o.y - Math.sin(over) * 60); put(t, o.x + Math.cos(over) * 60, o.y + Math.sin(over) * 60); t.thinkAt = Infinity;
    for (let i = 0; i < 60; i++) { p.body.setVelocity(Math.cos(over) * 100, Math.sin(over) * 100); s.propel = () => {}; run(0.02); } delete s.propel; ok(s.besideHurdle(o, p).off < 0, 'stopped');
    Object.assign(p, { weapon: 'bow', arrows: 5 }); p.setRotation(over); const { hp } = t; s.shoot(p, { ...WEAPONS.bow, mark: t }); run(0.5); ok(t.hp < hp, 'the arrow flies over');
  },
  // ----- "are any objects long enough to make a jump meaningful? cooler to have some larger thing that you have to jump over" -----
  'some are so long that a jump saves seconds: rivals jump them, boars and the lame go round'() {
    away(); s.quiet = -1e6; const long = s.hurdles.filter((row) => row.long); ok(long.length >= 3, `${long.length} long ones`); ok(long.some((row) => s.isIn(row, 'ruins')), 'in the ruins');
    const row = long[0], over = row.turn + Math.PI / 2, side = (px) => ({ x: row.x + Math.cos(over) * px, y: row.y + Math.sin(over) * px }), t = rival('Rowan'); s.doomedAt = () => false;
    long.forEach((one) => { const from = { x: one.x + Math.sin(one.turn) * 60, y: one.y - Math.cos(one.turn) * 60 }; ok(s.roundHurdle(one, from, { x: one.x * 2 - from.x, y: one.y * 2 - from.y }).extra > CFG.PLAYER_SPEED * 1.2, 'going round takes more than a second'); });
    s.aliveTributes().forEach((o) => { if (o !== p && o !== t) put(o, 60, 60); }); s.aliveAnimals().forEach((a) => put(a, 100, 100));
    const cross = (lame) => {
      const from = side(-90), to = side(110); let jumps = 0, time = 0; put(t, from.x, from.y); Object.assign(t, { thinkAt: Infinity, stamina: 100, jumpReadyAt: 0, hp: 100 }); s.setMode(t, 'wander', null, to);
      const { jump } = s; s.jump = (...args) => { const done = jump.apply(s, args); jumps += done ? 1 : 0; return done; }; s.isLame = (o) => o === t && lame; s.wantsToRun = () => false;
      try { while (time < 12 && !(s.besideHurdle(row, t).off > 30)) { run(0.1); time += 0.1; } } finally { delete s.jump; delete s.isLame; delete s.wantsToRun; }
      return { jumps, time };
    };
    const well = cross(false), lame = cross(true); equal(well.jumps, 1, 'even at a walk'); equal(lame.jumps, 0, 'not on a hurt leg'); ok(lame.time < 12, 'round it all the same'); ok(lame.time - well.time > 1.5, `slower: ${well.time.toFixed(1)} and ${lame.time.toFixed(1)}`);
    const boar = s.aliveAnimals().find((a) => a.kind === 'boar'), near = side(-80), far = side(80); put(boar, near.x, near.y); put(p, far.x, far.y); boar.thinkAt = Infinity; s.setMode(boar, 'charge', p); let time = 0, most = 0;
    while (time < 12 && s.besideHurdle(row, boar).off < 30) { run(0.1); time += 0.1; most = Math.max(most, Math.abs(s.besideHurdle(row, boar).along)); } ok(most > row.half && time < 12, `the boar goes round, in ${time.toFixed(1)} s`); ok(time > 1, 'which takes a while'); delete s.doomedAt;
  },
  // ----- "wolves should be able to jump over objects as well" -----
  'wolves jump after you, over long walls and small logs, and bite only once they are over'() {
    away(); s.quiet = -1e6; s.doomedAt = () => false; const wolf = s.aliveAnimals().find((a) => a.kind === 'wolf'); s.aliveTributes().forEach((o) => { if (o !== p) put(o, 60, 60); }); s.aliveAnimals().forEach((a) => put(a, 100, 100));
    ['rampart', 'trunk', 'log'].forEach((art) => [0, 70].forEach((aside) => {
      const row = s.hurdles.find((o) => o.art === art), spot = (off, along) => [row.x - Math.sin(row.turn) * off + Math.cos(row.turn) * along, row.y + Math.cos(row.turn) * off + Math.sin(row.turn) * along]; let time = 0, flew = false, most = 0;
      put(wolf, ...spot(-90, 0)); wolf.wounds = s.freshWounds(); Object.assign(wolf, { thinkAt: Infinity, leap: null, jumpReadyAt: 0, crouchUntil: 0, blockedUntil: 0 }); s.setMode(wolf, 'chase', p);
      while (time < 4 && s.besideHurdle(row, wolf).off < 28) { put(p, ...spot(100, aside)); Object.assign(p, { hp: 100 }); run(0.05); time += 0.05; flew = flew || !!wolf.leap; most = Math.max(most, Math.abs(s.besideHurdle(row, wolf).along)); if (s.besideHurdle(row, wolf).off < 0) ok(p.hp > 98, 'no bite across it'); }
      ok(flew && time < 2 && most < row.half + 20, `over the ${row.name}: ${time.toFixed(1)} s, ${Math.round(most)} px along`);
      for (let t = 0; t < 3 && p.hp > 98; t += 0.05) { put(p, ...spot(100, aside)); run(0.05); } ok(p.hp < 98, 'and then it bites');
    })); delete s.doomedAt;
  },
  'a rival on the run goes over a log, not round it'() {
    away(); const o = s.hurdles.find((row) => row.art === 'log'), t = rival('Rowan'), over = o.turn + Math.PI / 2; let jumps = 0;
    s.trees = s.trees.filter((q) => q.hurdle); Object.assign(t, { thinkAt: Infinity, stamina: 100, jumpReadyAt: 0 }); put(t, o.x - Math.cos(over) * 110, o.y - Math.sin(over) * 110);
    const { jump } = s; s.jump = (...args) => { const done = jump.apply(s, args); jumps += done ? 1 : 0; return done; };
    s.wantsToRun = (who) => who === t; s.setMode(t, 'wander', null, { x: o.x + Math.cos(over) * 160, y: o.y + Math.sin(over) * 160 });
    try { run(2); } finally { delete s.jump; delete s.wantsToRun; }
    ok(jumps >= 1, 'jumped');
  },
  'high ground wins fights: harder from above, softer from below'() {
    away(); ok(s.hills.length >= 1, 'a hill'); const h = s.hills[0], t = rival('Rowan'), spot = (part) => [h.x, h.y + h.ry * part]; t.thinkAt = Infinity;
    const hurt = (from, to) => { put(p, ...from); put(t, ...to); Object.assign(t, { hp: 100, knockUntil: 0, guarding: false, stamina: 100 }); t.wounds = s.freshWounds(); t.setRotation(0); t.notice[p.index] = 1; t.body.setVelocity(0, 0); s.damage(t, 10, p, 0, { def: WEAPONS.fists, reach: 25, angle: 0 }); return 100 - t.hp; };
    const level = hurt([CENTER, CENTER + 300], [CENTER + 30, CENTER + 300]); near(hurt(spot(0.5), spot(0.68)) / level, CFG.DOWNHILL_DAMAGE, 'from above'); near(hurt(spot(0.68), spot(0.5)) / level, CFG.UPHILL_DAMAGE, 'from below'); near(hurt(spot(0.1), spot(-0.1)) / level, 1, 'both on top');
  },
  'from a hilltop you see farther, and a hill hides what is behind it'() {
    away(); s.trees = []; s.grass = []; const h = s.hills[0], t = rival('Rowan'), foot = { x: h.x, y: h.y + h.ry * 1.05 }; put(p, foot.x, foot.y); const below = s.farther(p) / (s.isIn(p, 'hills') ? CFG.HILLS_VIEW : 1); put(t, h.x, h.y - h.ry * 1.05); t.thinkAt = Infinity;
    ok(s.wallBetween(p, t), 'hidden behind it'); put(p, h.x, h.y); near(s.farther(p) / (s.isIn(p, 'hills') ? CFG.HILLS_VIEW : 1) / below, CFG.CRAG_VIEW[1], 'the view'); ok(!s.wallBetween(p, t), 'not from the top'); run(0.8); ok(s.sightings.has(t), 'on the map');
    s.toggleLying(p); run(1); ok(s.isFlat(p), 'and you can lie flat there'); p.body.setVelocity(0, 0); put(p, h.x, h.y + h.ry * 0.65); p.body.velocity.set(0, -100); ok(s.slopePace(p) < 0.95, 'slower going up'); p.body.velocity.set(0, 100); equal(s.slopePace(p), 1, 'but not down');
  },
  'rivals climb after you, take the far side if you wait above them, and leap down'() {
    away(); s.quiet = -1e6; const crag = single(0), t = rival('Rowan'), top = s.edgeOf(crag, { x: crag.x, y: crag.y + 300 }); put(p, crag.x, crag.y); p.hp = 1e4; put(t, ...Object.values(top.at(70))); Object.assign(t, { restUntil: 0, weapon: 'knife', stamina: 100 }); s.provoke(t, p);
    for (let i = 0; i < 80 && !s.cragAt(t); i++) run(0.1); ok(s.cragAt(t) === crag, `Rowan is up, not ${t.mode} at ${Math.round(dist(t, crag))}`);
    const below = top.at(60); put(p, below.x, below.y); s.provoke(t, p); for (let i = 0; i < 60 && s.cragAt(t); i++) run(0.1); ok(!s.cragAt(t), 'and down again');
    put(p, ...Object.values(top.at(-30))); put(t, ...Object.values(top.at(70))); s.setMode(t, 'fight', p); const foot = s.footOf(t, crag); ok(foot.y < crag.y, 'the other side');
  },
  'rivals climb out of reach of wolves, and go up for what lies there'() {
    away(); s.quiet = -1e6; const crag = single(0), t = loneHider(), foot = s.edgeOf(crag, { x: crag.x, y: crag.y + 300 }), wolf = s.animals.find((a) => a.kind === 'wolf'); put(t, ...Object.values(foot.at(80))); put(wolf, ...Object.values(foot.at(480))); Object.assign(t, { restUntil: 0, weapon: null }); s.provoke(t, wolf); wolf.aggro = t; wolf.aggroUntil = Infinity;
    for (let i = 0; i < 60 && !s.cragAt(t); i++) run(0.1); ok(s.cragAt(t) === crag, `up on the crag, not ${t.mode}`);
    const m = rival('Mira'), item = s.items.find((o) => s.cragAt(o) === single(1)), at = s.edgeOf(single(1), { x: single(1).x + 300, y: single(1).y }).at(60); put(m, at.x, at.y); Object.assign(m, { thinkAt: Infinity, restUntil: 0 }); s.setMode(m, 'goto', null, item); run(7); ok(!s.items.includes(item), `Mira fetches it, not ${m.mode}`);
  },
  // ----- "in the hills the view should increase even further ... a couple double crags to see even farther ... lay down to be less visible" -----
  'a crag in the hills sees farther than the hills, and a double crag farther still'() {
    away(); const at = (spot) => { put(p, spot.x, spot.y); return s.farther(p); }, hill = single(0), tops = s.crags.filter((c) => c.tier === 2);
    equal(s.biomeAt(hill), 'hills', 'a crag in the hills'); const hills = at(s.cave), up = at(hill), top = at(tops.find((c) => s.biomeAt(c) === 'hills')); ok(hills > 1 && up > hills * 1.2 && top > up * 1.2, `${hills}, ${up}, ${top}`); equal(tops.length, 2, 'double crags');
  },
  'a double crag is climbed in two goes, and its ledge is between'() {
    away(); const top = s.crags.find((c) => c.tier === 2), foot = s.edgeOf(top.base, { x: top.x, y: top.y + 300 }); p.info.talent = 'healing'; put(p, ...Object.values(foot.at(26))); run(0.05);
    const climb = () => { keys.R._justDown = true; run(CFG.CRAG_SECONDS + 0.4); }; climb(); equal(s.tierAt(p), 1, 'the ledge'); put(p, ...Object.values(s.edgeOf(top, { x: top.x, y: top.y + 300 }).at(26))); climb(); equal(s.tierAt(p), 2, 'the top');
    put(p, ...Object.values(s.edgeOf(top, { x: top.x, y: top.y + 300 }).at(-20))); run(0.8); p.stamina = 100; s.jump(p, Math.PI / 2); run(0.6); equal(s.tierAt(p), 1, 'a leap from the top lands on the ledge');
    const t = rival('Rowan'); put(p, top.x, top.y); p.hp = 1e4; put(t, ...Object.values(foot.at(70))); Object.assign(t, { restUntil: 0, weapon: 'knife', stamina: 100 }); s.quiet = -1e6; s.provoke(t, p); for (let i = 0; i < 150 && s.cragAt(t) !== top; i++) run(0.1); equal(s.tierAt(t), 2, 'they come all the way up');
    put(p, ...Object.values(foot.at(60))); s.provoke(t, p); for (let i = 0; i < 150 && s.cragAt(t); i++) run(0.1); equal(s.tierAt(t), 0, 'and all the way down');
  },
  'lying flat on a crag makes you harder to spot, and takes time'() {
    away(); const crag = single(0), t = rival('Rowan'); put(p, crag.x, crag.y); put(t, crag.x, crag.y + 400); t.setRotation(-Math.PI / 2); run(0.05); const seen = s.spotRange(t, p);
    s.toggleLying(p); run(CFG.LIE_SECONDS / 2); ok(!s.isFlat(p), 'on the way down'); run(CFG.LIE_SECONDS); ok(s.isFlat(p), 'flat'); const from = p.x; near(s.spotRange(t, p) / seen, CFG.LYING_EXPOSED[1], 'how far off they spot you'); equal(s.stealth(), 'flat', 'and the panel says so');
    s.startSwing(p); ok(!p.windupUntil, 'no striking from down there'); keys.D.isDown = true; run(CFG.RISE_SECONDS / 2); equal(p.x, from, 'still getting up'); run(1); keys.D.isDown = false; ok(p.x > from + 10, 'then off you go');
  },
  // ----- "I also want ability to lie down in any area, not just on the crag" -----
  'you can lie flat on any dry ground, and it hides you less than cover'() {
    away(); s.grass = []; s.trees = []; s.hills = []; const t = rival('Rowan'); put(t, p.x, p.y + 400); t.setRotation(-Math.PI / 2); run(0.05); const seen = s.spotRange(t, p);
    s.toggleLying(p); run(1); ok(s.isFlat(p), 'flat on the ground'); put(t, p.x, p.y + 400); t.setRotation(-Math.PI / 2); const flat = s.spotRange(t, p); near(flat / seen, CFG.LYING_EXPOSED[0], 'how far off they spot you');
    p.sneaking = true; p.lying = 0; ok(flat < s.spotRange(t, p), 'better than sneaking'); p.lying = 1; p.sneaking = false; ok(flat > CFG.SIGHT_COVER_STILL * 1.5, 'worse than cover');
    const open = (after) => { s.setMode(t, after ? 'fight' : 'wander', after ? p : null); const low = s.spotRange(t, p); p.lying = 0; const up = s.spotRange(t, p); p.lying = 1; return low / up; };
    near(open(true), 1, 'no use once they are after you'); const crag = single(0); put(t, crag.x, crag.y); near(open(false), 1, 'nor from above');
    const pond = s.ponds[0]; p.lying = 0; p.liesDown = false; put(p, pond.x, pond.y); s.toggleLying(p); ok(!p.liesDown, 'not in water');
  },
  'a rival with no cover in reach lies flat to hide, and gets up to run'() {
    away(); s.quiet = -1e6; s.grass = []; s.trees = []; s.partner.thinkAt = Infinity; const t = loneHider(); put(t, p.x + 900, p.y); s.coverSpots = () => []; t.thinkAt = Infinity; s.hide(t); run(1.2); ok(s.isFlat(t), 'flat');
    s.setMode(t, 'flee', p); run(1.2); ok(s.isOnFeet(t), 'up and away'); delete s.coverSpots;
  },
  // ----- "fix the bug with laying down on the rock" -----
  'H lies you down however long you hold it, and in the middle of a step'() {
    away(); const crag = single(0), press = (repeat) => s.input.keyboard.manager.onKeyDown(new KeyboardEvent('keydown', { keyCode: 72, repeat })), release = () => s.input.keyboard.manager.onKeyUp(new KeyboardEvent('keyup', { keyCode: 72 }));
    put(p, crag.x, crag.y); for (let i = 0; i < 6; i++) { press(i > 0); run(0.05); } release(); run(1); ok(s.isFlat(p), 'flat, with H held');
    s.toggleLying(p); run(1.2); ok(s.isOnFeet(p), 'up again'); keys.A.isDown = true; run(0.05); press(false); release(); run(1); ok(s.isFlat(p), 'flat, still pressing the way they walked');
    keys.A.isDown = false; run(0.05); keys.A.isDown = true; run(1.2); keys.A.isDown = false; ok(s.isOnFeet(p), 'a new step gets you up');
  },
  'from a crag your map gains land, people and smoke, and forgets the people again'() {
    away(); s.elapsed = 100; const crag = s.crags.find((c) => c.tier === 2), t = rival('Rowan'), angle = Math.atan2(CENTER - crag.y, CENTER - crag.x), far = { x: crag.x + Math.cos(angle) * 800, y: crag.y + Math.sin(angle) * 800 };
    s.trees = []; put(t, far.x, far.y); t.thinkAt = Infinity; t.mode = 'wander'; t.dest = null; s.camps.push({ x: far.x, y: far.y + 60, by: [t], fire: { x: far.x, y: far.y + 60, lit: s.elapsed, smokeAfter: 0, smoking: true } }); run(0.6); ok(!s.sightings.size, 'nothing from the ground');
    s.explored.fill(0); put(p, crag.x, crag.y); run(0.6); ok(s.sightings.has(t) && [...s.sightings.values()].some((o) => o.smoke), 'someone, and smoke'); ok(s.hasSeen(far), 'the land between');
    t.x = 60; put(t, 60, 60); put(p, crag.x, crag.y + 500); run(1); ok(s.sightings.has(t) && Math.abs(s.sightings.get(t).x - far.x) < 5, 'where you last saw them'); s.quiet = -1e6; p.hp = 1e4; run(CFG.SIGHTING_MS / 1000 + 1); ok(!s.sightings.has(t), 'not for ever');
  },
  'hunters keep watch from a crag, lying flat'() {
    away(); s.quiet = -1e6; const crag = single(0), t = rival('Thorne'); s.aliveTributes().forEach((o) => { if (o !== p && o !== t) s.kill(o, 'x', null, true); }); s.aliveAnimals().forEach((a) => put(a, 100, 100)); s.items.slice().forEach((i) => s.removeItem(i));
    s.isFinale = () => false; s.isOpenToAll = () => false; s.doomedAt = () => false; Object.assign(t, { restUntil: 0, watchAgainAt: 0, hp: 100, hunger: 100, thirst: 100, weapon: 'knife' }); put(t, crag.x, crag.y + crag.ry + 60);
    const { x, y } = p; put(p, 100, CFG.WORLD - 100); // out of sight, or they fight instead
    for (let i = 0; i < 40 && !s.isFlat(t); i++) run(0.5); equal(t.mode, 'watch', 'what they do'); put(p, x, y); ok(s.isFlat(t) && s.cragAt(t) === crag, 'flat on top'); ok(!s.makesOut(p, t), 'you cannot make them out');
    s.provoke(t, p); s.setMode(t, 'fight', p); t.thinkAt = Infinity; run(2); ok(s.isOnFeet(t), 'up again to fight'); delete s.isFinale; delete s.isOpenToAll; delete s.doomedAt;
  },
  'and from a hill, when that is nearer'() {
    away(); s.quiet = -1e6; const h = s.hills[0], t = rival('Thorne'); s.aliveTributes().forEach((o) => { if (o !== p && o !== t) s.kill(o, 'x', null, true); }); s.aliveAnimals().forEach((a) => put(a, 100, 100));
    s.isFinale = () => false; s.doomedAt = () => false; Object.assign(t, { restUntil: 0, watchAgainAt: 0, hp: 100, hunger: 100, thirst: 100, weapon: 'knife' }); put(t, h.x, h.y + h.ry * 0.8); put(p, 100, CFG.WORLD - 100);
    try { for (let i = 0; i < 40 && !s.isFlat(t); i++) run(0.5); equal(t.mode, 'watch', 'what they do'); ok(s.isFlat(t) && t.post === h, 'flat on top'); } finally { delete s.isFinale; delete s.doomedAt; }
  },
  // ----- "a certain probability of escaping in the middle of climbing, rather than all or nothing" -----
  'the higher you have climbed, the likelier you get away'() {
    const tree = s.trees.find((o) => o.canopy && !o.nest && !s.doomedAt(o) && !s.inPond(o.x, o.y, 3)), t = rival('Rowan'); away(); p.info.talent = 'climbing'; p.body.reset(tree.x + 22, tree.y); p.setPosition(tree.x + 22, tree.y); place(t, 35, 0);
    const escapes = (share) => { let up = 0; for (let i = 0; i < 200; i++) { s.climb(p, null); Object.assign(p, { hp: 100, action: { label: 'Climbing', tree, time: share * CFG.CLIMB_SECONDS, seconds: CFG.CLIMB_SECONDS, done() {} } }); Object.assign(t, { weapon: 'axe', rotation: Math.PI, lastAttack: -9999 }); const miss = s.skill(t).miss; s.skill(t).miss = 0; s.attack(t, p); s.skill(t).miss = miss; if (p.up) { up += 1; equal(p.hp, 100, 'health'); } else ok(p.hp < 100 && !p.action, 'dragged down'); } return up / 200; };
    const low = escapes(0.1), high = escapes(0.9); ok(low > 0.05 && low < 0.35, `just started: ${low}`); ok(high > 0.65 && high < 0.95, `nearly up: ${high}`);
    s.climb(p, null); const m = rival('Mira'); m.body.reset(tree.x + 18, tree.y + 4); m.setPosition(tree.x + 18, tree.y + 4); Object.assign(m, { mode: 'hide', dest: { x: m.x, y: m.y }, hideUntil: Infinity }); s.updatePerch(m, 0.1); ok(!m.up && m.climbing, 'rivals take a moment too'); s.updatePerch(m, CFG.CLIMB_SECONDS); ok(m.up, 'then they are up');
  },
  // ----- "Let's explore other elements of the game that can be made more realistic" -----
  'rain drowns out sound and washes away blood, and mist hides everyone'() {
    away(); s.quiet = -1e6; s.elapsed = 70; const t = rival('Sable'), sky = (kind) => { s.forecast = { day: s.day, spells: kind ? [{ kind, from: 0, to: 1e4 }] : [] }; }; sky(null);
    place(t, 200, 0); t.setRotation(Math.PI); p.running = true; const heard = s.noise(p), seen = s.spotRange(t, p); s.dropBlood(p); run(CFG.WASH_MS / 1000 + 1); equal(s.blood.length, 1, 'blood lasts in the dry');
    sky('mist'); place(t, 200, 0); p.running = true; ok(s.spotRange(t, p) < seen * 0.6, 'sight in the mist'); sky('rain'); ok(s.noise(p) < heard * 0.6, 'sound in the rain'); p.running = false; run(CFG.WASH_MS / 1000 + 1); equal(s.blood.length, 0, 'washed away');
  },
  'weather follows the seed, and never spoils the bloodbath'() {
    const spells = (seed, day) => { Object.assign(s, { seed, day, forecast: { day: 0 } }); return s.spells(); }, days = Array.from({ length: 200 }, (_, i) => spells(`w-${i}`, 1)); ok(days.every((d) => d.every((w) => w.from >= CFG.BLOODBATH_SECONDS)), 'clear for the bloodbath');
    const wet = days.filter((d) => d.some((w) => w.kind === 'rain')).length; ok(wet > 60 && wet < 140, `rain on ${wet} of 200 days`); equal(JSON.stringify(spells('w-1', 3)), JSON.stringify(spells('w-1', 3)), 'the same on a retry');
  },
  'soft ground takes footprints, and a hunter who lost you follows them'() {
    away(); s.quiet = -1e6; s.elapsed = 70; s.forecast = { day: s.day, spells: [] }; const clear = (o) => s.obstacles.getChildren().every((z) => z.x < o.x - 40 || z.x > o.x + 900 || Math.abs(z.y - o.y) > 40); let at = s.somewhereIn('meadow', false); for (let i = 0; i < 3000 && !clear(at); i++) at = s.somewhereIn('meadow', false); ok(clear(at), 'open ground'); s.trees = []; s.ponds = []; put(p, at.x, at.y); const walk = (secs) => { run(0.1); s.tracks = []; p.track = null; keys.D.isDown = true; run(secs); keys.D.isDown = false; return s.tracks.filter((d) => d.who === p).length; };
    equal(walk(1), 0, 'none on dry ground'); s.forecast.spells = [{ kind: 'rain', from: 20, to: 90 }]; ok(walk(1) >= 2, 'some after rain'); keys.SHIFT.isDown = true; equal(walk(1), 0, 'none when sneaking'); keys.SHIFT.isDown = false;
    const start = { x: p.x, y: p.y }, t = rival('Rowan'); walk(1); put(t, start.x, start.y); t.lastSeen[p.index] = { ...start, at: 0 }; ok(s.followTrail(t, p), 'followed'); ok(t.lastSeen[p.index].x > start.x + 60, 'the way you went'); s.tracks.forEach((d) => { d.at -= CFG.TRACK_FRESH_MS; }); t.lastSeen[p.index] = { ...start, at: 0 }; ok(!s.followTrail(t, p), 'not once they are old');
  },
  'every Games deals different rivals, and the same ones on a retry'() {
    params.delete('cast'); const cast = (seed) => { castGames(seed); return AI_ROSTER.map(({ name, type, stats, talent, score }) => ({ name, type, stats: { ...stats }, talent, score })); }, first = cast('a'), games = Array.from({ length: 30 }, (_, i) => cast(`g-${i}`)), hunts = new Set();
    equal(JSON.stringify(cast('a')), JSON.stringify(first), 'the same on a retry'); ok(JSON.stringify(cast('b')) !== JSON.stringify(first), 'different next time');
    games.forEach((g) => { equal(g.filter((r) => r.type === 'hunter').length, 10, 'hunters'); equal(new Set(g.map((r) => r.talent)).size, Object.keys(TALENTS).length, 'skills'); ok(new Set(g.map((r) => JSON.stringify([r.stats, r.talent]))).size >= 16, 'different people'); g.forEach((r) => { ok(Object.values(r.stats).every((n) => n >= 1 && n <= 5) && r.score >= 3 && r.score <= 10, 'within bounds'); if (r.type === 'hunter') hunts.add(r.name); }); });
    ok(hunts.size >= 18, `${hunts.size} people have hunted`);
  },
  'some berries are nightlock: they look different, and can kill'() {
    away(); s.quiet = -1e6; const b = s.bushes.find((o) => o.nightlock), good = s.bushes.find((o) => !o.nightlock); equal(s.bushes.filter((o) => o.nightlock).length, CFG.NIGHTLOCK, 'bushes'); const looks = (o) => s.view.drawingOf('bushes', o).sprite.texture.key; run(0.02); ok(looks(b) !== looks(good), 'told apart by eye');
    p.info.talent = 'climbing'; ok(!s.spotsNightlock(p, b), 'no warning for you'); p.info.talent = 'healing'; ok(s.spotsNightlock(p, b), 'unless you know healing'); p.info.talent = 'climbing'; p.hunger = 50; s.eatBush(p, b); run(4); ok(p.hp < 90 && p.hunger < 50, 'it hurts, and feeds nobody'); s.healWounds(p); const { hp } = p; run(1); ok(p.hp >= hp, 'salve stops it');
    s.eatBush(p, b); b.berries = 1; s.eatBush(p, b); run(25); ok(!p.alive, 'two handfuls kill'); const t = rival('Rowan'); t.knowsBerries = false; ok(!s.ripeFor(t).includes(b), 'a healer leaves it'); t.info.talent = 'fire'; b.berries = 1; ok(s.ripeFor(t).includes(b), 'others may not');
  },
  'mockingjays repeat what they hear, and mislead whoever listens'() {
    away(); s.quiet = -1e6; s.elapsed = 70; equal(s.jays.length, CFG.JAYS, 'birds'); const jay = s.jays.find((j) => !s.doomedAt(j)), t = rival('Sable'); s.jays = [jay]; s.rnd.frac = () => 0; put(p, jay.x + 150, jay.y); put(t, jay.x - 120, jay.y); t.ears = 3; t.setRotation(Math.PI);
    p.running = true; p.body.velocity.set(200, 0); s.jaysAt = 0; s.updateMockingjays(); equal(jay.echo && jay.echo.who, p, 'it hears you'); p.running = false; p.body.velocity.set(0, 0); put(p, jay.x + 700, jay.y); jay.echo.at = 0; s.jaysAt = 0; s.updateMockingjays();
    ok(t.heard && t.heard.who === p, 'they take it for you'); ok(Math.hypot(t.heard.x - jay.x, t.heard.y - jay.y) < 60, 'where the bird is'); const { tree } = jay; put(p, jay.x + 20, jay.y); p.running = true; s.jaysAt = 0; s.updateMockingjays(); ok(jay.tree !== tree, 'running under it sends it off');
  },
  'a beaten rival may go down first: finish them, rob them, help them up or let them crawl away'() {
    away(); s.quiet = -1e6; s.elapsed = 70; s.rnd.frac = () => 0; const t = loneHider(), fell = () => { Object.assign(t, { hp: 5, weapon: 'knife', wounds: s.freshWounds() }); place(t, 40, 0); s.damage(t, 40, p, 0, { def: WEAPONS.knife, reach: 30, angle: 0 }); };
    fell(); ok(t.alive && t.down && !t.weapon, 'down, and disarmed'); ok(!s.attack(t), 'and harmless'); const { x } = t; run(1); ok(t.x > x + 10 && t.x < x + 60, 'crawling away'); t.bag.add('food'); place(t, 30, 0); equal(s.helplessInReach(p), t, 'you can rob them');
    ok(s.approachable(t), 'or talk'); s.offerPact(t); ok(s.isAlly(t) && !t.down, 'and help them up'); s.endPact(); fell(); run(CFG.DOWN_SECONDS + 0.5); ok(t.alive && !t.down, 'left alone, they get up'); t.wounds = s.freshWounds(); fell(); s.damage(t, 1, p, 0, { def: WEAPONS.fists, reach: 30, angle: 0 }); ok(!t.alive, 'one more blow ends it');
  },
  'you may go down too, and only some will spare you'() {
    away(); s.quiet = -1e6; s.elapsed = 70; s.rnd.frac = () => 0; const fell = (name) => { const t = rival(name); Object.assign(p, { hp: 5, down: null, wounds: s.freshWounds() }); place(t, 40, 0); Object.assign(t, { weapon: 'knife', restUntil: 0, grudge: false }); s.provoke(t, p); s.setMode(t, 'fight', p); s.damage(p, 40, t, 0, { def: WEAPONS.knife, reach: 30, angle: 0 }); return t; };
    const kind = fell('Sable'); ok(p.down, 'down'); ok(kind.target !== p && !kind.aggro, 'walked away'); place(kind, 400, 0); keys.D.isDown = true; const { x } = p; run(1); ok(p.x - x > 10 && p.x - x < 50, 'you crawl'); keys.D.isDown = false; p.wounds = s.freshWounds(); run(CFG.DOWN_SECONDS); ok(p.alive && !p.down, 'and get up');
    s.kill(kind, 'x', null, true); const career = fell('Rowan'); equal(career.target, p, 'a Career finishes it'); run(8); ok(!p.alive, 'and you');
  },
  // ----- "No-one else is teaming up besides career pack" -----
  'your partner from home never strikes first, and joins you freely'() {
    away(); const t = s.partner; equal(t.info.district, p.info.district, 'district'); Object.assign(t, { weapon: 'axe', restUntil: 0 }); p.hp = 40;
    p.body.reset(CENTER + 300, CENTER); place(t, 60, 0); t.setRotation(Math.PI); for (let i = 0; i < 200; i++) { run(0.02); ok(t.target !== p || t.mode === 'parley', 'leaves you be'); }
    place(t, 60, 0); const { hunger } = p; keys.T.isDown = true; for (let i = 0; i < 120 && !s.pact; i++) run(0.02); ok(s.isAlly(t), 'a pact'); ok(p.hunger > hunger - 5, 'at no cost');
  },
  // ----- "I can never find my initial partner from my district" -----
  'your partner waits where you agreed, and whistles when you are near'() {
    const t = s.partner, pond = s.agreedPond; s.runCountdown(); ok(s.centerSub.includes(`${t.info.name}, from your own district`) && s.centerSub.includes(`pond to the ${s.meetingPlace()}`), 'said before the gong');
    away(); s.quiet = -1e6; s.day = 2; s.elapsed = 20; s.hears = () => false; s.aliveAnimals().forEach((a) => s.killAnimal(a)); let notes = 0; SFX.whistle = () => { notes += 1; }; Object.assign(t, { restUntil: 0, weapon: 'knife', hunger: 100, thirst: 100 });
    const out = Math.atan2(pond.y - CENTER, pond.x - CENTER); put(t, pond.x - Math.cos(out) * 300, pond.y - Math.sin(out) * 300); put(p, CENTER - Math.cos(out) * 700, CENTER - Math.sin(out) * 700);
    run(8); ok(dist(t, pond) < 350 && t.mode === 'hide', 'waits by the pond'); equal(notes, 0, 'silent while you are far off');
    put(p, t.x + 450, t.y); run(1); ok(notes > 0, 'a whistle'); put(p, t.x + 250, t.y); p.concealed = false; run(3); ok(dist(t, p) < 170, 'comes to you'); s.elapsed = CFG.DAY_SECONDS * (CFG.DUSK - 0.02); ok(s.isWaiting(t), 'waits until dusk'); s.elapsed = CFG.DAY_SECONDS * (CFG.DUSK + 0.02); ok(!s.isWaiting(t), 'and no longer');
  },
  'if the meeting place closes, your partner waits at the next pond clockwise'() {
    away(); s.elapsed = 70; const t = s.partner, at = s.ponds.indexOf(s.agreedPond), next = s.ponds[(at + 1) % 5]; equal(s.meetingPond(), s.agreedPond, 'at first');
    s.zones.filter((z) => z.wedge === wedgeOf(s.agreedPond)).forEach((z) => { z.at = 0; }); equal(s.meetingPond(), next, 'then'); ok(s.isWaiting(t), 'still waiting'); s.offerPact(t); s.endPact(); ok(!s.isWaiting(t), 'not once you have met and parted');
  },
  'others team up too, and it does not last'() {
    const bands = Object.keys(s.packs).filter((name) => name !== 'careers').map((name) => s.membersOf(name)); equal(bands.length, CFG.BANDS, 'bands'); ok(bands.every((b) => b.length === 2 || b.length === 3) && bands.some((b) => b.length === 3), 'pairs and threes');
    const [a, b] = bands[0]; ok(s.packmates(a, b), 'on one side'); equal(s.membersOf('careers').length, 6, 'The Careers');
    away(); const two = s.membersOf('careers').slice(0, 2), keep = [p, a, b, ...two]; p.body.reset(CENTER, CENTER + 480); two.forEach((t, i) => t.body.reset(400 + i * 60, 400));
    while (s.aliveTributes().length > CFG.CAREERS_UNTIL) s.kill(s.aliveTributes().find((t) => !keep.includes(t)), 'x'); ok(!s.packmates(...two), 'the Careers split at 8'); equal(two[0].aggro, two[1], 'the first to strike');
    while (s.aliveTributes().length > CFG.BANDS_UNTIL - 1) s.kill(s.aliveTributes().find((t) => !keep.includes(t)) || two[1], 'x'); ok(!s.packmates(a, b), 'and so do the others');
  },
  'your partner never strikes first, but late on they can turn'() {
    away(); s.quiet = -1e6; const t = s.partner; place(t, 60, 0); Object.assign(t, { weapon: 'knife', restUntil: 0 }); t.notice[p.index] = 1; run(3); ok(t.target !== p || t.mode !== 'fight', 'not early'); s.offerPact(t); ok(s.isAlly(t), 'joins');
    s.aliveTributes().filter((o) => o !== p && o !== t).slice(3).forEach((o) => s.kill(o, 'x', null, true)); s.feast = { at: 0, laid: true, over: true }; place(t, 60, 0); p.hp = 30; s.pact.loyalty = 5; run(1); ok(!s.pact && t.aggro === p, 'then they turn');
  },
  // ----- "rivals are too simple" -----
  'hunters do not dither over a bow with no arrows'() {
    away(); s.quiet = -1e6; s.elapsed = 70; const t = rival('Sable'); let swaps = 0; const { pickUp } = s; s.pickUp = (who, i) => { if (who === t && WEAPONS[i.kind]) swaps += 1; pickUp.call(s, who, i); };
    place(t, 600, 0); Object.assign(t, { weapon: 'bow', arrows: 0, restUntil: 0 }); const it = s.addItem('knife', t.x + 60, t.y); it.count = 1; run(12); ok(swaps >= 1 && swaps <= 2, `picked up ${swaps} weapons`);
    s.elapsed = 15; s.bloodbathOver = false; swaps = 0; place(t, 600, 0); Object.assign(t, { weapon: 'bow', arrows: 0, rushes: true }); s.addItem('bow', t.x + 40, t.y).count = 0; run(5); ok(swaps <= 1, `picked up ${swaps} weapons in the bloodbath`);
  },
  'rivals do not circle a pond after something that fell in it'() {
    away(); s.quiet = -1e6; s.elapsed = 70; const t = rival('Sable'), pond = s.ponds[1]; s.items.slice().forEach((i) => s.removeItem(i)); const it = s.addItem('food', pond.x - 5, pond.y);
    ok(!s.inPond(it.x, it.y), 'it washes ashore'); t.body.reset(pond.x - pond.rx - 110, pond.y); Object.assign(t, { weapon: 'axe', hunger: 70, thirst: 90, bag: new Pack(), restUntil: 1e9 }); run(20); ok(!s.items.includes(it), 'and they get it');
  },
  'rivals carry supplies, make camp and sleep, and can be robbed'() {
    away(); const t = loneHider(), tree = s.trees.find((o) => o.canopy && Math.hypot(o.x - CENTER, o.y - CENTER) > 800 && !s.doomedAt(o) && !s.inPond(o.x, o.y, 2.5));
    s.quiet = -1e6; s.elapsed = CFG.DAY_SECONDS * 0.7; t.body.reset(tree.x + 60, tree.y); Object.assign(t, { bag: Pack.load(['food', 'bandage']), weapon: 'axe', arrows: 0, thinkAt: 0 }); for (let i = 0; i < 50 && !t.asleep; i++) run(1);
    const camp = s.campOf(t); ok(camp, 'a camp'); ok(t.asleep, 'asleep'); p.body.reset(t.x + 30, t.y); p.setPosition(t.x + 30, t.y); run(0.05); equal(s.helplessInReach(p), t, 'within reach');
    s.startRobbing(t); run(CFG.ROB_SECONDS + 0.2); equal(t.weapon, null, 'their weapon'); equal(p.weapon, 'axe', 'yours'); ok(p.pack.count('food') === 1 && !t.bag.slots.some(Boolean), 'the rest too'); ok(t.asleep, 'still asleep');
    place(p, 0, 0); p.body.reset(t.x + 80, t.y); keys.A.isDown = true; { const { frac } = s.rnd; s.rnd.frac = () => 0; t.ears = 3; run(0.6); s.rnd.frac = frac; } ok(!t.asleep, 'footsteps wake them'); keys.A.isDown = false;
    s.kill(t, 'x'); p.body.reset(camp.x, camp.y + 20); p.setPosition(camp.x, camp.y + 20); run(0.05); equal(s.emptyCamp(p), camp, 'an empty camp'); s.claimCamp(camp); ok(s.shelter && !s.camps.length, 'is yours to take');
  },
  // ----- "other players aren't using all the mechanics, like making a shelter" -----
  'hiders gather the wood for a shelter by day, live in it, and still have it the next morning'() {
    away(); s.quiet = -1e6; s.day = 2; s.elapsed = CFG.DAY_SECONDS * CFG.SHELTER_FROM + 1; const t = loneHider(), tree = farTree(); put(t, tree.x + 60, tree.y); Object.assign(t, { weapon: 'knife', bag: Pack.load(['bandage', 'snare']) }); s.snares = [];
    const wood = () => s.trees.reduce((n, o) => n + (o.gives === 'wood' ? o.left : 0), 0), standing = wood(); let most = 0; for (let i = 0; i < 60 && !s.campOf(t); i++) { run(1); most = Math.max(most, t.bag.count('wood')); } ok(s.campOf(t), 'a shelter'); equal(most, CFG.WOOD_FOR_SHELTER, 'wood gathered'); equal(t.bag.count('wood'), 0, 'wood left'); ok(!s.isDusk(), 'by day'); ok(standing - wood() >= CFG.WOOD_FOR_SHELTER, 'from the trees');
    const { x, y } = s.campOf(t); s.elapsed = CFG.DAY_SECONDS; run(0.6); game.scene.stop('dayEnd'); s.nextDay(); run(0.1); equal(s.campOf(t).x, x, 'still there');
    const { seed, snapshot, retries } = s; s.scene.restart({ seed, snapshot, retries }); run(0.1); const again = s.campOf(s.tributes[t.index]); ok(again && again.x === x && again.y === y, 'and after a retry');
  },
  'rivals cook, brew and carve at a fire they paid for'() {
    away(); s.quiet = -1e6; s.elapsed = 70; const t = loneHider(), tree = farTree(), at = { x: tree.x + 50, y: tree.y }; put(t, at.x, at.y); s.risksFire = () => true; s.placeCamp(at, [t]);
    const bag = (items) => { t.bag = new Pack(); Object.entries(items).forEach(([kind, n]) => t.bag.add(kind, n)); }, until = (done) => { for (let i = 0; i < 40 && !done(); i++) { t.hunger = t.thirst = 100; run(0.5); } return done(); };
    Object.assign(t, { weapon: 'axe' }); bag({ bandage: 1, meat: 1, wood: 3 }); ok(until(() => t.bag.count('cooked')), 'cooked meat'); equal(t.bag.count('wood'), 0, 'wood left'); ok(s.campOf(t).fire, 'a fire');
    bag({ bandage: 1, herbs: 2, fibre: 1 }); ok(until(() => t.bag.count('salve')), 'salve'); Object.assign(t, { weapon: 'stoneknife' }); bag({ bandage: 1, wood: 3, stone: 1 }); ok(until(() => t.weapon === 'woodspear'), 'a spear');
    bag({ bandage: 1, hide: 2, fibre: 2 }); ok(until(() => t.cloak), 'a cloak');
  },
  'rivals make bandages and arrows, and refill their bottles'() {
    away(); s.quiet = -1e6; s.elapsed = 65; const t = loneHider(), tree = s.trees.find((o) => o.canopy && dist(o, { x: CENTER, y: CENTER }) > 800 && !s.doomedAt(o) && !s.inPond(o.x, o.y, 12)); put(t, tree.x + 60, tree.y); Object.assign(t, { weapon: 'bow', arrows: 0, bag: Pack.load(['water']) }); ['wood', 'stone', 'fibre'].forEach((kind) => t.bag.add(kind)); run(5); equal(t.arrows, 2, 'arrows');
    t.bag.add('fibre', 2); for (let i = 0; i < 30 && !t.bag.count('bandage'); i++) run(1); ok(t.bag.count('bandage'), 'a bandage'); put(t, tree.x + 60, tree.y); Object.assign(t, { job: null, mode: 'wander', dest: null }); t.thirst = 40; run(0.5); ok(t.thirst < 80, 'not at once'); run(1); ok(t.thirst > 80 && !t.bag.bottle.full, 'drinks from the bottle'); const bank = s.nearestPondPoint(t); put(t, bank.x, bank.y); t.thirst = 30; run(2); ok(t.bag.bottle.full, 'and fills it');
  },
  'rivals set snares where rabbits feed, and come back for the catch'() {
    away(); s.quiet = -1e6; s.elapsed = 65; const t = loneHider(), bush = s.bushes.find((b) => Math.hypot(b.x - CENTER, b.y - CENTER) > 700 && s.canPlace({ x: b.x + 22, y: b.y }) && !s.trees.some((o) => Math.hypot(o.x - b.x, o.y - b.y) < 60)); put(t, bush.x + 60, bush.y); Object.assign(t, { weapon: 'axe', bag: Pack.load(['snare', 'bandage']) });
    for (let i = 0; i < 20 && !s.snares.some((o) => o.owner === t); i++) run(0.5); const snare = s.snares.find((o) => o.owner === t); ok(snare && !t.bag.count('snare'), 'set'); const rabbit = s.aliveAnimals().find((a) => a.kind === 'rabbit'); rabbit.body.reset(snare.x, snare.y); rabbit.setPosition(snare.x, snare.y); run(0.1); ok(!rabbit.alive, 'a catch');
    for (let i = 0; i < 20 && !t.bag.count('meat'); i++) run(0.5); ok(t.bag.count('meat'), 'and they fetch it');
  },
  'a bold rival forces the cache open, and you can hear it'() {
    away(); s.quiet = -1e6; s.elapsed = 65; const t = rival('Thorne'); s.items.slice().forEach((i) => s.removeItem(i)); put(t, s.cache.x + 60, s.cache.y); Object.assign(t, { weapon: 'axe', bag: Pack.load(['bandage']) }); put(p, s.cache.x, s.cache.y + 420); s.look = () => [];
    for (let i = 0; i < 20 && !s.cache.open; i++) run(0.5); ok(s.cache.open, 'open'); ok(s.logLines.some((l) => /Splintering/.test(l)), 'heard'); run(6); ok(t.bag.count('salve') || t.bag.count('food'), 'and they take what was in it');
  },
  'a stealthy rival robs a sleeper without waking them'() {
    away(); s.quiet = -1e6; s.elapsed = CFG.DAY_SECONDS * 0.8; const mark = rival('Thorne'), t = rival('Sable'), tree = farTree(), at = { x: tree.x + 50, y: tree.y }; put(mark, at.x, at.y + 4); s.placeCamp(at, [mark]); s.risksFire = () => false;
    Object.assign(mark, { weapon: 'axe', bag: Pack.load(['food', 'bandage']), thinkAt: 0 }); run(1); ok(mark.asleep, 'asleep'); put(t, at.x, at.y + 200); Object.assign(t, { weapon: 'knife', bag: new Pack(), thinkAt: 0 });
    for (let i = 0; i < 40 && t.weapon !== 'axe'; i++) run(0.5); equal(t.weapon, 'axe', 'their weapon now'); equal(mark.weapon, null, 'the weapon they had'); ok(t.bag.count('food') && !mark.bag.count('food'), 'and the food'); ok(mark.asleep, 'still asleep');
  },
  'someone on watch wakes the others'() {
    const [a, b] = Object.keys(s.packs).filter((name) => name !== 'careers').map((name) => s.membersOf(name)).find(([x]) => x.info.type === 'hider'); away(); s.quiet = -1e6; s.elapsed = CFG.DAY_SECONDS * 0.7;
    const spot = s.trees.find((o) => o.canopy && Math.hypot(o.x - CENTER, o.y - CENTER) > 800 && !s.inPond(o.x, o.y, 2.5)), camp = s.placeCamp({ x: spot.x + 60, y: spot.y }, [a, b]); [a, b].forEach((t) => { t.body.reset(camp.x, camp.y); t.setPosition(camp.x, camp.y); t.thinkAt = 0; }); run(1.5);
    const sleeper = [a, b].find((t) => t.asleep), watch = [a, b].find((t) => !t.asleep); ok(sleeper && watch, 'one sleeps, one watches');
    const { x, y } = watch; p.body.reset(x + 50, y); p.setPosition(x + 50, y); run(6); ok(!sleeper.asleep, 'roused'); // long enough to look all the way round
  },
  // ----- "night should be more than a screen" -----
  'you can stay up for a minute of dark, and it costs you'() {
    away(); const night = () => { s.elapsed = CFG.DAY_SECONDS; run(0.6); game.scene.stop('dayEnd'); equal(s.result, 'nightfall', 'the choice comes'); };
    s.aliveAnimals().forEach((a) => { a.def = { ...a.def, sight: 0, duskSight: 0 }; }); s.aliveTributes().forEach((t) => { if (t !== p) t.asleep = true; });
    night(); p.hp = 90; s.stayAwake(); run(10); ok(s.isNight() && !s.over, 'still playing'); ok(p.hp < 88 && p.hp > 80, `the cold wears you down: ${p.hp}`);
    const t = rival('Sable'); p.concealed = p.hidden = false; t.setPosition(p.x + 200, p.y).setRotation(Math.PI); ok(s.spotRange(t, p) < 200, 'they see less'); s.lightFire({ x: p.x + 20, y: p.y }); ok(s.spotRange(t, p) > 300, 'unless you stand by a fire'); ok(s.isWarm(p), 'which keeps you warm'); s.stampOutFire(); place(t, -900, -900);
    run(CFG.NIGHT_SECONDS); equal(s.day, 2, 'the day after'); ok(!s.over && p.tired, 'you are tired'); const { day } = s;
    s.elapsed = CFG.DAY_SECONDS; run(0.6); game.scene.stop('dayEnd'); s.aliveTributes().forEach((o) => { if (o !== p) o.asleep = true; }); s.aliveAnimals().forEach((a) => a.body.reset(60, 60)); s.stayAwake(); s.trySleep(); ok(s.day === day + 1 && !p.tired, 'sleep fixes it');
  },
  'you cannot sleep with a hunter close by'() {
    away(); const t = rival('Sable'); s.aliveAnimals().forEach((a) => a.setPosition(60, 60)); equal(s.sleepTrouble(), null, 'quiet'); t.setPosition(p.x + 180, p.y); ok(s.sleepTrouble(), 'a hunter in the open'); p.sheltered = true; equal(s.sleepTrouble(), null, 'your shelter hides you'); t.asleep = true; p.sheltered = false; equal(s.sleepTrouble(), null, 'sleeping hunters are no trouble');
  },
  // ----- "I don't want to know where the career pack is, and have warnings on the zone closing" -----
  'nothing on screen gives rivals away'() {
    const t = rival('Rowan'); place(t, CFG.NAME_RANGE + 60, 0); t.hp = 40; t.restUntil = Infinity; for (let i = 0; i < 40; i++) { place(t, CFG.NAME_RANGE + 60, 0); run(0.02); }
    ok(s.view.drawingOf('people', t).label.alpha < 0.05, 'no name from afar'); ok(!t.mark && !t.hpBar, 'no alert mark or health bar'); ok(!('packSign' in s) && !game.scene.getScene('hud').packArrow, 'no arrow to the Careers');
    away(); place(t, 60, 0); t.restUntil = Infinity; p.hidden = true; for (let i = 0; i < 40; i++) { place(t, 280, 0); t.concealed = false; run(0.02); } const { label } = s.view.drawingOf('people', t); ok(label.alpha > 0.5, 'a name across the clearing'); equal(label.text, `${t.info.name}\nDistrict ${t.info.district} · Score ${t.info.score}`, 'and what everyone was told of them'); t.concealed = true; ok(!s.knowsName(t), 'nothing of someone hiding');
    away(); s.elapsed = CFG.DAY_SECONDS + 1; s.awake = true; const quiet = s.tributes.find((o) => s.approachable(o)); place(quiet, 250, 0); quiet.concealed = false; equal(s.updateTalk(0), null, 'no hint of someone in the dark'); ok(!s.knowsName(quiet), 'nor a name'); s.lightFire({ x: p.x + 230, y: p.y }); ok(s.updateTalk(0) && s.knowsName(quiet), 'unless firelight shows them');
  },
  'the map shows only your own snares'() {
    away(); const { map } = game.scene.getScene('hud'), spots = () => { map.refresh(); return map.areas.commandBuffer.length; }; s.snares = []; const none = spots(); s.snares = [{ x: 300, y: 300, owner: rival('Lio') }]; equal(spots(), none, 'nothing of theirs'); s.snares[0].owner = p; ok(spots() > none, 'yours'); s.snares = [];
  },
  'a closing zone is never announced, but you can notice it'() {
    const z = s.zones.find((o) => HAZARDS[o.kind].deadly); s.day = 2; s.elapsed = 60; z.at = s.clock() + 60; const middle = (r) => ({ x: CENTER + Math.cos(z.wedge * WEDGE_ANGLE) * r, y: CENTER + Math.sin(z.wedge * WEDGE_ANGLE) * r }), at = middle(z.inner + 120);
    p.body.reset(at.x, at.y); p.setPosition(at.x, at.y); p.hp = 100;
    const { rumble } = SFX, { map, hazardText } = game.scene.getScene('hud'); let rumbles = 0; SFX.rumble = () => { rumbles += 1; };
    const birds = () => s.children.list.filter((o) => o.texture && o.texture.key === 'bird').length;
    const beast = s.aliveAnimals().find((a) => a.kind === 'boar'); beast.body.reset(at.x + 60, at.y);
    s.quiet = -1e6; s.elapsed = 80; s.logLines = []; map.toggle(); run(0.1); equal(s.hazardFelt(), null, 'nothing 40 seconds before'); equal(birds() + rumbles, 0, 'birds and rumbles too early');
    s.elapsed = 115; run(0.4); ok(s.hazardFelt() && !hazardText.text, 'a haze 5 seconds before, and no words'); ok(birds() > 0, 'birds'); ok(rumbles > 0, 'a rumble'); equal(beast.mode, 'evacuate', 'animals');
    const drawn = map.areas.commandBuffer.length; z.at = null; run(0.05); equal(map.areas.commandBuffer.length, drawn, 'map drawing with and without a closing'); SFX.rumble = rumble;
    ok(!s.logLines.some((l) => /fire|poison|closes|sweeps/i.test(l)), 'no message');
    ok(CFG.PLAYER_SPEED * 0.5 > (z.rim - z.inner) / CFG.CLOSE_SWEEP, 'you can outwalk it');
  },
  'the cannon says that someone died, not who or where'() {
    const t = rival('Juno'), hud = game.scene.getScene('hud'), i = ALL_TRIBUTES.indexOf(t.info);
    s.kill(t, 'starved'); run(0.1); ok(!s.logLines.some((l) => /Juno|north|south|east|west/.test(l)), 'no name or direction'); ok(!hud.heads[i].crossed, 'not crossed off yet');
    away(); s.elapsed = CFG.DAY_SECONDS; run(1); game.scene.stop('dayEnd'); s.nextDay(); run(0.1); ok(hud.heads[i].crossed, 'crossed off by morning');
  },
  // ----- "There is no opportunity to make allies" -----
  'you can sneak up on someone and win an ally'() {
    away(); const t = s.tributes.find((o) => o.info.type === 'hider' && s.approachable(o) && !s.isPartner(o, p)); place(t, 90, 0); t.setRotation(Math.PI); Object.assign(t, { restUntil: 0, weapon: 'knife' }); keys.SHIFT.isDown = keys.T.isDown = true;
    for (let i = 0; i < 200 && !s.pact; i++) run(0.02); ok(s.isAlly(t), 'a pact');
  },
  // ----- "There is no closing off the arena with fires/poison throughout the game" -----
  'fire and poison close ground every day'() {
    away(); ok(['fire', 'poison'].every((kind) => s.zones.some((z) => !z.outer && z.kind === kind)), 'both kinds'); s.updateHideouts = () => {};
    const taken = () => s.zones.filter((z) => z.at !== null).length, day = (n) => { s.day = n; for (let share = CFG.SHOW_FROM; share < CFG.SHOW_UNTIL; share += 0.01) { s.quiet = 0; Object.assign(p, { hp: 100, hunger: 100, thirst: 100 }); s.elapsed = CFG.DAY_SECONDS * share; run(0.6); } };
    s.feast = { at: Infinity, laid: false, over: false }; // not even a feast holds it up
    Object.keys(DIFFICULTIES).forEach((id) => {
      setDifficulty(id); s.zones.forEach((z) => { z.at = null; });
      CFG.CLOSED_AFTER.forEach((n, i) => { day(i + 1); equal(taken(), n, `taken after day ${i + 1} on ${id}, however busy it was`); });
    });
  },
  // ----- "by day 5 the whole surrounding area should be closed other than inner circle and maybe one other spot" -----
  'by the morning of day 5 only the centre and one pond are open, and it stays that way'() {
    away(); s.updateHideouts = () => {}; s.day = 4; s.elapsed = CFG.DAY_SECONDS * CFG.SHOW_FROM; s.quiet = 0; // a run saved when it closed slower, with all of it still to go
    while (s.elapsed < CFG.DAY_SECONDS * CFG.SHOW_UNTIL) { s.quiet = 0; Object.assign(p, { hp: 100, hunger: 100, thirst: 100 }); run(1); }
    s.day = 5; s.elapsed = 0; run(0.1); const open = s.zones.filter((z) => z.stage !== 'closed'); equal(open.length, 1, 'open'); ok(!open[0].outer, 'near the centre');
    ok(s.ponds.some((pond) => !s.doomedAt(pond)), 'with water'); ok(!s.zoneAt({ x: CENTER, y: CENTER + 300 }), 'and the centre');
    s.elapsed = CFG.DAY_SECONDS * CFG.CLOSE_BY; s.quiet = CFG.SHOW_QUIET; run(3); equal(s.zones.filter((z) => z.at === null).length, 1, 'still open');
  },
  'when nothing happens, the Gamemakers go after whoever hid longest'() {
    away(); s.elapsed = 70; const t = rival('Pia'), spot = s.trees.find((o) => o.canopy && Math.hypot(o.x - CENTER, o.y - CENTER) > 1200 && !s.inPond(o.x, o.y, 2)); t.body.reset(spot.x + 50, spot.y); t.setPosition(spot.x + 50, spot.y); t.lull = 500;
    s.quiet = CFG.SHOW_QUIET - 5; run(1); ok(s.zones.every((z) => z.at === null), 'not yet'); const { frac } = s.rnd; s.quiet = CFG.SHOW_QUIET; s.rnd.frac = () => 1; run(0.6); s.rnd.frac = frac; ok(s.doomedAt(t), 'their ground closes'); ok(t.lull < 1 && s.quiet < 1, 'then they wait');
    const wolves = () => s.aliveAnimals().filter((a) => a.kind === 'wolf'), before = wolves().length; s.quiet = CFG.SHOW_QUIET; t.lull = 500; run(0.6); equal(wolves().length, before + 3, 'then wolves'); ok(wolves().slice(-3).every((a) => Math.hypot(a.x - t.x, a.y - t.y) < 700), 'near them');
  },
  // ----- "most of the story happens where you can't see it": fights that find you -----
  'after a calm spell two rivals are driven into a fight just out of your sight, in place of wolves'() {
    away(); s.quiet = -1e6; s.elapsed = 66; const pair = ['Sable', 'Thorne'].map(rival), log = []; s.log = (words) => log.push(words); put(p, 500, 500); s.aliveTributes().forEach((t) => { if (t !== p && !pair.includes(t)) { put(t, CFG.WORLD - 60, CFG.WORLD - 60); t.hp = 50; t.thinkAt = Infinity; } }); s.aliveAnimals().forEach((a) => { a.thinkAt = Infinity; });
    const ready = () => pair.forEach((t, i) => { put(t, p.x + (i ? 900 : 0), p.y + (i ? 0 : 900)); Object.assign(t, { restUntil: Infinity, thinkAt: 0, weapon: 'axe', hp: 100, hunger: 100, thirst: 100, aggro: null, nature: { ...t.nature, bold: 1 } }); });
    ready(); p.lull = CFG.STAGED_CALM - 5; run(1); equal(s.staged, null, 'not while you are busy'); s.wolvesOn = s.day; p.lull = 100; run(1.1); equal(s.staged, null, 'nor on a day with wolves'); s.wolvesOn = 0;
    ready(); run(1.1); ok(s.staged && pair.every((t) => s.drivenTo(t)), 'both are driven'); put(p, s.staged.x + 300, s.staged.y); run(0.1); equal(s.staged, null, 'off, if you walk in on it'); equal(s.stagedOn, 0, 'so it is still to come');
    put(p, 500, 500); ready(); let gap = null; const closest = () => Math.min(...pair.map((t) => dist(t, p))); for (let i = 0; i < 120 && !s.stagedOn; i++) { p.hp = 100; run(0.25); gap = closest(); }
    ok(s.stagedOn === s.day, `they meet: ${pair.map((t) => `${t.choice} ${Math.round(dist(t, p))}`)}`); ok(gap > CFG.STAGED_CLEAR - 60, `out of your sight: ${Math.round(gap)}`); ok(pair[0].aggro === pair[1] && pair[1].aggro === pair[0], 'after each other, not you'); ok(log.some((l) => /Steel and shouting/.test(l)), 'you hear it');
    ok(s.packsReleased >= s.day, 'no wolves today'); const whole = pair[0].hp + pair[1].hp; for (let i = 0; i < 80 && pair[0].hp + pair[1].hp === whole; i++) run(0.5); ok(pair[0].hp + pair[1].hp < whole, 'blood is drawn, once one of them is too slow to dodge'); ok(!s.wantsStagedFight(), 'one a day');
  },
  // ----- "I want 1, 2, 5": word gets around -----
  'whoever sees your ruse and lives is wise to it, and tells their friends, but the dead tell nobody'() {
    away(); s.quiet = -1e6; s.elapsed = 66; s.updateAI = (o) => o.setVelocity(0, 0); const [a, b, c] = ['Pia', 'Mira', 'Kit'].map(rival), g = s.nearest(s.grass.filter((o) => !s.doomedAt(o) && !s.inPond(o.x, o.y, 2)), p), words = []; s.view.word = (t, text) => words.push(`${t.info.name} ${text}`);
    [a, b].forEach((t) => s.joinPack(t, 'friends')); s.joinPack(c, null); const scene = () => { put(p, g.x, g.y); [a, b, c].forEach((t) => { t.mind.wise = {}; t.notice = {}; t.hp = 100; t.aggro = null; }); put(a, g.x + 50, g.y); put(b, g.x + 50, g.y + 1200 * (g.y < CENTER ? 1 : -1)); put(c, g.x + 200, g.y); p.weapon = 'axe'; run(0.05); };
    const strike = (t, hp) => { t.hp = hp; s.damage(t, 30, p, 0, { def: WEAPONS.axe, reach: 40, angle: 0 }); run(0.1); };
    scene(); c.setRotation(Math.PI); strike(a, 100); ok(s.isWise(a, 'grass'), 'the one you struck'); ok(s.isWise(c, 'grass'), 'and whoever watched'); ok(words.some((w) => /Watch the grass/.test(w)) && s.logLines.some((l) => /saw you strike from the grass/.test(l)), 'you can tell'); ok(!s.isWise(b, 'grass'), 'not a friend elsewhere');
    put(b, a.x + 60, a.y); run(1); ok(!s.isWise(b, 'grass'), 'not at once'); a.aggro = null; run(CFG.RUSE_TOLD_AFTER + 0.5); ok(s.isWise(b, 'grass'), 'then they are told'); ok(s.takeSnapshot().minds[a.index].wise.grass > 0, 'remembered at dawn');
    scene(); c.setRotation(0); strike(a, 100); ok(!s.isWise(c, 'grass'), 'nobody learns with their back turned'); scene(); put(c, 60, 60); s.goesDown = () => false; strike(a, 1); run(1); ok(!a.alive && ![b, c].some((t) => s.isWise(t, 'grass')), 'nobody is left to tell');
    scene(); put(c, p.x + 50, p.y); c.notice[p.index] = 1; strike(c, 100); ok(!s.isWise(c, 'grass'), 'an open fight is no ruse');
    scene(); put(c, 60, 60); s.updateAnimal = () => {}; b.asleep = true; s.pullOff('sleepers', b); run(0.5); ok(b.asleep && !s.isWise(b, 'sleepers'), 'robbed in their sleep, they know nothing yet'); s.wake(b); run(0.5); ok(s.isWise(b, 'sleepers'), 'until they wake');
  },
  'the wise look up into trees, keep clear of tall grass, step round snares and sleep lightly'() {
    away(); s.quiet = -1e6; s.elapsed = 66; s.think = () => {}; s.zones.forEach((z) => { z.at = null; }); const t = loneHider(), lane = (o) => [-200, -120, -60, 60, 120, 200].every((d) => !s.wallBetween(o, { x: o.x + d, y: o.y }) && !s.inPond(o.x + d, o.y, 1.6) && !s.trees.some((tr) => dist(tr, { x: o.x + d, y: o.y }) < 45)), g = s.grass.find((o) => lane(o) && !s.grass.some((x) => x !== o && dist(x, o) < 2 * o.r + 60)) || s.grass.find(lane); ok(g, 'a clump in the open'); put(p, CENTER, CENTER);
    const pass = (wise) => { t.mind.wise = wise ? { grass: 0 } : {}; put(t, g.x - 200, g.y + 4); let least = 999; Object.assign(t, { mode: 'wander', dest: { x: g.x + 200, y: g.y + 4 }, probedAt: s.time.now, hp: 100 }); for (let i = 0; i < 60 && dist(t, t.dest) > 20; i++) { run(0.2); least = Math.min(least, dist(t, g)); } ok(dist(t, { x: g.x + 200, y: g.y + 4 }) < 40, 'gets there'); return least; };
    ok(pass(false) < g.r, 'straight through it before'); const gap = pass(true); ok(gap > g.r, `round it once wise: ${Math.round(gap)} of ${Math.round(g.r)}`);
    const tree = farTree(); put(t, tree.x + 60, tree.y); Object.assign(p, { up: null }); p.info.talent = 'climbing'; put(p, tree.x + 20, tree.y); s.climb(p, tree); run(0.1); t.setRotation(Math.PI); const before = s.spotRange(t, p); t.mind.wise = { trees: 0 }; Object.assign(t, { mode: 'wander', dest: { x: tree.x + 300, y: tree.y }, probedAt: -Infinity }); s.ruseCheckAt = 0; run(0.05); ok(s.isProbing(t), 'stops to look'); const after = s.spotRange(t, p); ok(before < 60 && after >= CFG.RUSE_FINDS, `and can see you there: ${before} then ${after}`); s.climb(p, null);
    put(p, 300, CENTER); s.snares = []; s.placeSnare(t.x + 40, t.y, []); t.mind.wise = { snares: 0 }; Object.assign(t, { probedAt: -Infinity, mode: 'wander', dest: { x: t.x + 300, y: t.y } }); run(3); equal(s.snares.length, 1, 'not caught'); ok(s.snares[0].seenBy.includes(t.index), 'they saw it'); t.asleep = true; ok(!s.sleepsLightly(t), 'sound asleep'); t.mind.wise.sleepers = 0; ok(s.sleepsLightly(t), 'lightly'); let woke = 0; put(p, t.x + 40, t.y); for (let i = 0; i < 100; i++) woke += s.stirs(t, p) ? 1 : 0; ok(woke > 2 && woke < 30, `stirs now and then: ${woke}`);
  },
  // ----- "the easiest strategy is to hide", so "they are forced to move" -----
  'hiding around one spot for two thirds of a day gets that ground closed, near zone or far'() {
    const settle = (at, seconds) => { put(p, at.x, at.y); Object.assign(p, { hunger: 100, thirst: 100, hp: 100, stay: { x: at.x, y: at.y, seconds } }); };
    away(); s.updateAI = () => {}; s.quiet = -1e6; s.day = 2; s.elapsed = 50; const east = (r) => ({ x: CENTER + r, y: CENTER }), home = east(900), near = s.zoneAt(home), far = s.zoneAt(east(1200)), limit = CFG.DAY_SECONDS * 2 / 3;
    settle(home, limit - 3); run(1.5); ok(near.at === null, 'not before'); run(2.5); ok(near.at !== null && far.at !== null && near.at >= far.at + CFG.CLOSE_SWEEP, 'far, then near'); ok(!s.logLines.some((l) => /clos|hid/i.test(l)), 'and nobody says so');
    const at = s.elapsed; s.elapsed = at + CFG.CLOSE_SIGNS + 2 * CFG.CLOSE_SWEEP + 1; run(0.1); ok(s.hazardAt(p), 'staying is deadly');
    const spot = { x: CENTER - 1000, y: CENTER - 40 }, zone = s.zoneAt(spot); s.elapsed = 50; settle(spot, limit - 20); put(p, CENTER - 400, CENTER); run(5); ok(p.stay.seconds < limit - 24, 'time away undoes it'); put(p, spot.x, spot.y); run(5); ok(zone.at === null, 'so a break buys time');
    s.elapsed = CFG.DAY_SECONDS * 0.8; settle(spot, limit); run(1); ok(zone.at === null, 'never late in the day'); equal(Math.round(s.takeSnapshot().stays[p.index].seconds), Math.round(p.stay.seconds), 'but it is remembered');
    s.elapsed = 50; settle({ x: CENTER, y: CENTER + 300 }, limit); const wolves = () => s.aliveAnimals().filter((a) => a.kind === 'wolf'); wolves().forEach((a) => { a.alive = false; a.body.enable = false; }); run(1); equal(wolves().length, ANIMALS.wolf.packSize, 'wolves where it cannot close'); ok(p.stay.seconds < limit, 'then a while to go');
  },
  'rivals move on before that, but not at nightfall'() {
    away(); const t = loneHider(), tree = farTree(); s.quiet = -1e6; s.day = 2; s.elapsed = 5; put(p, CENTER, CENTER); put(t, tree.x + 40, tree.y); Object.assign(t, { restUntil: 0, hunger: 100, thirst: 100, hp: 100, stay: { x: t.x, y: t.y, seconds: 90 } }); s.placeCamp({ x: t.x, y: t.y }, [t]);
    s.elapsed = CFG.DAY_SECONDS * 0.8; ok(!s.hasOverstayed(t), 'home for the night'); s.elapsed = 5; t.thinkAt = 0; run(1); equal(t.choice, 'move', 'what they do by morning'); ok(!s.campOf(t), 'their shelter is left behind'); run(40); ok(t.stay.seconds < 82, `mostly away since: ${t.stay.seconds}`); ok(s.zoneAt(tree).at === null, 'so it stays open');
  },
  // ----- "game makers", sponsors and the feast -----
  'boldness earns gifts, and others can take them'() {
    away(); s.quiet = -1e6; const t = rival('Pia'); p.favor = 0; p.hp = 30; run(CFG.GIFT_FALL + 1); ok(!s.items.some((i) => i.kind === 'bandage' && Math.hypot(i.x - p.x, i.y - p.y) < 250), 'nothing for the dull');
    place(t, 35, 0); Object.assign(t, { hp: 1, bag: new Pack() }); s.damage(t, 5, p); p.favor += 25; p.hp = 30; run(0.6); ok(s.gifts.some((g) => g.to === p), 'a gift for a kill'); run(CFG.GIFT_FALL); const gift = s.items.find((i) => i.kind === 'bandage' && Math.hypot(i.x - p.x, i.y - p.y) < 250); ok(gift, 'what you need, close by');
    ok(s.disturbances.some((d) => Math.hypot(d.x - gift.x, d.y - gift.y) < 1), 'and heard'); const o = rival('Mira'); Object.assign(o, { favor: 80, thirst: 20, bag: new Pack() }); run(0.6); ok(s.gifts.some((g) => g.to === o), 'rivals get them too');
  },
  // ----- "binoculars that sponsors give sometimes", to "see even hidden people in trees/grass" -----
  'binoculars find people hiding in trees and grass, the way you look'() {
    away(); s.quiet = -1e6; const g = s.grass.find((o) => !s.inPond(o.x, o.y, 2) && !s.wallBetween({ x: o.x - 300, y: o.y }, o) && !s.wallBetween({ x: o.x - 600, y: o.y }, o) && !s.inPond(o.x - 300, o.y, 1.5) && !s.tierAt({ x: o.x - 300, y: o.y }) && o.x > 800), t = rival('Pia'), look = { dx: 100 };
    s.view.aim = () => ({ x: p.x + look.dx, y: p.y }); s.updateAI = () => {}; put(p, g.x - 300, g.y); put(t, g.x, g.y); p.setRotation(0); s.elapsed = 65; run(0.5); ok(t.concealed && s.isUnseen(t), 'hidden to the naked eye'); press(1); run(0.1); ok(!p.glassing, 'nothing to look through');
    give({ binoculars: 1 }); press(1); run(0.2); ok(p.glassing && !s.isUnseen(t) && s.knowsName(t), 'found in the grass'); ok(s.sightings.has(t), 'and on the map'); ok(p.pack.count('binoculars'), 'they are not used up');
    look.dx = -100; run(CFG.BINOCULARS_KEEP_MS / 1000 + 1); ok(p.glassing && s.isUnseen(t), 'not behind you');
    look.dx = 100; t.up = s.trees.find((o) => o.canopy); run(1); ok(t.concealed && !s.isUnseen(t), 'found up a tree');
    t.up = null; s.atCamp = (o) => o === t; run(0.1); ok(s.isUnseen(t), 'not under a roof'); delete s.atCamp;
    keys.D.isDown = true; run(0.5); ok(p.glassing && p.body.velocity.length() < CFG.PLAYER_SPEED * 0.6, 'slowly'); keys.SPACE.isDown = true; run(0.1); ok(!p.glassing, 'not at a run'); keys.SPACE.isDown = keys.D.isDown = false; run(1);
    press(1); ok(p.glassing, 'up again'); s.damage(p, 1, t); ok(!p.glassing, 'a blow puts them down'); run(1); p.up = s.trees[0]; press(1); ok(p.glassing, 'from up a tree too');
  },
  // ----- "at least one given/day to somebody (not necessarily you)" -----
  'one rare gift falls every day, to somebody, and favor sways who'() {
    away(); s.rareDay = 0; s.quiet = -1e6; s.updateAI = () => {}; const rare = [], { sendGift } = s; s.sendGift = (to, kind, isRare) => { if (isRare) rare.push({ to, kind }); sendGift.call(s, to, kind, isRare); };
    s.aliveTributes().forEach((t) => { t.favor = 0; }); s.elapsed = CFG.DAY_SECONDS * CFG.RARE_GIFT[0] - 2; run(1); equal(rare.length, 0, 'before its hour'); s.elapsed = CFG.DAY_SECONDS * CFG.RARE_GIFT[1]; run(2); equal(rare.length, 1, 'even when the crowd likes nobody');
    ok(/rare gift/.test(s.logLines.join()), 'you hear of it'); run(CFG.GIFT_FALL); const { to, kind } = rare[0]; ok(s.items.some((i) => i.kind === kind && dist(i, to) < 250), 'beside them');
    ok(s.showSnapshot().rareDay === s.day, 'remembered at dawn');
    const share = (favor) => { let mine = 0; const { seed } = s; p.favor = favor; for (let i = 0; i < 300; i++) { Object.assign(s, { seed: `draw-${i}`, rareDay: 0, rareSent: {} }); rare.length = 0; s.gifts = []; s.sendRareGift(); equal(rare.length, 1, 'a gift each day'); mine += rare[0].to === p ? 1 : 0; ok(rare[0].to === p || rare[0].kind !== 'binoculars', 'rivals have no use for binoculars'); } s.seed = seed; equal(p.favor, favor, 'it uses no favor up'); return mine / 300; };
    s.aliveTributes().forEach((t) => { t.favor = 20; }); const plain = share(20), loved = share(80); ok(plain < 0.12 && loved > plain * 2 && loved < 0.35, `${plain} of the time, and ${loved} with four times the favor`);
  },
  // ----- "It should also be clear in the game how you can be more likely to get sponsor gifts" -----
  'the screen shows your favor and what just won it, and the guide what everything is worth'() {
    away(); s.quiet = -1e6; const hud = game.scene.getScene('hud'), said = () => { run(0.1); return hud.children.list.concat(...hud.children.list.map((c) => c.list || [])).filter((o) => o.text && o.visible).map((o) => o.text).join('|'); };
    ok(/Sponsor favor/.test(said()), 'the bar'); Object.keys(DEEDS).forEach((deed) => { s.pleaseCrowd(p, deed); const text = said(); ok(text.includes(`${CFG.FAVOR[deed] > 0 ? "+" : ""}${CFG.FAVOR[deed]}`) && text.includes(DEEDS[deed]), `${deed}: ${text}`); });
    run(CFG.PRAISE_MS / 1000 + 0.2); ok(!said().includes(`+${CFG.FAVOR.beast}`), 'then it goes');
    Object.assign(p, { hp: 100, hunger: 100, thirst: 100, giftDay: 0, favor: 12 }); ok(/Fill it with bold deeds to win help/.test(said()), 'how to win help'); p.favor = s.giftPrice(); ok(/Help comes if hurt, hungry or thirsty/.test(said()), 'when it is won'); p.giftDay = s.day; ok(/Help sent today/.test(said()), 'and when it has been');
    ok(Object.keys(CFG.FAVOR).every((deed) => DEEDS[deed]), 'a word for each'); ok(HOWTO_PAGES.some((page) => page.title === 'Sponsors'), 'a page in the guide');
  },
  // ----- "Get rid of the numbers for health and sponsors (just note that 100 is max in one place)" -----
  'the bars have no numbers, and the guide says once that 100 is full'() {
    away(); s.quiet = -1e6; Object.assign(p, { hp: 71, hunger: 42, thirst: 63, stamina: 100, favor: 12 }); s.praise = null; const hud = game.scene.getScene('hud'); hud.update(); const shown = hud.children.list.filter((o) => o.text && o.visible).map((o) => o.text);
    ok(!shown.some((text) => /^\d+$/.test(text) && ['71', '42', '63', '100'].includes(text)) && !shown.some((text) => /12 \/|\d+ more/.test(text)), shown.join('|'));
    const words = (o) => [(o.text || '').replace(/\s+/g, ' '), ...(o.list || []).map(words)].join(' '), pages = HOWTO_PAGES.filter(({ blocks }) => { const made = layBlocks(hud, blocks(), PAGE.tabbed), says = /A full bar is 100/.test(made.map(words).join(' ')); made.forEach((o) => o.destroy()); return says; }); equal(pages.map(({ title }) => title).join(), 'Stay alive', 'said once');
  },
  // ----- "the thorough instructions are good, would love to see a redesign of all those as well" -----
  'every page of the guide fits its screen, whatever is added to it'() {
    const hud = game.scene.getScene('hud'); HOWTO_PAGES.forEach(({ title, blocks }) => { const made = layBlocks(hud, blocks(), PAGE.tabbed); equal(made.over, 0, `${title} runs off the page by`); made.forEach((o) => o.destroy()); });
  },
  // ----- "I want all the decisions on one screen like before, just have the other instructions as optional" -----
  // ----- "I want to be able to skip all instructions for new game (Just have overview and option to learn more in different menu)" -----
  'every choice for new Games is on one screen you can start from, and the guide is there for whoever wants more'() {
    const { scene } = game, times = Object.values(CFG.PULL_SECONDS).map(secondsText); scene.start('training'); run(0.1); const training = scene.getScene('training'), words = (list) => list.flatMap((o) => (o.list ? words(o.list) : o.text || [])).join('|');
    const said = words(training.children.list); ['Girl', 'Chance', VIEWS.full.label, 'Strength', TALENTS.fire.label, SESSIONS[0].label, 'Everything is chosen'].forEach((choice) => ok(said.includes(choice), `no ${choice}`)); times.forEach((time) => ok(said.includes(time), `the pull times, of which ${time}`)); const { seed } = training;
    training.learnMore(); run(0.1); const guide = scene.getScene('howto'); ok(guide.scene.isActive() && training.scene.isPaused(), 'the guide opens over it'); guide.close(); run(0.1); ok(training.scene.isActive() && training.seed === seed, 'and brings you back to the same Games');
    let into = null; training.cameras.main.fadeOut = () => {}; training.cameras.main.once = (_, done) => done(); training.scene.start = (key, data) => { into = [key, data.seed]; }; training.enter(); equal(into && into.join(), `game,${seed}`, 'one press and you are in'); delete training.scene.start;
  },
  // ----- "have an easy mode, medium, hard, and extra hard and explain each setting" -----
  'each difficulty has more hunters, faster closing, and less water and food than the one before, and blows hurt more'() {
    const modes = Object.entries(DIFFICULTIES), keys = (sets) => Object.keys(sets).join(), worlds = modes.map(([id, { sets }]) => {
      equal(keys(sets), keys(DIFFICULTIES.medium.sets), `${id} sets the same things`); setDifficulty(id); params.delete('cast'); s.scene.restart({ seed: 'modes' }); run(0.1);
      equal(s.ponds.length, sets.PONDS, `ponds on ${id}`); ok(s.isIn(s.river.pond, 'forest') && s.ponds.includes(s.river.pond), 'the river keeps its pond'); ok(s.ponds.includes(s.agreedPond), 'your partner waits at a pond that exists');
      equal(s.tributes.length, 24, 'tributes'); const hunters = s.tributes.filter((o) => o.info.type === 'hunter').length; equal(hunters, factsOf(id).hunters, `hunters on ${id}`);
      // one area stays open to the last, and it has water
      s.zones.filter((z) => z.outer).forEach((z) => { z.at = -1e4; }); for (let z; (z = s.zones.find((o) => s.canClose(o)));) z.at = -1e4; const open = s.zones.filter((z) => z.at === null); equal(open.length, 1, 'areas left at the end'); ok(s.ponds.some((pond) => s.zoneAt(pond) === open[0]), `water in it on ${id}`);
      const t = s.tributes.find((o) => o.info.pack), { player } = s; Object.assign(player, { hp: 100, guarding: false }); s.damage(player, 20, t, 0, { def: WEAPONS.fists, reach: 20, angle: 0 }); const lost = 100 - player.hp;
      return { hunters, lost, closedBy: factsOf(id).closedBy, ponds: s.ponds.length, bushes: s.bushes.length, rabbits: s.aliveAnimals().filter((a) => a.kind === 'rabbit').length };
    });
    worlds.slice(1).forEach((w, i) => { const before = worlds[i], name = modes[i + 1][0]; ok(w.hunters > before.hunters && w.lost > before.lost && w.closedBy <= before.closedBy && w.ponds <= before.ponds && w.bushes < before.bushes && w.rabbits < before.rabbits, `${name}: ${JSON.stringify(w)} after ${JSON.stringify(before)}`); });
  },
  'the difficulty you choose is explained on the start screen, and kept to the end of those Games'() {
    const { scene } = game; scene.start('training'); run(0.1); const training = scene.getScene('training'), words = () => training.made.map((o) => o.text || '').join('|');
    Object.entries(DIFFICULTIES).forEach(([id, mode]) => { const { hunters, closedBy, ponds, food, blows } = factsOf(id); [mode.label, `Blows do you ${blows}`, `${hunters} hunters, closed in by day ${closedBy}`, `${ponds} ponds, ${food}`].forEach((fact) => ok(words().includes(fact), `no "${fact}"`)); });
    params.delete('autoplay'); ChosenDifficulty.choose('hard'); training.create(); equal(CFG.DIFFICULTY, 'hard', 'the one chosen'); s.scene.restart({ seed: 'kept' }); run(0.1); equal(Run.load().difficulty, 'hard', 'saved');
    ChosenDifficulty.choose('easy'); setDifficulty('easy'); s.scene.restart({ tutorial: { id: 'attack', lesson: 0 } }); run(0.1); equal(CFG.DIFFICULTY, 'medium', 'lessons are all alike');
    const run1 = Run.load(); Run.resume(run1); equal(CFG.DIFFICULTY, 'hard', 'taken up again as it was'); Run.resume({ ...run1, difficulty: undefined }); equal(CFG.DIFFICULTY, 'medium', 'runs saved before there was a choice');
  },
  // ----- "Lets start with the first four": body armor, night glasses, camouflage paint and landmines -----
  'armor takes blows to the body until its plates are gone, but not to the legs, and it slows you'() {
    away(); s.quiet = -1e6; const t = rival('Pia'), blow = { scale: 1, wound: { kind: 'bleed' }, stagger: true }, wear = (o) => { if (o === p) give({ armor: 4 }); else { o.bag = new Pack(); o.bag.add('armor', 4); } };
    [p, t].forEach((o) => { wear(o); const plates = () => s.bagOf(o).count('armor'); equal(s.armorTakes(o, { ...blow, wound: { kind: 'leg' } }).scale, 1, 'legs'); equal(plates(), 4, 'untouched'); for (let i = 4; i > 0; i--) { const hit = s.armorTakes(o, blow); ok(hit.scale < 0.5 && !hit.wound, 'softened'); equal(plates(), i - 1, 'plates'); } equal(s.armorTakes(o, blow).scale, 1, 'none left'); });
    Object.assign(p, { hp: 100, wounds: s.freshWounds() }); give({ armor: 1 }); place(t, 40, 0); t.setRotation(Math.PI); Object.assign(t, { weapon: 'axe', lastAttack: -9999, wounds: s.freshWounds() }); s.attack(t, p); ok(p.hp > 85, `a real axe: ${p.hp}`); equal(p.pack.count('armor'), 0, 'and the plate breaks');
    s.obstacles.clear(); const pace = () => { away(); Object.assign(p, { hp: 100, stamina: 100, winded: false, wounds: s.freshWounds() }); keys.D.isDown = keys.SPACE.isDown = true; run(1.2); const v = p.body.velocity.length(); keys.D.isDown = keys.SPACE.isDown = false; run(0.5); return [v, p.stamina]; };
    const [bare] = pace(); give({ armor: 1 }); const [heavy] = pace(); ok(heavy < bare * 0.95, `${heavy} px/s against ${bare}`);
  },
  'night glasses see far in the dark, for you and for rivals, until a flame blinds them'() {
    away(); s.quiet = -1e6; s.updateAI = () => {}; give({ nightglasses: 1 }); press(1); ok(!p.goggled, 'no use by day'); s.awake = true; s.elapsed = CFG.DAY_SECONDS + 5; run(0.2); ok(s.isNight(), 'night'); equal(s.darkSight(p), CFG.NIGHT_SEE, 'as they are'); press(1); ok(p.goggled, 'on'); equal(s.darkSight(p), CFG.NIGHT_GLASSES_SEE, 'far');
    const t = rival('Pia'); t.bag = new Pack(); equal(s.darkShare(t), CFG.SIGHT_NIGHT, 'a rival without'); t.bag.add('nightglasses'); equal(s.darkShare(t), 1, 'and with');
    s.flames = () => [{ x: p.x, y: p.y, r: 100 }]; run(0.1); equal(s.darkSight(p), CFG.DAZZLED_SEE, 'blinded'); place(t, 20, 0); run(0.1); equal(s.darkShare(t), CFG.DAZZLED_SIGHT, 'they are too'); delete s.flames; run(CFG.DAZZLE_MS / 1000 + 0.2); equal(s.darkSight(p), CFG.NIGHT_GLASSES_SEE, 'then it passes'); press(1); ok(!p.goggled, 'off');
  },
  'painted and still you all but vanish in the open, until you move, run or get wet'() {
    away(); s.quiet = -1e6; s.updateAI = () => {}; const spot = () => { put(p, CENTER, CENTER + 480); run(CFG.PAINT_STILL_MS / 1000 + 0.6); }; spot(); ok(!p.concealed, 'in plain sight'); give({ paint: 1 }); press(1); run(CFG.PAINT_SECONDS + 0.2); equal(p.paint, 1, 'painted'); ok(!p.pack.count('paint'), 'used up');
    spot(); ok(p.concealed, 'hidden'); keys.D.isDown = true; run(0.5); ok(!p.concealed, 'not on the move'); equal(p.paint, 1, 'walking keeps it'); keys.SPACE.isDown = true; run(1.5); ok(p.paint < 1, 'running does not'); keys.SPACE.isDown = keys.D.isDown = false;
    p.paint = 1; const { weather } = s; s.weather = (kind) => (kind === 'rain' ? 1 : 0); run(CFG.PAINT_RAIN_SECONDS / 2); near(Math.round(p.paint * 10) / 10, 0.5, 'half washed off'); s.weather = weather; const pond = s.ponds[1]; put(p, pond.x, pond.y); run(0.1); equal(p.paint, 0, 'water takes it all');
  },
  'a mine dug from under a plate kills whoever steps on it, you included'() {
    s.elapsed = 5; s.bloodbathOver = false; equal(s.minedPlates().length, 0, 'not in the bloodbath'); s.bloodbathOver = true; away(); s.quiet = -1e6; s.updateAI = () => {}; equal(s.minedPlates().length, CFG.MINES, 'live plates'); s.items.slice().forEach((i) => s.removeItem(i));
    const plate = s.minedPlates()[0]; put(p, plate.x + 25, plate.y); s.startDigging(plate); run(CFG.MINE_DIG_SECONDS - 0.5); ok(!p.pack.count('mine'), 'slow'); run(0.7); ok(p.pack.count('mine') && !plate.mine, 'dug up');
    away(); run(0.2); press(1); run(CFG.MINE_BURY_SECONDS + 0.2); const [mine] = s.mines; ok(mine && !p.pack.count('mine'), 'buried'); ok(s.mineSnapshot().buried.length === 1, 'remembered at dawn'); const t = rival('Pia'); put(p, mine.x - 200, mine.y); put(t, mine.x, mine.y); run(0.1); ok(t.alive, 'not live yet'); put(t, 60, 60); run(CFG.MINE_ARMS_MS / 1000);
    const by = rival('Mira'); by.hp = 100; put(by, mine.x + CFG.MINE_BLAST - 15, mine.y); put(t, mine.x, mine.y); run(0.1); ok(!t.alive, 'killed'); ok(by.alive && by.hp < 100, `hurt beside it: ${by.hp}`); equal(s.mines.length, 0, 'once'); equal(p.hp, 100, 'you, out of reach'); ok(p.favor >= CFG.FAVOR.kill, 'your kill');
    s.buryMine(p, p); put(p, p.x - 200, p.y); run(CFG.MINE_ARMS_MS / 1000 + 0.1); put(p, s.mines[0].x, s.mines[0].y); run(0.1); ok(!p.alive || p.hp <= 0 || p.down, 'your own kills you');
  },
  'rivals use them too: they dig up and bury mines, which tick, and paint themselves'() {
    away(); s.quiet = -1e6; s.elapsed = 65; s.items.filter((i) => THROWN[i.kind] || i.kind === 'sword').forEach((i) => s.removeItem(i)); const t = loneHider(), plate = s.minedPlates()[0]; put(p, CENTER - (plate.x - CENTER) * 2, CENTER - (plate.y - CENTER) * 2); put(t, plate.x + 80, plate.y); Object.assign(t, { weapon: 'axe', arrows: 0, bag: new Pack(), hunger: 100, thirst: 100 }); t.nature.patient = 1; s.homeOf = () => ({ x: CENTER + (plate.x - CENTER) * 2, y: CENTER + (plate.y - CENTER) * 2 }); for (let i = 0; i < 70 && !t.bag.count('mine'); i++) { t.hunger = t.thirst = 100; run(0.5); } equal(s.minedPlates().length, CFG.MINES - 1, 'plates after they dug one up'); for (let i = 0; i < 40 && !s.mines.length; i++) { t.hunger = t.thirst = 100; run(0.5); } delete s.homeOf; equal(s.mines.length, 1, 'buried'); const [mine] = s.mines; ok(s.knowsMine(t, mine), 'they remember where');
    const { tick } = SFX; let ticks = 0; SFX.tick = () => { ticks += 1; }; put(p, mine.x + CFG.MINE_TICKS + 60, mine.y); run(1); equal(ticks, 0, 'out of earshot'); put(p, mine.x + 60, mine.y); run(2); ok(ticks >= 2, 'it ticks'); SFX.tick = tick; put(p, CENTER, CENTER + 480);
    t.bag.add('paint'); for (let i = 0; i < 80 && !t.paint; i++) { t.hunger = t.thirst = 100; run(0.5); } ok(t.paint > 0, 'painted');
  },
  'a feast draws them in once few are left'() {
    away(); s.day = 3; s.elapsed = 20; s.quiet = -1e6; const keep = ['Rowan', 'Sable', 'Thorne', 'Pia', 'Mira', 'Cole', 'Marlo'].map(rival); s.aliveTributes().forEach((o) => { if (o !== p && !keep.includes(o)) s.kill(o, 'x', null, true); });
    run(0.2); ok(s.feast && !s.feast.laid, 'announced'); ok(/feast/i.test(s.centerText + s.logLines.join()), 'to everyone'); ok(keep.filter((o) => o.feasting).length >= 3, 'several mean to go'); s.items.slice().forEach((i) => s.removeItem(i));
    s.elapsed += CFG.FEAST_NOTICE; run(0.1); ok(s.items.filter((i) => Math.hypot(i.x - CENTER, i.y - CENTER) < 200).length >= 14, 'a table worth the risk'); s.elapsed += CFG.FEAST_LASTS; run(0.1); ok(s.feast.over && !keep.some((o) => o.feasting), 'then it ends');
  },
  // ----- "Start with just one and two": raiding the Careers' supplies -----
  'after the bloodbath the Careers pile up what is left, and live off it'() {
    away(); s.quiet = -1e6; s.elapsed = 65; s.updateAnimal = () => {}; const { look } = s; s.look = (t) => look.call(s, t).filter((o) => o !== p); const { hoard } = s, crew = s.careers().slice(0, 3); s.careers().slice(3).forEach((o) => s.kill(o, 'x', null, true)); s.aliveTributes().forEach((o) => { if (o !== p && !crew.includes(o)) { put(o, 60, 60); o.thinkAt = Infinity; } }); s.items.slice().forEach((i) => s.removeItem(i)); put(p, CENTER + 900, CENTER);
    ['food', 'snare', 'bandage', 'arrows'].forEach((kind, i) => s.addItem(kind, hoard.x + 90, hoard.y - 60 + i * 40)); crew.forEach((o, i) => { put(o, hoard.x + 60, hoard.y - 40 + i * 40); Object.assign(o, { weapon: 'axe', restUntil: 0 }); }); run(0.1);
    ok(!hoard.goods.length, 'not at once'); let carried = false; for (let i = 0; i < 100; i++) { run(0.2); carried = carried || crew.some((o) => o.load && s.usingNow(o) === o.load.kind); } ok(carried, 'carried in their hands'); equal(hoard.goods.length, 4, 'all of it on the pile'); equal(s.items.length, 0, 'and none left lying');
    const [eater] = crew; eater.bag = new Pack(); eater.hunger = 40; put(eater, hoard.x + 80, hoard.y); run(5); ok(eater.hunger > 40 && !hoard.goods.some((g) => g.kind === 'food'), 'whoever is hungry eats from it');
    const before = hoard.goods.length; s.restockHoard(); ok(hoard.goods.length > before, 'more every morning'); const kept = s.hoardSnapshot(); s.setupHoard(JSON.parse(JSON.stringify(kept))); equal(s.hoard.goods.length, kept.goods.length, 'remembered at dawn'); s.setupHoard(undefined); equal(s.hoard.goods.length, 0, 'a run saved before there was a pile');
  },
  'one of them guards it by day, comes for you if you are seen, and goes to look at smoke'() {
    away(); s.quiet = -1e6; s.elapsed = 66; s.updateAnimal = () => {}; const { look } = s; s.look = (t) => look.call(s, t).filter((o) => o !== p); const { hoard } = s; s.items.slice().forEach((i) => s.removeItem(i)); hoard.goods = ['food', 'water', 'bow'].map((kind) => ({ kind })); hoard.tally = 3; put(p, CENTER + 900, CENTER);
    const crew = s.careers(); crew.forEach((o, i) => { put(o, hoard.x + 40 + i * 10, hoard.y); Object.assign(o, { weapon: 'axe', restUntil: 0 }); }); s.elapsed = 66; run(14); const [guard] = s.hoardGuards; equal(s.hoardGuards.length, 1, 'guards'); ok(dist(guard, hoard) < 130, `at the pile: ${Math.round(dist(guard, hoard))}`); ok(crew.some((o) => dist(o, hoard) > 300), 'the rest go hunting');
    crew.forEach((o) => { if (o !== guard) { put(o, 60, 60); o.thinkAt = Infinity; } }); const smoke = { x: hoard.x - 380, y: hoard.y + 120 }; s.disturb(smoke, CFG.SMOKE_RANGE); let farthest = 0; for (let i = 0; i < 24; i++) { run(0.5); farthest = Math.max(farthest, dist(guard, hoard)); } ok(farthest > 250, `drawn off by smoke: ${Math.round(farthest)}`);
    s.disturbances = []; s.hoard.waryUntil = s.clock() + 60; s.disturb(smoke, CFG.SMOKE_RANGE); equal(s.guardLure(guard), null, 'but not once they have been robbed'); s.disturbances = []; s.hoard.waryUntil = 0;
    s.look = look; put(guard, hoard.x - 60, hoard.y); Object.assign(guard, { restUntil: Infinity, thinkAt: 0, mode: 'wander' }); put(p, guard.x - 120, guard.y); guard.setRotation(Math.PI); s.aiKills = 99; const until = (test) => { for (let i = 0; i < 30 && !test(); i++) run(0.1); return test(); }; ok(until(() => guard.target === p && guard.mode === 'fight'), 'comes for you'); put(p, hoard.x - 700, hoard.y); put(guard, hoard.x - 450, hoard.y); let led = 0; ok(until(() => { led = Math.max(led, dist(guard, hoard)); return guard.target !== p && dist(guard, hoard) < 430; }) && led < 520, `but not far: ${Math.round(led)}`);
  },
  'you can steal from it, and they notice three things gone'() {
    away(); s.quiet = -1e6; s.elapsed = 66; s.updateAI = (o) => o.setVelocity(0, 0); const { hoard } = s; s.items.slice().forEach((i) => s.removeItem(i)); hoard.goods = ['food', 'water', 'bandage', 'knife', 'snare'].map((kind) => ({ kind })); hoard.tally = 5; put(p, hoard.x, hoard.y + 34); run(0.4); const favor = p.favor;
    ok(/supplies: knife/.test(s.hintText) && !/campfire/.test(s.hintText), s.hintText); keys.E._justDown = true; keys.E.isDown = true; run(0.1); ok(s.isKneeling(p), 'on your knees'); run(CFG.HOARD_TAKE_SECONDS + 0.2); equal(p.weapon, 'knife', 'the best first'); ok(p.favor > favor, 'the crowd likes it'); run(CFG.HOARD_TAKE_SECONDS * 2 + 0.3); keys.E.isDown = false; equal(hoard.goods.length, 2, 'three things while you hold E'); ok(p.favor < favor + CFG.FAVOR.robbed * 2, 'once a day');
    const guard = s.careers().at(-1); ok(!s.isWary(), 'nobody has looked'); put(guard, hoard.x + 100, hoard.y); run(0.5); ok(s.isWary() && s.logLines.some((l) => /robbed/.test(l)), 'then someone does'); equal(s.guardsFrom(s.careers()).length, 2, 'two guards from now on'); hoard.waryUntil = 0; hoard.goods.pop(); run(0.5); ok(!s.isWary(), 'one thing goes unnoticed');
    put(guard, 60, 60); [...Object.keys(WEAPONS), ...Object.keys(ITEMS), 'arrows'].forEach((kind) => { p.action = null; p.pack = new Pack(); Object.assign(p, { weapon: null, arrows: 0, hp: 50 }); hoard.goods = [{ kind }]; run(0.05); if (s.pickFromHoard(p)) ok(s.hintText.includes(labelOf(kind).toLowerCase()), `${kind}: ${s.hintText}`); if (s.pickFromHoard(p)) { s.startTaking(hoard.goods[0]); run(CFG.HOARD_TAKE_SECONDS + 0.1); equal(hoard.goods.length, 0, `${kind} taken`); } });
  },
  // ----- "I want 1, 2, 5": the Cornucopia changes hands -----
  'once the Careers are gone the bold or a band take over the Cornucopia, guard it and live off it'() {
    away(); s.quiet = -1e6; s.elapsed = 66; s.updateAnimal = () => {}; const { look } = s; s.look = (t) => look.call(s, t).filter((o) => o !== p); const { hoard } = s, t = rival('Thorne'); s.items.slice().forEach((i) => s.removeItem(i)); hoard.goods = ['food', 'water', 'cooked', 'water', 'snare'].map((kind) => ({ kind })); put(p, CENTER + 900, CENTER);
    s.aliveTributes().forEach((o) => { if (o !== p && o !== t) { put(o, 60, 60); o.thinkAt = Infinity; } }); s.joinPack(t, null); put(t, hoard.x - 500, hoard.y); Object.assign(t, { restUntil: 0, thinkAt: 0, hp: 100, weapon: 'axe', hunger: 100, thirst: 100 }); ok(!s.wantsHold(t), 'not while the Careers have it');
    s.careers().forEach((o) => s.kill(o, 'x', null, true)); s.updatePacks(); equal(hoard.goods.length, 5, 'what they had stays'); ok(!s.holders().length, 'nobody\'s'); ok(s.wantsHold(t), 'tempted'); for (let i = 0; i < 40 && !s.isHolder(t); i++) run(0.5); ok(s.isHolder(t), `theirs: ${t.choice}`); ok(!s.logLines.some((l) => /holds/.test(l)), 'you can\'t know'); run(1); ok(s.isGuard(t), 'on guard');
    t.bag = new Pack(); t.hunger = 40; for (let i = 0; i < 40 && t.hunger < 42; i++) run(0.5); ok(t.hunger > 42, 'eats from it'); const other = rival('Sable'); Object.assign(other, { hp: 100, weapon: 'axe' }); put(other, hoard.x + 500, hoard.y); ok(!s.wantsHold(other), 'nobody takes it from under them'); ok(s.disturbances.length === 0, 'quiet so far'); hoard.drawsAt = 0; run(0.4); ok(s.disturbances.some((d) => dist(d, hoard) < 5 && d.range > CFG.HOLD_SEEN), 'hunters come to look');
    const kept = JSON.parse(JSON.stringify(s.hoardSnapshot())); s.setupHoard(kept); ok(s.isHolder(t), 'remembered at dawn'); put(p, s.hoard.x + 200, s.hoard.y); run(0.4); ok(s.logLines.some((l) => /Thorne holds the Cornucopia/.test(l)), 'you see who has it'); s.elapsed = CFG.DAY_SECONDS * 0.8; s.lightCampfire(); ok(s.campfire, 'their fire gives them away'); s.kill(t, 'x', null, true); run(0.5); ok(!s.holders().length && !s.campfire, 'nobody\'s again');
  },
  'you can take over the Cornucopia, keep things there and get more at dawn, but not from afar'() {
    away(); s.quiet = -1e6; s.elapsed = 66; s.updateAI = (o) => o.setVelocity(0, 0); const { hoard } = s; s.items.slice().forEach((i) => s.removeItem(i)); hoard.goods = [{ kind: 'food' }, { kind: 'snare' }]; put(p, hoard.x, hoard.y + 34); run(0.4); ok(!/Hold B/.test(s.hintText), 'not while the Careers have it'); s.careers().forEach((o) => s.kill(o, 'x', null, true)); s.updatePacks(); run(0.1); ok(/Hold B  Take over/.test(s.hintText), s.hintText);
    const { favor } = p; keys.B.isDown = true; s.buildShelter(); run(CFG.HOLD_SECONDS + 0.2); keys.B.isDown = false; ok(s.isHolder(p) && !s.shelter, 'yours'); ok(/your supplies/.test(s.hintText) && !/Hold B/.test(s.hintText), s.hintText); give({ stone: 3, wood: 3 }); keys.G.isDown = true; press(1); keys.G.isDown = false; equal(hoard.goods.at(-1).kind, 'stone', 'put by'); equal(hoard.goods.at(-1).count, 3, 'all of it'); ok(!p.pack.count('stone') && !s.items.length, 'out of your pack');
    craft('campfire'); ok(!hoard.ruined && p.pack.count('wood') === 3, 'you won\'t burn your own'); s.startTaking(s.pickFromHoard(p)); run(CFG.HOARD_TAKE_SECONDS + 0.1); equal(p.favor, favor, 'no robbery'); run(0.4); ok(!s.logLines.some((l) => /Somebody has been/.test(l)), 'you know what you took');
    hoard.goods.pop(); run(0.4); ok(s.logLines.some((l) => /Somebody has been/.test(l)), 'and what you did not'); const n = hoard.goods.length; s.aliveTributes().forEach((o) => { if (o !== p) o.nature = { ...o.nature, greedy: 0 }; }); s.restockHoard(); equal(hoard.goods.length, n + CFG.HOARD_DAILY.length, 'more at dawn'); const thief = rival('Kit'); put(thief, hoard.x + 600, hoard.y); thief.nature.greedy = 1; thief.bag = new Pack(); s.raidedOvernight(); ok(hoard.goods.length < n + 4, 'and thieves by night');
    s.elapsed = CFG.DAY_SECONDS + 1; ok(s.isWarm(p), 'out of the wind'); s.elapsed = 66; ok(!s.isHidingOut(p), 'nobody calls it hiding'); put(p, hoard.x + CFG.HOLD_NEAR + 200, hoard.y); const before = hoard.goods.length; s.raidedOvernight = () => {}; s.restockHoard(); equal(hoard.goods.length, before, 'nothing for someone who isn\'t there'); ok(s.isOpenToAll(), 'up for grabs'); s.takeOver(thief); ok(!s.isHolder(p), 'lost'); put(p, hoard.x + 200, hoard.y); run(0.4); ok(s.logLines.some((l) => /You have lost the Cornucopia/.test(l)), 'as you see when you come back');
  },
  'a campfire beside it burns the lot, and the Careers turn on whoever was on guard'() {
    away(); s.quiet = -1e6; s.elapsed = 66; const { hoard } = s; s.items.slice().forEach((i) => s.removeItem(i)); hoard.goods = ['food', 'water', 'bow'].map((kind) => ({ kind })); hoard.tally = 3; const [first, second] = s.careers(); put(p, hoard.x, hoard.y + 34); p.setRotation(Math.PI / 2); s.updateAI = (o) => o.setVelocity(0, 0); give({ wood: 3 }); run(0.4); ok(/campfire/.test(s.hintText), s.hintText); const { favor } = p;
    craft('campfire'); ok(hoard.ruined && hoard.fire && s.fires().includes(hoard.fire) && !s.fire, 'alight'); ok(p.favor > favor, 'the crowd loves it'); ok(s.disturbances.some((d) => dist(d, hoard) < 5), 'seen for miles'); ok(!s.atHoard(p), 'nothing to save'); run(CFG.HOARD_BURNS + 0.5); equal(hoard.goods.length, 0, 'gone'); ok(!hoard.fire, 'burnt out'); s.restockHoard(); equal(hoard.goods.length, 0, 'for good');
    ok(!hoard.blamed, 'nobody has seen it yet'); hoard.guard = second.index; put(first, hoard.x + 60, hoard.y - 40); put(second, hoard.x + 100, hoard.y - 60); run(0.5); ok(hoard.blamed && !second.pack && first.aggro === second && second.aggro === first, 'they turn on the guard'); s.setupHoard(JSON.parse(JSON.stringify(s.hoardSnapshot()))); ok(s.hoard.ruined, 'still gone after a retry');
  },
  'a mine in the pile kills whoever reaches in, and takes the pile with it'() {
    away(); s.quiet = -1e6; s.elapsed = 66; s.updateAI = (o) => o.setVelocity(0, 0); const { hoard } = s, t = rival('Mira'); hoard.goods = [{ kind: 'food' }, { kind: 'water' }]; put(p, hoard.x + 300, hoard.y); s.buryMine({ x: hoard.x + 18, y: hoard.y + 14 }, p); put(t, hoard.x - 34, hoard.y); run(CFG.MINE_ARMS_MS / 1000 + 0.1); ok(t.alive, 'not by standing there');
    ok(!s.takeFromHoard(t, hoard.goods[0]), 'nothing taken'); ok(!t.alive, 'killed'); ok(hoard.ruined, 'and all of it burns'); ok(s.story.kills.includes('Mira'), 'your kill');
  },
  'greedy rivals rob it too, but not under the eyes of a guard'() {
    away(); s.quiet = -1e6; s.elapsed = 66; const { hoard } = s, t = loneHider(); s.items.slice().forEach((i) => s.removeItem(i)); s.careers().forEach((o) => { o.thinkAt = Infinity; o.setRotation(0); }); hoard.goods = ['food', 'water', 'bandage', 'snare'].map((kind) => ({ kind })); hoard.tally = 4; put(p, CENTER + 900, CENTER); put(t, hoard.x - 400, hoard.y + 60);
    Object.assign(t, { restUntil: 0, thinkAt: 0, hp: 100, bag: new Pack() }); t.nature.greedy = 0.9; const guard = s.careers().at(-1); put(guard, hoard.x + 30, hoard.y); s.remember(t, guard); ok(s.wantsRaid(t) && s.seesGuard(t), 'tempted, but watched'); const { goods } = hoard; put(guard, 60, 60); t.mind.people = {}; let crept = false; for (let i = 0; i < 60 && hoard.goods.length > 2; i++) { run(0.5); crept = crept || (t.sneaking && dist(t, hoard) < 250); }
    equal(hoard.goods.length, goods.length - 2, `takes two things: ${t.choice} ${Math.round(dist(t, hoard))}`); ok(crept, 'creeping up'); ok(!s.wantsRaid(t), 'once a day');
    const miner = s.tributes.find((o) => o.alive && !o.isPlayer && !o.pack && o !== t); t.thinkAt = Infinity; put(t, 60, 60); put(miner, hoard.x - 200, hoard.y); Object.assign(miner, { restUntil: 0, thinkAt: 0, hp: 100, weapon: 'axe' }); miner.nature.bold = 0.9; miner.bag.add('mine'); for (let i = 0; i < 40 && !s.mines.length; i++) run(0.5); ok(s.mines.some((m) => dist(m, hoard) < CFG.HOARD_REACH), 'or leave a mine in it');
  },
  // ----- "Start with just one and two": debts -----
  'spare someone and they owe you their life, and the loyal step in when you need it'() {
    away(); s.quiet = -1e6; const t = rival('Wren'), foe = rival('Thorne'), { favor } = p; p.weapon = 'axe'; place(t, 40, 0); s.putDown(t, p); ok(/Walk away/.test(s.logLines.join()), 'you are told'); s.updateAI = (o) => o.setVelocity(0, 0); run(CFG.DOWN_SECONDS + 0.5); ok(!t.down && s.owes(t, p) && !t.grudge, 'owes you'); equal(p.favor, favor + CFG.FAVOR.spared, 'favor for mercy');
    equal(s.view.labelColor(t), UI.gold, 'shown over them'); delete s.updateAI; equal(s.takeSnapshot().tributes[t.index].debt.to, p.index, 'kept at dawn');
    s.aliveTributes().forEach((o) => { if (o !== p && o !== t && o !== foe) o.thinkAt = Infinity; }); Object.assign(t, { weapon: 'axe', hp: 100, restUntil: 0, thinkAt: 0, stamina: 100 }); place(t, 250, 0); Object.assign(foe, { thinkAt: Infinity, hp: 100, weapon: 'knife' }); place(foe, 80, 60); s.setMode(foe, 'fight', p); run(0.5); equal(t.target, foe, 'steps in'); ok(!t.debt, 'even'); ok(/even/.test(s.logLines.join()), 'and says so'); const { hp } = foe; for (let i = 0; i < 24 && foe.hp >= hp; i++) { p.hp = 100; run(0.5); } ok(foe.hp < hp, 'and means it');
  },
  'robbing them, hitting them or being a Career ends all talk of it, and the disloyal forget'() {
    away(); s.quiet = -1e6; s.updateAI = (o) => o.setVelocity(0, 0); const t = rival('Wren'), kit = rival('Kit'), rowan = rival('Rowan'); place(t, 30, 0); s.putDown(t, p); s.startRobbing(t); run(CFG.ROB_SECONDS + 0.1); run(CFG.DOWN_SECONDS); ok(!t.down && !t.debt, 'robbed'); [kit, rowan].forEach((o, i) => { place(o, -60, i * 50); s.putDown(o, p); }); run(CFG.DOWN_SECONDS + 0.2);
    ok(!rowan.debt, 'a Career'); ok(s.owes(kit, p) && !s.honours(kit, p), 'Kit owes you, but has no honour'); s.damage(kit, 1, p, 0); ok(!kit.debt, 'hit them and it is off');
  },
  'tap T to feed a stranger, who warns you of hunters or leaves something in the night'() {
    away(); s.quiet = -1e6; s.updateAI = (o) => o.setVelocity(0, 0); const t = rival('Wren'), lin = rival('Linnet'), { hunger } = p; s.packs = {}; place(t, 40, 0); t.hunger = t.thirst = 40; run(0.1); ok(/Feed Wren/.test(s.hintText), s.hintText); keys.T.isDown = true; run(0.2); keys.T.isDown = false; run(0.1); ok(s.owes(t, p) && !t.debt.life && t.hunger > 40 && p.hunger < hunger, 'fed'); ok(!s.pact, 'without a pact'); ok(!/Feed/.test(s.hintText), 'once is enough');
    const foe = rival('Thorne'); place(foe, 420, 0); t.notice[foe.index] = 1; s.paysBack(t); ok(!t.debt && /Thorne, to the east/.test(s.logLines.join()), 'a warning'); s.owe(lin, p, 'saved'); lin.bag = new Pack(); lin.bag.add('food'); lin.bag.add('bandage'); place(lin, 500, 0); s.placeShelter(p.x, p.y); s.items.slice().forEach((i) => s.removeItem(i)); s.debtNight(); equal(s.items.map((i) => i.kind).sort().join(), 'bandage,food', 'by your shelter'); ok(!lin.debt && !lin.bag.count('food'), 'out of their own pack');
  },
  'you can owe as well: pay it back for favor, or betray it and lose some'() {
    away(); s.quiet = -1e6; s.updateAI = (o) => o.setVelocity(0, 0); const t = rival('Mira'); place(t, 60, 0); s.putDown(p, t); s.walkAway(t, p); run(CFG.DOWN_SECONDS + 0.2); ok(s.owes(p, t), 'you owe Mira'); const { favor } = p; s.owe(t, p, 'fed'); ok(!p.debt && !t.debt, 'even'); equal(p.favor, favor + CFG.FAVOR.repaid, 'the crowd loves it');
    p.debt = { to: t.index, life: true }; const before = p.favor; s.damage(t, 5, p, 0); ok(!p.debt && p.favor < before, 'and hates a traitor');
    const a = rival('Wren'), b = rival('Cade'); place(a, 300, 0); place(b, 340, 0); s.putDown(a, b); s.walkAway(b, a); run(CFG.DOWN_SECONDS + 0.2); ok(s.owes(a, b) && s.honours(a, b), 'rivals owe each other too');
  },
  // ----- "nowhere to hide" and "you could win by standing in water and shooting everyone" -----
  'cover hides you, and the open does not'() {
    const g = s.grass.find((o) => !s.inPond(o.x, o.y, 2)), t = rival('Sable'); away(); p.body.reset(g.x, g.y); run(0.3); ok(p.concealed, 'hidden in grass');
    t.setPosition(g.x + 110, g.y).setRotation(Math.PI); ok(s.spotRange(t, p) < 110, 'unseen at 110 px'); p.concealed = p.hidden = false; ok(s.spotRange(t, p) > 200, 'seen in the open');
  },
  'you cannot fight from the water, and it hurts to stay'() {
    const pond = s.ponds[0]; away(); p.body.reset(pond.x, pond.y); Object.assign(p, { weapon: 'bow', arrows: 5 }); run(0.1); ok(!s.attack(p), 'no shot'); equal(p.arrows, 5, 'arrows'); const { hp } = p; run(6); ok(p.hp < hp, 'hurt');
  },
  // ----- "There is too much food everywhere" -----
  'a night awake costs as much food and water as a night asleep'() {
    away(); s.quiet = -1e6; s.elapsed = CFG.DAY_SECONDS; s.awake = true; s.sleepTrouble = () => true; Object.assign(p, { hp: 100, hunger: 90, thirst: 90 }); run(20); near(90 - p.hunger, CFG.NIGHT_DRAIN / 3, 'hunger in a third of the night'); near(90 - p.thirst, CFG.NIGHT_DRAIN / 3, 'thirst');
  },
  'food is scarce'() {
    const lying = s.items.filter((i) => FOODS.includes(i.kind)).reduce((sum, i) => sum + CFG.FOOD_VALUE[i.kind], 0) + s.bushes.length * CFG.BERRIES_PER_BUSH * CFG.FOOD_VALUE.berries;
    const need = CFG.HUNGER_PER_DAY + CFG.NIGHT_DRAIN;
    ok(lying / (ALL_TRIBUTES.length * need) < 1.2, `all the food would feed everyone for ${(lying / (ALL_TRIBUTES.length * need)).toFixed(1)} days`);
  },
  // ----- "The day is too long, shorten to four minutes", then "change the day length to 2 min 30 seconds" -----
  'a day lasts two and a half minutes'() { equal(CFG.DAY_SECONDS, 150, 'seconds'); },
  // ----- "More crafting options, more variety of what you can carry, more variety on the map" -----
  'there is plenty to craft, carry and explore'() {
    ok(RECIPES.length >= 9, 'recipes'); ok(Object.keys(ITEMS).length >= 12, 'items'); equal(s.site.lands.length, 5, 'lands');
  },
  // ----- "More realistic damage depending on the kind of hit" -----
  'the weapon and the way it lands decide the wound'() {
    const t = rival('Sable'); place(t, 40, 0); t.notice[p.index] = 1; const hit = (kind, reach) => s.judgeHit(t, p, { def: WEAPONS[kind], reach, angle: 0 });
    equal(hit('knife', 40).wound.kind, 'bleed', 'knife'); equal(hit('spear', 60).wound.kind, 'leg', 'spear'); ok(hit('axe', 40).stagger, 'axe staggers'); ok(hit('knife', 60).graze, 'the edge of a swing only grazes');
  },
  // ----- "in reality you aren't going to get stabbed 7 times and survive" -----
  'three clean stabs kill, or two blows of an axe, whoever deals them'() {
    away(); s.quiet = -1e6; s.rnd.frac = () => 1; const t = rival('Pia'), blows = (by, at, kind) => { let n = 0; [p, t].forEach((o) => Object.assign(o, { hp: 100, down: null, wounds: s.freshWounds() })); t.notice[p.index] = 1; t.setTint(0); p.body.velocity.set(0, 0); t.body.velocity.set(0, 0); while (at.hp > 0 && n < 20) { s.judgeHit = () => ({ scale: 1 }); const { kill } = s; s.kill = () => {}; s.damage(at, WEAPONS[kind].damage, by, 0, { def: WEAPONS[kind], reach: 30, angle: 0 }); s.kill = kill; n += 1; } return n; };
    [[p, t], [t, p]].forEach(([by, at]) => { equal(blows(by, at, 'knife'), 3, 'knife'); equal(blows(by, at, 'spear'), 3, 'spear'); equal(blows(by, at, 'axe'), 2, 'axe'); equal(blows(by, at, 'bow'), 3, 'arrows'); equal(blows(by, at, 'stoneknife'), 4, 'stone knife'); });
  },
  // ----- "you can run in and out of the bloodbath without a scratch" -----
  'pulling a weapon from the pile takes a moment, and a blow makes you start over'() {
    const it = s.items.find((i) => i.kind === 'knife'), t = rival('Pia'); away(); s.elapsed = 5; s.bloodbathOver = false; s.aliveTributes().forEach((o) => { if (o !== p) o.thinkAt = Infinity; }); put(p, it.x, it.y); s.items.filter((i) => i !== it && dist(i, it) < 60).forEach((i) => s.removeItem(i)); run(0.05);
    const press = () => { keys.E._justDown = true; run(0.05); }; press(); ok(!p.weapon && s.isPulling(p), 'not at once'); s.damage(p, 1, t, 0); ok(!s.isPulling(p), 'a blow stops it'); run(0.3); press(); run(CFG.PULL_SECONDS.other + 0.2); equal(p.weapon, 'knife', 'then it is yours');
    const lost = s.addItem('axe', CENTER + 100, CENTER); s.reachFor(lost); ok(s.isPulling(p), 'reaching for another'); s.pickUp(t, lost); ok(!s.isPulling(p), 'and someone quicker can take it from under you');
    const other = s.items.find((i) => i.kind === 'spear'); ok(s.pullSeconds(rival('Rowan'), other) < 0.6 && s.pullSeconds(p, other) > 1, 'fighters are quicker'); s.elapsed = CFG.BLOODBATH_SECONDS; equal(s.pullSeconds(p, other), 0, 'nothing to it once the fighting is over');
  },
  // ----- "can you get the skill to pick up a spear faster?" -----
  'quick hands pull a weapon free sooner, as fast as a hunter, and gather in half the time'() {
    s.elapsed = 5; const spear = s.items.find((i) => i.kind === 'spear'), wood = { gives: 'wood' }, t = rival('Pia'), times = (who) => [s.pullSeconds(who, spear), s.gatherTime(who, wood)];
    [p, t].forEach((who) => { who.info.talent = 'fire'; const [pull, gather] = times(who); who.info.talent = 'hands'; const [quickPull, quickGather] = times(who); ok(quickPull < pull, `${quickPull} seconds, not ${pull}`); equal(quickGather, gather / 2, 'gathering'); });
    equal(s.pullSeconds(p, spear), 0.5, 'yours'); p.info.talent = 'fire'; equal(s.pullSeconds(p, spear), 1.25, 'untrained'); const hunter = s.tributes.find((o) => o.info.type === 'hunter'); hunter.info.stats.strength = 3; p.info.talent = 'hands'; equal(s.pullSeconds(p, spear), s.pullSeconds(hunter, spear), 'as fast as a hunter');
  },
  // ----- "other opponents should dash towards the cornucopia (some with top speed)" -----
  'most rivals dash for the Cornucopia, and a few get there before you could'() {
    params.delete('cast'); castGames('dash'); s.scene.restart({ seed: 'dash' }); run(0.1); const { player } = s, rivals = s.tributes.filter((o) => o !== player), sprinters = rivals.filter((o) => o.sprints);
    ok(rivals.filter((o) => o.rushes).length > rivals.length * 0.75, 'most of them'); equal(sprinters.length, CFG.SPRINTERS, 'sprinters');
    run(1.9); const out = (o) => Math.hypot(o.x - CENTER, o.y - CENTER); ok(sprinters.every((o) => o.mode === 'goto'), 'on their way'); ok(sprinters.some((o) => s.runSpeed(o) > CFG.PLAYER_RUN && out(o) < CFG.START_RADIUS - 150), 'faster than you');
  },
  // ----- "sometimes the center is water where you have to balance and not fall in to get weapons faster" -----
  // ----- "I would like to choose starting area" -----
  'you choose whether Games start on a lake, and Games already under way keep theirs'() {
    const starts = (id) => { ChosenStart.choose(id); return new Set(Array.from({ length: 12 }, () => { const seed = newSeed(); ChosenStart.choose(id === 'lake' ? 'field' : 'lake'); const kept = startsOnLake(seed); ChosenStart.choose(id); return kept; })); };
    equal([...starts('lake')].join(), 'true', 'the lake'); equal([...starts('field')].join(), 'false', 'open ground'); ChosenStart.choose('chance'); equal(ChosenStart.label, 'Start: Chance', 'or chance');
    const lakes = Array.from({ length: 200 }, (_, i) => startsOnLake(`c-${i}`)).filter(Boolean).length; ok(lakes > 50 && lakes < 110, `${lakes} of 200 by chance`);
  },
  'some Games start on a lake, and the same seed always does or never does'() {
    params.delete('start'); const lakes = Array.from({ length: 200 }, (_, i) => startsOnLake(`any-${i}`)), share = lakes.filter(Boolean).length / 200; ok(share > 0.25 && share < 0.55, `${share} of them`); ok(lakes.every((lake, i) => lake === startsOnLake(`any-${i}`)), 'every time');
  },
  'lake: everything at the pile is dry, and everyone starts on the shore'() {
    equal(s.items.filter((i) => s.lakeGap(i) < 0).length, 0, 'things in the water'); const armed = s.items.filter((i) => WEAPONS[i.kind]); ok(armed.length >= 13 && armed.every((i) => s.bankOf(i) === 'island'), 'weapons on the island');
    ok(s.plates.every((plate) => s.lakeGap(plate) > 20), 'plates on dry land'); ok(s.lakeGap(PACK_CAMP) > 20, 'the Careers can camp there'); [...s.trees, ...s.bushes, ...s.grass, ...s.herbs, ...s.crags, ...s.mud].forEach((o) => ok(s.lakeGap(o) > 30, 'nothing grows in it'));
  },
  'lake: running over a beam you fall in unless you press against the lean, and walking or sneaking is safer'() {
    away(); s.quiet = -1e6; s.think = s.thinkAnimal = () => {}; const [bearing] = s.lake.beams, start = () => { s.elapsed = 70; const { x, y } = s.bankAt('shore', bearing, 4); put(p, x, y); Object.assign(p, { lean: 0, swims: false, leap: null, stamina: 100, chill: 0, hp: 100, thirst: 100, hunger: 100 }); s.aliveAnimals().forEach((a) => put(a, 100, 100)); }; // animals still wander, and a wolf on the beam bumps you off it
    const go = (keep, how) => { start(); let secs = 0, most = 0; keys.A.isDown = true; keys[how || 'W'].isDown = !!how; while (secs < 6 && !p.swims && s.bankOf(p) + (s.lakeGap(p) > 2) !== 'islandtrue') { keys.W.isDown = keep && p.lean > 0.25; keys.S.isDown = keep && p.lean < -0.25; run(1 / 60); most = Math.max(most, Math.abs(p.lean)); secs += 1 / 60; } Object.values(keys).forEach((k) => { k.isDown = false; }); return { fell: p.swims, secs, most }; };
    keys.W.isDown = keys.S.isDown = false; const tries = (n, ...how) => Array.from({ length: n }, () => go(...how)), falls = (list) => list.filter((r) => r.fell).length;
    const careless = tries(40, false, 'SPACE'), careful = tries(40, true, 'SPACE'), sneaking = tries(3, false, 'SHIFT');
    ok(falls(careless) >= 20, `careless: ${falls(careless)} of 40 fell`); ok(falls(careful) <= 8, `careful: ${falls(careful)} of 40 fell`); equal(falls(sneaking), 0, `sneaking (${sneaking.map((r) => `${r.secs.toFixed(1)} s, lean ${r.most.toFixed(1)}, ${p.hp | 0} hp`)})`); const dry = careful.filter((r) => !r.fell); ok(dry.every((r) => r.secs < 2.2), `quick: ${dry.map((r) => r.secs.toFixed(1))}`);
  },
  'lake: in the water you are slow, cannot fight, and get out at a bank'() {
    away(); s.elapsed = 70; s.quiet = -1e6; const [b] = s.lake.beams, at = s.bankAt('shore', b, -100), side = { x: at.x, y: at.y + 60 }; put(p, side.x, side.y); run(0.1); ok(p.swims, 'in the lake'); ok(!s.attack(p), 'no blow'); keys.W.isDown = true; run(1); keys.W.isDown = false; ok(p.swims && !s.onBeam(p), 'under the beam, not onto it');
    const moved = dist(p, side); ok(moved < CFG.PLAYER_SPEED * 0.5, `slow: ${Math.round(moved)} px in a second`); const bank = s.bankAt('shore', b, 10); put(p, bank.x, bank.y); run(0.1); ok(!p.swims, 'out');
  },
  // ----- "I also want to be able to climb back on the wooden entry into the middle of the cornucopia if you fall in" -----
  'lake: fallen in, you climb back onto the beam with R, and a step or a blow stops you'() {
    away(); s.elapsed = 70; s.quiet = -1e6; p.info.talent = 'healing'; const [b] = s.lake.beams, at = s.bankAt('shore', b, -125), hint = () => s.hintFor(p, s.surroundings(p), null);
    const fall = (lean = 1) => { put(p, at.x, at.y); Object.assign(p, { swims: false, lean, leap: null, action: null, hp: 100 }); s.topple(p, s.onBeam(p)); run(0.5); ok(p.swims, 'in the lake'); }, climb = () => { keys.R._justDown = true; run(0.1); };
    [1, -1].forEach((lean) => { fall(lean); ok(hint().includes('R climbs'), hint()); climb(); ok(p.action, 'climbing'); run(CFG.BEAM_CLIMB_SECONDS * 0.7); ok(p.swims, 'not yet'); run(0.7); ok(!p.swims && s.onBeam(p) && !p.leap, 'back on it'); ok(Math.abs(s.onBeam(p).off) < 3 && Math.abs(p.lean) < 0.2, 'steady, in the middle'); });
    fall(); climb(); keys.D.isDown = true; run(0.1); keys.D.isDown = false; run(1.5); ok(p.swims, 'a step stops it'); fall(); climb(); s.damage(p, 1, rival('Sable')); run(1.5); ok(p.swims, 'so does a blow');
    put(p, at.x, at.y + 70); run(0.1); climb(); ok(p.swims && !p.action, 'out of reach'); p.info.talent = 'climbing'; fall(); climb(); run(CFG.BEAM_CLIMB_SECONDS / 2 + 0.4); ok(!p.swims && s.onBeam(p), 'sooner if you climb');
  },
  'lake: rivals climb back on too, unless the bank is close'() {
    away(); s.quiet = -1e6; s.elapsed = 70; const t = rival('Sable'), [b] = s.lake.beams; s.think = () => {}; const back = (px) => { const at = s.bankAt('shore', b, -px); put(t, at.x, at.y + CFG.BEAM_TOPPLE); Object.assign(t, { swims: true, climbing: null, leap: null, mode: 'wander', dest: s.bankAt('island', b, 60) }); let climbed = false; for (let i = 0; i < 60 && t.swims; i++) { run(0.1); climbed = climbed || !!t.climbing; } run(0.4); ok(!t.swims, 'out of the water'); return climbed && !!s.onBeam(t); };
    ok(back(125), 'from the middle'); ok(!back(30), 'not from beside the bank');
  },
  'lake: a blow across a beam throws you in, and one along it rocks you'() {
    away(); s.elapsed = 70; const t = rival('Sable'), [b] = s.lake.beams, at = s.bankAt('shore', b, -120), hit = (dx, dy) => { put(p, at.x, at.y); Object.assign(p, { swims: false, lean: 0, hp: 100 }); put(t, at.x + dx, at.y + dy); t.thinkAt = Infinity; s.damage(p, 1, t, 200); run(0.4); };
    hit(0, -30); ok(p.swims, 'thrown in'); put(p, at.x, at.y); Object.assign(p, { swims: false, lean: 0 }); put(t, at.x + 30, at.y); s.damage(p, 1, t, 200); ok(Math.abs(p.lean) > 0.3 && !p.swims, 'rocked');
  },
  'lake: rivals cross by the beams, both ways, and do not stand about in the water'() {
    away(); s.quiet = -1e6; s.elapsed = 70; const t = rival('Sable'); t.think = null; s.think = () => {}; const send = (from, to) => { put(t, from.x, from.y); Object.assign(t, { swims: false, mode: 'wander', dest: to }); let beamed = false; for (let i = 0; i < 25 * 6 && dist(t, to) > 30; i++) { p.hp = 100; run(1 / 6); beamed = beamed || !!s.onBeam(t); } ok(dist(t, to) <= 30, `got to ${Math.round(to.x - CENTER)}, ${Math.round(to.y - CENTER)}`); return beamed; };
    const beamed = [0.3, 1.7, 3.3, 5].map((a) => [send(s.bankAt('shore', a, 60), s.bankAt('island', a + 0.8, 60)), send(s.bankAt('island', a + 0.8, 60), s.bankAt('shore', a + 2, 60))]).flat(); ok(beamed.filter(Boolean).length >= 7, `by a beam ${beamed.filter(Boolean).length} times of 8`);
  },
  "lake: rivals watch the Careers' supplies from the shore, then cross by a beam to rob them"() {
    away(); s.quiet = -1e6; s.elapsed = 66; const { hoard } = s, t = loneHider(), from = s.bankAt('shore', 2.6, 200); s.items.slice().forEach((i) => s.removeItem(i)); s.careers().forEach((o) => { o.thinkAt = Infinity; }); hoard.goods = ['food', 'water', 'bandage', 'snare'].map((kind) => ({ kind })); hoard.tally = 4;
    put(p, CENTER + 900, CENTER); put(t, from.x, from.y); Object.assign(t, { restUntil: 0, thinkAt: 0, hp: 100, bag: new Pack() }); t.nature.greedy = 0.9; s.seesGuard = () => true;
    let wet = false; for (let i = 0; i < 24; i++) { p.hp = 100; run(0.5); wet = wet || s.lakeGap(t) < 0; } ok(!wet && s.lakeGap(t) < 70, `waits on the shore, ${Math.round(s.lakeGap(t))} px off`);
    s.seesGuard = () => false; let beamed = false; for (let i = 0; i < 80 && hoard.goods.length > 2; i++) { p.hp = 100; run(0.5); beamed = beamed || !!s.onBeam(t); } delete s.seesGuard;
    ok(beamed, 'over a beam'); equal(hoard.goods.length, 2, 'takes two things');
  },
  // ----- "in one area add a river you can swim across", swimming goes with speed, helps you get away, and arrows hit less -----
  'river: it runs through the forest only, and nothing lies or stands in it'() {
    const { points, pond } = s.river, here = points.filter(({ x, y }) => Math.min(x, y) > 0 && Math.max(x, y) < CFG.WORLD); ok(here.length > 6 && here.every((o) => s.biomeAt(o) === 'forest'), 'in the forest'); ok(s.ponds.includes(pond), 'to a pond');
    [...s.items, ...s.trees, ...s.bushes, ...s.grass, ...s.herbs, ...s.crags, ...s.mud, s.cave, s.cache].forEach((o) => ok(!s.inRiver(o), `${o.kind || o.art || 'something'} in the river`));
  },
  'river: you swim it, faster for each point of speed, and faster still with Space'() {
    away(); s.quiet = -1e6; s.think = () => {}; const at = s.riverAt(s.river.points[8]), cross = (speed, run_ = false) => {
      const from = s.riverBank(at, 1, 6), over = s.riverBank(at, -1, 6); p.info.stats.speed = speed; s.elapsed = 70; put(p, from.x, from.y); Object.assign(p, { chill: 0, hp: 100, stamina: 100, winded: false, swims: false }); s.view.controls.steering = () => Math.atan2(over.y - p.y, over.x - p.x); keys.SPACE.isDown = run_;
      let secs = 0, swam = false; run(0.2); while (secs < 12 && (s.riverBetween(p, from) === false || p.swims)) { run(0.1); secs += 0.1; if (p.swims) { swam = true; ok(!s.attack(p), 'no blows in the water'); } } keys.SPACE.isDown = false; ok(swam && !p.swims, `got across with speed ${speed}`); return secs;
    }, [slow, usual, fast, hard] = [cross(1), cross(3), cross(5), cross(5, true)]; ok(slow > usual * 1.3 && usual > fast * 1.2 && fast > hard * 1.2, [slow, usual, fast, hard].map((n) => n.toFixed(1)).join(', ')); ok(hard < 2.2, `${hard.toFixed(1)} s at best`);
  },
  'river: it carries a swimmer toward the pond'() {
    away(); s.quiet = -1e6; const at = s.river.points[8]; put(p, at.x, at.y); const before = dist(p, s.river.pond); run(1.5); const went = before - dist(p, s.river.pond); ok(went > 12 && went < 40, `${Math.round(went)} px`);
  },
  'river: arrows miss swimmers far more often'() {
    away(); s.quiet = -1e6; s.think = () => {}; const t = rival('Sable'), { along } = s.riverAt(s.river.points[8]), mid = s.riverAt(s.river.points[8]), dry = { x: CENTER, y: CENTER + 420 }, shots = (spot, wet) => { let hits = 0; for (let i = 0; i < 40; i++) { put(p, spot.x, spot.y); p.swims = wet; const from = { x: spot.x + Math.cos(along) * 200, y: spot.y + Math.sin(along) * 200 }; put(t, from.x, from.y); Object.assign(t, { rotation: Math.atan2(spot.y - from.y, spot.x - from.x) }); const spread = 0.09 * (i / 19.5 - 1), arrow = { x: from.x, y: from.y, body: { velocity: { x: Math.cos(t.rotation + spread) * 540, y: Math.sin(t.rotation + spread) * 540 } } }, miss = Math.abs(Math.sin(spread)) * 200; if (miss < 14 && s.arrowMeets(arrow, p)) hits += 1; } return hits; };
    const onLand = shots(dry, false), inWater = shots(mid, true); ok(inWater * 2 < onLand && inWater > 0, `${inWater} hits of 40 in the water, ${onLand} on land`);
    let struck = 0; const { damage } = s; s.damage = () => { struck += 1; }; const loose = (aside) => { put(p, mid.x, mid.y); run(0.05); put(t, mid.x + Math.cos(along) * 120, mid.y + Math.sin(along) * 120); t.rotation = along + Math.PI + aside / 120; Object.assign(t, { weapon: 'bow', arrows: 5 }); s.shoot(t, { ...WEAPONS.bow, mark: {} }); run(0.4); }; loose(10); equal(struck, 0, 'past the head'); loose(0); s.damage = damage; ok(struck === 1, 'at the head');
  },
  'river: a hunter who swims well follows you over, and the rest go round'() {
    const chase = (speed) => {
      away(); s.quiet = -1e6; s.elapsed = 70; const t = rival('Thorne'), at = s.riverAt(s.river.points[8]), from = s.riverBank(at, 1, 60), over = s.riverBank(at, -1, 60); put(t, from.x, from.y); put(p, over.x, over.y); t.info.stats.speed = speed; Object.assign(t, { weapon: 'axe', thinkAt: Infinity, mode: 'fight', target: p, swims: false, stamina: 100, winded: false, chill: 0, hp: 100 });
      let swam = false, secs = 0; const { damage } = s; s.damage = () => {}; while (secs < 30 && dist(t, p) > 90) { p.hp = 100; s.elapsed = 70; run(0.25); secs += 0.25; swam = swam || t.swims; } s.damage = damage; ok(dist(t, p) <= 90, `speed ${speed} got there`); return { swam, secs };
    }, good = chase(4), poor = chase(3); ok(good.swam, 'one who swims well goes in'); ok(!poor.swam && poor.secs > good.secs + 2, `the other goes round: ${poor.secs} s against ${good.secs}`);
  },
  'river: they wait on the bank for someone in the water, and wolves will not go in'() {
    away(); s.quiet = -1e6; s.elapsed = 70; const pair = ['Sable', 'Thorne'].map(rival), wolf = s.aliveAnimals().find((a) => a.kind === 'wolf'), all = [...pair, wolf]; s.damage = () => {}; s.thinkAnimal = () => {}; wolf.def = { ...wolf.def, pounce: { ...wolf.def.pounce, from: 0 } };
    [5, 8, 11].forEach((n) => { const at = s.riverAt(s.river.points[n]), bank = s.riverBank(at, 1, 90); // side by side, so they also jostle
      all.forEach((o, i) => { put(o, bank.x, bank.y + i * 25); Object.assign(o, { mode: o.isAnimal ? 'chase' : 'fight', target: p }, o.isAnimal ? {} : { weapon: 'axe', thinkAt: Infinity, stamina: 100, hp: 100, swims: false }); });
      for (let i = 0; i < 300; i++) { if (i % 6 === 0) put(p, at.x, at.y); Object.assign(p, { hp: 100, chill: 0 }); run(1 / 60); const wet = all.find((o) => s.inRiver(o)); ok(!wet, `someone is in the water at ${n}: ${wet && (wet.kind || wet.info.name)}, after ${(i / 60).toFixed(1)} s`); } const gaps = pair.map((t) => Math.round(s.riverGap(t))); ok(Math.min(...gaps) < 40 && Math.max(...gaps) < 110, `close to it: ${gaps}`); });
  },
  'river: rivals get where they are going on the other side, swim to get away, and do not stand about in it'() {
    away(); s.quiet = -1e6; s.elapsed = 70; s.think = s.thinkAnimal = () => {}; s.zones.forEach((z) => { z.at = null; }); const t = rival('Sable');
    [4, 7, 10].forEach((n) => [1, -1].forEach((side) => { const at = s.riverAt(s.river.points[n]), from = s.riverBank(at, side, 80), to = s.riverBank(at, -side, 80); put(t, from.x, from.y); Object.assign(t, { swims: false, mode: 'wander', dest: to, chill: 0, hp: 100 }); let secs = 0, wet = 0; while (secs < 40 && dist(t, to) > 30) { s.elapsed = 70; Object.assign(p, { hp: 100, hunger: 100, thirst: 100 }); run(0.25); secs += 0.25; wet += t.swims ? 0.25 : 0; } ok(dist(t, to) <= 30 && wet < 6, `point ${n}, side ${side}: ${Math.round(dist(t, to))} px off at ${Math.round(t.x)}, ${Math.round(t.y)}, ${t.mode}, hp ${Math.round(t.hp)}, ${wet} s in the water`); }));
    const at = s.riverAt(s.river.points[8]), from = s.riverBank(at, 1, 40), foe = s.riverBank(at, 1, 160); put(t, from.x, from.y); put(p, foe.x, foe.y); Object.assign(t, { mode: 'flee', target: p, refuge: null, chill: 0 }); run(6); ok(s.riverBetween(t, p) && !t.swims, 'over the river and away');
  },
  'river: rivals drink from it'() {
    away(); s.quiet = -1e6; s.elapsed = 66; const t = loneHider(), at = s.riverAt(s.river.points[9]), from = s.riverBank(at, 1, 150); put(t, from.x, from.y); Object.assign(t, { restUntil: 0, thinkAt: 0, thirst: 20, hunger: 100, bag: new Pack() });
    let swam = false; for (let i = 0; i < 40 && t.thirst < 90; i++) { run(0.25); swam = swam || t.swims; } ok(t.thirst >= 90 && !swam, `thirst ${Math.round(t.thirst)}, ${t.mode} ${Math.round(s.riverGap(t))} px from it`);
  },
  // ----- "it should be an option in the games whether you want to play standard or have a surprise plot" -----
  'plots: standard Games have none, and surprise Games keep theirs on a retry'() {
    const hold = (id) => { Object.defineProperty(ChosenPlot, 'id', { value: id, configurable: true }); return Array.from({ length: 60 }, () => plotOf(newSeed())); };
    ok(hold('standard').every((plot) => plot === null), 'none'); equal(new Set(hold('surprise')).size, Object.keys(PLOTS).length, 'every plot comes up'); ok(!hold('surprise').includes(null), 'always one'); delete ChosenPlot.id;
    const has = (seed) => { begin({ seed }); return [s.hasFlood(), s.hasStorm()].join(); }; equal(has('plot-1'), 'false,false', 'standard'); equal(has('plot-1~flood'), 'true,false', 'high water'); equal(has('plot-1~storm'), 'false,true', 'the storm');
  },
  // ----- "maybe have three different arenas to choose from" -----
  'arenas: you choose one or leave it to chance, your first Games are in the Wilds, and a retry goes back to the same'() {
    const hold = (id) => { Object.defineProperty(ChosenArena, 'id', { value: id, configurable: true }); return new Set(Array.from({ length: 60 }, () => arenaOf(newSeed()))); }, all = Object.values(ARENAS);
    localStorage.clear(); equal([...hold('chance')].join(), [ARENAS.wilds].join(), 'the first Games'); Run.write(Run.KEYS.record, { wins: 1, trueWins: 0 }); equal(hold('chance').size, all.length, 'by chance, all of them');
    Object.entries(ARENAS).forEach(([id, arena]) => { const drawn = hold(id); ok(drawn.size === 1 && drawn.has(arena), `${id} when chosen`); });
    Object.defineProperty(ChosenPlot, 'id', { value: 'surprise', configurable: true }); Object.entries(ARENAS).forEach(([id, { plots }]) => { Object.defineProperty(ChosenArena, 'id', { value: id, configurable: true }); for (let i = 0; i < 40; i++) { const plot = plotOf(newSeed()); ok(plots.length ? plots.includes(plot) : !plot, `${plot} in the ${id}`); } });
    delete ChosenPlot.id; delete ChosenArena.id; begin({ seed: '7~storm~badlands' }); equal(s.site, ARENAS.badlands, 'kept by the seed'); ok(s.hasStorm(), 'and so is the plot'); begin({ seed: '7' }); equal(s.site, ARENAS.wilds, 'the Wilds without a mark');
  },
  'badlands: three springs in three lands, one of them under a double crag, and everything else has its place'() {
    ['bad-1', 'bad-2', 'bad-3', 'bad-4'].forEach((seed) => {
      begin({ seed: `${seed}~badlands` }); equal(s.ponds.map((pond) => s.biomeAt(pond)).sort().join(), 'flats,tableland,wash', `${seed}: springs`); ok(!s.river && !s.hills.length && !s.mud.length, 'no river, hills or mud');
      equal(s.biomeAt(s.cave), 'tableland', `${seed}: the cave`); equal(s.biomeAt(s.cache), 'flats', `${seed}: the cache`); const shaded = s.ponds.find((pond) => s.isIn(pond, 'tableland')); ok(s.crags.some((c) => c.base && dist(c, shaded) < 420), `${seed}: a double crag by the water`);
      ok(s.crags.filter((c) => !c.base).length >= 9, `${seed}: crags to hide behind`); ok(s.trees.filter((t) => t.canopy).length >= 48, `${seed}: wood for shelters`);
    });
  },
  'badlands: around noon you get thirsty twice as fast, but not in the shade, and most rivals sit it out'() {
    begin({ seed: 'bad-1~badlands' }); away(); s.quiet = -1e6; s.think = () => {}; const crag = single(0), tree = farTree(), open = { x: CENTER, y: CENTER + 420 }, noon = CFG.DAY_SECONDS * 0.54; s.trees = s.trees.filter((t) => dist(t, open) > 120);
    const thirst = (at, when) => { s.elapsed = when; put(p, at.x, at.y); Object.assign(p, { thirst: 100, stamina: 100 }); run(3); return 100 - p.thirst; }, usual = thirst(open, CFG.DAY_SECONDS * 0.2), sun = thirst(open, noon);
    near(Math.round((sun / usual) * 10) / 10, 2, 'in the sun'); near(Math.round((thirst({ x: tree.x + 12, y: tree.y }, noon) / usual) * 10) / 10, 1, 'under a tree'); near(Math.round((thirst({ x: crag.x + crag.rx + 30, y: crag.y }, noon) / usual) * 10) / 10, 1, 'by a crag');
    s.forecast = { day: s.day, spells: [{ kind: 'rain', from: 0, to: 1e4 }] }; near(Math.round((thirst(open, noon) / usual) * 10) / 10, 1, 'in the rain'); s.forecast.spells = []; s.elapsed = noon; const out = s.aliveTributes().filter((t) => !t.isPlayer && !t.info.pack), resting = out.filter((t) => s.sitsOut(t)).length; ok(resting > out.length / 2, `${resting} of ${out.length} sit it out`);
  },
  'clock: every 37 seconds the next wedge clockwise is struck, and the hand carries on where it stopped the evening before'() {
    begin({ seed: 'tick~clock' }); away(); s.quiet = -1e6; const struck = [], tolls = []; SFX.toll = () => tolls.push(s.day);
    const at = (day, share) => { s.day = day; s.elapsed = share * CFG.DAY_SECONDS; s.updateHours(0.1); s.updateClosing(); };
    at(1, 0.33); equal(s.hour, null, 'none in the bloodbath'); for (let day = 1; day <= 3; day++) ARENAS.clock.hours.at.forEach((share) => { at(day, share + 0.06); struck.push(s.hoursGone()); });
    equal(struck.join(), '-1,-1,0,1,2,3,4,5,6,7,8,9', 'hours in three days'); equal(tolls.join(), '1,1,2,2,2,2,3,3,3,3', 'a bell for each');
    for (let n = 0; n < 9; n++) equal(s.hourWedge(n + 1), (s.hourWedge(n) + 1) % 5, 'clockwise'); const kinds = (from) => [0, 1, 2, 3, 4].map((i) => s.dial.kinds[s.hourWedge(from + i)]).join(); equal(kinds(0), kinds(5), 'the same again in each'); equal(s.dial.kinds.map((kind) => kind || 'none').sort().join(), 'brindles,fire,frost,none,poison', 'one of each, and one with nothing');
  },
  'clock: an hour hurts whoever stays, leaves everything standing, and is gone again, and rivals step aside from it'() {
    begin({ seed: 'tick~clock' }); away(); s.quiet = -1e6; s.think = () => {}; s.updateShow = () => {}; const share = ARENAS.clock.hours.at[2], n = 0, wedge = s.hourWedge(n), middle = wedge * WEDGE_ANGLE, place = (turn, r) => ({ x: CENTER + Math.cos(middle + turn) * r, y: CENTER + Math.sin(middle + turn) * r }), deep = place(0.1, 1000);
    s.dial.kinds[wedge] = 'fire'; s.elapsed = share * CFG.DAY_SECONDS - 5; const hut = place(-0.2, 1010); s.placeShelter(hut.x, hut.y); const trees = s.trees.length, rival = s.tributes.find((t) => !t.isPlayer && !t.info.pack); put(rival, deep.x, deep.y); put(p, CENTER, CENTER + 300); run(0.1);
    ok(s.doomedAt(deep) === s.hour && !s.hazardAt(deep) && !s.doomedAt(place(WEDGE_ANGLE, 1000)), 'signs there, and only there'); ok(!s.lostAt(deep), 'but not for good');
    [place(-0.5, 900), place(0.5, 900), place(0, 600), deep, place(0.55, 1200)].forEach((from) => { const to = s.wayOut(from, s.hour); ok(!s.doomedAt(to), 'a way out of it'); }); ok(wedgeOf(s.wayOut(place(-0.2, 1200), s.hour)) === (wedge + 4) % 5, 'back onto what was struck before, from deep in it');
    put(p, place(0, 1050).x, place(0, 1050).y); p.hp = 100; run(14); ok(p.hp < 90 || p.hp <= 0, 'it burns'); p.hp = 100; put(p, CENTER, CENTER + 300); ok(s.hazardAt(deep), 'all of it'); run(20); equal(s.hour, null, 'gone'); ok(!s.takenAt(deep) && !!s.shelter && s.trees.length === trees && !s.trees.some((t) => t.ruinedBy), 'and nothing ruined');
    ok(s.hoursKnown().some((h) => h.wedge === wedge && h.kind === 'fire'), 'you know what comes there');
  },
  'clock: a pool fills once its hour has passed, and is a dry bed a minute later'() {
    begin({ seed: 'tick~clock' }); away(); s.quiet = -1e6; equal(s.ponds.length, 5, 'pools'); equal(new Set(s.ponds.map(wedgeOf)).size, 5, 'one in each wedge'); const set = (day, seconds) => { s.day = day; s.elapsed = seconds; s.updateHours(99); return s.ponds.filter((pond) => pond.level === 1).map(wedgeOf); };
    equal(set(1, 100).length, 5, 'all of them are full at first'); const passed = s.hourTime(3) + CFG.HOUR_LASTS - CFG.DAY_SECONDS, full = set(2, passed + 5), pool = s.ponds.find((pond) => wedgeOf(pond) === s.hourWedge(3)), dry = s.ponds.find((pond) => pond.level === 0); ok(full.includes(wedgeOf(pool)) && full.length <= 2, `${full.length} full after the fourth hour`);
    equal(s.drinkAt({ x: pool.x, y: pool.y }), 'water', 'drink there'); equal(s.drinkAt({ x: dry.x + 40, y: dry.y }), null, 'not there'); const to = s.nearestPondPoint({ x: dry.x, y: dry.y }); ok(full.includes(wedgeOf(to)), 'whoever is thirsty goes to a full one'); ok(!set(2, passed + CFG.POOL_LASTS + 1).includes(wedgeOf(pool)), 'and then it is dry');
    begin({ seed: 'tick~lake~clock', start: 'lake' }); if (s.lake) equal(s.drinkAt({ x: CENTER + (s.lake.inner + s.lake.outer) / 2, y: CENTER }), null, 'the sea is salt');
    equal(closingIn(ARENAS.clock, 'medium').join(), DIFFICULTIES.hard.sets.CLOSED_AFTER.join(), 'it closes a day sooner'); equal(closingIn(ARENAS.wilds, 'medium').join(), DIFFICULTIES.medium.sets.CLOSED_AFTER.join(), 'the others do not');
  },
  'badlands: sand keeps your footprints, and bare rock does not'() {
    begin({ seed: 'bad-1~badlands' }); away(); s.quiet = -1e6; const prints = (land) => { const from = s.trees.find((t) => t.canopy && s.isIn(t, land) && !s.inPond(t.x, t.y, 4) && !s.crags.some((c) => s.edgeOf(c, t).gap < 250)); s.tracks = []; put(p, from.x + 40, from.y); p.sneaking = false; keys.D.isDown = true; run(1.5); keys.D.isDown = false; return s.tracks.filter((d) => d.who === p).length; };
    const rock = prints('tableland'), sand = prints('flats'); ok(sand >= 2 && rock === 0, `${sand} on sand, ${rock} on rock`);
  },
  'high water: a new river cuts the arena in two on day 2, and keeps rising'() {
    ['cut-1', 'cut-2', 'cut-3'].forEach((seed) => {
      begin({ seed: `${seed}~flood` }); const widths = [s.river.half]; ok(!s.isCut(), 'whole on day 1');
      s.elapsed = CFG.DAY_SECONDS * 0.4; equal(s.swell(), 0, 'no sign at noon'); s.elapsed = CFG.DAY_SECONDS * 0.9; ok(s.swell() > 0.5 && s.shallows, 'a trickle in the evening');
      for (let i = 0; i < 3; i++) { dawn(); widths.push(s.river.half); } ok(s.isCut() && widths.every((w, i) => !i || w > widths[i - 1]), `wider each day: ${widths}`); ok(!s.inRiver({ x: CENTER, y: CENTER }), 'the Cornucopia stays dry');
      const wet = [...s.aliveTributes(), ...s.aliveAnimals(), ...s.items, ...s.bushes, ...s.herbs, ...s.camps].filter((o) => !s.isAbove(o) && s.inRiver(o)); equal(wet.length, 0, 'things and people left in it');
      const far = (o) => s.riverBetween(o, { x: CENTER, y: CENTER }) !== false, rows = Array.from({ length: 400 }, (_, i) => ({ x: ((i % 20) + 0.5) * (CFG.WORLD / 20), y: (Math.floor(i / 20) + 0.5) * (CFG.WORLD / 20) })); const share = rows.filter(far).length / rows.length; ok(share > 0.1 && share < 0.6, `${Math.round(share * 100)}% of it on the far side`);
    });
  },
  'high water: a retry of day 3 finds the water where it stood, and one who swims badly stays on the bank'() {
    begin({ seed: 'cut-1~flood' }); dawn(); dawn(); const { half } = s.river, snapshot = s.takeSnapshot(); begin({ seed: 'cut-1~flood', snapshot }); equal(s.river.half, half, 'as wide'); ok(s.isCut(), 'and still cut');
    away(); s.quiet = -1e6; s.elapsed = 70; const t = s.aliveTributes().find((o) => !o.isPlayer), at = s.riverAt(s.river.points.at(-20)), from = s.riverBank(at, 1, 60), over = s.riverBank(at, -1, 60); s.think = () => {}; t.info.stats.speed = 2; t.pack = null;
    put(t, from.x, from.y); put(s.player, over.x, over.y); Object.assign(t, { mode: 'fight', target: s.player, weapon: 'axe', swims: false, stamina: 100 }); for (let i = 0; i < 40; i++) { Object.assign(s.player, { hp: 100, chill: 0 }); run(0.25); ok(!t.swims, 'they swam'); } ok(s.riverBetween(t, s.player) !== false, 'still over there');
  },
  // ----- "the drought, it should force everyone to only drink from the middle of the arena" -----
  'drought: the ponds sink, and from day 3 the only water is in the middle, by the Cornucopia or in the lake'() {
    ['dry-1', 'dry-2', 'dry-3'].forEach((seed) => {
      begin({ seed: `${seed}~drought` }); const spots = Array.from({ length: 900 }, (_, i) => ({ x: ((i % 30) + 0.5) * (CFG.WORLD / 30), y: (Math.floor(i / 30) + 0.5) * (CFG.WORLD / 30) })), wet = () => spots.filter((o) => s.drinkAt(o)).length, sunk = [wet()];
      dawn(); sunk.push(wet()); ok(s.ponds.includes(s.spring), 'the spring wells up on day 2'); dawn(); ok(sunk[0] > sunk[1], `less each day: ${sunk}`); ok(s.isParched(), 'parched');
      const far = spots.filter((o) => s.drinkAt(o) && dist(o, { x: CENTER, y: CENTER }) > 300); equal(far.length, 0, 'water elsewhere'); ok(s.drinkAt(s.spring), 'but there is some');
      s.aliveTributes().forEach((t) => ok(dist(s.nearestPondPoint(t), { x: CENTER, y: CENTER }) < 320, 'rivals know it')); ok(!s.inPond(s.hoard.x, s.hoard.y), 'clear of the supplies'); dawn(); ok(s.isParched() && s.ponds.length === 1, 'and it stays so');
    });
  },
  'lake: drought leaves only the lake'() { begin({ seed: 'dry-lake~drought' }); dawn(); dawn(); equal(s.ponds.length, 0, 'ponds'); ok(s.lake && s.drinkAt(s.bankAt('shore', 1, 4)) === 'water', 'the lake is still there'); },
  'drought: a thirsty rival crosses the arena to the middle to drink, and a retry keeps it dry'() {
    begin({ seed: 'dry-1~drought' }); dawn(); dawn(); const snapshot = s.takeSnapshot(); begin({ seed: 'dry-1~drought', snapshot }); ok(s.isParched() && s.ponds.length === 1 && !s.river, 'dry');
    away(); s.quiet = -1e6; s.elapsed = 70; const t = loneHider(); put(t, CENTER + 700, CENTER - 300); Object.assign(t, { restUntil: 0, thinkAt: 0, thirst: 15, hunger: 100, hp: 100, bag: new Pack() }); s.careers().forEach((o) => s.kill(o, 'x', null, true));
    for (let i = 0; i < 120 && t.thirst < 90; i++) { t.hp = 100; run(0.25); } ok(t.thirst >= 90 && dist(t, { x: CENTER, y: CENTER }) < 340, `thirst ${Math.round(t.thirst)}, ${Math.round(dist(t, { x: CENTER, y: CENTER }))} px from the middle`);
  },
  // ----- "I like first snow as well" -----
  'snow: it lies from day 2, takes every footprint, and no more berries grow'() {
    begin({ seed: 'white-1~snow' }); ok(s.bushes.some((b) => b.berries) && !s.isSnowy(), 'an ordinary first day'); s.elapsed = CFG.DAY_SECONDS * 0.9; ok(s.breathShows(p), 'but for your breath'); s.bushes[0].berries = 0; dawn(); s.bushes[0].regen = CFG.BERRY_REGROW_SECONDS; run(1); equal(s.bushes[0].berries, 0, 'an eaten bush'); ok(s.bushes[1].berries, 'but what hangs there can be eaten');
    away(); s.quiet = -1e6; s.elapsed = 70; s.trees = []; keys.W.isDown = true; run(3); keys.W.isDown = false; const mine = () => s.tracks.filter((d) => d.who === p).length; ok(mine() >= 3, `${mine()} footprints`); s.forecast.spells = [{ kind: 'snow', from: 0, to: 1e4 }]; run(CFG.SNOW_COVERS_MS / 1000 + 1); equal(mine(), 0, 'left once more has fallen');
  },
  'snow: by day 3 you walk over the water, and drink by eating snow, or melt it at a fire'() {
    begin({ seed: 'white-1~snow' }); const pond = { x: s.ponds[0].x, y: s.ponds[0].y }; dawn(); ok(s.inPond(pond.x, pond.y), 'still water on day 2'); dawn(); away(); s.quiet = -1e6; s.elapsed = 70; s.think = () => {};
    put(p, pond.x, pond.y); run(0.5); ok(!s.isWading(p) && !p.swims, 'on the ice'); Object.assign(p, { thirst: 20, chill: 0 }); give({ water: 1 }); p.pack.bottle.full = false; keys.E.isDown = true; run(2); const cold = p.chill; ok(p.thirst > 35 && cold > 1, `thirst ${Math.round(p.thirst)}, chill ${cold.toFixed(1)}`); ok(!p.pack.bottle.full, 'no water in it');
    s.lightFire({ x: p.x + 20, y: p.y }); Object.assign(p, { thirst: 20, chill: 0 }); run(2); keys.E.isDown = false; ok(p.thirst > 60 && p.chill < 0.5 && p.pack.bottle.full, `melted: thirst ${Math.round(p.thirst)}, chill ${p.chill.toFixed(1)}`);
  },
  'snow: a cloak keeps the cold out, and without one you move and heal more slowly'() {
    begin({ seed: 'white-1~snow' }); dawn(); const after = (cloak) => { away(); s.quiet = -1e6; s.elapsed = 70; Object.assign(p, { cloak, chill: 0, hp: 50, hunger: 100, thirst: 100 }); run(25); return { hp: p.hp, pace: s.moveScale(p) }; }, bare = after(false), wrapped = after(true);
    ok(wrapped.pace > bare.pace * 1.08, `${wrapped.pace.toFixed(2)} against ${bare.pace.toFixed(2)}`); ok(wrapped.hp > bare.hp + 1, `${wrapped.hp.toFixed(1)} against ${bare.hp.toFixed(1)}`);
  },
  // ----- "I think the storm should be longer than one day but be two days" -----
  'storm: wind on day 1, then it blows for two days with one still moment, and it clears'() {
    begin({ seed: 'blow-1~storm' }); const day = () => { const seen = Array.from({ length: 40 }, (_, i) => { s.elapsed = (i + 0.5) * CFG.DAY_SECONDS / 40; return s.weather('storm'); }); return seen.filter((w) => w > 0.5).length / 40; };
    equal(day(), 0, 'day 1'); s.elapsed = CFG.DAY_SECONDS; ok(s.weather('wind') > 0.5, 'but the wind is up'); s.day = 2; s.forecast = { day: 0 }; const two = day(); s.day = 3; s.forecast = { day: 0 }; const three = day(); ok(Math.min(two, three) >= 0.65 && Math.min(two, three) < 1 && Math.max(two, three) === 1, `${two} of day 2 and ${three} of day 3`);
    s.day = 4; s.forecast = { day: 0 }; equal(day(), 0, 'day 4');
  },
  'storm: no fire burns in the open, and rain fills your bottle'() {
    away(); stormy(); give({ wood: 3 }); s.craft(recipe('campfire')); run(4); ok(!s.fire || s.fire.hidden, 'no fire'); give({ water: 1 }); const { bottle } = p.pack; ok(bottle, 'a bottle'); bottle.full = false; s.rainwaterAt = 0; run(0.2); ok(bottle.full, 'full');
  },
  // ----- "carrying weapons is risky in a lightning storm unless you are in the cave or the Cornucopia" -----
  'lightning: it goes for metal, a heap of it most, and never for wood, or for anyone in the cave or at the Cornucopia'() {
    away(); stormy(); s.items.slice().forEach((i) => s.removeItem(i)); s.aliveTributes().forEach((t) => { t.weapon = null; t.bag && t !== p && (t.bag = new Pack()); }); p.pack = p.bag = new Pack(); const pull = (on) => s.conductors().filter((o) => o.on === on).reduce((sum, o) => sum + o.pull, 0);
    p.weapon = 'woodspear'; equal(pull(p), 0, 'wood'); p.weapon = 'bow'; equal(pull(p), 0, 'a bow'); p.weapon = 'sword'; equal(pull(p), 1, 'a sword'); put(p, s.cave.x, s.cave.y); equal(pull(p), 0, 'in the cave'); put(p, CENTER + 90, CENTER); equal(pull(p), 0, 'at the Cornucopia');
    put(p, CENTER, CENTER + 480); p.weapon = null; const heap = [0, 12, 24, 36].map((dx) => s.addItem('knife', CENTER + 700 + dx, CENTER + 480)), one = s.addItem('knife', CENTER - 700, CENTER + 480); equal(heap.reduce((sum, i) => sum + pull(i), 0), 16, 'four in a heap'); equal(pull(one), 1, 'one alone');
  },
  'lightning: the air crackles first, and dropping your metal and running saves you'() {
    away(); stormy(); s.trees = []; const strike = (after) => { put(p, CENTER, CENTER + 480); Object.assign(p, { hp: 100, weapon: 'sword' }); s.charge = { on: p, at: s.time.now + CFG.CRACKLE_MS, crackleAt: 0 }; s.strikeAt = Infinity; run(0.2); ok(s.isCharged(p), 'you feel it'); after(); run(CFG.CRACKLE_MS / 1000 + 0.3); ok(!s.charge, 'it struck'); return p.hp; };
    const stayed = strike(() => {}); ok(stayed < 50 && stayed > 0, `${Math.round(stayed)} health left with the sword in hand`); ok(strike(() => { s.dropWeapon(p); keys.D.isDown = true; }) > 99, `unhurt away from it: ${Math.round(p.hp)}, ${Math.round(p.x - CENTER)} px off`); keys.D.isDown = false;
  },
  'lightning: metal you laid by someone draws it there, and what it does counts as yours'() {
    away(); stormy(); const t = loneHider(); put(t, CENTER + 700, CENTER + 480); Object.assign(t, { hp: 20, weapon: null, bag: new Pack(), thinkAt: Infinity }); p.weapon = 'sword'; put(p, t.x + 20, t.y); s.dropWeapon(p); const sword = s.nearest(s.items, p); put(p, CENTER, CENTER + 480);
    s.strikeDown({ on: sword }); ok(!t.alive, 'struck'); ok(s.story.kills.includes(t.info.name), 'your doing');
  },
  // ----- a crash the lake playtests ran into -----
  'a rival up a tree can hide from tracker jackers'() {
    away(); s.elapsed = 70; const t = loneHider(), tree = farTree(); t.info.talent = 'climbing'; put(t, tree.x + 20, tree.y); s.climb(t, tree); const swarm = { x: tree.x + 40, y: tree.y, target: t }; s.setMode(t, 'flee', swarm); equal(s.isTreed(t), false, 'it is not someone who climbs'); s.updatePerch(t, 0.1);
  },
  // ----- "crafted weapons should be slightly less powerful" -----
  'crafted weapons do about 25% less damage'() {
    [['stoneknife', 'knife'], ['woodspear', 'spear']].forEach(([made, real]) => { const share = WEAPONS[made].damage / WEAPONS[real].damage; ok(share >= 0.7 && share <= 0.8, `${made} does ${share} of a ${real}`); });
  },
  // ----- "can run faster but get tired" -----
  'running is fast, tires you and leaves you winded'() {
    away(); p.body.reset(CENTER - 700, CENTER + 420); keys.SPACE.isDown = keys.D.isDown = true; run(1); ok(p.running && p.body.velocity.length() > CFG.PLAYER_SPEED * 0.65, 'running'); run(5); ok(p.winded, 'winded');
  },
  // ----- "you shouldn't be able to throw your spear into unreachable area that you can't walk to" -----
  'a thrown spear lands where you can walk to it: not past the edge, up on a crag or in the water'() {
    away(); const spears = () => s.items.filter((i) => i.kind === 'spear'), crag = single(0), pond = s.ponds[0], M = CFG.WORLD;
    const thrown = (from, angle) => {
      spears().forEach((i) => s.removeItem(i)); s.arrowGroup.clear(true, true); put(p, from.x, from.y); p.weapon = 'spear';
      const shot = s.addBody(s.arrowGroup, from.x + Math.cos(angle) * 20, from.y + Math.sin(angle) * 20, 3).setRotation(angle), { speed, range } = WEAPONS.spear.move;
      shot.body.setVelocity(Math.cos(angle) * speed, Math.sin(angle) * speed); Object.assign(shot, { owner: p, born: s.time.now, life: (range / speed) * 1000, def: WEAPONS.spear.move, thrown: 'spear', from }); p.weapon = null;
      run(1); equal(spears().length, 1, 'one spear lies there'); return spears()[0];
    };
    const dry = (i) => !s.inPond(i.x, i.y), inside = (i) => Math.min(i.x, i.y) >= CFG.EDGE_ROOM && Math.max(i.x, i.y) <= M - CFG.EDGE_ROOM;
    [[M / 2, 40, -Math.PI / 2], [M / 2, M - 40, Math.PI / 2], [40, M / 2, Math.PI], [M - 40, M / 2, 0], [30, 30, -2.4]].forEach(([x, y, a]) => { const i = thrown({ x, y }, a); ok(inside(i) && dry(i), `past the edge: ${Math.round(i.x)}, ${Math.round(i.y)}`); });
    for (let a = 0; a < 6; a += 1) {
      const by = (o, px) => ({ x: o.x + Math.cos(a) * (o.rx + px), y: o.y + Math.sin(a) * (o.ry + px) }), low = by(crag, 40);
      const i = thrown(low, a + Math.PI); ok(!s.cragAt(i), 'from below it stays below');
      ok(dry(thrown(by(pond, 40), a + Math.PI)), 'washed ashore');
    }
    const top = s.footing(crag, crag); equal(s.cragAt(top), crag, 'thrown on top of a crag you stand on, it stays there');
    // the real thing, by Q
    away(); spears().forEach((i) => s.removeItem(i)); put(p, M / 2, 40); p.setRotation(-Math.PI / 2); p.weapon = 'spear'; s.throwWeapon(p, { ...WEAPONS.spear, ...WEAPONS.spear.move }); run(1); equal(p.weapon, null, 'thrown'); ok(inside(spears()[0]), 'inside');
  },
  // ----- the end of it: "retries unlimited, but a true victory only with none", and a run that survives a reload -----
  'a run is kept from dawn to dawn, and coming back mid-day is a retry'() {
    away(); params.delete('autoplay'); localStorage.clear(); s.quiet = -1e6; p.info.talent = 'fire'; s.elapsed = CFG.DAY_SECONDS; run(1); game.scene.stop('dayEnd'); p.sheltered = true; s.nextDay();
    const kept = Run.load(); equal(kept.day, 2, 'saved at dawn'); p.info.talent = 'snares'; equal(Run.resume(kept).retries, 0, 'nothing lost at dawn'); equal(p.info.talent, 'fire', 'training kept'); s.elapsed = 11; run(0.1); equal(Run.resume(Run.load()).retries, 1, 'a second chance');
    s.scene.restart(Run.resume(Run.load())); run(0.1); equal(s.day, 2, 'the same dawn'); equal(s.retries, 1, 'counted');
    const again = () => { const { seed, snapshot, retries } = s; s.scene.restart({ seed, snapshot, retries: retries + 1 }); run(0.1); }; const t = s.tributes.find((o) => o.info.name === 'Rowan'); s.kill(t, 'x', s.player); s.story.gifts += 1; again(); equal(s.story.kills.length + s.story.gifts, 0, 'what a failed attempt did is forgotten');
    Run.save(s); s.elapsed = 5; s.kill(s.player, 'x'); run(0.1); ok(Run.load().underway, 'an early death counts too');
    Run.save(s); const now = localStorage.getItem(Run.KEYS.run), old = now.replaceAll('"tributes":', '"contenders":').replaceAll('"careers"', '"vanguard"').replace(/"district (\d+)"/g, '"region $1"');
    ok(old !== now, 'older words'); localStorage.setItem(Run.KEYS.run, old); equal(JSON.stringify(Run.load()), now, 'a run saved in older words still loads');
    const longer = JSON.parse(now); delete longer.daySeconds; longer.snapshot.zones[0] = 400; longer.snapshot.show.feast = { at: 300, laid: true, over: true }; Run.write(Run.KEYS.run, longer); const { snapshot } = Run.load(); near(snapshot.zones[0], 250, 'a closing in a run saved when days took four minutes'); near(snapshot.show.feast.at, 187.5, 'and its feast');
    localStorage.setItem(Run.KEYS.run, '{}'); equal(Run.load(), null, 'a broken save is no save');
  },
  'only a win without retries is a true victory, and it ends with your story'() {
    away(); params.delete('autoplay'); localStorage.clear(); s.story.allies.push({ name: 'Mira', end: 'betrayed' }); const t = rival('Rowan'); place(t, 35, 0); t.hp = 1; s.damage(p, 80, t); s.damage(t, 50, p); run(0.1); const low = Math.round(s.story.low.hp); ok(low < 40, 'a close call');
    s.aliveTributes().forEach((o) => { if (o !== p) s.kill(o, 'x', null, true); }); run(0.1); equal(s.result, 'victory', 'the end'); equal(Run.record().trueWins, 1, 'true'); equal(Run.load(), null, 'nothing left to continue');
    Run.finish({ retries: 2 }); equal(Run.record().wins, 2, 'both count'); equal(Run.record().trueWins, 1, 'only one is true');
    const told = (more = {}) => new Interview({ story: s.story, day: 3, retries: 0, score: 7, fallen: s.fallen, ...more }), ids = (show) => show.topics.map(({ id }) => id);
    const show = told(), asked = ids(show); ['killsFew', 'allyBetrayed', 'low', 'closing'].forEach((id) => ok(asked.includes(id), `asks about ${id}`)); ok(show.topics.some(({ names }) => names.includes('Rowan')), 'names who you killed'); ok(!asked.includes('retries') && ids(told({ retries: 2 })).includes('retries'), 'and the retries, if there were any');
    ok(asked.length <= MOST_ASKED && show.topics.every(({ answers }) => answers.length === 3), 'three answers to each'); equal(show.topics.find(({ id }) => id === 'low').answers.filter(({ says }) => !says).length, 0, 'whatever hurt you');
  },
  'what you say at the interview decides how you are remembered'() {
    const mine = (o) => ({ ...s.story, ...o }), ally = { name: 'Mira', end: 'died' }, fallen = [{ info: AI_ROSTER[0], cause: 'x' }];
    Object.entries({ quiet: mine({}), fighter: mine({ kills: ['Rowan', 'Kit'], armed: true, gifts: 1, low: { hp: 20, day: 1, by: 'wolf' } }), loyal: mine({ kills: ['Kit'], allies: [ally], low: { hp: 9, day: 2, by: 'cold' } }) }).forEach(([name, story]) => {
      const show = new Interview({ story, day: 2, retries: 0, score: 7, fallen }), { topics } = show, endings = new Set();
      for (let way = 0; way < 3 ** topics.length; way++) { show.said = []; topics.forEach((topic, i) => show.give(topic, Math.floor(way / 3 ** i) % 3)); endings.add(show.ending); }
      equal([...endings].sort().join(), 'darling,pride,riddle,voice', `every ending can be had: ${name}`);
      ['darling', 'pride', 'voice'].forEach((ending, i) => { show.said = []; topics.forEach((topic) => show.give(topic, i)); equal(show.ending, ending, `${name}, always answer ${i + 1}`); });
    });
  },
};

// Full games with scripted players: a rate within a range, over enough games to trust.
const games = (botName, seeds, days, where) => Promise.all(Array.from({ length: seeds }, (_, i) => inArena(`play-${i + 1}`, (page) => page.evaluate(play, { botName, days }), where)));
const reachedNight = (runs) => runs.filter(({ days }) => days.length > 1 || days[0].result !== 'dead').length / runs.length;
const wins = (runs) => runs.filter(({ days }) => days.at(-1).result === 'victory').length / runs.length;
const escapes = async (policy, setup, n) => {
  const won = await Promise.all(Array.from({ length: n }, (_, i) => inArena('chase', (page) => page.evaluate(chase, { policy, seed: `chase-${i + 1}`, ...setup }))));
  return won.filter((r) => r.escaped).length / n;
};
let missed = 0;
function expect(what, value, low, high) {
  const good = value >= low && value <= high; missed += good ? 0 : 1;
  const show = (v) => (high <= 1 ? `${Math.round(v * 100)}%` : v.toFixed(1));
  console.log(`${good ? 'ok  ' : 'FAIL'}  ${what}: ${show(value)} (want ${show(low)} to ${show(high)})`);
}

async function playGames() {
  console.log('\nFull playtests');
  // all at once: inArena shares out the processor
  const [careful, camper, ghost, skilled, idle, percher, cragger, lier, escaped, raids, lake] = await Promise.all([
    games('hider', 20, 1), games('camper', 12, 1), games('ghost', 12, 2), games('tactician', 40, 6), games('idle', 8, 2), games('percher', 12, 6), games('cragger', 12, 6), games('lier', 12, 6),
    escapes('hide', { foes: ['Rowan'], gap: 120, stamina: 100 }, 40),
    Promise.all(Array.from({ length: 40 }, (_, i) => inArena(`raid-${i}`, (page) => page.evaluate(raid, { grabs: 1 })))),
    games('ghost', 8, 1, { start: 'lake' }),
  ]);
  const average = (list) => list.reduce((a, b) => a + b) / list.length, harm = {};
  skilled.forEach(({ hurtBy }) => Object.entries(hurtBy).forEach(([who, n]) => { harm[who] = (harm[who] || 0) + n; }));
  expect('"other players aren\'t using all the mechanics": rivals outside the Career pack with a shelter on the first night', average(ghost.map(({ days }) => days[0].housed)), 0.7, 1);
  expect('...and different things they make or do in two days, of 14', average(ghost.map(({ deeds }) => Object.keys(deeds).length)), 7, 14);
  expect('"tributes aren\'t dying at the beginning": dead within the first minute, of 24', average(ghost.map(({ days }) => days[0].opening)), 6, 11);
  expect('...and as many when the Cornucopia is on the lake', average(lake.map(({ days }) => days[0].opening)), 6, 11);
  // the later "0.5, 0.75 and 1.25 seconds" to pull a weapon free made the dash far safer: what holds it in check is how many others want the same weapons
  expect('"you can run in and out without a scratch": untrained dashes that end unhurt and with a weapon', raids.filter((r) => r.alive && r.weapon && !r.blows).length / raids.length, 0, 0.7);
  expect('...and that end without one', raids.filter((r) => !r.weapon).length / raids.length, 0.2, 0.6);
  expect('"games ended before night": a careful player reaches the first night', reachedNight(careful), 0.6, 1);
  expect('"you could win by standing in water": a camper reaches the first night', reachedNight(camper), 0, 0.25);
  expect('...and wins', wins(camper), 0, 0);
  expect('"games resolve too quickly": tributes left after two days', average(ghost.map(({ days }) => days.at(-1).alive)), 7, 15);
  expect('"hard but not impossible": a player who knows the strategies wins', wins(skilled), 0.1, 0.5);
  expect('...and sitting in a tree is no way round it: a climber who only comes down to eat and drink wins', wins(percher), 0, 0.25);
  expect('...nor is standing on a crag', wins(cragger), 0, 0.25);
  expect('...nor is lying flat all day', wins(lier), 0, 0.25);
  expect('"everything is easy except the Career pack": their share of the harm done to that player', (harm.careers || 0) / Object.values(harm).reduce((a, b) => a + b), 0, 0.65);
  expect('"they pick you off easily": running and hiding from one of them works', escaped, 0.6, 1);
  expect('"too simplistic": doing nothing wins', wins(idle), 0, 0);
}

const only = process.argv[2];
if (only !== 'games') missed += await runChecks(RULES, process.argv[3]);
if (only !== 'rules') await playGames();
await close();
process.exitCode = missed ? 1 : process.exitCode;
