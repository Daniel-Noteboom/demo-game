// Scripted players and chases for the playtests, all played much faster than real time.
// Add a bot to BOTS to try a new play style.
import os from 'node:os';
import { openArena } from './arena-page.mjs';

// Runs in the page: plays up to `days` days and reports what happened.
export function play({ botName, days }) {
  const s = window.__arena, game = window.game, p = s.player;
  game.loop.stop();
  const pointer = { worldX: p.x, worldY: p.y, updateWorldPoint() {} };
  Object.defineProperty(s.input, 'activePointer', { value: pointer, configurable: true });
  const k = s.keys;
  const move = (to, stop = 12) => {
    if (p.leap || (p.action && p.action.crag)) to = null; // hands full
    const over = to && s.crossWater(p, to), beam = s.onBeam(p);
    if (over) [to, stop] = [{ x: over[0], y: over[1] }, 4];
    if (to && s.apart(p, to)) {
      const mine = s.cragAt(p), up = s.cragToClimb(mine, s.cragAt(to)), rock = up || mine, edge = s.edgeOf(rock, up ? p : to).at(up ? CFG.CRAG_STEP : -CFG.CRAG_STEP);
      if (!(up && s.isLame(p))) { if (dist(p, edge) < 14) { s.tryCrag(p); to = null; } else [to, stop] = [edge, 6]; }
    }
    const way = to && !over && !beam && s.wayPast(p, to);
    if (way) { if (!way.over && s.hurdleBetween(p, to)) stop = 4; to = way; }
    if (way && way.over && !p.action) s.vaults(p, Math.atan2(to.y - p.y, to.x - p.x), way.over); // V
    const far = !!to && dist(p, to) > stop, straight = far && Math.atan2(to.y - p.y, to.x - p.x), next = far && { x: p.x + Math.cos(straight) * Math.min(45, dist(p, to)), y: p.y + Math.sin(straight) * Math.min(45, dist(p, to)) };
    const tilt = beam && Math.abs(p.lean) > 0.3 ? Math.sign(p.lean) * (Math.cos(straight - beam.bearing) > 0 ? -0.8 : 0.8) : 0; // leaning back against a sway
    const ang = far ? (beam ? straight + tilt : s.skirtHazard(p, s.skirtWater(p, s.roundCrag(p, straight, next) ?? straight, dist(p, to)))) : 0;
    const dx = Math.cos(ang) * 20, dy = Math.sin(ang) * 20;
    k.A.isDown = far && dx < -6; k.D.isDown = far && dx > 6; k.W.isDown = far && dy < -6; k.S.isDown = far && dy > 6;
    if (far && p.body.velocity.length() < 25 && s.time.now % 1600 < 700) { k.A.isDown = !k.A.isDown; k.W.isDown = !k.W.isDown; } // unstick
  };
  const rivals = () => s.aliveTributes().filter((t) => t !== p && !t.concealed && !s.isAlly(t));
  const grab = (kinds, max = Infinity) => {
    const it = s.nearest(s.items.filter((i) => kinds.includes(i.kind)), p, max);
    if (it) { move(it); if (dist(p, it) < 34) s.pickUp(p, it); }
    return it;
  };
  const strike = (t, swing = true) => {
    const w = s.stats(p), d = dist(p, t), lead = w.ranged ? d / w.speed : 0;
    pointer.worldX = t.x + t.body.velocity.x * lead; pointer.worldY = t.y + t.body.velocity.y * lead;
    p.setRotation(Math.atan2(pointer.worldY - p.y, pointer.worldX - p.x));
    if (swing && d < (w.ranged ? CFG.ARROW_SPENT : w.range)) s.startSwing(p); // close enough for a solid hit
  };
  // step out of any zone that is closing, and away from tracker jackers
  const evacuate = () => {
    const swarm = s.swarmNear(p);
    if (swarm) { k.E.isDown = false; k.SPACE.isDown = true; move({ x: p.x * 2 - swarm.x, y: p.y * 2 - swarm.y }, 0); return true; }
    const z = s.doomedAt(p); if (!z) return false;
    if (z.passing) { k.E.isDown = false; move(s.wayOut(p, z)); if (p.body.velocity.length() < 25) s.tryJump(p); return true; } // over whatever lies in the way
    const a = Math.atan2(p.y - CENTER, p.x - CENTER), r = z.inner - 90;
    k.E.isDown = false; move({ x: CENTER + Math.cos(a) * r, y: CENTER + Math.sin(a) * r }); return true;
  };
  // the air crackles: drop what draws it and get away
  const fleeLightning = () => {
    if (!s.isCharged(p)) return false;
    if (METAL.includes(p.weapon)) s.dropWeapon(p);
    const { on } = s.charge, away = dist(on, p) > 1 ? Math.atan2(p.y - on.y, p.x - on.x) : 0;
    k.E.isDown = false; k.SPACE.isDown = true; move({ x: p.x + Math.cos(away) * 150, y: p.y + Math.sin(away) * 150 }, 0); return true;
  };
  // in snow: two hides from the beasts it kills, and a cloak of them over a quick fire, while nobody is close
  const wrapUp = () => {
    if (!s.isSnowy() || p.cloak || s.nearest([...rivals(), ...s.aliveAnimals().filter((a) => a.kind !== 'rabbit')], p, 260)) return false;
    k.E.isDown = false;
    if (p.action) { move(null); return true; }
    const near = (list, max) => s.nearest(list.filter((o) => !s.doomedAt(o)), p, max), make = (id) => { move(null); s.craft(RECIPES.find((x) => x.id === id)); return true; };
    if (p.pack.count('hide') < 2) { const hide = near(s.items.filter((i) => i.kind === 'hide'), 600); if (hide) { move(hide); if (dist(p, hide) < 34) s.pickUp(p, hide); } return !!hide; }
    const warm = s.nearFire(p, CFG.FIRE_WARMTH), lacks = [['fibre', 2, 20], ['wood', warm ? 0 : 3, 28]].find(([kind, n]) => p.pack.count(kind) < n);
    if (!lacks) return make(warm ? 'cloak' : 'campfire');
    const at = near(s.sources().filter((x) => x.gives === lacks[0] && x.left > 0 && !x.nest), 900);
    if (at) { move(at, lacks[2]); k.E.isDown = dist(p, at) < lacks[2] + 6; }
    return !!at;
  };
  const use = (...kinds) => { const i = p.pack.find(...kinds); if (i >= 0) s.useItem(i); return i >= 0; };
  // stand still and bind a wound once nobody is close
  const bind = () => {
    k.F.isDown = s.canBind(p) && !s.nearest([...rivals(), ...s.aliveAnimals().filter((a) => a.kind !== 'rabbit')], p, 200);
    if (k.F.isDown) { k.E.isDown = false; move(null); }
    return k.F.isDown;
  };
  const needs = () => {
    k.E.isDown = false;
    if ((p.hp < 60 || s.isWounded(p)) && !p.mending) use('salve', 'bandage');
    if (bind()) return true;
    // the dead, while nobody is close
    const calm = !s.isBloodbath() && !s.nearest([...rivals(), ...s.aliveAnimals().filter((a) => a.kind !== 'rabbit')], p, 260);
    if (calm && p.action && p.action.kneels) { move(null); return true; }
    const body = calm && s.nearest(s.searchable(p), p, 260);
    if (body) { move(body, 20); if (dist(p, body) < 34) { move(null); s.startSearchingBody(body); } return true; }
    // whatever a sponsor sent
    const falling = s.gifts.find((g) => g.to === p);
    if (falling) p.sent = { x: falling.x, y: falling.y };
    const gift = p.sent && s.items.find((i) => dist(i, p.sent) < 4);
    if (gift) { move(gift); if (dist(p, gift) < 34) { s.pickUp(p, gift); p.sent = null; } return true; }
    if (p.hunger < 50 && use('cooked', 'food', 'meat')) return false;
    if (p.thirst < 45 && p.pack.bottle && p.pack.bottle.full) use('water');
    if (p.thirst < 45 || (p.drinking && p.thirst < (s.drinkAt(p) === 'snow' ? CFG.SNOW_THIRST - 2 : 95))) {
      p.drinking = true; const w = s.nearestPondPoint(p); move(w, 4); k.E.isDown = s.atWater(p); if (k.E.isDown) move(null); return true;
    }
    p.drinking = false;
    if (p.hunger < 50) {
      const b = s.nearest([...s.bushes.filter((x) => x.berries > 0 && !x.nightlock), ...s.items.filter((i) => FOODS.includes(i.kind))].filter((x) => !s.doomedAt(x)), p);
      if (b) { move(b); if (dist(p, b) < 30) (b.kind ? s.pickUp(p, b) : s.eatBush(p, b)); return true; }
    }
    return false;
  };
  // you can't outwalk a wolf or a boar: with a weapon, stand and fight it
  const fightBeast = () => {
    const beast = p.weapon && s.nearest(s.aliveAnimals().filter((a) => a.aggro === p || a.target === p), p, 90);
    if (beast) { k.E.isDown = k.F.isDown = false; move(beast, s.stats(p).range - 12); strike(beast); }
    return beast;
  };
  // skip the scramble for the bow, so the camping itself is what's tested
  const armAtPond = () => {
    if (p.armed) return;
    const at = s.nearestPondPoint(p);
    p.body.reset(at.x, at.y); Object.assign(p, { armed: true, weapon: 'bow', arrows: 16 });
  };
  const BOTS = {
    idle() {},
    // the exploit: take the bow, stand in a pond, shoot everyone
    camper() {
      armAtPond();
      if (p.arrows < 1 && grab(['arrows'])) return;
      const pond = s.nearest(s.ponds, p); move(pond, 30);
      k.E.isDown = p.thirst < 90;
      const t = s.nearest(rivals(), p, 430); if (t) strike(t);
    },
    // the same cheat played smarter: shoot from the water's edge
    bank() {
      armAtPond();
      if (p.arrows < 1 && grab(['arrows'])) return;
      k.E.isDown = p.thirst < 90; move(s.nearestPondPoint(p), 14);
      const t = s.nearest(rivals(), p, 430); if (t) strike(t);
    },
    // flat on open ground whenever it isn't eating or drinking
    lier() {
      const near = s.nearest(rivals(), p, 200), fed = p.hunger > 35 && p.thirst > 35;
      k.E.isDown = k.SPACE.isDown = false;
      if (p.liesDown ? !s.doomedAt(p) && (fed || near) : fed && !s.doomedAt(p) && Math.hypot(p.x - CENTER, p.y - CENTER) > 600 && !s.whyNotLie(p)) { move(null); if (!p.liesDown) s.toggleLying(p); return; }
      if (evacuate() || needs()) return;
      k.SPACE.isDown = p.stamina > 20; move({ x: CENTER + (p.x - CENTER) * 2, y: CENTER + (p.y - CENTER) * 2 });
    },
    // the tree version: up a tree whenever it isn't eating or drinking
    percher() {
      p.info.talent = 'climbing'; k.E.isDown = false;
      const near = s.nearest(rivals(), p, 200), fed = p.hunger > 35 && p.thirst > 35;
      if (p.up && !s.doomedAt(p) && (fed || (near && Math.min(p.hunger, p.thirst) > 5))) { move(null); return; }
      if (p.up) s.climb(p, null);
      if (evacuate() || (!near && needs())) return;
      const tree = s.nearest(s.trees.filter((x) => x.canopy && !x.nest && !s.doomedAt(x) && Math.hypot(x.x - CENTER, x.y - CENTER) > 600), p);
      k.SPACE.isDown = p.stamina > 20; move(tree, 26); if (s.treeInReach(p) === tree && !s.isLame(p)) s.climb(p, tree);
    },
    // the crag version: up on the rock whenever it isn't eating or drinking, hitting whoever climbs after it
    cragger() {
      const near = s.nearest(rivals(), p, 200), fed = p.hunger > 35 && p.thirst > 35, crag = s.nearest(s.crags.filter((c) => !s.doomedAt(c)), p);
      if (near && p.weapon) strike(near);
      if (s.cragAt(p) && !s.doomedAt(p) && fed) { k.E.isDown = false; return move(near && p.weapon ? near : null, s.apart(p, near || p) ? Infinity : s.stats(p).range - 12); }
      if (evacuate() || (!near && needs()) || !crag) return;
      k.SPACE.isDown = p.stamina > 20; move(crag, 20);
    },
    // can't die and stays in a corner while it's open: shows how the Games play out without you
    ghost() { p.hp = p.hunger = p.thirst = 100; if (!evacuate()) move(s.day === 1 && !s.doomedAt({ x: 40, y: 40 }) ? { x: 40, y: 40 } : null); },
    // survival play: gather, build, stay in cover, keep away from people
    hider() {
      if (evacuate()) return;
      const near = s.nearest([...rivals().filter((t) => !p.concealed || dist(t, p) < 110), ...s.aliveAnimals().filter((a) => a.kind !== 'rabbit' && dist(a, p) < 190)], p, 240);
      if (near) {
        k.E.isDown = false;
        k.SPACE.isDown = p.stamina > 8 && near.target === p && ['fight', 'chase', 'charge'].includes(near.mode); // run only once they're after you
        // run for open ground: away from the threat, but not into water or the arena edge
        let best = null, score = -Infinity;
        for (let i = 0; i < 16; i++) {
          const a = (i * Math.PI) / 8, to = { x: p.x + Math.cos(a) * 130, y: p.y + Math.sin(a) * 130 };
          const bad = s.inPond(to.x, to.y, 1.2) || s.inPond(p.x + Math.cos(a) * 60, p.y + Math.sin(a) * 60, 1.1) || to.x < 40 || to.y < 40 || to.x > CFG.WORLD - 40 || to.y > CFG.WORLD - 40;
          const v = dist(to, near) - (bad ? 500 : 0); if (v > score) { score = v; best = to; }
        }
        return move(best);
      }
      if (needs()) return;
      if (!s.shelter && p.pack.count('wood') < CFG.WOOD_FOR_SHELTER) { const t = s.nearest(s.trees.filter((x) => x.canopy && x.left > 0 && !x.nest && !s.doomedAt(x) && Math.hypot(x.x - CENTER, x.y - CENTER) > 700), p); if (!t) return move(null); move(t, 28); k.E.isDown = dist(p, t) < 34; return; }
      k.B.isDown = !s.shelter;
      if (!s.shelter) { move(null); return s.buildShelter(); }
      move(s.shelter, 10);
    },
    // the hider, but uses the day: makes a knife against wolves, forages, sets snares by berry bushes, cooks the catch and treats wounds
    crafter() {
      if (!s.doomedAt(p) && fightBeast()) return;
      const { pack } = p, threat = s.nearest([...rivals(), ...s.aliveAnimals().filter((a) => a.kind !== 'rabbit')], p, 240);
      if (threat || s.doomedAt(p)) return BOTS.hider();
      if (p.action) { k.E.isDown = false; return move(null); }
      if ((p.hp < 65 || s.isWounded(p)) && !p.mending && use('salve', 'bandage')) return move(null);
      if (p.hunger < 50 || p.thirst < 45 || p.drinking || p.hp < 50 || !s.shelter || s.elapsed > CFG.DAY_SECONDS * 0.7) return BOTS.hider();
      k.E.isDown = false;
      const make = (id) => { move(null); s.craft(RECIPES.find((x) => x.id === id)); };
      const near = (list, max) => s.nearest(list.filter((o) => !s.doomedAt(o)), p, max);
      const find = near(s.items.filter((i) => ['food', 'meat', 'water', 'hide', 'salve', 'bandage'].includes(i.kind) && !s.itemAction(i).full), 600);
      if (find) { move(find); if (dist(p, find) < 34) s.pickUp(p, find); return; }
      const gather = (kind, reach) => { const at = near(s.sources().filter((x) => x.gives === kind && x.left > 0 && !x.nest), 900); if (at) { move(at, reach); k.E.isDown = dist(p, at) < reach + 6; } return at; };
      if (s.nearFire(p, CFG.FIRE_WARMTH)) {
        if (pack.count('meat')) return make('cooked');
        if (pack.count('herbs') >= 2 && pack.count('fibre')) return make('salve');
        if (!p.cloak && pack.count('hide') >= 2 && pack.count('fibre') >= 2) return make('cloak');
        return s.stampOutFire(); // gone before anyone comes
      }
      if (pack.count('meat') && !s.fire) { if (pack.count('wood') >= 3) return make('campfire'); if (gather('wood', 28)) return; }
      if (pack.count('snare') && s.snares.length < CFG.SNARE_MAX) {
        const bush = near(s.bushes.filter((b) => !b.nightlock && !s.snares.some((x) => dist(x, b) < 60)), 900);
        if (bush) { move(bush, 24); if (dist(p, bush) < 26) { p.setRotation(Math.atan2(bush.y - p.y, bush.x - p.x)); s.useItem(pack.find('snare')); } return; }
      }
      if (!p.weapon) { const lacks = ['stone', 'fibre'].find((kind) => !pack.count(kind)); if (!lacks) return make('stoneknife'); if (gather(lacks, lacks === 'stone' ? 36 : 20)) return; }
      if (pack.count('fibre') < 2) { if (gather('fibre', 20)) return; }
      else if (!pack.count('bandage')) return make('bandage');
      else if (s.snares.length + pack.count('snare') < CFG.SNARE_MAX) { if (pack.count('wood')) return make('snare'); if (gather('wood', 28)) return; }
      BOTS.hider();
    },
    // the hider, but first sneaks up on someone and offers an alliance, then keeps them fed
    diplomat() {
      k.T.isDown = k.SHIFT.isDown = false;
      if (s.pact) {
        if (s.pact.loyalty < CFG.LOYALTY_UNEASY && s.canShare() && s.time.now % 1000 < 100) k.T.isDown = true;
        return BOTS.hider();
      }
      const danger = rivals().some((t) => !s.approachable(t) && dist(t, p) < 260);
      const t = !danger && s.canShare() && s.nearest(s.tributes.filter((x) => s.approachable(x) && (x.info.type === 'hider' || s.rank(p) > 0)), p, 900);
      if (!t) return BOTS.hider();
      k.E.isDown = false;
      k.SHIFT.isDown = dist(p, t) < 280;
      k.T.isDown = dist(p, t) < CFG.TALK_RANGE - 10;
      move(t, 60);
    },
    // charges everyone with perfect aim
    brawler() {
      if (evacuate()) return;
      if (!p.weapon && grab(['axe', 'spear', 'knife', 'bow'])) return;
      if (p.hp < 45) return BOTS.hider();
      if (needs()) return;
      const t = s.nearest(rivals(), p); if (!t) return move({ x: CENTER, y: CENTER });
      move(t, s.stats(p).ranged ? 200 : s.stats(p).range - 12); strike(t);
    },
    // the tactician, but lives at the Cornucopia once it's open to all: takes it over, feeds off it and never strays far
    holder() {
      const { hoard } = s, threat = s.nearest([...rivals(), ...s.aliveAnimals().filter((a) => a.kind !== 'rabbit')], p, 260), lost = s.careers().length || hoard.ruined || s.isBloodbath() || s.doomedAt(hoard);
      k.B.isDown = false;
      if (lost || threat || s.doomedAt(p) || p.hp < 50 || !(s.isHolder(p) || s.isOpenToAll())) return BOTS.tactician();
      k.E.isDown = k.SHIFT.isDown = k.Q.isDown = false; pointer.buttons = 0;
      const wants = p.hunger < 60 || p.thirst < 60 || p.hp < 60 || !p.weapon, home = dist(p, hoard) < CFG.HOARD_REACH - 6;
      if (s.canTakeOver(p) && home) { k.B.isDown = true; move(null); if (!p.action) s.startTakingOver(); return; }
      if (p.action) { k.E.isDown = true; return move(null); }
      if (s.isHolder(p) && home && wants && s.pickFromHoard(p)) { k.E.isDown = true; move(null); return s.startTaking(s.pickFromHoard(p)); }
      if (needs()) return;
      move(hoard, 16);
    },
    // plays the way the guide teaches: ambush loners, step out of wind-ups, stay clear of groups, sleep in a shelter
    tactician() {
      if (evacuate() || fleeLightning()) return;
      const foes = rivals(), range = s.stats(p).range;
      k.SHIFT.isDown = false;
      // a human-like 220 ms to react to a wind-up
      const blow = foes.find((t) => t.windupUntil && t.target === p && dist(t, p) < s.stats(t).range + 25 && s.time.now > t.windupUntil - s.windupMs(t) + 220);
      pointer.buttons = 0; k.Q.isDown = false;
      if (blow && !s.stats(blow).ranged) {
        const stab = s.blowOf(blow).pierces, parry = stab && Math.floor(blow.windupUntil) % 10 < 4; // gets the timing right four times in ten
        if (parry && blow.windupUntil - s.time.now > 110) return move(null);
        if (blow.move && !parry && !s.isDodging(p)) k.SPACE.isDown = true; // no guard holds: dodge a heavy one, step aside from a thrust
        if (stab && !parry) return move({ x: p.x - (blow.y - p.y), y: p.y + (blow.x - p.x) }, 0);
        if (s.isHeavy(blow) || p.stamina < 40) return move({ x: p.x * 2 - blow.x, y: p.y * 2 - blow.y }, 0);
        pointer.worldX = blow.x; pointer.worldY = blow.y; pointer.buttons = 2; // guard it
        return move(null);
      }
      if (fightBeast()) return;
      const crowd = foes.filter((t) => dist(t, p) < 330).length;
      if (crowd > 1 || p.hp < 50) return BOTS.hider();
      const alone = foes.filter((t) => !s.doomedAt(t) && !foes.some((o) => o !== t && dist(o, t) < 260));
      const close = s.nearest(alone, p, 160);
      if (!close && (needs() || wrapUp())) return;
      const far = (i) => Math.hypot(i.x - CENTER, i.y - CENTER) > 330;
      if (!p.weapon && !close) {
        const w = s.nearest(s.items.filter((i) => WEAPONS[i.kind] && i.kind !== 'bow' && far(i) && !s.doomedAt(i)), p);
        if (w) { k.E.isDown = false; move(w); if (dist(p, w) < 34) s.pickUp(p, w); return; }
      }
      const t = close || (p.hp > 75 && s.shelter && !s.isDusk() && s.nearest(alone, p));
      if (!t || !p.weapon) return BOTS.hider();
      k.E.isDown = false;
      const d = dist(p, t), w = s.stats(p), ready = s.time.now - p.lastAttack > s.cooldown(p) - 150;
      k.SHIFT.isDown = d < 220 && d > range && !(t.notice[p.index] >= 1);
      if (t.guarding && s.stats(p).move.breaks && d < s.stats(p).move.range - 10 && s.canMove(p) && p.arrows === 0) { strike(t, false); k.Q.isDown = true; return move(null); } // break it
      if (t.guarding && w.thrust && ready && d < w.thrust.range - 8) { pointer.buttons = 2; strike(t, false); s.startSwing(p); return move(t, range - 12); } // past it
      if (d < range + 50 && (!ready || t.guarding)) return move({ x: p.x * 2 - t.x, y: p.y * 2 - t.y }, 0); // back off between swings, and from a raised guard
      move(t, range - 12); strike(t);
    },
  };
  const pacts = []; // how each alliance went
  const { offerPact, endPact, betray, noteDeath } = s;
  s.offerPact = (t) => { offerPact.call(s, t); pacts.push(`${Math.round(s.elapsed)}s ${t.info.name} ${s.pact ? 'joins' : 'refuses'}`); };
  s.betray = () => { pacts.push(`${Math.round(s.elapsed)}s ${s.pact.ally.info.name} betrays you`); betray.call(s); };
  s.endPact = (ms) => { pacts.push(`${Math.round(s.elapsed)}s pact with ${s.pact.ally.info.name} ends`); endPact.call(s, ms); };
  s.noteDeath = (t, src) => { if (s.isAlly(t)) pacts.push(`${Math.round(s.elapsed)}s ally ${t.info.name} dies`); noteDeath.call(s, t, src); };
  // how hits landed, in fights with you / without you
  const hits = [{}, {}], count = (key, who) => { const h = hits[who.some((x) => x === p) ? 0 : 1]; h[key] = (h[key] || 0) + 1; };
  const { judgeHit, bindWound, wound } = s;
  s.judgeHit = (t, src, blow) => { const h = judgeHit.call(s, t, src, blow); count(h.graze ? 'graze' : 'solid', [t, src]); return h; };
  s.wound = (t, w, by, severity) => { const landed = wound.call(s, t, w, by, severity); if (landed) count(w.kind, [t, by]); return landed; };
  s.bindWound = (t) => { const done = bindWound.call(s, t); if (done) count('bound', [t]); return done; };
  // what rivals get up to, and how often: everything they make, and every other job but gathering
  const deeds = {}, { startJob } = s;
  s.startJob = (t, key, at, seconds, done, reach) => {
    const name = typeof key === 'string' ? key : key.gives ? null : key.by ? 'take over a shelter' : 'rob a sleeper';
    return startJob.call(s, t, key, at, seconds, () => { if (name) deeds[name] = (deeds[name] || 0) + 1; done(); }, reach);
  };
  const housed = () => { const settled = s.aliveTributes().filter((t) => t !== p && !t.info.pack && !s.isAlly(t)); return settled.filter((t) => s.campOf(t)).length / (settled.length || 1); };
  // who hurt you, by group
  const hurtBy = {}, { damage } = s;
  s.damage = (t, amount, src, ...rest) => {
    const before = t.hp; damage.call(s, t, amount, src, ...rest);
    if (t === p && src) { const who = src.isAnimal ? 'animals' : src.info.pack ? 'careers' : 'others'; hurtBy[who] = (hurtBy[who] || 0) + before - Math.max(0, t.hp); }
  };
  const out = []; let t = game.loop.now || performance.now();
  const DT = 1000 / 60;
  while (out.length < days) {
    const { day } = s; let awake = false;
    while (!s.over && s.day === day) {
      k.SPACE.isDown = false;
      if (s.isNight() && !s.sleepTrouble()) s.trySleep(); else BOTS[botName]();
      if (s.day === day) { t += DT; game.headlessStep(t, DT); }
      // sleep if it's safe; otherwise see the night through
      if (s.result === 'nightfall' && s.sleepTrouble()) { for (let i = 0; i < 30; i++) { t += DT; game.headlessStep(t, DT); } game.scene.stop('dayEnd'); s.stayAwake(); awake = true; }
    }
    const home = housed(), past = s.day !== day, result = past ? 'nightfall' : s.result, today = s.fallen.filter((f) => f.day === day);
    out.push({ day, result, awake, housed: home, at: Math.round(s.elapsed), share: s.elapsed / CFG.DAY_SECONDS, alive: s.aliveTributes().length, opening: today.filter((f) => f.time <= CFG.BLOODBATH_SECONDS).length, hp: Math.round(p.hp),
      pacts: pacts.splice(0), left: s.aliveTributes().map((x) => x.info.name).join(' '),
      deaths: today.map((f) => `${Math.round(f.time)}s ${f.info.name} ${f.cause}`) });
    if (result !== 'nightfall') break;
    if (!past) {
      for (let i = 0; i < 30; i++) { t += DT; game.headlessStep(t, DT); } // let the nightfall screen open
      game.scene.stop('dayEnd'); s.nextDay();
    }
    for (let i = 0; i < 3; i++) { t += DT; game.headlessStep(t, DT); }
  }
  return { days: out, hits, hurtBy, deeds };
}

