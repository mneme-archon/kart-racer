// Simulation is independent of canvas, audio and wall-clock time.
import { CIRCUITS, KARTS, ITEMS, WEATHERS, FEATS, medalFor, randomSource } from './data.js';
import { buildTrack, wrap, clamp, cornerAt, curvatureAt, isFlooded, itemRows } from './track.js';

export const BANK_RATE = 1.5;
export const LIGHT_ACCEL = .12;
export const RACE_LAPS = 3;

const PERSONALITIES = {
  patient: { pace: 1, carry: 1, overtake: 1 },
  bold: { pace: 1.035, carry: .65, overtake: 1.3 },
  keeper: { pace: .985, carry: 1.4, overtake: .8 },
  hunter: { pace: 1.015, carry: .85, overtake: 1.15 }
};

export function bankFor(item, seconds) {
  return item ? Math.min(item.cap, Math.max(0, seconds) * BANK_RATE) : 0;
}

export function gripFor(state, kart) {
  const wet = isFlooded(state.track, kart.distance, kart.lap, state.tide);
  const weightGrip = kart.item ? 1 + kart.item.grip : 1;
  const dustGrip = kart.dust > 0 ? 1.18 : 1;
  return state.track.surface.grip * state.weather.grip * kart.spec.grip *
    weightGrip * (wet ? .78 : 1) * dustGrip;
}

export function freshProgress() {
  return { medals: {}, counters: {}, feats: [], unlocked: 1, best: {} };
}

export function loadProgress() {
  try {
    const stored = JSON.parse(localStorage.getItem('ballast-gp-v1'));
    return { ...freshProgress(), ...stored };
  } catch {
    return freshProgress();
  }
}

export function saveProgress(progress) {
  try {
    localStorage.setItem('ballast-gp-v1', JSON.stringify(progress));
  } catch {
    // Private browsing may disallow persistence; racing still works.
  }
}

export function makeRace(options = {}) {
  const circuit = CIRCUITS[options.circuit || 0];
  const track = buildTrack(circuit);
  const rng = randomSource(options.seed || 7);
  const selected = options.kart || 0;
  const weatherIndex = options.weather === 'random' ? Math.floor(rng() * WEATHERS.length) : (options.weather || 0);
  const order = [selected, ...KARTS.map((_, i) => i).filter(i => i !== selected)];
  const karts = order.map((specIndex, i) => ({
    id: i,
    specIndex,
    spec: KARTS[specIndex],
    distance: -Math.floor(i / 2) * 8 - 10,
    lane: i % 2 ? 4 : -4,
    laneVelocity: 0,
    desiredLane: i % 2 ? 4 : -4,
    speed: 0,
    lap: 1,
    lapStart: 0,
    lastLap: 0,
    bestLap: Infinity,
    item: null,
    carry: 0,
    bank: 0,
    boost: 0,
    boostTime: 0,
    spin: 0,
    bounce: 0,
    dust: 0,
    tow: 0,
    drift: 0,
    drifting: false,
    finished: false,
    finishTime: null,
    position: i + 1,
    lastCorner: 0,
    heldCorner: null,
    rowCooldowns: {},
    aiThink: rng(),
    aiDropAfter: 6 + rng() * 15,
    wheel: 0
  }));
  return {
    track,
    circuit: circuit.id,
    tide: options.tide || 0,
    weatherIndex,
    weather: WEATHERS[weatherIndex],
    rng,
    karts,
    player: karts[0],
    rows: itemRows(track, options.tide || 0),
    obstacles: [],
    particles: [],
    events: [],
    countdown: 3.5,
    time: 0,
    paused: false,
    finished: false,
    result: null,
    banner: 'THE QUAY IS YOURS. HOLD FAST.',
    bannerTime: 3,
    lastDecision: 'Carry through the corner. Drop on the straight.',
    stats: { drops: 0, pickups: 0, longestCarry: 0, bestBank: 0, driftBoosts: 0, laps: 0, wins: 0, races: 0, wetSeconds: 0, topSpeed: 0, dusts: 0, heldCorners: 0 },
    progress: options.progress || freshProgress(),
    camera: 0,
    seed: options.seed || 7
  };
}

export function emit(state, kind, kart = state.player) {
  state.events.push({ kind, id: kart.id });
}

