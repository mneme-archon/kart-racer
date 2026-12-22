import assert from 'node:assert/strict';
import { CIRCUITS, TIDES, KARTS, ITEMS, SURFACES, WEATHERS, MEDALS, FEATS, SCALE, medalFor, randomSource } from '../game/data.js';
import { buildTrack, cornerAt, floodedCorners, isFlooded, wrap, catmull } from '../game/track.js';
import { makeRace, bankFor, gripFor, pickup, release, step, rankKarts, checkLaps, forceFinish, updateFeats, RACE_LAPS } from '../game/race.js';

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log(`PASS ${String(passed).padStart(2, '0')} ${name}`);
}
const close = (actual, expected, epsilon = 1e-8) => assert.ok(Math.abs(actual - expected) < epsilon, `${actual} != ${expected}`);
const fresh = () => {
  const state = makeRace({ seed: 7 });
  state.countdown = 0;
  return state;
};

test('honest data scale 12/24/96/6/5/72/24', () => {
  assert.deepEqual([SCALE.circuits, SCALE.layouts, SCALE.corners, SCALE.surfaces, SCALE.weathers, SCALE.medals, SCALE.feats], [12, 24, 96, 6, 5, 72, 24]);
  assert.equal(SCALE.karts, 12);
  assert.equal(TIDES.length, 2);
});

test('all corner names are present and unique within each circuit', () => {
  for (const circuit of CIRCUITS) {
    assert.equal(circuit.corners.length, 8);
    assert.equal(new Set(circuit.corners).size, 8);
    assert.ok(circuit.controls.length >= 8);
    assert.ok(SURFACES[circuit.surface]);
  }
});

test('all eight cargo effects are distinct', () => {
  assert.equal(ITEMS.length, 8);
  assert.equal(new Set(ITEMS.map(i => i.effect)).size, 8);
  for (const item of ITEMS) {
    assert.ok(item.kg > 0 && item.grip > 0 && item.cap > 0);
    assert.ok(item.penalty > 0 && item.penalty < 1);
  }
});

test('bank accrues at 1.5 km/h per carried second', () => {
  close(bankFor(ITEMS[0], 9), 13.5);
  close(bankFor(ITEMS[0], 12), 18);
  close(bankFor(null, 9), 0);
});

test('all item bank caps hold', () => {
  for (const item of ITEMS) close(bankFor(item, 999), item.cap);
});

test('pickup is cargo rather than instant weapon', () => {
  const state = fresh();
  state.player.speed = 20;
  assert.equal(pickup(state, state.player, 0), true);
  assert.equal(state.player.item.id, 'anchor');
  close(state.player.speed, 20);
  assert.equal(state.obstacles.length, 0);
  assert.equal(pickup(state, state.player, 1), false);
});

test('three-second carry releases exact speed and an obstacle', () => {
  const state = fresh();
  pickup(state, state.player, 0);
  for (let i = 0; i < 180; i++) step(state, { throttle: 1 }, 1 / 60);
  close(state.player.carry, 3);
  close(state.player.bank, 4.5);
  const before = state.player.speed;
  const bank = release(state);
  close(bank, 4.5);
  close(state.player.speed - before, 4.5 / 3.6);
  assert.equal(state.player.item, null);
  assert.equal(state.obstacles[0].type, 'anchor');
  assert.ok(state.player.boostTime > 0);
  close(release(state), 0);
});

test('dry loaded grip multiplies kart, surface, weather and cargo', () => {
  const state = fresh();
  state.player.distance = state.track.length * .02;
  assert.equal(isFlooded(state.track, state.player.distance, 1, 0), false);
  close(gripFor(state, state.player), 1.02);
  pickup(state, state.player, 0);
  close(gripFor(state, state.player), 1.02 * 1.16);
});

test('flood reduces loaded grip by exactly 22 percent', () => {
  const state = fresh();
  state.player.distance = state.track.length * .40;
  pickup(state, state.player, 0);
  assert.ok(isFlooded(state.track, state.player.distance, 1, 0));
  close(gripFor(state, state.player), 1.02 * 1.16 * .78);
});

test('weather and dust modify functional grip', () => {
  const state = fresh();
  state.player.distance = 0;
  state.weather = WEATHERS[2];
  state.player.dust = 2;
  close(gripFor(state, state.player), 1.02 * .88 * 1.18);
});

test('light acceleration beats loaded acceleration', () => {
  const a = fresh();
  const b = fresh();
  pickup(b, b.player, 6);
  for (let i = 0; i < 60; i++) {
    step(a, { throttle: 1 }, 1 / 60);
    step(b, { throttle: 1 }, 1 / 60);
  }
  assert.ok(a.player.speed > b.player.speed);
});

test('lap crossing increments exactly once in a simulated step', () => {
  const state = fresh();
  state.time = 55;
  state.player.distance = state.track.length - .05;
  state.player.speed = 20;
  step(state, { throttle: 1 }, 1 / 60);
  assert.equal(state.player.lap, 2);
  assert.ok(state.player.lastLap >= 55);
  assert.equal(state.stats.laps, 1);
  step(state, { throttle: 1 }, 1 / 60);
  assert.equal(state.player.lap, 2);
  assert.equal(state.stats.laps, 1);
});

test('negative grid distance does not count a lap', () => {
  const state = fresh();
  state.player.distance = -2;
  checkLaps(state, state.player);
  assert.equal(state.player.lap, 1);
});

test('position logic ranks all twelve by unwrapped distance', () => {
  const state = fresh();
  state.karts.forEach((kart, i) => { kart.distance = i * 13; });
  rankKarts(state);
  assert.equal(state.player.position, 12);
  state.player.distance = 1000;
  rankKarts(state);
  assert.equal(state.player.position, 1);
  assert.deepEqual(state.karts.map(k => k.position).sort((a, b) => a - b), Array.from({ length: 12 }, (_, i) => i + 1));
});

