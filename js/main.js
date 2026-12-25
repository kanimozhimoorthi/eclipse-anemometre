/**
 * Eclipse Anemometer — Application Entry Point
 * Wires Renderer, InputManager, AudioSystem, UIManager, and Game loop.
 */

import { Game, GameState } from './game.js';
import { Renderer } from './renderer.js';
import { InputManager } from './input.js';
import { AudioSystem } from './audio.js';
import { UIManager } from './ui.js';

export function bootApp() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    throw new Error('Missing #game-canvas element.');
  }

  const renderer = new Renderer(canvas);
  const input = new InputManager(canvas, renderer);
  const audio = new AudioSystem();
  const game = new Game({ renderer, input });

  const ui = new UIManager({
    game,
    audio,
    onStartLevel: () => {
      // Campaign gameplay world starts in upcoming milestones; open Level Select cleanly for now
      game.setState(GameState.LEVEL_SELECT);
    },
  });

  input.setHandlers({
    shouldTrapNavKeys: () => game.state === GameState.PLAYING,
    onKeyDown: (key) => {
      if (key === 'escape') {
        if (game.state === GameState.PLAYING || game.state === GameState.PAUSED) {
          game.togglePause();
        } else if (game.state !== GameState.MENU) {
          game.setState(GameState.MENU);
        }
      }
    },
  });

  const handleResize = () => renderer.resize();
  if (typeof ResizeObserver !== 'undefined') {
    const observer = new ResizeObserver(handleResize);
    observer.observe(canvas);
  }
  window.addEventListener('resize', handleResize);

  handleResize();
  game.start();

  window.__eclipseApp = { game, renderer, input, audio, ui };
  return window.__eclipseApp;
}

window.addEventListener('DOMContentLoaded', bootApp);
