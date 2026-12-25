/**
 * Anemometer Tower Model
 * Handles calibration parameters, directional vane alignment, gauge dynamics,
 * stability physics, malfunction recovery, and stabilization buffs.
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
    this.vaneAngle = config.vaneAngle ?? 0;
    this.resistance = clamp(config.resistance ?? 0.15, RESISTANCE_MIN, RESISTANCE_MAX);

    // Dynamic physics & readings
    this.rawIntakeSpeed = config.initialSpeed ?? 36;
    this.networkDelta = 0;
    this.disturbanceNoise = 0;
    this.effectiveTargetReading = config.initialSpeed ?? 36;
    this.measuredSpeed = config.initialSpeed ?? 36;
    this.alignmentFactor = 1.0;

    // Shadow & stability fields
    this.penumbraCoverage = 0;
    this.umbraCoverage = 0;
    this.shadowSuppression = 0;
    this.stability = clamp(config.stability ?? 100, 0, 100);
    this.stabilityEnabled = config.stabilityEnabled ?? true;
    this.stabilizeBuffTimer = 0;
    this.malfunctionTimer = 0;
    this.malfunctionCount = 0;

    // Animation & interaction flags
    this.rotorAngle = config.initialRotorAngle ?? (config.id * 0.9);
    this.rotorVelocity = 1.8;
    this.selected = false;
    this.hovered = false;
    this.calibratedFlash = 0;
    this.wasInRange = false;
  }

  get isMalfunctioning() {
    return this.malfunctionTimer > 0;
  }

  get isCritical() {
    return this.stability < 30 || this.isMalfunctioning;
  }

  get isInTargetRange() {
    return !this.isMalfunctioning && Math.abs(this.measuredSpeed - this.targetSpeed) <= this.tolerance;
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

  applyStabilization() {
    this.malfunctionTimer = 0;
    this.stability = clamp(this.stability + 45, 0, 100);
    this.stabilizeBuffTimer = 6.0;
  }

  receiveNeighborPulse(amount = 12) {
    this.stability = clamp(this.stability + amount, 0, 100);
  }

  computeAlignment(windDirectionRad) {
    const diff = angleDiff(windDirectionRad, this.vaneAngle);
    this.alignmentFactor = 0.28 + 0.72 * (0.5 + 0.5 * Math.cos(diff));
    return this.alignmentFactor;
  }

  updateStability(dt, windPhase = 'ebb', windDirectionRad = 0) {
    if (!this.stabilityEnabled) {
      this.stability = 100;
      this.malfunctionTimer = 0;
      return;
    }

    if (this.stabilizeBuffTimer > 0) {
      this.stabilizeBuffTimer = Math.max(0, this.stabilizeBuffTimer - dt);
    }

    if (this.malfunctionTimer > 0) {
      this.malfunctionTimer = Math.max(0, this.malfunctionTimer - dt);
      if (this.malfunctionTimer === 0) {
        this.stability = 38;
      }
      return;
    }

    const shieldFactor = this.stabilizeBuffTimer > 0 ? 0.15 : 1.0;
    const damperProtection = 1 - this.resistance * 0.7;

    let netRate = 0;

    // Shadow stress
    if (this.umbraCoverage > 0.15) {
      netRate -= 5.6 * this.umbraCoverage * damperProtection * shieldFactor;
    } else if (this.penumbraCoverage > 0.15 && !this.isInTargetRange) {
      netRate -= 1.6 * this.penumbraCoverage * damperProtection * shieldFactor;
    }

    // Tide transition shear when misaligned
    if (windPhase === 'transition') {
      const misalign = Math.abs(angleDiff(windDirectionRad, this.vaneAngle)) / Math.PI;
      if (misalign > 0.45) {
        netRate -= 3.2 * misalign * damperProtection * shieldFactor;
      }
    }

    // Extreme over-calibration stress
    const absErr = Math.abs(this.measuredSpeed - this.targetSpeed);
    if (absErr > 24) {
      netRate -= 2.1 * shieldFactor;
    }

    // Neighbor disturbance drain
    if (Math.abs(this.disturbanceNoise) > 2.5) {
      netRate -= 1.4 * shieldFactor;
    }

    // Recovery when calibrated inside target band or shielded
    if (this.isInTargetRange) {
      netRate += 3.5;
    } else if (this.stabilizeBuffTimer > 0) {
      netRate += 2.2;
    } else if (this.resistance >= 0.3 && this.umbraCoverage < 0.1) {
      netRate += 0.7;
    }

    this.stability = clamp(this.stability + netRate * dt, 0, 100);

    if (this.stability <= 0) {
      this.stability = 0;
      this.malfunctionTimer = 4.5;
      this.malfunctionCount += 1;
    }
  }

  updateGauge(dt, ambientSpeed = 42, ambientDirRad = 0, windPhase = 'ebb') {
    const align = this.computeAlignment(ambientDirRad);
    const damperFactor = 1 - 0.42 * this.resistance;
    const shadowFactor = this.shadowSuppression > 0
      ? 1 - this.shadowSuppression
      : 1 - 0.34 * Math.max(0, this.penumbraCoverage - this.umbraCoverage) - 0.66 * this.umbraCoverage;

    this.rawIntakeSpeed = ambientSpeed * this.baseExposure * align * this.sensitivity * damperFactor * clamp(shadowFactor, 0.22, 1);

    // Malfunctioning tower produces degraded erratic readings until stabilized or recovered
    const malfunctionDrop = this.isMalfunctioning ? 0.38 : 1.0;
    const targetOutput = clamp(
      this.rawIntakeSpeed * malfunctionDrop + this.networkDelta + this.disturbanceNoise,
      0,
      115
    );
    this.effectiveTargetReading = targetOutput;

    const responseRate = 5.5 - 2.6 * this.resistance;
    this.measuredSpeed += (targetOutput - this.measuredSpeed) * Math.min(1, responseRate * dt);

    this.updateStability(dt, windPhase, ambientDirRad);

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
    const spinRate = this.isMalfunctioning
      ? 0.25
      : 0.5 + Math.max(0, this.measuredSpeed) * 0.09;
    this.rotorVelocity = spinRate;
    this.rotorAngle = (this.rotorAngle + spinRate * dt) % (Math.PI * 2);
  }
}
