/**
 * HTML5 Canvas Renderer with responsive logical world mapping (1280x720).
 * Renders sky, solar eclipse, ocean horizon, observatory dome, balcony deck,
 * interactive anemometer towers, radial wind-speed gauges, and vane indicators.
 */

import { GameState } from './game.js';
import { clamp } from './collision.js';

export const WORLD_WIDTH = 1280;
export const WORLD_HEIGHT = 720;

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    if (!this.ctx) {
      throw new Error('Unable to acquire Canvas 2D context.');
    }

    this.dpr = 1;
    this.cssWidth = WORLD_WIDTH;
    this.cssHeight = WORLD_HEIGHT;
    this.viewport = {
      scale: 1,
      offsetX: 0,
      offsetY: 0,
      worldWidth: WORLD_WIDTH,
      worldHeight: WORLD_HEIGHT,
    };

    this.stars = Array.from({ length: 96 }, (_, i) => ({
      x: ((i * 197 + 43) % 1000) / 1000 * WORLD_WIDTH,
      y: ((i * 313 + 79) % 1000) / 1000 * WORLD_HEIGHT * 0.56,
      r: (i % 3) * 0.55 + 0.65,
      phase: (i * 0.71) % (Math.PI * 2),
      speed: 0.7 + (i % 5) * 0.25,
    }));

    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.cssWidth = Math.max(300, Math.floor(rect.width || window.innerWidth));
    this.cssHeight = Math.max(200, Math.floor(rect.height || window.innerHeight));

    this.canvas.width = Math.floor(this.cssWidth * this.dpr);
    this.canvas.height = Math.floor(this.cssHeight * this.dpr);

    // Reserve non-overlapping space for the Tower Calibration panel during gameplay
    const rightReserve = this.cssWidth >= 920 ? 330 : 0;
    const bottomReserve = this.cssWidth < 768 ? 260 : 0;
    const availW = Math.max(280, this.cssWidth - rightReserve);
    const availH = Math.max(200, this.cssHeight - bottomReserve);

    const scaleX = availW / WORLD_WIDTH;
    const scaleY = availH / WORLD_HEIGHT;
    const scale = Math.min(scaleX, scaleY);
    this.viewport.scale = scale;
    this.viewport.offsetX = (availW - WORLD_WIDTH * scale) * 0.5;
    this.viewport.offsetY = (availH - WORLD_HEIGHT * scale) * 0.5;
  }

  screenToWorld(screenX, screenY) {
    return {
      x: (screenX - this.viewport.offsetX) / this.viewport.scale,
      y: (screenY - this.viewport.offsetY) / this.viewport.scale,
    };
  }

  render(game) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    this._drawBackdrop(ctx, game);

    ctx.save();
    ctx.translate(this.viewport.offsetX, this.viewport.offsetY);
    ctx.scale(this.viewport.scale, this.viewport.scale);

    this._drawStarfield(ctx, game.elapsed, game.skyTint);
    this._drawCelestialEclipse(ctx, game.elapsed, game.skyTint);

    const inWorld = game.state !== GameState.MENU &&
      game.state !== GameState.LEVEL_SELECT &&
      game.state !== GameState.HOW_TO_PLAY &&
      game.state !== GameState.SETTINGS;

    if (inWorld) {
      this._drawObservatoryWorld(ctx, game);
    } else {
      this._drawMenuObservatoryPreview(ctx, game.elapsed);
    }

    if (game.particles) {
      game.particles.render(ctx);
    }

    ctx.restore();
  }

  _drawBackdrop(ctx, game) {
    const w = this.cssWidth;
    const h = this.cssHeight;
    const sky = ctx.createRadialGradient(
      w * 0.5,
      h * 0.25,
      20,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.92
    );
    const theme = game.skyTint || 'night';
    if (theme === 'morning') {
      sky.addColorStop(0, '#334185');
      sky.addColorStop(0.5, '#19295c');
      sky.addColorStop(1, '#09112b');
    } else if (theme === 'coastal') {
      sky.addColorStop(0, '#2a225d');
      sky.addColorStop(0.55, '#111d42');
      sky.addColorStop(1, '#070b1e');
    } else {
      sky.addColorStop(0, '#231954');
      sky.addColorStop(0.55, '#0e1633');
      sky.addColorStop(1, '#060916');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
  }

  _drawStarfield(ctx, elapsed, skyTint) {
    const dim = skyTint === 'morning' ? 0.35 : 1;
    for (let i = 0; i < this.stars.length; i += 1) {
      const s = this.stars[i];
      const twinkle = (0.42 + 0.48 * Math.sin(elapsed * s.speed + s.phase)) * dim;
      ctx.fillStyle = `rgba(226, 232, 240, ${twinkle.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawCelestialEclipse(ctx, elapsed, skyTint) {
    const cx = WORLD_WIDTH * 0.5 + Math.sin(elapsed * 0.22) * 32;
    const cy = 112 + Math.cos(elapsed * 0.18) * 6;
    const radius = 44;
    const pulse = 1 + Math.sin(elapsed * 1.4) * 0.04;

    const halo = ctx.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius * 2.5 * pulse);
    if (skyTint === 'morning') {
      halo.addColorStop(0, 'rgba(253, 224, 71, 0.72)');
      halo.addColorStop(0.45, 'rgba(251, 191, 36, 0.25)');
      halo.addColorStop(1, 'rgba(25, 41, 92, 0)');
    } else {
      halo.addColorStop(0, 'rgba(251, 191, 36, 0.62)');
      halo.addColorStop(0.45, 'rgba(249, 115, 22, 0.22)');
      halo.addColorStop(1, 'rgba(6, 9, 22, 0)');
    }
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 2.5 * pulse, 0, Math.PI * 2);
    ctx.fill();

    if (skyTint === 'morning') {
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.92, 0, Math.PI * 2);
      ctx.fill();
      return;
    }

    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(cx + 2.5, cy - 1.5, radius * 1.02, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#070b1a';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  _drawObservatoryWorld(ctx, game) {
    this._drawOceanHorizon(ctx, game.elapsed, game.tideVisualShift || 0, game.tideSystem);
    this._drawObservatoryDome(ctx, game.elapsed);
    this._drawBalconyDeck(ctx);
    this._drawEclipseShadows(ctx, game.eclipseSystem, game.elapsed);
    this._drawNetworkConduits(ctx, game);
    this._drawWindDirectionVectors(ctx, game);
    this._drawTideMarker(ctx, game.tideSystem);

    if (game.environmentLayer) {
      game.environmentLayer(ctx, game);
    }

    const towers = game.towers || [];
    for (let i = 0; i < towers.length; i += 1) {
      this._drawTower(ctx, towers[i], game.elapsed);
    }
  }

  _drawNetworkConduits(ctx, game) {
    const net = game.networkSystem;
    const towers = game.towers || [];
    if (!net || net.connections.length === 0 || towers.length === 0) return;

    const byId = new Map();
    for (const t of towers) byId.set(t.id, t);

    ctx.save();
    for (let i = 0; i < net.connections.length; i += 1) {
      const edge = net.connections[i];
      const a = byId.get(edge.from);
      const b = byId.get(edge.to);
      if (!a || !b) continue;

      const selectedHighlight = a.selected || b.selected;
      const flow = edge.currentFlow;
      const absFlow = Math.abs(flow);

      // Outer conduit casing
      ctx.strokeStyle = edge.disturbed
        ? 'rgba(244, 63, 94, 0.5)'
        : (selectedHighlight ? 'rgba(251, 191, 36, 0.55)' : 'rgba(56, 189, 248, 0.3)');
      ctx.lineWidth = selectedHighlight ? 5 : 3.5;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Inner pressurized channel line
      ctx.strokeStyle = edge.disturbed ? '#f43f5e' : (flow < 0 ? '#fbbf24' : '#38bdf8');
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      // Animated pressure flow pulses
      const pulseCount = 3;
      const dirSign = flow >= 0 ? 1 : -1;
      const pulseSpeed = (0.35 + Math.min(1.2, absFlow * 0.05)) * dirSign;
      for (let p = 0; p < pulseCount; p += 1) {
        let t = (game.elapsed * pulseSpeed + p / pulseCount) % 1;
        if (t < 0) t += 1;
        const px = a.x + (b.x - a.x) * t;
        const py = a.y + (b.y - a.y) * t;
        ctx.fillStyle = edge.disturbed ? '#fda4af' : (flow < 0 ? '#fde68a' : '#7dd3fc');
        ctx.beginPath();
        ctx.arc(px, py, selectedHighlight ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
      }

      // Direction arrow badge at midpoint for unidirectional or highlighted edges
      if (!edge.bidirectional || selectedHighlight) {
        const mx = (a.x + b.x) * 0.5;
        const my = (a.y + b.y) * 0.5;
        const angle = Math.atan2(b.y - a.y, b.x - a.x) + (flow < 0 ? Math.PI : 0);
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(angle);
        ctx.fillStyle = edge.disturbed ? '#f43f5e' : '#e0f2fe';
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-4, -4.5);
        ctx.lineTo(-4, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  _drawEclipseShadows(ctx, eclipseSystem, elapsed) {
    if (!eclipseSystem || !eclipseSystem.enabled || eclipseSystem.zones.length === 0) return;

    ctx.save();
    // Clip shadows cleanly to observatory balcony footprint + gentle atmospheric apron
    ctx.beginPath();
    ctx.ellipse(WORLD_WIDTH * 0.5, 490, 508, 192, 0, 0, Math.PI * 2);
    ctx.clip();

    for (let i = 0; i < eclipseSystem.zones.length; i += 1) {
      const z = eclipseSystem.zones[i];

      // Subtle dashed trajectory guide across deck
      ctx.save();
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.2)';
      ctx.lineWidth = 1.4;
      ctx.setLineDash([6, 8]);
      ctx.beginPath();
      if (z.sweepMode === 'orbit') {
        ctx.ellipse(z.originX, z.originY, z.rx, z.ry, 0, 0, Math.PI * 2);
      } else {
        ctx.moveTo(z.originX - z.rx, z.originY);
        ctx.lineTo(z.originX + z.rx, z.originY);
      }
      ctx.stroke();
      ctx.restore();

      // Predicted position marker (2s lookahead)
      const pred = eclipseSystem.getPredictedPosition(z, 2.2);
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.28)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([3, 5]);
      ctx.beginPath();
      ctx.ellipse(pred.x, pred.y, z.umbraRadius > 0 ? z.umbraRadius * 0.65 : z.penumbraRadius * 0.35, 16, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Penumbra partial-shadow gradient
      const penGrad = ctx.createRadialGradient(z.x, z.y, z.umbraRadius * 0.4, z.x, z.y, z.penumbraRadius);
      penGrad.addColorStop(0, 'rgba(18, 10, 42, 0.72)');
      penGrad.addColorStop(0.55, 'rgba(28, 16, 58, 0.54)');
      penGrad.addColorStop(0.88, 'rgba(249, 115, 22, 0.16)');
      penGrad.addColorStop(1, 'rgba(6, 9, 22, 0)');
      ctx.fillStyle = penGrad;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.penumbraRadius, 0, Math.PI * 2);
      ctx.fill();

      // Penumbra rim ring
      ctx.strokeStyle = 'rgba(249, 115, 22, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(z.x, z.y, z.penumbraRadius - 2, 0, Math.PI * 2);
      ctx.stroke();

      // Umbra deep core (if total eclipse zone)
      if (z.umbraRadius > 0) {
        const pulse = 1 + Math.sin(elapsed * 3.1 + i) * 0.025;
        const umbGrad = ctx.createRadialGradient(z.x, z.y, 4, z.x, z.y, z.umbraRadius * pulse);
        umbGrad.addColorStop(0, 'rgba(3, 5, 14, 0.92)');
        umbGrad.addColorStop(0.75, 'rgba(7, 8, 26, 0.84)');
        umbGrad.addColorStop(1, 'rgba(28, 16, 58, 0)');
        ctx.fillStyle = umbGrad;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.umbraRadius * pulse, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(z.x, z.y, z.umbraRadius * pulse, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawWindDirectionVectors(ctx, game) {
    const wind = game.windSystem;
    const dir = wind ? wind.directionRad : (game.ambientWindDir || 0);
    const speed = wind ? wind.currentSpeed : (game.ambientWindSpeed || 40);
    const phase = wind ? wind.phase : 'ebb';
    const color = phase === 'flood' ? '#fbbf24' : (phase === 'transition' ? '#f97316' : '#38bdf8');

    ctx.save();
    // Subtle directional chevrons floating across the deck perimeter
    const cx = WORLD_WIDTH * 0.5;
    const cy = 490;
    const chevronCount = 6;
    const drift = ((game.elapsed * (35 + speed * 0.9)) % 90) / 90;

    for (let i = 0; i < chevronCount; i += 1) {
      const lane = (i - (chevronCount - 1) * 0.5) * 85;
      const travel = ((i * 0.37 + drift) % 1) * 760 - 380;
      const cosD = Math.cos(dir);
      const sinD = Math.sin(dir);
      const px = cx + cosD * travel - sinD * lane;
      const py = cy + sinD * travel * 0.36 + cosD * lane * 0.36;

      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(Math.atan2(sinD * 0.45, cosD));
      ctx.strokeStyle = color;
      ctx.globalAlpha = 0.35 * Math.sin(((travel + 380) / 760) * Math.PI);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-10, -7);
      ctx.lineTo(4, 0);
      ctx.lineTo(-10, 7);
      ctx.stroke();
      ctx.restore();
    }

    // Balcony Compass Vector Indicator (top-left of deck)
    const compX = 148;
    const compY = 305;
    ctx.fillStyle = 'rgba(10, 16, 38, 0.85)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(compX, compY, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.save();
    ctx.translate(compX, compY);
    ctx.rotate(dir);
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(-18, 0);
    ctx.lineTo(18, 0);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(22, 0);
    ctx.lineTo(11, -6);
    ctx.lineTo(11, 6);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 11px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(`WIND ${Math.round(speed)}kt`, compX, compY + 48);
    ctx.restore();
  }

  _drawOceanHorizon(ctx, elapsed, tideShift = 0, tideSystem = null) {
    const tideRise = tideSystem ? tideSystem.tideLevel * 14 : 0;
    const horizonY = 395 - tideRise;
    const extraBottom = Math.max(WORLD_HEIGHT, (this.cssHeight - this.viewport.offsetY) / this.viewport.scale + 10);
    const extraLeft = Math.min(0, -this.viewport.offsetX / this.viewport.scale - 10);
    const extraWidth = Math.max(WORLD_WIDTH, this.cssWidth / this.viewport.scale + 20);
    const seaGrad = ctx.createLinearGradient(0, horizonY, 0, WORLD_HEIGHT);
    if (tideSystem && tideSystem.blendFactor > 0.5) {
      seaGrad.addColorStop(0, 'rgba(34, 46, 94, 0.72)');
      seaGrad.addColorStop(0.5, 'rgba(18, 28, 62, 0.9)');
      seaGrad.addColorStop(1, 'rgba(6, 9, 22, 0.98)');
    } else {
      seaGrad.addColorStop(0, 'rgba(15, 38, 84, 0.68)');
      seaGrad.addColorStop(0.5, 'rgba(10, 22, 52, 0.88)');
      seaGrad.addColorStop(1, 'rgba(5, 9, 22, 0.98)');
    }
    ctx.fillStyle = seaGrad;
    ctx.fillRect(extraLeft, horizonY, extraWidth, extraBottom - horizonY);

    ctx.strokeStyle = tideSystem && tideSystem.warningActive
      ? 'rgba(249, 115, 22, 0.45)'
      : 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(extraLeft, horizonY);
    ctx.lineTo(extraLeft + extraWidth, horizonY);
    ctx.stroke();

    ctx.save();
    ctx.strokeStyle = tideSystem && tideSystem.blendFactor > 0.5
      ? 'rgba(251, 191, 36, 0.18)'
      : 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1.4;
    for (let row = 0; row < 4; row += 1) {
      const y = horizonY + 18 + row * 16;
      const offset = ((tideShift * (1 + row * 0.2)) % 120 + 120) % 120 - 60;
      ctx.beginPath();
      for (let x = extraLeft - 60; x <= extraLeft + extraWidth + 60; x += 60) {
        const wy = y + Math.sin((x + offset) * 0.03 + row) * 3;
        if (x === extraLeft - 60) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawTideMarker(ctx, tideSystem) {
    if (!tideSystem || !tideSystem.enabled) return;
    const x = 148;
    const y = 415;
    const barW = 14;
    const barH = 72;

    ctx.save();
    ctx.fillStyle = 'rgba(10, 16, 38, 0.85)';
    ctx.strokeStyle = tideSystem.warningActive ? '#f97316' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - 24, y - 48, 48, 108, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(x - barW * 0.5, y - barH * 0.5, barW, barH);

    const fillH = Math.max(8, barH * tideSystem.tideLevel);
    ctx.fillStyle = tideSystem.phase === 'flood' ? '#fbbf24' : '#38bdf8';
    ctx.fillRect(x - barW * 0.5, y + barH * 0.5 - fillH, barW, fillH);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(tideSystem.phase.toUpperCase(), x, y - 38);
    ctx.fillText(`${tideSystem.countdown.toFixed(1)}s`, x, y + 51);
    ctx.restore();
  }

  _drawObservatoryDome(ctx, elapsed) {
    const cx = WORLD_WIDTH * 0.5;
    const baseY = 398;

    ctx.save();
    const domeGrad = ctx.createLinearGradient(cx, 175, cx, baseY);
    domeGrad.addColorStop(0, '#1e2752');
    domeGrad.addColorStop(0.6, '#121a3c');
    domeGrad.addColorStop(1, '#0c122d');
    ctx.fillStyle = domeGrad;
    ctx.beginPath();
    ctx.arc(cx, baseY, 176, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(203, 213, 225, 0.28)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.18)';
    ctx.lineWidth = 1.5;
    for (const rx of [-115, -55, 0, 55, 115]) {
      ctx.beginPath();
      ctx.moveTo(cx + rx * 0.2, 224);
      ctx.quadraticCurveTo(cx + rx * 0.9, 300, cx + rx, baseY);
      ctx.stroke();
    }

    ctx.fillStyle = '#070b1a';
    ctx.beginPath();
    ctx.roundRect(cx - 26, 224, 52, 86, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.45)';
    ctx.stroke();

    const beaconAlpha = 0.45 + 0.35 * Math.sin(elapsed * 2.2);
    ctx.fillStyle = `rgba(251, 191, 36, ${beaconAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(cx, 218, 4.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#0c132e';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
    ctx.beginPath();
    ctx.roundRect(cx - 320, 344, 150, 54, [10, 0, 0, 0]);
    ctx.roundRect(cx + 170, 344, 150, 54, [0, 10, 0, 0]);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  _drawBalconyDeck(ctx) {
    const cx = WORLD_WIDTH * 0.5;
    const cy = 490;
    const rx = 490;
    const ry = 175;

    ctx.save();
    ctx.fillStyle = 'rgba(4, 7, 18, 0.72)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 20, rx + 8, ry + 6, 0, 0, Math.PI * 2);
    ctx.fill();

    const deckGrad = ctx.createRadialGradient(cx, cy - 40, 40, cx, cy, rx);
    deckGrad.addColorStop(0, '#1e294f');
    deckGrad.addColorStop(0.68, '#121b39');
    deckGrad.addColorStop(1, '#0b1128');
    ctx.fillStyle = deckGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
    ctx.lineWidth = 3;
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1.2;
    for (const factor of [0.78, 0.54, 0.3]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx * factor, ry * factor, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    for (let i = 0; i < 8; i += 1) {
      const a = (Math.PI * 2 * i) / 8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * rx * 0.2, cy + Math.sin(a) * ry * 0.2);
      ctx.lineTo(cx + Math.cos(a) * rx * 0.96, cy + Math.sin(a) * ry * 0.96);
      ctx.stroke();
    }

    ctx.fillStyle = 'rgba(203, 213, 225, 0.42)';
    ctx.font = '600 13px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', cx, cy - ry + 18);
    ctx.fillText('S', cx, cy + ry - 18);
    ctx.fillText('W', cx - rx + 26, cy);
    ctx.fillText('E', cx + rx - 26, cy);

    ctx.restore();
  }

  _drawTower(ctx, tower, elapsed) {
    const { x, y, mastHeight } = tower;
    const hubY = y - mastHeight;
    const inRange = tower.isInTargetRange;

    ctx.save();
    // Base mounting shadow
    ctx.fillStyle = 'rgba(4, 7, 18, 0.58)';
    ctx.beginPath();
    ctx.ellipse(x, y + 6, 36, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    // Directional vane alignment ring & handle
    ctx.strokeStyle = tower.selected ? 'rgba(56, 189, 248, 0.55)' : 'rgba(148, 163, 184, 0.26)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x, y, 42, 0, Math.PI * 2);
    ctx.stroke();

    const vx = x + Math.cos(tower.vaneAngle) * 42;
    const vy = y + Math.sin(tower.vaneAngle) * 42;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(tower.vaneAngle) * 18, y + Math.sin(tower.vaneAngle) * 18);
    ctx.lineTo(vx, vy);
    ctx.stroke();

    ctx.fillStyle = tower.selected ? '#fbbf24' : '#38bdf8';
    ctx.beginPath();
    ctx.arc(vx, vy, tower.selected ? 5.5 : 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Alloy mounting plinth
    ctx.fillStyle = '#182449';
    ctx.strokeStyle = inRange
      ? '#34d399'
      : (tower.selected ? '#fbbf24' : 'rgba(203, 213, 225, 0.52)');
    ctx.lineWidth = tower.selected || inRange ? 2.6 : 1.6;
    ctx.beginPath();
    ctx.ellipse(x, y, 27, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Selection or calibration pulse ring
    if (tower.selected || tower.hovered || tower.calibratedFlash > 0) {
      const pulse = 1 + Math.sin(elapsed * 4.5) * 0.04;
      ctx.strokeStyle = tower.calibratedFlash > 0
        ? `rgba(52, 211, 153, ${tower.calibratedFlash.toFixed(2)})`
        : (tower.selected ? 'rgba(251, 191, 36, 0.85)' : 'rgba(56, 189, 248, 0.65)');
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x, y, 48 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Tapered lattice mast
    ctx.strokeStyle = inRange ? '#a7f3d0' : '#94a3b8';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(x - 10, y);
    ctx.lineTo(x - 3, hubY);
    ctx.moveTo(x + 10, y);
    ctx.lineTo(x + 3, hubY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 1.4;
    for (let step = 0.25; step < 0.9; step += 0.25) {
      const sy = y - mastHeight * step;
      const halfW = 10 - 7 * step;
      ctx.beginPath();
      ctx.moveTo(x - halfW, sy);
      ctx.lineTo(x + halfW, sy);
      ctx.stroke();
    }

    // Rotating 4-cup anemometer rotor
    ctx.save();
    ctx.translate(x, hubY);
    ctx.rotate(tower.rotorAngle);
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.2;
    for (let b = 0; b < 4; b += 1) {
      const angle = (Math.PI * 0.5) * b;
      const bx = Math.cos(angle) * 23;
      const by = Math.sin(angle) * 23;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(bx, by);
      ctx.stroke();

      ctx.fillStyle = b % 2 === 0 ? '#38bdf8' : (inRange ? '#34d399' : '#fbbf24');
      ctx.beginPath();
      ctx.arc(bx, by, 4.8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#e2e8f0';
    ctx.beginPath();
    ctx.arc(0, 0, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Compact radial wind-speed dial gauge above/beside mast
    this._drawTowerGauge(ctx, tower, x, hubY - 46);

    // Stabilization aura ring
    if (tower.stabilizeBuffTimer > 0) {
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.setLineDash([6, 4]);
      ctx.beginPath();
      ctx.arc(x, y, 52, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // Malfunction warning halo
    if (tower.isMalfunctioning) {
      const warnAlpha = 0.45 + 0.4 * Math.sin(elapsed * 10);
      ctx.strokeStyle = `rgba(244, 63, 94, ${warnAlpha.toFixed(2)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 54, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Tower name & stability bar below plinth
    ctx.fillStyle = tower.isMalfunctioning ? '#fda4af' : (inRange ? '#6ee7b7' : '#f1f5f9');
    ctx.font = '700 12px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(tower.label, x, y + 34);

    if (tower.stabilityEnabled) {
      const barW = 54;
      const barH = 5;
      const bx = x - barW * 0.5;
      const by = y + 41;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.fillRect(bx, by, barW, barH);
      const ratio = clamp(tower.stability / 100, 0, 1);
      ctx.fillStyle = tower.stability < 30 ? '#f43f5e' : (tower.stability < 60 ? '#fbbf24' : '#34d399');
      ctx.fillRect(bx, by, barW * ratio, barH);
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx, by, barW, barH);
    }

    if (tower.isMalfunctioning) {
      ctx.fillStyle = '#fb7185';
      ctx.font = '700 10px ui-monospace, monospace';
      ctx.fillText(`FAULT ${tower.malfunctionTimer.toFixed(1)}s`, x, y + 58);
    } else if (tower.umbraCoverage > 0.08 || tower.penumbraCoverage > 0.08) {
      const isU = tower.umbraCoverage > 0.08;
      const pct = Math.round((isU ? tower.umbraCoverage : tower.penumbraCoverage) * 100);
      ctx.fillStyle = isU ? '#fb7185' : '#fbbf24';
      ctx.font = '700 10px ui-monospace, monospace';
      ctx.fillText(`${isU ? 'UMBRA' : 'PENUMBRA'} ${pct}%`, x, y + 58);
    }

    ctx.restore();
  }

  _drawTowerGauge(ctx, tower, gx, gy) {
    const r = 24;
    const maxSpeed = 100;
    const startAngle = Math.PI * 0.75;
    const sweep = Math.PI * 1.5;

    ctx.save();
    ctx.fillStyle = 'rgba(8, 13, 33, 0.92)';
    ctx.strokeStyle = tower.isInTargetRange
      ? '#34d399'
      : (tower.selected ? '#fbbf24' : 'rgba(148, 163, 184, 0.45)');
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gx, gy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Dial base track
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(gx, gy, r - 5, startAngle, startAngle + sweep);
    ctx.stroke();

    // Target tolerance green arc
    const tLow = clamp((tower.targetSpeed - tower.tolerance) / maxSpeed, 0, 1);
    const tHigh = clamp((tower.targetSpeed + tower.tolerance) / maxSpeed, 0, 1);
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(gx, gy, r - 5, startAngle + tLow * sweep, startAngle + tHigh * sweep);
    ctx.stroke();

    // Needle
    const valRatio = clamp(tower.measuredSpeed / maxSpeed, 0, 1);
    const needleAngle = startAngle + valRatio * sweep;
    ctx.strokeStyle = tower.isInTargetRange ? '#34d399' : '#f97316';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(needleAngle) * (r - 6), gy + Math.sin(needleAngle) * (r - 6));
    ctx.stroke();

    // Speed readout pill below dial
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '700 10px ui-monospace, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(tower.measuredSpeed)}kt`, gx, gy + 13);

    ctx.restore();
  }

  _drawMenuObservatoryPreview(ctx, elapsed) {
    const tideShift = Math.sin(elapsed * 0.9) * 14;
    const seaGrad = ctx.createLinearGradient(0, 520, 0, WORLD_HEIGHT);
    seaGrad.addColorStop(0, 'rgba(14, 29, 68, 0.45)');
    seaGrad.addColorStop(1, 'rgba(6, 10, 24, 0.92)');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 530, WORLD_WIDTH, WORLD_HEIGHT - 530);

    ctx.save();
    ctx.fillStyle = 'rgba(12, 18, 43, 0.85)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(WORLD_WIDTH * 0.5, 620, 530, 125, 0, Math.PI, Math.PI * 2);
    ctx.lineTo(WORLD_WIDTH * 0.5 + 530, WORLD_HEIGHT);
    ctx.lineTo(WORLD_WIDTH * 0.5 - 530, WORLD_HEIGHT);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    for (let i = 0; i < 4; i += 1) {
      const y = 340 + i * 52;
      const offset = ((elapsed * (90 + i * 18) + i * 260) % (WORLD_WIDTH + 240)) - 120;
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(56, 189, 248, 0.26)' : 'rgba(251, 191, 36, 0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(offset - 70, y + Math.sin(elapsed * 2 + i) * 6);
      ctx.quadraticCurveTo(offset, y - 8, offset + 70, y + Math.cos(elapsed * 2 + i) * 6);
      ctx.stroke();
    }

    const menuTowers = [
      { x: 205, y: 555, h: 120, speed: 2.2 },
      { x: 1075, y: 555, h: 120, speed: -2.5 },
      { x: 350, y: 515, h: 86, speed: 1.7 },
      { x: 930, y: 515, h: 86, speed: 2.9 },
    ];

    for (const t of menuTowers) {
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(t.x, t.y - t.h);
      ctx.stroke();

      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + 4, 26, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      const rotorY = t.y - t.h;
      const angle = elapsed * t.speed + tideShift * 0.01;
      ctx.save();
      ctx.translate(t.x, rotorY);
      ctx.rotate(angle);
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.55)';
      ctx.lineWidth = 2;
      for (let b = 0; b < 4; b += 1) {
        const a = (Math.PI * 0.5) * b;
        const bx = Math.cos(a) * 24;
        const by = Math.sin(a) * 24;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(bx, by);
        ctx.stroke();
        ctx.fillStyle = b % 2 === 0 ? 'rgba(56, 189, 248, 0.72)' : 'rgba(251, 191, 36, 0.72)';
        ctx.beginPath();
        ctx.arc(bx, by, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }
}
