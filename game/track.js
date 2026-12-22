// Closed Catmull–Rom charts, resampled into distance-addressable ribbons.
import { SURFACES } from './data.js';

export const wrap = (x, n) => ((x % n) + n) % n;
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const lerp = (a, b, t) => a + (b - a) * t;

export function catmull(a, b, c, d, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return .5 * ((2 * b) + (-a + c) * t +
    (2 * a - 5 * b + 4 * c - d) * t2 +
    (-a + 3 * b - 3 * c + d) * t3);
}

export function spline(controls, t) {
  const n = controls.length;
  const f = wrap(t, 1) * n;
  const i = Math.floor(f);
  const u = f - i;
  const a = controls[wrap(i - 1, n)];
  const b = controls[i % n];
  const c = controls[(i + 1) % n];
  const d = controls[(i + 2) % n];
  return {
    x: catmull(a[0], b[0], c[0], d[0], u),
    z: catmull(a[1], b[1], c[1], d[1], u)
  };
}

export function buildTrack(circuit) {
  const samples = [];
  let length = 0;
  let previous = spline(circuit.controls, 0);
  const count = 720;
  for (let i = 0; i <= count; i++) {
    const t = i / count;
    const p = spline(circuit.controls, t);
    if (i) length += Math.hypot(p.x - previous.x, p.z - previous.z);
    const next = spline(circuit.controls, t + .0001);
    const dx = next.x - p.x;
    const dz = next.z - p.z;
    const mag = Math.hypot(dx, dz);
    samples.push({
      ...p,
      distance: length,
      tx: dx / mag,
      tz: dz / mag,
      // Positive lane is camera-right along the forward tangent.
      nx: dz / mag,
      nz: -dx / mag,
      y: Math.sin(t * Math.PI * 4) * 1.2
    });
    previous = p;
  }
  const track = {
    circuit,
    samples,
    length,
    width: circuit.width,
    surface: SURFACES[circuit.surface]
  };
  track.at = (distance, lane = 0) => pointAt(track, distance, lane);
  return track;
}

export function pointAt(track, distance, lane = 0) {
  const s = wrap(distance, track.length);
  const pts = track.samples;
  let lo = 0;
  let hi = pts.length - 1;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (pts[mid].distance < s) lo = mid;
    else hi = mid;
  }
  const a = pts[lo];
  const b = pts[hi];
  const f = (s - a.distance) / Math.max(.0001, b.distance - a.distance);
  const nx = lerp(a.nx, b.nx, f);
  const nz = lerp(a.nz, b.nz, f);
  return {
    x: lerp(a.x, b.x, f) + nx * lane,
    z: lerp(a.z, b.z, f) + nz * lane,
    y: lerp(a.y, b.y, f),
    tx: lerp(a.tx, b.tx, f),
    tz: lerp(a.tz, b.tz, f),
    nx,
    nz,
    progress: s / track.length
  };
}

export function cornerAt(track, distance) {
  const f = wrap(distance, track.length) / track.length;
  const index = Math.floor(f * track.circuit.corners.length);
  return {
    index,
    name: track.circuit.corners[index],
    number: index + 1
  };
}

export function curvatureAt(track, distance) {
  const a = track.at(distance - 6);
  const b = track.at(distance + 6);
  return (a.tx * b.tz - a.tz * b.tx) / 12;
}

export function floodedCorners(track, lap, tide) {
  const count = clamp(lap + tide * 2, 0, track.circuit.corners.length);
  return track.circuit.tideSchedule.slice(0, count);
}

export function isFlooded(track, distance, lap, tide) {
  return floodedCorners(track, lap, tide).includes(cornerAt(track, distance).index);
}

export function itemRows(track, tide) {
  const values = track.circuit.itemRows;
  const fractions = tide ? values.map(v => 1 - v).sort((a, b) => a - b) : values;
  return fractions.map((fraction, row) => ({
    distance: fraction * track.length,
    id: row,
    lanes: [-7, 0, 7]
  }));
}

export function mapPoints(track, x, y, width, height) {
  const xs = track.samples.map(p => p.x);
  const zs = track.samples.map(p => p.z);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minZ = Math.min(...zs);
  const maxZ = Math.max(...zs);
  const scale = Math.min(width / (maxX - minX), height / (maxZ - minZ));
  return {
    point(p) {
      return {
        x: x + width / 2 + (p.x - (minX + maxX) / 2) * scale,
        y: y + height / 2 + (p.z - (minZ + maxZ) / 2) * scale
      };
    },
    points: track.samples.filter((_, i) => i % 6 === 0).map(p => ({
      x: x + width / 2 + (p.x - (minX + maxX) / 2) * scale,
      y: y + height / 2 + (p.z - (minZ + maxZ) / 2) * scale
    }))
  };
}
