/**
 * SON VARDİYA: KARA KORİDOR
 * main.js — Ana Oyun Döngüsü, Durum Makinesi, Tabanca/30sn Dondurma ve 3 Can Uyanış Sistemi
 * Durumlar: MENU | CHAPTERS | PLAYING | PAUSED | PUZZLE | JUMPSCARE | WAKE_UP | ESCAPE_CUTSCENE | GAME_OVER | ESCAPED
 */

import { AudioEngine } from './audio.js';
import { PlayerController } from './player.js';
import { PuzzleSystem } from './puzzles.js';
import { StalkerAI } from './ai_stalker.js';
import { CELL_SIZE, HorrorScene, WORLD_MAP, getZoneName } from './scene.js';
import { UIController } from './ui.js';
import { tr } from './i18n.js';
import { Chapter2Game } from './chapter2.js';

class GameApp {
  constructor() {
    this.canvas = document.getElementById('game-canvas');
    this.state = 'MENU';
    this.quality = this._loadPref('sv_quality', 'medium');
    this.difficulty = this._loadPref('sv_difficulty', 'medium');
    this.volume = Number(this._loadPref('sv_volume', '0.8'));
    this.sfxVolume = Number(this._loadPref('sv_sfx_volume', '0.9'));
    this.brightness = Math.max(0.55, Math.min(1.65, Number(this._loadPref('sv_brightness', '1.12')) || 1.12));
    this.sensitivity = Number(this._loadPref('sv_sens', '0.0046'));
    const rawFps = Number(this._loadPref('sv_fps_cap', '60'));
    this.fpsCap = rawFps === 30 || rawFps === 120 ? rawFps : 60;
    this.lang = this._loadPref('sv_lang', 'tr') === 'en' ? 'en' : 'tr';
    this.musicEnabled = this._loadPref('sv_music', '1') !== '0';
    try {
      const savedAch = JSON.parse(this._loadPref('sv_achievements', '[]'));
      this.achievements = new Set(Array.isArray(savedAch) ? savedAch : []);
    } catch (_e) {
      this.achievements = new Set();
    }
    this.explored = new Uint8Array(WORLD_MAP.length * WORLD_MAP[0].length);

    this.audio = new AudioEngine();
    this.audio.setVolume(this.volume);
    this.audio.setSfxVolume(this.sfxVolume);
    this.audio.setMusicEnabled(this.musicEnabled);
    this.player = new PlayerController();
    this.puzzles = new PuzzleSystem(Date.now(), CELL_SIZE);
    this.stalker = new StalkerAI(WORLD_MAP, CELL_SIZE);
    this.stalker.setDifficulty(this.difficulty);
    this.scene = null;

    this.ui = new UIController({
      onOpenChapters: () => {
        this.state = 'CHAPTERS';
        this.ui.showState('CHAPTERS');
      },
      onBackToMenu: () => this.goToMenu(),
      onStart: () => this.startNewGame(),
      onStartChapter2: () => this.startChapter2(),
      onRingBell: () => this.ch2?.ringBell(),
      onCallPolice: () => this.ch2?.callPolice(),
      onFinishTest: () => this.triggerEscapeEnding('main'),
      onOpenMultiplayer: () => {
        if (window.SonVardiyaNative?.openMultiplayer) {
          window.SonVardiyaNative.openMultiplayer(this.difficulty);
        } else {
          this.ui.showToast(tr(this.lang, 'toasts.mpOnlyAndroid'), 2.6);
        }
      },
      onPause: () => this.setPaused(true),
      onResume: () => this.setPaused(false),
      onRestart: () => {
        if (this.state === 'CH2_ACTIVE' || this.state === 'CH2_PAUSED') this.startChapter2();
        else this.startNewGame();
      },
      onToMenu: () => this.goToMenu(),
      onOpenJournal: () => this.openJournal(),
      onOpenAchievements: () => {
        this.ui.openAchievementsModal(this.achievements);
      },
      onCloseAchievements: () => {
        this.ui.closeAchievementsModal();
      },
      onCloseModal: () => this.closePuzzleModal(),
      onFire: () => this.handleShoot(),
      onUseMed: () => this.handleUseMedicine(),
      onQualityChange: (q) => this.setQuality(q),
      onDifficultyChange: (d) => this.setDifficulty(d),
      onFpsCapChange: (cap) => this.setFpsCap(cap),
      onLanguageChange: (lang) => this.setLanguage(lang),
      onVolumeChange: (v) => this.setVolume(v),
      onSfxVolumeChange: (v) => this.setSfxVolume(v),
      onBrightnessChange: (b) => this.setBrightness(b),
      onSensitivityChange: (s) => this.setSensitivity(s),
      onMusicToggle: (flag) => this.setMusicEnabled(flag),
    });
    this.ui.setActiveQuality(this.quality);
    this.ui.syncPrefsUI(this.volume, this.sensitivity, this.difficulty, this.fpsCap, this.lang, this.musicEnabled, this.sfxVolume, this.brightness);

    this.rafId = 0;
    this.lastTs = 0;
    this.lastRenderTs = 0;
    this.breakerOpenTimer = null;
    this.elapsedRun = 0;
    this.lives = 3;
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    this.currentFps = 60;
    this.alarmActive = false;
    this.nearest = null;
    this.menuOrbit = 0;
    this.jumpscareTimer = 0;
    this.jumpscareDuration = 1.65;
    this.wakeUpTimer = 0;
    this.wakeUpDuration = 2.1;
    this.escapeTimer = 0;
    this.escapeDuration = 4.6;
    this.escapeEnding = 'main';
    this.hudAccum = 0.1;
    this.mp = { active: false, code: null, isHost: false, myUid: null, remotePlayers: [], frozenUntilMs: 0, targetStalker: null };
    this.localDoorLocks = new Map();
    this.mpSyncAccum = 0;
    this.mpHeartbeat = 0;
    this.lastMpSent = null;

    this._initScene();
    this.ch2 = this.scene ? new Chapter2Game(this) : null;
    this._bindTouchControls();
    this._bindKeyboard();
    this._bindLifecycleHooks();

    // İlk kullanıcı dokunuşunda menü müziğini başlat (WebView otomatik oynatma engeli için)
    const kickMenuAudio = () => {
      if (this.state === 'MENU' || this.state === 'CHAPTERS') {
        this.audio.init();
        this.audio.resume();
        if (this.musicEnabled) this.audio.startMenuMusic();
      }
      window.removeEventListener('pointerdown', kickMenuAudio);
    };
    window.addEventListener('pointerdown', kickMenuAudio, { once: true });

    this.ui.showState('MENU');
    this.lastTs = performance.now();
    this._loop(this.lastTs);
  }

