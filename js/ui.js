/**
 * UI, Menu Navigation, and Tower Calibration Inspector Controller
 */

import { GameState } from './game.js';
import { degToRad } from './collision.js';
import { LEVELS } from '../data/levels.js';

export class UIManager {
  constructor({ game, audio, saveSystem, onStartLevel, onCalibrate }) {
    this.game = game;
    this.audio = audio;
    this.saveSystem = saveSystem;
    this.onStartLevel = onStartLevel;
    this.onCalibrate = onCalibrate;

    this.screens = {
      [GameState.MENU]: document.getElementById('screen-menu'),
      [GameState.LEVEL_SELECT]: document.getElementById('screen-levels'),
      [GameState.HOW_TO_PLAY]: document.getElementById('screen-howto'),
      [GameState.SETTINGS]: document.getElementById('screen-settings'),
      [GameState.PLAYING]: document.getElementById('screen-hud'),
      [GameState.PAUSED]: document.getElementById('screen-pause'),
      [GameState.VICTORY]: document.getElementById('screen-victory'),
      [GameState.GAME_OVER]: document.getElementById('screen-gameover'),
      [GameState.GRAND_COMPLETE]: document.getElementById('screen-grand'),
    };
    this._settingsReturnState = GameState.MENU;

    this.soundToggleBtn = document.getElementById('btn-sound-toggle');
    this.soundLabelEl = document.getElementById('sound-toggle-label');
    this.confirmModal = document.getElementById('confirm-reset-modal');

    this._bindMenuControls();
    this._bindCalibrationControls();
    this.renderLevelSelect();
    this.syncAudioControls();
    this.syncScreenVisibility(this.game.state);

    this.game.onStateChange((next) => {
      this.syncScreenVisibility(next);
      if (next === GameState.LEVEL_SELECT) {
        this.renderLevelSelect();
      }
      if (next === GameState.PLAYING) {
        this.refreshHud();
      }
    });
  }

  _bindMenuControls() {
    const bindNav = (id, handler) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('click', () => {
        this.audio?.playClick();
        handler(el);
      });
    };

    bindNav('btn-play', () => {
      if (this.onStartLevel) this.onStartLevel(1);
      else this.game.setState(GameState.LEVEL_SELECT);
    });

    bindNav('btn-levels', () => this.game.setState(GameState.LEVEL_SELECT));
    bindNav('btn-howto', () => this.game.setState(GameState.HOW_TO_PLAY));
    bindNav('btn-settings', () => {
      this._settingsReturnState = GameState.MENU;
      this.game.setState(GameState.SETTINGS);
    });

    bindNav('btn-levels-back', () => this.game.setState(GameState.MENU));
    bindNav('btn-howto-back', () => this.game.setState(GameState.MENU));
    bindNav('btn-settings-back', () => this.game.setState(this._settingsReturnState));
    bindNav('btn-hud-pause', () => this.game.togglePause());
    bindNav('btn-hud-restart', () => this.game.levelManager?.restartLevel());

    // Pause screen controls
    bindNav('btn-pause-resume', () => this.game.setState(GameState.PLAYING));
    bindNav('btn-pause-restart', () => this.game.levelManager?.restartLevel());
    bindNav('btn-pause-settings', () => {
      this._settingsReturnState = GameState.PAUSED;
      this.game.setState(GameState.SETTINGS);
    });
    bindNav('btn-pause-menu', () => this.game.setState(GameState.MENU));

    // Victory screen controls
    bindNav('btn-win-next', () => {
      const nextId = (this.game.levelManager?.currentLevel?.id ?? 0) + 1;
      if (nextId <= LEVELS.length) this.onStartLevel?.(nextId);
      else this.game.setState(GameState.LEVEL_SELECT);
    });
    bindNav('btn-win-replay', () => this.game.levelManager?.restartLevel());
    bindNav('btn-win-menu', () => this.game.setState(GameState.MENU));

    // Game-over screen controls
    bindNav('btn-fail-retry', () => this.game.levelManager?.restartLevel());
    bindNav('btn-fail-levels', () => this.game.setState(GameState.LEVEL_SELECT));

    // Grand completion controls
    bindNav('btn-grand-levels', () => this.game.setState(GameState.LEVEL_SELECT));
    bindNav('btn-grand-menu', () => this.game.setState(GameState.MENU));

    bindNav('btn-sound-toggle', () => {
      this.audio?.toggleMute();
      this.saveSystem?.updateAudioSettings(this.audio.settings);
      this.syncAudioControls();
    });

    const masterSlider = document.getElementById('setting-master-vol');
    const musicSlider = document.getElementById('setting-music-vol');
    const sfxSlider = document.getElementById('setting-sfx-vol');
    const muteCheckbox = document.getElementById('setting-mute');

