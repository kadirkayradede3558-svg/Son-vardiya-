/**
 * SON VARDİYA: KARA KORİDOR
 * ai_stalker.js — Gelişmiş Algoritmalı Korku Karakteri (A* + Isı Haritası + 6 Durumlu FSM)
 * Durumlar: PATROL | INVESTIGATE | STALK | CHASE | SEARCH | FROZEN
 * Zorluk Çarpanları (oyuncu yürüyüş hızı = 3.85 m/s baz alınarak):
 *   easy   -> 0.94x (3.62 m/s)
 *   medium -> 1.18x (4.54 m/s)
 *   hard   -> 1.34x (5.16 m/s)
 */

export const DIFFICULTY_PRESETS = {
  easy: { label: 'KOLAY', chaseMult: 0.94, patrolSpeed: 1.65, visionRange: 21.5, hearMult: 1.15, awarenessGain: 72, awarenessDecay: 10.5 },
  medium: { label: 'ORTA', chaseMult: 1.18, patrolSpeed: 1.88, visionRange: 24.5, hearMult: 1.32, awarenessGain: 84, awarenessDecay: 8.5 },
  hard: { label: 'ZOR', chaseMult: 1.34, patrolSpeed: 2.05, visionRange: 27.5, hearMult: 1.48, awarenessGain: 96, awarenessDecay: 6.8 },
};

export const BASE_PLAYER_WALK_SPEED = 3.85;

export class StalkerAI {
  constructor(worldMap, cellSize = 3.5) {
    this.map = worldMap;
    this.rows = worldMap.length;
    this.cols = worldMap[0].length;
    this.cellSize = cellSize;
    this.difficulty = 'medium';

    // 25×19 dev hastane kanatları için devriye düğümleri
    this.patrolPoints = [
      { gx: 15, gz: 10 }, { gx: 12, gz: 4 }, { gx: 6, gz: 4 }, { gx: 18, gz: 4 },
      { gx: 23, gz: 4 }, { gx: 23, gz: 10 }, { gx: 23, gz: 15 }, { gx: 16, gz: 15 },
      { gx: 8, gz: 15 }, { gx: 1, gz: 15 }, { gx: 1, gz: 10 }, { gx: 1, gz: 4 },
      { gx: 12, gz: 7 }, { gx: 5, gz: 6 }, { gx: 19, gz: 6 }, { gx: 12, gz: 12 },
      { gx: 5, gz: 12 }, { gx: 20, gz: 12 }, { gx: 13, gz: 1 }, { gx: 21, gz: 1 },
    ];

    // Bellek tablosu (Blackboard) & Isı Haritası
    this.visitHeat = new Float32Array(this.rows * this.cols);
    this.reset();
  }

  setDifficulty(diffKey) {
    if (DIFFICULTY_PRESETS[diffKey]) {
      this.difficulty = diffKey;
    }
  }

  getDifficultyConfig() {
    return DIFFICULTY_PRESETS[this.difficulty] || DIFFICULTY_PRESETS.medium;
  }

  reset() {
    this.x = 15 * this.cellSize;
    this.z = 10 * this.cellSize;
    this.yaw = -Math.PI * 0.5;
    this.state = 'PATROL'; // PATROL | INVESTIGATE | STALK | CHASE | SEARCH | FROZEN
    this.awareness = 0;
    this.patrolIndex = 1;
    this.goalGx = this.patrolPoints[this.patrolIndex].gx;
    this.goalGz = this.patrolPoints[this.patrolIndex].gz;
    this.path = [];
    this.repathTimer = 0;
    this.searchTimer = 0;
    this.stalkTimer = 0;
    this.scanAngleOffset = 0;
    this.doorOpenWait = 0;
    this.stepTimer = 0;
    this.vocalTimer = 2.6;
    this.laughTimer = 6.5 + Math.random() * 4.5;
    this.patrolPickCount = 0;
    this.stridePhase = 0;
    this.alertCount = 0;
    this.wasChasing = false;
    this.alarmForced = false;
    this.caughtCooldown = 0;
    this.frozenTimer = 0;

    // Blackboard hafızası & takılma kurtarma
    this.lastSeenPos = null;
    this.lastSeenDir = null;
    this.lastSoundPos = null;
    this.pendingGunshotPos = null;
    this.sawPlayerHideSpotId = null;
    this.visitHeat.fill(0);
    this.stuckTimer = 0;
    this.lastStuckPos = { x: this.x, z: this.z };
    this.searchWaypoints = [];
    this.searchDwellTimer = 0;

    // Animasyon kanalları
    this.lagYaw = this.yaw;
    this.armSwingLag = 0;
    this.legSwing = 0;
    this.runBounce = 0;
    this.bodyLean = 0.08;
    this.dressSway = 0;
    this.armReach = 0;
    this.headTwitch = 0;
    this.isMoving = false;
    this.moveSpeed = 0;
    this.attackLunge = 0;
    this.stepPulse = 0;
    this.twitchBurst = 0;
    this.twitchTimer = 2.0;
  }