export function pickup(state, kart = state.player, itemIndex) {
  if (kart.item || kart.finished) return false;
  const index = itemIndex === undefined ? Math.floor(state.rng() * ITEMS.length) : itemIndex;
  kart.item = ITEMS[wrap(index, ITEMS.length)];
  kart.carry = 0;
  kart.bank = 0;
  kart.heldCorner = cornerAt(state.track, kart.distance).index;
  if (kart.id === 0) {
    state.stats.pickups++;
    state.banner = `${kart.item.name.toUpperCase()} ABOARD · ${kart.item.kg} KG · HOLD FOR GRIP`;
    state.bannerTime = 2.5;
  }
  emit(state, 'pickup', kart);
  return true;
}

export function release(state, kart = state.player) {
  if (!kart.item) return 0;
  const item = kart.item;
  const bank = bankFor(item, kart.carry);
  const held = kart.carry;
  kart.bank = bank;
  kart.speed += bank / 3.6;
  kart.boost = bank;
  kart.boostTime = 2.2;
  const obstacle = {
    id: `${kart.id}-${state.time}`,
    type: item.id,
    item,
    owner: kart.id,
    distance: kart.distance - 5,
    lane: kart.lane,
    life: item.id === 'keg' ? 1.2 : 18,
    speed: item.id === 'ball' ? kart.speed + 12 : 0,
    hit: new Set(),
    radius: item.id === 'oil' || item.id === 'shot' ? 4 : 2.5
  };
  state.obstacles.push(obstacle);
  if (item.id === 'keg') {
    for (const rival of state.karts) {
      if (rival.id === kart.id) continue;
      const ds = Math.abs(rival.distance - kart.distance);
      if (ds < 18 && Math.abs(rival.lane - kart.lane) < 10) {
        rival.speed *= .65;
        rival.laneVelocity += Math.sign(rival.lane - kart.lane || 1) * 12;
        rival.spin = .5;
      }
    }
  }
  if (kart.id === 0) {
    state.stats.drops++;
    state.stats.bestBank = Math.max(state.stats.bestBank, bank);
    if (item.id === 'shot') state.stats.dusts++;
    state.lastDecision = `DROPPED AT ${held.toFixed(0)}s · BANK +${bank.toFixed(0)} KM/H · NOW LIGHT +${LIGHT_ACCEL * 100}% ACCEL`;
    state.banner = state.lastDecision;
    state.bannerTime = 4;
  }
  kart.item = null;
  kart.carry = 0;
  emit(state, 'drop', kart);
  emit(state, 'boost', kart);
  return bank;
}

function advanceCargo(state, kart, dt) {
  if (!kart.item) return;
  kart.carry += dt;
  kart.bank = bankFor(kart.item, kart.carry);
  if (kart.id === 0) state.stats.longestCarry = Math.max(state.stats.longestCarry, kart.carry);
}

function aiInput(state, kart, dt) {
  kart.aiThink -= dt;
  const profile = PERSONALITIES[kart.spec.personality];
  const curve = Math.abs(curvatureAt(state.track, kart.distance + 25));
  const leader = state.karts.reduce((a, b) => a.distance > b.distance ? a : b);
  const catchup = clamp((leader.distance - kart.distance) / 500, 0, .10);
  const targetSpeed = (26 + catchup * 26) * kart.spec.speed * profile.pace * (curve > .012 ? .84 : 1);
  if (kart.aiThink <= 0) {
    kart.aiThink = .8 + state.rng() * .8;
    const nearest = state.karts.find(other => other !== kart &&
      other.distance > kart.distance && other.distance - kart.distance < 20 * profile.overtake &&
      Math.abs(other.lane - kart.lane) < 4);
    if (nearest) kart.desiredLane = clamp(-Math.sign(nearest.lane || 1) * (4 + state.rng() * 3), -8, 8);
    else if (state.rng() < .25) kart.desiredLane = (state.rng() - .5) * 15;
    if (!kart.item && !nearest) {
      const at = wrap(kart.distance, state.track.length);
      const row = state.rows.find(row => row.distance > at && row.distance - at < 65);
      if (row) kart.desiredLane = row.lanes.reduce((a, b) => Math.abs(a - kart.lane) < Math.abs(b - kart.lane) ? a : b);
    }
    if (kart.item && kart.carry > kart.aiDropAfter * profile.carry && curve < .01) release(state, kart);
  }
  return {
    throttle: kart.speed < targetSpeed ? 1 : .15,
    brake: kart.speed > targetSpeed + 2,
    steer: clamp((kart.desiredLane - kart.lane) * .25, -1, 1),
    drift: curve > .013 && kart.speed > 18
  };
}

