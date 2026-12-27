// Screen-space HUD, drawn in its own scene so the arena camera can zoom freely.
// It only reads the arena's state; the arena never touches HUD objects.
const WEAPON_POSE = { knife: [1.3, -0.6], spear: [0.75, -0.7], axe: [1.1, -0.3], bow: [0.95, 0.5] }; // icon scale and tilt

class HudScene extends Phaser.Scene {
  constructor() { super('hud'); }

  create() {
    this.arena = this.scene.get('game');
    const W = CFG.WIDTH, H = CFG.HEIGHT;

    this.sunsetShade = this.add.rectangle(0, 0, W, H, 0xff7a2f, 0).setOrigin(0);
    this.nightShade = this.add.rectangle(0, 0, W, H, 0x0a1238, 0).setOrigin(0);
    this.add.image(0, 0, 'vignette').setOrigin(0);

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

    this.stealthText = this.add.text(20, 145, '', { fontFamily: UI.sans, fontSize: '13px', fontStyle: 'bold', stroke: '#000', strokeThickness: 3 });
    this.allyText = this.add.text(20, 165, '', { fontFamily: UI.sans, fontSize: '13px', fontStyle: 'bold', stroke: '#000', strokeThickness: 3 });
    this.woundText = this.add.text(20, 185, '', { fontFamily: UI.sans, fontSize: '13px', fontStyle: 'bold', stroke: '#000', strokeThickness: 3 });

    // day panel
    const px = W - 262;
    this.px = px;
    g.fillStyle(0x0c100b, 0.72).fillRoundedRect(px, 12, 250, 128, 12);
    g.lineStyle(1.5, 0xc9a54a, 0.5).strokeRoundedRect(px, 12, 250, 128, 12);
    this.dayTitle = this.add.text(px + 16, 20, 'DAY 1', { fontFamily: UI.font, fontSize: '18px', color: UI.cream });
    this.dayClock = this.add.text(px + 234, 22, '', { fontFamily: UI.sans, fontSize: '13px', color: UI.muted }).setOrigin(1, 0);
    this.add.image(px + 22, 56, 'ic_sun');
    this.add.image(px + 228, 56, 'ic_moon');
    this.dayBar = this.add.graphics();
    this.heads = ALL_TRIBUTES.map((info, i) => ({ img: this.add.image(px + 30 + (i % 6) * 38, 86 + Math.floor(i / 6) * 34, `${info.key}_portrait`).setScale(0.3), crossed: false }));
    this.crossG = this.add.graphics();

    this.hazardShade = this.add.rectangle(0, 0, W, H, 0xffffff, 0).setOrigin(0);
    this.closingText = this.add.text(W / 2, 24, '', { fontFamily: UI.sans, fontSize: '15px', fontStyle: 'bold', stroke: '#000', strokeThickness: 4, align: 'center', wordWrap: { width: 370 } }).setOrigin(0.5, 0);
    this.map = new ArenaMap(this, this.arena);
    this.input.keyboard.on('keydown-M', () => { if (this.arena.scene.isActive() && !this.arena.over) this.map.toggle(); });

    this.pack = new PackBar(this, this.arena);
    this.craftPanel = new CraftPanel(this, this.arena);
    this.biomeText = this.add.text(W - 90, H - MAP_SMALL - 52, '', { fontFamily: UI.sans, fontSize: '13px', fontStyle: 'bold', color: UI.cream, stroke: '#000', strokeThickness: 3 }).setOrigin(0.5, 1);

    this.hintBg = this.add.graphics();
    this.hint = this.add.text(W / 2, H - 134, '', { fontFamily: UI.sans, fontSize: '16px', color: UI.gold, fontStyle: 'bold' }).setOrigin(0.5);
    this.logText = this.add.text(18, H - 16, '', { fontFamily: UI.sans, fontSize: '14px', color: UI.cream, stroke: '#000', strokeThickness: 3, lineSpacing: 3, wordWrap: { width: 300 } }).setOrigin(0, 1);
    this.add.text(W - 16, H - 14, 'C  Craft     M  Map     Esc  Pause', { fontFamily: UI.sans, fontSize: '12px', color: UI.muted, stroke: '#000', strokeThickness: 3 }).setOrigin(1, 1);
    this.center = this.add.text(W / 2, H / 2 - 80, '', { fontFamily: UI.font, fontSize: '68px', color: '#fff', stroke: '#000', strokeThickness: 7 }).setOrigin(0.5);
    this.centerSub = this.add.text(W / 2, H / 2 - 24, '', { fontFamily: UI.sans, fontSize: '17px', color: UI.cream, stroke: '#000', strokeThickness: 4 }).setOrigin(0.5);
    // points off-screen toward the Career pack
    this.packArrow = this.add.triangle(0, 0, 0, 0, 0, 16, 14, 8, 0xff8a6a).setVisible(false);
    this.packLabel = this.add.text(0, 0, '', { fontFamily: UI.sans, fontSize: '12px', fontStyle: 'bold', color: '#ffb3a8', stroke: '#000', strokeThickness: 3 }).setOrigin(0.5).setVisible(false);
    this.shown = { hint: null, center: null, log: null };
  }

