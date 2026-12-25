/**
 * Level Manager & Objective Evaluator
 * Loads deterministic level configurations, tracks completion progress,
 * monitors failure conditions, and records run telemetry.
 */

import { Tower } from './tower.js';
import { GameState } from './game.js';
import { LEVELS, getLevelById } from '../data/levels.js';

export class LevelManager {
  constructor({ game, audio, saveSystem, onLevelComplete, onLevelFail }) {
    this.game = game;
    this.audio = audio;
    this.saveSystem = saveSystem;
    this.onLevelComplete = onLevelComplete;
    this.onLevelFail = onLevelFail;

    this.currentLevel = null;
    this.levelTimer = 0;
    this.remainingTime = 0;
    this.syncHoldTimer = 0;
    this.allSynced = false;
    this.objectiveProgress = 0; // 0..1

    // Run statistics
    this.adjustments = 0;
    this.wastedStabilizations = 0;
    this.accuracySamples = 0;
    this.accuracyInRange = 0;
    this.stabilitySum = 0;
    this.stabilitySamples = 0;
    this.malfunctionEvents = 0;
    this.lastResult = null;
    this.failureReason = '';
    this._sampleTimer = 0;
  }

  get levels() {
    return LEVELS;
  }

  loadLevel(levelId) {
    const def = getLevelById(levelId) || LEVELS[0];
    if (!def) return null;

    this.currentLevel = def;
    this.levelTimer = 0;
    this.remainingTime = def.timeLimit ?? 150;
    this.syncHoldTimer = 0;
    this.allSynced = false;
    this.objectiveProgress = 0;

    this.adjustments = 0;
    this.wastedStabilizations = 0;
    this.accuracySamples = 0;
    this.accuracyInRange = 0;
    this.stabilitySum = 0;
    this.stabilitySamples = 0;
    this.malfunctionEvents = 0;
    this.lastResult = null;
    this.failureReason = '';
    this._sampleTimer = 0;

    this.game.skyTint = def.skyTint || 'night';
    this.game.simElapsed = 0;
    this.game.particles?.clear();

    this.game.tideSystem?.configure(def.tide || { enabled: false });
    this.game.eclipseSystem?.configure(def.eclipse || { enabled: false, zones: [] });
    this.game.networkSystem?.configure(def.connections || []);
    this.game.windSystem?.configure(def.wind || { baseSpeed: 42 });

    const towers = (def.towers || []).map((t) => new Tower(t));
    this.game.setTowers(towers);
    this.game.setResources(def.stabilizationCharges ?? 3);

    this.game.showFeedback(def.tutorialHint || def.objectiveText, 4.5);
    this.game.setState(GameState.PLAYING);
    return def;
  }

  restartLevel() {
    if (!this.currentLevel) return null;
    return this.loadLevel(this.currentLevel.id);
  }

  recordAdjustment() {
    this.adjustments += 1;
  }

  recordWastedStabilization() {
    this.wastedStabilizations += 1;
  }

  getHoldDuration() {
    return this.currentLevel?.completion?.holdDuration ?? 4.0;
  }

  getAverageStability() {
    if (this.stabilitySamples === 0) {
      const towers = this.game.towers || [];
      if (!towers.length) return 100;
      return towers.reduce((sum, t) => sum + t.stability, 0) / towers.length;
    }
    return this.stabilitySum / this.stabilitySamples;
  }

  getAccuracyPercent() {
    if (this.accuracySamples === 0) return 100;
    return (this.accuracyInRange / this.accuracySamples) * 100;
  }

