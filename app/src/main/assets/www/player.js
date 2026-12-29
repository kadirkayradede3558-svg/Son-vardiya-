/**
 * SON VARDİYA: KARA KORİDOR
 * player.js — Toggle Koşma + Yorgunluk Sistemi, Yatak Altı/Dolap Saklanma,
 * Gerçekçi Yürüme & Koşma Ekran Sarsıntısı ve Tabanca Tepmesi
 */

import { CELL_SIZE, WORLD_MAP } from './scene.js';

export class PlayerController {
  constructor() {
    this.reset();
  }

  reset() {
    this.x = 2.4 * CELL_SIZE;
    this.z = 1.9 * CELL_SIZE;
    this.yaw = Math.PI;
    this.pitch = -0.04;
    this.eyeY = 1.68;
    this.targetEyeY = 1.68;

    this.stamina = 100;
    this.exhausted = false;
    this.exhaustPantTimer = 0;
    this.battery = 100;
    this.flashlightOn = true;
    this.crouching = false;
    this.sprinting = false; // Artık TOGGLE (bas-aç / bas-kapat)
    this.moving = false;
    this.noiseRadius = 0;
    this.adrenalineTimer = 0;

    // Saklanma durumu (yatak altı / metal dolap içi)
    this.hidingSpot = null;
    this.baseHideYaw = 0;

    this.moveInputX = 0;
    this.moveInputY = 0;
    this.keys = new Set();

    // Animasyon, kamera sarsıntısı & silah tepme kanalları
    this.velX = 0;
    this.velZ = 0;
    this.moveSpeedRatio = 0;
    this.breathPhase = 0;
    this.headBobPhase = 0;
    this.headBobY = 0;
    this.headBobX = 0;
    this.pitchBob = 0;
    this.stepDipY = 0;
    this.stepShake = 0;
    this.cameraRoll = 0;
    this.flashSwayX = 0;
    this.flashSwayY = 0;
    this.gunSwayX = 0;
    this.gunSwayY = 0;
    this.handPump = 0;
    this.gunRecoil = 0;
    this.recoilPitch = 0;
    this.recoilYaw = 0;
    this.fovPunch = 0;
    this.slideBlowback = 0;
    this.shellEject = 0;
    this.muzzleFlash = 0;
    this.hitMarkerTimer = 0;
    this.crosshairSpread = 0;
    this.fuseInsertAnim = 0;
    this.stepTimer = 0.25;
  }

  wakeUpInBed() {
    this.hidingSpot = null;
    this.x = 2.38 * CELL_SIZE;
    this.z = 1.75 * CELL_SIZE;
    this.yaw = Math.PI;
    this.pitch = -0.18;
    this.eyeY = 0.55;
    this.targetEyeY = 1.68;
    this.stamina = 100;
    this.exhausted = false;
    this.battery = Math.max(this.battery, 72);
    this.crouching = false;
    this.sprinting = false;
    this.cameraRoll = 0.35;
  }

  enterHiding(spot) {
    // Tip güvenliği: asla 'hide' saklanmasın, gerçek 'bed' veya 'locker' kalsın!
    const actualType = spot.type === 'bed' || spot.type === 'locker'
      ? spot.type
      : (spot.spotType === 'bed' ? 'bed' : 'locker');
    this.hidingSpot = { ...spot, type: actualType };
    this.sprinting = false;
    this.crouching = actualType === 'bed';
    this.x = spot.hideX;
    this.z = spot.hideZ;
    this.yaw = spot.lookYaw;
    this.baseHideYaw = spot.lookYaw;
    this.pitch = actualType === 'bed' ? 0.02 : -0.02;
    // Yatak karyola altı 0.64m -> göz 0.28m (tamamen altında, şiltenin içinde değil!)
    this.targetEyeY = actualType === 'bed' ? 0.28 : 1.56;
    this.eyeY = this.targetEyeY;
    this.moveInputX = 0;
    this.moveInputY = 0;
    this.noiseRadius = 0.08;
  }

