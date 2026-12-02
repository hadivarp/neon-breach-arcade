// Draw order, and nothing else. The sheet, then the world, then the HUD, then whichever screen
// is in front. Keeping it in one file means the layering is readable in one screen of code.
//
// The import order below is also the order the dossier lists these files in, so the files that
// carry the most of the game's design are named first and the largest one comes last.

import { VIEW, ARENA } from './config.js';
import { INK, fade } from './palette.js';
import { clamp } from './mathx.js';
import { bakeSheet, drawSheetLive } from './arena.js';
import { drawCounterPanel, drawCallouts, pickCallouts, drawThreatCard } from './threats.js';
import { drawTitle, drawPause, drawGameOver, drawVictory, drawRefitScreen } from './screens.js';
import { drawRadar } from './radar.js';
import { drawLedger, drawWhyYouDied } from './ledger.js';
import { drawNextUp, drawRefitStrip } from './briefing.js';
import { drawToleranceRings } from './tolerance.js';
import { drawTopBand, drawTitleBlock, drawMeters, drawToleranceModule, drawBossBar, drawControls, BAY } from './hud.js';
import { REFITS } from './upgrades.js';
import { glowText } from './neon.js';
import { drawFoe, drawMine, drawArchitect } from './hostiles.js';
import { drawPilot, drawShot, drawLoot, drawParticles } from './sprites.js';

const SANS = '"Helvetica Neue", Arial, sans-serif';

