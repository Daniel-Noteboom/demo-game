// Screen-space HUD, drawn in its own scene so the arena camera can zoom freely.
// It only reads the arena's state; the arena never touches HUD objects.
const WEAPON_POSE = { knife: [1.3, -0.6], spear: [0.75, -0.7], axe: [1.1, -0.3], bow: [0.95, 0.5], sword: [1, -0.6], branch: [1, -0.5], sling: [1.1, 0], trident: [0.75, -0.7] }; // icon scale and tilt

class HudScene extends Phaser.Scene {
  constructor() { super('hud'); }
  // Where it has words of its own, as [x, y, width, height], for a view that keeps names clear of them.
  static taken({ centerText, hintText }) {
    const W = CFG.WIDTH, H = CFG.HEIGHT;
    return [[12, 12, 296, 185], [W - 262, 12, 250, 204], [W - 165, H - 230, 165, 230], [0, H - 90, 680, 90], ...(centerText ? [[150, 190, W - 300, 230]] : []), ...(hintText ? [[W / 2 - 250, H - 152, 500, 36]] : [])];
  }

  create() {
    layOut(this);
    this.arena = this.scene.get('game');
    const W = CFG.WIDTH, H = CFG.HEIGHT;

    this.sunsetShade = this.add.rectangle(0, 0, W, H, 0xff7a2f, 0).setOrigin(0);
    this.nightShade = this.add.rectangle(0, 0, W, H, 0x0a1238, 0).setOrigin(0);
    this.dark = this.add.renderTexture(0, 0, W, H).setOrigin(0).setVisible(false);
    this.lamp = this.make.image({ key: 'lamp', add: false });
    this.mist = this.add.image(0, 0, 'mist').setVisible(false);
    this.rainShade = this.add.rectangle(0, 0, W, H, 0x1c2a3a, 0).setOrigin(0);
    this.shimmer = this.add.tileSprite(0, 0, W, H, 'shimmer').setOrigin(0).setVisible(false).setBlendMode('ADD');
    this.rain = this.add.tileSprite(0, 0, W, H, 'rain').setOrigin(0).setVisible(false);
    this.snow = [1, 1.7].map((size) => this.add.tileSprite(0, 0, W, H, 'snow').setOrigin(0).setTileScale(size).setVisible(false)); // far and near
    this.vignette = this.add.image(0, 0, 'vignette').setOrigin(0);
    this.goggleShade = this.add.rectangle(0, 0, W, H, 0x4dff6a, 0).setOrigin(0);
    this.eyepieces = this.add.image(0, 0, 'eyepieces').setOrigin(0).setVisible(false);

    this.weather = [...this.children.list]; // all that lies over the picture itself; the rest is words and panels

    // survival panel
    const g = this.add.graphics();
    g.fillStyle(0x0c100b, 0.72).fillRoundedRect(12, 12, 296, 127, 12);
    g.lineStyle(1.5, 0xc9a54a, 0.5).strokeRoundedRect(12, 12, 296, 127, 12);
    g.fillStyle(0x000000, 0.35).fillRoundedRect(234, 24, 62, 62, 10);
    g.lineStyle(1, 0xc9a54a, 0.6).strokeRoundedRect(234, 24, 62, 62, 10);
    this.add.image(34, 34, 'ic_heart');
    this.add.image(34, 63, 'ic_food');
    this.add.image(34, 92, 'ic_water');
    this.add.image(34, 121, 'ic_stamina');
    this.barG = this.add.graphics();
    this.weaponIcon = this.add.image(265, 52, 'ic_fist');
    this.weaponText = this.add.text(265, 80, 'FISTS', { fontFamily: UI.sans, fontSize: '10px', color: UI.cream, fontStyle: 'bold' }).setOrigin(0.5);
    this.moveText = this.add.text(238, 24, 'Q', { fontFamily: UI.sans, fontSize: '11px', color: UI.gold, fontStyle: 'bold' });

    this.add.image(277, 32, 'ic_hit').setScale(0.42);
    this.damageText = this.add.text(293, 32, '', { fontFamily: UI.sans, fontSize: '10px', color: UI.cream, fontStyle: 'bold' }).setOrigin(1, 0.5);

    this.stealthText = this.add.text(20, 145, '', { fontFamily: UI.sans, fontSize: '13px', fontStyle: 'bold', stroke: '#000', strokeThickness: 3 });
    this.allyText = this.add.text(20, 165, '', { fontFamily: UI.sans, fontSize: '13px', fontStyle: 'bold', stroke: '#000', strokeThickness: 3 });
    this.woundText = this.add.text(20, 185, '', { fontFamily: UI.sans, fontSize: '13px', fontStyle: 'bold', stroke: '#000', strokeThickness: 3 });

    // day panel
    const px = W - 262;
    this.px = px;
    g.fillStyle(0x0c100b, 0.72).fillRoundedRect(px, 12, 250, 146, 12);
    g.lineStyle(1.5, 0xc9a54a, 0.5).strokeRoundedRect(px, 12, 250, 146, 12);
    // how the crowd likes you: once the bar is full, a sponsor will help when you need it
    g.fillStyle(0x0c100b, 0.72).fillRoundedRect(px, 164, 250, 52, 10);
    this.add.image(px + 18, 181, 'parachute').setScale(0.34);
    this.crowdBar = this.add.graphics();
    const crowdStyle = { fontFamily: UI.sans, fontSize: '12px', fontStyle: 'bold', color: UI.cream, stroke: '#000', strokeThickness: 2 };
    this.add.text(px + 34, 174, 'Sponsor favor', crowdStyle).setOrigin(0, 0.5);
    this.crowdText = this.add.text(px + 12, 204, '', crowdStyle).setOrigin(0, 0.5);
    this.dayTitle = this.add.text(px + 16, 20, 'DAY 1', { fontFamily: UI.font, fontSize: '18px', color: UI.cream });
    this.dayClock = this.add.text(px + 234, 22, '', { fontFamily: UI.sans, fontSize: '13px', color: UI.muted }).setOrigin(1, 0);
    this.add.image(px + 22, 56, 'ic_sun');
    this.add.image(px + 228, 56, 'ic_moon');
    this.dayBar = this.add.graphics();
    this.heads = ALL_TRIBUTES.map((info, i) => ({ img: this.add.image(px + 24 + (i % 8) * 29, 84 + Math.floor(i / 8) * 26, `${info.key}_portrait`).setScale(0.23), crossed: false }));
    this.crossG = this.add.graphics();

    this.hazardShade = this.add.rectangle(0, 0, W, H, 0xffffff, 0).setOrigin(0);
    this.hazardText = this.add.text(W / 2, 24, '', { fontFamily: UI.sans, fontSize: '15px', fontStyle: 'bold', stroke: '#000', strokeThickness: 4, align: 'center', wordWrap: { width: 370 } }).setOrigin(0.5, 0);
    this.map = new ArenaMap(this, this.arena);
    this.input.keyboard.on('keydown-M', (e) => { if (!e.repeat && this.arena.scene.isActive() && !this.arena.over) { this.map.toggle(); this.arena.known.add('map'); } });

    this.pack = new PackBar(this, this.arena);
    this.craftPanel = new CraftPanel(this, this.arena);
    this.biomeText = this.add.text(W - 90, H - MAP_SMALL - 52, '', { fontFamily: UI.sans, fontSize: '13px', fontStyle: 'bold', color: UI.cream, stroke: '#000', strokeThickness: 3 }).setOrigin(0.5, 1);

    this.aimG = this.add.graphics();
    this.aimText = this.add.text(0, 0, '', { fontFamily: UI.sans, fontSize: '15px', fontStyle: 'bold', color: UI.gold, stroke: '#000', strokeThickness: 4 }).setOrigin(0.5, 0);
    this.balanceG = this.add.graphics();
    this.hintBg = this.add.graphics();
    this.hint = this.add.text(W / 2, H - 134, '', { fontFamily: UI.sans, fontSize: '16px', color: UI.gold, fontStyle: 'bold' }).setOrigin(0.5);
    this.logText = this.add.text(18, H - 16, '', { fontFamily: UI.sans, fontSize: '14px', color: UI.cream, stroke: '#000', strokeThickness: 3, lineSpacing: 3, wordWrap: { width: 262 } }).setOrigin(0, 1);
    this.add.text(W - 16, H - 14, 'C  Craft     M  Map     Esc  Pause', { fontFamily: UI.sans, fontSize: '12px', color: UI.muted, stroke: '#000', strokeThickness: 3 }).setOrigin(1, 1);
    this.center = this.add.text(W / 2, H / 2 - 80, '', { fontFamily: UI.font, fontSize: '68px', color: '#fff', stroke: '#000', strokeThickness: 7 }).setOrigin(0.5);
    this.centerSubBg = this.add.graphics();
    this.centerSub = this.add.text(W / 2, H / 2 - 30, '', { fontFamily: UI.sans, fontSize: '17px', align: 'center', color: UI.cream, stroke: '#000', strokeThickness: 4 }).setOrigin(0.5, 0); // beneath the big words, however many lines it has
    // points off-screen toward your shelter
    this.shelterArrow = this.add.triangle(0, 0, 0, 0, 0, 16, 14, 8, 0xf2e6c9).setAlpha(0.8).setVisible(false);
    this.shelterLabel = this.add.text(0, 0, 'Shelter', { fontFamily: UI.sans, fontSize: '12px', fontStyle: 'bold', color: UI.cream, stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setAlpha(0.8).setVisible(false);
    this.shown = { hint: null, center: null, log: null };
  }

  // Brackets round whoever you're aiming at. They close in as you lock on, join up into a ring once you have, and the ring fills as the blow charges.
  drawAim(a) {
    const g = this.aimG.clear(), aim = this.map.open ? null : a.aiming();
    this.aimText.setVisible(!!aim);
    if (!aim) return;
    const { who, lock, charge, text } = aim, spot = a.view.figureAt(who), foot = a.view.toScreen(spot, spot.lift), head = a.view.toScreen(spot, spot.lift + (who.isAnimal ? 0.8 : 1.6));
    const x = (foot.x + head.x) / 2, y = (foot.y + head.y) / 2, locked = lock === 1, color = charge === 1 ? 0xff8a3c : 0xffd166;
    const r = clamp(Math.abs(foot.y - head.y) * 0.62, 30, 120) * (1.2 - 0.2 * lock), arc = (from, to, width, tint, alpha) => g.lineStyle(width, tint, alpha).beginPath().arc(x, y, r, from, to).strokePath();
    if (locked) {
      arc(0, Math.PI * 2, 7, 0x000000, 0.45);
      arc(0, Math.PI * 2, 2.5, color, 1);
      if (charge) arc(-Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge, 7, color, 1);
    } else [0, 1, 2, 3].forEach((n) => { const from = Math.PI * (0.25 + n / 2), half = 0.3 + 0.45 * lock; arc(from - half, from + half, 6, 0x000000, 0.35); arc(from - half, from + half, 3, color, a.player.charging ? 1 : 0.6); });
    recolor(this.aimText.setText(text).setPosition(clamp(x, 150, CFG.WIDTH - 150), Math.min(y + r + 6, CFG.HEIGHT - 178)), charge === 1 ? '#ffa866' : UI.gold);
  }

  // How far you lean on a beam, on the side you'd fall: press the other way.
  drawBalance(a) {
    const p = a.player, g = this.balanceG.clear(), beam = a.onBeam(p);
    if (!beam || p.leap || a.over || this.map.open) return;
    const side = beam.bearing + Math.PI / 2, at = a.view.toScreen(p), over = a.view.toScreen({ x: p.x + Math.cos(side) * 12, y: p.y + Math.sin(side) * 12 }), long = Math.hypot(over.x - at.x, over.y - at.y) || 1;
    const dx = (over.x - at.x) / long, dy = (over.y - at.y) / long, y = Math.min(at.y, CFG.HEIGHT - 190), spot = (k) => [at.x + dx * k * 46, y + dy * k * 46], color = Math.abs(p.lean) > 0.7 ? 0xe5484d : Math.abs(p.lean) > 0.35 ? 0xffd166 : 0x9fd68a;
    g.lineStyle(7, 0x000000, 0.55).lineBetween(...spot(-1), ...spot(1)).lineStyle(3, 0xffffff, 0.75).lineBetween(...spot(-1), ...spot(1));
    [-1, 1].forEach((end) => g.fillStyle(0xe5484d, 1).fillCircle(...spot(end), 5));
    g.fillStyle(0x000000, 0.6).fillCircle(...spot(clamp(p.lean, -1, 1)), 9).fillStyle(color, 1).fillCircle(...spot(clamp(p.lean, -1, 1)), 7);
  }

  update() {
    const a = this.arena;
    if (!a || !a.player) return;
    const p = a.player, g = this.barG, { now } = a.time;
    this.map.refresh();
    this.drawAim(a);
    this.drawBalance(a);
    this.pack.refresh();
    this.craftPanel.refresh();
    const biome = a.biomeAt(p);
    this.biomeText.setText(biome ? BIOMES[biome].label : '').setVisible(!this.map.open);

    g.clear();
    const bar = (y, v, color) => {
      const low = v < 25 && Math.floor(now / 300) % 2 === 0;
      g.fillStyle(0x000000, 0.6).fillRoundedRect(52, y - 7, 172, 14, 7);
      const w = 168 * Phaser.Math.Clamp(v, 0, 100) / 100;
      if (w > 2) {
        g.fillStyle(low ? 0xffffff : color, 1).fillRoundedRect(54, y - 5, w, 10, 5);
        g.fillStyle(0xffffff, 0.22).fillRoundedRect(56, y - 4, Math.max(0, w - 4), 3, 1.5);
      }
    };
    bar(34, p.hp, 0xe5484d);
    bar(63, p.hunger, 0xe8943a);
    bar(92, p.thirst, a.isBaking(p) ? 0xffb347 : 0x3ea0e8);
    bar(121, p.stamina, p.winded ? 0xe5484d : 0x8fc45a);
    const icon = p.weapon ? [p.weapon, ...WEAPON_POSE[WEAPONS[p.weapon].art || p.weapon]] : ['ic_fist', 1, 0];
    this.weaponIcon.setTexture(icon[0]).setScale(icon[1]).setRotation(icon[2]);
    const shots = this.arena.shotsLeft(p);
    this.weaponText.setText(shots < Infinity ? `${labelOf(p.weapon).toUpperCase()} · ${shots}` : this.arena.stats(p).label.toUpperCase());
    this.damageText.setText(a.stats(p).damage);
    // the heavy move: a strip that fills as it comes back
    const { move } = a.stats(p), back = Phaser.Math.Clamp(1 - (p.moveReadyAt - now) / move.rest, 0, 1);
    this.moveText.setAlpha(back < 1 ? 0.35 : 1);
    g.fillStyle(0x000000, 0.6).fillRect(240, 88, 50, 3).fillStyle(back < 1 ? 0x9a9a8a : 0xffd166, 1).fillRect(240, 88, 50 * back, 3);
    this.weaponText.setScale(Math.min(1, 58 / this.weaponText.width));
    recolor(this.weaponText, shots === 0 ? '#e5484d' : UI.cream);
    const [label, color] = {
      hidden: ['Hidden', '#9fd68a'], sneaking: ['Sneaking', '#c9d8a0'], flat: ['Lying flat', '#c9d8a0'], exposed: ['Out in the open', UI.muted],
    }[a.stealth()];
    recolor(this.stealthText.setText(`${label}${p.paint > 0 ? ` · painted ${Math.ceil(p.paint * 100)}%` : ''}${p.winded ? ' · winded' : p.tired ? ' · tired' : ''}`), color);
    const mood = a.pact && a.loyaltyMood();
    this.allyText.setText(mood ? `Ally: ${a.pact.ally.info.name}, ${mood}` : '');
    if (mood) recolor(this.allyText, { loyal: '#9fd68a', uneasy: UI.gold, 'watching you': '#ff6a5f' }[mood]);
    recolor(this.woundText.setText(a.woundText(p)), a.isBleeding(p) ? '#ff6a5f' : UI.gold);
    const night = a.isNight();
    this.dayTitle.setText(`${night ? 'NIGHT' : 'DAY'} ${a.day}`);

    const px = this.px;
    const progress = Phaser.Math.Clamp(a.elapsed / CFG.DAY_SECONDS, 0, 1);
    const left = Math.max(0, CFG.DAY_SECONDS + (night ? CFG.NIGHT_SECONDS : 0) - a.elapsed);
    this.dayClock.setText(`${night ? 'dawn' : 'nightfall'} in ${clockText(left)}`);
    const d = this.dayBar;
    d.clear();
    d.fillStyle(0x000000, 0.6).fillRoundedRect(px + 38, 51, 174, 10, 5);
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.ValueToColor(0xffd166), Phaser.Display.Color.ValueToColor(0x6b7bd6), 100, Math.round(progress * 100));
    d.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1).fillRoundedRect(px + 40, 53, Math.max(4, 170 * progress), 6, 3);
    d.fillStyle(0xffffff, 1).fillCircle(px + 40 + 170 * progress, 56, 4);
    // the cannon says only that someone died. You learn who at nightfall, unless you were part of it.
    a.fallen.forEach((f) => {
      const h = this.heads[ALL_TRIBUTES.indexOf(f.info)];
      if ((f.day < a.day || f.witnessed) && !h.crossed) {
        h.crossed = true;
        h.img.setTint(0x555555).setAlpha(0.6);
        const x = h.img.x, y = h.img.y;
        this.crossG.lineStyle(3, 0xe5484d, 0.9).lineBetween(x - 9, y - 9, x + 9, y + 9).lineBetween(x + 9, y - 9, x - 9, y + 9);
      }
    });

    this.drawCrowd(a);
    this.drawShelterSign(a);

    this.vignette.setVisible(!a.view.hasOwnLight);
    this.eyepieces.setVisible(p.glassing && a.view.magnifies);
    if (!a.view.hasOwnLight) this.drawLight(a, progress);

    const blinded = a.isDazzled(p) ? (p.dazzledUntil - now) / CFG.DAZZLE_MS : 0;
    this.goggleShade.setFillStyle(blinded ? 0xd8ffdc : 0x4dff6a, !a.seesInDark(p) ? 0 : blinded ? 0.45 * blinded : 0.1);
    const felt = a.hazardFelt();
    this.hazardText.setText(felt ? felt.text : '');
    if (felt) recolor(this.hazardText, HAZARDS[felt.kind].text);
    this.hazardShade.setFillStyle(felt ? HAZARDS[felt.kind].edge : 0, !felt ? 0 : felt.burning ? 0.16 + 0.06 * Math.sin(now / 120) : 0.12 * felt.strength);
    // a clear sheet over the whole screen costs the graphics card as much as a tinted one
    [this.sunsetShade, this.nightShade, this.rainShade, this.hazardShade, this.goggleShade].forEach((shade) => shade.setVisible(shade.fillAlpha > 0));

    if (a.hintText !== this.shown.hint) {
      this.shown.hint = a.hintText;
      this.hint.setText(a.hintText);
      this.hintBg.clear();
      if (a.hintText) {
        const w = this.hint.width + 32;
        this.hintBg.fillStyle(0x0c100b, 0.78).fillRoundedRect(CFG.WIDTH / 2 - w / 2, CFG.HEIGHT - 152, w, 36, 18);
        this.hintBg.lineStyle(1.5, 0xffd166, 0.6).strokeRoundedRect(CFG.WIDTH / 2 - w / 2, CFG.HEIGHT - 152, w, 36, 18);
      }
    }
    if (a.centerText !== this.shown.center) {
      this.shown.center = a.centerText;
      this.center.setText(a.centerText);
      if (a.centerText) this.tweens.add({ targets: this.center, scale: { from: 1.35, to: 1 }, duration: 300, ease: 'Back.out' });
    }
    if (a.centerSub !== this.centerSub.text) {
      const { x, y, width: w, height: h } = this.centerSub.setText(a.centerSub);
      this.centerSubBg.clear();
      if (a.centerSub) this.centerSubBg.fillStyle(0x0c100b, 0.72).fillRoundedRect(x - w / 2 - 18, y - 8, w + 36, h + 16, 12);
    }
    const log = a.logLines.join('\n');
    this.logText.setPosition(a.craftOpen ? 342 : 18, CFG.HEIGHT - (a.craftOpen ? 160 : 16)); // out from under the crafting panel
    if (log !== this.shown.log) {
      this.shown.log = log;
      this.logText.setText(this.logText.getWrappedText(log).slice(-4).join('\n')); // long lines wrap beside the pack, and stay below the hint
    }
  }

