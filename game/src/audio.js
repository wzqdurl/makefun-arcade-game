// NOVA DRIFT — every sound is synthesized with WebAudio: no audio files,
// no network, nothing but oscillators and filtered noise. The music is a
// tiny step sequencer (bass line + hats) scheduled a little ahead of time.
const MUSIC_BPM = 132;
const STEP_SECONDS = 60 / MUSIC_BPM / 2; // eighth notes
// A minor-key bass riff, one note per eighth step (Hz, 0 = rest).
const BASS_LINE = [55, 0, 55, 65.41, 0, 55, 0, 49, 55, 0, 55, 65.41, 73.42, 0, 65.41, 49];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicOn = false;
    this.nextStep = 0;
    this.stepIndex = 0;
  }

  // Call from a user gesture (click / keypress): browsers only let audio
  // start after one. Safe to call repeatedly; it builds the graph once.
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return true;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : 0.5;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  shoot() {
    this.tone(880, 0.09, 'square', 0.08, 220);
  }

  enemyShoot() {
    this.tone(320, 0.12, 'sawtooth', 0.05, 140);
  }

  kill() {
    this.noise(0.22, 0.22, 2400);
    this.tone(220, 0.18, 'triangle', 0.14, 55);
  }

  hit() {
    this.noise(0.4, 0.3, 1200);
    this.tone(160, 0.35, 'sawtooth', 0.16, 40);
  }

  pickup() {
    this.tone(660, 0.09, 'sine', 0.16);
    setTimeout(() => this.tone(990, 0.14, 'sine', 0.16), 80);
  }

  graze() {
    this.tone(1560, 0.05, 'sine', 0.07);
  }

  waveStart() {
    [440, 554, 659, 880].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 'triangle', 0.12), i * 90));
  }

  waveClear() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.2, 'triangle', 0.12), i * 80));
  }

  gameOver() {
    [392, 330, 262, 196].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.14), i * 160));
  }

  startMusic() {
    if (!this.ctx) return;
    this.musicOn = true;
    this.nextStep = this.ctx.currentTime + 0.05;
    this.stepIndex = 0;
  }

  stopMusic() {
    this.musicOn = false;
  }

  // Called every animation frame: schedules bass + hat steps just ahead.
  update() {
    if (!this.ctx || !this.musicOn || this.muted) return;
    while (this.nextStep < this.ctx.currentTime + 0.12) {
      const freq = BASS_LINE[this.stepIndex % BASS_LINE.length];
      if (freq > 0) this.scheduleBass(freq, this.nextStep);
      if (this.stepIndex % 2 === 1) this.scheduleHat(this.nextStep);
      this.nextStep += STEP_SECONDS;
      this.stepIndex += 1;
    }
  }

  scheduleBass(freq, when) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 320;
    gain.gain.setValueAtTime(0.11, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + STEP_SECONDS * 0.9);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    osc.start(when);
    osc.stop(when + STEP_SECONDS);
  }

  scheduleHat(when) {
    const len = Math.floor(this.ctx.sampleRate * 0.03);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6000;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.05;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(when);
  }
}