// Runs in the page: a dash into the bloodbath for `grabs` things, a weapon first, and straight out again without a fight.
export function raid({ grabs }) {
  const s = window.__arena, game = window.game, p = s.player, k = s.keys;
  game.loop.stop();
  Object.defineProperty(s.input, 'activePointer', { value: { worldX: CENTER, worldY: CENTER, updateWorldPoint() {} }, configurable: true });
  let t = game.loop.now || performance.now(), got = 0, blows = 0, swam = false;
  const { damage, pickUp } = s, out = () => Math.hypot(p.x - CENTER, p.y - CENTER);
  s.pickUp = (who, i) => { pickUp.call(s, who, i); if (who === p) got += 1; };
  s.damage = (who, ...rest) => { const { hp } = who; damage.call(s, who, ...rest); if (who === p && p.hp < hp) blows += 1; };
  while (p.alive && s.elapsed < CFG.BLOODBATH_SECONDS && !(got >= grabs && out() > CFG.BLOODBATH_GROUND + 100)) {
    const wanted = s.nearest(s.items.filter((i) => (p.weapon ? !WEAPONS[i.kind] && i.kind !== 'arrows' : WEAPONS[i.kind])), p, 500);
    if (!wanted) got = grabs; // nothing left worth it
    const pulling = got < grabs && dist(p, wanted) < 34, foe = s.nearest(s.aliveTributes().filter((o) => o !== p), p, 200);
    let to = got < grabs ? { x: wanted.x - p.x, y: wanted.y - p.y } : { x: (p.x - CENTER) / out(), y: (p.y - CENTER) / out() };
    if (got >= grabs && foe) to = { x: to.x + (p.x - foe.x) / dist(p, foe), y: to.y + (p.y - foe.y) / dist(p, foe) }; // veer away from whoever is closest
    // over the lake by a beam, leaning back against any sway
    const over = s.crossLake(p, got < grabs ? wanted : { x: p.x + to.x * 400, y: p.y + to.y * 400 }), beam = s.onBeam(p), tilt = beam && Math.abs(p.lean) > 0.3 ? Math.sign(p.lean) * (Math.cos(Math.atan2(to.y, to.x) - beam.bearing) > 0 ? -0.8 : 0.8) : 0;
    const ang = over ? Math.atan2(over[1] - p.y, over[0] - p.x) + (beam ? tilt : 0) : s.steerClear(p, Math.atan2(to.y, to.x) + (out() < 75 ? 0.9 : 0)), dx = pulling ? 0 : Math.cos(ang), dy = pulling ? 0 : Math.sin(ang); // round the horn, not into it
    k.A.isDown = dx < -0.38; k.D.isDown = dx > 0.38; k.W.isDown = dy < -0.38; k.S.isDown = dy > 0.38; k.SPACE.isDown = p.stamina > 3;
    if (pulling && !p.action) s.reachFor(wanted);
    swam = swam || p.swims;
    t += 1000 / 60; game.headlessStep(t, 1000 / 60);
  }
  return { swam, alive: p.alive, hp: Math.max(0, Math.round(p.hp)), blows, weapon: p.weapon, secs: Math.round(s.elapsed) };
}

