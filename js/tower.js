/**
 * Anemometer Tower Model
 * Handles calibration parameters, directional vane alignment, gauge dynamics, and sync checks.
 */

import { clamp, angleDiff, radToDeg } from './collision.js';

export const SENSITIVITY_MIN = 0.4;
export const SENSITIVITY_MAX = 2.0;
export const RESISTANCE_MIN = 0.0;
export const RESISTANCE_MAX = 0.6;

export class Tower {
  constructor(config) {
    this.id = config.id;
    this.label = config.label || `Tower ${config.id}`;
    this.x = config.x;
    this.y = config.y;
    this.mastHeight = config.mastHeight ?? 80;
    this.radius = config.radius ?? 42;

    // Target & gauge state
    this.targetSpeed = config.targetSpeed ?? 45;
    this.tolerance = config.tolerance ?? 5;
    this.baseExposure = config.baseExposure ?? 1.0;

    // Calibration controls
    this.sensitivity = clamp(config.sensitivity ?? 1.0, SENSITIVITY_MIN, SENSITIVITY_MAX);
    this.vaneAngle = config.vaneAngle ?? 0; // Radians (0 = East)
    this.resistance = clamp(config.resistance ?? 0.15, RESISTANCE_MIN, RESISTANCE_MAX);

    // Dynamic physics & readings
    this.rawIntakeSpeed = config.initialSpeed ?? 36;
    this.networkDelta = 0;
    this.disturbanceNoise = 0;
    this.effectiveTargetReading = config.initialSpeed ?? 36;
    this.measuredSpeed = config.initialSpeed ?? 36;
    this.alignmentFactor = 1.0;

    // Shadow & stability fields (expanded in Milestones 08 & 10)
    this.penumbraCoverage = 0;
    this.umbraCoverage = 0;
    this.shadowSuppression = 0;
    this.stability = config.stability ?? 100;
    this.stabilizeBuffTimer = 0;
    this.malfunctionTimer = 0;

    // Animation & interaction flags
    this.rotorAngle = config.initialRotorAngle ?? (config.id * 0.9);
    this.rotorVelocity = 1.8;
    this.selected = false;
    this.hovered = false;
    this.calibratedFlash = 0;
    this.wasInRange = false;
  }

  get isInTargetRange() {
    return this.malfunctionTimer <= 0 && Math.abs(this.measuredSpeed - this.targetSpeed) <= this.tolerance;
  }

  get speedError() {
    return this.measuredSpeed - this.targetSpeed;
  }

  get vaneDegrees() {
    const deg = Math.round(radToDeg(this.vaneAngle));
    return ((deg % 360) + 360) % 360;
  }

  adjustSensitivity(delta) {
    const prev = this.sensitivity;
    this.sensitivity = clamp(Math.round((this.sensitivity + delta) * 100) / 100, SENSITIVITY_MIN, SENSITIVITY_MAX);
    return this.sensitivity !== prev;
  }

  setSensitivity(value) {
    this.sensitivity = clamp(Math.round(value * 100) / 100, SENSITIVITY_MIN, SENSITIVITY_MAX);
  }

  rotateVane(deltaRad) {
    let next = (this.vaneAngle + deltaRad) % (Math.PI * 2);
    if (next <= -Math.PI) next += Math.PI * 2;
    if (next > Math.PI) next -= Math.PI * 2;
    this.vaneAngle = next;
  }

  setVaneAngle(rad) {
    let next = rad % (Math.PI * 2);
    if (next <= -Math.PI) next += Math.PI * 2;
    if (next > Math.PI) next -= Math.PI * 2;
    this.vaneAngle = next;
  }

  adjustResistance(delta) {
    const prev = this.resistance;
    this.resistance = clamp(Math.round((this.resistance + delta) * 100) / 100, RESISTANCE_MIN, RESISTANCE_MAX);
    return this.resistance !== prev;
  }

  setResistance(value) {
    this.resistance = clamp(Math.round(value * 100) / 100, RESISTANCE_MIN, RESISTANCE_MAX);
  }

  computeAlignment(windDirectionRad) {
    const diff = angleDiff(windDirectionRad, this.vaneAngle);
    // 1.0 when aligned directly with wind, 0.28 when reversed 180 deg
    this.alignmentFactor = 0.28 + 0.72 * (0.5 + 0.5 * Math.cos(diff));
    return this.alignmentFactor;
  }

  updateGauge(dt, ambientSpeed = 42, ambientDirRad = 0) {
    const align = this.computeAlignment(ambientDirRad);
    const damperFactor = 1 - 0.42 * this.resistance;
    const shadowFactor = this.shadowSuppression > 0
      ? 1 - this.shadowSuppression
      : 1 - 0.34 * Math.max(0, this.penumbraCoverage - this.umbraCoverage) - 0.66 * this.umbraCoverage;

    this.rawIntakeSpeed = ambientSpeed * this.baseExposure * align * this.sensitivity * damperFactor * clamp(shadowFactor, 0.22, 1);

    const targetOutput = clamp(
      this.rawIntakeSpeed + this.networkDelta + this.disturbanceNoise,
      0,
      115
    );
    this.effectiveTargetReading = targetOutput;

    // Higher mechanical resistance smoothly damps rapid gauge needle swings
    const responseRate = 5.5 - 2.6 * this.resistance;
    this.measuredSpeed += (targetOutput - this.measuredSpeed) * Math.min(1, responseRate * dt);

    const inRange = this.isInTargetRange;
    if (inRange && !this.wasInRange) {
      this.calibratedFlash = 1.0;
    }
    this.wasInRange = inRange;
    if (this.calibratedFlash > 0) {
      this.calibratedFlash = Math.max(0, this.calibratedFlash - dt * 1.6);
    }

    this.updateVisual(dt);
  }

  updateVisual(dt) {
    const spinRate = this.malfunctionTimer > 0
      ? 0.25
      : 0.5 + Math.max(0, this.measuredSpeed) * 0.09;
    this.rotorVelocity = spinRate;
    this.rotorAngle = (this.rotorAngle + spinRate * dt) % (Math.PI * 2);
  }
}
