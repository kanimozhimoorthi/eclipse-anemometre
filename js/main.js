/**
 * Eclipse Anemometer — Application Entry Point
 * Wires Renderer, InputManager, and Game loop with responsive resize support.
 */

import { Game, GameState } from './game.js';
import { Renderer } from './renderer.js';
import { InputManager } from './input.js';

export function bootApp() {
  const canvas = document.getElementById('game-canvas');
  const statusEl = document.getElementById('boot-status');
  const viewportEl = document.getElementById('viewport-readout');
  const dprEl = document.getElementById('dpr-readout');

  if (!canvas) {
    throw new Error('Missing #game-canvas element.');
  }

  const renderer = new Renderer(canvas);
  const input = new InputManager(canvas, renderer);
  const game = new Game({ renderer, input });

  input.setHandlers({
    shouldTrapNavKeys: () => game.state === GameState.PLAYING,
    onKeyDown: (key) => {
      if (key === 'escape') {
        game.togglePause();
      }
    },
  });

  const syncTelemetry = () => {
    renderer.resize();
    if (viewportEl) {
      viewportEl.textContent = `Viewport: ${renderer.cssWidth}×${renderer.cssHeight}`;
    }
    if (dprEl) {
      dprEl.textContent = `Scale: ${renderer.dpr}x DPR`;
    }
  };

  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(syncTelemetry);
    observer.observe(canvas);
  }
  window.addEventListener('resize', syncTelemetry);

  syncTelemetry();
  game.start();

  if (statusEl) {
    statusEl.textContent = `Engine loop active (${game.state.toUpperCase()}) — Architecture online.`;
  }

  window.__eclipseGame = game;
  return game;
}

window.addEventListener('DOMContentLoaded', bootApp);
