/**
 * Interconnected Tower Wind Network
 * Handles wind transfer across directional and bidirectional conduits,
 * vane-based channel redirection, and disturbance propagation between towers.
 */

import { clamp } from './collision.js';

export class NetworkSystem {
  constructor() {
    this.connections = [];
    this.simTime = 0;
  }

  configure(connections = []) {
    this.connections = connections.map((c, idx) => ({
      id: c.id ?? idx + 1,
      from: c.from,
      to: c.to,
      weight: c.weight ?? 0.24,
      bidirectional: c.bidirectional !== false,
      redirectable: Boolean(c.redirectable),
      currentFlow: 0, // Signed flow (+ means from -> to, - means to -> from)
      disturbed: false,
    }));
  }

  getNeighbors(towerId) {
    const ids = new Set();
    for (const c of this.connections) {
      if (c.from === towerId) ids.add(c.to);
      else if (c.to === towerId && c.bidirectional) ids.add(c.from);
    }
    return Array.from(ids);
  }

  update(dt, game) {
    this.simTime += dt;
    const towers = game.towers || [];
    const byId = new Map();
    for (let i = 0; i < towers.length; i += 1) {
      towers[i].networkDelta = 0;
      towers[i].disturbanceNoise = 0;
      byId.set(towers[i].id, towers[i]);
    }

    const windDir = game.windSystem ? game.windSystem.directionRad : 0;

    for (let i = 0; i < this.connections.length; i += 1) {
      const edge = this.connections[i];
      const a = byId.get(edge.from);
      const b = byId.get(edge.to);
      if (!a || !b) continue;

      const edgeAngle = Math.atan2(b.y - a.y, b.x - a.x);
      const windAlignFwd = Math.cos(windDir - edgeAngle);
      const vaneAlignFwd = Math.cos(a.vaneAngle - edgeAngle);
      const vaneAlignRev = Math.cos(b.vaneAngle - (edgeAngle + Math.PI));

      // Forward push (from -> to)
      const fwdDrive = Math.max(0, 0.55 * Math.max(0, windAlignFwd) + 0.45 * Math.max(0, vaneAlignFwd));
      const revDrive = edge.bidirectional
        ? Math.max(0, 0.55 * Math.max(0, -windAlignFwd) + 0.45 * Math.max(0, vaneAlignRev))
        : 0;

      let flow = 0;
      if (fwdDrive >= revDrive) {
        const pressure = clamp(Math.max(0, a.rawIntakeSpeed - 14) * edge.weight * (0.35 + fwdDrive), 0, 22);
        b.networkDelta += pressure;
        a.networkDelta -= pressure * 0.14;
        flow = pressure;
      } else {
        const pressure = clamp(Math.max(0, b.rawIntakeSpeed - 14) * edge.weight * (0.35 + revDrive), 0, 22);
        a.networkDelta += pressure;
        b.networkDelta -= pressure * 0.14;
        flow = -pressure;
      }

      // Disturbance propagation when a node becomes unstable or malfunctions
      const aUnstable = a.malfunctionTimer > 0 || a.stability < 30;
      const bUnstable = b.malfunctionTimer > 0 || b.stability < 30;
      edge.disturbed = aUnstable || bUnstable;

      if (aUnstable && b.stabilizeBuffTimer <= 0) {
        const severity = a.malfunctionTimer > 0 ? 9.5 : (30 - a.stability) * 0.28;
        const damperShield = 1 - b.resistance * 0.75;
        b.disturbanceNoise += Math.sin(this.simTime * 7.2 + edge.id) * severity * damperShield;
      }
      if (bUnstable && edge.bidirectional && a.stabilizeBuffTimer <= 0) {
        const severity = b.malfunctionTimer > 0 ? 9.5 : (30 - b.stability) * 0.28;
        const damperShield = 1 - a.resistance * 0.75;
        a.disturbanceNoise += Math.cos(this.simTime * 6.8 + edge.id) * severity * damperShield;
      }

      edge.currentFlow = flow;
    }

    for (let i = 0; i < towers.length; i += 1) {
      towers[i].networkDelta = clamp(towers[i].networkDelta, -14, 24);
    }
  }
}
