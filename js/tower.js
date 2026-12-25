/**
 * Anemometer Tower Model
 * Represents a mounted wind-measurement station on the observatory balcony.
 */

export class Tower {
  constructor(config) {
    this.id = config.id;
    this.label = config.label || `Tower ${config.id}`;
    this.x = config.x;
    this.y = config.y;
    this.mastHeight = config.mastHeight ?? 72;
    this.radius = config.radius ?? 34;

    // Gameplay telemetry defaults (expanded in upcoming milestones)
    this.targetSpeed = config.targetSpeed ?? 45;
    this.tolerance = config.tolerance ?? 5;
    this.measuredSpeed = config.initialSpeed ?? 32;
    this.sensitivity = config.sensitivity ?? 1.0;
    this.vaneAngle = config.vaneAngle ?? 0;
    this.resistance = config.resistance ?? 0.15;
    this.stability = config.stability ?? 100;

    // Visual animation state
    this.rotorAngle = config.initialRotorAngle ?? (config.id * 0.9);
    this.rotorVelocity = 1.8;
    this.selected = false;
    this.hovered = false;
  }

  updateVisual(dt) {
    const spinRate = 0.6 + Math.max(0, this.measuredSpeed) * 0.085;
    this.rotorVelocity = spinRate;
    this.rotorAngle = (this.rotorAngle + spinRate * dt) % (Math.PI * 2);
  }
}
