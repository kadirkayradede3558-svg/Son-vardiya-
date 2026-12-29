/**
 * BÖLÜM 2: METRO İSTASYONU
 * chapter2.js — Draco Metro Haritası, Açılış Kazası Sinematiği, Cyberpunk 3D Konuşma Balonu,
 * Rastgele Eşya Spawnları, Prosedürel Parlayan Piller, Çıngıraklı Zil (15sn Dondurma),
 * Korkukarakteri2 Yapay Zekası (0.90× / 1.10× / 1.50×) ve Polis Baskını + Colt Python Finali
 */

import { loadGlbScene } from './glb_loader.js';
import { Chapter2Audio } from './chapter2_audio.js';
import {
  CH2_CONFIG,
  CH2_LOCKERS,
  CH2_PATROL_WAYPOINTS,
  CH2_TEXT,
  clampSubwayPos,
  getMonsterSpeed,
  getSubwayFloorY,
  hasSubwayLOS,
  rollRandomCh2Spawns,
} from './chapter2_data.js';

const UNLIT_VERT = `
attribute vec3 aPos;
attribute vec2 aUv;
uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;
varying vec3 vWorldPos;
varying vec2 vUv;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vUv = aUv;
  gl_Position = uProj * uView * wp;
}
`;

const UNLIT_FRAG = `
precision mediump float;
varying vec3 vWorldPos;
varying vec2 vUv;
uniform sampler2D uTex;
uniform vec3 uTint;
uniform float uExposure;
uniform float uFogDensity;
uniform vec3 uFogColor;
uniform vec3 uCamPos;
uniform float uPoliceStrobe;
uniform float uTime;
uniform float uTension;

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}

float fbm2(vec2 p) {
  float v = vnoise(p) * 0.62;
  v += vnoise(p * 2.13 + vec2(17.1, 31.7)) * 0.38;
  return v;
}

void main() {
  vec4 t = texture2D(uTex, vUv);
  if (t.a < 0.08) discard;
  vec3 col = t.rgb * uTint;
  float dist = length(uCamPos - vWorldPos);

  // Dünya uzayı prosedürel fBM rutubet / eskitme dokusu (aydınlığı korur, düz yüzeyi kırar)
  float macroNoise = fbm2(vWorldPos.xz * 0.42 + vec2(vWorldPos.y * 0.35, -vWorldPos.y * 0.25));
  float streakNoise = vnoise(vec2(vWorldPos.x * 1.85 + vWorldPos.z * 1.85, vWorldPos.y * 0.65));
  float dampBand = smoothstep(0.55, 0.0, vWorldPos.y) * 0.09;
  float weather = clamp(0.92 + macroNoise * 0.14 + (streakNoise - 0.5) * 0.07 - dampBand * macroNoise, 0.86, 1.08);
  col *= weather;

  // Metro vagon içleri belirgin şekilde aydınlık, peron/koridor ise fenersiz net görülen loş atmosfer!
  float inTrainX = smoothstep(0.28, -0.15, vWorldPos.x);
  float inTrainZ = smoothstep(5.2, 4.3, vWorldPos.z) * smoothstep(-86.8, -85.8, vWorldPos.z);
  float inTrainY = smoothstep(-0.3, 0.15, vWorldPos.y) * smoothstep(2.9, 2.4, vWorldPos.y);
  float trainMask = inTrainX * inTrainZ * inTrainY;

  // Vagon içi floresan aydınlık artışı
  vec3 trainLit = col * 1.48 + vec3(0.085, 0.092, 0.086);
  // Peron & merdiven: karanlıkta kaybolmayan, okunaklı loş istasyon ışığı
  vec3 platLit = col * 1.08 + vec3(0.036, 0.042, 0.052);
  col = mix(platLit, trainLit, trainMask);

  // Tavan floresan ritmi + prosedürel titreşim gürültüsü (gerilimde hafif dengesizleşir)
  float strip = 0.5 + 0.5 * cos(vWorldPos.z * 0.62);
  float flickN = vnoise(vec2(uTime * (2.6 + uTension * 4.5), floor(vWorldPos.z * 0.16) * 3.1));
  float lampFlick = mix(0.84, 1.12, smoothstep(0.22, 0.85, flickN));
  col += vec3(0.032, 0.040, 0.046) * strip * lampFlick * (1.0 - trainMask * 0.5);

  // Prosedürel Roughness & ıslak metro zemini/metal yansıması (gerçekçi parlaklık farkı)
  float isFloorY = smoothstep(0.32, 0.08, vWorldPos.y) * smoothstep(-0.35, -0.02, vWorldPos.y);
  float puddle = smoothstep(0.54, 0.82, fbm2(vWorldPos.xz * 0.34 + vec2(3.1, -5.7)));
  float baseRough = mix(mix(0.46, 0.78, macroNoise), mix(0.36, 0.58, macroNoise), trainMask);
  float rough = clamp(mix(baseRough, mix(0.14, 0.28, streakNoise), isFloorY * puddle * 0.90), 0.12, 0.95);
  float gloss = 1.0 - rough;
  vec3 Vdir = normalize(uCamPos - vWorldPos);
  float fres = pow(1.0 - clamp(abs(Vdir.y) * isFloorY + (1.0 - isFloorY) * 0.62, 0.0, 1.0), 3.0);
  float sheen = gloss * gloss * (0.28 + 0.72 * fres) * (0.45 + 0.55 * strip) * lampFlick;
  vec3 sheenCol = mix(vec3(0.16, 0.22, 0.26), vec3(0.22, 0.25, 0.22), trainMask);
  col += sheenCol * sheen * (0.28 + isFloorY * puddle * 0.92);

  if (uPoliceStrobe > 0.01 && vWorldPos.z < -72.0) {
    float side = step(0.0, sin(uPoliceStrobe * 16.0));
    vec3 sCol = mix(vec3(0.18, 0.45, 1.0), vec3(1.0, 0.16, 0.22), side);
    float sa = smoothstep(-72.0, -106.0, vWorldPos.z);
    col += sCol * sa * (0.62 + isFloorY * gloss * 0.48);
  }
  col *= uExposure;
  col = clamp((col * (2.51 * col + 0.03)) / (col * (2.43 * col + 0.59) + 0.14), 0.0, 1.0);
  float fog = clamp(1.0 - exp(-pow(dist * uFogDensity, 1.25)), 0.0, 1.0);
  vec3 outCol = mix(col, uFogColor, fog);

  // Hafif animasyonlu ekran-uzayı film / sensör noise'u (yaratık yaklaşınca artar)
  float grain = hash21(gl_FragCoord.xy + fract(uTime * 19.7) * 197.3) - 0.5;
  float grainAmt = 0.020 + clamp(uTension, 0.0, 1.0) * 0.038;
  outCol = clamp(outCol + grain * grainAmt, 0.0, 1.0);
  gl_FragColor = vec4(outCol, t.a);
}
`;

function compileProg(gl, vsSrc, fsSrc) {
  const mk = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(s) || 'Shader compile error');
    }
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, mk(gl.VERTEX_SHADER, vsSrc));
  gl.attachShader(prog, mk(gl.FRAGMENT_SHADER, fsSrc));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(prog) || 'Program link error');
  }
  return {
    prog,
    aPos: gl.getAttribLocation(prog, 'aPos'),
    aUv: gl.getAttribLocation(prog, 'aUv'),
    uProj: gl.getUniformLocation(prog, 'uProj'),
    uView: gl.getUniformLocation(prog, 'uView'),
    uModel: gl.getUniformLocation(prog, 'uModel'),
    uTex: gl.getUniformLocation(prog, 'uTex'),
    uTint: gl.getUniformLocation(prog, 'uTint'),
    uExposure: gl.getUniformLocation(prog, 'uExposure'),
    uFogDensity: gl.getUniformLocation(prog, 'uFogDensity'),
    uFogColor: gl.getUniformLocation(prog, 'uFogColor'),
    uCamPos: gl.getUniformLocation(prog, 'uCamPos'),
    uPoliceStrobe: gl.getUniformLocation(prog, 'uPoliceStrobe'),
    uTime: gl.getUniformLocation(prog, 'uTime'),
    uTension: gl.getUniformLocation(prog, 'uTension'),
  };
}

function mat4Perspective(out, fovyRad, aspect, near, far) {
  const f = 1.0 / Math.tan(fovyRad * 0.5);
  const nf = 1.0 / (near - far);
  out.fill(0);
  out[0] = f / Math.max(0.1, aspect);
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = (2 * far * near) * nf;
  return out;
}

function mat4Identity(out) {
  out.fill(0); out[0] = 1; out[5] = 1; out[10] = 1; out[15] = 1; return out;
}

function mat4Mul(out, a, b) {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c*4], b1 = b[c*4+1], b2 = b[c*4+2], b3 = b[c*4+3];
    out[c*4]   = a[0]*b0 + a[4]*b1 + a[8]*b2  + a[12]*b3;
    out[c*4+1] = a[1]*b0 + a[5]*b1 + a[9]*b2  + a[13]*b3;
    out[c*4+2] = a[2]*b0 + a[6]*b1 + a[10]*b2 + a[14]*b3;
    out[c*4+3] = a[3]*b0 + a[7]*b1 + a[11]*b2 + a[15]*b3;
  }
  return out;
}

function mat4LookAt(out, ex, ey, ez, cx, cy, cz, ux, uy, uz) {
  let fx = cx - ex, fy = cy - ey, fz = cz - ez;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl; fy /= fl; fz /= fl;
  const sx0 = fy * uz - fz * uy;
  const sy0 = fz * ux - fx * uz;
  const sz0 = fx * uy - fy * ux;
  const sl = Math.hypot(sx0, sy0, sz0) || 1;
  const sx = sx0 / sl, sy = sy0 / sl, sz = sz0 / sl;
  const rx = sy * fz - sz * fy;
  const ry = sz * fx - sx * fz;
  const rz = sx * fy - sy * fx;
  out[0] = sx;  out[4] = sy;  out[8] = sz;  out[12] = -(sx*ex + sy*ey + sz*ez);
  out[1] = rx;  out[5] = ry;  out[9] = rz;  out[13] = -(rx*ex + ry*ey + rz*ez);
  out[2] = -fx; out[6] = -fy; out[10] = -fz; out[14] = fx*ex + fy*ey + fz*ez;
  out[3] = 0;   out[7] = 0;   out[11] = 0;  out[15] = 1;
  return out;
}