  exitHiding() {
    if (!this.hidingSpot) return null;
    const spot = this.hidingSpot;
    this.x = spot.exitX;
    this.z = spot.exitZ;
    this.hidingSpot = null;
    this.crouching = false;
    this.targetEyeY = 1.68;
    return spot;
  }

  triggerGunRecoil() {
    this.gunRecoil = 1.0;
    this.slideBlowback = 1.0;
    this.shellEject = 0.48;
    this.muzzleFlash = 0.095;
    this.stepShake = Math.max(this.stepShake, 0.72);
    this.recoilPitch = Math.min(0.14, this.recoilPitch + 0.068);
    this.recoilYaw += (Math.random() - 0.5) * 0.026;
    this.fovPunch = Math.min(4.2, this.fovPunch + 2.6);
    this.crosshairSpread = Math.min(26, this.crosshairSpread + 14.5);
  }

  triggerHitMarker() {
    this.hitMarkerTimer = 0.18;
  }

  triggerFuseInsert() {
    this.fuseInsertAnim = 0.95;
  }

  triggerAdrenaline(seconds = 15.0) {
    this.adrenalineTimer = Math.max(this.adrenalineTimer, seconds);
    this.exhausted = false;
    this.stamina = Math.min(100, this.stamina + 48);
  }

  setMoveVector(ix, iy) {
    this.moveInputX = Math.max(-1, Math.min(1, ix));
    this.moveInputY = Math.max(-1, Math.min(1, iy));
  }

  addLookDelta(dx, dy, sensitivity = 0.0046) {
    if (this.hidingSpot) {
      // Saklanırken etrafı rahatça gözetleme (yatak altında geniş, dolapta panjur aralığı)
      this.yaw -= dx * sensitivity * 0.82;
      let diff = this.yaw - this.baseHideYaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const limit = this.hidingSpot.type === 'bed' ? 1.15 : 0.68;
      if (diff > limit) this.yaw = this.baseHideYaw + limit;
      if (diff < -limit) this.yaw = this.baseHideYaw - limit;
      this.pitch = Math.max(-0.22, Math.min(0.28, this.pitch - dy * sensitivity * 0.65));
      return;
    }
    this.yaw -= dx * sensitivity;
    this.pitch = Math.max(-1.05, Math.min(1.05, this.pitch - dy * sensitivity));
    this.flashSwayX = Math.max(-0.22, Math.min(0.22, this.flashSwayX - dx * 0.0014));
    this.flashSwayY = Math.max(-0.14, Math.min(0.14, this.flashSwayY + dy * 0.0010));
    this.gunSwayX = Math.max(-0.20, Math.min(0.20, this.gunSwayX - dx * 0.0016));
    this.gunSwayY = Math.max(-0.14, Math.min(0.14, this.gunSwayY + dy * 0.0012));
  }

  toggleFlashlight(audio) {
    this.flashlightOn = !this.flashlightOn;
    if (audio) audio.playFlashlightClick(this.flashlightOn);
    return this.flashlightOn;
  }

  toggleCrouch() {
    if (this.hidingSpot) return this.crouching;
    this.crouching = !this.crouching;
    if (this.crouching) this.sprinting = false;
    this.targetEyeY = this.crouching ? 1.06 : 1.68;
    return this.crouching;
  }

  /**
   * Koşma tuşu artık TOGGLE: basınca koşar, tekrar basınca durur!
   */
  toggleSprint() {
    if (this.hidingSpot) return false;
    if (this.sprinting) {
      this.sprinting = false;
      return false;
    }
    if (this.exhausted || this.stamina < 12) return false;
    if (this.crouching) {
      this.crouching = false;
      this.targetEyeY = 1.68;
    }
    this.sprinting = true;
    return true;
  }