  _loadPref(key, fallback) {
    try {
      const val = window.localStorage.getItem(key);
      return val !== null ? val : fallback;
    } catch (_e) {
      return fallback;
    }
  }

  _savePref(key, val) {
    try {
      window.localStorage.setItem(key, String(val));
    } catch (_e) {
      // ignore
    }
  }

  _initScene() {
    try {
      this.scene = new HorrorScene(this.canvas, this.quality);
      this.scene.setQuality(this.quality);
      this.scene.setBrightness(this.brightness);
      window.addEventListener('resize', () => this.scene?.resize());
    } catch (err) {
      this.ui.showToast('WebGL başlatılamadı: ' + err.message, 8);
    }
  }

  startChapter2() {
    if (!this.ch2) return;
    if (this.breakerOpenTimer) {
      clearTimeout(this.breakerOpenTimer);
      this.breakerOpenTimer = null;
    }
    this.state = 'CH2_ACTIVE';
    this.ch2.start();
  }

  startNewGame() {
    this.ch2?.exit();
    if (this.breakerOpenTimer) {
      clearTimeout(this.breakerOpenTimer);
      this.breakerOpenTimer = null;
    }
    this.audio.init();
    this.audio.resume();
    this.audio.stopMenuMusic();
    this.puzzles.reset(Date.now(), CELL_SIZE);
    this.player.reset();
    this.lastMpSent = null;
    this.mpHeartbeat = 0;
    this.explored.fill(0);
    this._revealExplored(this.player.x, this.player.z);
    this.stalker.reset();
    this.stalker.setDifficulty(this.difficulty);
    this.scene?.resetEffects();
    this.lives = 3;
    this.alarmActive = false;
    this.elapsedRun = 0;
    this.nearest = null;
    this.player.wakeUpInBed();
    this.wakeUpTimer = 1.45;
    this.wakeUpDuration = 1.45;
    this.audio.playWakeUpBreath();
    this.state = 'WAKE_UP';
    this.ui.showState('WAKE_UP');
    this.ui.updateWakeUp(0, this.lives);
  }

  goToMenu() {
    this.ch2?.exit();
    if (this.breakerOpenTimer) {
      clearTimeout(this.breakerOpenTimer);
      this.breakerOpenTimer = null;
    }
    if (this.mp.active) {
      this.mp = { active: false, code: null, isHost: false, myUid: null, remotePlayers: [], frozenUntilMs: 0, targetStalker: null };
      this.localDoorLocks.clear();
      this.lastMpSent = null;
      this.mpHeartbeat = 0;
      window.SonVardiyaNative?.leaveMultiplayer?.();
    }
    this.state = 'MENU';
    this.alarmActive = false;
    this.player.keys?.clear();
    this.player.setMoveVector(0, 0);
    this.player.setSprint(false);
    this.ch2?.setMoveVector(0, 0);
    this.ui.el.settingsDrawer?.classList.add('hidden');
    this.ui.el.pause?.classList.add('hidden');
    const jk = document.getElementById('joy-knob');
    if (jk) jk.style.transform = 'translate(-50%, -50%)';
    this.stalker.reset();
    if (this.musicEnabled) this.audio.startMenuMusic();
    this.ui.showState('MENU');
  }

  _pushSharedWorld(extra = {}) {
    if (!this.mp.active || !window.SonVardiyaNative?.syncSharedWorld) return;
    const payload = {
      ...this.puzzles.exportSharedState(),
      alarmActive: this.alarmActive,
      ...extra,
    };
    window.SonVardiyaNative.syncSharedWorld(JSON.stringify(payload));
  }

  setPaused(flag) {
    if (flag && this.state === 'CH2_ACTIVE') {
      this.state = 'CH2_PAUSED';
      this.ch2?.setMoveVector(0, 0);
      this.ui.showState('PAUSED');
      return;
    }
    if (!flag && this.state === 'CH2_PAUSED') {
      this.state = 'CH2_ACTIVE';
      this.ui.showState('PLAYING');
      this.audio.resume();
      return;
    }
    if (flag && this.state === 'PLAYING') {
      this.state = 'PAUSED';
      this.player.setMoveVector(0, 0);
      this.player.setSprint(false);
      this.ui.showState('PAUSED');
    } else if (!flag && this.state === 'PAUSED') {
      this.state = 'PLAYING';
      this.ui.showState('PLAYING');
      this.audio.resume();
    }
  }

  setQuality(q) {
    this.quality = q;
    this._savePref('sv_quality', q);
    this.scene?.setQuality(q);
  }

  setDifficulty(d) {
    this.difficulty = d;
    this._savePref('sv_difficulty', d);
    this.stalker.setDifficulty(d);
    this.ch2?.setDifficulty(d);
    const diffKey = d === 'easy' ? 'diffLabelEasy' : d === 'hard' ? 'diffLabelHard' : 'diffLabelMedium';
    if (this.state === 'PLAYING' || this.state === 'PAUSED' || this.state === 'CH2_ACTIVE' || this.state === 'CH2_PAUSED') {
      this.ui.showToast(tr(this.lang, 'toasts.diffUpdated', { d: tr(this.lang, diffKey) }), 2.2);
    }
  }

  setFpsCap(cap) {
    this.fpsCap = cap === 30 || cap === 120 ? cap : 60;
    this._savePref('sv_fps_cap', this.fpsCap);
    this.lastRenderTs = 0;
    this.fpsAccum = 0;
    this.fpsFrames = 0;
    if (this.state === 'PLAYING' || this.state === 'PAUSED') {
      this.ui.showToast(tr(this.lang, 'toasts.fpsUpdated', { f: this.fpsCap }), 1.8);
    }
  }

  setLanguage(lang) {
    this.lang = lang === 'en' ? 'en' : 'tr';
    this._savePref('sv_lang', this.lang);
    this.ui.applyLanguage(this.lang);
  }

  setVolume(v) {
    this.volume = v;
    this._savePref('sv_volume', v);
    this.audio.setVolume(v);
  }

  setSfxVolume(v) {
    this.sfxVolume = v;
    this._savePref('sv_sfx_volume', v);
    this.audio.setSfxVolume(v);
  }

