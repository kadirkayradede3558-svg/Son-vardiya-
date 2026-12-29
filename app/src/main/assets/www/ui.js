/**
 * SON VARDİYA: KARA KORİDOR
 * ui.js — Açık Kitap Okuyucu, Zorluk Modları (Kolay/Orta/Zor),
 * Saklanma Maskesi (Dolap Panjuru / Yatak Altı), Toggle Koşu & Yorgunluk HUD'u
 */

import { STRINGS, tr } from './i18n.js';

export class UIController {
  constructor(callbacks) {
    this.cb = callbacks;
    this.lang = 'tr';
    this.currentDifficulty = 'medium';
    this.el = {
      menu: document.getElementById('screen-menu'),
      chapters: document.getElementById('screen-chapters'),
      hud: document.getElementById('hud'),
      pause: document.getElementById('modal-pause'),
      journal: document.getElementById('modal-journal'),
      achievements: document.getElementById('modal-achievements'),
      note: document.getElementById('modal-note'),
      breaker: document.getElementById('modal-breaker'),
      acoustic: document.getElementById('modal-acoustic'),
      keypad: document.getElementById('modal-keypad'),
      gameOver: document.getElementById('screen-gameover'),
      escaped: document.getElementById('screen-escaped'),
      escapeCutscene: document.getElementById('escape-cutscene-overlay'),
      escapeBloom: document.getElementById('escape-bloom'),
      escapeCaption: document.querySelector('#escape-cutscene-overlay .escape-caption'),
      escapeCutTitle: document.getElementById('escape-cut-title'),
      escapeCutSub: document.getElementById('escape-cut-sub'),
      settingsDrawer: document.getElementById('settings-drawer'),
      wakeUp: document.getElementById('wakeup-overlay'),
      wakeUpText: document.getElementById('wakeup-text'),
      wakeUpSub: document.getElementById('wakeup-sub'),
      hidingOverlay: document.getElementById('hiding-overlay'),
      hidingLabel: document.getElementById('hiding-label'),

      zoneLabel: document.getElementById('hud-zone'),
      mpBadge: document.getElementById('hud-mp'),
      livesBadge: document.getElementById('hud-lives'),
      itemsBadge: document.getElementById('hud-items'),
      cardBadge: document.getElementById('hud-card'),
      ammoBadge: document.getElementById('hud-ammo'),
      phaseBadge: document.getElementById('hud-phase'),
      noteCount: document.getElementById('hud-notes'),
      fpsBadge: document.getElementById('hud-fps'),
      stealthBadge: document.getElementById('hud-stealth'),
      boostBadge: document.getElementById('hud-boost'),
      frozenBadge: document.getElementById('hud-frozen'),
      aiBadge: document.getElementById('hud-ai'),
      objectiveText: document.getElementById('hud-objective'),
      minimap: document.getElementById('minimap'),
      staminaFill: document.getElementById('stamina-fill'),
      batteryFill: document.getElementById('battery-fill'),
      noiseFill: document.getElementById('noise-fill'),
      awareWrap: document.getElementById('aware-wrap'),
      awareFill: document.getElementById('aware-fill'),
      vignette: document.getElementById('danger-vignette'),
      filmOverlay: document.getElementById('film-overlay'),
      noiseGrain: document.getElementById('noise-grain'),
      threatLeft: document.getElementById('threat-left'),
      threatRight: document.getElementById('threat-right'),
      sprintOverlay: document.getElementById('sprint-overlay'),
      jumpscare: document.getElementById('jumpscare-overlay'),
      promptBtn: document.getElementById('btn-interact'),
      promptLabel: document.getElementById('interact-label'),
      dangerAlert: document.getElementById('danger-alert'),
      toast: document.getElementById('hud-toast'),
      reticle: document.getElementById('reticle'),
      menuDesc: document.getElementById('menu-desc'),
      btnPause: document.getElementById('btn-pause'),

      btnFlash: document.getElementById('btn-flash'),
      btnCrouch: document.getElementById('btn-crouch'),
      btnSprint: document.getElementById('btn-sprint'),
      btnFire: document.getElementById('btn-fire'),
      btnMed: document.getElementById('btn-med'),
    };
    this.minimapCtx = this.el.minimap?.getContext('2d') || null;
    this.toastTimer = 0;
    this._initProceduralNoiseOverlay();
    this._bindStaticControls();
  }