  freeze(seconds = 30.0) {
    this.frozenTimer = seconds;
    this.state = 'FROZEN';
    this.awareness = 0;
    this.wasChasing = false;
    this.armReach = 0;
    this.isMoving = false;
    this.sawPlayerHideSpotId = null;
  }

  _toGrid(wx, wz) {
    return {
      gx: Math.max(0, Math.min(this.cols - 1, Math.round(wx / this.cellSize))),
      gz: Math.max(0, Math.min(this.rows - 1, Math.round(wz / this.cellSize))),
    };
  }

  isWallCell(gx, gz) {
    if (gz < 0 || gz >= this.rows || gx < 0 || gx >= this.cols) return true;
    return this.map[gz][gx] === 1;
  }

  isWall(wx, wz) {
    return this.isWallCell(Math.round(wx / this.cellSize), Math.round(wz / this.cellSize));
  }

  _canWalk(wx, wz, r = 0.34) {
    return (
      !this.isWall(wx - r, wz - r) &&
      !this.isWall(wx + r, wz - r) &&
      !this.isWall(wx - r, wz + r) &&
      !this.isWall(wx + r, wz + r)
    );
  }

  /**
   * A* Yol Bulma (Manhattan heuristic + hafif ısı cezası — aynı koridorda dönüp durmaz!)
   */
  _computePath(startGx, startGz, goalGx, goalGz) {
    if (this.isWallCell(goalGx, goalGz)) {
      const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
      for (const [dx, dz] of dirs) {
        if (!this.isWallCell(goalGx + dx, goalGz + dz)) { goalGx += dx; goalGz += dz; break; }
      }
    }
    if (startGx === goalGx && startGz === goalGz) return [];

    const total = this.rows * this.cols;
    const gScore = new Float32Array(total).fill(1e9);
    const fScore = new Float32Array(total).fill(1e9);
    const closed = new Uint8Array(total);
    const inOpen = new Uint8Array(total);
    const parent = new Int16Array(total).fill(-1);

    const sIdx = startGz * this.cols + startGx;
    const gIdx = goalGz * this.cols + goalGx;
    gScore[sIdx] = 0;
    fScore[sIdx] = Math.abs(goalGx - startGx) + Math.abs(goalGz - startGz);
    const open = [sIdx];
    inOpen[sIdx] = 1;

    const dirs = [[1,0],[-1,0],[0,1],[0,-1]];
    let found = false;
    while (open.length > 0) {
      let bestPos = 0, bestF = fScore[open[0]];
      for (let i = 1; i < open.length; i++) {
        if (fScore[open[i]] < bestF) { bestF = fScore[open[i]]; bestPos = i; }
      }
      const cur = open[bestPos];
      open.splice(bestPos, 1);
      inOpen[cur] = 0;

      if (cur === gIdx) { found = true; break; }
      closed[cur] = 1;

      const cx = cur % this.cols;
      const cz = (cur - cx) / this.cols;
      for (let i = 0; i < 4; i++) {
        const nx = cx + dirs[i][0], nz = cz + dirs[i][1];
        if (this.isWallCell(nx, nz)) continue;
        const nIdx = nz * this.cols + nx;
        if (closed[nIdx]) continue;
        const heatBias = this.state === 'PATROL' ? this.visitHeat[nIdx] * 0.65 : 0;
        const tentativeG = gScore[cur] + 1 + heatBias;
        if (tentativeG < gScore[nIdx]) {
          parent[nIdx] = cur;
          gScore[nIdx] = tentativeG;
          fScore[nIdx] = tentativeG + Math.abs(goalGx - nx) + Math.abs(goalGz - nz);
          if (!inOpen[nIdx]) { open.push(nIdx); inOpen[nIdx] = 1; }
        }
      }
    }
    if (!found) return [];
    const path = [];
    let cur = gIdx;
    while (cur !== -1 && cur !== sIdx) {
      const px = cur % this.cols;
      path.push({ gx: px, gz: (cur - px) / this.cols });
      cur = parent[cur];
    }
    path.reverse();
    return path;
  }