// Runs in the page: one chase, from a standing start with the hunter `gap` behind.
export function chase({ policy, foes, gap, stamina, wounds = [], seed }) {
  const s = window.__arena, game = window.game;
  game.loop.stop();
  let t = game.loop.now || performance.now();
  delete s.damage; delete s.endDay; // from the last chase in this page
  s.scene.restart({ seed });
  for (let i = 0; i < 3; i++) { t += 16; game.headlessStep(t, 16); }
  s.elapsed = CFG.BLOODBATH_SECONDS;
  const p = s.player, k = s.keys, rnd = s.rnd;
  const beasts = foes === 'wolf';
  const hunters = beasts ? s.animals.filter((a) => a.kind === 'wolf' && a.pack === 0) : foes.map((name) => s.tributes.find((t) => t.info.name === name));
  s.tributes.forEach((o) => { if (o !== p && !hunters.includes(o)) s.kill(o, '', null, true); });
  s.aliveAnimals().forEach((a) => { if (!hunters.includes(a)) { a.alive = false; a.body.enable = false; } });
  s.endDay = () => {}; // a lone hunter's Games would be over
  const clear = (q) => !s.inPond(q.x, q.y, 1.6) && !s.onRock(q) && !s.trees.some((t) => dist(t, q) < 45);
  let start, from, heading;
  do {
    start = { x: rnd.between(500, 2100), y: rnd.between(500, 2100) };
    heading = Math.atan2(CENTER - start.y, CENTER - start.x) + rnd.realInRange(-1, 1); // room to run
    from = { x: start.x - Math.cos(heading) * gap, y: start.y - Math.sin(heading) * gap };
  } while (!clear(start) || !clear(from) || dist(start, { x: CENTER, y: CENTER }) < 300);
  p.body.reset(start.x, start.y);
  Object.assign(p, { stamina, hp: 100 });
  wounds.forEach((w) => s.wound(p, w));
  hunters.forEach((h, i) => {
    h.body.reset(from.x + i * 30, from.y + i * 30);
    if (!beasts) { h.setRotation(heading); h.weapon = 'knife'; s.provoke(h, p); }
  });
  if (beasts) Object.assign(s.wolfPacks[0], { target: p, until: s.time.now + 9000, restUntil: s.time.now + 40000 });
  // the nearest grass that isn't back past the hunter
  const nextGrass = (threat, not) => s.nearest(s.grass.filter((g) => g !== not && dist(g, threat) > dist(g, p) + dist(p, threat) * 0.6), p, 700);
  let grass = nextGrass(from);
  const go = (ang, moving = true) => {
    const dx = moving ? Math.cos(ang) : 0, dy = moving ? Math.sin(ang) : 0;
    k.A.isDown = dx < -0.38; k.D.isDown = dx > 0.38; k.W.isDown = dy < -0.38; k.S.isDown = dy > 0.38;
  };
  const toward = (q) => s.steerClear(p, Math.atan2(q.y - p.y, q.x - p.x));
  let hits = 0, quitAt = null, left = stamina, spot = null;
  const { damage } = s;
  s.damage = (who, ...rest) => { if (who === p) hits += 1; damage.call(s, who, ...rest); };
  const after = () => hunters.some((h) => h.alive && (beasts ? h.mode === 'chase' : s.hunting(h)));
  for (let ms = 0; ms < 25000 && !hits && !(quitAt !== null && ms > quitAt + 3000); ms += 1000 / 60) {
    const near = s.nearest(hunters, p);
    const out = Math.atan2(p.y - near.y, p.x - near.x);
    const edge = p.x < 150 || p.y < 150 || p.x > CFG.WORLD - 150 || p.y > CFG.WORLD - 150;
    const away = s.steerClear(p, edge ? Math.atan2(CENTER - p.y, CENTER - p.x) : out);
    k.SPACE.isDown = k.SHIFT.isDown = false;
    if (quitAt !== null) go(0, false);
    else if (policy === 'walk') go(away);
    else if (policy === 'run') { k.SPACE.isDown = p.stamina > 28 || (p.running && p.stamina > 5); go(away); } // stops short of winded
    else { // run for the grass, then the far side of it (or, badly, the near edge)
      if (policy === 'hide' && grass && dist(p, grass) < grass.r && dist(p, near) < CFG.SIGHT_CHASE_COVER + 45) grass = nextGrass(near, grass); // too close: on to the next
      if (!spot && grass && dist(p, grass) < grass.r - 8) {
        const line = Math.atan2(grass.y - p.y, grass.x - p.x), side = policy === 'hide' ? 1 : -1;
        spot = { x: grass.x + Math.cos(line) * (grass.r - 8) * side, y: grass.y + Math.sin(line) * (grass.r - 8) * side };
      }
      if (!spot) { k.SPACE.isDown = p.stamina > 5; go(grass ? toward(grass) : away); }
      else { k.SHIFT.isDown = true; go(Math.atan2(spot.y - p.y, spot.x - p.x), dist(p, spot) > 8); }
    }
    t += 1000 / 60; game.headlessStep(t, 1000 / 60);
    if (after()) { quitAt = null; left = Math.min(left, p.stamina); } else if (ms > 500) quitAt = quitAt ?? ms; // they need a moment to start
  }
  return { escaped: !hits && quitAt !== null, left };
}
export const CHASES = [
  ['Careers 120px, full', { foes: ['Rowan'], gap: 120, stamina: 100 }],
  ['Careers 120px, half', { foes: ['Rowan'], gap: 120, stamina: 50 }],
  ['Careers 120px, bleeding', { foes: ['Rowan'], gap: 120, stamina: 100, wounds: [{ kind: 'bleed' }] }],
  ['Careers 120px, leg hurt', { foes: ['Rowan'], gap: 120, stamina: 100, wounds: [{ kind: 'leg', secs: 8 }] }],
  ['Careers pair 160px, full', { foes: ['Rowan', 'Brynn'], gap: 160, stamina: 100 }],
  ['Loner 120px, full', { foes: ['Thorne'], gap: 120, stamina: 100 }],
  ['Wolves 170px, full', { foes: 'wolf', gap: 170, stamina: 100 }],
];

