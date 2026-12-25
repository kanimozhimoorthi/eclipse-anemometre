/**
 * Core Game Loop & State Management Architecture
 */

import { ParticleSystem } from './particles.js';

export const GameState = Object.freeze({
  MENU: 'menu',
  LEVEL_SELECT: 'level_select',
  HOW_TO_PLAY: 'how_to_play',
  SETTINGS: 'settings',
  PLAYING: 'playing',
  PAUSED: 'paused',
  VICTORY: 'victory',
  GAME_OVER: 'game_over',
  GRAND_COMPLETE: 'grand_complete',
});

export class Game {
  constructor({ renderer, input }) {
    this.renderer = renderer;
    this.input = input;
    this.particles = new ParticleSystem(260);

    this.state = GameState.MENU;
    this.previousState = null;
    this.elapsed = 0;
    this.simElapsed = 0;
    this.skyTint = 'night';

    this.fps = 60;
    this.frameCount = 0;
    this._fpsAccum = 0;
    this._fpsFrames = 0;
    this._rafId = null;
    this._lastTimestamp = 0;
    this._running = false;

    this.systems = [];
    this.towers = [];
    this.windSystem = null;
    this.tideSystem = null;
    this.eclipseSystem = null;
    this.networkSystem = null;
    this.levelManager = null;
    this.selectedTowerId = null;
    this.stabilizationCharges = 3;
    this.maxStabilizationCharges = 3;
    this.collapseTimer = 0;
    this.feedbackBanner = '';
    this.feedbackTimer = 0;
    this.tideVisualShift = 0;
    this.ambientWindSpeed = 42;
    this.ambientWindDir = 0;
    this.stateListeners = new Set();
    this.environmentLayer = null;
    this._ambientEmitTimer = 0;
  }

  setTowers(towers) {
    this.towers = towers || [];
    this.selectTower(this.towers[0]?.id ?? null);
  }

  get selectedTower() {
    return this.towers.find((t) => t.id === this.selectedTowerId) || null;
  }

  selectTower(towerId) {
    this.selectedTowerId = towerId;
    for (let i = 0; i < this.towers.length; i += 1) {
      this.towers[i].selected = this.towers[i].id === towerId;
    }
  }

  cycleSelectedTower(step = 1) {
    if (!this.towers.length) return null;
    const idx = this.towers.findIndex((t) => t.id === this.selectedTowerId);
    const nextIdx = idx < 0 ? 0 : (idx + step + this.towers.length) % this.towers.length;
    this.selectTower(this.towers[nextIdx].id);
    return this.selectedTower;
  }

  registerSystem(system) {
    this.systems.push(system);
  }

  setWindSystem(windSystem) {
    this.windSystem = windSystem;
  }

  setTideSystem(tideSystem) {
    this.tideSystem = tideSystem;
  }

  setEclipseSystem(eclipseSystem) {
    this.eclipseSystem = eclipseSystem;
  }

  setNetworkSystem(networkSystem) {
    this.networkSystem = networkSystem;
  }

  setLevelManager(levelManager) {
    this.levelManager = levelManager;
  }

  setResources(charges) {
    this.stabilizationCharges = charges;
    this.maxStabilizationCharges = charges;
    this.collapseTimer = 0;
  }

  showFeedback(msg, duration = 2.4) {
    this.feedbackBanner = msg;
    this.feedbackTimer = duration;
  }

  activateStabilizationOnSelected() {
    const tower = this.selectedTower;
    if (!tower) return { ok: false, reason: 'none' };
    if (this.stabilizationCharges <= 0) {
      this.showFeedback('No stabilization charges remaining!');
      return { ok: false, reason: 'empty' };
    }
    if (!tower.isMalfunctioning && tower.stability >= 96 && tower.umbraCoverage < 0.1) {
      this.showFeedback(`${tower.label} stability already optimal.`);
      return { ok: false, reason: 'unneeded' };
    }

    this.stabilizationCharges -= 1;
    tower.applyStabilization();
    this.particles?.emitBurst(tower.x, tower.y - tower.mastHeight * 0.5, 16, '#34d399', 110);

    // Radiate harmonic recovery to connected neighbors
    if (this.networkSystem) {
      const neighbors = this.networkSystem.getNeighbors(tower.id);
      for (const nId of neighbors) {
        const neighbor = this.towers.find((t) => t.id === nId);
        neighbor?.receiveNeighborPulse(12);
      }
    }

    this.showFeedback(`Stabilized ${tower.label} (+45% stability & 6s shield)`);
    return { ok: true };
  }

  onStateChange(listener) {
    this.stateListeners.add(listener);
    return () => this.stateListeners.delete(listener);
  }

  setState(nextState) {
    if (this.state === nextState) return;
    this.previousState = this.state;
    this.state = nextState;
    for (const listener of this.stateListeners) {
      listener(this.state, this.previousState);
    }
  }

  togglePause() {
    if (this.state === GameState.PLAYING) {
      this.setState(GameState.PAUSED);
    } else if (this.state === GameState.PAUSED) {
      this.setState(GameState.PLAYING);
    }
  }

  start() {
    if (this._running) return;
    this._running = true;
    this._lastTimestamp = performance.now();

    const tick = (now) => {
      if (!this._running) return;
      const rawDt = (now - this._lastTimestamp) / 1000;
      this._lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.update(dt);
      this.renderer.render(this);
      this._rafId = requestAnimationFrame(tick);
    };

    this._rafId = requestAnimationFrame(tick);
  }

  stop() {
    this._running = false;
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
  }

  update(dt) {
    this.elapsed += dt;
    this.frameCount += 1;

    this._fpsAccum += dt;
    this._fpsFrames += 1;
    if (this._fpsAccum >= 0.5) {
      this.fps = Math.round(this._fpsFrames / this._fpsAccum);
      this._fpsAccum = 0;
      this._fpsFrames = 0;
    }

    // Ambient wind motes run in menu & live gameplay, paused only when simulation paused
    if (this.state !== GameState.PAUSED) {
      this._emitAmbientParticles(dt);
      this.particles.update(dt);
    }

    if (this.state === GameState.PLAYING) {
      this.simElapsed += dt;
      if (this.feedbackTimer > 0) {
        this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
        if (this.feedbackTimer === 0) this.feedbackBanner = '';
      }
      for (let i = 0; i < this.systems.length; i += 1) {
        this.systems[i].update?.(dt, this);
      }
      for (let i = 0; i < this.towers.length; i += 1) {
        if (!this.windSystem) {
          this.towers[i].updateGauge(dt, this.ambientWindSpeed, this.ambientWindDir);
        } else {
          this.towers[i].updateVisual(dt);
        }
      }
    }
  }

  _emitAmbientParticles(dt) {
    this._ambientEmitTimer += dt;
    if (this._ambientEmitTimer >= 0.14) {
      this._ambientEmitTimer = 0;
      const y = 260 + ((this.frameCount * 53) % 340);
      this.particles.spawn({
        kind: 'wind',
        x: 60,
        y,
        vx: 165 + ((this.frameCount * 17) % 65),
        vy: -8 + ((this.frameCount * 11) % 16),
        maxLife: 2.8,
        size: 1.6,
        color: '#38bdf8',
        alpha: 0.35,
      });
    }
  }
}