function driveKart(state, kart, input, dt) {
  if (kart.finished) {
    kart.speed *= Math.pow(.8, dt);
    return;
  }
  advanceCargo(state, kart, dt);
  kart.boostTime = Math.max(0, kart.boostTime - dt);
  kart.spin = Math.max(0, kart.spin - dt);
  kart.bounce = Math.max(0, kart.bounce - dt);
  kart.dust = Math.max(0, kart.dust - dt);
  kart.tow = Math.max(0, kart.tow - dt);
  const loaded = !!kart.item;
  const grip = gripFor(state, kart);
  const massFactor = Math.pow(86 / kart.spec.weight, .15);
  const acceleration = 8.5 * state.track.surface.accel * massFactor *
    (loaded ? 1 - kart.item.penalty : 1 + LIGHT_ACCEL);
  let force = acceleration * (input.throttle || 0);
  force -= .0095 * kart.speed * kart.speed / (kart.spec.speed * kart.spec.speed);
  force -= input.brake ? 15 : 0;
  if (kart.tow > 0) force -= 4;
  if (kart.spin > 0) force -= 10;
  if (kart.boostTime > 0) force += 3;
  kart.speed = clamp(kart.speed + force * dt, 0, 38 * kart.spec.speed + (kart.boostTime > 0 ? 8 : 0));
  kart.drifting = !!input.drift && kart.speed > 10;
  const oldDrift = kart.drift;
  if (kart.drifting) {
    kart.drift = Math.min(3, kart.drift + dt);
    kart.speed *= Math.pow(.98, dt);
  } else if (oldDrift > .65) {
    const amount = Math.min(12, oldDrift * 4);
    kart.speed += amount / 3.6;
    kart.boostTime = 1.1;
    kart.boost = amount;
    kart.drift = 0;
    if (kart.id === 0) {
      state.stats.driftBoosts++;
      state.banner = `DRIFT RELEASE · +${amount.toFixed(0)} KM/H MINI-BOOST`;
      state.bannerTime = 2;
    }
    emit(state, 'boost', kart);
  } else kart.drift = 0;
  const curve = curvatureAt(state.track, kart.distance);
  const steer = input.steer || 0;
  const stability = loaded ? .78 : 1.15;
  const driftWidth = kart.drifting ? (loaded ? 1.25 : 1.45) : 1;
  const outward = curve * kart.speed * kart.speed * .11 / grip;
  const targetVelocity = steer * (4 + kart.speed * .22) * stability * driftWidth + outward;
  kart.laneVelocity += (targetVelocity - kart.laneVelocity) * Math.min(1, dt * 5 * grip);
  kart.lane += kart.laneVelocity * dt;
  kart.lane += state.weather.wind * Math.sin(state.time * .7) * dt;
  const edge = state.track.width / 2 - 1.2;
  if (Math.abs(kart.lane) > edge) {
    kart.lane = clamp(kart.lane, -edge - 2, edge + 2);
    kart.speed *= Math.pow(.5, dt);
    kart.laneVelocity *= .7;
  }
  kart.distance += kart.speed * dt;
  kart.wheel += kart.speed * dt * 2;
  checkLaps(state, kart);
  const corner = cornerAt(state.track, kart.distance);
  if (corner.index !== kart.lastCorner) {
    if (kart.item && kart.carry > 2 && kart.id === 0) {
      state.stats.heldCorners++;
      state.banner = `KEPT THE ${kart.item.name.toUpperCase()} THROUGH T${kart.lastCorner + 1} ${state.track.circuit.corners[kart.lastCorner].toUpperCase()} · GRIP HELD · BANK +${kart.bank.toFixed(0)} KM/H`;
      state.bannerTime = 4;
    }
    kart.lastCorner = corner.index;
  }
  checkRows(state, kart);
  checkObstacles(state, kart);
  if (kart.id === 0) {
    state.stats.topSpeed = Math.max(state.stats.topSpeed, kart.speed * 3.6);
    if (isFlooded(state.track, kart.distance, kart.lap, state.tide)) state.stats.wetSeconds += dt;
  }
}

