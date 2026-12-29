/**
 * SON VARDİYA: KARA KORİDOR
 * audio.js — Gelişmiş Prosedürel Korku Ses Motoru (Web Audio API)
 * Tabanca ateş sesi, boş tetik, kovan şıngırtısı, yaratık dondurma şoku,
 * eşya toplama, uyanma nefesi, kapı gıcırtısı, hırıltı, nabız ve jumpscare.
 */

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.sfxGain = null;
    this.droneGain = null;
    this.droneOscA = null;
    this.droneOscB = null;
    this.droneLfo = null;
    this.ventGain = null;
    this.ventFilter = null;
    this.ventSrc = null;
    this.alarmTimer = 0;
    this.heartTimer = 0;
    this.zapTimer = 0;
    this.volume = 0.88;
    this.sfxVolume = 0.90;
    this.muted = false;
    this.musicEnabled = true;
    this.menuMusicActive = false;
    this.menuMusicTimer = null;
    this.menuMusicStep = 0;
    this.menuMusicGain = null;
    this.initialized = false;
    this.suspended = false;
    this.noiseBuffer = null;
    this.distortCurve = this._makeDistortionCurve(78);
  }

  _makeDistortionCurve(amount) {
    const samples = 256;
    const curve = new Float32Array(samples);
    const deg = Math.PI / 180;
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      curve[i] = ((3 + amount) * x * 20 * deg) / (Math.PI + amount * Math.abs(x));
    }
    return curve;
  }

  vibrate(pattern) {
    try { if (navigator.vibrate) navigator.vibrate(pattern); } catch (_e) {}
  }

  init() {
    if (this.initialized) { this.resume(); return; }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;
      this.masterGain.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.sfxVolume;
      this.sfxGain.connect(this.masterGain);
      this.noiseBuffer = this._createNoiseBuffer(2.5);
      this._startAmbientDrone();
      this.initialized = true;
    } catch (_err) {}
  }

  _createNoiseBuffer(seconds) {
    const sr = this.ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = this.ctx.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      d[i] = (last + 0.09 * w) / 1.09;
      last = d[i];
      d[i] *= 2.6;
    }
    return buf;
  }

  _startAmbientDrone() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.setValueAtTime(0.085, now);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(140, now);
    lp.Q.value = 3.2;

    this.droneOscA = this.ctx.createOscillator();
    this.droneOscA.type = 'sawtooth';
    this.droneOscA.frequency.setValueAtTime(36.5, now);

    this.droneOscB = this.ctx.createOscillator();
    this.droneOscB.type = 'triangle';
    this.droneOscB.frequency.setValueAtTime(37.6, now);

    this.droneLfo = this.ctx.createOscillator();
    this.droneLfo.type = 'sine';
    this.droneLfo.frequency.setValueAtTime(0.14, now);
    const lfoG = this.ctx.createGain();
    lfoG.gain.setValueAtTime(48, now);

    this.droneLfo.connect(lfoG);
    lfoG.connect(lp.frequency);
    this.droneOscA.connect(lp);
    this.droneOscB.connect(lp);
    lp.connect(this.droneGain);
    this.droneGain.connect(this.masterGain);
    this.droneOscA.start(now);
    this.droneOscB.start(now);
    this.droneLfo.start(now);

    const vent = this.ctx.createBufferSource();
    vent.buffer = this.noiseBuffer;
    vent.loop = true;
    this.ventFilter = this.ctx.createBiquadFilter();
    this.ventFilter.type = 'bandpass';
    this.ventFilter.frequency.setValueAtTime(300, now);
    this.ventFilter.Q.value = 1.9;
    this.ventGain = this.ctx.createGain();
    this.ventGain.gain.setValueAtTime(0.036, now);
    vent.connect(this.ventFilter);
    this.ventFilter.connect(this.ventGain);
    this.ventGain.connect(this.masterGain);
    vent.start(now);
    this.ventSrc = vent;
  }

  setVolume(val) {
    this.volume = Math.max(0, Math.min(1, val));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.04);
    }
  }

  setSfxVolume(val) {
    this.sfxVolume = Math.max(0, Math.min(1, val));
    if (this.sfxGain && this.ctx) {
      this.sfxGain.gain.setTargetAtTime(this.sfxVolume, this.ctx.currentTime, 0.04);
    }
  }

  _sfxOut() {
    return this.sfxGain || this.masterGain;
  }

  setMuted(flag) { this.muted = Boolean(flag); this.setVolume(this.volume); }

  setMusicEnabled(flag) {
    this.musicEnabled = Boolean(flag);
    if (!this.musicEnabled) {
      this.stopMenuMusic();
    } else if (this.menuMusicActive && this.ctx && !this.suspended) {
      this._scheduleMenuNote();
    }
  }

  /**
   * ANA MENÜ ATMOSFERİK KORKU MÜZİĞİ (D minör karanlık piyano/müzik kutusu + derin yaylı pad!)
   */
  startMenuMusic() {
    this.menuMusicActive = true;
    if (!this.musicEnabled) return;
    if (!this.initialized) this.init();
    if (!this.ctx || !this.masterGain) return;
    this.resume();
    if (this.menuMusicGain) return;
    const now = this.ctx.currentTime;
    this.menuMusicGain = this.ctx.createGain();
    this.menuMusicGain.gain.setValueAtTime(0.001, now);
    this.menuMusicGain.gain.linearRampToValueAtTime(0.26, now + 1.2);
    this.menuMusicGain.connect(this.masterGain);
    this.menuMusicStep = 0;
    this._scheduleMenuNote();
  }

  _scheduleMenuNote() {
    if (!this.menuMusicActive || !this.musicEnabled || !this.ctx || !this.menuMusicGain) return;
    // D minor / Phrygian karanlık melodik akor dizisi (D2, F2, Bb1, A1 + üst müzik kutusu)
    const bassSeq = [73.42, 73.42, 87.31, 87.31, 58.27, 58.27, 55.0, 55.0];
    const leadSeq = [
      293.66, 349.23, 440.0, 329.63, 293.66, 261.63, 349.23, 220.0,
      233.08, 293.66, 349.23, 440.0, 415.30, 329.63, 277.18, 220.0,
    ];
    const now = this.ctx.currentTime;
    const step = this.menuMusicStep++;

    // Üst karanlık piyano / müzik kutusu notası
    const freq = leadSeq[step % leadSeq.length];
    const o1 = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const lp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    o1.type = 'triangle';
    o2.type = 'sine';
    o1.frequency.setValueAtTime(freq, now);
    o2.frequency.setValueAtTime(freq * 2.002, now);
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(1650, now);
    lp.frequency.exponentialRampToValueAtTime(340, now + 2.2);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(this.menuMusicGain);
    o1.start(now); o2.start(now);
    o1.stop(now + 2.5); o2.stop(now + 2.5);

    // Her 2 adımda bir derin yaylı/çello bas pad
    if (step % 2 === 0) {
      const bf = bassSeq[Math.floor(step / 2) % bassSeq.length];
      const b1 = this.ctx.createOscillator();
      const b2 = this.ctx.createOscillator();
      const blp = this.ctx.createBiquadFilter();
      const bg = this.ctx.createGain();
      b1.type = 'sawtooth';
      b2.type = 'triangle';
      b1.frequency.setValueAtTime(bf, now);
      b2.frequency.setValueAtTime(bf * 1.498, now);
      blp.type = 'lowpass';
      blp.frequency.setValueAtTime(260, now);
      bg.gain.setValueAtTime(0.0001, now);
      bg.gain.linearRampToValueAtTime(0.22, now + 0.55);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 3.1);
      b1.connect(blp); b2.connect(blp); blp.connect(bg); bg.connect(this.menuMusicGain);
      b1.start(now); b2.start(now);
      b1.stop(now + 3.2); b2.stop(now + 3.2);
    }

    clearTimeout(this.menuMusicTimer);
    this.menuMusicTimer = setTimeout(() => this._scheduleMenuNote(), 1180);
  }

  stopMenuMusic() {
    this.menuMusicActive = false;
    if (this.menuMusicTimer) {
      clearTimeout(this.menuMusicTimer);
      this.menuMusicTimer = null;
    }
    if (this.menuMusicGain && this.ctx) {
      const old = this.menuMusicGain;
      this.menuMusicGain = null;
      try {
        const now = this.ctx.currentTime;
        old.gain.cancelScheduledValues(now);
        old.gain.setTargetAtTime(0.0001, now, 0.16);
        setTimeout(() => { try { old.disconnect(); } catch (_e) {} }, 650);
      } catch (_e) {}
    }
  }

  pause() { if (!this.ctx || this.suspended) return; this.suspended = true; this.ctx.suspend().catch(() => {}); }
  resume() { if (!this.ctx) return; if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); this.suspended = false; }

  update(dt, tension, alarmActive, flickerIntensity = 0) {
    if (!this.initialized || !this.ctx || this.suspended) return;
    const now = this.ctx.currentTime;
    const t = Math.max(0, Math.min(1, tension));

    if (this.droneGain) this.droneGain.gain.setTargetAtTime(0.08 + t * 0.22, now, 0.12);
    if (this.droneOscA && this.droneOscB) {
      this.droneOscA.frequency.setTargetAtTime(36.5 - t * 6.5, now, 0.18);
      this.droneOscB.frequency.setTargetAtTime(37.6 + t * 15.5, now, 0.18);
    }
    if (this.ventFilter && this.ventGain) {
      this.ventFilter.frequency.setTargetAtTime(300 + t * 620, now, 0.2);
      this.ventGain.gain.setTargetAtTime(0.036 + t * 0.075, now, 0.14);
    }

    if (t > 0.16) {
      const bpm = 58 + t * 102;
      this.heartTimer -= dt;
      if (this.heartTimer <= 0) {
        this.heartTimer = 60 / bpm;
        this.playHeartbeat(0.2 + t * 0.65);
      }
    } else this.heartTimer = 0.25;

    if (flickerIntensity > 0.45) {
      this.zapTimer -= dt;
      if (this.zapTimer <= 0) {
        this.zapTimer = 0.45 + Math.random() * 0.7;
        this.playLightFlickerZap(flickerIntensity * 0.45);
      }
    }

    if (alarmActive) {
      this.alarmTimer -= dt;
      if (this.alarmTimer <= 0) { this.alarmTimer = 2.6; this.playEvacAlarm(); }
    }
  }

  /**
   * GERÇEKÇİ 9MM TABANCA ATEŞ SESİ:
   * Kalın barut darbesi + göğüs vuran alt bas + keskin namlu çatlağı + sürgü şaklaması + hastane koridoru yankısı!
   */
  playGunshot() {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    this.vibrate([95, 18, 55]);

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-14, now);
    comp.ratio.setValueAtTime(6, now);
    comp.connect(this._sfxOut());

    // 1) Barut ateşleme gövdesi (oyuncak "pop" yerine gerçek kalın gümleme!)
    if (this.noiseBuffer) {
      const boomNoise = this.ctx.createBufferSource();
      boomNoise.buffer = this.noiseBuffer;
      const sh = this.ctx.createWaveShaper();
      sh.curve = this.distortCurve;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2400, now);
      lp.frequency.exponentialRampToValueAtTime(190, now + 0.28);
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(1.35, now);
      bg.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      boomNoise.connect(sh); sh.connect(lp); lp.connect(bg); bg.connect(comp);
      boomNoise.start(now, 0.02, 0.38);

      // 2) Anlık süpersonik namlu çatlağı (0–55ms)
      const crack = this.ctx.createBufferSource();
      crack.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1650, now);
      bp.Q.value = 0.7;
      const cg = this.ctx.createGain();
      cg.gain.setValueAtTime(1.25, now);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);
      crack.connect(bp); bp.connect(cg); cg.connect(comp);
      crack.start(now, 0.08, 0.08);

      // 3) Uzun fayans hastane koridoru yankı kuyruğu
      [
        { delay: 0.14, gain: 0.46, freq: 720, dur: 0.50 },
        { delay: 0.34, gain: 0.30, freq: 480, dur: 0.66 },
        { delay: 0.60, gain: 0.17, freq: 340, dur: 0.85 },
      ].forEach((echo) => {
        const er = this.ctx.createBufferSource();
        er.buffer = this.noiseBuffer;
        const ebp = this.ctx.createBiquadFilter();
        ebp.type = 'bandpass';
        ebp.frequency.setValueAtTime(echo.freq, now + echo.delay);
        ebp.Q.value = 1.2;
        const eg = this.ctx.createGain();
        eg.gain.setValueAtTime(0.0001, now + echo.delay);
        eg.gain.linearRampToValueAtTime(echo.gain, now + echo.delay + 0.022);
        eg.gain.exponentialRampToValueAtTime(0.0001, now + echo.delay + echo.dur);
        er.connect(ebp); ebp.connect(eg); eg.connect(comp);
        er.start(now + echo.delay, Math.random() * 0.4, echo.dur + 0.04);
      });
    }

    // 4) İki katmanlı alt bas göğüs darbesi
    const sub1 = this.ctx.createOscillator(), s1g = this.ctx.createGain();
    sub1.type = 'sine';
    sub1.frequency.setValueAtTime(170, now);
    sub1.frequency.exponentialRampToValueAtTime(28, now + 0.24);
    s1g.gain.setValueAtTime(1.15, now);
    s1g.gain.exponentialRampToValueAtTime(0.0001, now + 0.30);
    sub1.connect(s1g); s1g.connect(comp);
    sub1.start(now); sub1.stop(now + 0.32);

    const sub2 = this.ctx.createOscillator(), s2g = this.ctx.createGain();
    sub2.type = 'triangle';
    sub2.frequency.setValueAtTime(420, now);
    sub2.frequency.exponentialRampToValueAtTime(62, now + 0.09);
    s2g.gain.setValueAtTime(0.85, now);
    s2g.gain.exponentialRampToValueAtTime(0.0001, now + 0.12);
    sub2.connect(s2g); s2g.connect(comp);
    sub2.start(now); sub2.stop(now + 0.14);

    // 5) Çelik sürgü şaklaması
    const slide = this.ctx.createOscillator(), sg = this.ctx.createGain();
    slide.type = 'sawtooth';
    slide.frequency.setValueAtTime(980, now + 0.075);
    slide.frequency.exponentialRampToValueAtTime(240, now + 0.13);
    sg.gain.setValueAtTime(0.0001, now + 0.07);
    sg.gain.linearRampToValueAtTime(0.18, now + 0.08);
    sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.145);
    slide.connect(sg); sg.connect(comp);
    slide.start(now + 0.07); slide.stop(now + 0.16);

    // 6) Pirinç kovan zemin şıngırtısı
    [0.39, 0.54].forEach((dt, idx) => {
      const clink = this.ctx.createOscillator(), cg = this.ctx.createGain();
      clink.type = 'triangle';
      clink.frequency.setValueAtTime(3420 - idx * 380, now + dt);
      clink.frequency.exponentialRampToValueAtTime(2260, now + dt + 0.06);
      cg.gain.setValueAtTime(0.0001, now + dt);
      cg.gain.linearRampToValueAtTime(idx === 0 ? 0.12 : 0.065, now + dt + 0.008);
      cg.gain.exponentialRampToValueAtTime(0.0001, now + dt + 0.10);
      clink.connect(cg); cg.connect(comp);
      clink.start(now + dt); clink.stop(now + dt + 0.12);
    });
  }

  /**
   * SİGORTA TAKMA SESİ: Seramik tık + bakır mandal + yükselen röle/kıvılcım vızıltısı!
   */
  playFuseInsert() {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    this.vibrate([30, 40, 65]);
    // Mandal oturuşu
    const cl = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    cl.type = 'triangle';
    cl.frequency.setValueAtTime(420, now + 0.18);
    cl.frequency.exponentialRampToValueAtTime(110, now + 0.28);
    cg.gain.setValueAtTime(0.001, now + 0.17);
    cg.gain.linearRampToValueAtTime(0.32, now + 0.19);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    cl.connect(cg); cg.connect(this._sfxOut());
    cl.start(now + 0.17); cl.stop(now + 0.36);

    // Elektrik kıvılcım çıtırtısı
    this.playLightFlickerZap(0.95);

    // Yükselen trafo vızıltısı
    const hum = this.ctx.createOscillator();
    const hg = this.ctx.createGain();
    hum.type = 'sawtooth';
    hum.frequency.setValueAtTime(60, now + 0.26);
    hum.frequency.linearRampToValueAtTime(140, now + 0.85);
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 420;
    hg.gain.setValueAtTime(0.0001, now + 0.25);
    hg.gain.linearRampToValueAtTime(0.18, now + 0.38);
    hg.gain.exponentialRampToValueAtTime(0.0001, now + 0.92);
    hum.connect(lp); lp.connect(hg); hg.connect(this._sfxOut());
    hum.start(now + 0.25); hum.stop(now + 0.95);
  }

  playEmptyClick() {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.028);
    g.gain.setValueAtTime(0.16, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.038);
    osc.connect(g); g.connect(this._sfxOut());
    osc.start(now); osc.stop(now + 0.045);
  }

  /**
   * Korku karakteri vurulup 30 saniye donduğunda çıkan buz/elektrik şoku + çığlık!
   */
  playFreezeShock() {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    this.vibrate([90, 30, 140]);
    [880, 1320, 2240].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'sawtooth' : 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.42, now + 0.72);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
      osc.connect(g); g.connect(this._sfxOut());
      osc.start(now); osc.stop(now + 0.8);
    });
  }

  playPickupItem() {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    [440, 660, 880].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + i * 0.06);
      g.gain.setValueAtTime(0.18, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.18);
      osc.connect(g); g.connect(this._sfxOut());
      osc.start(now + i * 0.06); osc.stop(now + i * 0.06 + 0.2);
    });
  }

  playWakeUpBreath() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.suspended) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.linearRampToValueAtTime(980, now + 0.35);
    bp.frequency.linearRampToValueAtTime(360, now + 1.0);
    bp.Q.value = 1.8;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    src.connect(bp); bp.connect(g); g.connect(this._sfxOut());
    src.start(now, 0.2, 1.2);
    this.playHeartbeat(0.65);
  }

  playExhaustedPant() {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.suspended) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(560, now);
    bp.frequency.linearRampToValueAtTime(360, now + 0.36);
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.09);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.48);
    src.connect(bp); bp.connect(g); g.connect(this._sfxOut());
    src.start(now, Math.random() * 0.6, 0.50);
  }

  playHideSound(isLocker = true, entering = true) {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    if (isLocker) {
      // Metal dolap kapağı tıkırtısı
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(entering ? 240 : 190, now);
      osc.frequency.exponentialRampToValueAtTime(entering ? 95 : 290, now + 0.16);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.22);
      osc.connect(g); g.connect(this._sfxOut());
      osc.start(now); osc.stop(now + 0.24);
    } else if (this.noiseBuffer) {
      // Yatak altına sürünme / çarşaf hışırtısı
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(entering ? 780 : 620, now);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.20, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
      src.connect(lp); lp.connect(g); g.connect(this._sfxOut());
      src.start(now, Math.random() * 0.8, 0.36);
    }
  }

  playHeartbeat(intensity = 0.45) {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    const beat = (offset, peak, f0) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, now + offset);
      osc.frequency.exponentialRampToValueAtTime(28, now + offset + 0.15);
      g.gain.setValueAtTime(0.0001, now + offset);
      g.gain.linearRampToValueAtTime(peak, now + offset + 0.014);
      g.gain.exponentialRampToValueAtTime(0.0001, now + offset + 0.21);
      osc.connect(g); g.connect(this._sfxOut());
      osc.start(now + offset); osc.stop(now + offset + 0.23);
    };
    beat(0, intensity * 0.6, 80);
    beat(0.17, intensity * 0.4, 62);
  }

  playLightFlickerZap(strength = 0.4) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.suspended) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(3200, now); bp.Q.value = 3.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now); g.gain.linearRampToValueAtTime(0.08 * strength, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.09);
    src.connect(bp); bp.connect(g); g.connect(this._sfxOut());
    src.start(now, Math.random(), 0.1);
  }

  playFootstep(surface = 'concrete', speedFactor = 1.0, crouching = false) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.suspended) return;
    const now = this.ctx.currentTime;
    const gainScale = crouching ? 0.085 : 0.17 + speedFactor * 0.16;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    if (surface === 'grate') {
      filter.type = 'bandpass'; filter.frequency.setValueAtTime(980 + Math.random() * 260, now); filter.Q.value = 2.6;
    } else {
      filter.type = 'lowpass'; filter.frequency.setValueAtTime(380 + Math.random() * 140, now); filter.Q.value = 1.0;
    }
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(gainScale, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    src.connect(filter); filter.connect(g); g.connect(this._sfxOut());
    src.start(now, Math.random() * 1.2, 0.13);
  }

  playStalkerStep(distance, isChasing = false) {
    if (!this.ctx || !this.masterGain || this.suspended || distance > 30) return;
    const now = this.ctx.currentTime;
    const attn = Math.max(0.03, Math.pow(1 - distance / 30, 1.75));
    const osc = this.ctx.createOscillator(); osc.type = 'triangle';
    osc.frequency.setValueAtTime(isChasing ? 88 : 64 + Math.random() * 10, now);
    osc.frequency.exponentialRampToValueAtTime(24, now + 0.21);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(attn * (isChasing ? 0.68 : 0.46), now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);
    osc.connect(g); g.connect(this._sfxOut());
    osc.start(now); osc.stop(now + 0.26);
  }

  playStalkerBreath(distance) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.suspended || distance > 24) return;
    const now = this.ctx.currentTime;
    const attn = Math.max(0.04, Math.pow(1 - distance / 24, 1.6));
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.setValueAtTime(400, now); bp.frequency.linearRampToValueAtTime(185, now + 0.58); bp.Q.value = 3.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(attn * 0.24, now + 0.16);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.85);
    src.connect(bp); bp.connect(g); g.connect(this._sfxOut());
    src.start(now, Math.random() * 0.8, 0.9);
  }

  playStalkerGrowl(distance) {
    if (!this.ctx || !this.masterGain || this.suspended || distance > 30) return;
    const now = this.ctx.currentTime;
    const attn = Math.max(0.04, Math.pow(1 - distance / 30, 1.6));
    const o1 = this.ctx.createOscillator(), o2 = this.ctx.createOscillator(), lfo = this.ctx.createOscillator();
    const lg = this.ctx.createGain(), sh = this.ctx.createWaveShaper(), bp = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    o1.type = 'sawtooth'; o2.type = 'sawtooth';
    o1.frequency.setValueAtTime(66, now); o1.frequency.linearRampToValueAtTime(42, now + 1.0);
    o2.frequency.setValueAtTime(72, now); o2.frequency.linearRampToValueAtTime(40, now + 1.0);
    lfo.frequency.setValueAtTime(14, now); lg.gain.setValueAtTime(16, now);
    lfo.connect(lg); lg.connect(o1.frequency); lg.connect(o2.frequency);
    sh.curve = this.distortCurve; bp.type = 'bandpass'; bp.frequency.setValueAtTime(295, now); bp.Q.value = 2.6;
    g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(attn * 0.22, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    o1.connect(sh); o2.connect(sh); sh.connect(bp); bp.connect(g); g.connect(this._sfxOut());
    o1.start(now); o2.start(now); lfo.start(now);
    o1.stop(now + 1.12); o2.stop(now + 1.12); lfo.stop(now + 1.12);
  }

  playStalkerWhisper(distance) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.suspended || distance > 26) return;
    const now = this.ctx.currentTime;
    const attn = Math.max(0.06, Math.pow(1 - distance / 26, 1.5));
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1400, now); bp.frequency.exponentialRampToValueAtTime(2800, now + 0.35); bp.Q.value = 6.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(attn * 0.20, now + 0.24);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.9);
    src.connect(bp); bp.connect(g); g.connect(this._sfxOut());
    src.start(now, Math.random() * 0.9, 0.92);
  }

  /**
   * 3D UZAMSAL YANKILI ÜRKÜTÜCÜ KADIN KAHKAHASI (Mesafeye göre kısılır, sağ/sol stereo panlanır)
   */
  playWomanLaugh(distance = 12, pan = 0) {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const maxDist = 38;
    if (distance > maxDist) return;
    const now = this.ctx.currentTime;
    const attn = Math.max(0.06, Math.pow(1 - distance / maxDist, 1.35));
    const out = this._sfxOut();

    let dest = out;
    if (typeof this.ctx.createStereoPanner === 'function') {
      const panner = this.ctx.createStereoPanner();
      panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), now);
      panner.connect(out);
      dest = panner;
    }

    // Hastane koridoru çoklu yankı kuyruğu
    const delayA = this.ctx.createDelay(1.0);
    delayA.delayTime.setValueAtTime(0.28, now);
    const fbA = this.ctx.createGain();
    fbA.gain.setValueAtTime(0.36, now);
    const echoFilter = this.ctx.createBiquadFilter();
    echoFilter.type = 'bandpass';
    echoFilter.frequency.setValueAtTime(1150, now);
    echoFilter.Q.value = 1.6;
    const wetGain = this.ctx.createGain();
    wetGain.gain.setValueAtTime(0.42 * attn, now);

    const bus = this.ctx.createGain();
    bus.gain.setValueAtTime(attn * 0.42, now);
    bus.connect(dest);
    bus.connect(delayA);
    delayA.connect(echoFilter);
    echoFilter.connect(fbA);
    fbA.connect(delayA);
    echoFilter.connect(wetGain);
    wetGain.connect(dest);

    // 5 düşen rahatsız edici kahkaha hecesi (Ha-ha-ha-heee...)
    const syllables = [
      { t: 0.00, f: 640, d: 0.16, a: 0.92 },
      { t: 0.21, f: 595, d: 0.15, a: 0.86 },
      { t: 0.41, f: 535, d: 0.17, a: 0.80 },
      { t: 0.62, f: 485, d: 0.22, a: 0.72 },
      { t: 0.89, f: 425, d: 0.48, a: 0.60 },
    ];
    syllables.forEach((s, idx) => {
      const st = now + s.t;
      const o1 = this.ctx.createOscillator();
      const o2 = this.ctx.createOscillator();
      const vib = this.ctx.createOscillator();
      const vibG = this.ctx.createGain();
      const f1 = this.ctx.createBiquadFilter();
      const f2 = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();

      o1.type = 'sawtooth';
      o2.type = 'triangle';
      const jitter = 0.97 + Math.random() * 0.06;
      o1.frequency.setValueAtTime(s.f * 1.07 * jitter, st);
      o1.frequency.exponentialRampToValueAtTime(s.f * 0.79 * jitter, st + s.d);
      o2.frequency.setValueAtTime(s.f * 2.01 * jitter, st);
      o2.frequency.exponentialRampToValueAtTime(s.f * 1.56 * jitter, st + s.d);

      vib.type = 'sine';
      vib.frequency.setValueAtTime(6.2 + idx * 0.6, st);
      vibG.gain.setValueAtTime(14 + idx * 4, st);
      vib.connect(vibG);
      vibG.connect(o1.frequency);
      vibG.connect(o2.frequency);

      // Kadın sesi formant filtreleri (A/E → ince ürpertici İ)
      f1.type = 'bandpass';
      f1.frequency.setValueAtTime(idx >= 3 ? 1320 : 1080, st);
      f1.Q.value = 3.8;
      f2.type = 'bandpass';
      f2.frequency.setValueAtTime(idx >= 3 ? 2550 : 2100, st);
      f2.Q.value = 5.2;

      g.gain.setValueAtTime(0.0001, st);
      g.gain.linearRampToValueAtTime(s.a, st + 0.025);
      g.gain.exponentialRampToValueAtTime(0.0001, st + s.d);

      o1.connect(f1); o2.connect(f2);
      f1.connect(g); f2.connect(g);
      g.connect(bus);

      o1.start(st); o2.start(st); vib.start(st);
      o1.stop(st + s.d + 0.03); o2.stop(st + s.d + 0.03); vib.stop(st + s.d + 0.03);

      // Nefesli fısıltı katmanı
      if (this.noiseBuffer) {
        const br = this.ctx.createBufferSource();
        br.buffer = this.noiseBuffer;
        const bp = this.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1850 - idx * 140, st);
        bp.Q.value = 2.4;
        const bg = this.ctx.createGain();
        bg.gain.setValueAtTime(0.0001, st);
        bg.gain.linearRampToValueAtTime(s.a * 0.28, st + 0.02);
        bg.gain.exponentialRampToValueAtTime(0.0001, st + s.d);
        br.connect(bp); bp.connect(bg); bg.connect(bus);
        br.start(st, Math.random() * 0.8, s.d + 0.02);
      }
    });
  }

  playChaseRoar() {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    this.vibrate([70, 35, 110]);
    const sh = this.ctx.createWaveShaper(); sh.curve = this.distortCurve;
    const mr = this.ctx.createGain();
    mr.gain.setValueAtTime(0.0001, now); mr.gain.linearRampToValueAtTime(0.30, now + 0.04);
    mr.gain.exponentialRampToValueAtTime(0.0001, now + 1.05);
    sh.connect(mr); mr.connect(this._sfxOut());
    [98, 140, 316, 592].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = i % 2 === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(i < 2 ? f * 0.65 : f * 1.44, now + 0.26);
      const g = this.ctx.createGain(); g.gain.value = i < 2 ? 0.32 : 0.14;
      osc.connect(g); g.connect(sh); osc.start(now); osc.stop(now + 1.08);
    });
  }

  playJumpscareScream() {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    this.vibrate([260, 30, 320, 30, 420, 40, 280]);

    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.setValueAtTime(-16, now);
    comp.ratio.setValueAtTime(8, now);
    comp.connect(this._sfxOut());

    // 1) Şiddetli göğüs sarsan alt-bas darbesi
    const boom = this.ctx.createOscillator(), bg = this.ctx.createGain();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(190, now);
    boom.frequency.exponentialRampToValueAtTime(20, now + 1.15);
    bg.gain.setValueAtTime(1.25, now);
    bg.gain.exponentialRampToValueAtTime(0.0001, now + 1.45);
    boom.connect(bg); bg.connect(comp);
    boom.start(now); boom.stop(now + 1.50);

    // 2) Uyumsuz metal/keman ciyaklaması + yırtılmış insan çığlığı harmonikleri
    const sh = this.ctx.createWaveShaper(); sh.curve = this.distortCurve;
    const scG = this.ctx.createGain();
    scG.gain.setValueAtTime(0.82, now);
    scG.gain.exponentialRampToValueAtTime(0.0001, now + 1.78);
    sh.connect(scG); scG.connect(comp);
    [118, 255, 415, 680, 1110, 1740, 2320].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(f * 0.58, now);
      osc.frequency.exponentialRampToValueAtTime(f * 1.68, now + 0.075);
      osc.frequency.linearRampToValueAtTime(f * (1.32 + (idx % 3) * 0.06), now + 0.52);
      osc.frequency.exponentialRampToValueAtTime(f * 0.32, now + 1.74);
      const og = this.ctx.createGain(); og.gain.value = idx < 2 ? 0.28 : 0.19;
      osc.connect(og); og.connect(sh);
      osc.start(now); osc.stop(now + 1.76);
    });

    // 3) Yüksek frekanslı tırnak/cam yırtılma ve hırıltı patlaması
    if (this.noiseBuffer) {
      const n = this.ctx.createBufferSource(); n.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2800, now);
      bp.frequency.exponentialRampToValueAtTime(860, now + 1.62);
      bp.Q.value = 1.4;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.95, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 1.68);
      n.connect(bp); bp.connect(ng); ng.connect(comp);
      n.start(now, 0, 1.72);
    }
  }

  /**
   * KAÇIŞ BİTİŞ ANİMASYONU SESİ: Ağır kapı açılışı + sabah rüzgarı + yükselen kurtuluş akoru!
   */
  playEscapeCutscene() {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    this.vibrate([60, 40, 100]);

    // Ağır çıkış kapısı patlama/açılma sesi
    this.playDoorCreak(true);

    // Sıcak gün doğumu / kurtuluş pad akoru (C major 9)
    [130.81, 196.0, 261.63, 329.63, 392.0, 493.88].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const lp = this.ctx.createBiquadFilter();
      const g = this.ctx.createGain();
      osc.type = i < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now + 0.35 + i * 0.12);
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(420, now + 0.35);
      lp.frequency.linearRampToValueAtTime(1850, now + 2.8);
      g.gain.setValueAtTime(0.0001, now + 0.35);
      g.gain.linearRampToValueAtTime(i < 2 ? 0.11 : 0.065, now + 1.55);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);
      osc.connect(lp); lp.connect(g); g.connect(this._sfxOut());
      osc.start(now + 0.35); osc.stop(now + 4.9);
    });

    // Dışarıdaki açık hava rüzgarı
    if (this.noiseBuffer) {
      const wind = this.ctx.createBufferSource();
      wind.buffer = this.noiseBuffer;
      wind.loop = true;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(280, now + 0.8);
      bp.frequency.linearRampToValueAtTime(920, now + 3.4);
      bp.Q.value = 0.8;
      const wg = this.ctx.createGain();
      wg.gain.setValueAtTime(0.0001, now + 0.8);
      wg.gain.linearRampToValueAtTime(0.14, now + 2.5);
      wg.gain.exponentialRampToValueAtTime(0.0001, now + 4.8);
      wind.connect(bp); bp.connect(wg); wg.connect(this._sfxOut());
      wind.start(now + 0.8); wind.stop(now + 4.9);
    }
  }

  playFlashlightClick(isOn) {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = 'square'; osc.frequency.setValueAtTime(isOn ? 1560 : 940, now);
    osc.frequency.exponentialRampToValueAtTime(isOn ? 540 : 320, now + 0.032);
    g.gain.setValueAtTime(0.2, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);
    osc.connect(g); g.connect(this._sfxOut()); osc.start(now); osc.stop(now + 0.048);
  }

  /**
   * GERÇEKÇİ PASLI HASTANE KAPISI GICIRTISI (Mandal tıkı + FM sürtünme ciyaklaması + ahşap gövde sesi!)
   */
  playDoorCreak(isOpen = true) {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    // 1) Metal mandal açılma/kapanma tıkı
    const latch = this.ctx.createOscillator(), lg = this.ctx.createGain();
    latch.type = 'triangle';
    latch.frequency.setValueAtTime(isOpen ? 480 : 280, now);
    latch.frequency.exponentialRampToValueAtTime(isOpen ? 160 : 88, now + 0.07);
    lg.gain.setValueAtTime(0.28, now);
    lg.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);
    latch.connect(lg); lg.connect(this._sfxOut());
    latch.start(now); latch.stop(now + 0.10);

    // 2) Paslı menteşe sürtünme gıcırtısı (FM modülasyonlu çift harmonik!)
    const car = this.ctx.createOscillator();
    const mod = this.ctx.createOscillator();
    const modG = this.ctx.createGain();
    const bp = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    car.type = 'sawtooth';
    car.frequency.setValueAtTime(isOpen ? 265 : 350, now + 0.05);
    car.frequency.linearRampToValueAtTime(isOpen ? 415 : 195, now + 0.42);
    car.frequency.linearRampToValueAtTime(isOpen ? 320 : 145, now + 0.72);
    mod.type = 'sine';
    mod.frequency.setValueAtTime(isOpen ? 20 : 16, now + 0.05);
    modG.gain.setValueAtTime(32, now + 0.05);
    mod.connect(modG); modG.connect(car.frequency);

    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(isOpen ? 800 : 620, now + 0.05);
    bp.Q.value = 4.6;
    g.gain.setValueAtTime(0.0001, now + 0.04);
    g.gain.linearRampToValueAtTime(0.24, now + 0.12);
    g.gain.setValueAtTime(0.18, now + 0.36);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
    car.connect(bp); bp.connect(g); g.connect(this._sfxOut());
    car.start(now + 0.04); mod.start(now + 0.04);
    car.stop(now + 0.82); mod.stop(now + 0.82);

    // 3) Kapanırken ağır kapı tok çarpması
    if (!isOpen) {
      const thud = this.ctx.createOscillator(), tg = this.ctx.createGain();
      thud.type = 'sine';
      thud.frequency.setValueAtTime(115, now + 0.38);
      thud.frequency.exponentialRampToValueAtTime(34, now + 0.56);
      tg.gain.setValueAtTime(0.0001, now + 0.37);
      tg.gain.linearRampToValueAtTime(0.45, now + 0.39);
      tg.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
      thud.connect(tg); tg.connect(this._sfxOut());
      thud.start(now + 0.37); thud.stop(now + 0.65);
    }
  }

  /**
   * AHŞAP DOLAP KAPAĞI GICIRTISI
   */
  playCabinetCreak(isOpen = true) {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(), mod = this.ctx.createOscillator(), modG = this.ctx.createGain();
    const bp = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(isOpen ? 195 : 270, now);
    osc.frequency.linearRampToValueAtTime(isOpen ? 310 : 140, now + 0.44);
    mod.frequency.setValueAtTime(16, now); modG.gain.setValueAtTime(28, now);
    mod.connect(modG); modG.connect(osc.frequency);
    bp.type = 'bandpass'; bp.frequency.setValueAtTime(640, now); bp.Q.value = 6.5;
    g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(0.28, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.52);
    osc.connect(bp); bp.connect(g); g.connect(this._sfxOut());
    osc.start(now); mod.start(now); osc.stop(now + 0.55); mod.stop(now + 0.55);
  }

  /**
   * ENERJİ / ADRENALİN İLACI KULLANMA SESİ
   */
  playMedUse() {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    this.vibrate([35, 25, 60]);
    [330, 493.88, 659.25].forEach((f, i) => {
      const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + i * 0.07);
      osc.frequency.exponentialRampToValueAtTime(f * 1.12, now + i * 0.07 + 0.34);
      g.gain.setValueAtTime(0.0001, now + i * 0.07);
      g.gain.linearRampToValueAtTime(0.18, now + i * 0.07 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.45);
      osc.connect(g); g.connect(this._sfxOut());
      osc.start(now + i * 0.07); osc.stop(now + i * 0.07 + 0.48);
    });
  }

  playRadioStatic(d = 0.65) {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.suspended) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.setValueAtTime(2200, now); bp.Q.value = 2.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.16, now); g.gain.exponentialRampToValueAtTime(0.0001, now + d);
    src.connect(bp); bp.connect(g); g.connect(this._sfxOut()); src.start(now, Math.random() * 0.8, d + 0.02);
  }

  playUiConfirm() {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 880.0].forEach((f, idx) => {
      const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
      osc.type = 'sine'; osc.frequency.setValueAtTime(f, now + idx * 0.085);
      g.gain.setValueAtTime(0.16, now + idx * 0.085); g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.24);
      osc.connect(g); g.connect(this._sfxOut()); osc.start(now + idx * 0.085); osc.stop(now + idx * 0.085 + 0.26);
    });
  }

  playUiError() {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(160, now); osc.frequency.linearRampToValueAtTime(102, now + 0.28);
    g.gain.setValueAtTime(0.16, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.32);
    osc.connect(g); g.connect(this._sfxOut()); osc.start(now); osc.stop(now + 0.34);
  }

  playKeyBeep(freq = 720) {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = 'sine'; osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.12, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.065);
    osc.connect(g); g.connect(this._sfxOut()); osc.start(now); osc.stop(now + 0.075);
  }

  playSwitchClunk() {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain();
    osc.type = 'triangle'; osc.frequency.setValueAtTime(220, now); osc.frequency.exponentialRampToValueAtTime(58, now + 0.09);
    g.gain.setValueAtTime(0.26, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    osc.connect(g); g.connect(this._sfxOut()); osc.start(now); osc.stop(now + 0.12);
  }

  playEvacAlarm() {
    if (!this.ctx || !this.masterGain || this.suspended) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator(), g = this.ctx.createGain(), lp = this.ctx.createBiquadFilter();
    osc.type = 'sawtooth'; osc.frequency.setValueAtTime(355, now); osc.frequency.linearRampToValueAtTime(215, now + 0.65);
    lp.type = 'lowpass'; lp.frequency.value = 720;
    g.gain.setValueAtTime(0.08, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
    osc.connect(lp); lp.connect(g); g.connect(this._sfxOut()); osc.start(now); osc.stop(now + 0.76);
  }

  dispose() {
    this.stopMenuMusic();
    try {
      if (this.droneOscA) this.droneOscA.stop();
      if (this.droneOscB) this.droneOscB.stop();
      if (this.droneLfo) this.droneLfo.stop();
      if (this.ventSrc) this.ventSrc.stop();
      if (this.ctx) this.ctx.close();
    } catch (_err) {}
    this.ctx = null; this.initialized = false;
  }
}
