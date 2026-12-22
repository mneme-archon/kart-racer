// Boot, input, deterministic photographic staging and the test handle.
import { CIRCUITS, WEATHERS, TITLE, SCALE, ITEMS, randomSource } from './data.js';
import { makeRace, step, pickup, release, forceFinish, rankKarts, loadProgress } from './race.js';
import { HarbourView } from './camera.js';
import { RaceHUD } from './ceremonies.js';
import { HarbourAudio } from './audio.js';

const canvas = document.querySelector('canvas');
const renderer = new HarbourView(canvas);
const audio = new HarbourAudio();
const query = new URLSearchParams(location.search);
const seed = Number(query.get('seed')) || 7;
const shot = query.get('shot') || '';
const settings = { circuit: 0, tide: 0, weather: 0, kart: 0, seed, randomWeather: false };
const keys = new Set();
let screen = 'title';
let state = makeRace({ ...settings, progress: loadProgress() });
let staged = !!shot;
let renderTime = 0;
let previousTime = 0;
let accumulator = 0;

document.title = TITLE;

function start(options = {}) {
  Object.assign(settings, options);
  const progress = state.progress;
  const seededRandom = settings.randomWeather || settings.weather === 'random';
  const weather = seededRandom ? Math.floor(randomSource(seed + settings.circuit * 71)() * WEATHERS.length) : settings.weather;
  state = makeRace({ ...settings, weather, progress });
  screen = 'race';
  staged = false;
  accumulator = 0;
  return state;
}

function switchScreen(next) {
  screen = next;
  if (next === 'race') staged = false;
}

const actions = {
  start,
  screen: switchScreen,
  circuit(index) { settings.circuit = index; },
  kart(index) { settings.kart = index; },
  tide() { settings.tide = 1 - settings.tide; },
  weather() {
    settings.randomWeather = false;
    settings.weather = ((Number(settings.weather) || 0) + 1) % WEATHERS.length;
  },
  randomWeather() { settings.randomWeather = !settings.randomWeather; },
  next() {
    settings.circuit = (settings.circuit + 1) % CIRCUITS.length;
    start();
  }
};
const hud = new RaceHUD(canvas, actions);

function sizeCanvas() {
  const ratio = 1280 / 800;
  let width = window.innerWidth;
  let height = window.innerHeight;
  if (width / height > ratio) width = height * ratio;
  else height = width / ratio;
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;
  renderer.resize(1280, 800);
}

function inputState() {
  return {
    throttle: keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0,
    brake: keys.has('ArrowDown') || keys.has('KeyS'),
    steer: (keys.has('ArrowRight') || keys.has('KeyD') ? 1 : 0) -
      (keys.has('ArrowLeft') || keys.has('KeyA') ? 1 : 0),
    drift: keys.has('ShiftLeft') || keys.has('ShiftRight')
  };
}

window.addEventListener('keydown', event => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(event.code)) event.preventDefault();
  audio.start();
  if (event.repeat) return;
  keys.add(event.code);
  if (event.code === 'Enter') {
    if (screen !== 'race') start();
    else if (state.paused) state.paused = false;
  }
  if (event.code === 'Space' && screen === 'race') {
    staged = false;
    release(state);
  }
  if (event.code === 'KeyC') state.camera = (state.camera + 1) % 3;
  if (event.code === 'KeyP' && screen === 'race') {
    staged = false;
    state.paused = !state.paused;
  }
  if (event.code === 'KeyM') audio.mute();
  if (event.code === 'KeyR') start();
  if (event.code === 'Escape') switchScreen(screen === 'race' ? 'title' : 'race');
});
window.addEventListener('keyup', event => keys.delete(event.code));
window.addEventListener('blur', () => {
  keys.clear();
  if (screen === 'race' && !staged) state.paused = true;
});
window.addEventListener('resize', sizeCanvas);

function pointer(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * 1280,
    y: (event.clientY - rect.top) / rect.height * 800
  };
}
canvas.addEventListener('pointermove', event => {
  hud.hover = pointer(event);
  const hit = hud.buttons.some(b => hud.hover.x >= b.x && hud.hover.x <= b.x + b.w && hud.hover.y >= b.y && hud.hover.y <= b.y + b.h);
  canvas.style.cursor = hit ? 'pointer' : 'default';
});
canvas.addEventListener('pointerdown', event => {
  audio.start();
  const p = pointer(event);
  hud.click(p.x, p.y);
});

