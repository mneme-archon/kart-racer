// Paper instruments, harbour charts and mouse hit rectangles.
import { CIRCUITS, TIDES, SURFACES, WEATHERS, KARTS, ITEMS, FEATS, SCALE, SCALE_TEXT, MEDALS } from './data.js';
import { buildTrack, mapPoints, cornerAt, floodedCorners, isFlooded, clamp } from './track.js';
import { formatTime, gripFor, rankKarts, LIGHT_ACCEL } from './race.js';
import { drawItemIcon } from './render.js';

const INK = '#173b49';
const PAPER = '#f3e7c3';
const GOLD = '#e5b852';
const RED = '#d95e48';
const TEAL = '#267f83';
const MUTED = '#55716f';

export class HUD {
  constructor(canvas, actions) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.actions = actions;
    this.buttons = [];
    this.hover = null;
    this.maps = CIRCUITS.map(c => buildTrack(c));
  }

  text(text, x, y, size = 18, color = INK, weight = 700, align = 'left') {
    const ctx = this.ctx;
    ctx.font = `${weight} ${size}px 'Trebuchet MS', Arial, sans-serif`;
    ctx.textAlign = align;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.textAlign = 'left';
  }

  line(x1, y1, x2, y2, color = INK, width = 1) {
    const c = this.ctx;
    c.strokeStyle = color;
    c.lineWidth = width;
    c.beginPath();
    c.moveTo(x1, y1);
    c.lineTo(x2, y2);
    c.stroke();
  }

  panel(x, y, w, h, fill = PAPER, border = INK) {
    const c = this.ctx;
    c.fillStyle = '#102f3b40';
    c.fillRect(x + 4, y + 5, w, h);
    c.fillStyle = fill;
    c.fillRect(x, y, w, h);
    c.strokeStyle = border;
    c.lineWidth = 2;
    c.strokeRect(x, y, w, h);
  }

  button(label, x, y, w, h, action, primary = false) {
    const hover = this.hover && this.hover.x >= x && this.hover.x <= x + w && this.hover.y >= y && this.hover.y <= y + h;
    this.panel(x, y, w, h, hover ? GOLD : primary ? RED : PAPER);
    this.text(label, x + w / 2, y + h / 2 + 7, 20, primary && !hover ? '#fff0cc' : INK, 800, 'center');
    this.buttons.push({ x, y, w, h, action });
  }

  click(x, y) {
    const hit = [...this.buttons].reverse().find(b => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h);
    if (hit) hit.action();
    return !!hit;
  }

  footer() {
    const c = this.ctx;
    c.fillStyle = INK;
    c.fillRect(0, 768, 1280, 32);
    this.text(SCALE_TEXT, 640, 790, 17, PAPER, 800, 'center');
  }

  tag(label, x, y, width, color = GOLD) {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(x, y, width, 25);
    this.text(label, x + width / 2, y + 18, 13, INK, 800, 'center');
  }

  map(track, x, y, width, height, karts = [], flood = []) {
    const c = this.ctx;
    const chart = mapPoints(track, x + 9, y + 9, width - 18, height - 18);
    const pts = chart.points;
    const path = () => {
      c.beginPath();
      pts.forEach((p, i) => i ? c.lineTo(p.x, p.y) : c.moveTo(p.x, p.y));
      c.closePath();
    };
    path();
    c.strokeStyle = INK;
    c.lineWidth = 10;
    c.lineJoin = 'round';
    c.stroke();
    path();
    c.strokeStyle = '#a9c1b4';
    c.lineWidth = 5;
    c.stroke();
    for (let i = 0; i < track.circuit.corners.length; i++) {
      const p = chart.point(track.at(i / track.circuit.corners.length * track.length));
      c.fillStyle = flood.includes(i) ? '#49a6b5' : GOLD;
      c.beginPath();
      c.arc(p.x, p.y, 4, 0, Math.PI * 2);
      c.fill();
    }
    const start = chart.point(track.at(0));
    c.fillStyle = RED;
    c.fillRect(start.x - 4, start.y - 5, 8, 10);
    for (const kart of [...karts].reverse()) {
      const p = chart.point(track.at(kart.distance, kart.lane));
      c.beginPath();
      c.arc(p.x, p.y, kart.id === 0 ? 5.5 : 3.4, 0, Math.PI * 2);
      c.fillStyle = kart.id === 0 ? RED : kart.spec.color;
      c.fill();
      c.strokeStyle = kart.id === 0 ? PAPER : INK;
      c.lineWidth = kart.id === 0 ? 2 : 1;
      c.stroke();
    }
  }

  topbar(state) {
    const player = state.player;
    const corner = cornerAt(state.track, player.distance);
    const floods = floodedCorners(state.track, player.lap, state.tide);
    this.panel(18, 16, 1244, 105);
    this.ctx.fillStyle = RED;
    this.ctx.fillRect(19, 17, 148, 103);
    this.text('POSITION', 33, 41, 14, PAPER);
    this.text(`P${player.position}`, 30, 99, 61, PAPER, 900);
    this.text(`/ ${state.karts.length}`, 115, 98, 22, PAPER);
    this.line(183, 29, 183, 108, '#a9ad94');
    this.text('LAP', 200, 43, 14);
    this.text(`${player.lap} / 3`, 196, 87, 38, INK, 900);
    this.text(formatTime(state.time), 200, 108, 15, MUTED);
    this.line(310, 29, 310, 108, '#a9ad94');
    this.text(state.track.circuit.name.toUpperCase(), 330, 42, 16, MUTED);
    this.text(`T${corner.number} ${corner.name.toUpperCase()}`, 328, 77, 30, INK, 900);
    this.text(`${state.track.surface.name.toUpperCase()} · ${state.track.circuit.landmark.toUpperCase()}`, 330, 104, 14);
    this.line(733, 29, 733, 108, '#a9ad94');
    this.text(`TIDE ${player.lap}/3 · ${TIDES[state.tide].name.toUpperCase()}`, 750, 43, 17);
    this.text(`FLOODED CORNERS ${floods.length}`, 750, 73, 20, TEAL, 900);
    this.text('GRIP −22% IN THE WET', 750, 103, 15, TEAL);
    this.line(1030, 29, 1030, 108, '#a9ad94');
    this.text(state.weather.name.toUpperCase(), 1047, 43, 16);
    this.text(`GRIP ${Math.round(gripFor(state, player) * 100)}%`, 1047, 77, 24, INK, 900);
    this.text(isFlooded(state.track, player.distance, player.lap, state.tide) ? '● FLOODED SECTION' : '● DRY SECTION', 1047, 104, 14, TEAL);
  }

  standings(state) {
    const sorted = rankKarts(state);
    const player = state.player;
    this.panel(18, 137, 180, 390);
    this.tag('LIVE / CLASSIFICATION', 19, 138, 178);
    sorted.forEach((kart, i) => {
      const y = 186 + i * 28;
      if (kart.id === 0) {
        this.ctx.fillStyle = INK;
        this.ctx.fillRect(20, y - 20, 176, 28);
      }
      const color = kart.id === 0 ? PAPER : INK;
      this.ctx.fillStyle = kart.spec.color;
      this.ctx.fillRect(24, y - 14, 4, 13);
      this.text(`${i + 1}`.padStart(2, '0'), 33, y, 15, color, 900);
      this.text(kart.spec.name.split(' ')[0].toUpperCase(), 59, y, 15, color, 800);
      const gap = kart.id === 0 ? 'YOU' : `${kart.distance > player.distance ? '−' : '+'}${(Math.abs(kart.distance - player.distance) / Math.max(20, player.speed)).toFixed(1)}`;
      this.text(gap, 185, y, 14, color, 800, 'right');
    });
    this.panel(18, 540, 180, 106, '#244e58');
    this.text('LAP TELEMETRY', 31, 563, 14, GOLD);
    this.text(`LAST  ${formatTime(player.lastLap)}`, 31, 591, 17, PAPER);
    this.text(`BEST  ${formatTime(player.bestLap)}`, 31, 618, 17, PAPER);
    this.text(`SHIFT / DRIFT ${player.drift.toFixed(1)}s`, 31, 638, 12, GOLD);
  }

  instruments(state) {
    const player = state.player;
    this.panel(1050, 137, 212, 162);
    this.text('GROUND SPEED', 1066, 161, 14);
    this.text(`${Math.round(player.speed * 3.6)}`, 1063, 229, 67, INK, 900);
    this.text('KM/H', 1179, 226, 19, INK, 800);
    const gear = clamp(Math.floor(player.speed / 6) + 1, 1, 6);
    this.text(`GEAR ${gear}  /  ${player.item ? 'LOADED' : 'LIGHT'}`, 1066, 257, 17, TEAL);
    for (let i = 0; i < 12; i++) {
      this.ctx.fillStyle = i < player.speed / 3 ? (i > 8 ? RED : TEAL) : '#c9c5a7';
      this.ctx.fillRect(1067 + i * 15, 271, 11, 12);
    }
    this.panel(1050, 312, 212, 173);
    if (player.item) {
      const item = player.item;
      this.tag('CARGO / LASHED ABOARD', 1051, 313, 210);
      drawItemIcon(this.ctx, item, 1085, 372, 42);
      this.text(item.name.toUpperCase(), 1115, 363, 16, INK, 900);
      this.text(`${item.kg} KG`, 1115, 387, 18);
      this.text(`CARRY ${player.carry.toFixed(1)}s`, 1066, 418, 20, TEAL, 900);
      this.text(`BANK +${player.bank.toFixed(0)} / ${item.cap}`, 1066, 447, 23, INK, 900);
      this.ctx.fillStyle = '#c8c5a9';
      this.ctx.fillRect(1066, 460, 180, 10);
      this.ctx.fillStyle = GOLD;
      this.ctx.fillRect(1066, 460, 180 * player.bank / item.cap, 10);
    } else {
      this.tag('CARGO / EMPTY', 1051, 313, 210);
      this.text('RUNNING LIGHT', 1067, 373, 20, TEAL, 900);
      this.text(`+${LIGHT_ACCEL * 100}% ACCEL`, 1067, 405, 24, INK, 900);
      this.text('Find a floating crate.', 1067, 440, 15);
      this.text('Weight is opportunity.', 1067, 464, 15);
    }
    this.panel(1050, 499, 212, 147, '#ece3c2');
    this.text('HARBOUR CHART', 1066, 521, 13);
    this.map(state.track, 1072, 530, 166, 106, state.karts, floodedCorners(state.track, player.lap, state.tide));
  }

  decision(state) {
    const player = state.player;
    this.panel(18, 661, 1244, 94, INK);
    this.tag(player.item ? 'THE BALLAST DECISION' : 'LIGHT / FREE TO FLY', 19, 662, 252, GOLD);
    this.text('↑ / WASD DRIVE   SHIFT DRIFT   SPACE DROP   C CAM   P PAUSE   M MUTE', 1246, 681, 13, PAPER, 700, 'right');
    if (player.item) {
      const item = player.item;
      const carry = player.carry.toFixed(0);
      const bank = player.bank.toFixed(0);
      this.text(`CARRY ${carry}s = BANK +${bank} KM/H`, 35, 718, 26, PAPER, 900);
      this.text(`GRIP +${Math.round(item.grip * 100)}% · ACCEL −${Math.round(item.penalty * 100)}%`, 35, 743, 17, '#9bcbc4');
      this.line(525, 699, 525, 743, '#55777b', 2);
      this.text(`DROP NOW [SPACE] → BOOST +${bank} KM/H`, 548, 718, 25, GOLD, 900);
      this.text(`THEN LIGHT +${LIGHT_ACCEL * 100}% ACCEL · LEAVES ${item.effect.toUpperCase()}`, 548, 743, 16, PAPER);
    } else {
      this.text(state.lastDecision, 35, 718, 23, GOLD, 900);
      this.text(player.boostTime > 0 ? `RELEASE BOOST ACTIVE · +${player.boost.toFixed(0)} KM/H · ${player.boostTime.toFixed(1)}s LEFT` : 'Every crate is a choice. Load up for the bends; unload for the straights.', 35, 743, 17, PAPER);
    }
  }

  race(state, screen, shot) {
    this.topbar(state);
    this.standings(state);
    this.instruments(state);
    this.decision(state);
    if (state.bannerTime > 0 && state.countdown <= 0) {
      this.panel(215, 137, 818, 60, '#e8bb5e');
      const text = state.banner;
      const size = text.length > 90 ? 15 : text.length > 65 ? 17 : 21;
      this.text(text, 624, 174, size, INK, 900, 'center');
    }
    if (state.player.drifting) {
      this.tag(`DRIFT ${state.player.drift.toFixed(1)}s / RELEASE FOR MINI-BOOST`, 350, 596, 500, GOLD);
    }
    if (state.countdown > 0 || shot === 'grid') {
      this.gridBillboard(state);
    }
    if (state.paused) {
      this.panel(390, 280, 500, 230);
      this.text('AT ANCHOR', 640, 338, 45, INK, 900, 'center');
      this.text('Paused. The tide can wait.', 640, 376, 21, MUTED, 700, 'center');
      this.button('RESUME / P', 440, 414, 180, 52, () => { state.paused = false; }, true);
      this.button('CHARTS', 642, 414, 195, 52, () => this.actions.screen('atlas'));
    }
    if (screen === 'results') this.results(state);
  }

  gridBillboard(state) {
    this.panel(290, 145, 700, 174, '#f3e7c3f2');
    this.text('BALLAST GP', 640, 193, 47, INK, 900, 'center');
    this.text('EVERY ITEM IS WEIGHT.', 640, 225, 23, RED, 900, 'center');
    this.text('Carry for grip & banked speed. Drop it to fly.', 640, 255, 20, INK, 800, 'center');
    for (let i = 0; i < 5; i++) {
      this.ctx.beginPath();
      this.ctx.arc(554 + i * 43, 288, 13, 0, Math.PI * 2);
      this.ctx.fillStyle = i < Math.ceil(state.countdown) + 1 ? RED : INK;
      this.ctx.fill();
      this.ctx.strokeStyle = INK;
      this.ctx.stroke();
    }
  }

  title(state, settings) {
    this.ctx.fillStyle = '#163c4940';
    this.ctx.fillRect(0, 0, 1280, 768);
    this.panel(40, 35, 770, 588);
    this.tag('HARBOUR GRAND PRIX  /  EST. 1886', 41, 36, 768);
    this.text('BALLAST', 68, 161, 106, INK, 900);
    this.text('GP', 633, 161, 106, RED, 900);
    this.line(70, 181, 778, 181, INK, 3);
    this.text('EVERY ITEM IS WEIGHT.', 70, 225, 33, INK, 900);
    this.text('Carry it for grip and banked speed.', 70, 268, 27, TEAL, 800);
    this.text('Drop it to fly.', 70, 310, 35, RED, 900);
    drawItemIcon(this.ctx, ITEMS[0], 725, 282, 74);
    this.text('A tide-clock racer about knowing when to let go.', 70, 353, 21);
    this.button('CAST OFF / RACE', 70, 389, 325, 59, () => this.actions.start(), true);
    this.button('CIRCUIT ATLAS', 420, 389, 355, 59, () => this.actions.screen('atlas'));
    this.button('GARAGE & CARGO', 70, 466, 325, 51, () => this.actions.screen('garage'));
    this.button(`${WEATHERS[settings.weather].name.toUpperCase()} ↻`, 420, 466, 355, 51, () => this.actions.weather());
    this.text('ARROWS / WASD drive   SPACE drop / use   SHIFT drift', 70, 555, 18);
    this.text('C camera   P pause   M mute   R restart   ENTER race', 70, 585, 18);
    this.panel(840, 35, 400, 242, INK);
    this.text('THE HARBOUR LEDGER', 863, 72, 19, GOLD, 900);
    this.text(`${SCALE.circuits} × ${SCALE.tides} = ${SCALE.layouts}`, 861, 135, 53, PAPER, 900);
    this.text('CIRCUITS × TIDES = LAYOUTS', 864, 165, 17, PAPER);
    this.text(`${SCALE.karts} DRIVERS · ${SCALE.corners} NAMED CORNERS`, 864, 205, 19, PAPER);
    this.text(`${SCALE.medals} MEDALS · ${SCALE.feats} FEATS`, 864, 241, 21, GOLD);
    this.panel(840, 298, 400, 325);
    this.tag('YOUR NEXT DEPARTURE', 841, 299, 398);
    this.text(CIRCUITS[settings.circuit].name, 860, 360, 29, INK, 900);
    this.text(`${TIDES[settings.tide].name} · ${SURFACES[CIRCUITS[settings.circuit].surface].name}`, 861, 391, 20);
    this.map(this.maps[settings.circuit], 877, 406, 315, 160);
    this.text(`PAR ${formatTime(CIRCUITS[settings.circuit].par)} · ${KARTS[settings.kart].call}`, 860, 599, 18);
    this.panel(40, 645, 1200, 98, '#e6bc5c');
    this.text('HOLD FAST. LET GO. REPEAT.', 62, 680, 27, INK, 900);
    this.text('8 kinds of cargo. 3 laps. 12 rivals. A harbour that floods beneath your wheels.', 62, 718, 21);
    this.text(`CUP ${state.progress.unlocked}/${SCALE.circuits}`, 1215, 681, 23, INK, 900, 'right');
    this.text(`${state.progress.feats.length}/${FEATS.length} FEATS`, 1215, 718, 18, INK, 800, 'right');
  }

  menuHeader(kicker, title, subtitle) {
    this.ctx.fillStyle = PAPER;
    this.ctx.fillRect(0, 0, 1280, 768);
    this.ctx.fillStyle = INK;
    this.ctx.fillRect(0, 0, 1280, 127);
    this.text(kicker, 30, 29, 14, GOLD);
    this.text(title, 28, 77, 43, PAPER, 900);
    this.text(subtitle, 30, 108, 18, '#b4cfbf');
    this.button('← QUAYSIDE', 1060, 34, 190, 50, () => this.actions.screen('title'));
  }

  atlas(state, settings) {
    this.menuHeader('THE HARBOUR MASTER’S CHART ROOM', 'TWELVE PORTS. TWENTY-FOUR TIDES.', `${SCALE.corners} named corners · ${SCALE.surfaces} real surfaces · select a chart, then cast off`);
    const cardW = 292;
    const cardH = 175;
    CIRCUITS.forEach((circuit, index) => {
      const x = 29 + index % 4 * 310;
      const y = 145 + Math.floor(index / 4) * 190;
      const selected = settings.circuit === index;
      this.panel(x, y, cardW, cardH, selected ? '#e7c16d' : '#eee1b9');
      this.text(`${String(index + 1).padStart(2, '0')} / ${circuit.name.toUpperCase()}`, x + 13, y + 25, 17, INK, 900);
      this.map(this.maps[index], x + 12, y + 37, 126, 99, [], settings.tide ? circuit.tideSchedule.slice(0, 3) : []);
      const surface = SURFACES[circuit.surface];
      this.text(surface.name.toUpperCase(), x + 153, y + 57, 14, TEAL, 900);
      this.text(`${circuit.corners.length} CORNERS`, x + 153, y + 83, 14);
      this.text(`PAR ${formatTime(circuit.par + settings.tide * 7)}`, x + 153, y + 108, 14);
      const medal = state.progress.medals[`${index}-${settings.tide}`];
      this.text(medal ? `★ ${medal.toUpperCase()}` : '◇ UNCHARTED', x + 153, y + 135, 13, medal ? RED : MUTED);
      this.line(x + 12, y + 144, x + cardW - 12, y + 144, '#9f9f81');
      this.text(circuit.landmark.toUpperCase(), x + 13, y + 164, 12, MUTED);
      this.text(selected ? '● SELECTED' : 'SELECT →', x + cardW - 12, y + 164, 12, INK, 900, 'right');
      this.buttons.push({ x, y, w: cardW, h: cardH, action: () => this.actions.circuit(index) });
    });
    this.button(`${TIDES[settings.tide].name.toUpperCase()} ↻`, 29, 723, 247, 34, () => this.actions.tide());
    this.text(`${MEDALS.length} medals in the ledger · ${Object.keys(state.progress.medals).length} ports awarded`, 300, 747, 18);
    this.button('CAST OFF →', 1004, 723, 247, 34, () => this.actions.start(), true);
  }

  garage(state, settings) {
    this.menuHeader('THE WORKSHOP / DRIVERS & BALLAST', 'BUILD YOUR SEA LEGS.', 'Pick a driver. Every weight has grip, an acceleration cost and a reason to drop it.');
    this.text('THE DRIVERS', 30, 157, 20, INK, 900);
    KARTS.slice(0, 8).forEach((kart, index) => {
      const x = 30 + index % 4 * 310;
      const y = 174 + Math.floor(index / 4) * 124;
      const selected = settings.kart === index;
      this.panel(x, y, 290, 108, selected ? '#e8bf67' : '#e9ddba');
      this.ctx.fillStyle = kart.color;
      this.ctx.fillRect(x + 12, y + 16, 48, 37);
      this.ctx.fillStyle = INK;
      this.ctx.fillRect(x + 8, y + 13, 9, 17);
      this.ctx.fillRect(x + 55, y + 13, 9, 17);
      this.ctx.fillRect(x + 8, y + 44, 9, 17);
      this.ctx.fillRect(x + 55, y + 44, 9, 17);
      this.text(kart.name.toUpperCase(), x + 76, y + 30, 20, INK, 900);
      this.text(kart.call, x + 76, y + 54, 13, TEAL);
      this.text(`SPD ${Math.round(kart.speed * 100)}  GRIP ${Math.round(kart.grip * 100)}  ${kart.weight} KG`, x + 12, y + 87, 15);
      this.buttons.push({ x, y, w: 290, h: 108, action: () => this.actions.kart(index) });
    });
    this.text('THE CARGO / ALL EIGHT DROP EFFECTS', 30, 445, 20, INK, 900);
    ITEMS.forEach((item, index) => {
      const x = 30 + index % 4 * 310;
      const y = 465 + Math.floor(index / 4) * 121;
      this.panel(x, y, 290, 108, '#e9ddba');
      drawItemIcon(this.ctx, item, x + 33, y + 38, 36);
      this.text(item.name.toUpperCase(), x + 66, y + 28, 18, INK, 900);
      this.text(`${item.kg} KG · CAP +${item.cap} KM/H`, x + 66, y + 51, 13);
      this.text(`GRIP +${Math.round(item.grip * 100)}% / ACCEL −${Math.round(item.penalty * 100)}%`, x + 12, y + 76, 14, TEAL);
      this.text(`↓ ${item.effect.toUpperCase()}`, x + 12, y + 98, 14, RED, 900);
    });
    this.button('FEATS LOG', 30, 718, 255, 38, () => this.actions.screen('feats'));
    this.button('RACE THIS KART →', 925, 718, 325, 38, () => this.actions.start(), true);
  }

  feats(state) {
    this.menuHeader('THE LOGBOOK', `${state.progress.feats.length} / ${FEATS.length} FEATS EARNED`, 'Counters persist between races. No online services, no telemetry.');
    FEATS.forEach((feat, i) => {
      const x = 30 + i % 3 * 415;
      const y = 145 + Math.floor(i / 3) * 72;
      const earned = state.progress.feats.includes(feat.id);
      this.panel(x, y, 390, 61, earned ? '#dfc16e' : '#e7dcb9');
      this.text(`${earned ? '★' : '◇'} ${feat.name.toUpperCase()}`, x + 12, y + 25, 17, INK, 900);
      this.text(`${feat.detail} · ${(state.progress.counters[feat.metric] || 0).toFixed(0)}/${feat.target}`, x + 12, y + 48, 14, MUTED);
    });
  }

  results(state) {
    const result = state.result;
    if (!result) return;
    this.panel(265, 134, 750, 514, '#f3e7c3f7');
    this.tag('LANDING REPORT / FINAL CLASSIFICATION', 266, 135, 748, GOLD);
    this.text(result.position === 1 ? 'FIRST INTO PORT.' : 'SAFE HARBOUR.', 288, 205, 43, INK, 900);
    this.text(`${result.medal ? result.medal.toUpperCase() : 'FINISHER'} PENNANT`, 288, 242, 25, RED, 900);
    this.text(formatTime(result.time), 986, 241, 33, INK, 900, 'right');
    const gold = MEDALS.find(m => m.circuit === state.circuit && m.tide === state.tide && m.rank === 'gold');
    this.text(`GOLD PAR ${formatTime(gold.seconds)} · ${state.track.circuit.name.toUpperCase()}`, 288, 269, 15, MUTED);
    result.rows.forEach((row, i) => {
      const col = Math.floor(i / 6);
      const ix = i % 6;
      const x = 288 + col * 356;
      const y = 308 + ix * 34;
      if (row.player) {
        this.ctx.fillStyle = INK;
        this.ctx.fillRect(x - 5, y - 22, 342, 30);
      }
      this.ctx.fillStyle = row.color;
      this.ctx.fillRect(x, y - 15, 6, 16);
      const color = row.player ? PAPER : INK;
      this.text(`${i + 1}`.padStart(2, '0'), x + 16, y, 16, color, 900);
      this.text(row.name.toUpperCase(), x + 49, y, 16, color);
      this.text(formatTime(row.time), x + 325, y, 16, color, 800, 'right');
    });
    this.line(288, 513, 990, 513, '#b4ac87');
    this.text(`BEST BANK +${state.stats.bestBank.toFixed(0)} KM/H · ${state.stats.heldCorners} LOADED CORNERS · ${state.stats.drops} DROPS`, 289, 540, 18, TEAL, 900);
    this.text('Held through the bend. Let go on the straight. That made the difference.', 289, 566, 16);
    this.button('NEXT PORT →', 288, 587, 223, 43, () => this.actions.next(), true);
    this.button('RACE AGAIN', 526, 587, 223, 43, () => this.actions.start());
    this.button('ATLAS', 764, 587, 225, 43, () => this.actions.screen('atlas'));
  }

  draw(screen, state, settings, shot) {
    this.buttons.length = 0;
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.canvas.width / 1280, this.canvas.height / 800);
    if (screen === 'title') this.title(state, settings);
    else if (screen === 'atlas') this.atlas(state, settings);
    else if (screen === 'garage') this.garage(state, settings);
    else if (screen === 'feats') this.feats(state);
    else this.race(state, screen, shot);
    this.footer();
    ctx.restore();
  }
}