  // Your favor, full once it pays for help, and under it what last won you some, or what it will bring.
  drawCrowd({ player, praise, time, day }) {
    const x = this.px + 34, width = 204, price = this.arena.giftPrice(), won = praise && time.now - praise.at < CFG.PRAISE_MS, enough = player.favor >= price, filled = width * clamp(player.favor / price, 0, 1);
    const sent = player.giftDay === day, outlook = sent ? 'Help sent today. Next: tomorrow' : enough ? 'Help comes if hurt, hungry or thirsty' : 'Fill it with bold deeds to win help';
    recolor(this.crowdText.setText(won ? praise.text : outlook), won || (enough && !sent) ? UI.gold : UI.muted);
    this.crowdBar.clear().fillStyle(0x000000, 0.6).fillRoundedRect(x, 184, width, 7, 3.5);
    if (filled > 4) this.crowdBar.fillStyle(enough ? 0xffd166 : 0xa89a6a, 1).fillRoundedRect(x, 184, filled, 7, 3.5);
  }

  // What lies over a picture that has no light of its own: evening, the dark and the weather.
  drawLight(a, progress) {
    const sunset = progress < 0.55 ? 0 : progress < 0.8 ? (progress - 0.55) / 0.25 : 1 - (progress - 0.8) / 0.2;
    this.sunsetShade.setFillStyle(0xff7a2f, sunset * 0.16);
    this.nightShade.setFillStyle(0x0a1238, progress > 0.72 ? ((progress - 0.72) / 0.28) * 0.55 : 0);

    this.drawDark(a);
    this.drawWeather(a);
  }

