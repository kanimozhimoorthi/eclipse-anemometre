/**
 * Audio Settings & Procedural Web Audio Synthesizer Base
 * Ensures the game remains fully playable with audio muted or disabled.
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
        this._ctx = new AudioCtx();
      }
    }
    if (this._ctx && this._ctx.state === 'suspended') {
      this._ctx.resume().catch(() => {});
    }
    return this._ctx;
  }

  setMuted(muted) {
    this.settings.muted = Boolean(muted);
  }

  toggleMute() {
    this.settings.muted = !this.settings.muted;
    return this.settings.muted;
  }

  setVolume(channel, value) {
    const clamped = Math.max(0, Math.min(1, Number(value) || 0));
    if (channel === 'master') this.settings.masterVolume = clamped;
    if (channel === 'music') this.settings.musicVolume = clamped;
    if (channel === 'sfx') this.settings.sfxVolume = clamped;
  }

  playClick() {
    const gain = this.effectiveSfxGain;
    if (gain <= 0.001) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);

    env.gain.setValueAtTime(0.08 * gain, now);
    env.gain.exponentialRampToValueAtTime(0.001, now + 0.07);

    osc.connect(env);
    env.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.075);
  }
}
