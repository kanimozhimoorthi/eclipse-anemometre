/**
 * UI & Menu Navigation Controller
 * Handles Main Menu, Level Selection preview, How to Play, Settings, and state transitions.
 */

import { GameState } from './game.js';

export class UIManager {
  constructor({ game, audio, onStartLevel }) {
    this.game = game;
    this.audio = audio;
    this.onStartLevel = onStartLevel;

    this.screens = {
      [GameState.MENU]: document.getElementById('screen-menu'),
      [GameState.LEVEL_SELECT]: document.getElementById('screen-levels'),
      [GameState.HOW_TO_PLAY]: document.getElementById('screen-howto'),
      [GameState.SETTINGS]: document.getElementById('screen-settings'),
      [GameState.PLAYING]: document.getElementById('screen-hud'),
    };

    this.soundToggleBtn = document.getElementById('btn-sound-toggle');
    this.soundLabelEl = document.getElementById('sound-toggle-label');
    this.confirmModal = document.getElementById('confirm-reset-modal');

    this._bindMenuControls();
    this.syncAudioControls();
    this.syncScreenVisibility(this.game.state);

    this.game.onStateChange((next) => {
      this.syncScreenVisibility(next);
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
      if (this.onStartLevel) {
        this.onStartLevel(1);
      } else {
        this.game.setState(GameState.LEVEL_SELECT);
      }
    });

    bindNav('btn-levels', () => this.game.setState(GameState.LEVEL_SELECT));
    bindNav('btn-howto', () => this.game.setState(GameState.HOW_TO_PLAY));
    bindNav('btn-settings', () => this.game.setState(GameState.SETTINGS));

    bindNav('btn-levels-back', () => this.game.setState(GameState.MENU));
    bindNav('btn-howto-back', () => this.game.setState(GameState.MENU));
    bindNav('btn-settings-back', () => this.game.setState(GameState.MENU));
    bindNav('btn-hud-menu', () => this.game.setState(GameState.MENU));

    bindNav('btn-sound-toggle', () => {
      this.audio?.toggleMute();
      this.syncAudioControls();
    });

    const masterSlider = document.getElementById('setting-master-vol');
    const musicSlider = document.getElementById('setting-music-vol');
    const sfxSlider = document.getElementById('setting-sfx-vol');
    const muteCheckbox = document.getElementById('setting-mute');

    masterSlider?.addEventListener('input', (e) => {
      this.audio?.setVolume('master', Number(e.target.value) / 100);
      this.syncAudioControls();
    });
    musicSlider?.addEventListener('input', (e) => {
      this.audio?.setVolume('music', Number(e.target.value) / 100);
      this.syncAudioControls();
    });
    sfxSlider?.addEventListener('input', (e) => {
      this.audio?.setVolume('sfx', Number(e.target.value) / 100);
      this.syncAudioControls();
    });
    muteCheckbox?.addEventListener('change', (e) => {
      this.audio?.setMuted(e.target.checked);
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
      const status = document.getElementById('settings-status');
      if (status) status.textContent = 'Observatory progress reset to initial shift.';
    });

    // Level preview cards trigger start or show readiness
    document.querySelectorAll('[data-level-id]').forEach((card) => {
      card.addEventListener('click', () => {
        const levelId = Number(card.getAttribute('data-level-id'));
        if (card.classList.contains('is-locked')) return;
        this.audio?.playClick();
        if (this.onStartLevel) {
          this.onStartLevel(levelId);
        }
      });
    });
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

  syncScreenVisibility(state) {
    Object.entries(this.screens).forEach(([key, el]) => {
      if (!el) return;
      const isVisible = key === state;
      el.classList.toggle('hidden', !isVisible);
      el.setAttribute('aria-hidden', String(!isVisible));
    });
  }
}
