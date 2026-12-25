/**
 * Eclipse Anemometer — Application Entry Point
 * Wires Renderer, InputManager, AudioSystem, Physics Subsystems, LevelManager, UIManager, and Game loop.
 */

import { Game, GameState } from './game.js';
import { Renderer } from './renderer.js';
import { InputManager } from './input.js';
import { AudioSystem } from './audio.js';
import { UIManager } from './ui.js';
import { WindSystem } from './windSystem.js';
import { TideSystem } from './tideSystem.js';
import { EclipseSystem } from './eclipseSystem.js';
import { NetworkSystem } from './networkSystem.js';
import { LevelManager } from './levelManager.js';
import { SaveSystem } from './saveSystem.js';
import { pointInCircle, distance } from './collision.js';

export function bootApp() {
  const canvas = document.getElementById('game-canvas');
  if (!canvas) {
    throw new Error('Missing #game-canvas element.');
  }

  const saveSystem = new SaveSystem();
  const renderer = new Renderer(canvas);
  const input = new InputManager(canvas, renderer);
  const audio = new AudioSystem();
  audio.settings = { ...saveSystem.data.settings };
  const game = new Game({ renderer, input });

  const tideSystem = new TideSystem({ enabled: false });
  const windSystem = new WindSystem({ baseSpeed: 42 });
  const eclipseSystem = new EclipseSystem({ enabled: false, zones: [] });
  const networkSystem = new NetworkSystem();
  let ui = null;
  const levelManager = new LevelManager({
    game,
    audio,
    saveSystem,
    onLevelComplete: (summary) => ui?.showVictoryScreen(summary),
    onLevelFail: (summary) => ui?.showGameOverScreen(summary),
  });

  // Audio warnings on tide reversal and eclipse totality
  game.onTideTransitionStart = () => {
    audio.playTideWarning();
    game.showFeedback('Tide reversing! Align anemometer vanes for incoming current.', 3.2);
  };
  let wasInUmbra = false;
  game.registerSystem({
    update: () => {
      const inUmbra = Boolean(game.eclipseSystem?.anyUmbra);
      if (inUmbra && !wasInUmbra) {
        audio.playEclipseWarning();
      }
      wasInUmbra = inUmbra;
    },
  });

  game.setTideSystem(tideSystem);
  game.setEclipseSystem(eclipseSystem);
  game.setNetworkSystem(networkSystem);
  game.setWindSystem(windSystem);
  game.setLevelManager(levelManager);

  game.registerSystem(tideSystem);
  game.registerSystem(eclipseSystem);
  game.registerSystem(networkSystem);
  game.registerSystem(windSystem);
  game.registerSystem(levelManager);

  ui = new UIManager({
    game,
    audio,
    saveSystem,
    onStartLevel: (levelId) => levelManager.loadLevel(levelId),
    onCalibrate: () => {
      levelManager.recordAdjustment();
      audio.playCalibrate();
    },
  });

  // Throttled HUD refresh during active gameplay (~16 Hz) for smooth mobile & desktop performance
  let hudRefreshAccum = 0;
  game.registerSystem({
    update: (dt) => {
      hudRefreshAccum += dt;
      if (hudRefreshAccum >= 0.06) {
        hudRefreshAccum = 0;
        ui.refreshHud();
      }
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
          if (distance(wx, wy, tower.x, tower.y) >= 24) {
            draggingVaneTower = tower;
            tower.setVaneAngle(Math.atan2(wy - tower.y, wx - tower.x));
            levelManager.recordAdjustment();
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
        levelManager.recordAdjustment();
        ui.refreshHud();
      } else if (key === 'd' && tower) {
        tower.adjustSensitivity(0.05);
        levelManager.recordAdjustment();
        ui.refreshHud();
      } else if (key === 'r') {
        levelManager.restartLevel();
      } else if (key === 'arrowleft' || key === 'arrowup') {
        game.cycleSelectedTower(-1);
        ui.refreshHud();
      } else if (key === 'arrowright' || key === 'arrowdown') {
        game.cycleSelectedTower(1);
        ui.refreshHud();
      } else if (key === ' ') {
        const res = game.activateStabilizationOnSelected();
        if (!res.ok && res.reason === 'unneeded') {
          levelManager.recordWastedStabilization();
        }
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

  const params = new URLSearchParams(window.location.search);
  const previewLvl = Number(params.get('level'));
  if (previewLvl >= 1) {
    levelManager.loadLevel(previewLvl);
  } else if (params.get('scene') === 'world') {
    levelManager.loadLevel(1);
  }

  window.__eclipseApp = { game, renderer, input, audio, ui, levelManager };
  return window.__eclipseApp;
}

window.addEventListener('DOMContentLoaded', bootApp);
