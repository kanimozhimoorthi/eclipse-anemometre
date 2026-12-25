/**
 * Pooled particle engine for wind streams, calibration sparks, and sync bursts.
 * Avoids runtime allocations to maintain steady frame pacing.
 */

export class ParticleSystem {
  constructor(capacity = 260) {
    this.capacity = capacity;
    this.pool = Array.from({ length: capacity }, () => ({
      active: false,
      kind: 'wind',
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 2,
      color: '#38bdf8',
      alpha: 1,
    }));
    this.cursor = 0;
  }

  clear() {
    for (let i = 0; i < this.capacity; i += 1) {
      this.pool[i].active = false;
    }
  }

  spawn({ kind = 'wind', x, y, vx, vy, maxLife = 1.2, size = 2, color = '#38bdf8', alpha = 0.8 }) {
    for (let n = 0; n < this.capacity; n += 1) {
      const idx = (this.cursor + n) % this.capacity;
      const p = this.pool[idx];
      if (!p.active) {
        p.active = true;
        p.kind = kind;
        p.x = x;
        p.y = y;
        p.vx = vx;
        p.vy = vy;
        p.life = 0;
        p.maxLife = Math.max(0.05, maxLife);
        p.size = size;
        p.color = color;
        p.alpha = alpha;
        this.cursor = (idx + 1) % this.capacity;
        return p;
      }
    }
    return null;
  }

  emitBurst(x, y, count = 14, color = '#fbbf24', speed = 95) {
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + ((i % 3) - 1) * 0.14;
      const mag = speed * (0.55 + ((i * 37) % 100) / 140);
      this.spawn({
        kind: 'spark',
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag,
        maxLife: 0.55 + ((i * 19) % 40) / 100,
        size: 2.2 + (i % 3) * 0.8,
        color,
        alpha: 0.95,
      });
    }
  }

  update(dt) {
    for (let i = 0; i < this.capacity; i += 1) {
      const p = this.pool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark') {
        p.vx *= Math.max(0, 1 - 1.8 * dt);
        p.vy *= Math.max(0, 1 - 1.8 * dt);
      }
    }
  }

  render(ctx) {
    ctx.save();
    for (let i = 0; i < this.capacity; i += 1) {
      const p = this.pool[i];
      if (!p.active) continue;
      const progress = p.life / p.maxLife;
      const fade = p.kind === 'wind'
        ? Math.sin(progress * Math.PI)
        : 1 - progress;
      ctx.globalAlpha = Math.max(0, p.alpha * fade);
      if (p.kind === 'wind') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.08, p.y - p.vy * 0.08);
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (1 - progress * 0.4), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }
}
