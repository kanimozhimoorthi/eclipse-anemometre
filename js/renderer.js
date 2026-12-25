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

    this.stars = Array.from({ length: 92 }, (_, i) => ({
      x: ((i * 197 + 43) % 1000) / 1000 * WORLD_WIDTH,
      y: ((i * 313 + 79) % 1000) / 1000 * WORLD_HEIGHT * 0.64,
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

    this._drawBackdrop(ctx, game);

    ctx.save();
    ctx.translate(this.viewport.offsetX, this.viewport.offsetY);
    ctx.scale(this.viewport.scale, this.viewport.scale);

    this._drawStarfield(ctx, game.elapsed);
    this._drawCelestialEclipse(ctx, game.elapsed);

    if (game.environmentLayer) {
      game.environmentLayer(ctx, game);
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
      const twinkle = 0.42 + 0.48 * Math.sin(elapsed * s.speed + s.phase);
      ctx.fillStyle = `rgba(226, 232, 240, ${twinkle.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _drawCelestialEclipse(ctx, elapsed) {
    const cx = WORLD_WIDTH * 0.5 + Math.sin(elapsed * 0.25) * 44;
    const cy = 132 + Math.cos(elapsed * 0.2) * 8;
    const radius = 56;
    const pulse = 1 + Math.sin(elapsed * 1.4) * 0.045;

    const halo = ctx.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius * 2.6 * pulse);
    halo.addColorStop(0, 'rgba(251, 191, 36, 0.62)');
    halo.addColorStop(0.45, 'rgba(249, 115, 22, 0.22)');
    halo.addColorStop(1, 'rgba(6, 9, 22, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, radius * 2.6 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Solar prominence ring
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(cx + 3, cy - 2, radius * 1.02, 0, Math.PI * 2);
    ctx.fill();

    // Lunar umbra disc
    ctx.fillStyle = '#070b1a';
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.lineWidth = 1.8;
    ctx.stroke();
  }

  _drawMenuObservatoryPreview(ctx, elapsed) {
    // Distant sea horizon & gentle tide shimmer
    const tideShift = Math.sin(elapsed * 0.9) * 14;
    const seaGrad = ctx.createLinearGradient(0, 520, 0, WORLD_HEIGHT);
    seaGrad.addColorStop(0, 'rgba(14, 29, 68, 0.45)');
    seaGrad.addColorStop(1, 'rgba(6, 10, 24, 0.92)');
    ctx.fillStyle = seaGrad;
    ctx.fillRect(0, 530, WORLD_WIDTH, WORLD_HEIGHT - 530);

    // Observatory dome balcony deck silhouette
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

    // Sweeping wind indicator ribbons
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

    // Two rotating menu silhouette anemometer towers flanking the balcony
    const menuTowers = [
      { x: 205, y: 555, h: 120, speed: 2.2 },
      { x: 1075, y: 555, h: 120, speed: -2.5 },
      { x: 350, y: 515, h: 86, speed: 1.7 },
      { x: 930, y: 515, h: 86, speed: 2.9 },
    ];

    for (const t of menuTowers) {
      // Mast
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.35)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(t.x, t.y);
      ctx.lineTo(t.x, t.y - t.h);
      ctx.stroke();

      // Base ring
      ctx.fillStyle = 'rgba(56, 189, 248, 0.18)';
      ctx.beginPath();
      ctx.ellipse(t.x, t.y + 4, 26, 9, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rotating 4-cup rotor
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