  setSprint(flag) {
    if (flag) {
      if (!this.hidingSpot && !this.crouching && !this.exhausted && this.stamina > 10) {
        this.sprinting = true;
      }
    } else {
      this.sprinting = false;
    }
  }

  _isWallAt(wx, wz) {
    const gx = Math.round(wx / CELL_SIZE);
    const gz = Math.round(wz / CELL_SIZE);
    if (gz < 0 || gz >= WORLD_MAP.length || gx < 0 || gx >= WORLD_MAP[0].length) return true;
    return WORLD_MAP[gz][gx] === 1;
  }

  _canStand(wx, wz, puzzles, r = 0.36, extraProps = null) {
    if (
      this._isWallAt(wx - r, wz - r) ||
      this._isWallAt(wx + r, wz - r) ||
      this._isWallAt(wx - r, wz + r) ||
      this._isWallAt(wx + r, wz + r)
    ) return false;
    if (puzzles && puzzles.isDoorBlocking(wx, wz, r)) return false;
    if (puzzles && puzzles.isPropBlocking && puzzles.isPropBlocking(wx, wz, r * 0.88, extraProps)) return false;
    return true;
  }

  update(dt, audio, puzzles = null, extraProps = null) {
    if (this.adrenalineTimer > 0) this.adrenalineTimer = Math.max(0, this.adrenalineTimer - dt);
    // Saklanırken hareket yok, sadece nefes & stamina toparlanma
    if (this.hidingSpot) {
      this.moving = false;
      this.sprinting = false;
      this.velX = 0;
      this.velZ = 0;
      this.moveSpeedRatio = 0;
      this.noiseRadius = 0.1;
      this.stamina = Math.min(100, this.stamina + dt * 24);
      if (this.exhausted && this.stamina >= 30) this.exhausted = false;
      this.breathPhase += dt * (this.exhausted ? 3.8 : 1.4);
      this.headBobY = Math.sin(this.breathPhase) * 0.012;
      this.headBobX = 0;
      this.pitchBob = Math.sin(this.breathPhase) * 0.008;
      this.stepDipY *= Math.max(0, 1 - dt * 10);
      this.stepShake *= Math.max(0, 1 - dt * 10);
      this.cameraRoll *= Math.max(0, 1 - dt * 10);
      this.recoilPitch *= Math.max(0, 1 - dt * 12);
      this.recoilYaw *= Math.max(0, 1 - dt * 12);
      this.fovPunch *= Math.max(0, 1 - dt * 14);
      this.gunSwayX *= Math.max(0, 1 - dt * 9);
      this.gunSwayY *= Math.max(0, 1 - dt * 9);
      this.crosshairSpread *= Math.max(0, 1 - dt * 10);
      if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
      if (this.flashlightOn) this.battery = Math.max(18, this.battery - dt * 0.18);
      else this.battery = Math.min(100, this.battery + dt * 3.0);
      this.gunRecoil *= Math.max(0, 1 - dt * 11);
      if (this.muzzleFlash > 0) this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);
      return;
    }