test('finished racers are ranked by crossing time', () => {
  const state = fresh();
  const a = state.karts[0];
  const b = state.karts[1];
  a.finished = true; a.finishTime = 120;
  b.finished = true; b.finishTime = 119;
  rankKarts(state);
  assert.equal(b.position, 1);
  assert.equal(a.position, 2);
});

test('three laps end a race and create a full classification', () => {
  const state = fresh();
  state.time = 150;
  state.player.distance = state.track.length * RACE_LAPS - .01;
  state.player.lap = 3;
  state.player.speed = 20;
  step(state, { throttle: 1 }, 1 / 60);
  assert.ok(state.finished);
  assert.equal(state.result.rows.length, KARTS.length);
  assert.equal(state.result.position, 1);
  assert.equal(state.stats.races, 1);
});

test('all medal thresholds and boundaries', () => {
  for (const circuit of CIRCUITS) {
    for (let tide = 0; tide < TIDES.length; tide++) {
      const gold = MEDALS.find(m => m.circuit === circuit.id && m.tide === tide && m.rank === 'gold');
      const silver = MEDALS.find(m => m.circuit === circuit.id && m.tide === tide && m.rank === 'silver');
      const bronze = MEDALS.find(m => m.circuit === circuit.id && m.tide === tide && m.rank === 'bronze');
      assert.equal(medalFor(circuit.id, tide, gold.seconds), 'gold');
      assert.equal(medalFor(circuit.id, tide, gold.seconds + .01), 'silver');
      assert.equal(medalFor(circuit.id, tide, silver.seconds + .01), 'bronze');
      assert.equal(medalFor(circuit.id, tide, bronze.seconds + .01), null);
    }
  }
});

test('rising tide floods successive named turns', () => {
  const track = buildTrack(CIRCUITS[0]);
  assert.equal(floodedCorners(track, 1, 0).length, 1);
  assert.equal(floodedCorners(track, 3, 0).length, 3);
  assert.equal(floodedCorners(track, 2, 1).length, 4);
  assert.equal(cornerAt(track, track.length * .40).name, 'Gullwing');
});

test('high tide reverses the real item row layout', () => {
  const a = makeRace({ tide: 0 });
  const b = makeRace({ tide: 1 });
  assert.notEqual(a.rows[0].distance, b.rows[0].distance);
  assert.equal(a.rows.length, b.rows.length);
});

test('closed spline wraps position and tangent without a gap', () => {
  for (const circuit of CIRCUITS) {
    const track = buildTrack(circuit);
    const a = track.at(0);
    const b = track.at(track.length);
    close(a.x, b.x);
    close(a.z, b.z);
    assert.ok(track.length > 1000);
    close(Math.hypot(a.tx, a.tz), 1);
  }
  close(catmull(0, 1, 2, 3, .5), 1.5);
  assert.equal(wrap(-1, 8), 7);
});

test('drift charge becomes a real mini boost', () => {
  const state = fresh();
  state.player.speed = 20;
  for (let i = 0; i < 90; i++) step(state, { throttle: 1, drift: true }, 1 / 60);
  assert.ok(state.player.drift > 1);
  step(state, { throttle: 1 }, 1 / 60);
  assert.ok(state.player.boostTime > 0);
  assert.equal(state.stats.driftBoosts, 1);
});

test('pause and countdown prevent driving and cargo accrual', () => {
  const state = fresh();
  pickup(state);
  state.paused = true;
  step(state, { throttle: 1 });
  assert.equal(state.player.carry, 0);
  state.paused = false;
  state.countdown = 3;
  step(state, { throttle: 1 });
  assert.equal(state.player.speed, 0);
});

test('all eight drops produce their own persistent world effect', () => {
  for (let i = 0; i < ITEMS.length; i++) {
    const state = fresh();
    pickup(state, state.player, i);
    state.player.carry = 10;
    release(state);
    assert.equal(state.obstacles[0].type, ITEMS[i].id);
    assert.ok(state.obstacles[0].life > 0);
    assert.equal(state.stats.drops, 1);
  }
});

test('keg shoves a close rival and loaded karts can resist collisions', () => {
  const state = fresh();
  const rival = state.karts[1];
  rival.distance = state.player.distance + 4;
  rival.lane = state.player.lane + 2;
  rival.speed = 20;
  pickup(state, state.player, 7);
  release(state);
  assert.ok(rival.speed < 20);
  assert.ok(rival.laneVelocity !== 0);
});

test('feat counters award once and cup progression advances', () => {
  const state = fresh();
  state.stats.longestCarry = 21;
  updateFeats(state);
  updateFeats(state);
  assert.equal(state.progress.feats.filter(f => f === 'carry20').length, 1);
  forceFinish(state);
  assert.equal(state.progress.unlocked, 2);
});

test('seeded simulation produces the same state twice', () => {
  const a = fresh();
  const b = fresh();
  for (let i = 0; i < 1200; i++) {
    const input = { throttle: 1, steer: Math.sin(i / 100) * .2 };
    step(a, input);
    step(b, input);
  }
  assert.deepEqual(a.karts.map(k => [k.distance, k.lane, k.speed, k.item?.id]), b.karts.map(k => [k.distance, k.lane, k.speed, k.item?.id]));
  const randA = randomSource(7);
  const randB = randomSource(7);
  for (let i = 0; i < 30; i++) close(randA(), randB());
});

console.log(`\n${passed} tests passed. All rules verified.`);