function stagePlay() {
  screen = 'race';
  state = makeRace({ ...settings, tide: 1, progress: state.progress });
  state.countdown = 0;
  state.time = 81.4;
  const base = state.track.length * 1.38;
  const distances = [0, 31, 17, 8, -8, -17, -28, -42, -60, -77, -97, -113];
  const lanes = [-1, -5, 5, -6, 5, -5, 2, 6, -6, 0, 5, -4];
  state.karts.forEach((kart, i) => {
    kart.distance = base + distances[i];
    kart.lane = lanes[i];
    kart.speed = 25.3 + i * .03;
    kart.lap = 2;
    kart.lapStart = 55.1;
    kart.lastLap = 55.1;
    kart.bestLap = 55.1;
    if (i && i % 3 === 1) {
      pickup(state, kart, (i + 1) % ITEMS.length);
      kart.carry = 6;
      kart.bank = 9;
    }
  });
  pickup(state, state.player, 0);
  state.player.carry = 9;
  state.player.bank = 13.5;
  state.player.lastCorner = 3;
  state.banner = 'KEPT THE ANCHOR THROUGH T4 GULLWING · GRIP HELD · BANK +14 KM/H';
  state.bannerTime = 999;
  state.stats.heldCorners = 4;
  state.stats.longestCarry = 9;
  state.rows = [{ id: 90, distance: (base + 64) % state.track.length, lanes: [-7, 0, 7] }, ...state.rows];
  rankKarts(state);
}

function stageGrid() {
  screen = 'race';
  state = makeRace({ ...settings, progress: state.progress });
  state.player.distance = -48;
  state.player.lane = -4;
  state.karts.forEach((kart, i) => {
    if (!i) return;
    kart.distance = -8 - Math.floor((i - 1) / 2) * 8;
    kart.lane = i % 2 ? 4 : -4;
  });
  state.countdown = 3;
  rankKarts(state);
}

function stageFinish() {
  screen = 'results';
  state = makeRace({ ...settings, progress: state.progress });
  state.countdown = 0;
  state.time = state.track.circuit.par - 3.8;
  state.karts.forEach((kart, i) => {
    kart.distance = state.track.length * 3 - 1 - i * 14;
    kart.speed = 28;
    kart.lap = 3;
    kart.lane = (i % 3 - 1) * 5;
  });
  state.player.distance += 3;
  state.player.boostTime = 1.4;
  state.player.boost = 27;
  state.stats.bestBank = 27;
  state.stats.drops = 6;
  state.stats.heldCorners = 11;
  state.stats.longestCarry = 20;
  state.lastDecision = 'DROPPED AT 18s · BANK +27 KM/H · HELD FOR THE LAST BEND, FLEW HOME.';
  forceFinish(state);
  // Restore the single crossing instant after simulating the field's result times.
  state.player.distance = state.track.length * 3 - 1;
  state.player.lane = 2;
  state.karts.slice(1).forEach((kart, i) => {
    kart.distance = state.player.distance - 14 - i * 13;
    kart.speed = 27;
  });
  state.bannerTime = 0;
}

if (shot === 'play') stagePlay();
if (shot === 'grid') stageGrid();
if (shot === 'atlas') screen = 'atlas';
if (shot === 'finish') stageFinish();

window.ballast = {
  get state() { return state; },
  get screen() { return screen; },
  get settings() { return { ...settings }; },
  scale: SCALE,
  startRace: start,
  pickup(index = 0) { return pickup(state, state.player, index); },
  drop() { return release(state); },
  forceFinish() { forceFinish(state); screen = 'results'; },
  screenSwitch: switchScreen,
  step(seconds = 1, input = { throttle: 1 }) {
    staged = false;
    state.paused = false;
    const frames = Math.ceil(seconds * 60);
    for (let i = 0; i < frames; i++) step(state, input, seconds / frames);
    if (state.finished) screen = 'results';
    return { speed: state.player.speed, carry: state.player.carry, lap: state.player.lap };
  },
  setDistance(distance) { state.player.distance = distance; },
  skipCountdown() { state.countdown = 0; },
  stage: stagePlay,
  freeze(value = true) { staged = value; },
  render() { renderFrame(); }
};

function renderFrame() {
  renderer.draw(state, staged ? 4.5 : renderTime);
  hud.draw(screen, state, settings, staged ? shot : '');
}

function frame(timestamp) {
  const delta = Math.min(.10, (timestamp - (previousTime || timestamp)) / 1000);
  previousTime = timestamp;
  renderTime += delta;
  if (!staged && screen === 'race') {
    accumulator += delta;
    while (accumulator >= 1 / 60) {
      step(state, inputState(), 1 / 60);
      accumulator -= 1 / 60;
    }
    if (state.finished) screen = 'results';
  }
  for (const event of state.events.splice(0)) {
    if (event.id === 0 || ['beep', 'finish'].includes(event.kind)) audio.event(event.kind);
  }
  audio.update(state.player.speed, screen === 'race' && !state.paused && !staged);
  renderFrame();
  requestAnimationFrame(frame);
}

sizeCanvas();
requestAnimationFrame(frame);
