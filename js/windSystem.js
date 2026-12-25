/**
 * Dynamic Wind Simulation & Directional Physics
 * Simulates wind speed, bearing, intensity, deterministic gusts, and directional flow particles.
 */

import { clamp, lerp, normalizeAngle, radToDeg } from './collision.js';

export class WindSystem {
  constructor(config = {}) {
    this.configure(config);
    this._particleTimer = 0;
    this._seed = 1;
  }

  configure(config = {}) {
    this.baseSpeed = config.baseSpeed ?? 44;
    this.ebbDirectionRad = config.ebbDirectionRad ?? 0; // Default Eastward
    this.floodDirectionRad = config.floodDirectionRad ?? Math.PI; // Reversed Westward
    this.ebbIntensity = config.ebbIntensity ?? 1.0;
    this.floodIntensity = config.floodIntensity ?? 1.08;
    this.gustAmplitude = config.gustAmplitude ?? 2.2;
    this.gustFrequency = config.gustFrequency ?? 0.55;
    this.spatialGradient = config.spatialGradient ?? 0.0; // Optional N-S / E-W wind gradient

    this.phase = config.initialPhase ?? 'ebb';
    this.directionRad = this.phase === 'flood' ? this.floodDirectionRad : this.ebbDirectionRad;
    this.intensity = this.phase === 'flood' ? this.floodIntensity : this.ebbIntensity;
    this.currentSpeed = this.baseSpeed * this.intensity;
    this.environmentalFactor = 1.0;
    this.simTime = 0;
  }

  get directionDegrees() {
    const deg = Math.round(radToDeg(this.directionRad));
    return ((deg % 360) + 360) % 360;
  }

  get compassBearing() {
    const deg = this.directionDegrees;
    const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
    return dirs[Math.round(deg / 45) % 8];
  }

  setPhaseState({ phase, blendFactor, intensityOverride }) {
    this.phase = phase;
    const targetDir = blendFactor >= 0.5 ? this.floodDirectionRad : this.ebbDirectionRad;
    // Smooth angular sweep through North during reversal
    const diff = normalizeAngle(targetDir - this.directionRad);
    this.directionRad = normalizeAngle(this.directionRad + diff * 0.12);

    const targetIntensity = intensityOverride ?? lerp(this.ebbIntensity, this.floodIntensity, blendFactor);
    this.intensity = lerp(this.intensity, targetIntensity, 0.15);
  }

  /**
   * Computes local ambient wind speed at a tower's balcony position.
   */
  getWindAtTower(tower) {
    const posOffset = ((tower.x - 640) / 480) * this.spatialGradient;
    const localMod = clamp(1 + posOffset * Math.cos(this.directionRad), 0.72, 1.32);
    return this.currentSpeed * localMod;
  }

  update(dt, game) {
    this.simTime += dt;

    // Deterministic atmospheric wave + mild turbulence
    const gust = Math.sin(this.simTime * this.gustFrequency) * this.gustAmplitude +
      Math.cos(this.simTime * this.gustFrequency * 0.47) * (this.gustAmplitude * 0.45);
    this.environmentalFactor = clamp(1 + gust / Math.max(10, this.baseSpeed), 0.75, 1.35);

    this.currentSpeed = clamp(this.baseSpeed * this.intensity + gust, 12, 95);
    game.ambientWindSpeed = this.currentSpeed;
    game.ambientWindDir = this.directionRad;

    // Emit visible directional wind particles across observatory deck
    this._emitWindStreams(dt, game);

    // Update each tower's intake when network system is not overriding
    const towers = game.towers || [];
    for (let i = 0; i < towers.length; i += 1) {
      const tower = towers[i];
      const localWind = this.getWindAtTower(tower);
      tower.updateGauge(dt, localWind, this.directionRad);
    }
  }

  _emitWindStreams(dt, game) {
    if (!game.particles) return;
    const interval = clamp(0.16 / Math.max(0.5, this.intensity), 0.035, 0.16);
    this._particleTimer += dt;
    while (this._particleTimer >= interval) {
      this._particleTimer -= interval;
      this._seed = (this._seed * 1664525 + 1013904223) >>> 0;
      const randA = (this._seed & 0xffff) / 0xffff;
      const randB = ((this._seed >>> 16) & 0xffff) / 0xffff;

      // Spawn along upstream edge of balcony based on wind direction
      const cosD = Math.cos(this.directionRad);
      const sinD = Math.sin(this.directionRad);
      const perpX = -sinD;
      const perpY = cosD;

      const spread = (randA - 0.5) * 620;
      const startX = 640 - cosD * 520 + perpX * spread;
      const startY = 480 - sinD * 220 + perpY * spread * 0.42;

      const particleSpeed = 140 + this.currentSpeed * 3.8 + randB * 45;
      const color = this.phase === 'flood'
        ? '#fbbf24'
        : (this.phase === 'transition' ? '#f97316' : '#38bdf8');

      game.particles.spawn({
        kind: 'wind',
        x: startX,
        y: startY,
        vx: cosD * particleSpeed,
        vy: sinD * particleSpeed * 0.45,
        maxLife: 1.8 + randB * 0.7,
        size: 1.6 + randA * 0.9,
        color,
        alpha: 0.48,
      });
    }
  }
}
