/**
 * Eclipse Shadow System (Umbra & Penumbra)
 * Simulates moving solar shadow zones across the observatory balcony and calculates tower coverage.
 */

import { clamp, circleCoverage } from './collision.js';

export class EclipseSystem {
  constructor(config = {}) {
    this.configure(config);
  }

  configure(config = {}) {
    this.enabled = config.enabled ?? false;
    this.zones = (config.zones || []).map((z, idx) => ({
      id: z.id ?? idx + 1,
      originX: z.originX ?? 640,
      originY: z.originY ?? 485,
      rx: z.rx ?? 340,
      ry: z.ry ?? 78,
      speed: z.speed ?? 0.24,
      phase: z.phase ?? 0,
      sweepMode: z.sweepMode ?? 'oscillate', // 'oscillate' | 'orbit' | 'figure8'
      penumbraRadius: z.penumbraRadius ?? 175,
      umbraRadius: z.umbraRadius ?? 78,
      penumbraSuppression: z.penumbraSuppression ?? 0.34,
      umbraSuppression: z.umbraSuppression ?? 0.66,
      x: z.originX ?? 640,
      y: z.originY ?? 485,
      prevX: z.originX ?? 640,
    }));

    this.simTime = 0;
    this.passCount = 0;
    this.activeStatus = this.enabled ? 'APPROACHING' : 'CLEAR';
    this.anyPenumbra = false;
    this.anyUmbra = false;
    this.maxCoverage = 0;
    this.warningActive = false;

    this._positionZones(0);
  }

  _positionZones(t) {
    for (let i = 0; i < this.zones.length; i += 1) {
      const z = this.zones[i];
      z.prevX = z.x;
      const theta = t * z.speed + z.phase;
      if (z.sweepMode === 'orbit') {
        z.x = z.originX + Math.cos(theta) * z.rx;
        z.y = z.originY + Math.sin(theta) * z.ry;
      } else if (z.sweepMode === 'figure8') {
        z.x = z.originX + Math.sin(theta) * z.rx;
        z.y = z.originY + Math.sin(theta * 2) * z.ry;
      } else {
        // Smooth West-East-West pendulum sweep across the balcony
        z.x = z.originX - Math.cos(theta) * z.rx;
        z.y = z.originY + Math.sin(theta * 2) * z.ry * 0.45;
      }
    }
  }

  getPredictedPosition(zone, lookaheadSec = 2.0) {
    const theta = (this.simTime + lookaheadSec) * zone.speed + zone.phase;
    if (zone.sweepMode === 'orbit') {
      return {
        x: zone.originX + Math.cos(theta) * zone.rx,
        y: zone.originY + Math.sin(theta) * zone.ry,
      };
    }
    if (zone.sweepMode === 'figure8') {
      return {
        x: zone.originX + Math.sin(theta) * zone.rx,
        y: zone.originY + Math.sin(theta * 2) * zone.ry,
      };
    }
    return {
      x: zone.originX - Math.cos(theta) * zone.rx,
      y: zone.originY + Math.sin(theta * 2) * zone.ry * 0.45,
    };
  }

  update(dt, game) {
    const towers = game.towers || [];
    if (!this.enabled || this.zones.length === 0) {
      this.activeStatus = 'CLEAR';
      this.anyPenumbra = false;
      this.anyUmbra = false;
      this.maxCoverage = 0;
      this.warningActive = false;
      for (let i = 0; i < towers.length; i += 1) {
        towers[i].penumbraCoverage = 0;
        towers[i].umbraCoverage = 0;
        towers[i].shadowSuppression = 0;
      }
      return;
    }

    this.simTime += dt;
    this._positionZones(this.simTime);

    // Count completed sweeps across observatory center (x=640)
    const primary = this.zones[0];
    if (primary && ((primary.prevX < 640 && primary.x >= 640) || (primary.prevX > 640 && primary.x <= 640))) {
      this.passCount += 1;
    }

    let anyP = false;
    let anyU = false;
    let peak = 0;

    for (let i = 0; i < towers.length; i += 1) {
      const tower = towers[i];
      let pCov = 0;
      let uCov = 0;
      let maxSuppression = 0;

      for (let zIdx = 0; zIdx < this.zones.length; zIdx += 1) {
        const z = this.zones[zIdx];
        const zoneP = circleCoverage(tower.x, tower.y, 26, z.x, z.y, z.penumbraRadius);
        const zoneU = z.umbraRadius > 0
          ? circleCoverage(tower.x, tower.y, 24, z.x, z.y, z.umbraRadius)
          : 0;

        pCov = Math.max(pCov, zoneP);
        uCov = Math.max(uCov, zoneU);

        // Smoothly interpolate suppression between penumbra outer edge and umbra core
        const effectiveP = Math.max(0, zoneP - zoneU);
        const suppression = clamp(
          effectiveP * z.penumbraSuppression + zoneU * z.umbraSuppression,
          0,
          0.78
        );
        maxSuppression = Math.max(maxSuppression, suppression);
      }

      tower.penumbraCoverage = pCov;
      tower.umbraCoverage = uCov;
      tower.shadowSuppression = maxSuppression;

      if (pCov > 0.08) anyP = true;
      if (uCov > 0.08) anyU = true;
      peak = Math.max(peak, pCov, uCov);
    }

    this.anyPenumbra = anyP;
    this.anyUmbra = anyU;
    this.maxCoverage = peak;
    this.warningActive = anyU;

    if (anyU) {
      this.activeStatus = 'UMBRA TOTALITY';
    } else if (anyP) {
      this.activeStatus = 'PENUMBRA TRANSIT';
    } else {
      this.activeStatus = 'SOLAR WINDOW';
    }
  }
}