function mat4TRS(out, x, y, z, yaw, pitch, roll, sx, sy, sz) {
  const cy = Math.cos(yaw), syw = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const cr = Math.cos(roll), sr = Math.sin(roll);
  // Ry * Rx * Rz * S
  const r00 = cy * cr + syw * sp * sr;
  const r01 = -cy * sr + syw * sp * cr;
  const r02 = syw * cp;
  const r10 = cp * sr;
  const r11 = cp * cr;
  const r12 = -sp;
  const r20 = -syw * cr + cy * sp * sr;
  const r21 = syw * sr + cy * sp * cr;
  const r22 = cy * cp;
  out[0] = r00 * sx; out[4] = r01 * sy; out[8]  = r02 * sz; out[12] = x;
  out[1] = r10 * sx; out[5] = r11 * sy; out[9]  = r12 * sz; out[13] = y;
  out[2] = r20 * sx; out[6] = r21 * sy; out[10] = r22 * sz; out[14] = z;
  out[3] = 0;        out[7] = 0;        out[11] = 0;        out[15] = 1;
  return out;
}

function trsPoint(ox, oy, oz, yaw, pitch, lxOff, lyOff, lzOff) {
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  return [
    ox + cy * lxOff + sy * sp * lyOff + sy * cp * lzOff,
    oy + cp * lyOff - sp * lzOff,
    oz - sy * lxOff + cy * sp * lyOff + cy * cp * lzOff,
  ];
}

