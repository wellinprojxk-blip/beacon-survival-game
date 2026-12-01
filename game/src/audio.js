// audio.js — every sound is synthesised here with the Web Audio API: no files, no network. Wind is
// filtered noise, fire is a wandering band of crackles, hits are a noise slap over a low thump,
// pickups are short bright blips, and the island howls at night when it thinks nobody listens.

export class Synth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.windGain = null;
    this.fireGain = null;
    this.fireFilter = null;
    this.started = false;
    this.muted = false;
    this.crackleTimer = 0;
    this.howlTimer = 9;
    this.noiseBuffer = null;
    this.level = { fire: 0, rain: 0, night: 0 };
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const AudioCtor = typeof window !== 'undefined' ? window.AudioContext ?? window.webkitAudioContext : null;
    if (!AudioCtor) return null;
    try {
      this.ctx = new AudioCtor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.makeNoise(2.2);
      this.startWind();
      this.startFire();
      this.started = true;
    } catch {
      this.ctx = null;
    }
    return this.ctx;
  }

  makeNoise(seconds) {
    const ctx = this.ctx;
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < data.length; i += 1) {
      const white = Math.random() * 2 - 1;
      last = last * 0.95 + white * 0.05;
      data[i] = last * 2.4;
    }
    return buffer;
  }

  startWind() {
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.45;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.055;
    source.connect(filter);
    filter.connect(this.windGain);
    this.windGain.connect(this.master);
    source.start();
  }

  startFire() {
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    source.loop = true;
    source.playbackRate.value = 1.3;
    this.fireFilter = ctx.createBiquadFilter();
    this.fireFilter.type = 'lowpass';
    this.fireFilter.frequency.value = 780;
    this.fireGain = ctx.createGain();
    this.fireGain.gain.value = 0;
    source.connect(this.fireFilter);
    this.fireFilter.connect(this.fireGain);
    this.fireGain.connect(this.master);
    source.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) {
      this.master.gain.setTargetAtTime(muted ? 0 : 0.5, this.ctx.currentTime, 0.05);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  noiseBurst(duration, frequency, gain, type = 'lowpass') {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const source = ctx.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    const envelope = ctx.createGain();
    const now = ctx.currentTime;
    envelope.gain.setValueAtTime(gain, now);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(envelope);
    envelope.connect(this.master);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  tone({ type = 'sine', from = 440, to = from, duration = 0.15, gain = 0.08, delay = 0, vibrato = 0 }) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime + delay;
    const oscillator = ctx.createOscillator();
    const envelope = ctx.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(Math.max(20, from), now);
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), now + duration);
    if (vibrato > 0) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.value = 5.5;
      lfoGain.gain.value = vibrato;
      lfo.connect(lfoGain);
      lfoGain.connect(oscillator.frequency);
      lfo.start(now);
      lfo.stop(now + duration + 0.05);
    }
    envelope.gain.setValueAtTime(0.0001, now);
    envelope.gain.exponentialRampToValueAtTime(gain, now + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    oscillator.connect(envelope);
    envelope.connect(this.master);
    oscillator.start(now);
    oscillator.stop(now + duration + 0.05);
  }

  play(name) {
    if (!this.ctx || this.muted) return;
    switch (name) {
      case 'pickup':
        this.tone({ type: 'triangle', from: 620, to: 940, duration: 0.12, gain: 0.07 });
        this.tone({ type: 'triangle', from: 940, to: 1240, duration: 0.09, gain: 0.045, delay: 0.07 });
        break;
      case 'craft':
        this.tone({ type: 'triangle', from: 392, to: 523, duration: 0.16, gain: 0.07 });
        this.tone({ type: 'triangle', from: 523, to: 784, duration: 0.24, gain: 0.06, delay: 0.12 });
        break;
      case 'hit':
        this.noiseBurst(0.13, 1600, 0.14, 'bandpass');
        this.tone({ type: 'sine', from: 130, to: 62, duration: 0.16, gain: 0.1 });
        break;
      case 'hurt':
        this.noiseBurst(0.24, 520, 0.16);
        this.tone({ type: 'sawtooth', from: 200, to: 90, duration: 0.22, gain: 0.07 });
        break;
      case 'stoke':
        this.noiseBurst(0.42, 900, 0.1, 'bandpass');
        this.tone({ type: 'sine', from: 90, to: 150, duration: 0.3, gain: 0.05 });
        break;
      case 'eat':
        this.tone({ type: 'square', from: 240, to: 180, duration: 0.09, gain: 0.03 });
        this.tone({ type: 'square', from: 210, to: 160, duration: 0.1, gain: 0.025, delay: 0.1 });
        break;
      case 'howl':
        this.tone({ type: 'sine', from: 320, to: 196, duration: 1.5, gain: 0.035, vibrato: 8 });
        this.tone({ type: 'sine', from: 316, to: 190, duration: 1.4, gain: 0.02, delay: 0.1, vibrato: 6 });
        break;
      case 'death':
        this.noiseBurst(0.3, 1200, 0.12, 'bandpass');
        this.tone({ type: 'sine', from: 420, to: 90, duration: 0.32, gain: 0.05 });
        break;
      case 'thunder':
        this.noiseBurst(1.7, 150, 0.2);
        this.tone({ type: 'sine', from: 52, to: 32, duration: 1.5, gain: 0.09 });
        break;
      case 'fish':
        this.noiseBurst(0.2, 2200, 0.07, 'bandpass');
        this.tone({ type: 'sine', from: 700, to: 950, duration: 0.3, gain: 0.03 });
        break;
      case 'deny':
        this.tone({ type: 'square', from: 170, to: 120, duration: 0.1, gain: 0.035 });
        break;
      case 'place':
        this.tone({ type: 'sine', from: 110, to: 70, duration: 0.18, gain: 0.08 });
        break;
      case 'win':
        this.tone({ type: 'triangle', from: 392, to: 523, duration: 0.4, gain: 0.07 });
        this.tone({ type: 'triangle', from: 523, to: 659, duration: 0.5, gain: 0.06, delay: 0.22 });
        this.tone({ type: 'triangle', from: 659, to: 784, duration: 0.8, gain: 0.05, delay: 0.44 });
        break;
      default:
        break;
    }
  }

  /** Wind follows the weather, fire follows the flames, and the howls keep their own time. */
  update(dt, { rain = 0, fire = 0, night = false } = {}) {
    if (!this.ctx) return;
    this.level = { rain, fire, night };
    const now = this.ctx.currentTime;
    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(0.04 + rain * 0.1, now, 0.5);
    }
    if (this.fireGain) {
      this.fireGain.gain.setTargetAtTime(fire * 0.09, now, 0.4);
    }
    if (this.fireFilter) {
      this.fireFilter.frequency.setTargetAtTime(620 + fire * 420 + Math.random() * 120, now, 0.2);
    }
    this.crackleTimer -= dt;
    if (this.crackleTimer <= 0) {
      this.crackleTimer = 0.12 + Math.random() * 0.5;
      if (fire > 0.05 && !this.muted) {
        this.noiseBurst(0.04 + Math.random() * 0.05, 1400 + Math.random() * 1600, 0.02 + fire * 0.045, 'bandpass');
      }
    }
    this.howlTimer -= dt;
    if (this.howlTimer <= 0) {
      this.howlTimer = night ? 13 + Math.random() * 20 : 26 + Math.random() * 30;
      if (night) this.play('howl');
    }
  }
}