    let ix = this.moveInputX, iy = this.moveInputY;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) iy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) iy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) ix -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) ix += 1;

    const len = Math.hypot(ix, iy);
    if (len > 1) { ix /= len; iy /= len; }

    this.moving = len > 0.08;
    const activeSprint = this.sprinting && this.moving && !this.crouching && !this.exhausted && this.stamina > 0.5;

    const boosted = this.adrenalineTimer > 0;
    if (activeSprint) {
      const drain = boosted ? 9.5 : 21;
      this.stamina = Math.max(0, this.stamina - dt * drain);
      if (this.stamina <= 0.5) {
        this.stamina = 0;
        this.sprinting = false;
        this.exhausted = true;
        this.exhaustPantTimer = 0.05;
      }
    } else {
      const regen = this.moving ? (this.crouching ? 19 : (boosted ? 18 : 11.5)) : (boosted ? 30 : 22);
      this.stamina = Math.min(100, this.stamina + dt * regen);
      if (this.exhausted && this.stamina >= 32) {
        this.exhausted = false;
      }
    }

    // Yorgunluk nefesi
    if (this.exhausted && audio) {
      this.exhaustPantTimer -= dt;
      if (this.exhaustPantTimer <= 0) {
        this.exhaustPantTimer = 0.78;
        audio.playExhaustedPant();
      }
    }

    if (this.flashlightOn) this.battery = Math.max(15, this.battery - dt * 0.25);
    else this.battery = Math.min(100, this.battery + dt * 3.0);

    this.targetEyeY = this.crouching ? 1.06 : 1.68;
    this.eyeY += (this.targetEyeY - this.eyeY) * Math.min(1, dt * 9.5);

    // Yürüme = 3.85 (ilaçla +30% hız!), Koşma = 7.05 (ilaçla 9.16!), Yorgun = 2.65
    const boostMult = boosted ? 1.30 : 1.0;
    const speed = (activeSprint
      ? 7.05
      : this.crouching
        ? 2.15
        : this.exhausted
          ? 2.65
          : 3.85) * boostMult;

    const fwdX = -Math.sin(this.yaw), fwdZ = -Math.cos(this.yaw);
    const rgtX = Math.cos(this.yaw), rgtZ = -Math.sin(this.yaw);

    // Akıcı & tok FPS hareket ivmelenmesi / yavaşlaması
    const targetVX = (fwdX * (-iy) + rgtX * ix) * speed;
    const targetVZ = (fwdZ * (-iy) + rgtZ * ix) * speed;
    const accel = this.moving ? 14.5 : 13.0;
    const blend = Math.min(1, dt * accel);
    this.velX += (targetVX - this.velX) * blend;
    this.velZ += (targetVZ - this.velZ) * blend;
    if (!this.moving && Math.hypot(this.velX, this.velZ) < 0.03) {
      this.velX = 0;
      this.velZ = 0;
    }

    const dxMove = this.velX * dt;
    const dzMove = this.velZ * dt;
    if (this._canStand(this.x + dxMove, this.z, puzzles, 0.36, extraProps)) this.x += dxMove;
    else this.velX = 0;
    if (this._canStand(this.x, this.z + dzMove, puzzles, 0.36, extraProps)) this.z += dzMove;
    else this.velZ = 0;

    const curSpeed = Math.hypot(this.velX, this.velZ);
    this.moveSpeedRatio = Math.max(0, Math.min(1.4, curSpeed / 3.85));

    // Gerçekçi ses dengesi: ufak hareket ve yürüme SESSİZ, sadece koşma belirgin ses çıkarır!
    const targetNoise = curSpeed > 0.25
      ? activeSprint ? 14.2 : this.crouching ? 0.85 : 2.8
      : 0.15;
    this.noiseRadius += (targetNoise - this.noiseRadius) * Math.min(1, dt * 6);

    // AKICI 1. ŞAHIS KAFA & EL SALLANTISI (figure-8 headbob + adım ağırlık hissi!)
    this.breathPhase += dt * (this.exhausted ? 5.6 : activeSprint ? 4.8 : 1.55);
    if (curSpeed > 0.28) {
      const rate = activeSprint ? 14.4 : this.crouching ? 6.2 : 9.6;
      const spdScale = Math.min(1.15, curSpeed / (activeSprint ? 6.6 : this.crouching ? 2.0 : 3.6));
      this.headBobPhase += dt * rate;
      const ampY = (activeSprint ? 0.115 : this.crouching ? 0.030 : 0.056) * spdScale;
      const ampX = (activeSprint ? 0.072 : this.crouching ? 0.016 : 0.032) * spdScale;
      const targetBobY = Math.sin(this.headBobPhase) * ampY;
      const targetBobX = Math.cos(this.headBobPhase * 0.5) * ampX;
      this.headBobY += (targetBobY - this.headBobY) * Math.min(1, dt * 16);
      this.headBobX += (targetBobX - this.headBobX) * Math.min(1, dt * 14);
      const targetPitchBob = Math.sin(this.headBobPhase) * (activeSprint ? 0.022 : this.crouching ? 0.006 : 0.011) * spdScale;
      this.pitchBob += (targetPitchBob - this.pitchBob) * Math.min(1, dt * 14);
      const targetPump = Math.sin(this.headBobPhase) * (activeSprint ? 1.15 : this.crouching ? 0.30 : 0.58) * spdScale;
      this.handPump += (targetPump - this.handPump) * Math.min(1, dt * 14);

      this.stepTimer -= dt;
      if (this.stepTimer <= 0) {
        this.stepTimer = activeSprint ? 0.24 : this.crouching ? 0.54 : 0.39;
        // Her adımda mikro ağırlık çökmesi ve tok darbe sarsıntısı!
        this.stepDipY = activeSprint ? -0.026 : this.crouching ? -0.006 : -0.013;
        this.stepShake = Math.max(this.stepShake, activeSprint ? 0.28 : this.crouching ? 0.04 : 0.10);
        const gz = Math.round(this.z / CELL_SIZE);
        const surface = gz === 4 || gz === 9 ? 'grate' : 'concrete';
        if (audio) audio.playFootstep(surface, activeSprint ? 1.0 : 0.42, this.crouching);
      }
    } else {
      const bAmp = this.exhausted ? 0.038 : 0.013;
      const breathY = Math.sin(this.breathPhase) * bAmp;
      this.headBobY += (breathY - this.headBobY) * Math.min(1, dt * 6);
      this.headBobX *= Math.max(0, 1 - dt * 9);
      this.pitchBob += ((this.exhausted ? Math.sin(this.breathPhase) * 0.012 : 0) - this.pitchBob) * Math.min(1, dt * 6);
      this.handPump += ((Math.sin(this.breathPhase) * 0.10) - this.handPump) * Math.min(1, dt * 7);
      this.stepTimer = 0.14;
    }

    this.stepDipY *= Math.max(0, 1 - dt * 10);
    this.stepShake *= Math.max(0, 1 - dt * 9.5);
    const walkRoll = curSpeed > 0.28 ? Math.sin(this.headBobPhase * 0.5) * (activeSprint ? 0.036 : 0.014) : 0;
    this.cameraRoll += ((-ix * 0.036 + walkRoll) - this.cameraRoll) * Math.min(1, dt * 10);
    this.flashSwayX *= Math.max(0, 1 - dt * 7.5);
    this.flashSwayY *= Math.max(0, 1 - dt * 7.5);
    this.gunSwayX *= Math.max(0, 1 - dt * 8.5);
    this.gunSwayY *= Math.max(0, 1 - dt * 8.5);
    this.gunRecoil *= Math.max(0, 1 - dt * 11.5);
    this.recoilPitch *= Math.max(0, 1 - dt * 10.5);
    this.recoilYaw *= Math.max(0, 1 - dt * 11.5);
    this.fovPunch *= Math.max(0, 1 - dt * 12.0);
    this.slideBlowback *= Math.max(0, 1 - dt * 14);
    if (this.shellEject > 0) this.shellEject = Math.max(0, this.shellEject - dt);
    if (this.muzzleFlash > 0) this.muzzleFlash = Math.max(0, this.muzzleFlash - dt);
    if (this.hitMarkerTimer > 0) this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - dt);
    if (this.fuseInsertAnim > 0) this.fuseInsertAnim = Math.max(0, this.fuseInsertAnim - dt);

    // Nişangah açıklığı: eğilince daralır, yürürken/koşarken/ateş edince açılır
    const baseSpread = activeSprint ? 10.5 : this.crouching ? -1.5 : curSpeed > 0.28 ? 4.5 : 0;
    this.crosshairSpread += (baseSpread - this.crosshairSpread) * Math.min(1, dt * 10);
  }
}