    masterSlider?.addEventListener('input', (e) => {
      this.audio?.setVolume('master', Number(e.target.value) / 100);
      this.saveSystem?.updateAudioSettings(this.audio.settings);
      this.syncAudioControls();
    });
    musicSlider?.addEventListener('input', (e) => {
      this.audio?.setVolume('music', Number(e.target.value) / 100);
      this.saveSystem?.updateAudioSettings(this.audio.settings);
      this.syncAudioControls();
    });
    sfxSlider?.addEventListener('input', (e) => {
      this.audio?.setVolume('sfx', Number(e.target.value) / 100);
      this.saveSystem?.updateAudioSettings(this.audio.settings);
      this.syncAudioControls();
    });
    muteCheckbox?.addEventListener('change', (e) => {
      this.audio?.setMuted(e.target.checked);
      this.saveSystem?.updateAudioSettings(this.audio.settings);
      this.syncAudioControls();
    });

    bindNav('btn-reset-progress', () => {
      this.confirmModal?.classList.remove('hidden');
    });
    bindNav('btn-reset-cancel', () => {
      this.confirmModal?.classList.add('hidden');
    });
    bindNav('btn-reset-confirm', () => {
      this.confirmModal?.classList.add('hidden');
      this.saveSystem?.resetProgress();
      this.renderLevelSelect();
      const status = document.getElementById('settings-status');
      if (status) status.textContent = 'Observatory progress reset to Level 1.';
    });
  }

  renderLevelSelect() {
    const grid = document.getElementById('level-grid');
    if (!grid) return;

    grid.innerHTML = '';
    for (const lvl of LEVELS) {
      const unlocked = this.saveSystem ? this.saveSystem.isLevelUnlocked(lvl.id) : lvl.id === 1;
      const completed = this.saveSystem ? this.saveSystem.isLevelCompleted(lvl.id) : false;
      const bestScore = this.saveSystem ? this.saveSystem.getBestScore(lvl.id) : 0;
      const stars = this.saveSystem ? this.saveSystem.getBestStars(lvl.id) : 0;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `level-card${unlocked ? '' : ' is-locked'}${completed ? ' is-completed' : ''}`;
      btn.setAttribute('data-level-id', String(lvl.id));
      btn.disabled = !unlocked;

      const starStr = unlocked
        ? `${'★'.repeat(stars)}${'☆'.repeat(Math.max(0, 3 - stars))}`
        : '🔒 LOCKED';

      btn.innerHTML = `
        <div class="lvl-card-top">
          <span class="lvl-num">${lvl.code}</span>
          <span class="lvl-stars" aria-label="${stars} of 3 stars">${starStr}</span>
        </div>
        <strong>${lvl.title}</strong>
        <span class="lvl-meta">${lvl.towers.length} Towers • ${lvl.difficulty}</span>
        <span class="lvl-score">${unlocked ? (bestScore > 0 ? `Best: ${bestScore.toLocaleString()}` : 'Not cleared yet') : `Complete Level ${lvl.id - 1}`}</span>
      `;

      if (unlocked) {
        btn.addEventListener('click', () => {
          this.audio?.playClick();
          this.onStartLevel?.(lvl.id);
        });
      }
      grid.appendChild(btn);
    }

    const totalEl = document.getElementById('level-total-stars');
    if (totalEl && this.saveSystem) {
      totalEl.textContent = `Observatory Stars: ${this.saveSystem.getTotalStars()} / ${LEVELS.length * 3}`;
    }
  }

  _bindCalibrationControls() {
    const bindAction = (id, fn) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('click', () => {
        const tower = this.game.selectedTower;
        if (!tower) return;
        this.audio?.playClick();
        fn(tower);
        this.onCalibrate?.(tower);
        this.refreshHud();
      });
    };

    bindAction('btn-sens-down', (t) => t.adjustSensitivity(-0.05));
    bindAction('btn-sens-up', (t) => t.adjustSensitivity(0.05));
    bindAction('btn-vane-ccw', (t) => t.rotateVane(-degToRad(15)));
    bindAction('btn-vane-cw', (t) => t.rotateVane(degToRad(15)));
    bindAction('btn-res-down', (t) => t.adjustResistance(-0.05));
    bindAction('btn-res-up', (t) => t.adjustResistance(0.05));

    const sensSlider = document.getElementById('slider-sensitivity');
    sensSlider?.addEventListener('input', (e) => {
      const tower = this.game.selectedTower;
      if (!tower) return;
      tower.setSensitivity(Number(e.target.value) / 100);
      this.onCalibrate?.(tower);
      this.refreshHud();
    });

    const vaneSlider = document.getElementById('slider-vane');
    vaneSlider?.addEventListener('input', (e) => {
      const tower = this.game.selectedTower;
      if (!tower) return;
      tower.setVaneAngle(degToRad(Number(e.target.value)));
      this.onCalibrate?.(tower);
      this.refreshHud();
    });

    const resSlider = document.getElementById('slider-resistance');
    resSlider?.addEventListener('input', (e) => {
      const tower = this.game.selectedTower;
      if (!tower) return;
      tower.setResistance(Number(e.target.value) / 100);
      this.onCalibrate?.(tower);
      this.refreshHud();
    });

    const stabBtn = document.getElementById('btn-stabilize');
    stabBtn?.addEventListener('click', () => {
      this.audio?.playClick();
      this.game.activateStabilizationOnSelected();
      this.refreshHud();
    });
  }

  refreshHud() {
    if (this.game.state !== GameState.PLAYING) return;
    const towers = this.game.towers;
    const syncedCount = towers.filter((t) => t.isInTargetRange).length;

    const syncEl = document.getElementById('hud-sync-count');
    if (syncEl) syncEl.textContent = `Synced: ${syncedCount}/${towers.length}`;

    const lm = this.game.levelManager;
    if (lm && lm.currentLevel) {
      const stageEl = document.getElementById('hud-stage-label');
      if (stageEl) stageEl.textContent = `${lm.currentLevel.code} — ${lm.currentLevel.title.toUpperCase()}`;

      const scoreEl = document.getElementById('hud-score-readout');
      if (scoreEl) scoreEl.textContent = `Score: ${lm.getLiveScoreEstimate().toLocaleString()}`;

      const timerEl = document.getElementById('hud-timer-readout');
      if (timerEl) {
        const secs = Math.ceil(lm.remainingTime);
        const mm = String(Math.floor(secs / 60)).padStart(2, '0');
        const ss = String(secs % 60).padStart(2, '0');
        timerEl.textContent = `Time: ${mm}:${ss}`;
        timerEl.classList.toggle('is-warning', secs <= 20);
      }

      const objEl = document.getElementById('hud-objective-text');
      if (objEl) objEl.textContent = lm.currentLevel.objectiveText;

      const fillEl = document.getElementById('hud-objective-fill');
      if (fillEl) fillEl.style.width = `${Math.round(lm.objectiveProgress * 100)}%`;

      const holdEl = document.getElementById('hud-hold-readout');
      if (holdEl) {
        const holdMax = lm.getHoldDuration();
        const extra = [];
        const req = lm.currentLevel.completion || {};
        if ((req.requiredTideCycles ?? 0) > 0) {
          extra.push(`Cycles: ${this.game.tideSystem?.completedCycles ?? 0}/${req.requiredTideCycles}`);
        }
        if ((req.requiredEclipsePasses ?? 0) > 0) {
          extra.push(`Passes: ${this.game.eclipseSystem?.passCount ?? 0}/${req.requiredEclipsePasses}`);
        }
        holdEl.textContent = [`Hold: ${lm.syncHoldTimer.toFixed(1)}/${holdMax.toFixed(1)}s`, ...extra].join(' • ');
      }
    }

    const windEl = document.getElementById('hud-wind-readout');
    if (windEl && this.game.windSystem) {
      const ws = this.game.windSystem;
      windEl.textContent = `Wind: ${Math.round(ws.currentSpeed)} kt ${ws.compassBearing} (${ws.phase.toUpperCase()})`;
    }

    const tideEl = document.getElementById('hud-tide-readout');
    if (tideEl && this.game.tideSystem) {
      const ts = this.game.tideSystem;
      tideEl.textContent = ts.enabled
        ? `Tide: ${ts.phase.toUpperCase()} (${ts.countdown.toFixed(1)}s → ${ts.nextPhase.toUpperCase()})`
        : 'Tide: STEADY EBB';
      tideEl.classList.toggle('is-warning', ts.warningActive);
    }

    const eclipseEl = document.getElementById('hud-eclipse-readout');
    if (eclipseEl && this.game.eclipseSystem) {
      const es = this.game.eclipseSystem;
      eclipseEl.textContent = `Eclipse: ${es.activeStatus}`;
      eclipseEl.classList.toggle('is-warning', es.warningActive);
    }

    const t = this.game.selectedTower;
    if (!t) return;

    const setText = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };

    setText('panel-tower-name', t.label);
    setText('panel-current-speed', `${t.measuredSpeed.toFixed(1)} kt`);
    setText('panel-target-speed', `${t.targetSpeed} ± ${t.tolerance} kt`);
    setText('panel-sensitivity-val', `${t.sensitivity.toFixed(2)}x`);
    setText('panel-vane-val', `${t.vaneDegrees}°`);
    setText('panel-res-val', `${Math.round(t.resistance * 100)}%`);

    const statusPill = document.getElementById('panel-tower-status');
    if (statusPill) {
      const ok = t.isInTargetRange;
      statusPill.textContent = t.isMalfunctioning ? 'FAULT' : (ok ? 'IN RANGE' : 'ADJUSTING');
      statusPill.classList.toggle('is-synced', ok);
    }

    setText('panel-stability-val', `${Math.round(t.stability)}%`);
    setText('panel-charges-count', String(this.game.stabilizationCharges));
    const stabFill = document.getElementById('panel-stability-fill');
    if (stabFill) {
      stabFill.style.width = `${Math.round(t.stability)}%`;
      stabFill.classList.toggle('is-warn', t.stability < 60 && t.stability >= 30);
      stabFill.classList.toggle('is-danger', t.stability < 30);
    }
    const stabBtn = document.getElementById('btn-stabilize');
    if (stabBtn) {
      stabBtn.disabled = this.game.stabilizationCharges <= 0;
    }
    setText('hud-feedback-toast', this.game.feedbackBanner || '');

    const sensSlider = document.getElementById('slider-sensitivity');
    if (sensSlider && document.activeElement !== sensSlider) {
      sensSlider.value = String(Math.round(t.sensitivity * 100));
    }
    const vaneSlider = document.getElementById('slider-vane');
    if (vaneSlider && document.activeElement !== vaneSlider) {
      vaneSlider.value = String(t.vaneDegrees);
    }
    const resSlider = document.getElementById('slider-resistance');
    if (resSlider && document.activeElement !== resSlider) {
      resSlider.value = String(Math.round(t.resistance * 100));
    }
  }

  syncAudioControls() {
    if (!this.audio) return;
    const { masterVolume, musicVolume, sfxVolume, muted } = this.audio.settings;

    if (this.soundToggleBtn) {
      this.soundToggleBtn.setAttribute('aria-pressed', String(!muted));
      this.soundToggleBtn.classList.toggle('is-muted', muted);
    }
    if (this.soundLabelEl) {
      this.soundLabelEl.textContent = muted ? 'Sound: OFF' : 'Sound: ON';
    }

    const setVal = (id, val, readoutId) => {
      const slider = document.getElementById(id);
      const readout = document.getElementById(readoutId);
      const pct = Math.round(val * 100);
      if (slider) slider.value = String(pct);
      if (readout) readout.textContent = `${pct}%`;
    };

    setVal('setting-master-vol', masterVolume, 'val-master-vol');
    setVal('setting-music-vol', musicVolume, 'val-music-vol');
    setVal('setting-sfx-vol', sfxVolume, 'val-sfx-vol');

    const muteCheckbox = document.getElementById('setting-mute');
    if (muteCheckbox) muteCheckbox.checked = muted;
  }

  showVictoryScreen(summary) {
    const fmtTime = (sec) => {
      const s = Math.max(0, Math.round(sec));
      return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    };
    const setText = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    const starsStr = `${'★'.repeat(summary.stars)}${'☆'.repeat(Math.max(0, 3 - summary.stars))}`;

    if (summary.levelId >= LEVELS.length) {
      setText('grand-stars', starsStr);
      setText('grand-score', summary.score.toLocaleString());
      setText('grand-total-stars', `${this.saveSystem?.getTotalStars() ?? summary.stars} / ${LEVELS.length * 3}`);
      setText('grand-accuracy', `${summary.accuracy}%`);
      setText('grand-stability', `${summary.stability}%`);
      this.game.setState(GameState.GRAND_COMPLETE);
      return;
    }

    setText('win-title', `${summary.code}: ${summary.title}`);
    setText('win-stars', starsStr);
    setText('win-score', summary.score.toLocaleString());
    setText('win-time', fmtTime(summary.time));
    setText('win-accuracy', `${summary.accuracy}%`);
    setText('win-stability', `${summary.stability}%`);
    setText('win-adjustments', String(summary.adjustments));
    setText('win-failures', String(summary.failures));
    document.getElementById('win-new-best')?.classList.toggle('hidden', !summary.isNewBest);
    this.game.setState(GameState.VICTORY);
  }

  showGameOverScreen(summary) {
    const fmtTime = (sec) => {
      const s = Math.max(0, Math.round(sec));
      return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
    };
    const setText = (id, txt) => {
      const el = document.getElementById(id);
      if (el) el.textContent = txt;
    };
    setText('fail-reason', summary.reason || 'Synchronization lost.');
    setText('fail-time', fmtTime(summary.time));
    setText('fail-accuracy', `${summary.accuracy}%`);
    setText('fail-stability', `${summary.stability}%`);
    setText('fail-failures', String(summary.failures));
    this.game.setState(GameState.GAME_OVER);
  }

  syncScreenVisibility(state) {
    Object.entries(this.screens).forEach(([key, el]) => {
      if (!el) return;
      const isVisible = key === state;
      el.classList.toggle('hidden', !isVisible);
      el.setAttribute('aria-hidden', String(!isVisible));
    });
  }
}
