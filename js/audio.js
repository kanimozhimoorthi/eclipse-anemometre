/**
 * Procedural Web Audio Synthesizer & Ambient Observatory Music Engine
 * 100% offline-capable. Remains completely playable when audio is muted or unsupported.
 */

export class AudioSystem {
  constructor() {
    this.settings = {
      masterVolume: 0.75,
      musicVolume: 0.45,
      sfxVolume: 0.8,
      muted: false,
    };
    this._ctx = null;
    this._musicGain = null;
    this._musicStarted = false;
    this._lastCalibrateTime = 0;
  }

  get effectiveSfxGain() {
    return this.settings.muted ? 0 : this.settings.masterVolume * this.settings.sfxVolume;
  }

  get effectiveMusicGain() {
    return this.settings.muted ? 0 : this.settings.masterVolume * this.settings.musicVolume;
  }

  ensureContext() {
    if (this.settings.muted) return null;
    if (!this._ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        try {
          this._ctx = new AudioCtx();
        } catch {
          return null;
        }
      }
    }
    if (this._ctx && this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
    if (this._ctx && !this._musicStarted) {
      this._startAmbientPad();
    }
    this._syncMusicGain();
    return this._ctx;
  }

  _startAmbientPad() {
    if (!this._ctx || this._musicStarted) return;
    this._musicStarted = true;
    try {
      const master = this._ctx.createGain();
      master.gain.value = 0;
      master.connect(this._ctx.destination);
      this._musicGain = master;

      // Soft astronomical chord drone (A2, E3, B3)
      const freqs = [110, 164.81, 246.94];
      for (let i = 0; i < freqs.length; i += 1) {
        const osc = this._ctx.createOscillator();
        const filter = this._ctx.createBiquadFilter();
        osc.type = i === 0 ? 'sine' : 'triangle';
        osc.frequency.value = freqs[i];
        filter.type = 'lowpass';
        filter.frequency.value = 340 + i * 90;
        const voiceGain = this._ctx.createGain();
        voiceGain.gain.value = i === 0 ? 0.045 : 0.022;
        osc.connect(filter);
        filter.connect(voiceGain);
        voiceGain.connect(master);
        osc.start();
      }
    } catch {
      this._musicStarted = false;
    }
  }

  _syncMusicGain() {
    if (!this._ctx || !this._musicGain) return;
    const now = this._ctx.currentTime;
    this._musicGain.gain.setTargetAtTime(this.effectiveMusicGain * 0.55, now, 0.25);
  }

  setMuted(muted) {
    this.settings.muted = Boolean(muted);
    this._syncMusicGain();
  }

  toggleMute() {
    this.settings.muted = !this.settings.muted;
    this._syncMusicGain();
    return this.settings.muted;
  }

  setVolume(channel, value) {
    const clamped = Math.max(0, Math.min(1, Number(value) || 0));
    if (channel === 'master') this.settings.masterVolume = clamped;
    if (channel === 'music') this.settings.musicVolume = clamped;
    if (channel === 'sfx') this.settings.sfxVolume = clamped;
    this._syncMusicGain();
  }

  _tone({ type = 'triangle', startFreq = 440, endFreq = 440, duration = 0.09, volume = 0.08, delay = 0 }) {
    const gain = this.effectiveSfxGain;
    if (gain <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (endFreq !== startFreq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    env.gain.setValueAtTime(Math.max(0.0001, volume * gain), now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  playClick() {
    this._tone({ type: 'triangle', startFreq: 520, endFreq: 760, duration: 0.065, volume: 0.08 });
  }

  playSelect() {
    this._tone({ type: 'sine', startFreq: 420, endFreq: 630, duration: 0.09, volume: 0.09 });
  }

  playCalibrate() {
    const now = performance.now();
    if (now - this._lastCalibrateTime < 65) return;
    this._lastCalibrateTime = now;
    this._tone({ type: 'sine', startFreq: 680, endFreq: 720, duration: 0.045, volume: 0.045 });
  }

  playTideWarning() {
    this._tone({ type: 'sine', startFreq: 310, endFreq: 245, duration: 0.22, volume: 0.1 });
    this._tone({ type: 'sine', startFreq: 245, endFreq: 295, duration: 0.22, volume: 0.08, delay: 0.22 });
  }

  playEclipseWarning() {
    this._tone({ type: 'sawtooth', startFreq: 185, endFreq: 130, duration: 0.28, volume: 0.055 });
  }

  playWarning() {
    this._tone({ type: 'square', startFreq: 240, endFreq: 180, duration: 0.16, volume: 0.05 });
    this._tone({ type: 'square', startFreq: 200, endFreq: 150, duration: 0.16, volume: 0.05, delay: 0.18 });
  }

  playSuccess() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, idx) => {
      this._tone({ type: 'triangle', startFreq: f, endFreq: f, duration: 0.26, volume: 0.09, delay: idx * 0.08 });
    });
  }

  playFail() {
    const notes = [330, 261.63, 196];
    notes.forEach((f, idx) => {
      this._tone({ type: 'sawtooth', startFreq: f, endFreq: f * 0.92, duration: 0.24, volume: 0.055, delay: idx * 0.11 });
    });
  }
}