  _initProceduralNoiseOverlay() {
    const grainEl = this.el.noiseGrain;
    if (!grainEl) return;
    try {
      const size = 128;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const ctx = c.getContext('2d');
      if (!ctx) return;
      const img = ctx.createImageData(size, size);
      const d = img.data;
      // Seamless hash-based procedural value noise (hafif kontrastlı, düşük CPU maliyeti)
      const hash = (x, y) => {
        const s = Math.sin(((x + size) % size) * 127.1 + ((y + size) % size) * 311.7) * 43758.5453;
        return s - Math.floor(s);
      };
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const fine = hash(x, y);
          const coarse = (
            hash(x >> 1, y >> 1) +
            hash((x >> 1) + 1, y >> 1) +
            hash(x >> 1, (y >> 1) + 1) +
            hash((x >> 1) + 1, (y >> 1) + 1)
          ) * 0.25;
          const v = Math.floor((fine * 0.68 + coarse * 0.32) * 255);
          const i = (y * size + x) * 4;
          d[i] = v;
          d[i + 1] = Math.min(255, v + 4);
          d[i + 2] = Math.min(255, v + 6);
          d[i + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      grainEl.style.backgroundImage = `url(${c.toDataURL('image/png')})`;
    } catch (_e) {}
  }

  _bindStaticControls() {
    document.getElementById('btn-play')?.addEventListener('click', () => {
      if (this.cb.onOpenChapters) this.cb.onOpenChapters();
      else this.cb.onStart?.();
    });
    document.getElementById('btn-chapter-1')?.addEventListener('click', () => this.cb.onStart?.());
    document.getElementById('btn-chapter-2')?.addEventListener('click', () => this.cb.onStartChapter2?.());
    document.getElementById('btn-chapters-back')?.addEventListener('click', () => this.cb.onBackToMenu?.());
    document.getElementById('btn-finish-test')?.addEventListener('click', () => this.cb.onFinishTest?.());
    document.getElementById('btn-multiplayer')?.addEventListener('click', () => this.cb.onOpenMultiplayer?.());
    document.getElementById('btn-menu-settings')?.addEventListener('click', () => {
      this.el.settingsDrawer?.classList.toggle('hidden');
    });
    document.getElementById('btn-close-settings')?.addEventListener('click', () => {
      this.el.settingsDrawer?.classList.add('hidden');
    });

    document.getElementById('btn-pause')?.addEventListener('click', () => this.cb.onPause());
    document.getElementById('btn-journal')?.addEventListener('click', () => this.cb.onOpenJournal());
    document.getElementById('btn-resume')?.addEventListener('click', () => this.cb.onResume());
    document.getElementById('btn-restart')?.addEventListener('click', () => this.cb.onRestart());
    document.getElementById('btn-to-menu')?.addEventListener('click', () => this.cb.onToMenu());

    document.getElementById('btn-achievements')?.addEventListener('click', () => this.cb.onOpenAchievements?.());
    document.getElementById('btn-close-achievements')?.addEventListener('click', () => this.cb.onCloseAchievements?.());
    document.getElementById('btn-close-journal')?.addEventListener('click', () => this.cb.onCloseModal());
    document.getElementById('btn-close-note')?.addEventListener('click', () => this.cb.onCloseModal());
    document.getElementById('btn-close-breaker')?.addEventListener('click', () => this.cb.onCloseModal());
    document.getElementById('btn-close-acoustic')?.addEventListener('click', () => this.cb.onCloseModal());
    document.getElementById('btn-close-keypad')?.addEventListener('click', () => this.cb.onCloseModal());

    document.getElementById('btn-gameover-restart')?.addEventListener('click', () => this.cb.onRestart());
    document.getElementById('btn-gameover-menu')?.addEventListener('click', () => this.cb.onToMenu());
    document.getElementById('btn-escaped-replay')?.addEventListener('click', () => this.cb.onRestart());
    document.getElementById('btn-escaped-menu')?.addEventListener('click', () => this.cb.onToMenu());

    this.el.btnFire?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.cb.onFire?.();
    });

