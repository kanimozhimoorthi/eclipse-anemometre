/**
 * Tide Reversal System
 * Manages automatic Ebb, Transition, and Flood cycles with countdowns, warnings, and environmental ocean shifts.
 */

import { lerp } from './collision.js';

export const TidePhase = Object.freeze({
  EBB: 'ebb',
  TRANSITION: 'transition',
  FLOOD: 'flood',
});

export class TideSystem {
  constructor(config = {}) {
    this.configure(config);
  }

  configure(config = {}) {
    this.enabled = config.enabled ?? true;
    this.ebbDuration = config.ebbDuration ?? 20;
    this.floodDuration = config.floodDuration ?? 20;
    this.transitionDuration = config.transitionDuration ?? 3.5;
    this.schedule = Array.isArray(config.schedule) ? config.schedule : null;
    this.scheduleIndex = 0;

    this.phase = config.initialPhase ?? TidePhase.EBB;
    this.targetPhaseAfterTransition = this.phase === TidePhase.EBB ? TidePhase.FLOOD : TidePhase.EBB;
    this.phaseTimer = this.phase === TidePhase.FLOOD ? this.floodDuration : this.ebbDuration;
    this.phaseDuration = this.phaseTimer;
    if (this.schedule && this.schedule.length > 0) {
      const first = this.schedule[0];
      this.phase = first.phase;
      this.phaseTimer = first.duration;
      this.phaseDuration = first.duration;
    }

    this.blendFactor = this.phase === TidePhase.FLOOD ? 1 : 0; // 0 = Ebb, 1 = Flood
    this.tideLevel = this.phase === TidePhase.FLOOD ? 1 : 0;
    this.completedCycles = 0;
    this.ebbVisited = this.phase === TidePhase.EBB;
    this.floodVisited = this.phase === TidePhase.FLOOD;
    this.warningActive = false;
    this.justReversed = false;
    this.visualShift = 0;
  }

  get countdown() {
    return Math.max(0, this.phaseTimer);
  }

  get nextPhase() {
    if (this.phase === TidePhase.EBB) return TidePhase.FLOOD;
    if (this.phase === TidePhase.FLOOD) return TidePhase.EBB;
    return this.targetPhaseAfterTransition;
  }

  update(dt, game) {
    this.justReversed = false;
    if (!this.enabled) {
      this.warningActive = false;
      this.blendFactor = this.phase === TidePhase.FLOOD ? 1 : 0;
      game.windSystem?.setPhaseState({ phase: this.phase, blendFactor: this.blendFactor });
      return;
    }

    this.phaseTimer -= dt;
    this.warningActive = this.phase === TidePhase.TRANSITION || this.phaseTimer <= 5.0;

    if (this.phase === TidePhase.TRANSITION) {
      const progress = 1 - Math.max(0, this.phaseTimer) / Math.max(0.1, this.phaseDuration);
      this.blendFactor = this.targetPhaseAfterTransition === TidePhase.FLOOD
        ? progress
        : 1 - progress;
      // Slack water dip during mid-transition
      const slackFactor = 1 - Math.sin(progress * Math.PI) * 0.28;
      game.windSystem?.setPhaseState({
        phase: TidePhase.TRANSITION,
        blendFactor: this.blendFactor,
        intensityOverride: slackFactor,
      });
    } else {
      const targetBlend = this.phase === TidePhase.FLOOD ? 1 : 0;
      this.blendFactor = lerp(this.blendFactor, targetBlend, Math.min(1, dt * 4));
      game.windSystem?.setPhaseState({
        phase: this.phase,
        blendFactor: this.blendFactor,
      });
    }

    // Visual ocean wave drift & tidal water level
    const flowDir = this.blendFactor >= 0.5 ? -1 : 1;
    this.visualShift += flowDir * dt * 42;
    this.tideLevel = lerp(this.tideLevel, this.blendFactor, Math.min(1, dt * 2.5));
    game.tideVisualShift = this.visualShift;

    if (this.phaseTimer <= 0) {
      this._advancePhase(game);
    }
  }

  _advancePhase(game) {
    if (this.phase === TidePhase.EBB || this.phase === TidePhase.FLOOD) {
      this.targetPhaseAfterTransition = this.phase === TidePhase.EBB ? TidePhase.FLOOD : TidePhase.EBB;
      this.phase = TidePhase.TRANSITION;
      this.phaseDuration = this.transitionDuration;
      this.phaseTimer = this.transitionDuration;
      this.justReversed = true;
      game.onTideTransitionStart?.(this.targetPhaseAfterTransition);
      return;
    }

    // Finishing transition -> enter target Ebb or Flood phase
    this.phase = this.targetPhaseAfterTransition;
    if (this.schedule && this.schedule.length > 0) {
      this.scheduleIndex = (this.scheduleIndex + 1) % this.schedule.length;
      const entry = this.schedule[this.scheduleIndex];
      this.phaseDuration = entry.duration;
    } else {
      this.phaseDuration = this.phase === TidePhase.FLOOD ? this.floodDuration : this.ebbDuration;
    }
    this.phaseTimer = this.phaseDuration;

    if (this.phase === TidePhase.EBB) this.ebbVisited = true;
    if (this.phase === TidePhase.FLOOD) this.floodVisited = true;
    if (this.ebbVisited && this.floodVisited) {
      this.completedCycles += 1;
      this.ebbVisited = this.phase === TidePhase.EBB;
      this.floodVisited = this.phase === TidePhase.FLOOD;
    }
    game.onTidePhaseComplete?.(this.phase, this.completedCycles);
  }
}
