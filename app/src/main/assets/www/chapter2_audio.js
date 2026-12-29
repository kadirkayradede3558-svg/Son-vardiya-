/**
 * BÖLÜM 2: METRO İSTASYONU
 * chapter2_audio.js — Web Audio API Prosedürel Metro, Kaza, Çıngıraklı Zil, Köpek ve Polis Baskını Sesleri
 */

export class Chapter2Audio {
  constructor(baseAudio) {
    this.base = baseAudio;
  }

  _ready() {
    this.base?.init?.();
    this.base?.resume?.();
    return Boolean(this.base?.ctx && this.base?.sfxGain);
  }

  /** Gece hareket eden metro vagonu uğultusu & ray ritmi */
  playTrainRumble(duration = 3.2) {
    if (!this._ready()) return;
    const ctx = this.base.ctx;
    const out = this.base.sfxGain;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(52, now);
    osc.frequency.linearRampToValueAtTime(68, now + duration * 0.65);
    osc.frequency.exponentialRampToValueAtTime(28, now + duration);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(160, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.4);
    gain.gain.setValueAtTime(0.32, now + duration * 0.72);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.05);

    // Ray takırtısı ("tak-tak ... tak-tak")
    for (let t = 0.25; t < duration - 0.5; t += 0.52) {
      this._click(now + t, 0.14);
      this._click(now + t + 0.14, 0.10);
    }
  }

  _click(when, vol) {
    const ctx = this.base.ctx;
    if (!ctx || !this.base.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.base.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 320;
    bp.Q.value = 2.0;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, when);
    g.gain.exponentialRampToValueAtTime(0.001, when + 0.065);
    src.connect(bp); bp.connect(g); g.connect(this.base.sfxGain);
    src.start(when); src.stop(when + 0.075);
  }

  /** Yüksek arıza fren cayırtısı ve büyük çarpışma sesi */
  playTrainCrash() {
    if (!this._ready()) return;
    const ctx = this.base.ctx;
    const out = this.base.sfxGain;
    const now = ctx.currentTime;

    // Fren cayırtısı
    const screech = ctx.createOscillator();
    screech.type = 'sawtooth';
    screech.frequency.setValueAtTime(1680, now);
    screech.frequency.exponentialRampToValueAtTime(640, now + 0.72);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1450;
    bp.Q.value = 9.0;
    const sg = ctx.createGain();
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.32, now + 0.08);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
    screech.connect(bp); bp.connect(sg); sg.connect(out);
    screech.start(now); screech.stop(now + 0.8);

    // Çarpışma patlaması
    if (this.base.noiseBuffer) {
      const boom = ctx.createBufferSource();
      boom.buffer = this.base.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(920, now + 0.45);
      lp.frequency.exponentialRampToValueAtTime(110, now + 1.85);
      const bg = ctx.createGain();
      bg.gain.setValueAtTime(0.001, now + 0.42);
      bg.gain.linearRampToValueAtTime(0.95, now + 0.47);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
      boom.connect(lp); lp.connect(bg); bg.connect(out);
      boom.start(now + 0.42); boom.stop(now + 1.95);
    }

    // Alt bas darbe
    const sub = ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(95, now + 0.45);
    sub.frequency.exponentialRampToValueAtTime(24, now + 1.45);
    const subG = ctx.createGain();
    subG.gain.setValueAtTime(0.001, now + 0.42);
    subG.gain.linearRampToValueAtTime(0.85, now + 0.47);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    sub.connect(subG); subG.connect(out);
    sub.start(now + 0.42); sub.stop(now + 1.55);

    this.base.vibrate?.([140, 60, 260]);
  }

  /** Yankılı parlak sarı çıngıraklı el zili ("ÇIN ÇIN ÇIN!") */
  playBellRing() {
    if (!this._ready()) return;
    const ctx = this.base.ctx;
    const out = this.base.sfxGain;
    const now = ctx.currentTime;

    const chimeTimes = [0, 0.16, 0.34, 0.56];
    const partials = [
      { f: 1568, a: 0.30, d: 1.35 },
      { f: 3136, a: 0.22, d: 1.05 },
      { f: 4186, a: 0.14, d: 0.85 },
      { f: 2489, a: 0.10, d: 1.15 },
    ];

    for (const dt of chimeTimes) {
      for (const p of partials) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(p.f * (1 + (Math.random() - 0.5) * 0.012), now + dt);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, now + dt);
        g.gain.linearRampToValueAtTime(p.a, now + dt + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0008, now + dt + p.d);
        osc.connect(g);
        g.connect(out);
        osc.start(now + dt);
        osc.stop(now + dt + p.d + 0.04);
      }
    }
    this.base.vibrate?.([45, 30, 55, 30, 70]);
  }

  /** Yavru köpek havlaması */
  playDogBark() {
    if (!this._ready()) return;
    const ctx = this.base.ctx;
    const out = this.base.sfxGain;
    const now = ctx.currentTime;
    [0, 0.19].forEach((offset) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now + offset);
      osc.frequency.exponentialRampToValueAtTime(680, now + offset + 0.045);
      osc.frequency.exponentialRampToValueAtTime(240, now + offset + 0.14);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now + offset);
      g.gain.linearRampToValueAtTime(0.32, now + offset + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);
      osc.connect(g); g.connect(out);
      osc.start(now + offset); osc.stop(now + offset + 0.16);
    });
  }

  /** 3D konuşma balonu daktilo bip sesi */
  playNpcVoiceBlip() {
    if (!this._ready()) return;
    const ctx = this.base.ctx;
    const out = this.base.sfxGain;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(220 + Math.random() * 140, now);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 920;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.045, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(lp); lp.connect(g); g.connect(out);
    osc.start(now); osc.stop(now + 0.045);
  }

  /** Polis baskını: ağır çelik kapı tekmeleme + siren yankısı */
  playPoliceBreach() {
    if (!this._ready()) return;
    const ctx = this.base.ctx;
    const out = this.base.sfxGain;
    const now = ctx.currentTime;

    // Kapı kırılma gürültüsü
    if (this.base.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.base.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1100, now);
      lp.frequency.exponentialRampToValueAtTime(120, now + 0.65);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.95, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      src.connect(lp); lp.connect(g); g.connect(out);
      src.start(now); src.stop(now + 0.75);
    }

    // Polis sireni (iki tonlu)
    const siren = ctx.createOscillator();
    siren.type = 'sawtooth';
    const sg = ctx.createGain();
    const lp = ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.value = 980;
    lp.Q.value = 2.4;
    sg.gain.setValueAtTime(0.001, now + 0.25);
    sg.gain.linearRampToValueAtTime(0.18, now + 0.55);
    sg.gain.setValueAtTime(0.18, now + 3.2);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 4.0);
    for (let i = 0; i < 6; i++) {
      siren.frequency.setValueAtTime(i % 2 === 0 ? 740 : 1040, now + 0.25 + i * 0.55);
    }
    siren.connect(lp); lp.connect(sg); sg.connect(out);
    siren.start(now + 0.25); siren.stop(now + 4.1);
    this.base.vibrate?.([120, 40, 220]);
  }

  /** Final sahnesi: Colt Python yankılı kafa atışı */
  playHeadshot() {
    if (!this._ready()) return;
    const ctx = this.base.ctx;
    const out = this.base.sfxGain;
    const now = ctx.currentTime;
    if (this.base.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.base.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2200, now);
      lp.frequency.exponentialRampToValueAtTime(140, now + 0.95);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.95, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
      src.connect(lp); lp.connect(g); g.connect(out);
      src.start(now); src.stop(now + 1.15);
    }
    const boom = ctx.createOscillator();
    boom.type = 'sine';
    boom.frequency.setValueAtTime(185, now);
    boom.frequency.exponentialRampToValueAtTime(34, now + 0.42);
    const bg = ctx.createGain();
    bg.gain.setValueAtTime(0.92, now);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    boom.connect(bg); bg.connect(out);
    boom.start(now); boom.stop(now + 0.5);
    this.base.vibrate?.([90, 40, 140]);
  }
}
