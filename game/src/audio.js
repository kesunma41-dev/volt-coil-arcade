// Zero-Asset Procedural WebAudio Synthesizer: 100% real-time oscillators, noise buffers,
// and bandpass filters for Ion Bolts, pitch-escalating x16 Graze ticks, Spark Dash arcs, Boss sirens, and 128 BPM bassline.
export const WEBAUDIO_SYNTH_SPEC = {
  externalAudioAssets: 0,
  synthesizedCues: 10,
  basslineStepSec: 0.235,
};

export class SynthesizedArcadeAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.noiseBuffer = null;
    this.beatTimer = 0;
    this.beatStep = 0;
  }

  unlockAudio() {
    if (this.muted) return;
    if (!this.ctx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return;
      this.ctx = new AudioCtor();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.24;
      this.master.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setValueAtTime(this.muted ? 0 : 0.24, this.ctx.currentTime);
    }
    return this.muted;
  }

  createNoiseBuffer() {
    const length = Math.floor(this.ctx.sampleRate * 0.35);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  canPlay() {
    return Boolean(this.ctx && this.master && !this.muted && this.ctx.state === 'running');
  }

  playTone({ type = 'sawtooth', startFreq = 440, endFreq = 220, duration = 0.08, gain = 0.22, delay = 0 }) {
    if (!this.canPlay()) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(24, startFreq), t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), t0 + duration);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(amp);
    amp.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.01);
  }

  playNoiseBurst({ duration = 0.14, filterFreq = 950, gain = 0.25 }) {
    if (!this.canPlay() || !this.noiseBuffer) return;
    const t0 = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, t0);
    filter.Q.value = 1.4;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(this.master);
    src.start(t0);
    src.stop(t0 + duration + 0.01);
  }

  playIonBolt(tripleActive = false) {
    const jitter = (Math.random() - 0.5) * 65;
    this.playTone({
      type: tripleActive ? 'square' : 'triangle',
      startFreq: (tripleActive ? 980 : 860) + jitter,
      endFreq: 250,
      duration: 0.065,
      gain: 0.14,
    });
  }

  playSparkDash() {
    this.playTone({ type: 'sawtooth', startFreq: 260, endFreq: 1120, duration: 0.13, gain: 0.22 });
    this.playNoiseBurst({ duration: 0.1, filterFreq: 2200, gain: 0.15 });
  }

  playArcCoilZap() {
    this.playTone({ type: 'square', startFreq: 1320, endFreq: 420, duration: 0.09, gain: 0.18 });
  }

  playGrazeTick(multiplier = 1) {
    const pitch = Math.min(1680, 560 + multiplier * 68);
    this.playTone({ type: 'sine', startFreq: pitch, endFreq: pitch * 1.28, duration: 0.05, gain: 0.14 });
  }

  playShieldRicochet() {
    this.playTone({ type: 'triangle', startFreq: 1480, endFreq: 980, duration: 0.055, gain: 0.15 });
  }

  playEnemyShatter(isHeavy = false) {
    this.playNoiseBurst({
      duration: isHeavy ? 0.26 : 0.14,
      filterFreq: isHeavy ? 520 : 1080,
      gain: isHeavy ? 0.34 : 0.21,
    });
    this.playTone({
      type: 'sawtooth',
      startFreq: isHeavy ? 190 : 320,
      endFreq: 48,
      duration: isHeavy ? 0.24 : 0.12,
      gain: isHeavy ? 0.26 : 0.16,
    });
  }

  playPowerupPickup() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone({
        type: 'triangle',
        startFreq: freq,
        endFreq: freq * 1.03,
        duration: 0.08,
        gain: 0.18,
        delay: idx * 0.055,
      });
    });
  }

  playEmpNova() {
    this.playTone({ type: 'sawtooth', startFreq: 680, endFreq: 58, duration: 0.42, gain: 0.34 });
    this.playNoiseBurst({ duration: 0.32, filterFreq: 760, gain: 0.3 });
  }

  playWaveBanner(isBoss = false) {
    const seq = isBoss ? [220, 207.65, 196, 293.66] : [392, 523.25, 659.25];
    seq.forEach((freq, idx) => {
      this.playTone({
        type: isBoss ? 'sawtooth' : 'square',
        startFreq: freq,
        endFreq: freq,
        duration: isBoss ? 0.16 : 0.1,
        gain: 0.17,
        delay: idx * 0.11,
      });
    });
  }

  playPlayerHit() {
    this.playNoiseBurst({ duration: 0.32, filterFreq: 380, gain: 0.38 });
    this.playTone({ type: 'sawtooth', startFreq: 210, endFreq: 42, duration: 0.34, gain: 0.32 });
  }

  playGameOver() {
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((freq, idx) => {
      this.playTone({
        type: 'sawtooth',
        startFreq: freq,
        endFreq: freq * 0.94,
        duration: 0.2,
        gain: 0.22,
        delay: idx * 0.16,
      });
    });
  }

  updateMusicPulse(dt, isPlaying, isBossWave) {
    if (!this.canPlay() || !isPlaying) return;
    const stepInterval = isBossWave ? 0.205 : 0.235;
    this.beatTimer += dt;
    if (this.beatTimer < stepInterval) return;
    this.beatTimer -= stepInterval;

    const bassLine = isBossWave
      ? [65.41, 65.41, 77.78, 65.41, 87.31, 82.41, 77.78, 58.27]
      : [73.42, 73.42, 87.31, 98.0, 73.42, 87.31, 110.0, 98.0];
    const freq = bassLine[this.beatStep % bassLine.length];
    this.beatStep += 1;

    this.playTone({
      type: 'triangle',
      startFreq: freq,
      endFreq: freq * 0.98,
      duration: 0.11,
      gain: 0.065,
    });
  }
}