  update() {
    const a = this.arena;
    if (!a || !a.player) return;
    const p = a.player, g = this.barG, now = this.time.now;
    this.map.refresh();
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
    bar(92, p.thirst, 0x3ea0e8);
    bar(121, p.stamina, p.winded ? 0xe5484d : 0x8fc45a);
    const icon = p.weapon ? [p.weapon, ...WEAPON_POSE[WEAPONS[p.weapon].art || p.weapon]] : ['ic_fist', 1, 0];
    this.weaponIcon.setTexture(icon[0]).setScale(icon[1]).setRotation(icon[2]);
    this.weaponText.setText(p.weapon === 'bow' ? `BOW · ${p.arrows}` : this.arena.stats(p).label.toUpperCase());
    this.weaponText.setScale(Math.min(1, 58 / this.weaponText.width));
    this.weaponText.setColor(p.weapon === 'bow' && p.arrows === 0 ? '#e5484d' : UI.cream);
    const [label, color] = {
      hunted: ['! Being hunted', '#ff6a5f'], tooClose: ['! Too close to hide', '#ff6a5f'],
      lost: ['? They lost you. Move away from where you vanished', UI.gold], searched: ['? Someone is looking for you', UI.gold],
      hidden: ['Hidden', '#9fd68a'], sneaking: ['Sneaking', '#c9d8a0'], exposed: ['Out in the open', UI.muted],
    }[a.stealth()];
    this.stealthText.setText(p.winded ? `${label} · winded` : label).setColor(color);
    const mood = a.pact && a.loyaltyMood();
    this.allyText.setText(mood ? `Ally: ${a.pact.ally.info.name}, ${mood}` : '');
    if (mood) this.allyText.setColor({ loyal: '#9fd68a', uneasy: UI.gold, 'watching you': '#ff6a5f' }[mood]);
    this.woundText.setText(a.woundText(p)).setColor(a.isBleeding(p) ? '#ff6a5f' : UI.gold);
    this.dayTitle.setText(`DAY ${a.day}`);

    const px = this.px;
    const progress = Phaser.Math.Clamp(a.elapsed / CFG.DAY_SECONDS, 0, 1);
    const left = Math.max(0, CFG.DAY_SECONDS - a.elapsed);
    this.dayClock.setText(`nightfall in ${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')}`);
    const d = this.dayBar;
    d.clear();
    d.fillStyle(0x000000, 0.6).fillRoundedRect(px + 38, 51, 174, 10, 5);
    const c = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.ValueToColor(0xffd166), Phaser.Display.Color.ValueToColor(0x6b7bd6), 100, Math.round(progress * 100));
    d.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b), 1).fillRoundedRect(px + 40, 53, Math.max(4, 170 * progress), 6, 3);
    d.fillStyle(0xffffff, 1).fillCircle(px + 40 + 170 * progress, 56, 4);
    a.tributes.forEach((t, i) => {
      const h = this.heads[i];
      if (!t.alive && !h.crossed) {
        h.crossed = true;
        h.img.setTint(0x555555).setAlpha(0.6);
        const x = h.img.x, y = h.img.y;
        this.crossG.lineStyle(3, 0xe5484d, 0.9).lineBetween(x - 9, y - 9, x + 9, y + 9).lineBetween(x + 9, y - 9, x - 9, y + 9);
      }
    });

    this.drawPackSign(a);

    // evening and night lighting
    const sunset = progress < 0.55 ? 0 : progress < 0.8 ? (progress - 0.55) / 0.25 : 1 - (progress - 0.8) / 0.2;
    this.sunsetShade.setFillStyle(0xff7a2f, sunset * 0.16);
    this.nightShade.setFillStyle(0x0a1238, progress > 0.72 ? ((progress - 0.72) / 0.28) * 0.55 : 0);

    const notice = a.closingNotice();
    this.closingText.setText(notice ? notice.text : '');
    if (notice) this.closingText.setColor(notice.color);
    const hazard = notice && notice.hazard;
    this.hazardShade.setFillStyle(hazard ? HAZARDS[hazard].edge : 0, hazard ? 0.16 + 0.06 * Math.sin(now / 120) : 0);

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
    this.centerSub.setText(a.centerSub);
    const log = a.logLines.join('\n');
    if (log !== this.shown.log) {
      this.shown.log = log;
      this.logText.setText(this.logText.getWrappedText(log).slice(-5).join('\n')); // long lines wrap beside the pack
    }
  }

  // Brighter means closer. Hidden once they are on screen.
  drawPackSign(a) {
    const sign = a.packSign(), view = a.cameras.main.worldView;
    const show = !!sign && !a.over && !view.contains(sign.x, sign.y);
    this.packArrow.setVisible(show);
    this.packLabel.setVisible(show);
    if (!show) return;
    const angle = Phaser.Math.Angle.Between(view.centerX, view.centerY, sign.x, sign.y);
    const x = CFG.WIDTH / 2 + Math.cos(angle) * 400, y = CFG.HEIGHT / 2 + Math.sin(angle) * 170;
    const alpha = 0.45 + 0.55 * sign.near;
    this.packArrow.setPosition(x, y).setRotation(angle).setAlpha(alpha);
    this.packLabel.setPosition(x - Math.cos(angle) * 52, y - Math.sin(angle) * 20).setText(sign.label).setAlpha(alpha);
  }
}
