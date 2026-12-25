/**
 * Persistent LocalStorage Save System
 * Safely stores unlocked levels, completed levels, best scores, star ratings,
 * and audio preferences with graceful recovery from corrupted data.
 */

const STORAGE_KEY = 'eclipse_anemometer_save_v1';

export function createDefaultSave() {
  return {
    version: 1,
    unlockedLevel: 1,
    completedLevels: [],
    bestScores: {},
    bestStars: {},
    settings: {
      masterVolume: 0.75,
      musicVolume: 0.45,
      sfxVolume: 0.8,
      muted: false,
    },
  };
}

export class SaveSystem {
  constructor(storageKey = STORAGE_KEY) {
    this.storageKey = storageKey;
    this.data = this.load();
  }

  _sanitize(raw) {
    const def = createDefaultSave();
    if (!raw || typeof raw !== 'object') return def;

    const unlockedLevel = Number.isInteger(raw.unlockedLevel)
      ? Math.max(1, Math.min(6, raw.unlockedLevel))
      : 1;

    const completedLevels = Array.isArray(raw.completedLevels)
      ? Array.from(new Set(raw.completedLevels.map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 6)))
      : [];

    const bestScores = {};
    if (raw.bestScores && typeof raw.bestScores === 'object') {
      for (const [k, v] of Object.entries(raw.bestScores)) {
        const id = Number(k);
        const val = Number(v);
        if (Number.isInteger(id) && id >= 1 && id <= 6 && Number.isFinite(val) && val >= 0) {
          bestScores[id] = Math.round(val);
        }
      }
    }

    const bestStars = {};
    if (raw.bestStars && typeof raw.bestStars === 'object') {
      for (const [k, v] of Object.entries(raw.bestStars)) {
        const id = Number(k);
        const val = Number(v);
        if (Number.isInteger(id) && id >= 1 && id <= 6 && Number.isFinite(val)) {
          bestStars[id] = Math.max(0, Math.min(3, Math.round(val)));
        }
      }
    }

    const s = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
    const settings = {
      masterVolume: typeof s.masterVolume === 'number' && Number.isFinite(s.masterVolume) ? Math.max(0, Math.min(1, s.masterVolume)) : def.settings.masterVolume,
      musicVolume: typeof s.musicVolume === 'number' && Number.isFinite(s.musicVolume) ? Math.max(0, Math.min(1, s.musicVolume)) : def.settings.musicVolume,
      sfxVolume: typeof s.sfxVolume === 'number' && Number.isFinite(s.sfxVolume) ? Math.max(0, Math.min(1, s.sfxVolume)) : def.settings.sfxVolume,
      muted: Boolean(s.muted),
    };

    return {
      version: 1,
      unlockedLevel,
      completedLevels,
      bestScores,
      bestStars,
      settings,
    };
  }

  load() {
    try {
      const rawText = window.localStorage.getItem(this.storageKey);
      if (!rawText) return createDefaultSave();
      const parsed = JSON.parse(rawText);
      return this._sanitize(parsed);
    } catch {
      return createDefaultSave();
    }
  }

  save() {
    try {
      window.localStorage.setItem(this.storageKey, JSON.stringify(this.data));
      return true;
    } catch {
      return false;
    }
  }

  isLevelUnlocked(levelId) {
    return Number(levelId) <= this.data.unlockedLevel;
  }

  isLevelCompleted(levelId) {
    return this.data.completedLevels.includes(Number(levelId));
  }

  getBestScore(levelId) {
    return this.data.bestScores[Number(levelId)] ?? 0;
  }

  getBestStars(levelId) {
    return this.data.bestStars[Number(levelId)] ?? 0;
  }

  getTotalStars() {
    return Object.values(this.data.bestStars).reduce((sum, n) => sum + n, 0);
  }

  recordLevelResult(levelId, score, stars) {
    const id = Number(levelId);
    if (!Number.isInteger(id) || id < 1 || id > 6) return;

    if (!this.data.completedLevels.includes(id)) {
      this.data.completedLevels.push(id);
      this.data.completedLevels.sort((a, b) => a - b);
    }

    if (id < 6 && this.data.unlockedLevel < id + 1) {
      this.data.unlockedLevel = id + 1;
    }

    const roundedScore = Math.max(0, Math.round(score));
    if (roundedScore > (this.data.bestScores[id] ?? 0)) {
      this.data.bestScores[id] = roundedScore;
    }

    const clampedStars = Math.max(1, Math.min(3, Math.round(stars)));
    if (clampedStars > (this.data.bestStars[id] ?? 0)) {
      this.data.bestStars[id] = clampedStars;
    }

    this.save();
  }

  updateAudioSettings(audioSettings) {
    this.data.settings = {
      masterVolume: Math.max(0, Math.min(1, Number(audioSettings.masterVolume) || 0)),
      musicVolume: Math.max(0, Math.min(1, Number(audioSettings.musicVolume) || 0)),
      sfxVolume: Math.max(0, Math.min(1, Number(audioSettings.sfxVolume) || 0)),
      muted: Boolean(audioSettings.muted),
    };
    this.save();
  }

  resetProgress() {
    const preservedSettings = { ...this.data.settings };
    this.data = createDefaultSave();
    this.data.settings = preservedSettings;
    this.save();
  }
}