  /**
   * Utility tabanlı devriye hedefi: en soğuk (en uzun süredir gidilmeyen) & uzak düğümü seç!
   */
  _pickNextPatrolGoal(playerPos = null) {
    this.patrolPickCount = (this.patrolPickCount || 0) + 1;
    let bestPt = this.patrolPoints[0];
    let bestScore = -1e9;
    const cur = this._toGrid(this.x, this.z);
    const playerDistW = playerPos ? Math.hypot(playerPos.x - this.x, playerPos.z - this.z) : 0;
    const biasNearPlayer = Boolean(playerPos && (playerDistW > 26 || this.patrolPickCount % 2 === 0));
    const pgx = playerPos ? Math.round(playerPos.x / this.cellSize) : 0;
    const pgz = playerPos ? Math.round(playerPos.z / this.cellSize) : 0;
    for (let i = 0; i < this.patrolPoints.length; i++) {
      const pt = this.patrolPoints[i];
      if (pt.gx === cur.gx && pt.gz === cur.gz) continue;
      const heat = this.visitHeat[pt.gz * this.cols + pt.gx];
      const dist = Math.hypot(pt.gx - cur.gx, pt.gz - cur.gz);
      let score = -heat * 2.1 + Math.min(8, dist) * 0.35 + Math.random() * 1.2;
      if (biasNearPlayer) {
        const pd = Math.hypot(pt.gx - pgx, pt.gz - pgz) * this.cellSize;
        // Oyuncunun olduğu kanada ve yakın koridorlara yönlendir (asla haritanın öbür ucunda kaybolmasın!)
        if (pd >= 10 && pd <= 30) score += 4.2;
        else if (pd < 10) score += 2.2;
        else score -= (pd - 30) * 0.14;
      }
      if (score > bestScore) { bestScore = score; bestPt = pt; this.patrolIndex = i; }
    }
    this._setGoal(bestPt.gx, bestPt.gz);
  }

  _setGoal(gx, gz) {
    if (this.isWallCell(gx, gz)) return;
    this.goalGx = gx; this.goalGz = gz;
    const cur = this._toGrid(this.x, this.z);
    this.path = this._computePath(cur.gx, cur.gz, gx, gz);
    this.repathTimer = this.state === 'CHASE' ? 0.22 : 0.34;
  }

  pushAwayFrom(px, pz) {
    let best = this.patrolPoints[0], maxD = -1;
    for (const pt of this.patrolPoints) {
      const d = Math.hypot(pt.gx * this.cellSize - px, pt.gz * this.cellSize - pz);
      if (d > maxD) { maxD = d; best = pt; }
    }
    this.x = best.gx * this.cellSize;
    this.z = best.gz * this.cellSize;
    this.state = 'PATROL';
    this.awareness = 0;
    this.wasChasing = false;
    this.searchTimer = 0;
    this.caughtCooldown = 4.2;
    this.sawPlayerHideSpotId = null;
    this.lastSeenPos = null;
    this.lastSeenDir = null;
    this.lastSoundPos = null;
    this.path = [];
    this._pickNextPatrolGoal();
  }

  notifyPlayerHid(spotId, playerX, playerZ, puzzles) {
    // Saklanırken doğrudan görüş hattı varsa yaratık saklandığın yeri hatırlar!
    const dist = Math.hypot(playerX - this.x, playerZ - this.z);
    const sees = dist < 13.5 && this._hasLineOfSight(this.x, this.z, playerX, playerZ, puzzles);
    if (sees && this.state === 'CHASE') {
      this.sawPlayerHideSpotId = spotId;
      this.lastSeenPos = { x: playerX, z: playerZ };
    } else {
      this.sawPlayerHideSpotId = null;
    }
  }

  _buildSearchWaypoints(centerX, centerZ) {
    const cg = this._toGrid(centerX, centerZ);
    const candidates = [];
    const seen = new Set([`${cg.gx},${cg.gz}`]);
    const offsets = [
      [0, 0], [2, 0], [-2, 0], [0, 2], [0, -2],
      [3, 1], [-3, 1], [1, 3], [1, -3], [2, 2], [-2, -2], [-2, 2], [2, -2],
    ];
    for (const [ox, oz] of offsets) {
      const gx = cg.gx + ox;
      const gz = cg.gz + oz;
      const key = `${gx},${gz}`;
      if (seen.has(key) || this.isWallCell(gx, gz)) continue;
      seen.add(key);
      const p = this._computePath(cg.gx, cg.gz, gx, gz);
      if (p.length > 0 && p.length <= 7) {
        candidates.push({ gx, gz, len: p.length });
      }
    }
    candidates.sort((a, b) => a.len - b.len);
    const out = [];
    // First look along last seen direction if available
    if (this.lastSeenDir) {
      const ax = cg.gx + Math.round(this.lastSeenDir.x * 2.5);
      const az = cg.gz + Math.round(this.lastSeenDir.z * 2.5);
      if (!this.isWallCell(ax, az)) out.push({ gx: ax, gz: az });
    }
    for (let i = 0; i < Math.min(4, candidates.length); i++) {
      out.push({ gx: candidates[i].gx, gz: candidates[i].gz });
    }
    this.searchWaypoints = out;
  }

  notifyDoorEvent(dx, dz) {
    this.hearNoise(dx, dz, 11.5);
  }