  update(dt, game) {
    if (!this.currentLevel || game.state !== GameState.PLAYING) return;

    this.levelTimer += dt;
    this.remainingTime = Math.max(0, (this.currentLevel.timeLimit ?? 150) - this.levelTimer);

    const towers = game.towers || [];
    const syncedCount = towers.filter((t) => t.isInTargetRange).length;
    this.allSynced = towers.length > 0 && syncedCount === towers.length;

    // Sample telemetry every 0.25s
    this._sampleTimer += dt;
    if (this._sampleTimer >= 0.25 && towers.length > 0) {
      this._sampleTimer = 0;
      this.accuracySamples += towers.length;
      this.accuracyInRange += syncedCount;
      const avgStab = towers.reduce((s, t) => s + t.stability, 0) / towers.length;
      this.stabilitySum += avgStab;
      this.stabilitySamples += 1;
    }

    // Track malfunction events
    const totalFaults = towers.reduce((s, t) => s + t.malfunctionCount, 0);
    if (totalFaults > this.malfunctionEvents) {
      this.malfunctionEvents = totalFaults;
      this.audio?.playWarning?.();
    }

    const req = this.currentLevel.completion || {};
    const holdTarget = req.holdDuration ?? 4.0;
    const minStab = req.minAvgStability ?? 0;
    const currentAvgStab = towers.length > 0
      ? towers.reduce((s, t) => s + t.stability, 0) / towers.length
      : 100;

    if (this.allSynced && currentAvgStab >= minStab) {
      this.syncHoldTimer = Math.min(holdTarget, this.syncHoldTimer + dt);
    } else {
      // Gentle decay rewards steady balancing without harsh resets
      this.syncHoldTimer = Math.max(0, this.syncHoldTimer - dt * 0.45);
    }

    // Compute combined objective progress [0..1]
    const parts = [];
    parts.push(Math.min(1, this.syncHoldTimer / Math.max(0.5, holdTarget)));
    if ((req.requiredTideCycles ?? 0) > 0) {
      const doneCycles = game.tideSystem?.completedCycles ?? 0;
      parts.push(Math.min(1, doneCycles / req.requiredTideCycles));
    }
    if ((req.requiredEclipsePasses ?? 0) > 0) {
      const donePasses = game.eclipseSystem?.passCount ?? 0;
      parts.push(Math.min(1, donePasses / req.requiredEclipsePasses));
    }
    this.objectiveProgress = parts.reduce((a, b) => a + b, 0) / parts.length;

    // Check failure conditions
    const activeFaults = towers.filter((t) => t.isMalfunctioning).length;
    if (towers.length >= 2 && activeFaults === towers.length) {
      game.collapseTimer += dt;
      if (game.collapseTimer >= 2.5) {
        this._triggerFail('Total observatory network collapse — all towers faulted simultaneously.');
        return;
      }
    } else {
      game.collapseTimer = 0;
    }

    if (this.remainingTime <= 0) {
      this._triggerFail('Shift timer expired before the tower network was synchronized.');
      return;
    }

    // Check victory condition
    const tideOk = (req.requiredTideCycles ?? 0) <= (game.tideSystem?.completedCycles ?? 0);
    const eclipseOk = (req.requiredEclipsePasses ?? 0) <= (game.eclipseSystem?.passCount ?? 0);
    if (this.syncHoldTimer >= holdTarget && tideOk && eclipseOk && currentAvgStab >= minStab) {
      this._triggerWin();
    }
  }

  computeScore(def) {
    const accuracy = this.getAccuracyPercent();
    const stability = this.getAverageStability();
    const tideCycles = this.game.tideSystem?.completedCycles ?? 0;
    const eclipsePasses = this.game.eclipseSystem?.passCount ?? 0;

    const basePoints = 500 + def.id * 120;
    const accuracyBonus = Math.round(accuracy * 5);
    const stabilityBonus = Math.round(stability * 4);
    const timeBonus = Math.round(this.remainingTime * 4);
    const cycleBonus = tideCycles * 180 + eclipsePasses * 160;
    const efficiencyBonus = Math.max(0, 260 - this.adjustments * 6);
    const chargeBonus = this.game.stabilizationCharges * 75;

    const faultPenalty = this.malfunctionEvents * 220;
    const wastePenalty = this.wastedStabilizations * 90;

    const total = Math.max(
      100,
      basePoints + accuracyBonus + stabilityBonus + timeBonus + cycleBonus + efficiencyBonus + chargeBonus - faultPenalty - wastePenalty
    );

    const thresholds = def.starThresholds || { twoStars: 1400, threeStars: 2000 };
    let stars = 1;
    if (total >= thresholds.threeStars && this.malfunctionEvents === 0) {
      stars = 3;
    } else if (total >= thresholds.twoStars) {
      stars = 2;
    }

    return { score: total, stars };
  }

  getLiveScoreEstimate() {
    if (!this.currentLevel) return 0;
    return this.computeScore(this.currentLevel).score;
  }

  _triggerWin() {
    const def = this.currentLevel;
    const { score, stars } = this.computeScore(def);
    const prevBest = this.saveSystem?.getBestScore(def.id) ?? 0;

    this.saveSystem?.recordLevelResult(def.id, score, stars);

    const summary = {
      levelId: def.id,
      title: def.title,
      code: def.code,
      score,
      bestScore: Math.max(prevBest, score),
      isNewBest: score > prevBest,
      stars,
      time: this.levelTimer,
      remainingTime: this.remainingTime,
      adjustments: this.adjustments,
      accuracy: Math.round(this.getAccuracyPercent()),
      stability: Math.round(this.getAverageStability()),
      failures: this.malfunctionEvents,
      wastedStabilizations: this.wastedStabilizations,
      chargesLeft: this.game.stabilizationCharges,
      starsReward: def.starsReward ?? 1,
      hasNextLevel: def.id < LEVELS.length,
    };
    this.lastResult = summary;

    for (const t of this.game.towers) {
      this.game.particles?.emitBurst(t.x, t.y - t.mastHeight * 0.5, 16, '#34d399', 120);
    }
    this.audio?.playSuccess?.();
    if (this.onLevelComplete) {
      this.onLevelComplete(summary);
    } else {
      this.game.setState(def.id === LEVELS.length ? GameState.GRAND_COMPLETE : GameState.VICTORY);
    }
  }

  _triggerFail(reason) {
    this.failureReason = reason;
    const def = this.currentLevel;
    this.lastResult = {
      levelId: def?.id ?? 1,
      title: def?.title ?? 'Observatory',
      reason,
      time: this.levelTimer,
      accuracy: Math.round(this.getAccuracyPercent()),
      stability: Math.round(this.getAverageStability()),
      failures: this.malfunctionEvents,
    };
    this.audio?.playFail?.();
    if (this.onLevelFail) {
      this.onLevelFail(this.lastResult);
    } else {
      this.game.setState(GameState.GAME_OVER);
    }
  }
}
