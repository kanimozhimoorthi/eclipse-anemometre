/**
 * HTML5 Canvas Renderer with responsive logical world mapping (1280x720).
 */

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

    this.stars = Array.from({ length: 84 }, (_, i) => ({
      x: ((i * 197 + 43) % 1000) / 1000 * WORLD_WIDTH,
      y: ((i * 313 + 79) % 1000) / 1000 * WORLD_HEIGHT * 0.65,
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

    const scaleX = this.cssWidth / WORLD_WIDTH;
    const scaleY = this.cssHeight / WORLD_HEIGHT;
    const scale = Math.min(scaleX, scaleY);
    this.viewport.scale = scale;
    this.viewport.offsetX = (this.cssWidth - WORLD_WIDTH * scale) * 0.5;
    this.viewport.offsetY = (this.cssHeight - WORLD_HEIGHT * scale) * 0.5;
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

    // Full-bleed sky backdrop across letterboxing regions
    this._drawBackdrop(ctx, game);

    ctx.save();
    ctx.translate(this.viewport.offsetX, this.viewport.offsetY);
    ctx.scale(this.viewport.scale, this.viewport.scale);

    this._drawStarfield(ctx, game.elapsed);
    this._drawCelestialEclipse(ctx, game.elapsed);

    if (game.environmentLayer) {
      game.environmentLayer(ctx, game);
    } else {
      this._drawDefaultBalconyGuide(ctx, game.elapsed);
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
      h * 0.28,
      20,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.9
    );
    const theme = game.skyTint || 'night';
    if (theme === 'morning') {
      sky.addColorStop(0, '#2a2a68');
      sky.addColorStop(0.55, '#132049');
      sky.addColorStop(1, '#080e24');
    } else {
      sky.addColorStop(0, '#231954');
      sky.addColorStop(0.55, '#0e1633');
      sky.addColorStop(1, '#060916');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);
  }

  _drawStarfield(ctx, elapsed) {
    for (let i = 0; i < this.stars.length; i += 1) {
      const s = this.stars[i];
      const twinkle = 0.45 + 0.45 * Math.sin(elapsed * s.speed + s.phase);
      ctx.fillStyle = `rgba(226, 232, 240, ${twinkle.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawCelestialEclipse(ctx, elapsed) {
    const cx = WORLD_WIDTH * 0.5;
    const cy = 148;
    const radius = 58;
    const pulse = 1 + Math.sin(elapsed * 1.4) * 0.04;

    const halo = ctx.createRadialGradient(cx, cy, radius * 0.75, cx, cy, radius * 2.5 * pulse);
    halo.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
    halo.addColorStop(0.45, 'rgba(249, 115, 22, 0.2)');
    halo.addColorStop(1, 'rgba(6, 9, 22, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 2.5 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#070b1a';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  _drawDefaultBalconyGuide(ctx, elapsed) {
    const ctxCenter = WORLD_WIDTH * 0.5;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(ctxCenter, 620, 510, 120, 0, Math.PI, Math.PI * 2);
    ctx.stroke();

    // Subtle rotating architectural calibration ring
    ctx.translate(ctxCenter, 420);
    ctx.rotate(elapsed * 0.22);
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.16)';
    ctx.setLineDash([8, 10]);
    ctx.beginPath();
    ctx.arc(0, 0, 145, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}