    this.el.btnMed?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.cb.onUseMed?.();
    });

    document.getElementById('btn-bell')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.cb.onRingBell?.();
    });
    document.getElementById('btn-ch2-call')?.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.cb.onCallPolice?.();
    });
    document.getElementById('btn-ch2-replay')?.addEventListener('click', () => this.cb.onStartChapter2?.());
    document.getElementById('btn-ch2-menu')?.addEventListener('click', () => this.cb.onToMenu?.());

    // Grafik kalitesi butonları
    document.querySelectorAll('[data-quality]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const q = btn.getAttribute('data-quality');
        this.setActiveQuality(q);
        this.cb.onQualityChange(q);
      });
    });

    // Zorluk modu butonları (Menü + Ayarlar + Duraklatma)
    document.querySelectorAll('[data-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const d = btn.getAttribute('data-diff');
        this.setActiveDifficulty(d);
        this.cb.onDifficultyChange?.(d);
      });
    });

    // FPS Limiti butonları (30 / 60 / 120 FPS)
    document.querySelectorAll('[data-fps-cap]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const cap = Number(btn.getAttribute('data-fps-cap')) || 60;
        this.setActiveFpsCap(cap);
        this.cb.onFpsCapChange?.(cap);
      });
    });

    // Oyun dili butonları (TR / EN)
    document.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const lang = btn.getAttribute('data-lang') === 'en' ? 'en' : 'tr';
        this.applyLanguage(lang);
        this.cb.onLanguageChange?.(lang);
      });
    });

    // Sekmeli Ayarlar (Grafik / Ses / Oyun) — her panel bağımsız çalışır
    document.querySelectorAll('[data-settings-root]').forEach((root) => {
      const tabs = root.querySelectorAll('[data-settings-tab]');
      const panels = root.querySelectorAll('[data-settings-panel]');
      tabs.forEach((btn) => {
        btn.addEventListener('click', () => {
          const target = btn.getAttribute('data-settings-tab');
          tabs.forEach((t) => t.classList.toggle('active', t.getAttribute('data-settings-tab') === target));
          panels.forEach((p) => p.classList.toggle('hidden', p.getAttribute('data-settings-panel') !== target));
        });
      });
    });

    const volSliders = document.querySelectorAll('[data-volume-slider]');
    volSliders.forEach((sl) => {
      sl.addEventListener('input', () => {
        const val = Number(sl.value) / 100;
        volSliders.forEach((other) => { other.value = sl.value; });
        document.querySelectorAll('[data-vol-value]').forEach((lbl) => {
          lbl.textContent = `%${Math.round(val * 100)}`;
        });
        this.cb.onVolumeChange(val);
      });
    });

    const sfxSliders = document.querySelectorAll('[data-sfx-slider]');
    sfxSliders.forEach((sl) => {
      sl.addEventListener('input', () => {
        const val = Number(sl.value) / 100;
        sfxSliders.forEach((other) => { other.value = sl.value; });
        document.querySelectorAll('[data-sfx-value]').forEach((lbl) => {
          lbl.textContent = `%${Math.round(val * 100)}`;
        });
        this.cb.onSfxVolumeChange?.(val);
      });
    });

    const brSliders = document.querySelectorAll('[data-brightness-slider]');
    brSliders.forEach((sl) => {
      sl.addEventListener('input', () => {
        const pct = Math.max(55, Math.min(165, Number(sl.value) || 112));
        brSliders.forEach((other) => { other.value = String(pct); });
        document.querySelectorAll('[data-brightness-value]').forEach((lbl) => {
          lbl.textContent = `%${Math.round(pct)}`;
        });
        this.cb.onBrightnessChange?.(pct / 100);
      });
    });

    document.querySelectorAll('[data-fps-toggle]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const show = chk.checked;
        document.querySelectorAll('[data-fps-toggle]').forEach((o) => { o.checked = show; });
        this.el.fpsBadge?.classList.toggle('hidden', !show);
      });
    });

    document.querySelectorAll('[data-music-toggle]').forEach((chk) => {
      chk.addEventListener('change', () => {
        const enabled = chk.checked;
        document.querySelectorAll('[data-music-toggle]').forEach((o) => { o.checked = enabled; });
        this.cb.onMusicToggle?.(enabled);
      });
    });

    const sensSliders = document.querySelectorAll('[data-sens-slider]');
    sensSliders.forEach((sl) => {
      sl.addEventListener('input', () => {
        const v = Number(sl.value);
        sensSliders.forEach((o) => { o.value = sl.value; });
        document.querySelectorAll('[data-sens-value]').forEach((lbl) => {
          lbl.textContent = v.toFixed(1);
        });
        this.cb.onSensitivityChange(v / 1000);
      });
    });
  }

  setActiveQuality(q) {
    document.querySelectorAll('[data-quality]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-quality') === q);
    });
  }

  setActiveDifficulty(d) {
    this.currentDifficulty = d || 'medium';
    document.querySelectorAll('[data-diff]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-diff') === this.currentDifficulty);
    });
    const key =
      this.currentDifficulty === 'easy'
        ? 'diffLabelEasy'
        : this.currentDifficulty === 'hard'
          ? 'diffLabelHard'
          : 'diffLabelMedium';
    document.querySelectorAll('[data-diff-label]').forEach((el) => {
      el.textContent = tr(this.lang, key);
    });
  }

  setActiveFpsCap(cap) {
    const valid = cap === 30 || cap === 120 ? cap : 60;
    document.querySelectorAll('[data-fps-cap]').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.getAttribute('data-fps-cap')) === valid);
    });
  }

  applyLanguage(lang) {
    this.lang = lang === 'en' ? 'en' : 'tr';
    document.documentElement.lang = this.lang;
    document.querySelectorAll('[data-lang]').forEach((btn) => {
      btn.classList.toggle('active', btn.getAttribute('data-lang') === this.lang);
    });
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      if (key) el.textContent = tr(this.lang, key);
    });
    if (this.el.menuDesc) {
      this.el.menuDesc.innerHTML = (STRINGS[this.lang] || STRINGS.tr).menuDesc;
    }
    if (this.el.btnPause) {
      this.el.btnPause.setAttribute('aria-label', tr(this.lang, 'pauseAria'));
    }
    this.el.btnFire?.setAttribute('aria-label', tr(this.lang, 'fire'));
    this.el.btnCrouch?.setAttribute('aria-label', tr(this.lang, 'crouch'));
    this.el.btnSprint?.setAttribute('aria-label', tr(this.lang, 'sprint'));
    this.el.btnFlash?.setAttribute('aria-label', tr(this.lang, 'flash'));
    this.el.btnMed?.setAttribute('aria-label', tr(this.lang, 'medBtn'));
    if (this.el.cardBadge) {
      this.el.cardBadge.innerHTML = '';
      const chip = document.createElement('span');
      chip.className = 'pvc-chip';
      this.el.cardBadge.appendChild(chip);
      this.el.cardBadge.appendChild(document.createTextNode(tr(this.lang, 'card')));
    }
    this.setActiveDifficulty(this.currentDifficulty);
  }

  syncPrefsUI(volume, sensitivity, difficulty, fpsCap = 60, lang = 'tr', musicEnabled = true, sfxVolume = 0.9, brightness = 1.12) {
    const volPct = Math.round(volume * 100);
    document.querySelectorAll('[data-volume-slider]').forEach((sl) => { sl.value = String(volPct); });
    document.querySelectorAll('[data-vol-value]').forEach((lbl) => { lbl.textContent = `%${volPct}`; });
    const sfxPct = Math.round(sfxVolume * 100);
    document.querySelectorAll('[data-sfx-slider]').forEach((sl) => { sl.value = String(sfxPct); });
    document.querySelectorAll('[data-sfx-value]').forEach((lbl) => { lbl.textContent = `%${sfxPct}`; });
    const brPct = Math.max(55, Math.min(165, Math.round((Number(brightness) || 1.12) * 100)));
    document.querySelectorAll('[data-brightness-slider]').forEach((sl) => { sl.value = String(brPct); });
    document.querySelectorAll('[data-brightness-value]').forEach((lbl) => { lbl.textContent = `%${brPct}`; });
    const sensVal = Math.max(1.5, Math.min(12.0, sensitivity * 1000));
    document.querySelectorAll('[data-sens-slider]').forEach((sl) => { sl.value = sensVal.toFixed(1); });
    document.querySelectorAll('[data-sens-value]').forEach((lbl) => { lbl.textContent = sensVal.toFixed(1); });
    document.querySelectorAll('[data-music-toggle]').forEach((chk) => { chk.checked = Boolean(musicEnabled); });
    this.setActiveFpsCap(fpsCap);
    this.applyLanguage(lang);
    if (difficulty) this.setActiveDifficulty(difficulty);
  }

  setChapter2Mode(flag) {
    document.body.classList.toggle('ch2-mode', Boolean(flag));
    if (!flag) {
      document.getElementById('btn-bell')?.classList.add('hidden');
      document.getElementById('btn-ch2-call')?.classList.add('hidden');
      document.getElementById('ch2-speech-bubble')?.classList.add('hidden');
      document.getElementById('ch2-police-strobe')?.classList.add('hidden');
      document.getElementById('ch2-cutscene-bars')?.classList.add('hidden');
      document.getElementById('ch2-cutscene-caption')?.classList.add('hidden');
      document.getElementById('ch2-loading')?.classList.add('hidden');
      document.getElementById('screen-ch2-complete')?.classList.add('hidden');
    }
  }

  showState(state) {
    this.el.menu?.classList.toggle('hidden', state !== 'MENU');
    this.el.chapters?.classList.toggle('hidden', state !== 'CHAPTERS');
    this.el.hud?.classList.toggle('hidden', state !== 'PLAYING');
    this.el.pause?.classList.toggle('hidden', state !== 'PAUSED');
    this.el.gameOver?.classList.toggle('hidden', state !== 'GAME_OVER');
    this.el.escaped?.classList.toggle('hidden', state !== 'ESCAPED');
    this.el.escapeCutscene?.classList.toggle('hidden', state !== 'ESCAPE_CUTSCENE');
    this.el.jumpscare?.classList.toggle('hidden', state !== 'JUMPSCARE');
    this.el.wakeUp?.classList.toggle('hidden', state !== 'WAKE_UP');

    if (state === 'MENU') {
      document.getElementById('screen-ch2-complete')?.classList.add('hidden');
      document.getElementById('ch2-loading')?.classList.add('hidden');
    }
    if (state !== 'PUZZLE') this.closeAllModals();
    if (state !== 'MENU') this.el.settingsDrawer?.classList.add('hidden');
    if (state !== 'PLAYING') {
      if (this.el.threatLeft) this.el.threatLeft.style.opacity = '0';
      if (this.el.threatRight) this.el.threatRight.style.opacity = '0';
      if (this.el.sprintOverlay) this.el.sprintOverlay.style.opacity = '0';
      if (this.el.filmOverlay) this.el.filmOverlay.style.setProperty('--grain-opacity', '0.055');
      this.el.hidingOverlay?.classList.add('hidden');
      this.el.dangerAlert?.classList.add('hidden');
    }
    if (state === 'ESCAPE_CUTSCENE') {
      if (this.el.vignette) this.el.vignette.style.opacity = '0';
    }
  }

  updateEscapeCutscene(progress) {
    const p = Math.max(0, Math.min(1, progress));
    if (this.el.escapeBloom) {
      const bloom = Math.pow(Math.max(0, (p - 0.12) / 0.88), 1.8);
      this.el.escapeBloom.style.opacity = bloom.toFixed(3);
    }
    if (this.el.escapeCaption) {
      const showCap = p > 0.30 && p < 0.96;
      this.el.escapeCaption.style.opacity = showCap ? '1' : '0';
    }
    if (this.el.escapeCutTitle) {
      this.el.escapeCutTitle.textContent = tr(this.lang, 'escapeCutTitle');
    }
    if (this.el.escapeCutSub) {
      this.el.escapeCutSub.textContent = tr(this.lang, 'escapeCutSub');
    }
  }

  updateWakeUp(progress, livesRemaining) {
    if (!this.el.wakeUp) return;
    const alpha = Math.max(0, Math.min(1, 1 - Math.pow(progress, 1.35)));
    this.el.wakeUp.style.opacity = alpha.toFixed(3);
    if (this.el.wakeUpText) this.el.wakeUpText.textContent = tr(this.lang, 'wakeTitle');
    if (this.el.wakeUpSub) this.el.wakeUpSub.textContent = `${tr(this.lang, 'wakeSub')}: ${livesRemaining}/3`;
  }

  closeAllModals() {
    this.el.journal?.classList.add('hidden');
    this.el.achievements?.classList.add('hidden');
    this.el.note?.classList.add('hidden');
    this.el.breaker?.classList.add('hidden');
    this.el.acoustic?.classList.add('hidden');
    this.el.keypad?.classList.add('hidden');
  }

  closeAchievementsModal() {
    this.el.achievements?.classList.add('hidden');
  }

  openAchievementsModal(unlockedSet) {
    const list = document.getElementById('achievements-list');
    const sub = document.getElementById('ach-sub');
    const items = ['ch1', 'stealth', 'freeze', 'books', 'med', 'ch2', 'ch3'];
    const unlockedCount = items.filter((id) => unlockedSet && unlockedSet.has(id)).length;
    if (sub) sub.textContent = `${tr(this.lang, 'achievementsSub')} · ${unlockedCount}/${items.length}`;
    if (list) {
      list.innerHTML = '';
      const trophySvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"></path><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"></path><path d="M4 22h16"></path><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"></path><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"></path><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"></path></svg>';
      const lockSvg = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></svg>';
      for (const id of items) {
        const done = Boolean(unlockedSet && unlockedSet.has(id));
        const card = document.createElement('div');
        card.className = `ach-card ${done ? 'unlocked' : 'locked'}`;
        const icon = document.createElement('div');
        icon.className = 'ach-icon';
        icon.innerHTML = done ? trophySvg : lockSvg;
        const info = document.createElement('div');
        info.className = 'ach-info';
        const t = document.createElement('div');
        t.className = 'ach-title';
        t.textContent = tr(this.lang, `ach.${id}_title`);
        const d = document.createElement('div');
        d.className = 'ach-desc';
        d.textContent = tr(this.lang, `ach.${id}_desc`);
        info.appendChild(t);
        info.appendChild(d);
        const state = document.createElement('span');
        state.className = 'ach-state';
        state.textContent = tr(this.lang, done ? 'achUnlocked' : 'achLocked');
        card.appendChild(icon);
        card.appendChild(info);
        card.appendChild(state);
        list.appendChild(card);
      }
    }
    this.el.achievements?.classList.remove('hidden');
  }

  showToast(message, duration = 2.8) {
    if (!this.el.toast) return;
    this.el.toast.textContent = message;
    this.el.toast.classList.remove('hidden');
    this.toastTimer = duration;
  }

  updateHud(dt, data) {
    if (this.toastTimer > 0) {
      this.toastTimer -= dt;
      if (this.toastTimer <= 0) this.el.toast?.classList.add('hidden');
    }

    if (this.el.zoneLabel) this.el.zoneLabel.textContent = data.zone;
    if (this.el.mpBadge) {
      const hasMp = Boolean(data.mpCode);
      this.el.mpBadge.classList.toggle('hidden', !hasMp);
      if (hasMp) this.el.mpBadge.textContent = `${tr(this.lang, 'toasts.roomWord')} ${data.mpCode} · ${data.mpCount || 1}/4`;
    }
    if (this.el.livesBadge) {
      const lv = Math.max(0, Math.min(3, data.lives | 0));
      if (this._lastLivesRendered !== lv) {
        this._lastLivesRendered = lv;
        let hearts = '<span class="life-hearts" aria-hidden="true">';
        for (let i = 0; i < 3; i++) {
          hearts += `<svg class="life-heart ${i < lv ? 'on' : 'off'}" viewBox="0 0 24 24" stroke-width="2"><path d="M12 21s-7-4.5-9.3-8.6C.8 9 2.5 5 6.4 5c2.1 0 3.7 1.1 5.6 3.1C13.9 6.1 15.5 5 17.6 5c3.9 0 5.6 4 3.7 7.4C19 16.5 12 21 12 21z"/></svg>`;
        }
        hearts += `</span><span>${lv}/3</span>`;
        this.el.livesBadge.innerHTML = hearts;
        this.el.livesBadge.classList.toggle('critical', lv === 1);
      }
    }
    if (this.el.itemsBadge) {
      const txt = `${data.items}/3`;
      const valEl = this.el.itemsBadge.querySelector('.bval');
      if (valEl) valEl.textContent = txt; else this.el.itemsBadge.textContent = txt;
    }
    if (this.el.cardBadge) this.el.cardBadge.classList.toggle('hidden', !data.hasCard);
    if (this.el.phaseBadge) {
      const txt = `${data.phases}/3`;
      const valEl = this.el.phaseBadge.querySelector('.bval');
      if (valEl) valEl.textContent = txt; else this.el.phaseBadge.textContent = txt;
    }
    if (this.el.noteCount) {
      const txt = `${data.notes}/6`;
      const valEl = this.el.noteCount.querySelector('.bval');
      if (valEl) valEl.textContent = txt; else this.el.noteCount.textContent = txt;
    }
    if (this.el.objectiveText) this.el.objectiveText.textContent = data.objective;
    if (this.el.fpsBadge) this.el.fpsBadge.textContent = `${data.fps}`;
    if (this.el.stealthBadge) {
      this.el.stealthBadge.classList.toggle('hidden', !data.stealthHidden);
    }
    if (this.el.boostBadge) {
      const adv = data.adrenalineRemaining || 0;
      this.el.boostBadge.classList.toggle('hidden', adv <= 0.1);
      if (adv > 0.1) this.el.boostBadge.textContent = `${tr(this.lang, 'medBoost')}: ${Math.ceil(adv)}s`;
    }

    if (this.el.ammoBadge) {
      this.el.ammoBadge.classList.toggle('hidden', !data.hasPistol);
      const txt = `${data.ammo}`;
      const valEl = this.el.ammoBadge.querySelector('.bval');
      if (valEl) valEl.textContent = txt; else this.el.ammoBadge.textContent = txt;
    }
    if (this.el.btnMed) {
      const mc = data.medCount || 0;
      this.el.btnMed.classList.toggle('hidden', mc <= 0 || Boolean(data.hidingType));
      if (mc > 0) {
        const cntEl = this.el.btnMed.querySelector('.med-count');
        if (cntEl) cntEl.textContent = `×${mc}`;
        this.el.btnMed.setAttribute('aria-label', `${tr(this.lang, 'medBtn')} ×${mc}`);
      }
    }
    if (this.el.btnFire) {
      const showFire = data.hasPistol && !data.hidingType;
      this.el.btnFire.classList.toggle('hidden', !showFire);
      this.el.btnFire.classList.toggle('empty', data.ammo <= 0);
      this.el.btnFire.setAttribute('aria-label', `${tr(this.lang, 'fire')} (${data.ammo})`);
    }

    // Saklanma kamera maskesi (dolap panjuru veya yatak altı gölgesi)
    if (this.el.hidingOverlay) {
      const hideType = data.hidingType;
      this.el.hidingOverlay.classList.toggle('hidden', !hideType);
      this.el.hidingOverlay.classList.toggle('locker-mode', hideType === 'locker');
      this.el.hidingOverlay.classList.toggle('bed-mode', hideType === 'bed');
      if (this.el.hidingLabel) {
        this.el.hidingLabel.textContent =
          hideType === 'locker'
            ? tr(this.lang, 'hideLocker')
            : hideType === 'bed'
              ? tr(this.lang, 'hideBed')
              : '';
      }
    }

    if (this.el.frozenBadge) {
      const fz = data.frozenRemaining || 0;
      this.el.frozenBadge.classList.toggle('hidden', fz <= 0.1);
      if (fz > 0.1) this.el.frozenBadge.textContent = `${tr(this.lang, 'frozen')}: ${Math.ceil(fz)}s`;
    }

    if (this.el.aiBadge) {
      const st = data.stalkerState || 'PATROL';
      this.el.aiBadge.textContent = tr(this.lang, `aiStates.${st}`) || st;
      this.el.aiBadge.classList.toggle('chase', st === 'CHASE');
      this.el.aiBadge.classList.toggle('stalk', st === 'STALK' || st === 'SEARCH' || st === 'INVESTIGATE');
      this.el.aiBadge.classList.toggle('frozen-tag', st === 'FROZEN');
    }

    // Yakınlık uyarısı: KAÇ! KOŞ! / ARKANDA! KAÇ!
    if (this.el.dangerAlert) {
      const showDanger = Boolean(data.dangerClose) && data.stalkerState !== 'FROZEN' && !data.hidingType;
      this.el.dangerAlert.classList.toggle('hidden', !showDanger);
      if (showDanger) {
        const behind = Boolean(data.isBehind);
        this.el.dangerAlert.classList.toggle('behind', behind);
        this.el.dangerAlert.textContent = tr(this.lang, behind ? 'runBehind' : 'runNow');
      }
    }

    if (this.el.staminaFill) {
      this.el.staminaFill.style.width = `${Math.round(data.stamina)}%`;
      this.el.staminaFill.classList.toggle('exhausted', Boolean(data.exhausted));
    }
    if (this.el.batteryFill) this.el.batteryFill.style.width = `${Math.round(data.battery)}%`;
    if (this.el.noiseFill) {
      const noisePct = Math.min(100, Math.round((data.noiseRadius / 15) * 100));
      this.el.noiseFill.style.width = `${noisePct}%`;
      this.el.noiseFill.classList.toggle('hot', noisePct > 65);
    }

    const showAware = (data.awareness > 6 || data.stalkerState === 'CHASE') && data.stalkerState !== 'FROZEN';
    this.el.awareWrap?.classList.toggle('hidden', !showAware);
    if (this.el.awareFill) {
      this.el.awareFill.style.width = `${Math.round(data.awareness)}%`;
      this.el.awareFill.classList.toggle('chase', data.stalkerState === 'CHASE');
    }

    if (this.el.vignette) {
      const vAlpha = data.stalkerState === 'FROZEN'
        ? 0
        : Math.max(0, Math.min(0.86, data.tension * 0.72 + (data.alarmActive ? 0.16 : 0)));
      this.el.vignette.style.opacity = vAlpha.toFixed(2);
    }
    if (this.el.filmOverlay) {
      const gOp = data.stalkerState === 'FROZEN'
        ? 0.048
        : Math.min(0.155, 0.055 + (data.tension || 0) * 0.085 + (data.alarmActive ? 0.025 : 0));
      this.el.filmOverlay.style.setProperty('--grain-opacity', gOp.toFixed(3));
    }

    const lat = data.lateral || 0;
    const tPow = data.tension > 0.24 && data.stalkerState !== 'FROZEN' ? data.tension : 0;
    if (this.el.threatLeft) this.el.threatLeft.style.opacity = Math.max(0, -lat * tPow * 1.1).toFixed(2);
    if (this.el.threatRight) this.el.threatRight.style.opacity = Math.max(0, lat * tPow * 1.1).toFixed(2);

    this.el.btnFlash?.classList.toggle('active', data.flashlightOn);
    this.el.btnCrouch?.classList.toggle('active', data.crouching);
    if (this.el.btnSprint) {
      this.el.btnSprint.classList.toggle('active', Boolean(data.sprintToggled));
      this.el.btnSprint.classList.toggle('exhausted', Boolean(data.exhausted));
      const spLabel = data.exhausted
        ? tr(this.lang, 'exhausted')
        : data.sprintToggled
          ? tr(this.lang, 'sprintStop')
          : tr(this.lang, 'sprint');
      this.el.btnSprint.setAttribute('aria-label', spLabel);
    }
    if (this.el.sprintOverlay) {
      this.el.sprintOverlay.style.opacity = data.sprinting ? '0.9' : '0';
    }

    if (this.el.reticle) {
      const spreadPx = Math.max(4, Math.min(28, 7 + (data.crosshairSpread || 0)));
      this.el.reticle.style.setProperty('--spread', `${spreadPx.toFixed(1)}px`);
      this.el.reticle.classList.toggle('armed', Boolean(data.hasPistol && !data.hidingType));
      this.el.reticle.classList.toggle('crouching', Boolean(data.crouching));
      this.el.reticle.classList.toggle('sprinting', Boolean(data.sprinting));
      this.el.reticle.classList.toggle('hit', Boolean(data.hitMarker));
    }

    if (data.nearest) {
      this.el.promptBtn?.classList.remove('hidden');
      this.el.reticle?.classList.add('active');
      if (this.el.promptLabel) this.el.promptLabel.textContent = data.nearest.label;
    } else {
      this.el.promptBtn?.classList.add('hidden');
      this.el.reticle?.classList.remove('active');
    }

    if (data.minimap) this.drawMinimap(data.minimap);
  }

  /**
   * KOMPAKT SİSLİ MİNİ-HARİTA (Fog-of-War): Yürüdüğün odalar ve koridorlar dumanı aralayarak açılır!
   */
  drawMinimap(mm) {
    const ctx = this.minimapCtx;
    const canvas = this.el.minimap;
    if (!ctx || !canvas || !mm.map || !mm.explored) return;
    const rows = mm.map.length;
    const cols = mm.map[0].length;
    const w = canvas.width;
    const h = canvas.height;
    const cw = w / cols;
    const ch = h / rows;

    ctx.fillStyle = '#05080b';
    ctx.fillRect(0, 0, w, h);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (!mm.explored[r * cols + c]) {
          // Keşfedilmemiş koyu sis/duman dokusu
          ctx.fillStyle = ((r + c) & 1) === 0 ? 'rgba(14, 18, 22, 0.96)' : 'rgba(9, 13, 17, 0.96)';
          ctx.fillRect(c * cw, r * ch, cw + 0.4, ch + 0.4);
          continue;
        }
        if (mm.map[r][c] === 0) {
          ctx.fillStyle = '#2d4548';
          ctx.fillRect(c * cw, r * ch, cw + 0.4, ch + 0.4);
        } else {
          ctx.fillStyle = '#11191d';
          ctx.fillRect(c * cw, r * ch, cw + 0.4, ch + 0.4);
        }
      }
    }

    // Keşfedilen oda numaraları
    const roomTags = [
      ['101', 2.0, 1.5], ['102', 7.0, 1.5], ['103', 13.0, 1.5], ['104', 20.5, 1.5],
      ['201', 4.5, 6.5], ['202', 12.0, 6.5], ['203', 19.5, 6.5],
      ['301', 4.5, 12.5], ['302', 12.0, 12.5], ['303', 19.5, 12.5],
      ['401', 3.0, 17.0], ['402', 11.5, 17.0], ['403', 20.5, 17.0],
    ];
    ctx.font = 'bold 7px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [lbl, gx, gz] of roomTags) {
      const rr = Math.floor(gz), cc = Math.floor(gx);
      if (rr >= 0 && rr < rows && cc >= 0 && cc < cols && mm.explored[rr * cols + cc]) {
        ctx.fillStyle = 'rgba(220, 240, 238, 0.85)';
        ctx.fillText(lbl, (gx + 0.5) * cw, (gz + 0.5) * ch);
      }
    }

    // Kaçış açıksa altın çıkış işareti
    if (mm.canEscape) {
      ctx.fillStyle = '#ffd166';
      ctx.beginPath();
      ctx.arc(23.2 * cw, 17.0 * ch, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Çok oyunculu takım arkadaşları (camgöbeği nokta)
    if (mm.remotePlayers && mm.remotePlayers.length > 0) {
      ctx.fillStyle = '#45e3d6';
      for (const rp of mm.remotePlayers) {
        const rx = (rp.x / mm.cellSize + 0.5) * cw;
        const rz = (rp.z / mm.cellSize + 0.5) * ch;
        ctx.beginPath();
        ctx.arc(rx, rz, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Oyuncu yön konisi + merkez noktası
    const px = (mm.px / mm.cellSize + 0.5) * cw;
    const pz = (mm.pz / mm.cellSize + 0.5) * ch;
    const fx = -Math.sin(mm.yaw);
    const fz = -Math.cos(mm.yaw);
    const ang = Math.atan2(fz, fx);
    ctx.fillStyle = 'rgba(245, 166, 35, 0.34)';
    ctx.beginPath();
    ctx.moveTo(px, pz);
    ctx.arc(px, pz, 11, ang - 0.52, ang + 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#f5a623';
    ctx.beginPath();
    ctx.arc(px, pz, 2.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fff5d6';
    ctx.lineWidth = 0.9;
    ctx.stroke();
  }

  /**
   * TEK SAYFA ESKİMİŞ A4 NOT OKUYUCU
   */
  openNoteModal(note) {
    this.closeAllModals();
    const ch = document.getElementById('note-chapter');
    if (ch) ch.textContent = note.chapter || 'BELGE';
    const titleEl = document.getElementById('note-title');
    if (titleEl) titleEl.textContent = note.title || '';
    const metaEl = document.getElementById('note-meta');
    if (metaEl) metaEl.textContent = `${note.zone || ''} · ${note.meta || ''}`;
    const bodyEl = document.getElementById('note-body');
    if (bodyEl) bodyEl.textContent = note.body || '';
    const clueEl = document.getElementById('note-clue');
    if (clueEl) clueEl.textContent = note.clue || '';
    this.el.note?.classList.remove('hidden');
  }

  openJournalModal(notes, objectiveText) {
    this.closeAllModals();
    const list = document.getElementById('journal-list');
    const obj = document.getElementById('journal-objective');
    if (obj) obj.textContent = objectiveText;
    if (list) {
      list.innerHTML = '';
      if (notes.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'journal-empty';
        empty.textContent = tr(this.lang, 'journalEmpty');
        list.appendChild(empty);
      } else {
        for (const n of notes) {
          const card = document.createElement('div');
          card.className = 'journal-card';
          const title = document.createElement('div');
          title.className = 'jc-title';
          title.textContent = `${n.chapter || ''} · ${n.title}`;
          const clue = document.createElement('div');
          clue.className = 'jc-clue';
          clue.textContent = n.clue;
          card.appendChild(title);
          card.appendChild(clue);
          card.addEventListener('click', () => this.openNoteModal(n));
          list.appendChild(card);
        }
      }
    }
    this.el.journal?.classList.remove('hidden');
  }

  openBreakerModal(puzzles, onPress) {
    this.closeAllModals();
    const grid = document.getElementById('breaker-grid');
    const status = document.getElementById('breaker-status');
    const render = (msg, ok = false) => {
      if (status) { status.textContent = msg; status.classList.toggle('ok', ok); }
      if (!grid) return;
      grid.innerHTML = '';
      puzzles.breakerLabels.forEach((lbl, idx) => {
        const btn = document.createElement('button');
        btn.className = 'breaker-btn';
        if (puzzles.breakerProgress.includes(idx)) btn.classList.add('on');
        const label = document.createElement('span');
        label.className = 'brk-code';
        label.textContent = lbl;
        const sub = document.createElement('span');
        sub.className = 'brk-sub';
        sub.textContent = puzzles.breakerDesc[idx];
        btn.appendChild(label); btn.appendChild(sub);
        btn.addEventListener('click', () => {
          const res = onPress(idx);
          if (res.status === 'step') render(tr(this.lang, 'breakerStep', { p: puzzles.breakerProgress.length }));
          else if (res.status === 'error') render(tr(this.lang, 'breakerErr'));
          else if (res.status === 'solved') render(tr(this.lang, 'breakerDone'), true);
        });
        grid.appendChild(btn);
      });
    };
    render(tr(this.lang, 'breakerStatus', { p: puzzles.breakerProgress.length }));
    this.el.breaker?.classList.remove('hidden');
  }

  openAcousticModal(puzzles, onDialChange, onConfirm) {
    this.closeAllModals();
    const container = document.getElementById('acoustic-dials');
    const bar = document.getElementById('acoustic-bar');
    const msg = document.getElementById('acoustic-status');
    const confirmBtn = document.getElementById('btn-acoustic-confirm');

    const updateReadout = (r) => {
      if (bar) {
        bar.style.width = `${Math.round(r.resonance * 100)}%`;
        bar.classList.toggle('aligned', r.allAligned);
      }
      if (msg) {
        msg.textContent = r.allAligned
          ? tr(this.lang, 'acousticReady')
          : tr(this.lang, 'acousticMatch', { pct: Math.round(r.resonance * 100) });
        msg.classList.toggle('ok', r.allAligned);
      }
    };

    if (container) {
      container.innerHTML = '';
      puzzles.freqValues.forEach((val, idx) => {
        const row = document.createElement('div'); row.className = 'dial-row';
        const top = document.createElement('div'); top.className = 'dial-top';
        const name = document.createElement('span'); name.textContent = `KANAL K${idx + 1}`;
        const readout = document.createElement('span'); readout.className = 'dial-val'; readout.textContent = `${val} Hz`;
        top.appendChild(name); top.appendChild(readout);

        const slider = document.createElement('input');
        slider.type = 'range'; slider.min = '10'; slider.max = '99'; slider.value = String(val); slider.className = 'game-slider';
        slider.addEventListener('input', () => {
          const r = onDialChange(idx, Number(slider.value));
          readout.textContent = `${r.values[idx]} Hz`;
          readout.classList.toggle('aligned', r.aligned[idx]);
          updateReadout(r);
        });
        row.appendChild(top); row.appendChild(slider); container.appendChild(row);
      });
    }
    if (confirmBtn) confirmBtn.onclick = () => onConfirm();
    updateReadout(puzzles.getAcousticReadout());
    this.el.acoustic?.classList.remove('hidden');
  }

  openKeypadModal(puzzles, onDigit, onSubmit) {
    this.closeAllModals();
    const display = document.getElementById('keypad-display');
    const grid = document.getElementById('keypad-grid');
    const msg = document.getElementById('keypad-status');
    const updateDisplay = (code) => {
      if (display) display.textContent = (code + '____').slice(0, 4).split('').join(' ');
    };
    updateDisplay(puzzles.keypadInput);
    if (msg) { msg.textContent = tr(this.lang, 'keypadPrompt'); msg.classList.remove('ok'); }
    if (grid) {
      grid.innerHTML = '';
      ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', 'OK'].forEach((k) => {
        const btn = document.createElement('button');
        btn.className = 'key-btn' + (k === 'OK' ? ' ok' : k === 'C' ? ' clear' : '');
        btn.textContent = k;
        btn.addEventListener('click', () => {
          if (k === 'OK') {
            const res = onSubmit();
            if (res.status === 'solved') {
              if (msg) { msg.textContent = tr(this.lang, 'keypadOk'); msg.classList.add('ok'); }
            } else {
              updateDisplay('');
              if (msg) msg.textContent = tr(this.lang, 'keypadErr');
            }
          } else {
            updateDisplay(onDigit(k).code);
          }
        });
        grid.appendChild(btn);
      });
    }
    this.el.keypad?.classList.remove('hidden');
  }

  showEscaped(stats) {
    const title = document.getElementById('escaped-title');
    const sub = document.getElementById('escaped-subtitle');
    const summary = document.getElementById('escaped-stats');
    if (title) title.textContent = tr(this.lang, stats.ending === 'service' ? 'escapedService' : 'escapedMain');
    if (sub) sub.textContent = tr(this.lang, stats.ending === 'service' ? 'escapedSubService' : 'escapedSubMain');
    const diffKey = stats.difficulty === 'easy' ? 'diffLabelEasy' : stats.difficulty === 'hard' ? 'diffLabelHard' : 'diffLabelMedium';
    if (summary) {
      summary.innerHTML = '';
      [
        [tr(this.lang, 'statDiff'), tr(this.lang, diffKey)],
        [tr(this.lang, 'statTime'), stats.elapsedText],
        [tr(this.lang, 'statLives'), `${stats.lives}/3`],
        [tr(this.lang, 'statItems'), `${stats.items}/3`],
        [tr(this.lang, 'statBooks'), `${stats.notes}/6`],
        [tr(this.lang, 'statStealth'), tr(this.lang, stats.alerts === 0 ? 'bonusWon' : 'bonusLost')],
      ].forEach(([k, v]) => {
        const div = document.createElement('div'); div.className = 'stat-row';
        const sk = document.createElement('span'); sk.textContent = k;
        const sv = document.createElement('strong'); sv.textContent = v;
        div.appendChild(sk); div.appendChild(sv); summary.appendChild(div);
      });
    }
    this.showState('ESCAPED');
  }
}
