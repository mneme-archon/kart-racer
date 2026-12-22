// Start and finish ceremonies: compact paper panels with room for the real track.
import { HUD } from './hud.js';
import { MEDALS, SCALE } from './data.js';
import { formatTime } from './race.js';

const INK = '#173b49';
const PAPER = '#f3e7c3';
const GOLD = '#e5b852';
const RED = '#d95e48';
const TEAL = '#267f83';

export class RaceHUD extends HUD {
  gridBillboard(state) {
    this.panel(215, 136, 818, 111, '#f3e7c3f2');
    this.text('BALLAST GP', 235, 178, 39, INK, 900);
    this.text('EVERY ITEM IS WEIGHT.', 235, 204, 19, RED, 900);
    this.text('Carry for grip & banked speed. Drop it to fly.', 235, 231, 18, INK, 800);
    for (let i = 0; i < 5; i++) {
      const x = 815 + i * 40;
      this.ctx.beginPath();
      this.ctx.arc(x, 178, 13, 0, Math.PI * 2);
      this.ctx.fillStyle = i < Math.ceil(state.countdown) + 1 ? RED : INK;
      this.ctx.fill();
      this.ctx.strokeStyle = INK;
      this.ctx.lineWidth = 2;
      this.ctx.stroke();
    }
    this.text(`${SCALE.karts} KARTS / ${SCALE.layouts} LAYOUTS`, 1009, 231, 17, TEAL, 900, 'right');
  }

  results(state) {
    const result = state.result;
    if (!result) return;
    const x = 215;
    const width = 642;
    this.panel(x, 137, width, 510, '#f3e7c3f5');
    this.tag('LANDING REPORT / FINAL CLASSIFICATION', x + 1, 138, width - 2, GOLD);
    this.text(result.position === 1 ? 'FIRST INTO PORT.' : 'SAFE HARBOUR.', x + 20, 205, 39, INK, 900);
    this.text(`${result.medal ? result.medal.toUpperCase() : 'FINISHER'} PENNANT`, x + 20, 241, 24, RED, 900);
    this.text(formatTime(result.time), x + width - 20, 241, 31, INK, 900, 'right');
    const gold = MEDALS.find(m => m.circuit === state.circuit && m.tide === state.tide && m.rank === 'gold');
    this.text(`GOLD PAR ${formatTime(gold.seconds)} · ${state.track.circuit.name.toUpperCase()}`, x + 20, 270, 14, '#55716f');

    result.rows.forEach((row, i) => {
      const col = Math.floor(i / 6);
      const ix = i % 6;
      const rx = x + 20 + col * 309;
      const y = 308 + ix * 34;
      if (row.player) {
        this.ctx.fillStyle = INK;
        this.ctx.fillRect(rx - 5, y - 22, 298, 30);
      }
      this.ctx.fillStyle = row.color;
      this.ctx.fillRect(rx, y - 15, 5, 16);
      const color = row.player ? PAPER : INK;
      this.text(`${i + 1}`.padStart(2, '0'), rx + 12, y, 15, color, 900);
      this.text(row.name.toUpperCase(), rx + 39, y, 15, color);
      this.text(formatTime(row.time), rx + 282, y, 15, color, 800, 'right');
    });

    this.line(x + 20, 513, x + width - 20, 513, '#b4ac87');
    this.text(`BANK +${state.stats.bestBank.toFixed(0)} KM/H · ${state.stats.heldCorners} HELD CORNERS · ${state.stats.drops} DROPS`, x + 20, 542, 17, TEAL, 900);
    const verdict = state.stats.heldCorners > 0 ? 'Held for the bend. Let go on the straight. Flew home.' : 'A light run. Next time, carry a weight through the bends.';
    this.text(verdict, x + 20, 569, 16);
    this.button('NEXT PORT →', x + 20, 589, 191, 41, () => this.actions.next(), true);
    this.button('RACE AGAIN', x + 225, 589, 191, 41, () => this.actions.start());
    this.button('ATLAS', x + 430, 589, 191, 41, () => this.actions.screen('atlas'));
  }

  topbar(state) {
    super.topbar(state);
    if (state.player.position < 10) return;
    // Keep P10–P12 from colliding with the total-grid denominator.
    this.ctx.fillStyle = RED;
    this.ctx.fillRect(20, 54, 145, 64);
    this.text(`P${state.player.position}`, 30, 100, 47, PAPER, 900);
    this.text(`/ ${state.karts.length}`, 124, 100, 17, PAPER);
  }

  title(state, settings) {
    super.title(state, settings);
    // Describe the grid precisely: the selected driver is one of the twelve.
    this.ctx.fillStyle = '#e6bc5c';
    this.ctx.fillRect(58, 694, 1000, 32);
    this.text(`${SCALE.karts - 1} rivals. ${SCALE.tides} tides. ${SCALE.feats} feats. A harbour that floods beneath your wheels.`, 62, 718, 21);
    // Seeded random is exposed as an explicit, reproducible weather selection.
    this.ctx.fillRect(1080, 693, 140, 39);
    const random = settings.randomWeather;
    this.button(random ? 'SEEDED RANDOM ✓' : 'SEEDED RANDOM', 875, 697, 340, 32, () => this.actions.randomWeather());
  }
}
