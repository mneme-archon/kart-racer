// An ink-and-paper software 3D renderer. No GPU, assets or external libraries.
import { ITEMS, WEATHERS } from './data.js';
import { clamp, wrap, isFlooded, cornerAt } from './track.js';

const INK = '#173b49';
const CREAM = '#f5e7bc';
const RED = '#df614c';
const TEAL = '#227f86';

function shade(hex, factor) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp((n >> 16) * factor, 0, 255) | 0;
  const g = clamp(((n >> 8) & 255) * factor, 0, 255) | 0;
  const b = clamp((n & 255) * factor, 0, 255) | 0;
  return `rgb(${r},${g},${b})`;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.width = 1280;
    this.height = 800;
    this.faces = [];
    this.labels = [];
    this.camera = null;
    this.clock = 0;
  }

  resize(width, height) {
    this.canvas.width = width;
    this.canvas.height = height;
  }

  cameraFor(state) {
    const player = state.player;
    const p = state.track.at(player.distance, player.lane);
    const ahead = state.track.at(player.distance + 22, player.lane * .4);
    let tx = ahead.x - p.x;
    let tz = ahead.z - p.z;
    const mag = Math.hypot(tx, tz);
    tx /= mag;
    tz /= mag;
    let back = 18;
    let height = 9.2;
    let pitch = .18;
    if (state.camera === 1) {
      back = 3;
      height = 3.4;
      pitch = .07;
    }
    if (state.camera === 2) {
      back = 32;
      height = 47;
      pitch = .70;
    }
    return {
      x: p.x - tx * back,
      y: p.y + height,
      z: p.z - tz * back,
      tx,
      tz,
      pitch,
      focal: player.boostTime > 0 ? 620 : 700,
      horizon: 335
    };
  }

  cameraSpace(point) {
    const c = this.camera;
    const dx = point.x - c.x;
    const dz = point.z - c.z;
    const dy = (point.y || 0) - c.y;
    const forward = dx * c.tx + dz * c.tz;
    const right = dx * c.tz - dz * c.tx;
    return {
      x: right,
      y: dy * Math.cos(c.pitch) + forward * Math.sin(c.pitch),
      z: forward * Math.cos(c.pitch) - dy * Math.sin(c.pitch)
    };
  }

  project(point) {
    const p = this.cameraSpace(point);
    if (p.z < 1) return null;
    const f = this.camera.focal / p.z;
    return { x: 640 + p.x * f, y: this.camera.horizon - p.y * f, z: p.z, scale: f };
  }

  polygon(points, fill, stroke = INK, line = 1) {
    // Clip polygons against the near plane rather than dropping entire road tiles.
    const raw = points.map(p => this.cameraSpace(p));
    const clipped = [];
    for (let i = 0; i < raw.length; i++) {
      const a = raw[i];
      const b = raw[(i + 1) % raw.length];
      if (a.z >= 1) clipped.push(a);
      if ((a.z >= 1) !== (b.z >= 1)) {
        const f = (1 - a.z) / (b.z - a.z);
        clipped.push({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, z: 1 });
      }
    }
    if (clipped.length < 3) return;
    const projected = clipped.map(p => ({
      x: 640 + p.x * this.camera.focal / p.z,
      y: this.camera.horizon - p.y * this.camera.focal / p.z
    }));
    if (projected.every(p => p.x < -50) || projected.every(p => p.x > 1330) ||
        projected.every(p => p.y < -80) || projected.every(p => p.y > 850)) return;
    this.faces.push({
      points: projected,
      depth: clipped.reduce((n, p) => n + p.z, 0) / clipped.length,
      fill,
      stroke,
      line
    });
  }

  box(center, width, height, depth, color, angle = 0, outline = INK) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const point = (x, y, z) => ({
      x: center.x + x * c + z * s,
      y: center.y + y,
      z: center.z - x * s + z * c
    });
    const w = width / 2;
    const d = depth / 2;
    const a = point(-w, 0, -d);
    const b = point(w, 0, -d);
    const cc = point(w, 0, d);
    const dd = point(-w, 0, d);
    const e = point(-w, height, -d);
    const f = point(w, height, -d);
    const g = point(w, height, d);
    const h = point(-w, height, d);
    this.polygon([a, b, f, e], shade(color, .72), outline);
    this.polygon([b, cc, g, f], shade(color, .85), outline);
    this.polygon([cc, dd, h, g], color, outline);
    this.polygon([dd, a, e, h], shade(color, .9), outline);
    this.polygon([e, f, g, h], shade(color, 1.15), outline);
  }

  cylinder(center, radius, height, color, sides = 8) {
    const bottom = [];
    const top = [];
    for (let i = 0; i < sides; i++) {
      const angle = i / sides * Math.PI * 2;
      bottom.push({ x: center.x + Math.sin(angle) * radius, y: center.y, z: center.z + Math.cos(angle) * radius });
      top.push({ ...bottom[i], y: center.y + height });
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      this.polygon([bottom[i], bottom[j], top[j], top[i]], shade(color, .75 + i / sides * .3));
    }
    this.polygon(top, shade(color, 1.12));
  }

  beam(a, b, width, color) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const mag = Math.hypot(dx, dz) || 1;
    const nx = -dz / mag * width / 2;
    const nz = dx / mag * width / 2;
    this.polygon([
      { x: a.x + nx, y: a.y, z: a.z + nz },
      { x: b.x + nx, y: b.y, z: b.z + nz },
      { x: b.x - nx, y: b.y, z: b.z - nz },
      { x: a.x - nx, y: a.y, z: a.z - nz }
    ], color, INK, 1.2);
    // A second face prevents a beam vanishing when viewed edge-on.
    this.polygon([
      { ...a, y: a.y - width / 2 },
      { ...b, y: b.y - width / 2 },
      { ...b, y: b.y + width / 2 },
      { ...a, y: a.y + width / 2 }
    ], color, INK, 1);
  }

  flatDisc(point, rx, rz, fill, stroke = null) {
    const points = [];
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      points.push({ x: point.x + Math.cos(a) * rx, y: point.y, z: point.z + Math.sin(a) * rz });
    }
    this.polygon(points, fill, stroke);
  }

  label(point, text, options = {}) {
    const p = this.project(point);
    if (!p || p.z > 550) return;
    this.labels.push({ ...p, text, ...options });
  }

  sky(state) {
    const ctx = this.ctx;
    const weather = state.weather || WEATHERS[0];
    const gradient = ctx.createLinearGradient(0, 0, 0, 450);
    gradient.addColorStop(0, weather.sky[0]);
    gradient.addColorStop(1, weather.sky[1]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1280, 800);
    ctx.fillStyle = '#f8e6b0';
    ctx.beginPath();
    ctx.arc(1020, 175, 48, 0, Math.PI * 2);
    ctx.fill();
    // Distant headlands and cloud-cut silhouettes.
    for (let layer = 0; layer < 3; layer++) {
      ctx.beginPath();
      ctx.moveTo(0, 380);
      for (let x = 0; x <= 1280; x += 40) {
        const h = Math.sin(x * .009 + layer) * 28 + Math.sin(x * .023) * 12;
        ctx.lineTo(x, 296 + layer * 21 + h);
      }
      ctx.lineTo(1280, 460);
      ctx.lineTo(0, 460);
      ctx.fillStyle = ['#83aaa5', '#679690', '#4f8986'][layer];
      ctx.fill();
    }
    const sea = ctx.createLinearGradient(0, 350, 0, 800);
    sea.addColorStop(0, weather.sea);
    sea.addColorStop(1, '#145665');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 365, 1280, 435);
    ctx.strokeStyle = '#7eb3aa';
    ctx.lineWidth = 1;
    for (let i = 0; i < 45; i++) {
      const y = 374 + ((i * 37) % 400);
      const x = (i * 173 + Math.sin(this.clock * .5 + i) * 12) % 1280;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + 20 + i % 4 * 18, y);
      ctx.stroke();
    }
    // Gulls are ink marks, not a font glyph or an image.
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    for (let i = 0; i < 9; i++) {
      const x = 300 + i * 93;
      const y = 180 + Math.sin(i * 2) * 50;
      ctx.beginPath();
      ctx.moveTo(x - 8, y + 3);
      ctx.quadraticCurveTo(x - 4, y - 4, x, y + 2);
      ctx.quadraticCurveTo(x + 4, y - 4, x + 8, y + 3);
      ctx.stroke();
    }
  }

  road(state) {
    const track = state.track;
    const start = Math.floor(state.player.distance / 8) * 8 - 48;
    const end = start + 620;
    for (let distance = start; distance < end; distance += 8) {
      const a = track.at(distance);
      const b = track.at(distance + 8);
      const half = track.width / 2;
      const edge = (p, lane, y = 0) => ({ x: p.x + p.nx * lane, y: p.y + y, z: p.z + p.nz * lane });
      const wet = isFlooded(track, distance, state.player.lap, state.tide);
      const alternate = Math.floor(distance / 8) % 2 === 0;
      // Stone quay under the road, with broad walking shoulders.
      this.polygon([edge(a, -half - 10, -.35), edge(a, half + 10, -.35), edge(b, half + 10, -.35), edge(b, -half - 10, -.35)], alternate ? '#bdaf86' : '#b6a782');
      const color = wet ? (alternate ? '#4b8d98' : '#528f98') : (alternate ? track.surface.color : shade(track.surface.color, .96));
      this.polygon([edge(a, -half), edge(a, half), edge(b, half), edge(b, -half)], color, '#345a64', .4);
      for (const side of [-1, 1]) {
        this.polygon([
          edge(a, side * half, .05), edge(a, side * (half + 1.3), .05),
          edge(b, side * (half + 1.3), .05), edge(b, side * half, .05)
        ], alternate ? RED : CREAM, INK, .6);
        this.polygon([
          edge(a, side * (half + 9.5), -.3), edge(b, side * (half + 9.5), -.3),
          edge(b, side * (half + 9.5), -4), edge(a, side * (half + 9.5), -4)
        ], '#718b80');
      }
      if (Math.floor(distance / 8) % 3 === 0) {
        this.polygon([edge(a, -.18, .06), edge(a, .18, .06), edge(b, .18, .06), edge(b, -.18, .06)], '#e8d9ad', null);
      }
      if (wet) {
        for (const lane of [-8, 4, 9]) {
          const p = track.at(distance + 2, lane);
          const q = track.at(distance + 5, lane + .3);
          this.beam({ ...p, y: p.y + .08 }, { ...q, y: q.y + .08 }, .25, '#95cfcd');
        }
      }
      if (track.circuit.surface === 5 || track.circuit.surface === 4) {
        this.beam(edge(a, -half, .07), edge(a, half, .07), .15, '#293f49');
      }
      // Bollards, ropes and amber lamps give the edge a continuous scale.
      if (Math.floor(distance / 8) % 3 === 0) {
        for (const side of [-1, 1]) {
          const p = edge(a, side * (half + 6));
          this.cylinder(p, .5, 1.7, '#244f59', 6);
          this.cylinder({ ...p, y: p.y + 1.7 }, .65, .35, '#e6bb5c', 6);
          const next = track.at(distance + 24, side * (half + 6));
          this.beam({ ...p, y: p.y + 1.1 }, { ...next, y: next.y + 1.1 }, .13, '#ead7a3');
        }
      }
    }
    // Painted slots and chequers are actual world geometry.
    for (let i = 0; i < state.karts.length; i++) {
      const d = -Math.floor(i / 2) * 8 - 10;
      const lane = i % 2 ? 4 : -4;
      const p = track.at(d, lane);
      const q = track.at(d + 5, lane);
      const point = (o, offset) => ({ x: o.x + o.nx * offset, y: o.y + .10, z: o.z + o.nz * offset });
      this.beam(point(p, -1.8), point(q, -1.8), .13, CREAM);
      this.beam(point(p, 1.8), point(q, 1.8), .13, CREAM);
      this.beam(point(q, -1.8), point(q, 1.8), .13, CREAM);
    }
    const nearestStart = Math.round(state.player.distance / track.length) * track.length;
    if (Math.abs(nearestStart - state.player.distance) < 420) this.gantry(state, nearestStart);
  }

  gantry(state, distance) {
    const track = state.track;
    const p = track.at(distance);
    const angle = Math.atan2(p.tx, p.tz);
    const left = track.at(distance, -track.width / 2 - 2);
    const right = track.at(distance, track.width / 2 + 2);
    this.box(left, 1.3, 13, 1.8, '#c09a54', angle);
    this.box(right, 1.3, 13, 1.8, '#c09a54', angle);
    const center = { ...p, y: p.y + 10.5 };
    this.box(center, track.width + 5, 3.2, 1, '#234c56', angle);
    for (let i = 0; i < 14; i++) {
      for (let j = 0; j < 2; j++) {
        const lane = -track.width / 2 + i * (track.width / 14) + .8;
        const tile = track.at(distance - .6, lane);
        this.box({ ...tile, y: p.y + 10.7 + j * 1.2 }, track.width / 14, 1.2, .2, (i + j) % 2 ? '#173b49' : CREAM, angle, null);
      }
    }
    this.label({ ...p, y: p.y + 15.5 }, 'BALLAST / GRAND PRIX', { color: CREAM, bg: INK, size: 22 });
    for (let lane = -10; lane < 11; lane += 2) {
      for (let d = 0; d < 4; d += 2) {
        const a = track.at(distance + d, lane);
        const b = track.at(distance + d + 2, lane + 2);
        this.polygon([
          { x: a.x, y: a.y + .12, z: a.z },
          { x: a.x + a.nx * 2, y: a.y + .12, z: a.z + a.nz * 2 },
          { x: b.x, y: b.y + .12, z: b.z },
          { x: b.x - b.nx * 2, y: b.y + .12, z: b.z - b.nz * 2 }
        ], (lane / 2 + d / 2) % 2 ? CREAM : INK, null);
      }
    }
  }

  lighthouse(p, scale = 1) {
    const y = p.y || 0;
    this.cylinder({ ...p, y }, 7 * scale, 3 * scale, '#bbac83');
    this.cylinder({ ...p, y: y + 3 * scale }, 4.3 * scale, 25 * scale, '#f4e5ba');
    this.cylinder({ ...p, y: y + 16 * scale }, 4.4 * scale, 4 * scale, RED);
    this.cylinder({ ...p, y: y + 27 * scale }, 5 * scale, 1.2 * scale, INK);
    this.cylinder({ ...p, y: y + 28 * scale }, 3.6 * scale, 5 * scale, '#f3ca66');
    this.cylinder({ ...p, y: y + 33 * scale }, 5 * scale, 1.5 * scale, '#b75442');
    const roof = [];
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      roof.push({ x: p.x + Math.sin(a) * 5 * scale, y: y + 34.5 * scale, z: p.z + Math.cos(a) * 5 * scale });
    }
    for (let i = 0; i < 8; i++) this.polygon([roof[i], roof[(i + 1) % 8], { ...p, y: y + 39 * scale }], '#b75442');
    this.label({ ...p, y: y + 43 * scale }, 'NORTHLIGHT / 1886', { size: 13, color: INK, bg: CREAM });
  }

  crane(p, angle) {
    const point = (x, y, z = 0) => ({
      x: p.x + Math.cos(angle) * x + Math.sin(angle) * z,
      y: p.y + y,
      z: p.z - Math.sin(angle) * x + Math.cos(angle) * z
    });
    this.box(p, 8, 3, 8, '#b99758', angle);
    this.beam(point(-3, 2), point(-1.5, 36), 1.6, '#d4a84d');
    this.beam(point(3, 2), point(1.5, 36), 1.6, '#d4a84d');
    for (let i = 3; i < 32; i += 5) {
      this.beam(point(-2.5, i), point(2.5, i + 5), .5, '#9f7539');
      this.beam(point(2.5, i), point(-2.5, i + 5), .5, '#9f7539');
    }
    this.beam(point(-13, 33), point(27, 36), 1.6, '#e2b75b');
    this.beam(point(-13, 36), point(27, 39), 1.1, '#e2b75b');
    for (let i = -12; i < 25; i += 5) this.beam(point(i, 33.5), point(i + 5, 38), .4, '#8b6e3b');
    this.box(point(-9, 30), 7, 5, 5, '#485b5b', angle);
    this.beam(point(24, 36), point(24, 12), .16, INK);
    this.box(point(24, 9), 5, 3, 4, '#bd7850', angle);
    this.box(point(1, 27), 7, 5, 5, '#e5c16c', angle);
  }

  warehouse(p, angle, index) {
    const width = 17 + index % 3 * 4;
    const depth = 15;
    const height = 10 + index % 4 * 2;
    const color = ['#c7b780', '#d6bd87', '#b78a68', '#a3b4a1'][index % 4];
    this.box(p, width, height, depth, color, angle);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const point = (x, y, z) => ({ x: p.x + x * c + z * s, y: p.y + y, z: p.z - x * s + z * c });
    this.polygon([point(-width / 2, height, -depth / 2), point(width / 2, height, -depth / 2), point(0, height + 5, -depth / 2)], '#a2644e');
    this.polygon([point(-width / 2, height, depth / 2), point(0, height + 5, depth / 2), point(width / 2, height, depth / 2)], '#ae7057');
    this.polygon([point(-width / 2, height, -depth / 2), point(0, height + 5, -depth / 2), point(0, height + 5, depth / 2), point(-width / 2, height, depth / 2)], '#596568');
    this.polygon([point(width / 2, height, -depth / 2), point(width / 2, height, depth / 2), point(0, height + 5, depth / 2), point(0, height + 5, -depth / 2)], '#657477');
    for (let j = -1; j <= 1; j++) {
      const window = point(j * width / 3.5, 5, -depth / 2 - .08);
      this.box(window, 2.4, 3.4, .2, '#315968', angle);
    }
    if (index % 3 === 0) this.label(point(0, height + 2, -depth / 2 - .2), ['SALT & SONS', 'CUSTOMS', 'THE OLD QUAY'][index % 3], { size: 12, color: CREAM, bg: INK });
  }

  boat(p, angle, index) {
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const point = (x, y, z) => ({ x: p.x + x * c + z * s, y: p.y + y, z: p.z - x * s + z * c });
    const top = [point(-4, 1, -9), point(4, 1, -9), point(4, 1, 5), point(0, 1, 12), point(-4, 1, 5)];
    const bottom = point(0, -3, 0);
    for (let i = 0; i < top.length; i++) this.polygon([top[i], top[(i + 1) % top.length], bottom], i % 2 ? '#973f37' : '#315766');
    this.polygon(top, '#cbb98c');
    this.box(point(0, 1, -3), 5, 4, 5, CREAM, angle);
    this.box(point(0, 5, -3), 5.6, .7, 5.6, '#304f56', angle);
    this.beam(point(0, 2, 3), point(0, 23, 3), .4, INK);
    this.beam(point(-7, 18, 3), point(7, 18, 3), .25, INK);
    this.polygon([point(.2, 21, 3), point(.2, 6, 3), point(8, 6, 3)], '#efe1b8');
    this.beam(point(-4, 1, -9), point(0, 22, 3), .1, '#dccba3');
    this.label(point(0, 1, -10), ['LARK', 'MAE', 'BRINE'][index % 3], { size: 10, color: CREAM });
  }

  scenery(state) {
    const track = state.track;
    // Landmarks are anchored in track coordinates, never in screen space.
    const base = Math.floor(state.player.distance / 32) * 32;
    for (let i = -2; i < 20; i++) {
      const d = base + i * 32;
      const index = wrap(Math.floor(d / 32), 100);
      const side = index % 2 ? -1 : 1;
      const p = track.at(d, side * (track.width / 2 + 22 + index % 3 * 5));
      const angle = Math.atan2(p.tx, p.tz);
      if (index % 4 === 0) this.warehouse(p, angle, index);
      else if (index % 4 === 1) {
        for (let j = 0; j < 3; j++) {
          const q = track.at(d + j * 3, side * (track.width / 2 + 14));
          this.box(q, 2.5, 2 + j % 2 * 2, 2.5, j % 2 ? '#b58d55' : '#c8ab71', angle);
          this.beam({ ...q, y: q.y + 1 }, { ...q, y: q.y + 3.5 }, .12, '#ead29b');
        }
      } else if (index % 4 === 2) this.boat({ ...p, y: -3 }, angle + .2, index);
      else {
        this.cylinder(p, 1.1, 2.4, '#ae7148');
        this.cylinder({ ...p, x: p.x + 3 }, 1.1, 2.4, '#ae7148');
      }
      if (index % 7 === 0) this.crane(track.at(d + 10, side * 48), angle);
      if (index % 11 === 2) this.lighthouse(track.at(d, -side * 63), .85);
      if (i % 3 === 0) {
        const buoy = track.at(d + 10, -side * 45);
        this.cylinder({ ...buoy, y: -2.2 + Math.sin(this.clock + i) * .3 }, 1.3, 3.5, RED);
        this.beam({ ...buoy, y: .7 }, { ...buoy, y: 4 }, .15, INK);
      }
    }
    // Cover's near turn gets a particularly clear pair of harbour landmarks.
    const landmarkD = track.length * .38;
    this.lighthouse(track.at(landmarkD + 120, -62), 1.3);
    this.crane(track.at(landmarkD + 105, 52), Math.atan2(track.at(landmarkD).tx, track.at(landmarkD).tz));
    const corner = cornerAt(track, state.player.distance + 70);
    const sign = track.at(state.player.distance + 75, -track.width / 2 - 7);
    this.box(sign, .5, 6, .5, '#254d56');
    this.label({ ...sign, y: sign.y + 7 }, `T${corner.number} / ${corner.name.toUpperCase()}`, { size: 18, bg: '#f0deb0', color: INK });
  }

  cargo(p, item, angle, scale = 1) {
    const y = p.y;
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const q = (x, dy, z = 0) => ({ x: p.x + (x * c + z * s) * scale, y: y + dy * scale, z: p.z + (-x * s + z * c) * scale });
    switch (item.id) {
      case 'anchor':
        this.beam(q(0, 0), q(0, 2.7), .30 * scale, '#adc1bd');
        this.beam(q(-1.3, 1.8), q(1.3, 1.8), .28 * scale, '#adc1bd');
        this.beam(q(-1.4, .7), q(0, 0), .35 * scale, '#adc1bd');
        this.beam(q(1.4, .7), q(0, 0), .35 * scale, '#adc1bd');
        this.beam(q(-1.4, .7), q(-1.5, 1.2), .35 * scale, '#adc1bd');
        this.beam(q(1.4, .7), q(1.5, 1.2), .35 * scale, '#adc1bd');
        this.cylinder(q(0, 2.6), .35 * scale, .3 * scale, '#adbfb7');
        break;
      case 'ball':
        this.cylinder(q(0, 0), 1.1 * scale, 1.8 * scale, '#324c58');
        break;
      case 'chain':
        for (let i = 0; i < 5; i++) this.cylinder(q(Math.sin(i * 2) * .7, i * .22, Math.cos(i * 2) * .6), .65 * scale, .23 * scale, '#a6b4ac', 8);
        break;
      case 'oil':
      case 'keg':
        this.cylinder(p, 1 * scale, 2.3 * scale, item.color);
        this.cylinder(q(0, .4), 1.04 * scale, .15 * scale, '#2c4d56');
        this.cylinder(q(0, 1.7), 1.04 * scale, .15 * scale, '#2c4d56');
        if (item.id === 'keg') this.beam(q(0, 2.3), q(.5, 2.8), .12, '#dbb65c');
        break;
      case 'shot':
        this.box(p, 2, 1.5 * scale, 1.7, '#cbbb8b', angle);
        this.beam(q(-.8, 1.4), q(.8, 1.4), .2, '#7a6246');
        break;
      case 'buoy':
        this.cylinder(p, 1.3 * scale, .5 * scale, '#f4db98');
        this.cylinder(q(0, .5), .7 * scale, 1.8 * scale, '#e86e48');
        this.beam(q(0, 2.3), q(0, 3), .15, INK);
        break;
      case 'anvil':
        this.box(p, 1.5 * scale, .5 * scale, 1.5 * scale, '#68818a', angle);
        this.box(q(0, .5), .9 * scale, 1 * scale, 1 * scale, '#55717b', angle);
        this.box(q(0, 1.5), 2.5 * scale, .6 * scale, 1.4 * scale, '#8ba1a3', angle);
        break;
    }
  }

  kart(state, kart) {
    const p = state.track.at(kart.distance, kart.lane);
    const angle = Math.atan2(p.tx, p.tz) + (kart.drifting ? kart.laneVelocity * .035 : kart.laneVelocity * .012) + (kart.spin > 0 ? kart.spin * 5 : 0);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const bounce = Math.sin(kart.bounce * Math.PI / .85) * 2;
    const point = (x, y, z) => ({
      x: p.x + x * c + z * s,
      y: p.y + y + bounce,
      z: p.z - x * s + z * c
    });
    this.flatDisc({ ...p, y: p.y + .13 }, 2.4, 3.2, '#304d50');
    for (const x of [-1.75, 1.75]) {
      for (const z of [-1.7, 1.7]) {
        const wheel = point(x, .4, z);
        this.box(wheel, .9, 1.2, 1.35, '#243b45', angle + (z > 0 ? kart.laneVelocity * .025 : 0));
        this.box({ ...wheel, y: wheel.y + .25 }, 1, .55, .55, '#9aaba4', angle);
        if (kart.id === 0 || Math.abs(kart.distance - state.player.distance) < 20) {
          const spoke = point(x * 1.04, .9 + Math.sin(kart.wheel) * .32, z + Math.cos(kart.wheel) * .32);
          this.box(spoke, 1.02, .15, .15, '#d7d6bd', angle);
        }
      }
    }
    this.box(point(0, .6, 0), 3.2, .65, 4.7, kart.spec.color, angle);
    this.box(point(0, 1.2, 1.1), 2.4, .65, 2.0, kart.spec.color, angle);
    this.box(point(0, 1.3, -1.5), 2.8, .55, 1.5, '#d3b46e', angle);
    this.box(point(0, 1.2, -.4), 1.4, 1.4, 1.2, '#233e47', angle);
    this.box(point(0, 1.8, -.1), 1.25, 1.0, 1, '#456e78', angle);
    this.cylinder(point(0, 2.6, -.1), .80, 1.15, kart.spec.color, 8);
    this.box(point(0, 2.85, .63), 1.2, .38, .18, '#243e4a', angle);
    this.box(point(0, 3.58, -.1), .24, .08, 1.4, CREAM, angle);
    this.beam(point(-.55, 2.45, .25), point(-.6, 2.0, 1.1), .28, '#e7ca93');
    this.beam(point(.55, 2.45, .25), point(.6, 2.0, 1.1), .28, '#e7ca93');
    this.beam(point(-.7, 2.05, 1.1), point(.7, 2.05, 1.1), .2, '#203c46');
    this.polygon([point(-.3, 2.5, -.6), point(.3, 2.5, -.6), point(.8 + Math.sin(this.clock * 7 + kart.id) * .3, 2.4, -2.8), point(.1, 2.1, -2)], kart.spec.scarf);
    this.box(point(0, .9, 2.45), 3.5, .25, .4, '#bcc8ba', angle);
    this.box(point(0, .9, -2.6), 3.5, .25, .4, '#bcc8ba', angle);
    if (kart.item) {
      this.cargo(point(0, 1.9, -1.8), kart.item, angle, .82);
      this.beam(point(-1.3, 1.8, -2.3), point(1.3, 2.8, -1.2), .13, '#e6cf8f');
      this.beam(point(1.3, 1.8, -2.3), point(-1.3, 2.8, -1.2), .13, '#e6cf8f');
    }
    this.box(point(1.3, 1.1, -2.6), .4, .5, .8, '#56747b', angle);
    if (kart.boostTime > 0) {
      this.polygon([point(-.6, 1.0, -2.5), point(.6, 1, -2.5), point(0, .8, -6 - Math.sin(this.clock * 30))], '#f5b449', '#df6241');
      this.polygon([point(-.3, 1.1, -2.5), point(.3, 1.1, -2.5), point(0, 1.0, -4.5)], '#fff1b9', null);
    }
    const wet = isFlooded(state.track, kart.distance, kart.lap, state.tide);
    if ((wet || kart.drifting || kart.boostTime > 0) && kart.speed > 1) {
      for (let j = 0; j < 8; j++) {
        const side = j % 2 ? -1 : 1;
        const back = 3 + (j * .77 + this.clock * 4) % 5;
        const pos = point(side * (1.6 + j * .15), .7 + (j * .37 + this.clock) % 1.5, -back);
        this.billboardParticle(pos, .22 + j * .045, wet ? '#b8e4df' : '#d8cda8');
      }
    }
    if (kart.id !== 0) this.label(point(0, 5.2, 0), `${kart.position.toString().padStart(2, '0')}  ${kart.spec.name.split(' ')[0].toUpperCase()}`, { size: 13, bg: '#183d49', color: '#f6e8bc' });
  }

  billboardParticle(point, radius, fill) {
    const p = this.project(point);
    if (!p) return;
    this.faces.push({
      depth: p.z,
      circle: { x: p.x, y: p.y, radius: Math.min(18, p.scale * radius) },
      fill
    });
  }

  boxes(state) {
    const length = state.track.length;
    for (const row of state.rows) {
      const lapBase = Math.floor(state.player.distance / length) * length;
      let distance = lapBase + row.distance;
      if (distance < state.player.distance - 25) distance += length;
      if (distance - state.player.distance > 500) continue;
      for (let i = 0; i < row.lanes.length; i++) {
        const p = state.track.at(distance, row.lanes[i]);
        const y = p.y + 2.2 + Math.sin(this.clock * 2 + i) * .35;
        const angle = this.clock * .65 + i * .3;
        this.flatDisc({ ...p, y: p.y + .2 }, 1.8, 1.8, '#d9bc6e');
        this.box({ ...p, y }, 2.6, 2.6, 2.6, '#edc363', angle);
        this.beam({ x: p.x - 1.2, y: y + .2, z: p.z - 1.4 }, { x: p.x + 1.2, y: y + 2.4, z: p.z - 1.4 }, .16, CREAM);
        this.label({ ...p, y: y + 1.7 }, '⚓', { size: 24, color: INK, raw: true });
      }
      const mid = state.track.at(distance);
      this.label({ ...mid, y: mid.y + 8 }, 'BALLAST  /  CARRY → BANK → DROP', { size: 15, bg: '#e8bd5d', color: INK });
    }
    for (const obstacle of state.obstacles) {
      const p = state.track.at(obstacle.distance, obstacle.lane);
      if (obstacle.type === 'oil') {
        this.flatDisc({ ...p, y: p.y + .15 }, 4, 5, '#243d4c', '#9a7994');
      } else if (obstacle.type === 'shot') {
        this.flatDisc({ ...p, y: p.y + .15 }, 4, 5, '#e2d2a1');
      } else if (obstacle.type === 'keg') {
        this.billboardParticle({ ...p, y: p.y + 2 }, 4 * obstacle.life, '#efaf51');
      } else {
        this.cargo({ ...p, y: p.y + .2 }, obstacle.item, 0);
      }
      if (obstacle.type === 'chain') {
        const behind = state.track.at(obstacle.distance - 12, obstacle.lane);
        this.beam({ ...p, y: p.y + .2 }, { ...behind, y: behind.y + .2 }, .25, '#b8c2b2');
      }
    }
  }

  flush() {
    const ctx = this.ctx;
    this.faces.sort((a, b) => b.depth - a.depth);
    for (const face of this.faces) {
      if (face.circle) {
        const c = face.circle;
        ctx.beginPath();
        ctx.arc(c.x, c.y, Math.max(.1, c.radius), 0, Math.PI * 2);
        ctx.fillStyle = face.fill;
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      face.points.forEach((p, i) => i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y));
      ctx.closePath();
      ctx.fillStyle = face.fill;
      ctx.fill();
      if (face.stroke) {
        ctx.strokeStyle = face.stroke;
        ctx.lineWidth = face.line || 1;
        ctx.stroke();
      }
    }
    this.labels.sort((a, b) => b.z - a.z);
    for (const label of this.labels) {
      const size = label.raw ? clamp(label.scale * 1.8, 8, 35) : clamp(label.size * 55 / label.z, 9, label.size);
      ctx.font = `800 ${size}px 'Trebuchet MS', sans-serif`;
      ctx.textAlign = 'center';
      const width = ctx.measureText(label.text).width + 14;
      if (label.bg) {
        ctx.fillStyle = label.bg;
        ctx.fillRect(label.x - width / 2, label.y - size, width, size + 9);
        ctx.strokeStyle = INK;
        ctx.lineWidth = 1;
        ctx.strokeRect(label.x - width / 2, label.y - size, width, size + 9);
      }
      ctx.fillStyle = label.color || CREAM;
      ctx.fillText(label.text, label.x, label.y);
    }
    ctx.textAlign = 'left';
  }

  draw(state, clock = 0) {
    this.clock = clock;
    this.faces.length = 0;
    this.labels.length = 0;
    this.ctx.save();
    this.ctx.scale(this.canvas.width / 1280, this.canvas.height / 800);
    this.camera = this.cameraFor(state);
    this.sky(state);
    this.road(state);
    this.scenery(state);
    this.boxes(state);
    for (const kart of state.karts) this.kart(state, kart);
    this.flush();
    if (state.weatherIndex === 2) {
      this.ctx.strokeStyle = '#c2dddd88';
      for (let i = 0; i < 80; i++) {
        const x = (i * 131 + clock * 130) % 1280;
        const y = (i * 71 + clock * 380) % 800;
        this.ctx.beginPath();
        this.ctx.moveTo(x, y);
        this.ctx.lineTo(x - 5, y + 16);
        this.ctx.stroke();
      }
    }
    this.ctx.restore();
  }
}

