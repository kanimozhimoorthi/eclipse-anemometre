/**
 * Eclipse Anemometer — Application Entry Point
 * Wires Renderer, InputManager, AudioSystem, UIManager, and Game loop.
 */

import { Game, GameState } from './game.js';
import { Renderer } from './renderer.js';
import { InputManager } from './input.js';
import { AudioSystem } from './audio.js';
import { UIManager } from './ui.js';
import { Tower } from './tower.js';
import { WindSystem } from './windSystem.js';
import { TideSystem } from './tideSystem.js';
import { EclipseSystem } from './eclipseSystem.js';
import { NetworkSystem } from './networkSystem.js';
import { pointInCircle, distance } from './collision.js';

export function bootApp() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    throw new Error('Missing #game-canvas element.');
  }

  const renderer = new Renderer(canvas);
  const input = new InputManager(canvas, renderer);
  const audio = new AudioSystem();
  const game = new Game({ renderer, input });
  const tideSystem = new TideSystem({ enabled: true, ebbDuration: 18, floodDuration: 18, transitionDuration: 3.5 });
  const windSystem = new WindSystem({
    baseSpeed: 44,
    ebbDirectionRad: 0,
    floodDirectionRad: Math.PI,
    gustAmplitude: 2.5,
    spatialGradient: 0.08,
  });
  const eclipseSystem = new EclipseSystem({
    enabled: true,
    zones: [{ originX: 640, originY: 482, rx: 320, ry: 55, speed: 0.35, phase: 1.1, penumbraRadius: 175, umbraRadius: 82 }],
  });
  const networkSystem = new NetworkSystem();
  game.setTideSystem(tideSystem);
  game.setEclipseSystem(eclipseSystem);
  game.setNetworkSystem(networkSystem);
  game.setWindSystem(windSystem);
  game.registerSystem(tideSystem);
  game.registerSystem(eclipseSystem);
  game.registerSystem(networkSystem);
  game.registerSystem(windSystem);

  const createInteractiveTowers = () => [
    new Tower({ id: 1, label: 'T-01 NORTH', x: 395, y: 450, mastHeight: 80, targetSpeed: 48, initialSpeed: 38, sensitivity: 1.0 }),
    new Tower({ id: 2, label: 'T-02 CENTRAL', x: 640, y: 525, mastHeight: 80, targetSpeed: 54, initialSpeed: 44, sensitivity: 1.0 }),
    new Tower({ id: 3, label: 'T-03 EAST', x: 885, y: 460, mastHeight: 80, targetSpeed: 50, initialSpeed: 46, sensitivity: 1.0 }),
  ];

  const startObservatorySession = () => {
    game.skyTint = 'night';
    tideSystem.configure({ enabled: true, ebbDuration: 18, floodDuration: 18, transitionDuration: 3.5 });
    eclipseSystem.configure({
      enabled: true,
      zones: [{ originX: 640, originY: 482, rx: 320, ry: 55, speed: 0.35, phase: 1.1, penumbraRadius: 175, umbraRadius: 82 }],
    });
    networkSystem.configure([
      { from: 1, to: 2, weight: 0.28, bidirectional: true },
      { from: 2, to: 3, weight: 0.28, bidirectional: true },
    ]);
    windSystem.configure({
      baseSpeed: 44,
      ebbDirectionRad: 0,
      floodDirectionRad: Math.PI,
      gustAmplitude: 2.5,
      spatialGradient: 0.08,
    });
    game.setTowers(createInteractiveTowers());
    game.setResources(3);
    game.setState(GameState.PLAYING);
  };

  const ui = new UIManager({
    game,
    audio,
    onStartLevel: () => startObservatorySession(),
  });

  // Periodic HUD refresh during active gameplay
  game.registerSystem({
    update: () => {
      ui.refreshHud();
    },
  });

  let draggingVaneTower = null;

  input.setHandlers({
    shouldTrapNavKeys: () => game.state === GameState.PLAYING,
    onPointerDown: (wx, wy) => {
      if (game.state !== GameState.PLAYING) return;
      for (const tower of game.towers) {
        if (pointInCircle(wx, wy, tower.x, tower.y, 56) || pointInCircle(wx, wy, tower.x, tower.y - tower.mastHeight * 0.6, 56)) {
          game.selectTower(tower.id);
          audio.playClick();
          // Drag near outer vane ring rotates vane directly
          if (distance(wx, wy, tower.x, tower.y) >= 24) {
            draggingVaneTower = tower;
            tower.setVaneAngle(Math.atan2(wy - tower.y, wx - tower.x));
          }
          ui.refreshHud();
          break;
        }
      }
    },
    onPointerMove: (wx, wy, down) => {
      if (game.state !== GameState.PLAYING) return;
      if (down && draggingVaneTower) {
        draggingVaneTower.setVaneAngle(Math.atan2(wy - draggingVaneTower.y, wx - draggingVaneTower.x));
        ui.refreshHud();
        return;
      }
      for (const tower of game.towers) {
        tower.hovered = pointInCircle(wx, wy, tower.x, tower.y, 54);
      }
    },
    onPointerUp: () => {
      draggingVaneTower = null;
    },
    onKeyDown: (key) => {
      if (key === 'escape') {
        if (game.state === GameState.PLAYING || game.state === GameState.PAUSED) {
          game.togglePause();
        } else if (game.state !== GameState.MENU) {
          game.setState(GameState.MENU);
        }
        return;
      }

      if (game.state !== GameState.PLAYING) return;
      const tower = game.selectedTower;

      if (key === 'a' && tower) {
        tower.adjustSensitivity(-0.05);
        ui.refreshHud();
      } else if (key === 'd' && tower) {
        tower.adjustSensitivity(0.05);
        ui.refreshHud();
      } else if (key === 'arrowleft' || key === 'arrowup') {
        game.cycleSelectedTower(-1);
        ui.refreshHud();
      } else if (key === 'arrowright' || key === 'arrowdown') {
        game.cycleSelectedTower(1);
        ui.refreshHud();
      } else if (key === ' ') {
        game.activateStabilizationOnSelected();
        ui.refreshHud();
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

  if (window.location.search.includes('scene=world')) {
    startObservatorySession();
  }

  window.__eclipseApp = { game, renderer, input, audio, ui };
  return window.__eclipseApp;
}

window.addEventListener('DOMContentLoaded', bootApp);