export function checkLaps(state, kart) {
  const completed = Math.max(0, Math.floor(kart.distance / state.track.length));
  const lap = Math.min(RACE_LAPS, completed + 1);
  if (lap > kart.lap) {
    kart.lastLap = state.time - kart.lapStart;
    kart.bestLap = Math.min(kart.bestLap, kart.lastLap);
    kart.lapStart = state.time;
    if (kart.id === 0) {
      state.stats.laps += lap - kart.lap;
      state.banner = `LAP ${lap} · THE TIDE IS RISING`;
      state.bannerTime = 3;
      emit(state, 'lap', kart);
    }
    kart.lap = lap;
  }
  if (completed >= RACE_LAPS && !kart.finished) {
    kart.lastLap = state.time - kart.lapStart;
    kart.bestLap = Math.min(kart.bestLap, kart.lastLap);
    kart.finished = true;
    kart.finishTime = state.time;
    if (kart.id === 0) finishRace(state);
  }
}

function checkRows(state, kart) {
  if (kart.item || kart.finished) return;
  const at = wrap(kart.distance, state.track.length);
  for (const row of state.rows) {
    const key = `${kart.lap}-${row.id}`;
    if (kart.rowCooldowns[key]) continue;
    if (Math.abs(at - row.distance) < 3 && row.lanes.some(lane => Math.abs(lane - kart.lane) < 3)) {
      kart.rowCooldowns[key] = true;
      pickup(state, kart);
      break;
    }
  }
}

function checkObstacles(state, kart) {
  if (kart.finished) return;
  for (const obstacle of state.obstacles) {
    if (obstacle.owner === kart.id || obstacle.hit.has(kart.id)) continue;
    const difference = wrap(kart.distance - obstacle.distance + state.track.length / 2, state.track.length) - state.track.length / 2;
    if (Math.abs(difference) > obstacle.radius + 1 || Math.abs(kart.lane - obstacle.lane) > obstacle.radius) continue;
    obstacle.hit.add(kart.id);
    const stability = kart.item ? .70 : 1;
    switch (obstacle.type) {
      case 'anchor':
        kart.speed *= 1 - .6 * stability;
        kart.spin = .8 * stability;
        break;
      case 'anvil':
        kart.speed = kart.item ? 3 : 0;
        kart.spin = 1.1;
        break;
      case 'oil':
        kart.laneVelocity += (state.rng() - .5) * 22 * stability;
        kart.spin = 1.3 * stability;
        break;
      case 'keg':
        kart.speed *= .65;
        kart.laneVelocity += 10 * stability;
        break;
      case 'buoy':
        kart.bounce = .85;
        kart.speed += 4;
        break;
      case 'chain':
        kart.tow = 3;
        kart.speed *= .8;
        break;
      case 'ball':
        kart.speed *= .55;
        kart.spin = .8;
        break;
      case 'shot':
        kart.dust = 5;
        break;
    }
    emit(state, 'hit', kart);
  }
}

export function rankKarts(state) {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished !== b.finished) return a.finished ? -1 : 1;
    return b.distance - a.distance;
  });
  sorted.forEach((kart, i) => { kart.position = i + 1; });
  return sorted;
}

function collideKarts(state, dt) {
  for (let i = 0; i < state.karts.length; i++) {
    for (let j = i + 1; j < state.karts.length; j++) {
      const a = state.karts[i];
      const b = state.karts[j];
      if (a.finished || b.finished) continue;
      if (Math.abs(a.distance - b.distance) < 4.5 && Math.abs(a.lane - b.lane) < 2.6) {
        const side = Math.sign(a.lane - b.lane || 1);
        const massA = a.spec.weight + (a.item?.kg || 0);
        const massB = b.spec.weight + (b.item?.kg || 0);
        a.laneVelocity += side * dt * 5 * massB / massA;
        b.laneVelocity -= side * dt * 5 * massA / massB;
        if (a.distance < b.distance) a.speed *= Math.pow(.7, dt);
        else b.speed *= Math.pow(.7, dt);
      }
    }
  }
}