// Shared hand-drawn item pictograms for menus and inventory panels.
export function drawItemIcon(ctx, item, x, y, size = 40) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 40, size / 40);
  ctx.strokeStyle = INK;
  ctx.fillStyle = item.color;
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  const path = points => {
    ctx.beginPath();
    points.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p));
    ctx.stroke();
  };
  switch (item.id) {
    case 'anchor':
      ctx.beginPath();
      ctx.arc(0, -14, 5, 0, Math.PI * 2);
      ctx.stroke();
      path([[0, -9], [0, 17], [-14, 7], [-14, 0]]);
      path([[0, 17], [14, 7], [14, 0]]);
      path([[-10, -5], [10, -5]]);
      break;
    case 'ball':
      ctx.beginPath();
      ctx.arc(0, 1, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#a9c1bc';
      ctx.beginPath();
      ctx.arc(-5, -5, 4, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'chain':
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(-10 + i * 7, 5 - i * 3, 8, 5, -.6, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    case 'oil':
    case 'keg':
      ctx.fillRect(-13, -16, 26, 32);
      ctx.strokeRect(-13, -16, 26, 32);
      path([[-14, -8], [14, -8]]);
      path([[-14, 9], [14, 9]]);
      if (item.id === 'keg') path([[1, -16], [4, -22], [8, -20]]);
      else {
        ctx.fillStyle = CREAM;
        ctx.font = 'bold 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('O', 0, 6);
      }
      break;
    case 'shot':
      ctx.beginPath();
      ctx.moveTo(-8, -16);
      ctx.lineTo(8, -16);
      ctx.bezierCurveTo(4, -3, 21, 8, 12, 16);
      ctx.lineTo(-12, 16);
      ctx.bezierCurveTo(-21, 8, -4, -3, -8, -16);
      ctx.fill();
      ctx.stroke();
      path([[-8, -10], [8, -10]]);
      break;
    case 'buoy':
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(14, 12);
      ctx.lineTo(-14, 12);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      path([[-17, 15], [17, 15]]);
      path([[-9, 2], [9, 2]]);
      break;
    case 'anvil':
      ctx.beginPath();
      ctx.moveTo(-18, -12);
      ctx.lineTo(18, -12);
      ctx.lineTo(13, -3);
      ctx.lineTo(5, 0);
      ctx.lineTo(5, 10);
      ctx.lineTo(13, 14);
      ctx.lineTo(-12, 14);
      ctx.lineTo(-5, 9);
      ctx.lineTo(-5, 0);
      ctx.lineTo(-15, -4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
  }
  ctx.restore();
}