  hearNoise(nx, nz, radius) {
    if (this.frozenTimer > 0) return;
    const cfg = this.getDifficultyConfig();
    const effRadius = radius * cfg.hearMult;
    const d = Math.hypot(nx - this.x, nz - this.z);
    if (d <= effRadius) {
      const g = this._toGrid(nx, nz);
      this.lastSoundPos = { x: nx, z: nz };
      this._setGoal(g.gx, g.gz);
      const boost = (1 - d / Math.max(effRadius, 0.1)) * 45;
      this.awareness = Math.min(100, this.awareness + boost);
      if (this.state === 'PATROL') {
        this.state = 'INVESTIGATE';
        this.searchTimer = 8.5;
        this._buildSearchWaypoints(nx, nz);
      } else if (this.state === 'INVESTIGATE' || this.state === 'SEARCH') {
        this.searchTimer = Math.max(this.searchTimer, 7.5);
        this._buildSearchWaypoints(nx, nz);
      }
      if (this.awareness >= 82) this.state = 'CHASE';
    }
  }

  /**
   * SİLAH SESİ: Tüm hastaneden duyulur (120m), yaratığı derhal atış noktasına koşturur!
   * Donmuşken sıkılırsa bile buz eridiğinde o noktaya yönelir.
   */
  hearGunshot(nx, nz) {
    this.lastSoundPos = { x: nx, z: nz };
    if (this.frozenTimer > 0) {
      this.pendingGunshotPos = { x: nx, z: nz };
      return;
    }
    const d = Math.hypot(nx - this.x, nz - this.z);
    const g = this._toGrid(nx, nz);
    this._setGoal(g.gx, g.gz);
    this.awareness = Math.max(this.awareness, d < 28 ? 96 : 74);
    this.searchTimer = 14.0;
    this.state = d < 26 ? 'CHASE' : 'INVESTIGATE';
    this.repathTimer = 0.05;
  }