function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class Chapter2Game {
  constructor(app) {
    this.app = app;
    this.scene = app.scene;
    this.audio = new Chapter2Audio(app.audio);
    this.models = null;
    this.loading = false;
    this.loaded = false;
    this.unlitProg = null;
    this.idMat = mat4Identity(new Float32Array(16));
    this.tmpMat = new Float32Array(16);
    this.vpMat = new Float32Array(16);
    this.ch2ProjMat = new Float32Array(16);
    this.lastProjW = 0;
    this.lastProjH = 0;
    this.lightPosBuf = new Float32Array(12);
    this.lightColBuf = new Float32Array(12);
    this.time = 0;
    this.runTime = 0;
    this.bellRings = 0;
    this.caughtCount = 0;
    this.phase = 'IDLE'; // LOADING | INTRO | WAKEUP | PLAYING | FINALE | COMPLETE
    this.phaseTimer = 0;
    this.introCrashPlayed = false;
    this.introRumblePlayed = false;
    this.finaleBreachPlayed = false;
    this.finaleShotPlayed = false;
    this.finaleMuzzle = 0;
    this.doorSwing = 0;

    // Oyuncu durumu (silah yok, crosshair yok, Bölüm 2'de fener YOK!)
    this.player = {
      x: CH2_CONFIG.playerStart.x,
      y: 0,
      z: CH2_CONFIG.playerStart.z,
      yaw: CH2_CONFIG.playerStart.yaw,
      pitch: -0.04,
      eyeY: 1.66,
      crouching: false,
      sprinting: false,
      stamina: 100,
      exhausted: false,
      battery: 100,
      flashlightOn: false,
      moving: false,
      hidingLocker: null,
      headBobPhase: 0,
      bobX: 0,
      bobY: 0,
      cameraRoll: 0,
      swayX: 0,
      swayY: 0,
      moveInputX: 0,
      moveInputY: 0,
      noiseRadius: 0,
    };

    // Envanter / Görev
    this.spawns = rollRandomCh2Spawns();
    this.hasPhone = false;
    this.hasBattery1 = false;
    this.hasBattery2 = false;
    this.hasDog = false;
    this.dogDelivered = false;
    this.hasBell = false;
    this.bellSwingTimer = 0;
    this.bellCooldown = 0;
    this.bellWaveTimer = 0;
    this.bellWavePos = { x: 0, y: 0, z: 0 };
    this.nearest = null;

    // Köpek & Cyberpunk NPC
    this.dog = { x: 0, y: 0, z: 0, yaw: 0, hop: 0 };
    this.npc = {
      x: CH2_CONFIG.npcPos.x,
      y: CH2_CONFIG.npcPos.y,
      z: CH2_CONFIG.npcPos.z,
      yaw: CH2_CONFIG.npcPos.yaw,
      pistolRaised: false,
    };
    this.bubble = {
      active: false,
      fullText: '',
      shownChars: 0,
      typeTimer: 0,
      hideTimer: 0,
      lastBlip: 0,
    };

    // Canavar AI (Korkukarakteri2.bolum.glb — oyuncudan uzakta doğar, görüş hattı & eğilme duyarlı!)
    this.monster = {
      x: CH2_CONFIG.monsterStart.x,
      y: 0,
      z: CH2_CONFIG.monsterStart.z,
      yaw: CH2_CONFIG.monsterStart.yaw,
      wpIdx: 0,
      state: 'PATROL', // PATROL | INVESTIGATE | CHASE | FROZEN | COLLAPSED
      investigatePos: null,
      investigateTimer: 0,
      loseSightTimer: 0,
      frozenTimer: 0,
      speed: getMonsterSpeed(app.difficulty),
      stridePhase: 0,
      collapse: 0,
      alertCount: 0,
      catchCooldown: 0,
    };

    this._dom();
  }

  _dom() {
    this.elLoading = document.getElementById('ch2-loading');
    this.elLoadingText = document.getElementById('ch2-loading-text');
    this.elLoadingBar = document.getElementById('ch2-loading-bar');
    this.elBubble = document.getElementById('ch2-speech-bubble');
    this.elBubbleText = document.getElementById('ch2-speech-text');
    this.elBars = document.getElementById('ch2-cutscene-bars');
    this.elCaption = document.getElementById('ch2-cutscene-caption');
    this.elStrobe = document.getElementById('ch2-police-strobe');
    this.elBellBtn = document.getElementById('btn-bell');
    this.elBellCd = document.getElementById('bell-cd');
    this.elCallBtn = document.getElementById('btn-ch2-call');
    this.elComplete = document.getElementById('screen-ch2-complete');
    this.elCompleteStats = document.getElementById('ch2-complete-stats');
  }

  _t(key, vars) {
    const lang = this.app.lang === 'en' ? 'en' : 'tr';
    const raw = (CH2_TEXT[lang] && CH2_TEXT[lang][key]) || CH2_TEXT.tr[key] || key;
    if (!vars) return raw;
    return raw.replace(/\{(\w+)\}/g, (_m, k) => (k in vars ? String(vars[k]) : `{${k}}`));
  }

  _ensureUnlitProgram() {
    if (this.unlitProg || !this.scene?.gl) return;
    this.unlitProg = compileProg(this.scene.gl, UNLIT_VERT, UNLIT_FRAG);
  }

  async _ensureModels() {
    if (this.loaded) return true;
    if (this.loading) return false;
    this.loading = true;
    const gl = this.scene.gl;
    this._ensureUnlitProgram();
    this.elLoading?.classList.remove('hidden');
    const setProg = (pct, label) => {
      if (this.elLoadingBar) this.elLoadingBar.style.width = `${Math.round(pct * 100)}%`;
      if (this.elLoadingText && label) this.elLoadingText.textContent = label;
    };
    setProg(0.05, this._t('loading'));

    const q = this.app.quality || 'medium';
    const baseOpts = {
      isWebGL2: this.scene.isWebGL2,
      anisoExt: this.scene.anisoExt,
      maxAniso: this.scene.maxAniso,
      bakeTransforms: true,
    };

    try {
      const metro = await loadGlbScene(gl, encodeURI('./Backrooms_Subway_Sketchfab-v2.glb'), this.scene.tex.white, {
        ...baseOpts,
        // Vagon kapı camlarını kaldırarak açık kapı görünümü ve 60-120 FPS performans sağla!
        skipPattern: q === 'high' ? /^Train_Door_Window/ : /^Train_(Door_Window|Tinted_Glazing)/,
        onProgress: (p) => setProg(0.08 + p * 0.52, this._t('loading')),
      });

      setProg(0.64, this._t('loadingModels'));
      const [monster, cyberpunk, dog, phone, bell] = await Promise.all([
        loadGlbScene(gl, './Korkukarakteri2.bolum.glb', this.scene.tex.white, {
          ...baseOpts, normalizeHeight: 2.18, centerXZ: true, groundY: true, forceDoubleSided: true,
        }),
        loadGlbScene(gl, './cyberpunk_character.glb', this.scene.tex.white, {
          ...baseOpts,
          alignSkinnedUpright: true,
          forceDoubleSided: true,
          skipPattern: /^CPD_EyeLayer/,
          normalizeHeight: 1.78,
          centerXZ: true,
          groundY: true,
        }),
        loadGlbScene(gl, './dog_puppy.glb', this.scene.tex.white, {
          ...baseOpts,
          normalizeLength: 0.72,
          centerXZ: true,
          groundY: true,
          forceDoubleSided: true,
        }),
        loadGlbScene(gl, './old_cell_phone.glb', this.scene.tex.white, {
          ...baseOpts, normalizeHeight: 0.24, centerXZ: true, groundY: true, forceDoubleSided: true,
        }),
        loadGlbScene(gl, './Zill.glb', this.scene.tex.white, {
          ...baseOpts, normalizeHeight: 0.28, centerXZ: true, groundY: true, forceDoubleSided: true,
        }),
      ]);

      this.models = { metro, monster, cyberpunk, dog, phone, bell };
      this.loaded = true;
      setProg(1.0, this._t('loadingModels'));
      this.elLoading?.classList.add('hidden');
      this.loading = false;
      return true;
    } catch (err) {
      console.error('Bölüm 2 model yükleme hatası:', err);
      this.elLoading?.classList.add('hidden');
      this.loading = false;
      this.app.ui.showToast('Bölüm 2 yüklenemedi: ' + (err?.message || err), 4.5);
      return false;
    }
  }

  async start() {
    this.app.audio.init();
    this.app.audio.resume();
    this.app.audio.stopMenuMusic();
    this.app.ui.setChapter2Mode(true);
    this.app.ui.showState('PLAYING');
    this.resetRun();
    this.phase = 'LOADING';
    this._hideOverlays();
    this.elLoading?.classList.remove('hidden');

    const ok = await this._ensureModels();
    if (!ok || this.app.state !== 'CH2_ACTIVE') {
      if (this.app.state === 'CH2_ACTIVE') this.app.goToMenu();
      return;
    }
    this.phase = 'INTRO';
    this.phaseTimer = 4.6;
    this.introRumblePlayed = false;
    this.introCrashPlayed = false;
    this.elBars?.classList.remove('hidden');
    if (this.elCaption) {
      this.elCaption.textContent = this._t('intro1');
      this.elCaption.classList.remove('hidden');
    }
  }

  resetRun() {
    this.spawns = rollRandomCh2Spawns(Date.now());
    this.runTime = 0;
    this.bellRings = 0;
    this.caughtCount = 0;
    this.doorSwing = 0;
    this.finaleBreachPlayed = false;
    this.finaleShotPlayed = false;
    this.finaleMuzzle = 0;
    this.hasPhone = false;
    this.hasBattery1 = false;
    this.hasBattery2 = false;
    this.hasDog = false;
    this.dogDelivered = false;
    this.hasBell = false;
    this.bellSwingTimer = 0;
    this.bellCooldown = 0;
    this.bellWaveTimer = 0;
    this.nearest = null;

    this.player.x = CH2_CONFIG.playerStart.x;
    this.player.y = 0;
    this.player.z = CH2_CONFIG.playerStart.z;
    this.player.yaw = CH2_CONFIG.playerStart.yaw;
    this.player.pitch = -0.04;
    this.player.eyeY = 1.66;
    this.player.crouching = false;
    this.player.sprinting = false;
    this.player.stamina = 100;
    this.player.exhausted = false;
    this.player.battery = 100;
    this.player.flashlightOn = false;
    this.player.hidingLocker = null;
    this.player.moveInputX = 0;
    this.player.moveInputY = 0;
    this.player.noiseRadius = 0;
    this.player.cameraRoll = 0;

    this.dog = { x: this.spawns.dog.x, y: this.spawns.dog.y, z: this.spawns.dog.z, yaw: 0.4, hop: 0 };
    this.npc = { ...CH2_CONFIG.npcPos, pistolRaised: false };
    this.bubble = { active: false, fullText: '', shownChars: 0, typeTimer: 0, hideTimer: 0, lastBlip: 0 };

    this.monster = {
      x: CH2_CONFIG.monsterStart.x,
      y: getSubwayFloorY(CH2_CONFIG.monsterStart.x, CH2_CONFIG.monsterStart.z),
      z: CH2_CONFIG.monsterStart.z,
      yaw: CH2_CONFIG.monsterStart.yaw,
      wpIdx: 0,
      state: 'PATROL',
      investigatePos: null,
      investigateTimer: 0,
      loseSightTimer: 0,
      frozenTimer: 0,
      speed: getMonsterSpeed(this.app.difficulty),
      stridePhase: 0,
      collapse: 0,
      alertCount: 0,
      catchCooldown: 0,
    };
  }

  _hideOverlays() {
    this.elLoading?.classList.add('hidden');
    this.elBubble?.classList.add('hidden');
    this.elBars?.classList.add('hidden');
    this.elCaption?.classList.add('hidden');
    this.elStrobe?.classList.add('hidden');
    this.elBellBtn?.classList.add('hidden');
    this.elCallBtn?.classList.add('hidden');
    this.elComplete?.classList.add('hidden');
  }

  exit() {
    this.phase = 'IDLE';
    this._hideOverlays();
    this.app.ui.setChapter2Mode(false);
    this.app.ui.el.hidingOverlay?.classList.add('hidden');
  }

  setDifficulty(d) {
    this.monster.speed = getMonsterSpeed(d);
  }

  getBatteriesCount() {
    return (this.hasBattery1 ? 1 : 0) + (this.hasBattery2 ? 1 : 0);
  }

  getObjectiveText() {
    if (this.hasPhone && this.getBatteriesCount() >= 2) return this._t('objCallPolice');
    if (this.hasDog && !this.dogDelivered) return this._t('objDeliverDog');
    if (this.hasBattery1 && !this.hasBattery2) return this._t('objTalkNpc');
    return this._t('objFindGear', { b: this.getBatteriesCount() });
  }

  getZoneLabel() {
    if (this.player.z >= -86.4 && this.player.x < 0.02) return this._t('zoneTrain');
    if (this.player.z >= -87.5) return this._t('zonePlatform');
    if (this.player.z >= -100.5) return this._t('zoneStairs');
    return this._t('zoneConcourse');
  }

  // ---- Kontroller (Touch + Klavye) ----
  setMoveVector(x, y) { this.player.moveInputX = x; this.player.moveInputY = y; }
  addLookDelta(dx, dy, sens) {
    this.player.yaw -= dx * sens;
    this.player.pitch = Math.max(-1.05, Math.min(1.05, this.player.pitch - dy * sens));
    if (this.player.hidingLocker) {
      const base = this.player.hidingLocker.lookYaw;
      const d = Math.max(-0.55, Math.min(0.55, angleDiff(base, this.player.yaw)));
      this.player.yaw = base + d;
    }
    this.player.swayX = Math.max(-1, Math.min(1, this.player.swayX + dx * 0.015));
    this.player.swayY = Math.max(-1, Math.min(1, this.player.swayY + dy * 0.015));
  }
  toggleFlashlight() {
    // Bölüm 2'de el feneri kaldırıldı!
    this.player.flashlightOn = false;
  }
  toggleCrouch() {
    if (this.player.hidingLocker) return;
    this.player.crouching = !this.player.crouching;
    if (this.player.crouching) this.player.sprinting = false;
  }
  toggleSprint() {
    if (this.player.hidingLocker || this.player.exhausted) return false;
    this.player.sprinting = !this.player.sprinting;
    if (this.player.sprinting) this.player.crouching = false;
    return this.player.sprinting;
  }

  ringBell() {
    if (this.phase !== 'PLAYING' || !this.hasBell || this.player.hidingLocker) return;
    if (this.bellCooldown > 0.05) {
      this.app.ui.showToast(this._t('bellCooldown', { s: Math.ceil(this.bellCooldown) }), 1.4);
      return;
    }
    this.bellRings += 1;
    this.bellSwingTimer = 1.15;
    this.bellCooldown = 16.5;
    this.bellWaveTimer = 1.2;
    this.bellWavePos = { x: this.player.x, y: this.player.y + 0.06, z: this.player.z };
    this.audio.playBellRing();

    // Canavar istasyonun her yerinde sesi duyar ve TAM 15.0 saniye titreyerek donar!
    if (this.monster.state !== 'COLLAPSED') {
      this.monster.state = 'FROZEN';
      this.monster.frozenTimer = CH2_CONFIG.bellFreezeDuration;
    }
    this.app.ui.showToast(this._t('bellFrozen'), 3.4);
  }

  callPolice() {
    if (this.phase !== 'PLAYING') return;
    if (!(this.hasPhone && this.getBatteriesCount() >= 2)) {
      this.app.ui.showToast(this._t('lockedToast'), 2.4);
      return;
    }
    this.phase = 'FINALE';
    this.phaseTimer = 0;
    this.finaleBreachPlayed = false;
    this.finaleShotPlayed = false;
    this.finaleMuzzle = 0;
    this.player.hidingLocker = null;
    this.bubble.active = false;
    this.elBubble?.classList.add('hidden');
    this.elBellBtn?.classList.add('hidden');
    this.elCallBtn?.classList.add('hidden');
    this.elBars?.classList.remove('hidden');
    this.app.ui.el.hud?.classList.add('hidden');
    this.app.ui.el.hidingOverlay?.classList.add('hidden');

    // Final pozisyonu: oyuncu sahanlığa bakan peronun kuzey ucunda köşede, canavar ona koşuyor!
    this.player.x = 1.85;
    this.player.z = -90.5;
    this.player.y = getSubwayFloorY(this.player.x, this.player.z);
    this.player.eyeY = 1.62;
    this.player.pitch = 0.04;
    this.player.yaw = 0.0;
    this.monster.state = 'CHASE';
    this.monster.frozenTimer = 0;
    this.monster.x = 1.95;
    this.monster.z = -74.5;
    this.monster.y = getSubwayFloorY(this.monster.x, this.monster.z);
    this.monster.yaw = Math.PI;
    this.monster.collapse = 0;
    this.npc.x = 3.85;
    this.npc.z = -88.2;
    this.npc.y = getSubwayFloorY(this.npc.x, this.npc.z);
    this.npc.pistolRaised = false;
    if (this.elCaption) {
      this.elCaption.textContent = this._t('fin1');
      this.elCaption.classList.remove('hidden');
    }
  }

  _triggerNpcSpeech(text, duration = 6.5) {
    this.bubble.active = true;
    this.bubble.fullText = text;
    this.bubble.shownChars = 0;
    this.bubble.typeTimer = 0;
    this.bubble.hideTimer = duration;
    this.bubble.lastBlip = 0;
    if (this.elBubbleText) this.elBubbleText.textContent = '';
  }

  interact() {
    if (this.phase !== 'PLAYING' || !this.nearest) return;
    const it = this.nearest;
    if (it.type === 'unhide') {
      const l = this.player.hidingLocker;
      this.player.hidingLocker = null;
      if (l) {
        this.player.x = l.exitX;
        this.player.z = l.exitZ;
        this.player.y = getSubwayFloorY(l.exitX, l.exitZ);
      }
      this.app.audio.playHideSound?.(true, false);
      return;
    }
    if (it.type === 'locker') {
      this.player.hidingLocker = it.ref;
      this.player.sprinting = false;
      this.player.x = it.ref.hideX;
      this.player.z = it.ref.hideZ;
      this.player.y = getSubwayFloorY(it.ref.hideX, it.ref.hideZ);
      this.player.yaw = it.ref.lookYaw;
      this.player.pitch = 0.0;
      this.app.audio.playHideSound?.(true, true);
      return;
    }
    if (it.type === 'phone') {
      this.hasPhone = true;
      this.app.audio.playPickupItem?.();
      this.app.ui.showToast(this._t('gotPhone'), 3.2);
      return;
    }
    if (it.type === 'battery1') {
      this.hasBattery1 = true;
      this.app.audio.playPickupItem?.();
      this.app.ui.showToast(this._t('gotBat1'), 3.4);
      return;
    }
    if (it.type === 'dog') {
      this.hasDog = true;
      this.audio.playDogBark();
      this.app.ui.showToast(this._t('gotDog'), 3.6);
      return;
    }
    if (it.type === 'bell') {
      this.hasBell = true;
      this.app.audio.playPickupItem?.();
      this.app.ui.showToast(this._t('gotBell'), 3.6);
      return;
    }
    if (it.type === 'npc') {
      if (this.hasDog && !this.dogDelivered) {
        this.dogDelivered = true;
        this.hasBattery2 = true;
        this.dog.x = this.npc.x - 0.72;
        this.dog.z = this.npc.z + 0.55;
        this.dog.y = this.npc.y;
        this.audio.playDogBark();
        this._triggerNpcSpeech(this._t('npcThanks'), 6.5);
        this.app.ui.showToast(this._t('gotBat2'), 3.8);
      } else if (this.dogDelivered) {
        this._triggerNpcSpeech(this._t('npcDone'), 5.0);
      } else {
        this._triggerNpcSpeech(this._t('npcDialog'), 7.0);
      }
      return;
    }
    if (it.type === 'exit') {
      if (this.hasPhone && this.getBatteriesCount() >= 2) this.callPolice();
      else {
        this.app.audio.playUiError?.();
        this.app.ui.showToast(this._t('lockedToast'), 2.8);
      }
    }
  }

  _findNearest() {
    if (this.player.hidingLocker) {
      return { type: 'unhide', label: this._t('unhideLocker') };
    }
    const px = this.player.x, pz = this.player.z;
    const cands = [];
    const add = (cond, type, x, z, maxD, label, extra = {}) => {
      if (!cond) return;
      const d = Math.hypot(px - x, pz - z);
      if (d <= maxD) cands.push({ type, d, label, ...extra });
    };
    add(!this.hasPhone, 'phone', this.spawns.phone.x, this.spawns.phone.z, 2.35, this._t('takePhone'));
    add(!this.hasBattery1, 'battery1', this.spawns.battery1.x, this.spawns.battery1.z, 2.35, this._t('takeBat'));
    add(!this.hasDog, 'dog', this.spawns.dog.x, this.spawns.dog.z, 2.6, this._t('takeDog'));
    add(!this.hasBell, 'bell', this.spawns.bell.x, this.spawns.bell.z, 2.35, this._t('takeBell'));
    add(true, 'npc', this.npc.x, this.npc.z, 3.3, this.hasDog && !this.dogDelivered ? this._t('giveDogBtn') : this._t('talkBtn'));
    add(true, 'exit', CH2_CONFIG.exitDoor.x, CH2_CONFIG.exitDoor.z, 3.1,
      this.hasPhone && this.getBatteriesCount() >= 2 ? this._t('callPoliceBtn') : this._t('exitLocked'));
    for (const l of CH2_LOCKERS) {
      add(true, 'locker', l.x, l.z, 2.15, this._t('hideLocker'), { ref: l });
    }
    cands.sort((a, b) => a.d - b.d);
    return cands[0] || null;
  }

  _updatePlayer(dt) {
    const p = this.player;
    p.swayX *= Math.exp(-dt * 9);
    p.swayY *= Math.exp(-dt * 9);
    if (this.bellSwingTimer > 0) this.bellSwingTimer = Math.max(0, this.bellSwingTimer - dt);
    if (this.bellCooldown > 0) this.bellCooldown = Math.max(0, this.bellCooldown - dt);
    if (this.bellWaveTimer > 0) this.bellWaveTimer = Math.max(0, this.bellWaveTimer - dt);

    const targetEye = p.hidingLocker ? 1.54 : (p.crouching ? 1.05 : 1.68);
    p.eyeY += (targetEye - p.eyeY) * (1 - Math.exp(-dt * 12));

    if (p.hidingLocker) {
      p.moving = false;
      p.noiseRadius = 0.05;
      p.bobX = 0; p.bobY = 0; p.cameraRoll = 0;
      return;
    }

    let ix = p.moveInputX;
    let iy = p.moveInputY;
    const keys = this.app.player.keys;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
    const len = Math.hypot(ix, iy);
    if (len > 1) { ix /= len; iy /= len; }

    p.moving = len > 0.08;
    if (p.sprinting && p.moving) {
      p.stamina = Math.max(0, p.stamina - dt * 19);
      if (p.stamina <= 1) { p.exhausted = true; p.sprinting = false; }
    } else {
      p.stamina = Math.min(100, p.stamina + dt * (p.moving ? 8.5 : 16));
      if (p.exhausted && p.stamina > 30) p.exhausted = false;
    }

    if (p.flashlightOn) p.battery = Math.max(12, p.battery - dt * 0.25);

    const spd = p.crouching
      ? CH2_CONFIG.crouchSpeed
      : (p.sprinting && p.moving ? CH2_CONFIG.sprintSpeed : CH2_CONFIG.baseWalkSpeed);

    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
    const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw);
    const dx = (rx * ix + fx * (-iy)) * spd * dt;
    const dz = (rz * ix + fz * (-iy)) * spd * dt;

    const clamped = clampSubwayPos(p.x + dx, p.z + dz, 0.34);
    p.x = clamped.x; p.z = clamped.z; p.y = clamped.y;
    // Gerçekçi ses seviyesi: Eğilme neredeyse sessiz, yürüme kısık, koşma yüksek!
    p.noiseRadius = !p.moving ? 0.08 : (p.sprinting ? 15.0 : (p.crouching ? 0.35 : 4.2));

    if (p.moving) {
      p.headBobPhase += dt * (p.sprinting ? 12.5 : (p.crouching ? 5.6 : 8.6));
      const amp = p.sprinting ? 0.068 : (p.crouching ? 0.022 : 0.042);
      p.bobY = Math.sin(p.headBobPhase * 2) * amp;
      p.bobX = Math.cos(p.headBobPhase) * amp * 0.55;
      p.cameraRoll += (-ix * 0.032 - p.cameraRoll) * (1 - Math.exp(-dt * 10));
    } else {
      p.bobY *= Math.exp(-dt * 8);
      p.bobX *= Math.exp(-dt * 8);
      p.cameraRoll *= Math.exp(-dt * 8);
    }

    // Yavru köpek takip davranışı
    if (this.hasDog && !this.dogDelivered) {
      const tx = p.x - fx * 1.15 + rx * 0.48;
      const tz = p.z - fz * 1.15 + rz * 0.48;
      const ddx = tx - this.dog.x, ddz = tz - this.dog.z;
      const dd = Math.hypot(ddx, ddz);
      if (dd > 0.35) {
        const dSpd = Math.min(5.2, dd * 3.1);
        const dc = clampSubwayPos(this.dog.x + (ddx / dd) * dSpd * dt, this.dog.z + (ddz / dd) * dSpd * dt, 0.22);
        this.dog.x = dc.x;
        this.dog.z = dc.z;
        this.dog.y = dc.y;
        this.dog.yaw = Math.atan2(ddx, ddz);
        this.dog.hop = Math.abs(Math.sin(this.time * 11.5)) * 0.09;
      } else {
        this.dog.hop *= Math.exp(-dt * 8);
        this.dog.y = getSubwayFloorY(this.dog.x, this.dog.z);
      }
    }
  }

  _updateMonster(dt) {
    const m = this.monster;
    const p = this.player;
    if (m.catchCooldown > 0) m.catchCooldown = Math.max(0, m.catchCooldown - dt);
    m.speed = getMonsterSpeed(this.app.difficulty);

    if (m.state === 'FROZEN') {
      m.frozenTimer -= dt;
      if (m.frozenTimer <= 0) {
        m.frozenTimer = 0;
        m.state = 'PATROL';
        m.loseSightTimer = 0;
      }
      return { dist: Math.hypot(p.x - m.x, p.z - m.z), tension: 0.15, caught: false };
    }

    const dxP = p.x - m.x;
    const dzP = p.z - m.z;
    const distP = Math.hypot(dxP, dzP);
    const hasLOS = !p.hidingLocker && hasSubwayLOS(m.x, m.z, p.x, p.z);
    const angToPlayer = Math.atan2(dxP, dzP);
    const inFront = Math.abs(angleDiff(m.yaw, angToPlayer)) < (p.crouching ? 1.13 : 1.55); // Eğilirken dar ön açı!

    // Gizlilik / Ses / Görüş Hattı algılama kuralları:
    // - Eğilme: neredeyse görünmez & sessiz; sadece canavarın tam önünde <1.8m ise fark edilir!
    // - Yürüme: sadece görüş hattı açıksa ve makul mesafede (<9.5m) veya çok yakındaysa algılanır!
    // - Koşma: yüksek ses çıkarır, canavar sesi duyup o yöne yönelir/kovalar!
    let spotted = false;
    let heardSprint = false;
    if (!p.hidingLocker) {
      if (p.crouching) {
        spotted = hasLOS && inFront && distP < 1.8;
      } else if (p.sprinting && p.moving) {
        spotted = hasLOS && (distP < 17.5);
        heardSprint = distP < p.noiseRadius * 1.15;
      } else if (p.moving) {
        spotted = hasLOS && (distP < 9.5 && (inFront || distP < 4.5));
      } else {
        spotted = hasLOS && inFront && distP < 7.2;
      }
    }

    if (spotted) {
      if (m.state !== 'CHASE') m.alertCount += 1;
      m.state = 'CHASE';
      m.loseSightTimer = 0;
      m.investigatePos = { x: p.x, z: p.z };
    } else if (heardSprint) {
      m.investigatePos = { x: p.x, z: p.z };
      m.investigateTimer = 4.2;
      if (m.state !== 'CHASE') m.state = 'INVESTIGATE';
    } else if (m.state === 'CHASE') {
      // Görüş hattı kesilirse (vagon içine girme / duvar arkası) 2.2sn sonra takibi bırak!
      m.loseSightTimer += dt;
      if (p.hidingLocker || m.loseSightTimer > 2.2 || distP > 22.0) {
        m.state = m.investigatePos ? 'INVESTIGATE' : 'PATROL';
        m.investigateTimer = 2.6;
        m.loseSightTimer = 0;
      }
    } else if (m.state === 'INVESTIGATE') {
      m.investigateTimer -= dt;
      if (m.investigateTimer <= 0 || !m.investigatePos) {
        m.state = 'PATROL';
        m.investigatePos = null;
      }
    }

    let tx, tz, spd;
    if (m.state === 'CHASE') {
      tx = m.investigatePos ? m.investigatePos.x : p.x;
      tz = m.investigatePos ? m.investigatePos.z : p.z;
      spd = m.speed; // Kesin oran: 0.90x / 1.10x / 1.50x!
    } else if (m.state === 'INVESTIGATE' && m.investigatePos) {
      tx = m.investigatePos.x;
      tz = m.investigatePos.z;
      spd = m.speed * 0.80;
      if (Math.hypot(tx - m.x, tz - m.z) < 1.2) {
        m.state = 'PATROL';
        m.investigatePos = null;
      }
    } else {
      const wp = CH2_PATROL_WAYPOINTS[m.wpIdx % CH2_PATROL_WAYPOINTS.length];
      tx = wp.x; tz = wp.z;
      spd = m.speed * 0.58;
      if (Math.hypot(tx - m.x, tz - m.z) < 1.35) {
        m.wpIdx = (m.wpIdx + 1) % CH2_PATROL_WAYPOINTS.length;
      }
    }

    const ddx = tx - m.x, ddz = tz - m.z;
    const dd = Math.hypot(ddx, ddz) || 1;
    const step = Math.min(dd, spd * dt);
    const nc = clampSubwayPos(m.x + (ddx / dd) * step, m.z + (ddz / dd) * step, 0.42);
    m.x = nc.x; m.z = nc.z; m.y = nc.y;
    const targetYaw = Math.atan2(ddx, ddz);
    m.yaw += angleDiff(m.yaw, targetYaw) * (1 - Math.exp(-dt * 7.5));
    m.stridePhase += dt * (m.state === 'CHASE' ? 11.2 : (m.state === 'INVESTIGATE' ? 7.6 : 5.4));

    const tension = m.state === 'CHASE'
      ? Math.max(0.28, 1 - distP / 18)
      : (hasLOS ? Math.max(0, 1 - distP / 14) * 0.45 : Math.max(0, 1 - distP / 8) * 0.25);

    // Eğilme gizliliği: eğilen oyuncuyu sadece tam yanında (<1.25m) ve görüş hattı açıkken yakalar!
    const catchDist = p.crouching ? 0.92 : 1.12;
    const canCatchCrouch = !p.crouching || (hasLOS && inFront && distP < 1.05);
    const caught = !p.hidingLocker && m.catchCooldown <= 0 && hasLOS && canCatchCrouch
      && distP < catchDist && Math.abs(p.y - m.y) < 1.25;
    return { dist: distP, tension, caught };
  }

  _updateBubble(dt, vpMat) {
    if (!this.bubble.active || !this.elBubble) {
      this.elBubble?.classList.add('hidden');
      return;
    }
    this.bubble.typeTimer += dt;
    const chars = Math.min(this.bubble.fullText.length, Math.floor(this.bubble.typeTimer * 34));
    if (chars !== this.bubble.shownChars) {
      this.bubble.shownChars = chars;
      if (this.elBubbleText) this.elBubbleText.textContent = this.bubble.fullText.slice(0, chars);
      if (chars - this.bubble.lastBlip >= 3 && chars < this.bubble.fullText.length) {
        this.bubble.lastBlip = chars;
        this.audio.playNpcVoiceBlip();
      }
    } else if (chars >= this.bubble.fullText.length) {
      this.bubble.hideTimer -= dt;
      if (this.bubble.hideTimer <= 0) {
        this.bubble.active = false;
        this.elBubble.classList.add('hidden');
        return;
      }
    }

    // 3D dünya noktasını (Cyberpunk kafasının üstü) ekran pikseline projekte et!
    const wx = this.npc.x, wy = this.npc.y + 1.98, wz = this.npc.z;
    const cx = vpMat[0]*wx + vpMat[4]*wy + vpMat[8]*wz  + vpMat[12];
    const cy = vpMat[1]*wx + vpMat[5]*wy + vpMat[9]*wz  + vpMat[13];
    const cw = vpMat[3]*wx + vpMat[7]*wy + vpMat[11]*wz + vpMat[15];
    const dist = Math.hypot(this.player.x - wx, this.player.z - wz);
    if (cw <= 0.1 || dist > 18) {
      this.elBubble.classList.add('hidden');
      return;
    }
    const nx = (cx / cw) * 0.5 + 0.5;
    const ny = 1 - ((cy / cw) * 0.5 + 0.5);
    const sx = Math.max(120, Math.min(window.innerWidth - 120, nx * window.innerWidth));
    const sy = Math.max(70, Math.min(window.innerHeight - 130, ny * window.innerHeight));
    this.elBubble.style.left = `${sx.toFixed(1)}px`;
    this.elBubble.style.top = `${sy.toFixed(1)}px`;
    this.elBubble.classList.remove('hidden');
  }

  _updateIntro(dt) {
    this.phaseTimer -= dt;
    const elapsed = 4.6 - this.phaseTimer;
    if (!this.introRumblePlayed) {
      this.introRumblePlayed = true;
      this.audio.playTrainRumble(2.8);
    }
    if (elapsed > 2.2 && !this.introCrashPlayed) {
      this.introCrashPlayed = true;
      this.audio.playTrainCrash();
      if (this.elCaption) this.elCaption.textContent = this._t('intro2');
    }
    if (this.phaseTimer <= 0) {
      this.elBars?.classList.add('hidden');
      this.elCaption?.classList.add('hidden');
      this.phase = 'WAKEUP';
      this.phaseTimer = 2.2;
      this.app.audio.playWakeUpBreath?.();
      this.app.ui.el.wakeUp?.classList.remove('hidden');
    }
    this._renderIntroFrame(elapsed);
  }

  _updateWakeup(dt) {
    this.phaseTimer -= dt;
    const p = Math.max(0, Math.min(1, 1 - this.phaseTimer / 2.2));
    this.player.eyeY = 0.38 + (1.68 - 0.38) * (1 - Math.pow(1 - p, 2.2));
    this.player.pitch = -0.26 + 0.22 * p;
    this.player.cameraRoll = 0.32 * (1 - p);
    if (this.app.ui.el.wakeUp) {
      this.app.ui.el.wakeUp.style.opacity = Math.max(0, 1 - Math.pow(p, 1.3)).toFixed(3);
      if (this.app.ui.el.wakeUpText) this.app.ui.el.wakeUpText.textContent = this._t('wakeupTitle');
      if (this.app.ui.el.wakeUpSub) this.app.ui.el.wakeUpSub.textContent = this._t('wakeupSub');
    }
    this._renderSubwayWorld(dt, 0, 0);
    if (this.phaseTimer <= 0) {
      this.player.eyeY = 1.68;
      this.player.cameraRoll = 0;
      this.app.ui.el.wakeUp?.classList.add('hidden');
      this.phase = 'PLAYING';
      this.app.ui.showToast(this._t('wakeupSub'), 3.4);
    }
  }

  _updateFinale(dt) {
    this.phaseTimer += dt;
    const t = this.phaseTimer;
    if (this.finaleMuzzle > 0) this.finaleMuzzle = Math.max(0, this.finaleMuzzle - dt * 5);

    // Beat 1 (0–2.4s): Canavar oyuncuyu köşeye sıkıştırmak üzere koşuyor!
    if (t < 2.4) {
      const p = t / 2.4;
      this.monster.z = -74.5 - p * 12.2;
      this.monster.y = getSubwayFloorY(this.monster.x, this.monster.z);
      this.monster.yaw = Math.PI;
      this.monster.stridePhase += dt * 13;
      this.player.yaw = Math.PI + Math.sin(t * 2) * 0.04;
      this.player.pitch = 0.02;
    } else if (t < 5.0) {
      // Beat 2 (2.4–5.0s): Çıkış kapısı tekmelenerek kırılır + kırmızı/mavi polis flaşları!
      if (!this.finaleBreachPlayed) {
        this.finaleBreachPlayed = true;
        this.audio.playPoliceBreach();
        this.elStrobe?.classList.remove('hidden');
        if (this.elCaption) this.elCaption.textContent = this._t('fin2');
      }
      this.doorSwing = Math.min(1.48, (t - 2.4) * 2.2);
      this.monster.yaw = Math.PI;
      this.player.yaw = Math.PI + Math.sin(t * 2) * 0.03;
    } else if (t < 6.8) {
      // Beat 3 (5.0–6.8s): Canavar polis kapısına döner!
      if (this.elCaption) this.elCaption.textContent = this._t('fin3');
      const p = (t - 5.0) / 1.8;
      this.monster.yaw = Math.PI + Math.PI * Math.min(1, p * 2.2);
    } else if (t < 8.6) {
      // Beat 4 (6.8–8.6s): Canavar tekrar oyuncuya döner -> Cyberpunk Colt Python ile kafasına ateş eder!
      if (this.elCaption) this.elCaption.textContent = this._t('fin4');
      const p = (t - 6.8) / 1.8;
      this.monster.yaw = Math.PI;
      this.npc.x = 3.2 - Math.min(1, p * 2) * 0.55;
      this.npc.z = -88.2 - Math.min(1, p * 2) * 0.6;
      this.npc.y = getSubwayFloorY(this.npc.x, this.npc.z);
      this.npc.yaw = Math.atan2(this.monster.x - this.npc.x, this.monster.z - this.npc.z);
      this.npc.pistolRaised = true;
      if (t >= 7.65 && !this.finaleShotPlayed) {
        this.finaleShotPlayed = true;
        this.finaleMuzzle = 1.0;
        this.audio.playHeadshot();
      }
    } else if (t < 11.4) {
      // Beat 5 (8.6–11.4s): Canavar hareketsiz yere yıkılır, kamera geri çekilir!
      if (this.elCaption) this.elCaption.textContent = this._t('fin5');
      this.monster.collapse = Math.min(1.0, (t - 8.6) / 1.15);
    } else {
      this._finishChapter2();
      return;
    }

    const shake = t >= 7.65 && t < 8.1 ? 0.35 : (t >= 2.4 && t < 3.0 ? 0.42 : 0.04);
    const strobe = t >= 2.4 ? t : 0;
    if (this.elStrobe && t >= 2.4) {
      const red = Math.sin(t * 16) > 0;
      this.elStrobe.style.background = red
        ? 'radial-gradient(circle at 50% 15%, rgba(255,36,48,0.34), transparent 65%)'
        : 'radial-gradient(circle at 50% 15%, rgba(45,120,255,0.34), transparent 65%)';
    }
    this._renderSubwayWorld(dt, shake, strobe, t >= 8.6 ? (t - 8.6) / 2.8 : 0, t < 8.6 ? 0.65 : 0.2);
  }

  _finishChapter2() {
    this.phase = 'COMPLETE';
    this._hideOverlays();
    this.app.unlockAchievement?.('ch2');
    const mins = Math.floor(this.runTime / 60);
    const secs = Math.floor(this.runTime % 60);
    const diffKey = this.app.difficulty === 'easy' ? 'KOLAY (0.90×)' : this.app.difficulty === 'hard' ? 'ZOR (1.50×)' : 'ORTA (1.10×)';
    if (this.elCompleteStats) {
      this.elCompleteStats.innerHTML = '';
      [
        [this._t('statTime'), `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`],
        [this._t('statDiff'), diffKey],
        [this._t('statBell'), String(this.bellRings)],
        [this._t('statCaught'), String(this.caughtCount)],
      ].forEach(([k, v]) => {
        const row = document.createElement('div');
        row.className = 'stat-row';
        const sk = document.createElement('span'); sk.textContent = k;
        const sv = document.createElement('strong'); sv.textContent = v;
        row.appendChild(sk); row.appendChild(sv);
        this.elCompleteStats.appendChild(row);
      });
    }
    this.elComplete?.classList.remove('hidden');
  }

  update(dt, paused = false) {
    this.time += dt;
    if (this.phase === 'LOADING' || this.phase === 'IDLE' || this.phase === 'COMPLETE') return;
    if (paused) {
      this._renderSubwayWorld(0, 0, 0);
      return;
    }
    if (this.phase === 'INTRO') { this._updateIntro(dt); return; }
    if (this.phase === 'WAKEUP') { this._updateWakeup(dt); return; }
    if (this.phase === 'FINALE') { this._updateFinale(dt); return; }

    // PLAYING
    this.runTime += dt;
    this._updatePlayer(dt);
    const ai = this._updateMonster(dt);
    if (ai.caught) {
      this.caughtCount += 1;
      this.app.audio.playJumpscareScream?.();
      this.monster.catchCooldown = 3.5;
      this.monster.x = CH2_CONFIG.monsterStart.x;
      this.monster.z = CH2_CONFIG.monsterStart.z;
      this.monster.y = getSubwayFloorY(this.monster.x, this.monster.z);
      this.monster.state = 'PATROL';
      this.monster.investigatePos = null;
      this.player.x = CH2_CONFIG.playerStart.x;
      this.player.z = CH2_CONFIG.playerStart.z;
      this.player.y = 0;
      this.app.ui.showToast(this._t('caughtToast'), 3.2);
    }

    this.nearest = this._findNearest();
    this._renderSubwayWorld(dt, ai.tension > 0.5 ? ai.tension * 0.14 : 0, 0, 0, ai.tension);
    this._updateBubble(dt, this.vpMat);

    // ZİL & POLİSİ ARA butonları
    if (this.elBellBtn) {
      this.elBellBtn.classList.toggle('hidden', !this.hasBell || Boolean(this.player.hidingLocker));
      if (this.elBellCd) {
        this.elBellCd.textContent = this.bellCooldown > 0.05 ? `${Math.ceil(this.bellCooldown)}s` : '';
      }
      this.elBellBtn.classList.toggle('cooling', this.bellCooldown > 0.05);
    }
    if (this.elCallBtn) {
      const ready = this.hasPhone && this.getBatteriesCount() >= 2 && !this.player.hidingLocker;
      this.elCallBtn.classList.toggle('hidden', !ready);
    }

    // Minimalist HUD güncelleme
    this.app.ui.updateHud(dt, {
      zone: this.getZoneLabel(),
      lives: 3,
      items: this.getBatteriesCount(),
      hasCard: false,
      hasPistol: false, // Bölüm 2'de oyuncunun elinde silah YOK!
      ammo: 0,
      medCount: 0,
      frozenRemaining: this.monster.state === 'FROZEN' ? this.monster.frozenTimer : 0,
      phases: this.hasPhone ? 1 : 0,
      notes: 0,
      objective: this.getObjectiveText(),
      fps: this.app.currentFps,
      stamina: this.player.stamina,
      exhausted: this.player.exhausted,
      battery: this.player.battery,
      noiseRadius: this.player.noiseRadius,
      awareness: this.monster.state === 'CHASE' ? 100 : 0,
      stalkerState: this.monster.state === 'FROZEN' ? 'FROZEN' : this.monster.state,
      dangerClose: ai.dist < 6.0 && this.monster.state !== 'FROZEN',
      isBehind: false,
      stealthHidden: Boolean(this.player.hidingLocker),
      tension: ai.tension,
      lateral: 0,
      alarmActive: false,
      flashlightOn: this.player.flashlightOn,
      crouching: this.player.crouching,
      sprintToggled: this.player.sprinting,
      sprinting: this.player.sprinting && this.player.moving,
      moving: this.player.moving,
      hidingType: this.player.hidingLocker ? 'locker' : null,
      nearest: this.nearest,
      minimap: null,
    });
  }

  _renderIntroFrame(elapsed) {
    const s = this.scene;
    const gl = s.gl;
    if (!gl) return;
    const crash = elapsed > 2.2 ? Math.max(0, 1 - (elapsed - 2.2) / 1.4) : 0;
    const blackout = elapsed > 2.95 ? Math.min(1, (elapsed - 2.95) / 0.85) : 0;
    const flick = elapsed < 2.2 ? (Math.sin(elapsed * 22) > -0.45 ? 1 : 0.25) : Math.max(0, (Math.sin(elapsed * 45) > 0.2 ? 0.8 : 0.05) * crash);
    gl.viewport(0, 0, s.canvas.width, s.canvas.height);
    gl.clearColor(0.02 + flick * 0.03, 0.03 + flick * 0.04, 0.04 + flick * 0.05, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (blackout > 0.92) return;

    const sx = (Math.sin(elapsed * 37) * 0.02 + crash * Math.sin(elapsed * 65) * 0.22);
    const sy = (Math.cos(elapsed * 31) * 0.015 + crash * Math.cos(elapsed * 58) * 0.18);
    mat4LookAt(s.viewMat, sx, 1.55 + sy, 0, sx * 0.5, 1.45, -10, crash * 0.35, 1, 0);

    gl.useProgram(s.mainProg.prog);
    const mp = s.mainProg;
    gl.uniformMatrix4fv(mp.uProj, false, s.projMat);
    gl.uniformMatrix4fv(mp.uView, false, s.viewMat);
    gl.uniform3f(mp.uCamPos, sx, 1.55, 0);
    gl.uniform1f(mp.uExposure, 1.1 * (1 - blackout) * (0.4 + flick * 0.8));
    gl.uniform1f(mp.uAmbientMult, 0.95);
    gl.uniform1f(mp.uFogDensity, 0.05);
    gl.uniform3f(mp.uFogColor, 0.03, 0.04, 0.06);
    gl.uniform3f(mp.uAmbSky, 0.25, 0.32, 0.38);
    gl.uniform3f(mp.uAmbGround, 0.10, 0.11, 0.14);
    gl.uniform1f(mp.uFlashIntensity, 0.0);
    gl.uniform1f(mp.uHasBump, 0.0);
    if (mp.uTime) gl.uniform1f(mp.uTime, elapsed);
    if (mp.uTension) gl.uniform1f(mp.uTension, 0.35 + crash * 0.55);
    if (mp.uRoughness) gl.uniform1f(mp.uRoughness, -1.0);
    if (mp.uMetallic) gl.uniform1f(mp.uMetallic, 0.25);

    // Hareket eden vagon içi tüp & geçen ışık şeritleri
    s._drawMesh(s.meshBox, 0, 0.0, -5, 0, 0, 3.2, 0.15, 14, s.tex.metal, [0.16, 0.18, 0.20]);
    s._drawMesh(s.meshBox, 0, 2.8, -5, 0, 0, 3.2, 0.15, 14, s.tex.metal, [0.18, 0.20, 0.23]);
    s._drawMesh(s.meshBox, -1.6, 1.4, -5, 0, 0, 0.16, 2.8, 14, s.tex.metal, [0.22, 0.25, 0.28]);
    s._drawMesh(s.meshBox, 1.6, 1.4, -5, 0, 0, 0.16, 2.8, 14, s.tex.metal, [0.22, 0.25, 0.28]);
    const scroll = (elapsed * 22) % 4.0;
    for (let i = 0; i < 4; i++) {
      const lz = -i * 4.0 + scroll - 2.0;
      s._drawMesh(s.meshBox, 0, 2.7, lz, 0, 0, 1.4, 0.06, 0.22, s.tex.white, [0.9, 0.95, 1], [1.6 * flick, 1.8 * flick, 2.0 * flick]);
      s._drawMesh(s.meshBox, -1.5, 1.5, lz - 1.5, 0, 0, 0.06, 0.9, 1.2, s.tex.white, [0.95, 0.72, 0.35], [1.2 * flick, 0.8 * flick, 0.2 * flick]);
      s._drawMesh(s.meshBox, 1.5, 1.5, lz - 1.5, 0, 0, 0.06, 0.9, 1.2, s.tex.white, [0.95, 0.72, 0.35], [1.2 * flick, 0.8 * flick, 0.2 * flick]);
    }
  }

  _drawSceneModel(model, x, y, z, yaw, pitch, roll, sx, sy, sz, tint = [1,1,1], em = [0,0,0], rim = 0, rimCol = [0,0,0]) {
    if (!model || !model.parts) return;
    const gl = this.scene.gl;
    const p = this.scene.mainProg;
    this.scene._clearBump?.();
    mat4TRS(this.tmpMat, x, y, z, yaw, pitch, roll, sx, sy, sz);
    gl.uniformMatrix4fv(p.uModel, false, this.tmpMat);
    gl.uniform3f(p.uEmissive, em[0], em[1], em[2]);
    gl.uniform1f(p.uAlpha, 1.0);
    gl.uniform1f(p.uSkipGrime, 1.0);
    gl.uniform1f(p.uRimStrength, rim);
    gl.uniform3f(p.uRimColor, rimCol[0], rimCol[1], rimCol[2]);

    for (let i = 0; i < model.parts.length; i++) {
      const part = model.parts[i];
      if (part.doubleSided) gl.disable(gl.CULL_FACE);
      gl.bindBuffer(gl.ARRAY_BUFFER, part.posBuf);
      gl.enableVertexAttribArray(p.aPos);
      gl.vertexAttribPointer(p.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, part.normBuf);
      gl.enableVertexAttribArray(p.aNorm);
      gl.vertexAttribPointer(p.aNorm, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, part.uvBuf);
      gl.enableVertexAttribArray(p.aUv);
      gl.vertexAttribPointer(p.aUv, 2, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.idxBuf);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, part.tex || this.scene.tex.white);
      gl.uniform1i(p.uTex, 0);
      gl.uniform3f(p.uTint, part.color[0]*tint[0], part.color[1]*tint[1], part.color[2]*tint[2]);
      if (p.uRoughness) gl.uniform1f(p.uRoughness, part.roughness !== undefined ? part.roughness : 0.65);
      if (p.uMetallic) gl.uniform1f(p.uMetallic, part.metallic !== undefined ? part.metallic : 0.0);
      gl.drawElements(gl.TRIANGLES, part.count, part.indexType, 0);
      if (part.doubleSided) gl.enable(gl.CULL_FACE);
    }
    gl.uniform1f(p.uSkipGrime, 0.0);
    if (p.uRoughness) gl.uniform1f(p.uRoughness, -1.0);
    if (p.uMetallic) gl.uniform1f(p.uMetallic, 0.0);
  }

  _drawBattery(x, y, z) {
    const s = this.scene;
    const hover = Math.sin(this.time * 3.0) * 0.025;
    const rot = this.time * 1.2;
    const pulse = 0.65 + 0.35 * Math.sin(this.time * 4.5);
    // Doğrudan pil üzerinde hafif parıltı (yerde/bankta mavi halka yok!)
    s._drawMesh(s.meshCyl, x, y + 0.14 + hover, z, rot, 0.22, 0.105, 0.23, 0.105, s.tex.metal, [0.16, 0.22, 0.26], [0.06, 0.18, 0.14]);
    s._drawMesh(s.meshCyl, x, y + 0.215 + hover, z, rot, 0.22, 0.112, 0.065, 0.112, s.tex.metal, [0.92, 0.62, 0.22], [0.42, 0.24, 0.06]);
    s._drawMesh(s.meshCyl, x, y + 0.13 + hover, z, rot, 0.22, 0.114, 0.055, 0.114, s.tex.white, [0.25, 1.0, 0.78], [0.55 * pulse, 1.65 * pulse, 1.25 * pulse]);
    s._drawMesh(s.meshCyl, x, y + 0.26 + hover, z, rot, 0.22, 0.048, 0.030, 0.048, s.tex.metal, [0.92, 0.94, 0.96]);
  }

  _drawExitDoor(policeStrobe) {
    const s = this.scene;
    const d = CH2_CONFIG.exitDoor;
    const swing = this.doorSwing;
    // Çelik kasa
    s._drawMesh(s.meshBox, d.x - 1.25, d.y + 1.2, d.z, 0, 0, 0.22, 2.4, 0.28, s.tex.metal, [0.26, 0.28, 0.30]);
    s._drawMesh(s.meshBox, d.x + 1.25, d.y + 1.2, d.z, 0, 0, 0.22, 2.4, 0.28, s.tex.metal, [0.26, 0.28, 0.30]);
    s._drawMesh(s.meshBox, d.x, d.y + 2.45, d.z, 0, 0, 2.7, 0.22, 0.30, s.tex.metal, [0.24, 0.26, 0.28]);
    // Çift çelik kapı kanadı (polis baskınında kırılıp açılır!)
    s._drawMesh(s.meshBox, d.x - 0.56 - Math.sin(swing) * 0.45, d.y + 1.15, d.z + Math.sin(swing) * 0.52, -swing, 0, 1.08, 2.28, 0.12, s.tex.metal, [0.30, 0.34, 0.36]);
    s._drawMesh(s.meshBox, d.x + 0.56 + Math.sin(swing) * 0.45, d.y + 1.15, d.z + Math.sin(swing) * 0.52, swing, 0, 1.08, 2.28, 0.12, s.tex.metal, [0.30, 0.34, 0.36]);
    // Üst ÇIKIŞ ışığı
    const ready = this.hasPhone && this.getBatteriesCount() >= 2;
    const redCol = ready ? [0.2, 1.0, 0.55] : [1.0, 0.22, 0.18];
    const em = ready ? [0.4, 1.8, 0.9] : [1.8, 0.25, 0.2];
    s._drawMesh(s.meshBox, d.x, d.y + 2.76, d.z + 0.18, 0, 0, 1.05, 0.30, 0.10, s.tex.white, redCol, em);

    // Polis baskını sırasında kapıdan giren taktik polis silüetleri!
    if (policeStrobe > 0) {
      const red = Math.sin(policeStrobe * 16) > 0;
      const rush = Math.min(4.2, (policeStrobe - 2.4) * 2.2);
      const offsets = [-0.65, 0.0, 0.65];
      for (let i = 0; i < offsets.length; i++) {
        const px = d.x + offsets[i];
        const pz = d.z + 0.5 + rush + (i === 1 ? 0.4 : 0);
        const rim = red ? [1.0, 0.2, 0.25] : [0.25, 0.55, 1.0];
        s._drawMesh(s.meshCyl, px, d.y + 0.92, pz, 0, 0, 0.44, 1.15, 0.32, s.tex.metal, [0.08, 0.10, 0.15], [0, 0, 0], 1, 0.65, rim);
        s._drawMesh(s.meshSphere, px, d.y + 1.66, pz, 0, 0, 0.28, 0.28, 0.28, s.tex.metal, [0.10, 0.12, 0.16], [0, 0, 0], 1, 0.65, rim);
        s._drawMesh(s.meshSphere, px + 0.14, d.y + 1.28, pz + 0.28, 0, 0, 0.12, 0.12, 0.12, s.tex.white, [1, 1, 0.9], [2.4, 2.2, 1.8]);
      }
    }
  }

  _drawRenderHands(camX, camY, camZ, viewYaw, viewPitch, fx, fz, rX, rZ) {
    // Bölüm 2'de EL FENERİ ve sol el tamamen kaldırıldı!
    // Sadece çıngıraklı sarı zil alındığında Franklin sağ eli görünür ve çalarken sallanır.
    if (!this.hasBell) return;
    const s = this.scene;
    const p = this.player;
    const armTint = [1.0, 0.96, 0.92];
    const armRim = [0.78, 0.84, 0.88];
    const swX = p.swayX * 0.024, swY = p.swayY * 0.020;

    const sw = this.bellSwingTimer > 0 ? Math.sin(this.bellSwingTimer * 30) * 0.55 * Math.min(1, this.bellSwingTimer * 1.4) : 0;
    const gx = camX + fx * 0.44 + rX * (0.23 + swX + sw * 0.06);
    const gy = camY - 0.20 + p.bobY * 0.45 + (this.bellSwingTimer > 0 ? 0.08 : 0) + swY;
    const gz = camZ + fz * 0.44 + rZ * (0.23 + swX + sw * 0.06);
    const gYaw = viewYaw - 0.08 + sw * 0.35;
    const gPitch = viewPitch + 0.06 + (this.bellSwingTimer > 0 ? 0.22 : 0);
    if (s.models.franklinArmR) {
      s._drawGlbModel(s.models.franklinArmR, gx, gy, gz, gYaw, gPitch, 1.0, 1.0, 1.0, armTint, [0.02, 0.02, 0.02], 1.0, 0.22, armRim);
    }
    if (this.models?.bell) {
      const [bx, by, bz] = trsPoint(gx, gy, gz, gYaw, gPitch, -0.01, 0.03, -0.10);
      this._drawSceneModel(this.models.bell, bx, by, bz, gYaw, gPitch, sw * 1.15, 0.92, 0.92, 0.92, [1.08, 1.02, 0.82], this.bellSwingTimer > 0 ? [0.45, 0.35, 0.05] : [0, 0, 0], 0.35, [1.0, 0.88, 0.35]);
    }
  }

  _renderSubwayWorld(dt, shake = 0, policeStrobe = 0, pullback = 0, tension = 0) {
    const s = this.scene;
    const gl = s?.gl;
    if (!gl || !this.models) return;

    const p = this.player;
    const shX = shake > 0 ? (Math.random() - 0.5) * shake * 0.24 : 0;
    const shY = shake > 0 ? (Math.random() - 0.5) * shake * 0.18 : 0;
    const viewYaw = p.yaw + (pullback > 0 ? 0.35 * pullback : 0);
    const viewPitch = p.pitch - (pullback > 0 ? 0.22 * pullback : 0);
    const fx = -Math.sin(viewYaw), fz = -Math.cos(viewYaw);
    const rX = Math.cos(viewYaw), rZ = -Math.sin(viewYaw);
    const camX = p.x + p.bobX + shX - fx * (pullback * 4.2);
    const camY = p.y + p.eyeY + p.bobY + shY + pullback * 1.9;
    const camZ = p.z + shX - fz * (pullback * 4.2);

    const cw = Math.max(1, s.canvas.width), ch = Math.max(1, s.canvas.height);
    if (cw !== this.lastProjW || ch !== this.lastProjH) {
      this.lastProjW = cw;
      this.lastProjH = ch;
      // Yüksek near (0.16) ile z-fighting (siyah-beyaz kare titremesi) önlenir, far (140) ile tüm concourse görünür!
      mat4Perspective(this.ch2ProjMat, ((s.currentFov || 66) * Math.PI) / 180, cw / ch, 0.16, 140.0);
    }

    mat4LookAt(s.viewMat, camX, camY, camZ, camX + fx * Math.cos(viewPitch), camY + Math.sin(viewPitch), camZ + fz * Math.cos(viewPitch), Math.sin(p.cameraRoll), Math.cos(p.cameraRoll), 0);
    mat4Mul(this.vpMat, this.ch2ProjMat, s.viewMat);

    gl.viewport(0, 0, cw, ch);
    gl.clearColor(0.020, 0.028, 0.038, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);

    const bright = s.brightness || 1.12;
    const exposure = 1.04 * bright;
    const maxCarDist = (this.app.quality === 'low') ? 34 : (this.app.quality === 'medium' ? 54 : 110);

    // 1) Backrooms_Subway_Sketchfab-v2.glb (fener yok; vagon içleri aydınlık, peron loş-net + polygonOffset z-fighting koruması)
    const up = this.unlitProg;
    if (up && this.models.metro) {
      gl.useProgram(up.prog);
      gl.uniformMatrix4fv(up.uProj, false, this.ch2ProjMat);
      gl.uniformMatrix4fv(up.uView, false, s.viewMat);
      gl.uniformMatrix4fv(up.uModel, false, this.idMat);
      gl.uniform3f(up.uCamPos, camX, camY, camZ);
      gl.uniform1f(up.uExposure, exposure);
      gl.uniform1f(up.uFogDensity, 0.0115);
      gl.uniform3f(up.uFogColor, 0.024, 0.032, 0.044);
      gl.uniform1f(up.uPoliceStrobe, policeStrobe);
      if (up.uTime) gl.uniform1f(up.uTime, this.time);
      if (up.uTension) gl.uniform1f(up.uTension, this.app.quality === 'low' ? 0.0 : Math.max(0, Math.min(1, tension)));

      gl.enable(gl.POLYGON_OFFSET_FILL);
      const parts = this.models.metro.parts;
      gl.enableVertexAttribArray(up.aPos);
      gl.enableVertexAttribArray(up.aUv);
      for (let i = 0; i < parts.length; i++) {
        const part = parts[i];
        const mx = (part.min[0] + part.max[0]) * 0.5;
        const mz = (part.min[2] + part.max[2]) * 0.5;
        const rad = Math.hypot(part.max[0] - part.min[0], part.max[2] - part.min[2]) * 0.5 + 3.5;
        const dz = mz - camZ, dx = mx - camX;
        const d2 = dx * dx + dz * dz;
        if (part.name && part.name.startsWith('Train_') && d2 > (maxCarDist + rad) * (maxCarDist + rad)) continue;
        if (d2 > rad * rad) {
          const fwdDot = dx * fx + dz * fz;
          if (fwdDot < -rad) continue;
        }
        // Çakışan zemin/ray/yapı katmanlarında z-fighting'i tamamen kes!
        if (/Track and tunnel/i.test(part.name)) gl.polygonOffset(2.5, 2.5);
        else if (/Platform structure/i.test(part.name)) gl.polygonOffset(1.0, 1.0);
        else if (/Station furniture/i.test(part.name)) gl.polygonOffset(-0.6, -0.6);
        else gl.polygonOffset(0.0, 0.0);

        if (part.doubleSided) gl.disable(gl.CULL_FACE);
        gl.bindBuffer(gl.ARRAY_BUFFER, part.posBuf);
        gl.vertexAttribPointer(up.aPos, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, part.uvBuf);
        gl.vertexAttribPointer(up.aUv, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, part.idxBuf);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, part.tex || s.tex.white);
        gl.uniform1i(up.uTex, 0);
        gl.uniform3f(up.uTint, part.color[0], part.color[1], part.color[2]);
        gl.drawElements(gl.TRIANGLES, part.count, part.indexType, 0);
        if (part.doubleSided) gl.enable(gl.CULL_FACE);
      }
      gl.disable(gl.POLYGON_OFFSET_FILL);
      gl.disableVertexAttribArray(up.aUv);
    }

    // 2) Dinamik 3D objeler & karakterler (mainProg — önceden ayrılmış light buffer, sıfır GC!)
    const mp = s.mainProg;
    gl.useProgram(mp.prog);
    gl.uniformMatrix4fv(mp.uProj, false, this.ch2ProjMat);
    gl.uniformMatrix4fv(mp.uView, false, s.viewMat);
    gl.uniform3f(mp.uCamPos, camX, camY, camZ);
    gl.uniform1f(mp.uFlashIntensity, 0.0);
    gl.uniform1f(mp.uExposure, 1.18 * bright);
    gl.uniform1f(mp.uAmbientMult, 1.24 * bright);
    gl.uniform1f(mp.uFogDensity, 0.0125);
    gl.uniform3f(mp.uFogColor, 0.024, 0.032, 0.044);
    gl.uniform3f(mp.uAmbSky, 0.42, 0.48, 0.56);
    gl.uniform3f(mp.uAmbGround, 0.22, 0.24, 0.28);
    gl.uniform1f(mp.uSpecStrength, 0.45);
    gl.uniform1f(mp.uHasBump, 0.0);
    if (mp.uRoughness) gl.uniform1f(mp.uRoughness, -1.0);
    if (mp.uMetallic) gl.uniform1f(mp.uMetallic, 0.0);
    if (mp.uTime) gl.uniform1f(mp.uTime, this.time);
    if (mp.uTension) gl.uniform1f(mp.uTension, this.app.quality === 'low' ? 0.0 : Math.max(0, Math.min(1, tension)) * 0.85);

    const lp = this.lightPosBuf;
    lp[0] = this.npc.x; lp[1] = this.npc.y + 1.85; lp[2] = this.npc.z;
    lp[3] = this.spawns.battery1.x; lp[4] = this.spawns.battery1.y + 0.65; lp[5] = this.spawns.battery1.z;
    lp[6] = CH2_CONFIG.exitDoor.x; lp[7] = CH2_CONFIG.exitDoor.y + 2.4; lp[8] = CH2_CONFIG.exitDoor.z + 1.2;
    lp[9] = this.monster.x; lp[10] = this.monster.y + 1.6; lp[11] = this.monster.z;
    gl.uniform3fv(mp.uLightPos, lp);

    const lc = this.lightColBuf;
    const stRed = policeStrobe > 0 && Math.sin(policeStrobe * 16) > 0;
    lc[0] = 0.48; lc[1] = 0.92; lc[2] = 1.0;
    lc[3] = 0.25; lc[4] = 0.98; lc[5] = 0.78;
    lc[6] = policeStrobe > 0 ? (stRed ? 2.4 : 0.3) : 1.0;
    lc[7] = policeStrobe > 0 ? 0.2 : 0.28;
    lc[8] = policeStrobe > 0 ? (stRed ? 0.3 : 2.4) : 0.28;
    lc[9] = this.monster.state === 'FROZEN' ? 0.35 : 0.78;
    lc[10] = this.monster.state === 'FROZEN' ? 0.95 : 0.20;
    lc[11] = this.monster.state === 'FROZEN' ? 1.0 : 0.20;
    gl.uniform3fv(mp.uLightColor, lc);

    // Çıkış kapısı & polisler
    this._drawExitDoor(policeStrobe);

    // Gizlenme dolapları (banklar arasındaki boşluklarda, duvara sıfır)
    for (const l of CH2_LOCKERS) {
      if (s.models.propCabinet) {
        s._drawGlbModel(s.models.propCabinet, l.x + 0.14, getSubwayFloorY(l.x, l.z), l.z, -Math.PI * 0.5, 0, 0.88, 1.0, 0.84, [0.78, 0.82, 0.86]);
      } else {
        s._drawMesh(s.meshBox, l.x + 0.14, getSubwayFloorY(l.x, l.z) + 1.05, l.z, 0, 0, 0.54, 2.1, 0.84, s.tex.metal, [0.24, 0.32, 0.34]);
      }
    }

    // Eşyalar doğrudan bank/koltuk üstünde durur (yerde garip mavi halka yok!)
    if (!this.hasPhone && this.models.phone) {
      const sp = this.spawns.phone;
      this._drawSceneModel(
        this.models.phone,
        sp.x, sp.y + 0.02 + Math.sin(this.time * 2.8) * 0.015, sp.z,
        this.time * 0.9, 0.08, 0,
        1.15, 1.15, 1.15,
        [1.22, 1.24, 1.28], [0.16, 0.28, 0.42], 0.45, [0.45, 0.82, 1.0]
      );
    }
    if (!this.hasBattery1) {
      this._drawBattery(this.spawns.battery1.x, this.spawns.battery1.y, this.spawns.battery1.z);
    }
    if (!this.hasBell && this.models.bell) {
      const sp = this.spawns.bell;
      this._drawSceneModel(
        this.models.bell,
        sp.x, sp.y + 0.02 + Math.sin(this.time * 3.1) * 0.018, sp.z,
        this.time * 1.1, 0, Math.sin(this.time * 4.2) * 0.08,
        1.22, 1.22, 1.22,
        [1.2, 1.08, 0.78], [0.24, 0.18, 0.04], 0.42, [1.0, 0.86, 0.32]
      );
    }
    // Kayıp yavru köpek (Object_7 düzeltildi — artık %100 görünür!)
    if (this.models.dog) {
      const dg = this.dog;
      const breath = 1.0 + Math.sin(this.time * 4.2) * 0.04;
      const wag = Math.sin(this.time * 7.5) * 0.05;
      this._drawSceneModel(
        this.models.dog,
        dg.x, dg.y + dg.hop, dg.z,
        dg.yaw + wag, 0, 0,
        1.12, 1.12 * breath, 1.12,
        [1.14, 1.08, 1.02], [0.08, 0.06, 0.04], 0.52, [1.0, 0.88, 0.58]
      );
    }

    // Zil ses dalgası halkası
    if (this.bellWaveTimer > 0) {
      const pW = 1 - this.bellWaveTimer / 1.2;
      const rad = 0.6 + pW * 24.0;
      const al = Math.max(0, (1 - pW) * 0.42);
      s._drawMesh(s.meshCyl, this.bellWavePos.x, this.bellWavePos.y, this.bellWavePos.z, 0, 0, rad * 2, 0.06, rad * 2, s.tex.white, [1.0, 0.88, 0.32], [1.4, 1.1, 0.25], al);
    }

    // Cyberpunk karakteri (dik, çift yüzlü, neon kenar ışıklı + finalde Colt Python!)
    if (this.models.cyberpunk) {
      const c = this.npc;
      const breathe = 1.0 + Math.sin(this.time * 2.1) * 0.022;
      const sway = Math.sin(this.time * 1.1) * 0.03;
      this._drawSceneModel(
        this.models.cyberpunk,
        c.x, c.y, c.z,
        c.yaw + sway, 0, 0,
        1.0, breathe, 1.0,
        [1.15, 1.15, 1.20], [0.06, 0.12, 0.16], 0.62, [0.24, 0.94, 1.0]
      );
      if (c.pistolRaised && s.models.pistol) {
        const [gx, gy, gz] = trsPoint(c.x, c.y + 1.32, c.z, c.yaw, 0, 0.24, 0.0, 0.48);
        s._drawGlbModel(s.models.pistol, gx, gy, gz, c.yaw + Math.PI, 0, 1.05, 1.05, 1.05, [1.15, 1.15, 1.15], [0.1, 0.1, 0.1]);
        if (this.finaleMuzzle > 0.05) {
          s._drawMesh(s.meshSphere, gx + Math.sin(c.yaw) * 0.36, gy + 0.04, gz + Math.cos(c.yaw) * 0.36, 0, 0, 0.34, 0.34, 0.34, s.tex.white, [1, 0.9, 0.45], [3.5, 2.4, 0.8]);
        }
      }
    }

    // Canavar (Korkukarakteri2.bolum.glb — T-pose kırıldı: dinamik eğilme, omuz salınımı, tik/seğirme!)
    if (this.models.monster) {
      const m = this.monster;
      const isFrozen = m.state === 'FROZEN';
      const isChase = m.state === 'CHASE';
      const isDown = m.collapse > 0.1;
      const vibX = isFrozen ? Math.sin(this.time * 68) * 0.055 : 0;
      const vibZ = isFrozen ? Math.cos(this.time * 62) * 0.055 : 0;
      const bob = (isFrozen || isDown) ? 0 : Math.abs(Math.sin(m.stridePhase)) * (isChase ? 0.12 : 0.075);
      const lean = (isFrozen || isDown) ? (isFrozen ? 0.08 : 0) : (isChase ? 0.24 + Math.sin(m.stridePhase * 2) * 0.05 : 0.11 + Math.sin(m.stridePhase) * 0.03);
      const swayRoll = (isFrozen || isDown) ? 0 : Math.sin(m.stridePhase) * (isChase ? 0.14 : 0.08);
      const twitchYaw = (isFrozen || isDown) ? 0 : Math.pow(Math.max(0, Math.sin(this.time * 6.3)), 10) * 0.22 * (Math.sin(this.time * 19) > 0 ? 1 : -1);
      const roll = isDown ? m.collapse * 1.48 : swayRoll;
      const stretchY = (isFrozen || isDown) ? 1.0 : (1.0 + Math.sin(m.stridePhase * 2) * (isChase ? 0.035 : 0.02));
      const mY = m.y + bob - m.collapse * 0.05;
      const tint = isFrozen ? [0.68, 0.92, 1.12] : [1.08, 1.00, 1.00];
      const em = isFrozen ? [0.14, 0.38, 0.52] : [0.09, 0.02, 0.02];
      const rim = isFrozen ? 0.85 : 0.62;
      const rimCol = isFrozen ? [0.35, 0.95, 1.0] : [0.95, 0.20, 0.24];
      this._drawSceneModel(this.models.monster, m.x + vibX, mY, m.z + vibZ, m.yaw + twitchYaw, lean, roll, 1.0, stretchY, 1.0, tint, em, rim, rimCol);
    }

    // Birinci şahıs sağ el (sadece zil alındığında!)
    if (this.phase === 'PLAYING' || this.phase === 'WAKEUP') {
      this._drawRenderHands(camX, camY, camZ, viewYaw, viewPitch, fx, fz, rX, rZ);
    }
  }
}