function advanceObstacles(state, dt) {
  for (const obstacle of state.obstacles) {
    obstacle.life -= dt;
    obstacle.distance += obstacle.speed * dt;
  }
  state.obstacles = state.obstacles.filter(o => o.life > 0);
}

export function step(state, input = {}, dt = 1 / 60) {
  if (state.paused || state.finished) return;
  dt = clamp(dt, 0, .05);
  state.bannerTime = Math.max(0, state.bannerTime - dt);
  if (state.countdown > 0) {
    const previous = Math.ceil(state.countdown);
    state.countdown -= dt;
    if (Math.ceil(state.countdown) !== previous) emit(state, 'beep');
    return;
  }
  state.time += dt;
  if (input.drop) release(state);
  for (const kart of state.karts) {
    driveKart(state, kart, kart.id === 0 ? input : aiInput(state, kart, dt), dt);
  }
  collideKarts(state, dt);
  advanceObstacles(state, dt);
  rankKarts(state);
  if (Math.floor(state.time * 2) !== Math.floor((state.time - dt) * 2)) updateFeats(state);
}

export function updateFeats(state) {
  const counters = state.progress.counters;
  for (const feat of FEATS) {
    const current = state.stats[feat.metric] || 0;
    const previous = counters[feat.metric] || 0;
    const total = ['longestCarry', 'bestBank', 'topSpeed'].includes(feat.metric) ? Math.max(current, previous) : current + previous;
    if (total >= feat.target && !state.progress.feats.includes(feat.id)) {
      state.progress.feats.push(feat.id);
      emit(state, 'feat');
    }
  }
}

function finishTheField(state) {
  // Fast-forward the actual AI, cargo and hazards, not invented finishing times.
  // The player's clock remains frozen at their crossing; rival clocks keep running.
  const crossingTime = state.time;
  const dt = 1 / 30;
  let remaining = state.karts.filter(k => !k.finished);
  while (remaining.length) {
    state.time += dt;
    for (const kart of remaining) driveKart(state, kart, aiInput(state, kart, dt), dt);
    collideKarts(state, dt);
    advanceObstacles(state, dt);
    remaining = remaining.filter(k => !k.finished);
  }
  state.time = crossingTime;
}

export function finishRace(state) {
  if (state.finished) return;
  state.finished = true;
  const player = state.player;
  player.finished = true;
  player.finishTime = player.finishTime ?? state.time;
  finishTheField(state);
  rankKarts(state);
  const position = player.position;
  const medal = medalFor(state.circuit, state.tide, state.time);
  state.stats.races++;
  state.stats.laps++;
  if (position === 1) state.stats.wins++;
  updateFeats(state);
  const key = `${state.circuit}-${state.tide}`;
  const oldTime = state.progress.best[key] || Infinity;
  if (state.time < oldTime) {
    state.progress.best[key] = state.time;
    if (medal) state.progress.medals[key] = medal;
  }
  state.progress.unlocked = Math.max(state.progress.unlocked, Math.min(CIRCUITS.length, state.circuit + 2));
  for (const [metric, value] of Object.entries(state.stats)) {
    const previous = state.progress.counters[metric] || 0;
    state.progress.counters[metric] = ['longestCarry', 'bestBank', 'topSpeed'].includes(metric) ? Math.max(previous, value) : previous + value;
  }
  state.result = {
    position,
    medal,
    time: state.time,
    rows: rankKarts(state).map(kart => ({
      name: kart.spec.name,
      color: kart.spec.color,
      player: kart.id === 0,
      time: kart.finishTime
    }))
  };
  saveProgress(state.progress);
  emit(state, 'finish');
}

export function forceFinish(state) {
  state.countdown = 0;
  state.time = Math.max(state.time, state.track.circuit.par - 3);
  state.player.distance = state.track.length * RACE_LAPS + 1;
  state.player.finished = true;
  state.player.finishTime = state.time;
  rankKarts(state);
  finishRace(state);
}

export function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '—';
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${(seconds % 60).toFixed(2).padStart(5, '0')}`;
}