  _hasLineOfSight(ax, az, bx, bz, puzzles) {
    const dx = bx - ax, dz = bz - az;
    const dist = Math.hypot(dx, dz);
    const steps = Math.max(2, Math.ceil(dist / 0.65));
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const sx = ax + dx * t, sz = az + dz * t;
      if (this.isWall(sx, sz)) return false;
      if (puzzles && puzzles.isClosedDoorPanelOnly(sx, sz, 0.12)) return false;
    }
    return true;
  }

  update(dt, player, audio, alarmActive = false, puzzles = null) {
    if (this.caughtCooldown > 0) this.caughtCooldown -= dt;
    const cfg = this.getDifficultyConfig();

    // Isı haritası güncelleme (zamanla soğur, bulunduğu hücre ısınır)
    for (let i = 0; i < this.visitHeat.length; i++) {
      if (this.visitHeat[i] > 0) this.visitHeat[i] = Math.max(0, this.visitHeat[i] - dt * 0.08);
    }
    const myGrid = this._toGrid(this.x, this.z);
    this.visitHeat[myGrid.gz * this.cols + myGrid.gx] = Math.min(10, this.visitHeat[myGrid.gz * this.cols + myGrid.gx] + dt * 1.4);

    const dx = player.x - this.x, dz = player.z - this.z;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 0.01 ? -dx / dist : 0;
    const dirZ = dist > 0.01 ? -dz / dist : 0;
    const pRightX = Math.cos(player.yaw), pRightZ = -Math.sin(player.yaw);
    const lateral = dirX * pRightX + dirZ * pRightZ;

    // 1) DONMUŞ (30 SANİYE!)
    if (this.frozenTimer > 0) {
      this.frozenTimer = Math.max(0, this.frozenTimer - dt);
      this.state = 'FROZEN';
      this.awareness = 0;
      this.headTwitch = Math.sin(performance.now() * 0.04) * 0.06;
      this.runBounce = 0;
      this.armReach = 0;
      this.isMoving = false;
      if (this.frozenTimer <= 0) {
        if (this.pendingGunshotPos) {
          const g = this._toGrid(this.pendingGunshotPos.x, this.pendingGunshotPos.z);
          this._setGoal(g.gx, g.gz);
          this.state = 'INVESTIGATE';
          this.searchTimer = 12.0;
          this.pendingGunshotPos = null;
        } else {
          this.state = 'PATROL';
          this._pickNextPatrolGoal();
        }
        if (audio) audio.playStalkerGrowl(dist);
      }
      return {
        dist, tension: 0.06, lateral, flickerIntensity: 0,
        state: 'FROZEN', awareness: 0, caught: false, frozenRemaining: this.frozenTimer,
        isBehind: false, dangerClose: false,
      };
    }

    // 2) OYUNCU SAKLANIYORSA (yatak altı / dolap içi VEYA ışık kapalı + eğilmiş karanlıkta gizlenme!)
    const hiding = player.hidingSpot || null;
    const spottedWhileHiding = hiding && this.sawPlayerHideSpotId === hiding.id;
    const effectivelyHidden = Boolean(hiding && !spottedWhileHiding);
    const inDarkStealth = !hiding && !player.flashlightOn && player.crouching;

    const forwardX = Math.sin(this.yaw), forwardZ = Math.cos(this.yaw);
    const dotLook = dist > 0.01 ? (dx / dist) * forwardX + (dz / dist) * forwardZ : 1;

    // Işık kapalı + eğilmişken yaratığın görüş mesafesi çok daralır (~28%): uzaktan/köşeden bulamaz!
    const effVisionRange = inDarkStealth ? cfg.visionRange * 0.28 : cfg.visionRange;
    const los = !effectivelyHidden && dist < effVisionRange && this._hasLineOfSight(this.x, this.z, player.x, player.z, puzzles);
    // Geniş görüş konisi (0.12 ≈ 83° yarı açı) + yakında 360° fark etme
    const inVisionCone = los && (dotLook > (inDarkStealth ? 0.56 : 0.12) || dist < (inDarkStealth ? 2.4 : 7.5));

    const pFwdX = -Math.sin(player.yaw), pFwdZ = -Math.cos(player.yaw);
    const dotBeam = dirX * pFwdX + dirZ * pFwdZ;
    const hasLightLos = !effectivelyHidden && dist < 17.5 && this._hasLineOfSight(this.x, this.z, player.x, player.z, puzzles);
    const flashlightHit = hasLightLos && player.flashlightOn && player.battery > 4 && dotBeam > 0.84;

    const stealthHidden = inDarkStealth && !inVisionCone && dist > 4.2;

    // 2a) GÖRME: Açık koridorda net görünüyorsan hızla fark eder ve peşine düşer!
    if (inVisionCone) {
      const crouchF = player.crouching ? (inDarkStealth ? 0.36 : 0.62) : 1.0;
      const distF = Math.max(0.80, 2.35 - dist / Math.max(effVisionRange, 0.5));
      this.awareness = Math.min(100, this.awareness + dt * cfg.awarenessGain * crouchF * distF);
      if (this.lastSeenPos) {
        const pdx = player.x - this.lastSeenPos.x;
        const pdz = player.z - this.lastSeenPos.z;
        const plen = Math.hypot(pdx, pdz);
        if (plen > 0.08) this.lastSeenDir = { x: pdx / plen, z: pdz / plen };
      }
      this.lastSeenPos = { x: player.x, z: player.z };
      const pg = this._toGrid(player.x, player.z);
      this.goalGx = pg.gx; this.goalGz = pg.gz;
      this.searchTimer = 9.5;
    } else if (flashlightHit) {
      this.awareness = Math.min(100, this.awareness + dt * (cfg.awarenessGain * 0.85));
      this.lastSeenPos = { x: player.x, z: player.z };
      const pg = this._toGrid(player.x, player.z);
      this.goalGx = pg.gx; this.goalGz = pg.gz;
      this.searchTimer = 8.0;
    } else {
      const hideDrop = effectivelyHidden
        ? 30
        : stealthHidden
          ? cfg.awarenessDecay * 3.4
          : cfg.awarenessDecay;
      this.awareness = Math.max(0, this.awareness - dt * hideDrop);
    }

    // 2b) DUYMA (görmeden BAĞIMSIZ çalışır!): duvar arkasından bile yüksek sesleri duyup gelir!
    if (!effectivelyHidden && player.noiseRadius >= 2.6) {
      const hearDist = (player.noiseRadius + 4.8) * cfg.hearMult;
      if (dist <= hearDist) {
        this.hearNoise(player.x, player.z, hearDist / cfg.hearMult);
      }
    }

    if (alarmActive && !this.alarmForced) {
      this.alarmForced = true;
      this._setGoal(14, 11);
      if (this.state === 'PATROL') { this.state = 'INVESTIGATE'; this.searchTimer = 10.0; }
    }

    // 3) 6 Durumlu Akıllı FSM Geçişleri (koridor karşısında görürse ANINDA kovalar!)
    if (spottedWhileHiding) {
      this.state = 'CHASE';
    } else if (this.awareness >= 62 || (inVisionCone && !inDarkStealth && dist < 13.5)) {
      this.state = 'CHASE';
      this.awareness = Math.max(this.awareness, 78);
    } else if (this.state === 'PATROL' && this.awareness >= 28 && inVisionCone) {
      this.state = 'STALK';
      this.stalkTimer = 1.6;
    } else if (this.state === 'STALK') {
      this.stalkTimer -= dt;
      if (this.awareness >= 52 || (inVisionCone && !inDarkStealth && dist < 14.5)) this.state = 'CHASE';
      else if (this.stalkTimer <= 0 || this.awareness < 16) {
        this.state = 'INVESTIGATE';
        this.searchTimer = 6.0;
      }
    } else if (this.state === 'CHASE' && (this.awareness < 32 || (stealthHidden && this.awareness < 56))) {
      this.state = 'SEARCH';
      this.searchTimer = 9.5;
      this.searchDwellTimer = 0;
      const focus = this.lastSeenPos || this.lastSoundPos || { x: this.x, z: this.z };
      this._buildSearchWaypoints(focus.x, focus.z);
      let tx = focus.x;
      let tz = focus.z;
      if (this.lastSeenDir && this.lastSeenPos) {
        const ax = tx + this.lastSeenDir.x * this.cellSize * 0.9;
        const az = tz + this.lastSeenDir.z * this.cellSize * 0.9;
        if (!this.isWall(ax, az)) { tx = ax; tz = az; }
      }
      const lg = this._toGrid(tx, tz);
      this._setGoal(lg.gx, lg.gz);
    } else if (this.state === 'INVESTIGATE' || this.state === 'SEARCH') {
      this.searchTimer -= dt;
      if (this.searchTimer <= 0 && this.awareness < 16) {
        this.state = 'PATROL';
        this.lastSeenDir = null;
        this.searchWaypoints = [];
        this._pickNextPatrolGoal(player);
      }
    }

    // Kovalamaca başlangıç kükremesi
    if (this.state === 'CHASE' && !this.wasChasing) {
      this.wasChasing = true;
      this.alertCount += 1;
      this.vocalTimer = 2.4;
      if (audio) audio.playChaseRoar();
    } else if (this.state !== 'CHASE') {
      this.wasChasing = false;
    }

    // Sesli tepkiler
    this.vocalTimer -= dt;
    if (this.vocalTimer <= 0 && audio) {
      if (this.state === 'CHASE') {
        audio.playStalkerGrowl(dist * 0.8);
        this.vocalTimer = 2.6 + Math.random() * 1.4;
      } else if (this.state === 'SEARCH' || this.state === 'INVESTIGATE') {
        if (Math.random() < 0.55) audio.playStalkerWhisper(dist);
        else audio.playStalkerGrowl(dist);
        this.vocalTimer = 3.2 + Math.random() * 1.8;
      } else if (dist < 22) {
        if (Math.random() < 0.65) audio.playStalkerBreath(dist);
        else audio.playStalkerGrowl(dist);
        this.vocalTimer = 4.2 + Math.random() * 2.4;
      } else this.vocalTimer = 1.4;
    }

    // 3D uzamsal yankılı ürkütücü kadın kahkahası (sağ/sol stereo + mesafeye göre sönüm)
    this.laughTimer -= dt;
    if (this.laughTimer <= 0 && audio && typeof audio.playWomanLaugh === 'function') {
      if (dist <= 38) {
        const pan = Math.max(-1, Math.min(1, lateral));
        audio.playWomanLaugh(dist, pan);
        this.laughTimer = this.state === 'CHASE'
          ? 9.5 + Math.random() * 5.0
          : 12.0 + Math.random() * 8.0;
      } else {
        this.laughTimer = 3.0;
      }
    }

    // A* Yeniden Yol Planlama
    this.repathTimer -= dt;
    if (this.state === 'CHASE' && this.repathTimer <= 0 && !effectivelyHidden && !stealthHidden) {
      const pg = this._toGrid(player.x, player.z);
      this._setGoal(pg.gx, pg.gz);
    } else if (this.state === 'STALK' && this.repathTimer <= 0 && this.lastSeenPos) {
      const pg = this._toGrid(this.lastSeenPos.x, this.lastSeenPos.z);
      this._setGoal(pg.gx, pg.gz);
    } else if (this.path.length === 0 && this.repathTimer <= 0) {
      if (this.state === 'PATROL') {
        this._pickNextPatrolGoal(player);
      } else if (this.state === 'INVESTIGATE') {
        // Ses kaynağına ulaştıysa SEARCH fazına geçip çevre odaları tara
        this.state = 'SEARCH';
        this.searchTimer = Math.max(this.searchTimer, 7.5);
        const focus = this.lastSoundPos || { x: this.x, z: this.z };
        if (this.searchWaypoints.length === 0) this._buildSearchWaypoints(focus.x, focus.z);
        this.repathTimer = 0.25;
      } else if (this.state === 'SEARCH') {
        this.scanAngleOffset = Math.sin(performance.now() * 0.0032) * 1.25;
        if (this.searchDwellTimer > 0) {
          this.searchDwellTimer -= dt;
        } else if (this.searchWaypoints.length > 0) {
          const wp = this.searchWaypoints.shift();
          if (!this.isWallCell(wp.gx, wp.gz) && (wp.gx !== myGrid.gx || wp.gz !== myGrid.gz)) {
            this._setGoal(wp.gx, wp.gz);
            this.searchDwellTimer = 0.55;
          } else {
            this.repathTimer = 0.15;
          }
        } else {
          const focus = this.lastSeenPos || this.lastSoundPos || { x: this.x, z: this.z };
          this._buildSearchWaypoints(focus.x, focus.z);
          this.repathTimer = 0.85;
        }
      } else {
        this._setGoal(this.goalGx, this.goalGz);
      }
    }

    let moveX = this.x, moveZ = this.z;
    if (this.state === 'CHASE' && (los || spottedWhileHiding) && dist < 8.0) {
      moveX = player.x; moveZ = player.z;
    } else if (this.path.length > 0) {
      const next = this.path[0];
      moveX = next.gx * this.cellSize;
      moveZ = next.gz * this.cellSize;
      if (Math.hypot(moveX - this.x, moveZ - this.z) < 0.62) {
        this.path.shift();
        if (this.path.length > 0) {
          moveX = this.path[0].gx * this.cellSize;
          moveZ = this.path[0].gz * this.cellSize;
        }
      }
    }

    // Kapı merkezi hizalama: kapı hücresinden geçerken pervaza takılmadan ortadan süzül
    if (puzzles) {
      for (let i = 0; i < puzzles.doors.length; i++) {
        const d = puzzles.doors[i];
        if (!d.open) continue;
        const dd = Math.hypot(d.x - this.x, d.z - this.z);
        if (dd < this.cellSize * 0.62) {
          if (d.axis === 'x' && Math.sign(moveZ - this.z) === Math.sign(d.z - this.z) && Math.abs(moveZ - this.z) > 0.25) {
            moveX = moveX * 0.35 + d.x * 0.65;
          } else if (d.axis === 'z' && Math.sign(moveX - this.x) === Math.sign(d.x - this.x) && Math.abs(moveX - this.x) > 0.25) {
            moveZ = moveZ * 0.35 + d.z * 0.65;
          }
          break;
        }
      }
    }

    // ZORLUK MODUNA GÖRE DENGELİ HIZ ÇARPANI (Kolay: 0.94x | Orta: 1.18x | Zor: 1.34x)
    const chaseSpeed = BASE_PLAYER_WALK_SPEED * cfg.chaseMult;
    const speed =
      this.state === 'CHASE'
        ? chaseSpeed
        : this.state === 'STALK'
          ? cfg.patrolSpeed * 1.28
          : this.state === 'INVESTIGATE'
            ? cfg.patrolSpeed * 1.68
            : this.state === 'SEARCH'
              ? cfg.patrolSpeed * 1.36
              : cfg.patrolSpeed;

    const mdx = moveX - this.x, mdz = moveZ - this.z;
    const mDist = Math.hypot(mdx, mdz);
    let movingNow = false;

    if (mDist > 0.14) {
      const wantYaw = Math.atan2(mdx, mdz);
      let diff = wantYaw - this.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      this.yaw += diff * Math.min(1, dt * (this.state === 'CHASE' ? 8.8 : 5.2));

      const stepX = (mdx / mDist) * speed * dt;
      const stepZ = (mdz / mDist) * speed * dt;
      const nx = this.x + stepX, nz = this.z + stepZ;

      const blockedDoor = puzzles ? puzzles.doors.find((d) => !d.open && Math.hypot(d.x - nx, d.z - nz) < 1.1) : null;
      if (blockedDoor) {
        this.doorOpenWait += dt;
        const openDur = this.difficulty === 'hard' ? 0.7 : this.difficulty === 'easy' ? 1.45 : 1.05;
        if (this.doorOpenWait >= openDur) {
          blockedDoor.open = true;
          this.doorOpenWait = 0;
          if (audio) audio.playDoorCreak(true);
        }
        this.stuckTimer = 0;
      } else {
        this.doorOpenWait = 0;
        const oldX = this.x, oldZ = this.z;
        const movedX = this._canWalk(nx, this.z);
        if (movedX) this.x = nx;
        const movedZ = this._canWalk(this.x, nz);
        if (movedZ) this.z = nz;
        // Bir eksende takıldıysa hücre merkezine doğru kaydır
        if (!movedX || !movedZ) {
          const cx = myGrid.gx * this.cellSize;
          const cz = myGrid.gz * this.cellSize;
          const pull = Math.min(1, dt * 3.8);
          const rx = this.x + (cx - this.x) * pull;
          const rz = this.z + (cz - this.z) * pull;
          if (this._canWalk(rx, rz)) { this.x = rx; this.z = rz; }
        }
        movingNow = Math.hypot(this.x - oldX, this.z - oldZ) > 0.002;
      }

      // Takılma (stuck) tespiti ve kurtarma
      if (Math.hypot(this.x - this.lastStuckPos.x, this.z - this.lastStuckPos.z) > 0.25) {
        this.lastStuckPos.x = this.x;
        this.lastStuckPos.z = this.z;
        this.stuckTimer = 0;
      } else if (!blockedDoor) {
        this.stuckTimer += dt;
        if (this.stuckTimer >= 0.85) {
          this.stuckTimer = 0;
          const cx = myGrid.gx * this.cellSize;
          const cz = myGrid.gz * this.cellSize;
          if (!this.isWallCell(myGrid.gx, myGrid.gz)) {
            this.x += (cx - this.x) * 0.55;
            this.z += (cz - this.z) * 0.55;
          }
          if (this.state === 'PATROL') this._pickNextPatrolGoal(player);
          else if (this.state === 'SEARCH' && this.searchWaypoints.length > 0) {
            const wp = this.searchWaypoints.shift();
            this._setGoal(wp.gx, wp.gz);
          } else {
            this._setGoal(this.goalGx, this.goalGz);
          }
        }
      }

      this.stridePhase += dt * speed * (this.state === 'CHASE' ? 2.6 : 2.1);
      this.stepTimer -= dt;
      if (movingNow && this.stepTimer <= 0) {
        this.stepTimer = Math.max(0.22, 0.96 / speed);
        if (audio) audio.playStalkerStep(dist, this.state === 'CHASE');
      }
    } else if (this.state === 'SEARCH') {
      this.yaw += this.scanAngleOffset * dt * 1.4;
    }

    this.isMoving = movingNow;
    const targetMoveSpd = movingNow ? speed : 0;
    this.moveSpeed += (targetMoveSpd - this.moveSpeed) * Math.min(1, dt * 8.0);
    let lagDiff = this.yaw - this.lagYaw;
    while (lagDiff > Math.PI) lagDiff -= Math.PI * 2;
    while (lagDiff < -Math.PI) lagDiff += Math.PI * 2;
    this.lagYaw += lagDiff * Math.min(1, dt * 6.5);

    const amp = this.state === 'CHASE' ? 0.92 : this.state === 'STALK' ? 0.34 : this.state === 'SEARCH' ? 0.44 : 0.28;
    const targetArm = movingNow ? Math.sin(this.stridePhase) * amp : 0.04;
    this.armSwingLag += (targetArm - this.armSwingLag) * Math.min(1, dt * 9.0);
    this.legSwing = movingNow ? Math.sin(this.stridePhase) * (this.state === 'CHASE' ? 0.72 : 0.38) : 0;
    this.runBounce = movingNow
      ? Math.abs(Math.sin(this.stridePhase)) * (this.state === 'CHASE' ? 0.14 : 0.065)
      : Math.sin(performance.now() * 0.0024) * 0.025;
    this.stepPulse = movingNow ? Math.pow(Math.max(0, Math.sin(this.stridePhase * 2)), 4) : 0;
    const targetLean = this.state === 'CHASE' ? 0.30 : this.state === 'STALK' ? 0.18 : this.state === 'SEARCH' ? 0.12 : 0.06;
    this.bodyLean += (targetLean - this.bodyLean) * Math.min(1, dt * 7.0);
    this.dressSway = movingNow ? Math.sin(this.stridePhase * 1.05) * (this.state === 'CHASE' ? 0.26 : 0.13) : Math.sin(performance.now() * 0.0018) * 0.04;
    const targetReach = this.state === 'CHASE' ? 1.0 : this.state === 'STALK' ? 0.28 : this.state === 'SEARCH' ? 0.2 : 0.0;
    this.armReach += (targetReach - this.armReach) * Math.min(1, dt * 7.5);
    const targetLunge = (!effectivelyHidden && !stealthHidden && this.state === 'CHASE' && dist < 4.2)
      ? Math.max(0, 1 - dist / 4.2)
      : 0;
    this.attackLunge += (targetLunge - this.attackLunge) * Math.min(1, dt * 10.5);
    this.twitchTimer -= dt;
    if (this.twitchTimer <= 0) {
      this.twitchTimer = this.state === 'CHASE' ? (0.45 + Math.random() * 0.85) : (1.6 + Math.random() * 2.8);
      this.twitchBurst = (Math.random() < 0.5 ? -1 : 1) * (this.state === 'CHASE' ? 0.28 : 0.14);
    } else {
      this.twitchBurst *= Math.exp(-dt * 12.0);
    }
    this.headTwitch = (this.state === 'CHASE' ? 0.18 : 0.06) * Math.sin(performance.now() * 0.028) + this.twitchBurst;

    const proximityTension = Math.max(0, 1 - dist / 18.0);
    const flickerIntensity = Math.max(0, 1 - dist / 11.0) * (this.state === 'CHASE' ? 1.0 : 0.5);
    const tension = Math.min(1, proximityTension * (effectivelyHidden || stealthHidden ? 0.38 : 0.72) + (this.awareness / 100) * 0.40 + (this.state === 'CHASE' ? 0.24 : 0));

    const isBehind = dotBeam < -0.25;
    const dangerClose = !effectivelyHidden && !stealthHidden && (dist < 9.5 || (this.state === 'CHASE' && dist < 14.5));
    const caught = !effectivelyHidden && !stealthHidden && this.caughtCooldown <= 0 && dist < 1.38 && this.state === 'CHASE';
    return {
      dist, tension, lateral, flickerIntensity,
      state: this.state, awareness: this.awareness, caught, frozenRemaining: 0,
      effectivelyHidden: effectivelyHidden || stealthHidden, stealthHidden, isBehind, dangerClose,
    };
  }
}