// One arena per CPU core at a time: more only costs memory.
const waiting = [];
let free = os.availableParallelism();
// where: { start, difficulty }, as openArena takes them.
export async function inArena(seed, use, where = {}) {
  if (free > 0) free -= 1; else await new Promise((go) => waiting.push(go));
  const { page, errors: thrown } = await openArena(seed, { cast: seed === 'chase' ? 'roster' : '', ...where });
  const result = await use(page);
  await page.close();
  if (thrown.length) process.exitCode = 1;
  if (waiting.length) waiting.shift()(); else free += 1;
  return result;
}

// Runs in the page: one crossing from your plate to the island, by the keys alone, with every rival out of the way.
// policy: 'run' and 'walk' keep their balance, as someone who takes `lag` ms to react would, 'careless' runs and never presses against a lean, 'sneak' creeps over, 'swim' takes no beam
export function cross({ policy, lag = 200, talent = 'fire' }) {
  const s = window.__arena, game = window.game, p = s.player, k = s.keys, seen = [];
  game.loop.stop();
  Object.defineProperty(s.input, 'activePointer', { value: { worldX: CENTER, worldY: CENTER, updateWorldPoint() {} }, configurable: true });
  p.info.talent = talent;
  s.aliveTributes().forEach((o) => { if (o !== p) { o.body.reset(60, 60); o.thinkAt = Infinity; o.dest = null; } });
  let t = game.loop.now || performance.now(), fell = false;
  const bearing = s.pickBeam(p, 'shore', { x: CENTER, y: CENTER });
  while (s.elapsed < 20 && dist(p, s.lake) > s.lake.inner - 6) {
    seen.push(p.lean);
    const beam = s.onBeam(p), noticed = seen.at(-1 - Math.round(lag * 0.06)) || 0, foot = s.bankAt('shore', bearing, 12);
    const to = policy === 'swim' ? s.lake : beam ? s.bankAt('island', beam.bearing, 20) : p.swims || dist(p, foot) < 16 || dist(p, s.lake) < s.lake.outer ? s.bankAt('island', bearing, 20) : foot;
    let ang = Math.atan2(to.y - p.y, to.x - p.x);
    if (beam && policy !== 'careless' && Math.abs(noticed) > 0.25) ang += Math.sign(noticed) * 0.8; // outward is the other way round, so this leans back
    const dx = Math.cos(ang), dy = Math.sin(ang);
    k.A.isDown = dx < -0.38; k.D.isDown = dx > 0.38; k.W.isDown = dy < -0.38; k.S.isDown = dy > 0.38;
    k.SPACE.isDown = !['walk', 'sneak'].includes(policy); k.SHIFT.isDown = policy === 'sneak' && !!beam;
    t += 1000 / 60; game.headlessStep(t, 1000 / 60);
    fell = fell || (p.swims && policy !== 'swim');
  }
  return { fell, secs: s.elapsed, hp: Math.round(p.hp) };
}