  setBrightness(b) {
    const val = Math.max(0.55, Math.min(1.65, Number(b) || 1.12));
    this.brightness = val;
    this._savePref('sv_brightness', val.toFixed(2));
    this.scene?.setBrightness(val);
  }

  setSensitivity(s) {
    this.sensitivity = s;
    this._savePref('sv_sens', s);
  }

  setMusicEnabled(flag) {
    this.musicEnabled = Boolean(flag);
    this._savePref('sv_music', this.musicEnabled ? '1' : '0');
    this.audio.setMusicEnabled(this.musicEnabled);
    if (this.musicEnabled && (this.state === 'MENU' || this.state === 'CHAPTERS')) {
      this.audio.init();
      this.audio.resume();
      this.audio.startMenuMusic();
    }
  }

  unlockAchievement(id) {
    if (!id || this.achievements.has(id)) return;
    this.achievements.add(id);
    this._savePref('sv_achievements', JSON.stringify(Array.from(this.achievements)));
    this.audio.playUiConfirm();
    const name = tr(this.lang, `ach.${id}_title`);
    this.ui.showToast(tr(this.lang, 'ach.unlockedToast', { name }), 3.2);
  }

  _revealExplored(wx, wz) {
    const rows = WORLD_MAP.length;
    const cols = WORLD_MAP[0].length;
    const cx = Math.round(wx / CELL_SIZE);
    const cz = Math.round(wz / CELL_SIZE);
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        const r = cz + dz;
        const c = cx + dx;
        if (r < 0 || r >= rows || c < 0 || c >= cols) continue;
        if (Math.hypot(dx, dz) <= 2.35) {
          this.explored[r * cols + c] = 1;
        }
      }
    }
  }

  handleUseMedicine() {
    if (this.state !== 'PLAYING' || this.player.hidingSpot) return;
    if (!this.puzzles.useMedicine()) return;
    this.audio.init();
    this.audio.playMedUse();
    this.player.triggerAdrenaline(15.0);
    this.unlockAchievement('med');
    this.ui.showToast(this.lang === 'en' ? 'Energy medicine used! +30% speed (15s).' : 'Enerji ilacı kullanıldı! +%30 hız & yorgunluk koruması (15sn).', 2.8);
  }

  openJournal() {
    if (this.state !== 'PLAYING') return;
    this.state = 'PUZZLE';
    this.player.setMoveVector(0, 0);
    this.player.setSprint(false);
    this.ui.openJournalModal(this.puzzles.getCollectedNotes(), this.puzzles.getObjectiveText(this.lang));
  }

  closePuzzleModal() {
    this.ui.closeAllModals();
    if (this.state === 'PUZZLE') {
      this.state = 'PLAYING';
    }
  }

  _hasShootLOS(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(2, Math.ceil(dist / 0.65));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = ax + dx * t, sz = az + dz * t;
      const gx = Math.round(sx / CELL_SIZE);
      const gz = Math.round(sz / CELL_SIZE);
      if (gz < 0 || gz >= WORLD_MAP.length || gx < 0 || gx >= WORLD_MAP[0].length) return false;
      if (WORLD_MAP[gz][gx] === 1) return false;
      if (this.puzzles.isClosedDoorPanelOnly(sx, sz, 0.14)) return false;
    }
    return true;
  }

  handleShoot() {
    if (this.state !== 'PLAYING' || !this.puzzles.hasPistol || this.player.hidingSpot) return;
    this.audio.init();
    if (this.puzzles.ammo <= 0) {
      this.audio.playEmptyClick();
      this.ui.showToast(tr(this.lang, 'toasts.emptyAmmo'), 2.2);
      return;
    }

    this.puzzles.ammo -= 1;
    this.player.triggerGunRecoil();
    this.audio.playGunshot();

    // Silah sesi tüm hastanede yankılanır — isabet etse de etmese de yaratık sesi duyar!
    this.stalker.hearGunshot(this.player.x, this.player.z);

    const dx = this.stalker.x - this.player.x;
    const dz = this.stalker.z - this.player.z;
    const dist = Math.hypot(dx, dz);
    const fwdX = -Math.sin(this.player.yaw);
    const fwdZ = -Math.cos(this.player.yaw);
    const fwdDot = dx * fwdX + dz * fwdZ;
    const perpDist = Math.abs(dx * (-fwdZ) + dz * fwdX);
    const hitRadius = dist < 4.5 ? 0.72 : 0.56;

    if (fwdDot > 0 && dist < 24.0 && perpDist <= hitRadius && this._hasShootLOS(this.player.x, this.player.z, this.stalker.x, this.stalker.z)) {
      this.player.triggerHitMarker?.();
      this.stalker.freeze(30.0);
      this.mp.frozenUntilMs = Date.now() + 30000;
      this.audio.playFreezeShock();
      this.unlockAchievement('freeze');
      this.ui.showToast(tr(this.lang, 'toasts.hitFreeze'), 3.6);
      this._pushSharedWorld({
        stalkerState: 'FROZEN',
        stalkerFrozenUntil: this.mp.frozenUntilMs,
      });
    } else {
      this.ui.showToast(tr(this.lang, 'toasts.missShot'), 2.6);
    }
  }

  handleInteract() {
    if (this.state !== 'PLAYING' || !this.nearest) return;
    const item = this.nearest;

    if (item.type === 'unhide') {
      const spot = this.player.exitHiding();
      if (spot) {
        this.audio.playHideSound(spot.type === 'locker', false);
      }
      return;
    }

    if (item.type === 'hide') {
      const realSpot = item.spotRef || {
        ...item,
        type: item.spotType === 'bed' ? 'bed' : 'locker',
      };
      this.player.enterHiding(realSpot);
      this.audio.playHideSound(realSpot.type === 'locker', true);
      this.stalker.notifyPlayerHid(realSpot.id, this.player.x, this.player.z, this.puzzles);
      this.ui.showToast(tr(this.lang, realSpot.type === 'bed' ? 'toasts.hideBed' : 'toasts.hideLocker'), 2.2);
      return;
    }

    if (item.type === 'door') {
      const d = this.puzzles.toggleDoor(item.id);
      if (d) {
        this.localDoorLocks.set(d.id, Date.now() + 1400);
        this.audio.playDoorCreak(d.open);
        if (this.stalker.notifyDoorEvent) this.stalker.notifyDoorEvent(d.x, d.z);
        else this.stalker.hearNoise(d.x, d.z, 11.5);
        this._pushSharedWorld();
      }
      return;
    }

    if (item.type === 'pistol') {
      if (this.puzzles.collectPickup(item)) {
        this.audio.playPickupItem();
        this.ui.showToast(tr(this.lang, 'toasts.pistolGot'), 3.8);
      }
      return;
    }

    if (item.type === 'cabinet_open') {
      const c = this.puzzles.toggleCabinet(item.id);
      if (c) {
        this.audio.playCabinetCreak(c.open);
        this.stalker.hearNoise(c.x, c.z, 7.5);
      }
      return;
    }

    if (item.type === 'cabinet_loot') {
      const loot = this.puzzles.takeCabinetLoot(item.id);
      if (loot === 'med') {
        this.audio.playPickupItem();
        this.ui.showToast(this.lang === 'en' ? 'Energy Medicine collected! Tap MED to use.' : 'Enerji ilacı alındı! Kullanmak için İLAÇ butonuna dokun.', 2.6);
      } else if (loot === 'ammo') {
        this.audio.playPickupItem();
        this.ui.showToast(tr(this.lang, 'toasts.ammoGot', { n: this.puzzles.ammo }), 2.2);
      }
      return;
    }

    if (item.type === 'med') {
      if (this.puzzles.collectPickup(item)) {
        this.audio.playPickupItem();
        this.ui.showToast(this.lang === 'en' ? 'Energy Medicine collected! Tap MED to use.' : 'Enerji ilacı alındı! Kullanmak için İLAÇ butonuna dokun.', 2.6);
      }
      return;
    }

    if (item.type === 'ammo') {
      if (this.puzzles.collectPickup(item)) {
        this.audio.playPickupItem();
        this.ui.showToast(tr(this.lang, 'toasts.ammoGot', { n: this.puzzles.ammo }), 2.2);
      }
      return;
    }

    if (item.type === 'item') {
      this.puzzles.collectItem(item.id);
      this.audio.playPickupItem();
      const count = this.puzzles.getItemCount();
      this.ui.showToast(tr(this.lang, 'toasts.itemGot', { label: item.label, c: count }), 3.2);
      this._pushSharedWorld();
      return;
    }

    if (item.type === 'note') {
      const note = this.puzzles.collectNote(item.id);
      if (note) {
        this.audio.playKeyBeep(620);
        if (this.puzzles.collectedNotes.size >= 6) {
          this.unlockAchievement('books');
        }
        this.state = 'PUZZLE';
        this.player.setMoveVector(0, 0);
        this.ui.openNoteModal(note);
        this._pushSharedWorld();
      }
      return;
    }

    if (item.locked) {
      this.audio.playUiError();
      this.ui.showToast(item.label, 2.8);
      return;
    }

    if (item.type === 'breaker') {
      const openBreaker = () => {
        if (this.state !== 'PLAYING') return;
        this.state = 'PUZZLE';
        this.player.setMoveVector(0, 0);
        this.ui.openBreakerModal(this.puzzles, (idx) => {
          this.audio.playSwitchClunk();
          const res = this.puzzles.pressBreaker(idx);
          if (res.status === 'error') {
            this.audio.playUiError();
            this.stalker.hearNoise(this.player.x, this.player.z, 18);
          } else if (res.status === 'solved') {
            this.audio.playUiConfirm();
            this._pushSharedWorld();
            setTimeout(() => {
              this.closePuzzleModal();
              this.ui.showToast(tr(this.lang, 'toasts.phase1Done'), 3.4);
            }, 550);
          }
          return res;
        });
      };

      if (item.needsFuseInsert) {
        this.puzzles.fuseInserted = true;
        this.player.triggerFuseInsert();
        this.audio.playFuseInsert();
        this.stalker.hearNoise(this.player.x, this.player.z, 14);
        this.ui.showToast(tr(this.lang, 'toasts.fuseInserted'), 2.4);
        this._pushSharedWorld();
        if (this.breakerOpenTimer) clearTimeout(this.breakerOpenTimer);
        this.breakerOpenTimer = setTimeout(() => {
          this.breakerOpenTimer = null;
          openBreaker();
        }, 900);
        return;
      }

      openBreaker();
      return;
    }

    if (item.type === 'acoustic') {
      this.state = 'PUZZLE';
      this.player.setMoveVector(0, 0);
      this.ui.openAcousticModal(
        this.puzzles,
        (idx, val) => {
          this.audio.playKeyBeep(300 + val * 5);
          return this.puzzles.setFrequency(idx, val);
        },
        () => {
          const res = this.puzzles.confirmAcoustic();
          if (res.status === 'solved') {
            this.audio.playUiConfirm();
            this._pushSharedWorld();
            this.closePuzzleModal();
            this.ui.showToast(tr(this.lang, 'toasts.phase2Done'), 3.4);
          } else {
            this.audio.playUiError();
            this.stalker.hearNoise(this.player.x, this.player.z, 16);
            this.ui.showToast(tr(this.lang, 'toasts.needAlign'), 2.6);
          }
        }
      );
      return;
    }

    if (item.type === 'keypad') {
      this.state = 'PUZZLE';
      this.player.setMoveVector(0, 0);
      this.ui.openKeypadModal(
        this.puzzles,
        (d) => {
          this.audio.playKeyBeep(d === 'C' ? 420 : 780);
          return this.puzzles.appendKeypad(d);
        },
        () => {
          const res = this.puzzles.submitKeypad();
          if (res.status === 'solved') {
            this.audio.playUiConfirm();
            this.audio.playDoorCreak(true);
            this.alarmActive = true;
            this._pushSharedWorld();
            setTimeout(() => {
              this.closePuzzleModal();
              this.ui.showToast(tr(this.lang, 'toasts.phase3Done'), 4.0);
            }, 600);
          } else {
            this.audio.playUiError();
            this.stalker.hearNoise(this.player.x, this.player.z, 22);
          }
          return res;
        }
      );
      return;
    }

    if (item.type === 'exit_main' || item.type === 'exit_service') {
      if (!this.puzzles.canEscape()) {
        this.audio.playUiError();
        this.ui.showToast(tr(this.lang, 'toasts.needKey'), 2.8);
        return;
      }
      this.triggerEscapeEnding(item.type === 'exit_service' ? 'service' : 'main');
    }
  }

  triggerEscapeEnding(ending = 'main') {
    if (this.state === 'ESCAPE_CUTSCENE' || this.state === 'ESCAPED') return;
    if (this.breakerOpenTimer) {
      clearTimeout(this.breakerOpenTimer);
      this.breakerOpenTimer = null;
    }
    this.audio.init();
    this.audio.resume();
    this.audio.playEscapeCutscene();
    this.ui.closeAllModals();
    this.player.setMoveVector(0, 0);
    this.player.setSprint(false);
    this.alarmActive = false;
    this.escapeEnding = ending === 'service' ? 'service' : 'main';
    this.escapeTimer = this.escapeDuration;
    this.state = 'ESCAPE_CUTSCENE';
    this.ui.showState('ESCAPE_CUTSCENE');
    this.ui.updateEscapeCutscene(0);
  }

  _bindTouchControls() {
    const joyBase = document.getElementById('joy-base');
    const joyKnob = document.getElementById('joy-knob');
    let joyPointerId = null;
    let joyCenterX = 0;
    let joyCenterY = 0;
    const maxRadius = 46;

    const resetJoy = () => {
      joyPointerId = null;
      this.player.setMoveVector(0, 0);
      this.ch2?.setMoveVector(0, 0);
      if (joyKnob) joyKnob.style.transform = 'translate(-50%, -50%)';
    };

    if (joyBase) {
      joyBase.addEventListener('pointerdown', (e) => {
        if (this.state !== 'PLAYING' && this.state !== 'CH2_ACTIVE') return;
        e.preventDefault();
        joyBase.setPointerCapture(e.pointerId);
        joyPointerId = e.pointerId;
        const rect = joyBase.getBoundingClientRect();
        joyCenterX = rect.left + rect.width * 0.5;
        joyCenterY = rect.top + rect.height * 0.5;
      });
      joyBase.addEventListener('pointermove', (e) => {
        if (e.pointerId !== joyPointerId) return;
        const dx = e.clientX - joyCenterX;
        const dy = e.clientY - joyCenterY;
        const dist = Math.hypot(dx, dy);
        const clamped = Math.min(maxRadius, dist);
        const ang = Math.atan2(dy, dx);
        const kx = Math.cos(ang) * clamped;
        const ky = Math.sin(ang) * clamped;
        if (joyKnob) {
          joyKnob.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
        }
        if (this.state === 'CH2_ACTIVE') this.ch2?.setMoveVector(kx / maxRadius, ky / maxRadius);
        else this.player.setMoveVector(kx / maxRadius, ky / maxRadius);
      });
      joyBase.addEventListener('pointerup', resetJoy);
      joyBase.addEventListener('pointercancel', resetJoy);
    }

    const lookZone = document.getElementById('look-zone');
    let lookPointerId = null;
    let lastX = 0;
    let lastY = 0;

    if (lookZone) {
      lookZone.addEventListener('pointerdown', (e) => {
        if (this.state !== 'PLAYING' && this.state !== 'CH2_ACTIVE') return;
        lookZone.setPointerCapture(e.pointerId);
        lookPointerId = e.pointerId;
        lastX = e.clientX;
        lastY = e.clientY;
      });
      lookZone.addEventListener('pointermove', (e) => {
        if (e.pointerId !== lookPointerId) return;
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        if (this.state === 'CH2_ACTIVE') this.ch2?.addLookDelta(dx, dy, this.sensitivity);
        else this.player.addLookDelta(dx, dy, this.sensitivity);
      });
      const endLook = () => { lookPointerId = null; };
      lookZone.addEventListener('pointerup', endLook);
      lookZone.addEventListener('pointercancel', endLook);
    }

    let lastInteractMs = 0;
    const triggerInstantInteract = (e) => {
      if (this.state !== 'PLAYING' && this.state !== 'CH2_ACTIVE') return;
      e.preventDefault();
      e.stopPropagation();
      const now = performance.now();
      if (now - lastInteractMs < 170) return;
      lastInteractMs = now;
      this.audio.init();
      if (this.state === 'CH2_ACTIVE') {
        this.ch2?.interact();
        return;
      }
      // Hızlı dokunuşlarda yakındaki hedefi anında yeniden hesapla (0 gecikme!)
      this.nearest = this.puzzles.findNearestInteractable(
        this.player.x,
        this.player.z,
        this.player.hidingSpot,
        this.lang
      );
      this.handleInteract();
    };
    const interactBtn = document.getElementById('btn-interact');
    if (interactBtn) {
      interactBtn.addEventListener('pointerdown', triggerInstantInteract);
    }

    const flashBtn = document.getElementById('btn-flash');
    if (flashBtn) {
      flashBtn.addEventListener('pointerdown', (e) => {
        if (this.state !== 'PLAYING' && this.state !== 'CH2_ACTIVE') return;
        e.preventDefault();
        e.stopPropagation();
        this.audio.init();
        if (this.state === 'CH2_ACTIVE') this.ch2?.toggleFlashlight();
        else this.player.toggleFlashlight(this.audio);
      });
    }

    const crouchBtn = document.getElementById('btn-crouch');
    if (crouchBtn) {
      crouchBtn.addEventListener('pointerdown', (e) => {
        if (this.state !== 'PLAYING' && this.state !== 'CH2_ACTIVE') return;
        e.preventDefault();
        e.stopPropagation();
        if (this.state === 'CH2_ACTIVE') this.ch2?.toggleCrouch();
        else this.player.toggleCrouch();
      });
    }

    const sprintBtn = document.getElementById('btn-sprint');
    if (sprintBtn) {
      sprintBtn.addEventListener('pointerdown', (e) => {
        if (this.state !== 'PLAYING' && this.state !== 'CH2_ACTIVE') return;
        e.preventDefault();
        e.stopPropagation();
        this.audio.init();
        if (this.state === 'CH2_ACTIVE') {
          this.ch2?.toggleSprint();
          return;
        }
        const ok = this.player.toggleSprint();
        if (!ok && this.player.exhausted) {
          this.ui.showToast(tr(this.lang, 'toasts.exhaustedMsg'), 1.6);
        }
      });
    }
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      this.player.keys.add(e.code);
      if (this.state === 'CH2_ACTIVE') {
        if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) this.ch2?.toggleSprint();
        if (e.code === 'KeyF') this.ch2?.toggleFlashlight();
        if (e.code === 'KeyC') this.ch2?.toggleCrouch();
        if (e.code === 'KeyE') this.ch2?.interact();
        if (e.code === 'KeyB' || e.code === 'Space') { e.preventDefault(); this.ch2?.ringBell(); }
        if (e.code === 'Escape') this.setPaused(true);
      } else if (this.state === 'PLAYING') {
        if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat) {
          const ok = this.player.toggleSprint();
          if (!ok && this.player.exhausted) {
            this.ui.showToast(tr(this.lang, 'toasts.exhaustedMsg'), 1.6);
          }
        }
        if (e.code === 'KeyF') this.player.toggleFlashlight(this.audio);
        if (e.code === 'KeyC') this.player.toggleCrouch();
        if (e.code === 'KeyE') this.handleInteract();
        if (e.code === 'Space' || e.code === 'KeyQ') { e.preventDefault(); this.handleShoot(); }
        if (e.code === 'Escape') this.setPaused(true);
        if (e.code === 'Tab') { e.preventDefault(); this.openJournal(); }
      } else if ((this.state === 'PAUSED' || this.state === 'CH2_PAUSED') && e.code === 'Escape') {
        this.setPaused(false);
      } else if (this.state === 'PUZZLE' && e.code === 'Escape') {
        this.closePuzzleModal();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.player.keys.delete(e.code);
    });
  }

  _bindLifecycleHooks() {
    window.__sonVardiyaBack = () => {
      if (this.ui.el.achievements && !this.ui.el.achievements.classList.contains('hidden')) {
        this.ui.closeAchievementsModal();
        return true;
      }
      if (this.state === 'CHAPTERS') { this.goToMenu(); return true; }
      if (this.state === 'PUZZLE') { this.closePuzzleModal(); return true; }
      if (this.state === 'CH2_ACTIVE') { this.setPaused(true); return true; }
      if (this.state === 'CH2_PAUSED') { this.setPaused(false); return true; }
      if (this.state === 'PLAYING') { this.setPaused(true); return true; }
      if (this.state === 'PAUSED') { this.setPaused(false); return true; }
      return false;
    };

    window.__sonVardiyaLifecycle = (event) => {
      if (event === 'pause') {
        this.audio.pause();
        if (this.state === 'PLAYING') this.setPaused(true);
      } else if (event === 'resume') {
        this.audio.resume();
        this.lastTs = performance.now();
      } else if (event === 'dispose') {
        this.dispose();
      }
    };

    window.__sonVardiyaMpStart = (rawJson) => {
      try {
        const room = JSON.parse(rawJson);
        this.mp = {
          active: true,
          code: room.code || null,
          isHost: Boolean(room.isHost),
          myUid: room.myUid || null,
          remotePlayers: (room.players || []).filter((p) => p.uid !== room.myUid),
          frozenUntilMs: Number(room.stalkerFrozenUntil || 0),
          targetStalker: null,
        };
        this.localDoorLocks.clear();
        this.mpSyncAccum = 0;
        this.audio.init();
        this.audio.resume();
        this.audio.stopMenuMusic();
        this.difficulty = room.difficulty || this.difficulty;
        this.ui.setActiveDifficulty(this.difficulty);
        this.puzzles.reset(Number(room.seed || Date.now()), CELL_SIZE);
        this.puzzles.applySharedState(room);
        this.player.reset();
        this.explored.fill(0);
        this._revealExplored(this.player.x, this.player.z);
        this.stalker.reset();
        this.stalker.setDifficulty(this.difficulty);
        this.scene?.resetEffects();
        this.lives = room.gameMode === 'hardcore' ? 1 : 3;
        this.alarmActive = Boolean(room.alarmActive);
        this.elapsedRun = 0;
        this.nearest = null;
        this.player.wakeUpInBed();
        this.wakeUpTimer = 1.45;
        this.wakeUpDuration = 1.45;
        this.audio.playWakeUpBreath();
        this.state = 'WAKE_UP';
        this.ui.showState('WAKE_UP');
        this.ui.updateWakeUp(0, this.lives);
        this.ui.showToast(tr(this.lang, 'toasts.mpStarted', { c: this.mp.code }), 3.0);
      } catch (e) {
        console.warn('MP start parse error:', e);
      }
    };

    window.__sonVardiyaMpUpdate = (rawJson) => {
      if (!this.mp.active) return;
      try {
        const data = JSON.parse(rawJson);
        const nowMs = Date.now();
        // Yakın zamanda yerel olarak açılan/kapatılan kapıları eski snapshot geri almasın!
        const preservedDoors = [];
        for (const [id, until] of this.localDoorLocks.entries()) {
          if (until > nowMs) {
            const ld = this.puzzles.doors.find((x) => x.id === id);
            if (ld) preservedDoors.push({ id, open: ld.open });
          } else {
            this.localDoorLocks.delete(id);
          }
        }
        this.puzzles.applySharedState(data);
        for (const p of preservedDoors) {
          const ld = this.puzzles.doors.find((x) => x.id === p.id);
          if (ld) ld.open = p.open;
        }
        if (typeof data.alarmActive === 'boolean') this.alarmActive = data.alarmActive;
        this.mp.remotePlayers = (data.players || []).filter((p) => p.uid !== data.myUid);

        const frozenUntil = Number(data.stalkerFrozenUntil || 0);
        if (frozenUntil > nowMs && frozenUntil > this.mp.frozenUntilMs) {
          this.mp.frozenUntilMs = frozenUntil;
          this.stalker.freeze(Math.max(1, (frozenUntil - nowMs) / 1000));
        }

        // Host dışındaki oyuncular yaratık hedef konumunu kaydeder, her karede yumuşakça süzülür!
        if (!this.mp.isHost && typeof data.stalkerX === 'number' && typeof data.stalkerZ === 'number') {
          this.mp.targetStalker = {
            x: data.stalkerX,
            z: data.stalkerZ,
            yaw: Number(data.stalkerYaw || 0),
          };
          if (data.stalkerState === 'FROZEN' && frozenUntil > nowMs) {
            this.stalker.state = 'FROZEN';
            this.stalker.frozenTimer = Math.max(0.5, (frozenUntil - nowMs) / 1000);
          } else if (data.stalkerState && data.stalkerState !== 'FROZEN') {
            this.stalker.state = data.stalkerState;
          }
        }
      } catch (e) {
        console.warn('MP update parse error:', e);
      }
    };
  }

  _loop(ts) {
    this.rafId = requestAnimationFrame((next) => this._loop(next));
    const minFrameMs = 1000 / Math.max(30, this.fpsCap || 60);
    if (this.lastRenderTs > 0 && ts - this.lastRenderTs < minFrameMs - 1.5) return;
    this.lastRenderTs = ts;

    const dt = Math.min(0.05, Math.max(0.001, (ts - this.lastTs) / 1000));
    this.lastTs = ts;

    this.fpsAccum += dt;
    this.fpsFrames += 1;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.state === 'CH2_ACTIVE' || this.state === 'CH2_PAUSED') {
      this.ch2?.update(dt, this.state === 'CH2_PAUSED');
      return;
    }

    if (this.state === 'MENU' || this.state === 'CHAPTERS') {
      this.menuOrbit += dt * 0.22;
      const previewPlayer = {
        x: 8.6 * CELL_SIZE + Math.sin(this.menuOrbit) * 1.1,
        z: 4.0 * CELL_SIZE + Math.cos(this.menuOrbit * 0.7) * 0.25,
        eyeY: 1.72,
        headBobY: Math.sin(this.menuOrbit * 2) * 0.03,
        headBobX: 0,
        pitchBob: 0,
        stepShake: 0,
        cameraRoll: Math.sin(this.menuOrbit * 0.5) * 0.025,
        flashSwayX: 0,
        flashSwayY: 0,
        handPump: 0,
        gunRecoil: 0,
        muzzleFlash: 0,
        yaw: -Math.PI * 0.5 + Math.sin(this.menuOrbit * 0.6) * 0.14,
        pitch: -0.02,
        flashlightOn: true,
        battery: 92,
        sprinting: false,
        moving: false,
      };
      const heroFranklin = [{
        uid: 'menu_hero_franklin',
        name: 'Franklin',
        x: 9.75 * CELL_SIZE,
        z: 4.08 * CELL_SIZE,
        yaw: Math.PI * 0.62 + Math.sin(this.menuOrbit * 0.5) * 0.08,
        flashlightOn: true,
        colorHex: '#45e3d6',
        hideTag: true,
      }];
      this.scene?.render(dt, previewPlayer, this.stalker, this.puzzles, false, 0, 0, heroFranklin);
      return;
    }

    if (this.state === 'ESCAPE_CUTSCENE') {
      this.escapeTimer -= dt;
      const progress = Math.max(0, Math.min(1, 1 - this.escapeTimer / this.escapeDuration));
      this.puzzles.updateDoors(dt);
      this.scene?.renderEscapeCutscene(dt, progress, this.player, this.stalker, this.puzzles);
      this.ui.updateEscapeCutscene(progress);
      if (this.escapeTimer <= 0) {
        this.state = 'ESCAPED';
        this.unlockAchievement('ch1');
        if (this.stalker.alertCount === 0) this.unlockAchievement('stealth');
        if (this.mp.active && this.mp.isHost) {
          window.SonVardiyaNative?.finishGame?.(true);
        }
        const mins = Math.floor(this.elapsedRun / 60);
        const secs = Math.floor(this.elapsedRun % 60);
        this.ui.showEscaped({
          ending: this.escapeEnding,
          difficulty: this.difficulty,
          elapsedText: `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`,
          lives: this.lives,
          items: this.puzzles.getItemCount(),
          notes: this.puzzles.collectedNotes.size,
          alerts: this.stalker.alertCount,
        });
      }
      return;
    }

    if (this.state === 'JUMPSCARE') {
      this.jumpscareTimer -= dt;
      const progress = Math.max(0, Math.min(1, 1 - this.jumpscareTimer / this.jumpscareDuration));
      const factor = Math.max(0.25, 1.0 - progress * 0.2);
      this.scene?.render(dt, this.player, this.stalker, this.puzzles, this.alarmActive, factor, 1.0);
      if (this.jumpscareTimer <= 0) {
        this.lives -= 1;
        if (this.lives > 0) {
          this.player.wakeUpInBed();
          this.stalker.pushAwayFrom(this.player.x, this.player.z);
          const bedDoor = this.puzzles.doors.find((d) => d.id === 'door_bed');
          if (bedDoor) bedDoor.open = false;
          this.wakeUpTimer = 2.1;
          this.wakeUpDuration = 2.1;
          this.audio.playWakeUpBreath();
          this.state = 'WAKE_UP';
          this.ui.showState('WAKE_UP');
          this.ui.updateWakeUp(0, this.lives);
        } else {
          this.state = 'GAME_OVER';
          if (this.mp.active && this.mp.isHost) {
            window.SonVardiyaNative?.finishGame?.(false);
          }
          this.ui.showState('GAME_OVER');
        }
      }
      return;
    }

    if (this.state === 'WAKE_UP') {
      this.wakeUpTimer -= dt;
      const progress = Math.max(0, Math.min(1, 1 - this.wakeUpTimer / this.wakeUpDuration));
      // Yataktan kalkış kamera animasyonu
      this.player.eyeY = 0.55 + (1.68 - 0.55) * Math.min(1, progress * 1.15);
      this.player.pitch = -0.22 + 0.18 * progress;
      this.player.cameraRoll = 0.34 * (1 - progress);
      this.puzzles.updateDoors(dt);
      this.ui.updateWakeUp(progress, this.lives);
      this.scene?.render(dt, this.player, this.stalker, this.puzzles, this.alarmActive, 0, 0);
      if (this.wakeUpTimer <= 0) {
        this.player.eyeY = 1.68;
        this.player.cameraRoll = 0;
        this.state = 'PLAYING';
        this.ui.showState('PLAYING');
        this.ui.showToast(
          this.lives === 3
            ? tr(this.lang, 'toasts.wakeFirst')
            : tr(this.lang, 'toasts.wakeAgain', { l: this.lives }),
          3.6
        );
      }
      return;
    }

    if (this.state === 'PLAYING') {
      this.elapsedRun += dt;
      this.player.update(dt, this.audio, this.puzzles, this.scene?.props);
      this._revealExplored(this.player.x, this.player.z);
      this.puzzles.updateDoors(dt);

      if (
        Math.round(this.player.z / CELL_SIZE) === 4 &&
        this.player.x > 4.0 * CELL_SIZE &&
        this.scene?.triggerEcho()
      ) {
        this.audio.playRadioStatic(0.85);
        this.ui.showToast(tr(this.lang, 'toasts.radioEcho'), 3.2);
      }

      if (this.mp.active && !this.mp.isHost && this.mp.targetStalker) {
        const ts = this.mp.targetStalker;
        const alpha = 1 - Math.exp(-dt * 11.5);
        const oldSx = this.stalker.x, oldSz = this.stalker.z;
        this.stalker.x += (ts.x - this.stalker.x) * alpha;
        this.stalker.z += (ts.z - this.stalker.z) * alpha;
        const interpSpd = Math.hypot(this.stalker.x - oldSx, this.stalker.z - oldSz) / Math.max(0.01, dt);
        this.stalker.isMoving = interpSpd > 0.15;
        this.stalker.moveSpeed = Math.min(6.0, interpSpd);
        let yDiff = ts.yaw - this.stalker.yaw;
        while (yDiff > Math.PI) yDiff -= Math.PI * 2;
        while (yDiff < -Math.PI) yDiff += Math.PI * 2;
        this.stalker.yaw += yDiff * alpha;
      }
      const ai = this.stalker.update(dt, this.player, this.audio, this.alarmActive, this.puzzles);
      this.audio.update(dt, ai.tension, this.alarmActive, ai.flickerIntensity);

      if (ai.caught) {
        this.audio.playJumpscareScream();
        this.jumpscareTimer = this.jumpscareDuration;
        this.state = 'JUMPSCARE';
        this.player.setMoveVector(0, 0);
        this.player.setSprint(false);
        this.ui.showState('JUMPSCARE');
        return;
      }

      const shake =
        ai.state === 'CHASE'
          ? Math.max(0.16, (1 - Math.min(1, ai.dist / 12)) * 0.85)
          : Math.max(0, (1 - Math.min(1, ai.dist / 8)) * 0.22);

      this.nearest = this.puzzles.findNearestInteractable(
        this.player.x,
        this.player.z,
        this.player.hidingSpot,
        this.lang
      );
      this.scene?.render(dt, this.player, this.stalker, this.puzzles, this.alarmActive, 0, shake, this.mp.remotePlayers);

      if (this.mp.active) {
        this.mpSyncAccum += dt;
        this.mpHeartbeat += dt;
        if (this.mpSyncAccum >= 0.11) {
          this.mpSyncAccum = 0;
          const hType = this.player.hidingSpot ? this.player.hidingSpot.type : 'none';
          const flash = Boolean(this.player.flashlightOn);
          const crouch = Boolean(this.player.crouching);
          const prev = this.lastMpSent;
          const yawDiff = prev ? Math.abs(Math.atan2(Math.sin(this.player.yaw - prev.yaw), Math.cos(this.player.yaw - prev.yaw))) : 99;
          const changed = !prev
            || Math.abs(this.player.x - prev.x) > 0.045
            || Math.abs(this.player.z - prev.z) > 0.045
            || Math.abs(this.player.eyeY - prev.eyeY) > 0.03
            || yawDiff > 0.055
            || flash !== prev.flash
            || crouch !== prev.crouch
            || hType !== prev.hType
            || this.lives !== prev.lives;
          if (changed || this.mpHeartbeat >= 1.4) {
            this.mpHeartbeat = 0;
            this.lastMpSent = {
              x: this.player.x,
              z: this.player.z,
              yaw: this.player.yaw,
              eyeY: this.player.eyeY,
              flash,
              crouch,
              hType,
              lives: this.lives,
            };
            window.SonVardiyaNative?.syncLocalPlayer?.(
              this.player.x,
              this.player.z,
              this.player.yaw,
              this.player.eyeY,
              flash,
              crouch,
              hType,
              this.lives
            );
          }
          if (this.mp.isHost) {
            window.SonVardiyaNative?.syncHostStalker?.(
              this.stalker.x,
              this.stalker.z,
              this.stalker.yaw,
              this.stalker.state,
              this.mp.frozenUntilMs > Date.now() ? this.mp.frozenUntilMs : 0,
              Boolean(this.alarmActive)
            );
          }
        }
      }

      this.hudAccum += dt;
      if (this.hudAccum >= 0.033) {
        const uiDt = this.hudAccum;
        this.hudAccum = 0;
        this.ui.updateHud(uiDt, {
          zone: getZoneName(this.player.x, this.player.z),
          mpCode: this.mp.active ? this.mp.code : null,
          mpCount: this.mp.active ? this.mp.remotePlayers.length + 1 : 0,
          lives: this.lives,
          items: this.puzzles.getItemCount(),
          hasCard: this.puzzles.collectedItems.has('item_card'),
          hasPistol: this.puzzles.hasPistol,
          ammo: this.puzzles.ammo,
          medCount: this.puzzles.medCount,
          adrenalineRemaining: this.player.adrenalineTimer || 0,
          frozenRemaining: ai.frozenRemaining || 0,
          phases: this.puzzles.getPhaseCount(),
          notes: this.puzzles.collectedNotes.size,
          objective: this.puzzles.getObjectiveText(this.lang),
          fps: this.currentFps,
          stamina: this.player.stamina,
          exhausted: this.player.exhausted,
          battery: this.player.battery,
          noiseRadius: this.player.noiseRadius,
          awareness: ai.awareness,
          stalkerState: ai.state,
          dangerClose: Boolean(ai.dangerClose),
          isBehind: Boolean(ai.isBehind),
          stealthHidden: Boolean(ai.stealthHidden),
          tension: ai.tension,
          lateral: ai.lateral,
          alarmActive: this.alarmActive,
          flashlightOn: this.player.flashlightOn,
          crouching: this.player.crouching,
          sprintToggled: this.player.sprinting,
          sprinting: this.player.sprinting && this.player.moving,
          moving: this.player.moving,
          crosshairSpread: this.player.crosshairSpread || 0,
          hitMarker: (this.player.hitMarkerTimer || 0) > 0,
          hidingType: this.player.hidingSpot ? this.player.hidingSpot.type : null,
          nearest: this.nearest,
          minimap: {
            map: WORLD_MAP,
            explored: this.explored,
            cellSize: CELL_SIZE,
            px: this.player.x,
            pz: this.player.z,
            yaw: this.player.yaw,
            canEscape: this.puzzles.canEscape(),
            remotePlayers: this.mp.active ? this.mp.remotePlayers : [],
          },
        });
      }
    } else if (this.state === 'PAUSED' || this.state === 'PUZZLE') {
      this.scene?.render(0, this.player, this.stalker, this.puzzles, this.alarmActive, 0, 0, this.mp.remotePlayers);
    }
  }

  dispose() {
    if (this.breakerOpenTimer) {
      clearTimeout(this.breakerOpenTimer);
      this.breakerOpenTimer = null;
    }
    cancelAnimationFrame(this.rafId);
    this.audio?.dispose();
    this.scene?.dispose();
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__sonVardiyaApp = new GameApp();
});
