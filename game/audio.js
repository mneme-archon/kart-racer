// All sounds are synthesized locally after the first gesture.
export class HarbourAudio {
  constructor() {
    this.context = null;
    this.master = null;
    this.engine = null;
    this.engineGain = null;
    this.muted = false;
  }

  start() {
    if (this.context) {
      if (this.context.state === 'suspended') this.context.resume();
      return;
    }
    const Audio = window.AudioContext || window.webkitAudioContext;
    if (!Audio) return;
    this.context = new Audio();
    this.master = this.context.createGain();
    this.master.gain.value = this.muted ? 0 : .2;
    this.master.connect(this.context.destination);
    this.engine = this.context.createOscillator();
    this.engine.type = 'sawtooth';
    this.engineGain = this.context.createGain();
    this.engineGain.gain.value = .03;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    this.engine.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.master);
    this.engine.start();
  }

  mute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : .2, this.context.currentTime, .05);
  }

  tone(frequency, duration, type = 'sine', volume = .3, slide = 0, delay = 0) {
    if (!this.context) return;
    const context = this.context;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const start = context.currentTime + delay;
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slide) oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, frequency + slide), start + duration);
    gain.gain.setValueAtTime(.001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + .012);
    gain.gain.exponentialRampToValueAtTime(.001, start + duration);
    oscillator.connect(gain);
    gain.connect(this.master);
    oscillator.start(start);
    oscillator.stop(start + duration + .05);
  }

  noise(duration, volume, cutoff = 1000) {
    if (!this.context) return;
    const context = this.context;
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * duration), context.sampleRate);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < channel.length; i++) channel[i] = (Math.random() * 2 - 1) * (1 - i / channel.length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = context.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    source.start();
  }

  event(kind) {
    switch (kind) {
      case 'pickup':
        this.tone(210, .12, 'triangle', .5, -100);
        this.tone(520, .06, 'square', .10, -250);
        break;
      case 'drop':
        this.tone(100, .25, 'sine', .8, -70);
        this.noise(.16, .3, 500);
        break;
      case 'boost':
        this.noise(.65, .25, 2400);
        this.tone(180, .35, 'triangle', .18, 600);
        break;
      case 'beep':
        this.tone(660, .15, 'sine', .4);
        break;
      case 'hit':
        this.noise(.2, .5, 900);
        this.tone(85, .2, 'triangle', .4, -50);
        break;
      case 'lap':
      case 'feat':
        this.tone(660, .15, 'sine', .25);
        this.tone(880, .25, 'sine', .25, 0, .15);
        break;
      case 'finish':
        [523, 659, 784, 1047, 784, 1047].forEach((frequency, i) => {
          this.tone(frequency, .3, 'triangle', .35, 0, i * .16);
        });
        break;
    }
  }

  update(speed, active) {
    if (!this.context) return;
    const now = this.context.currentTime;
    const gear = Math.floor(speed / 6);
    this.engine.frequency.setTargetAtTime(42 + (speed % 6) * 12 + gear * 8, now, .1);
    this.engineGain.gain.setTargetAtTime(active ? .08 : .001, now, .2);
  }
}
