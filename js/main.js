/**
 * Eclipse Anemometer — Foundation Entry Point
 * Initializes the responsive HTML5 Canvas stage and verifies viewport telemetry.
 */

function paintObservatoryFoundation(ctx, width, height) {
  const sky = ctx.createRadialGradient(
    width * 0.5,
    height * 0.28,
    18,
    width * 0.5,
    height * 0.45,
    Math.max(width, height) * 0.85
  );
  sky.addColorStop(0, '#231954');
  sky.addColorStop(0.52, '#0e1633');
  sky.addColorStop(1, '#060916');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, height);

  // Deterministic celestial starfield
  ctx.fillStyle = 'rgba(226, 232, 240, 0.65)';
  for (let i = 0; i < 64; i += 1) {
    const sx = ((i * 197 + 43) % 1000) / 1000 * width;
    const sy = ((i * 313 + 79) % 1000) / 1000 * height * 0.68;
    const r = (i % 3) * 0.55 + 0.6;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Solar eclipse corona preview
  const cx = width * 0.5;
  const cy = height * 0.26;
  const radius = Math.min(width, height) * 0.1;
  const halo = ctx.createRadialGradient(cx, cy, radius * 0.72, cx, cy, radius * 2.4);
  halo.addColorStop(0, 'rgba(251, 191, 36, 0.58)');
  halo.addColorStop(0.45, 'rgba(249, 115, 22, 0.2)');
  halo.addColorStop(1, 'rgba(6, 9, 22, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 2.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#070b1a';
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(251, 191, 36, 0.72)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Observatory balcony horizon curve
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(width * 0.5, height * 0.92, width * 0.44, height * 0.16, 0, Math.PI, Math.PI * 2);
  ctx.stroke();
}

export function initFoundation() {
  const canvas = document.getElementById('game-canvas');
  const statusEl = document.getElementById('boot-status');
  const viewportEl = document.getElementById('viewport-readout');
  const dprEl = document.getElementById('dpr-readout');

  if (!canvas) {
    throw new Error('Missing #game-canvas element.');
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D rendering context unavailable.');
  }

  const syncStage = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(300, Math.floor(rect.width || window.innerWidth));
    const height = Math.max(220, Math.floor(rect.height || window.innerHeight));

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    paintObservatoryFoundation(ctx, width, height);

    if (statusEl) {
      statusEl.textContent = 'Observatory Canvas foundation active — Ready for subsystem boot.';
    }
    if (viewportEl) {
      viewportEl.textContent = `Viewport: ${width}×${height}`;
    }
    if (dprEl) {
      dprEl.textContent = `Scale: ${dpr}x DPR`;
    }
  };

  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(syncStage);
    observer.observe(canvas);
  }
  window.addEventListener('resize', syncStage);
  syncStage();
}

window.addEventListener('DOMContentLoaded', initFoundation);