export function createRenderer(c) {
  const sheet = bakeSheet();

  /** The pilot's wake: a tapering ribbon behind the ship, drawn under everything else. */
  function drawTrail(pilot) {
    if (pilot.trail.length < 2) return;
    c.save();
    c.globalCompositeOperation = 'lighter';
    c.lineCap = 'round';
    for (let i = 1; i < pilot.trail.length; i++) {
      const a = pilot.trail[i - 1];
      const b = pilot.trail[i];
      const k = i / pilot.trail.length;
      c.strokeStyle = fade('#3ff0ff', 0.26 * k * (b.life / 0.34));
      c.lineWidth = 1 + k * 5;
      c.beginPath();
      c.moveTo(a.x, a.y);
      c.lineTo(b.x, b.y);
      c.stroke();
    }
    c.restore();
  }

  function drawNumbers(effects) {
    c.save();
    c.textAlign = 'center';
    for (const n of effects.numbers) {
      c.globalAlpha = clamp((n.life / n.max) * 1.7, 0, 1);
      c.font = n.tier === 'crit' ? `700 25px ${SANS}` : `700 16px ${SANS}`;
      c.fillStyle = n.colour;
      c.fillText(n.text, n.x, n.y);
    }
    c.restore();
  }

  function drawRings(effects) {
    c.save();
    for (const r of effects.rings) {
      c.globalAlpha = (r.alpha ?? 1) * 0.9;
      c.strokeStyle = r.colour;
      c.lineWidth = r.width;
      c.beginPath();
      c.arc(r.x, r.y, Math.max(1, r.shown ?? r.radius), 0, Math.PI * 2);
      c.stroke();
    }
    c.restore();
  }

  /** The centred banner that announces a wave, a phase or a lost credit. */
  function drawBanner(effects) {
    const b = effects.banner;
    if (!b) return;
    const t = b.life / b.max;
    const fadeIn = clamp((1 - t) * 6, 0, 1);
    const fadeOut = clamp(t * 3, 0, 1);
    c.save();
    c.globalAlpha = Math.min(fadeIn, fadeOut);
    const y = ARENA.y + 150;
    glowText(c, b.title, VIEW.w / 2, y, { font: `700 56px ${SANS}`, colour: b.colour, align: 'center', spacing: 11, bloom: 1.4 });
    glowText(c, b.subtitle, VIEW.w / 2, y + 34, { font: `600 14px ${SANS}`, colour: INK.line, align: 'center', spacing: 2.6, bloom: 0.6 });
    c.restore();
  }

  function drawWorld(game) {
    const { pilot, foes, boss, effects, particles, arsenal, hazards, loot, motes, time } = game;
    c.drawImage(sheet, 0, 0);
    motes.draw(c);
    drawSheetLive(c, time, pilot.alive ? pilot : null, game.breachMarks);
    for (const m of hazards.mines) drawMine(c, m, time);
    for (const d of loot.drops) drawLoot(c, d, time);
    drawRings(effects);
    drawTrail(pilot);
    drawParticles(c, particles);
    for (const f of foes) drawFoe(c, f, time);
    if (boss) drawArchitect(c, boss, time);
    hazards.draw(c, time);
    for (const s of arsenal.shots) if (s.live) drawShot(c, s);
    if (pilot.alive) {
      drawToleranceRings(c, pilot, time);
      drawPilot(c, pilot, time);
    }
    drawNumbers(effects);
  }

  function drawHud(game) {
    const { run, pilot, foes, boss, hazards, time, seen } = game;
    drawTopBand(c, run, time);

    // Left column: what is on the sheet, what killed you, and how to play.
    let y = ARENA.y + 4;
    y = drawCounterPanel(c, seen, foes, y) + 8;
    y = drawWhyYouDied(c, run, y) + 8;
    drawControls(c, y);
    drawMeters(c, pilot, run);

    // Right column: where everything is, what is coming, what it paid, what you are carrying.
    let ry = ARENA.y + 4;
    ry = drawRadar(c, pilot, foes, hazards.mines, boss, time, ry) + 8;
    ry = drawNextUp(c, run, ry) + 8;
    ry = drawLedger(c, run, ry) + 8;
    drawRefitStrip(c, run, REFITS, ry);

    // The strip under the sheet: the drawing's title block, the rule's arithmetic, the contents.
    drawTitleBlock(c, run);
    drawToleranceModule(c, run);

    const bossUp = Boolean(boss && boss.state !== 'dying');
    if (pilot.alive) drawCallouts(c, pickCallouts(foes, pilot, seen), time, bossUp);
    if (bossUp) drawBossBar(c, boss);
    drawThreatCard(c, game.threatCard, time);
    drawBanner(game.effects);
  }

  /** The full-screen tint a hit or an explosion leaves behind. */
  function drawFlash(effects) {
    if (effects.flashAlpha <= 0) return;
    c.save();
    c.globalAlpha = Math.min(0.75, effects.flashAlpha);
    c.fillStyle = effects.flashColour;
    c.fillRect(0, 0, VIEW.w, VIEW.h);
    c.restore();
  }

  /** A vignette and faint scanlines: the sheet is being read on a screen, and it shows. */
  function drawGlass() {
    c.save();
    const g = c.createRadialGradient(VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.42, VIEW.w / 2, VIEW.h / 2, VIEW.h * 0.95);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.5)');
    c.fillStyle = g;
    c.fillRect(0, 0, VIEW.w, VIEW.h);
    c.globalAlpha = 0.045;
    c.fillStyle = '#9fd8ff';
    for (let y = 0; y < VIEW.h; y += 3) c.fillRect(0, y, VIEW.w, 1);
    c.restore();
  }

  return function render(game, audio) {
    const { effects } = game;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#04030a';
    c.fillRect(0, 0, VIEW.w, VIEW.h);

    c.save();
    c.translate(effects.offsetX, effects.offsetY);
    drawWorld(game);
    c.restore();

    drawHud(game);
    drawFlash(effects);

    if (game.state === 'title') drawTitle(c, game.run, game.time, audio);
    else if (game.state === 'refit') drawRefitScreen(c, game.run, game.refitOffers, game.refitHover, game.time);
    else if (game.state === 'gameover') drawGameOver(c, game.run);
    else if (game.state === 'victory') drawVictory(c, game.run);
    else if (game.paused) drawPause(c, game.run, audio);

    drawGlass();
  };
}
