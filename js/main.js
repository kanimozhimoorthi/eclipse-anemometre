/**
 * Eclipse Anemometer — Entry Point
 * Initializes the HTML5 Canvas stage and verifies responsive sizing.
 */

function initFoundation() {
  const canvas = document.getElementById('game-canvas');
  const statusEl = document.getElementById('boot-status');
  if (!canvas) {
    throw new Error('Missing #game-canvas element.');
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('2D rendering context unavailable.');
  }

  function resizeAndPaint() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const width = Math.max(320, Math.floor(rect.width));
    const height = Math.max(240, Math.floor(rect.height));

    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Night sky observatory base backdrop
    const sky = ctx.createRadialGradient(width * 0.5, height * 0.3, 20, width * 0.5, height * 0.45, Math.max(width, height) * 0.85);
    sky.addColorStop(0, '#22184f');
    sky.addColorStop(0.55, '#0e1633');
    sky.addColorStop(1, '#060916');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, width, height);

    // Subtle eclipse halo preview
    const cx = width * 0.5;
    const cy = height * 0.28;
    const r = Math.min(width, height) * 0.11;
    const halo = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, r * 2.2);
    halo.addColorStop(0, 'rgba(251, 191, 36, 0.55)');
    halo.addColorStop(0.5, 'rgba(249, 115, 22, 0.18)');
    halo.addColorStop(1, 'rgba(6, 9, 22, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 2.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#070b1a';
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(251, 191, 36, 0.65)';
    ctx.lineWidth = 2;
    ctx.stroke();

    if (statusEl) {
      statusEl.textContent = `Canvas initialized (${width}x${height} @ ${dpr}x DPR) — Systems ready.`;
    }
  }

  window.addEventListener('resize', resizeAndPaint);
  resizeAndPaint();
}

window.addEventListener('DOMContentLoaded', initFoundation);