  // The dark, with a hole for everything that gives light.
  drawDark(a) {
    const night = a.isNight();
    this.dark.setVisible(night);
    if (!night) return;
    const flicker = 1 + 0.03 * Math.sin(this.time.now / 90);
    this.dark.clear().fill(0x04071a, 0.93 * Math.min(1, (a.elapsed - CFG.DAY_SECONDS) / 2 + 0.5));
    a.lightSources().forEach(({ x, y, r }) => {
      const at = a.view.toScreen({ x, y }), reach = r * a.view.scale * flicker;
      if (at.x < -reach || at.y < -reach || at.x > CFG.WIDTH + reach || at.y > CFG.HEIGHT + reach) return;
      this.dark.erase(this.lamp.setScale((reach * 2) / this.lamp.width), at.x, at.y);
    });
  }

  // Mist closes in around you. Rain falls in front of everything.
  drawWeather(a) {
    const mist = a.haze(), rain = a.weather('rain'), wind = a.weather('wind'), you = a.view.toScreen(a.player);
    this.mist.setVisible(mist > 0).setAlpha(0.9 * mist).setScale(4 * a.view.scale).setPosition(you.x, you.y).setTint(Phaser.Display.Color.GetColor(...[255, 255, 255].map((v) => v * (1 - 0.45 * wind))));
    this.rainShade.setFillStyle(0x1c2a3a, 0.2 * Math.max(rain, 0.8 * wind) + 0.16 * a.weather('storm'));
    const snow = a.weather('snow'), { x: aside, y: down } = a.view.toScreen({ x: 0, y: 0 });
    this.snow.forEach((flakes, i) => { flakes.setVisible(snow > 0).setAlpha(snow * 0.9); flakes.tilePositionX = (-aside + Math.sin(this.time.now / 1400 + i) * 24) / flakes.tileScaleX; flakes.tilePositionY = (-down - this.time.now * (0.05 + 0.04 * i)) / flakes.tileScaleY; });
    const heat = a.heat() * (a.inShade(a.player) ? 0.35 : 1);
    this.shimmer.setVisible(heat > 0).setAlpha(0.5 * heat).setTilePosition(-aside + Math.sin(this.time.now / 500) * 6, -down + this.time.now * 0.02);
    this.rain.setVisible(rain > 0).setAlpha(rain * 0.8);
    this.rain.tilePositionY = -this.time.now * 0.7;
    this.rain.tilePositionX = this.time.now * 0.17 - a.view.toScreen({ x: 0, y: 0 }).x;
  }

  // Which way home is, while it's out of view.
  drawShelterSign(a) {
    const { shelter } = a;
    const show = !!shelter && !a.over && !this.map.open && !a.view.shows(shelter);
    this.shelterArrow.setVisible(show);
    this.shelterLabel.setVisible(show);
    if (!show) return;
    const at = a.view.toScreen(shelter), angle = Phaser.Math.Angle.Between(CFG.WIDTH / 2, CFG.HEIGHT / 2, at.x, at.y);
    const x = CFG.WIDTH / 2 + Math.cos(angle) * 300, y = CFG.HEIGHT / 2 + Math.sin(angle) * 150;
    this.shelterArrow.setPosition(x, y).setRotation(angle);
    this.shelterLabel.setPosition(x - Math.cos(angle) * 40, y - Math.sin(angle) * 20);
  }
}
