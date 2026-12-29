/**
 * SON VARDİYA: KARA KORİDOR
 * scene.js — Pürüzsüz (Non-Boxy) Gerçekçi Hastane Koridoru 3D Motoru
 * - Smooth vertex normal silindir/küre/lathe/kavisli saç/pileli elbise mesh'leri
 * - Gelişmiş GLSL shader: hemisphere ambient, height AO, rim light, ıslak zemin yansıma, ACES toneMap
 * - Fener kapalıyken yumuşak klinik ortam ışığı (artık zifiri karanlık değil!)
 * - Normal boyutlu (1.28m x 2.38m) hastane kapıları + kalın duvar pervazları
 * - Gerçekçi 3D hastane yatağı (+serum askısı) ve panjurlu metal dolaplar (saklanma noktaları)
 * - İnsan siluetli, eklemli kollu, kavisli yüz maskeli korku kadını & kristal buz kafesi
 * - Gerçekçi PVC erişim kartı, deri ciltli kitaplar, detaylı tabanca/silindirik sigorta/anahtar
 */

import { DOOR_HALF, DOOR_WALL_THICK, DOOR_WIDTH } from './puzzles.js';
import { loadGlbModel } from './glb_loader.js';

export const CELL_SIZE = 3.5;
export const WALL_HEIGHT = 3.45;

export const WORLD_MAP = [
  //0  1  2  3  4  5  6  7  8  9 10 11 12 13 14 15 16 17 18 19 20 21 22 23 24
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], // 0
  [1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1], // 1  Hasta101(1-3) | Güv102(6-8) | Arşiv103(11-15) | Radyoloji104(18-23)
  [1, 0, 0, 0, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1], // 2
  [1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1], // 3  Doors(x): 2, 7, 12, 19, 22
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1], // 4  Kuzey Ana Koridor
  [1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1], // 5  Door(x): 12 (Atrium N)
  [1, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 1], // 6  Morg201(3-6) | Atrium202(10-14) | Amel203(18-21)
  [1, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 1], // 7
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 1], // 8  Doors(z): 2, 7, 17, 22
  [1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1], // 9  Door(x): 12 (Atrium S)
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1], // 10 Orta Ana Koridor
  [1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1], // 11
  [1, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 1], // 12 Eczane301(3-6) | YB302(10-14) | Trafo303(18-21)
  [1, 0, 1, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 1, 0, 0, 0, 0, 1, 0, 1], // 13
  [1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 0, 1], // 14 Doors(x): 4, 12, 20
  [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1], // 15 Güney Ana Koridor
  [1, 1, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 0, 1, 1], // 16 Doors(x): 2, 12, 19, 22
  [1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 0, 0, 1], // 17 Depo401(1-5) | Lab402(7-15) | Tahliye403(18-23)
  [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], // 18
];

export const ZONE_LABELS = [
  { name: 'Hasta Odası 101', minX: 0.5, maxX: 4.0, minZ: 0.5, maxZ: 3.1 },
  { name: 'Güvenlik 102', minX: 5.5, maxX: 9.0, minZ: 0.5, maxZ: 3.1 },
  { name: 'Arşiv 103', minX: 10.5, maxX: 16.0, minZ: 0.5, maxZ: 3.1 },
  { name: 'Radyoloji 104', minX: 17.5, maxX: 23.8, minZ: 0.5, maxZ: 3.1 },
  { name: 'Kuzey Ana Koridor', minX: 0.5, maxX: 24.0, minZ: 3.2, maxZ: 4.8 },
  { name: 'Morg 201', minX: 2.4, maxX: 7.5, minZ: 5.4, maxZ: 8.8 },
  { name: 'Resepsiyon 202', minX: 9.4, maxX: 15.5, minZ: 5.4, maxZ: 8.8 },
  { name: 'Ameliyathane 203', minX: 17.4, maxX: 22.5, minZ: 5.4, maxZ: 8.8 },
  { name: 'Orta Ana Koridor', minX: 0.5, maxX: 24.0, minZ: 9.2, maxZ: 10.8 },
  { name: 'Eczane 301', minX: 2.4, maxX: 7.5, minZ: 11.4, maxZ: 14.0 },
  { name: 'Yoğun Bakım 302', minX: 9.4, maxX: 15.5, minZ: 11.4, maxZ: 14.0 },
  { name: 'Trafo / Sigorta 303', minX: 17.4, maxX: 22.5, minZ: 11.4, maxZ: 14.0 },
  { name: 'Güney Ana Koridor', minX: 0.5, maxX: 24.0, minZ: 14.2, maxZ: 15.8 },
  { name: 'Karanlık Depo 401', minX: 0.5, maxX: 5.8, minZ: 16.2, maxZ: 18.0 },
  { name: 'Akustik Lab 402', minX: 6.5, maxX: 16.0, minZ: 16.2, maxZ: 18.0 },
  { name: 'Tahliye Çıkışı 403', minX: 17.4, maxX: 24.0, minZ: 16.2, maxZ: 18.0 },
];

export function getZoneName(wx, wz) {
  const gx = wx / CELL_SIZE;
  const gz = wz / CELL_SIZE;
  for (const z of ZONE_LABELS) {
    if (gx >= z.minX && gx <= z.maxX && gz >= z.minZ && gz <= z.maxZ) return z.name;
  }
  return 'Klinik B-09';
}

export const QUALITY_PRESETS = {
  low: { dprCap: 0.48, texSize: 128, fogDensity: 0.068, particles: 0, specPower: 0.0, flashMult: 1.55, detailProps: false, aniso: false, pixelated: true },
  medium: { dprCap: 1.0, texSize: 512, fogDensity: 0.056, particles: 110, specPower: 0.56, flashMult: 1.72, detailProps: true, aniso: true, pixelated: false },
  high: { dprCap: 2.5, texSize: 1024, fogDensity: 0.048, particles: 260, specPower: 0.76, flashMult: 1.85, detailProps: true, aniso: true, pixelated: false },
};

// ---------------- Hızlı Mat4 Yardımcıları ----------------
function mat4Identity(out) {
  out.fill(0);
  out[0] = 1; out[5] = 1; out[10] = 1; out[15] = 1;
  return out;
}

function mat4Perspective(out, fovy, aspect, near, far) {
  const f = 1.0 / Math.tan(fovy * 0.5);
  const nf = 1.0 / (near - far);
  out.fill(0);
  out[0] = f / aspect;
  out[5] = f;
  out[10] = (far + near) * nf;
  out[11] = -1;
  out[14] = 2 * far * near * nf;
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

  out[0] = sx;  out[4] = sy;  out[8] = sz;  out[12] = -(sx * ex + sy * ey + sz * ez);
  out[1] = rx;  out[5] = ry;  out[9] = rz;  out[13] = -(rx * ex + ry * ey + rz * ez);
  out[2] = -fx; out[6] = -fy; out[10] = -fz; out[14] = fx * ex + fy * ey + fz * ez;
  out[3] = 0;   out[7] = 0;   out[11] = 0;  out[15] = 1;
  return out;
}

function mat4TRS(out, x, y, z, yaw, pitch, sx, sy, sz) {
  const cy = Math.cos(yaw), syw = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);

  out[0] = cy * sx;       out[4] = syw * sp * sy; out[8] = syw * cp * sz;  out[12] = x;
  out[1] = 0;             out[5] = cp * sy;       out[9] = -sp * sz;       out[13] = y;
  out[2] = -syw * sx;     out[6] = cy * sp * sy;  out[10] = cy * cp * sz;  out[14] = z;
  out[3] = 0;             out[7] = 0;             out[11] = 0;             out[15] = 1;
  return out;
}

// ---------------- Gelişmiş PBR-Benzeri GLSL ES 1.00 Shader'ları ----------------
const MAIN_VERT = `
attribute vec3 aPos;
attribute vec3 aNorm;
attribute vec2 aUv;
uniform mat4 uProj;
uniform mat4 uView;
uniform mat4 uModel;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;
void main() {
  vec4 wp = uModel * vec4(aPos, 1.0);
  vWorldPos = wp.xyz;
  vNormal = normalize(mat3(uModel[0].xyz, uModel[1].xyz, uModel[2].xyz) * aNorm);
  vUv = aUv;
  gl_Position = uProj * uView * wp;
}
`;

const INST_VERT = `
attribute vec3 aPos;
attribute vec3 aNorm;
attribute vec2 aUv;
attribute vec4 aInstPos;
uniform mat4 uProj;
uniform mat4 uView;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;
void main() {
  float c = cos(aInstPos.w);
  float s = sin(aInstPos.w);
  vec3 rp = vec3(aPos.x * c + aPos.z * s, aPos.y, -aPos.x * s + aPos.z * c);
  vec3 rn = vec3(aNorm.x * c + aNorm.z * s, aNorm.y, -aNorm.x * s + aNorm.z * c);
  vec3 wp = rp + aInstPos.xyz;
  vWorldPos = wp;
  vNormal = normalize(rn);
  vUv = aUv;
  gl_Position = uProj * uView * vec4(wp, 1.0);
}
`;

const MAIN_FRAG = `
precision mediump float;
varying vec3 vWorldPos;
varying vec3 vNormal;
varying vec2 vUv;
uniform sampler2D uTex;
uniform sampler2D uBumpTex;
uniform float uHasBump;
uniform float uBumpStrength;
uniform float uExposure;
uniform float uAmbientMult;
uniform vec3 uTint;
uniform vec3 uEmissive;
uniform float uAlpha;
uniform float uSkipGrime;
uniform float uSpecStrength;
uniform float uRimStrength;
uniform vec3 uRimColor;
uniform vec3 uCamPos;
uniform vec3 uFlashPos;
uniform vec3 uFlashDir;
uniform float uFlashIntensity;
uniform float uFogDensity;
uniform vec3 uFogColor;
uniform vec3 uAmbSky;
uniform vec3 uAmbGround;
uniform vec3 uLightPos[4];
uniform vec3 uLightColor[4];
uniform float uTime;
uniform float uTension;
uniform float uRoughness;
uniform float uMetallic;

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
  v += vnoise(p * 2.17 + vec2(11.3, 27.9)) * 0.38;
  return v;
}

vec3 toneMapACES(vec3 x) {
  return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
}

void main() {
  vec4 tex = texture2D(uTex, vUv);
  float alpha = tex.a * uAlpha;
  if (alpha < 0.05) discard;
  vec3 base = tex.rgb * uTint;
  vec3 N = normalize(vNormal);
  float rough = 0.72;
  float creviceAO = 1.0;

  // Prosedürel yükseklik / pürüzlülük / derz AO haritası (WebGL 1 & 2 tam uyumlu!)
  if (uHasBump > 0.5) {
    vec3 detail = texture2D(uBumpTex, vUv).rgb;
    rough = clamp(detail.g, 0.18, 0.98);
    creviceAO = mix(0.68, 1.05, detail.b);
    float eps = 0.0045;
    float hC = detail.r;
    float hR = texture2D(uBumpTex, vUv + vec2(eps, 0.0)).r;
    float hU = texture2D(uBumpTex, vUv + vec2(0.0, eps)).r;
    float dX = (hC - hR) * uBumpStrength;
    float dY = (hC - hU) * uBumpStrength;
    vec3 upRef = abs(N.y) < 0.92 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
    vec3 T = normalize(cross(upRef, N));
    vec3 B = normalize(cross(N, T));
    N = normalize(N + T * dX + B * dY);
  }

  vec3 V = normalize(uCamPos - vWorldPos);
  float camDist = length(uCamPos - vWorldPos);

  // Dünya uzayı prosedürel fBM kir, rutubet akıntısı ve küf gölgeleri (tekrarlayan sinüs dalgası yok!)
  float worldGrime = fbm2(vWorldPos.xz * 0.68 + vec2(vWorldPos.y * 0.42, -vWorldPos.y * 0.31));
  float streak = vnoise(vec2(vWorldPos.x * 2.3 + vWorldPos.z * 2.1, vWorldPos.y * 0.72));
  float dampBand = smoothstep(2.25, 3.55, vWorldPos.y) * 0.20 + smoothstep(0.85, 0.0, vWorldPos.y) * 0.15;
  float grimeShade = clamp(0.90 + worldGrime * 0.18 + (streak - 0.5) * 0.08 - dampBand * (0.35 + 0.55 * worldGrime), 0.74, 1.07);
  float applyGrime = step(0.0, uAlpha - 0.99) * (1.0 - clamp(uSkipGrime, 0.0, 1.0));
  base *= mix(1.0, grimeShade, applyGrime) * creviceAO;

  // PBR esintili pürüzlülük (Roughness) ve ıslak zemin su birikintisi modülasyonu
  float metal = clamp(uMetallic, 0.0, 1.0);
  if (uRoughness >= 0.0) {
    rough = clamp(uRoughness + (worldGrime - 0.5) * 0.12, 0.10, 0.98);
  } else if (uHasBump <= 0.5) {
    rough = clamp(0.66 + (worldGrime - 0.5) * 0.26 + (streak - 0.5) * 0.10, 0.22, 0.95);
  }
  // Yatay zeminlerde nemli/parlak su birikintisi bölgeleri (düşük roughness -> keskin yansıma!)
  float isFloor = smoothstep(0.72, 0.92, N.y) * smoothstep(0.22, 0.05, vWorldPos.y) * applyGrime;
  float puddle = smoothstep(0.56, 0.80, fbm2(vWorldPos.xz * 0.52 + vec2(4.2, -7.1)));
  rough = mix(rough, mix(0.14, 0.30, streak), isFloor * puddle * 0.88);
  rough = clamp(rough, 0.12, 0.98);
  vec3 diffBase = base * (1.0 - metal * 0.32);
  vec3 specTint = mix(vec3(1.0), base, metal * 0.75);

  // Yarımküre ortam ışığı + dengeli köşe ortam gölgesi (parlaklık ayarına bağlı!)
  float hemi = N.y * 0.5 + 0.5;
  float hAO = smoothstep(0.0, 0.52, vWorldPos.y) * smoothstep(3.60, 2.82, vWorldPos.y);
  hAO = mix(0.70, 1.0, hAO);
  vec3 lit = diffBase * mix(uAmbGround, uAmbSky, hemi) * hAO * uAmbientMult;

  // Dengeli göz-alışma ışığı (aşırı karanlığı önler, parlaklık kaydırıcısı ile ölçeklenir)
  float eyeAtt = 1.0 / (1.0 + 0.13 * camDist + 0.030 * camDist * camDist);
  lit += diffBase * vec3(0.115, 0.135, 0.135) * eyeAtt * (0.48 + 0.52 * max(dot(N, V), 0.0)) * uAmbientMult;

  // El feneri (pürüzlülüğe duyarlı GGX-benzeri keskin/yumuşak yansıma + güçlü soğuk-halojen huzme!)
  float gloss = 1.0 - rough;
  float rough2 = max(0.025, rough * rough);
  float specPow = clamp(mix(8.0, 76.0, gloss * gloss), 8.0, 76.0);
  float specGain = clamp(0.16 + gloss * gloss * 0.92 + metal * 0.25, 0.12, 1.35);
  float fresFactor = clamp(1.0 - rough * 0.78, 0.18, 1.0);
  if (uFlashIntensity > 0.01) {
    vec3 toFrag = vWorldPos - uFlashPos;
    float d = length(toFrag);
    vec3 Lf = toFrag / max(d, 0.001);
    float cone = smoothstep(0.65, 0.93, dot(Lf, normalize(uFlashDir)));
    float att = 1.0 / (1.0 + 0.028 * d + 0.0085 * d * d);
    float diff = max(dot(N, -Lf), 0.0);
    float ndh = max(dot(N, normalize(-Lf + V)), 0.0);
    float spec = pow(ndh, specPow) * uSpecStrength * specGain / (0.65 + rough2 * 1.4);
    vec3 flashCol = vec3(0.98, 0.95, 0.87);
    lit += (diffBase * diff * 2.15 + specTint * spec) * flashCol * cone * att * uFlashIntensity;
  }

  // Dinamik 4 nokta ışık (pürüzlülük & Fresnel duyarlı ıslak/metal yansıma)
  for (int i = 0; i < 4; i++) {
    vec3 lvec = uLightPos[i] - vWorldPos;
    float ld = length(lvec);
    vec3 L = lvec / max(ld, 0.001);
    float att = 1.0 / (1.0 + 0.095 * ld + 0.036 * ld * ld);
    float diff = max(dot(N, L), 0.0);
    float fres = pow(1.0 - max(dot(N, V), 0.0), mix(2.2, 4.2, gloss)) * (0.10 + gloss * 0.28) * fresFactor;
    float lSpec = (pow(max(dot(N, normalize(L + V)), 0.0), specPow * 0.72) * specGain * 0.42 + fres) * uSpecStrength;
    lit += (diffBase * diff + specTint * lSpec) * uLightColor[i] * att;
  }

  // Rim light (yaratık, buz kristalleri ve metal eşyalar için ürkütücü siluet)
  if (uRimStrength > 0.01) {
    float rim = pow(1.0 - max(dot(N, V), 0.0), 2.8);
    lit += uRimColor * rim * uRimStrength;
  }

  lit += uEmissive;
  lit = toneMapACES(lit * uExposure);

  // Ürkütücü ama önü rahatça gösteren hastane sisi
  float fogFactor = clamp(1.0 - exp(-pow(camDist * uFogDensity, 1.38)), 0.0, 1.0);
  vec3 outCol = mix(lit, uFogColor, fogFactor);

  // Hafif animasyonlu prosedürel film / sensör gürültüsü (yaratık yaklaştıkça belirginleşir)
  float grain = hash21(gl_FragCoord.xy + fract(uTime * 17.9) * 183.1) - 0.5;
  float grainAmt = 0.015 + clamp(uTension, 0.0, 1.0) * 0.042;
  outCol = clamp(outCol + grain * grainAmt, 0.0, 1.0);
  gl_FragColor = vec4(outCol, alpha);
}
`;

const PARTICLE_VERT = `
attribute vec3 aPos;
uniform mat4 uProj;
uniform mat4 uView;
uniform float uTime;
uniform float uPointSize;
varying float vFade;
void main() {
  vec3 p = aPos;
  p.y += sin(uTime * 0.65 + aPos.x * 1.9) * 0.22;
  p.x += cos(uTime * 0.42 + aPos.z * 1.3) * 0.10;
  vec4 mv = uView * vec4(p, 1.0);
  float dist = max(-mv.z, 0.4);
  gl_PointSize = clamp(uPointSize / dist, 1.0, 6.0);
  vFade = clamp(1.0 - dist / 22.0, 0.0, 1.0);
  gl_Position = uProj * mv;
}
`;

const PARTICLE_FRAG = `
precision mediump float;
varying float vFade;
void main() {
  float r = length(gl_PointCoord - vec2(0.5));
  if (r > 0.5) discard;
  gl_FragColor = vec4(0.84, 0.92, 0.88, (1.0 - r * 2.0) * vFade * 0.34);
}
`;

// ---------------- Pürüzsüz Prosedürel 3D Mesh Üreticileri ----------------
function makeMeshBuilder() {
  const pos = [], norm = [], uv = [], idx = [];
  let vcount = 0;
  function addQuad(a, b, c, d, nx, ny, nz, u0 = 0, v0 = 0, u1 = 1, v1 = 1) {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2], d[0], d[1], d[2]);
    for (let i = 0; i < 4; i++) norm.push(nx, ny, nz);
    uv.push(u0, v0, u1, v0, u1, v1, u0, v1);
    idx.push(vcount, vcount + 1, vcount + 2, vcount, vcount + 2, vcount + 3);
    vcount += 4;
  }
  function addBox(cx, cy, cz, sx, sy, sz, uScale = 1, vScale = 1) {
    const x0 = cx - sx * 0.5, x1 = cx + sx * 0.5;
    const y0 = cy - sy * 0.5, y1 = cy + sy * 0.5;
    const z0 = cz - sz * 0.5, z1 = cz + sz * 0.5;
    addQuad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], 0, 0, 1, 0, 0, uScale, vScale);
    addQuad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], 0, 0, -1, 0, 0, uScale, vScale);
    addQuad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], 1, 0, 0, 0, 0, uScale, vScale);
    addQuad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], -1, 0, 0, 0, 0, uScale, vScale);
    addQuad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], 0, 1, 0, 0, 0, uScale, vScale);
    addQuad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], 0, -1, 0, 0, 0, uScale, vScale);
  }
  return { pos, norm, uv, idx, addQuad, addBox };
}

function makeSphereBuilder(lat = 10, lon = 14) {
  const pos = [], norm = [], uv = [], idx = [];
  for (let i = 0; i <= lat; i++) {
    const theta = (i * Math.PI) / lat;
    const sinT = Math.sin(theta), cosT = Math.cos(theta);
    for (let j = 0; j <= lon; j++) {
      const phi = (j * Math.PI * 2) / lon;
      const x = Math.cos(phi) * sinT;
      const y = cosT;
      const z = Math.sin(phi) * sinT;
      pos.push(x * 0.5, y * 0.5, z * 0.5);
      norm.push(x, y, z);
      uv.push(j / lon, 1 - i / lat);
    }
  }
  for (let i = 0; i < lat; i++) {
    for (let j = 0; j < lon; j++) {
      const a = i * (lon + 1) + j;
      const b = a + lon + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return { pos, norm, uv, idx };
}

function makeCylinderBuilder(seg = 14, rTop = 0.5, rBot = 0.5, h = 1.0, caps = true) {
  const pos = [], norm = [], uv = [], idx = [];
  const half = h * 0.5;
  const slope = (rBot - rTop) / h;
  const nLen = Math.hypot(1, slope);
  for (let i = 0; i <= seg; i++) {
    const t = i / seg;
    const a = t * Math.PI * 2;
    const c = Math.cos(a), s = Math.sin(a);
    pos.push(c * rBot, -half, s * rBot);
    norm.push(c / nLen, slope / nLen, s / nLen);
    uv.push(t, 0);
    pos.push(c * rTop, half, s * rTop);
    norm.push(c / nLen, slope / nLen, s / nLen);
    uv.push(t, 1);
  }
  for (let i = 0; i < seg; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
  }
  if (caps) {
    const topCenter = pos.length / 3;
    pos.push(0, half, 0); norm.push(0, 1, 0); uv.push(0.5, 0.5);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(Math.cos(a) * rTop, half, Math.sin(a) * rTop);
      norm.push(0, 1, 0); uv.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
    }
    for (let i = 0; i < seg; i++) idx.push(topCenter, topCenter + i + 2, topCenter + i + 1);

    const botCenter = pos.length / 3;
    pos.push(0, -half, 0); norm.push(0, -1, 0); uv.push(0.5, 0.5);
    for (let i = 0; i <= seg; i++) {
      const a = (i / seg) * Math.PI * 2;
      pos.push(Math.cos(a) * rBot, -half, Math.sin(a) * rBot);
      norm.push(0, -1, 0); uv.push(0.5 + Math.cos(a) * 0.5, 0.5 + Math.sin(a) * 0.5);
    }
    for (let i = 0; i < seg; i++) idx.push(botCenter, botCenter + i + 1, botCenter + i + 2);
  }
  return { pos, norm, uv, idx };
}

/**
 * Organik Lathe mesh: insansı gövde, dalgalı yırtık elbise, oval baş vs.
 * profile: [{ y, rx, rz, wave }]
 */
function makeLatheBuilder(profile, seg = 16) {
  const pos = [], norm = [], uv = [], idx = [];
  const rings = profile.length;
  for (let r = 0; r < rings; r++) {
    const p = profile[r];
    const v = r / (rings - 1);
    for (let i = 0; i <= seg; i++) {
      const u = i / seg;
      const a = u * Math.PI * 2;
      const ripple = p.wave ? (1 + Math.sin(a * 6) * p.wave + Math.cos(a * 3) * p.wave * 0.5) : 1;
      const x = Math.cos(a) * p.rx * ripple;
      const z = Math.sin(a) * p.rz * ripple;
      const nx = Math.cos(a) / Math.max(0.05, p.rx);
      const nz = Math.sin(a) / Math.max(0.05, p.rz);
      const nl = Math.hypot(nx, 0.08, nz) || 1;
      pos.push(x, p.y, z);
      norm.push(nx / nl, 0.08 / nl, nz / nl);
      uv.push(u, v);
    }
  }
  for (let r = 0; r < rings - 1; r++) {
    for (let i = 0; i < seg; i++) {
      const a = r * (seg + 1) + i;
      const b = a + seg + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { pos, norm, uv, idx };
}

/**
 * Kavisli yüz maskesi: stalker_face.png'i düz karton kare yerine 3D kafatasının ön eğrisine oturtur!
 */
function makeCurvedFaceMaskBuilder(seg = 12, arc = Math.PI * 0.56, r = 0.22, h = 0.36) {
  const pos = [], norm = [], uv = [], idx = [];
  const rows = 6;
  for (let iy = 0; iy <= rows; iy++) {
    const v = iy / rows;
    const y = (v - 0.5) * h;
    const vScale = Math.cos((v - 0.5) * Math.PI * 0.72);
    for (let ix = 0; ix <= seg; ix++) {
      const u = ix / seg;
      const a = (u - 0.5) * arc;
      const x = Math.sin(a) * r * (0.68 + 0.32 * vScale);
      const z = Math.cos(a) * r * (0.76 + 0.24 * vScale);
      const nl = Math.hypot(x, y * 0.3, z) || 1;
      pos.push(x, y, z);
      norm.push(x / nl, (y * 0.3) / nl, z / nl);
      uv.push(u, v);
    }
  }
  for (let iy = 0; iy < rows; iy++) {
    for (let ix = 0; ix < seg; ix++) {
      const a = iy * (seg + 1) + ix;
      const b = a + seg + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return { pos, norm, uv, idx };
}

/**
 * Arka & omuzlara akan uzun siyah saç perdesi (yarım silindir kavisli, ucu sivri tutamlar)
 */
function makeHairCurtainBuilder() {
  const pos = [], norm = [], uv = [], idx = [];
  const seg = 14, rows = 6;
  for (let iy = 0; iy <= rows; iy++) {
    const v = iy / rows; // 0 = alt uç, 1 = tepe
    const y = (v - 0.65) * 0.82;
    const spread = 1.0 + (1 - v) * 0.34;
    for (let ix = 0; ix <= seg; ix++) {
      const u = ix / seg;
      // Arka yarım çember + yanlara uzanan tutamlar
      const a = Math.PI * 0.34 + u * Math.PI * 1.32;
      const wave = (1 - v) * Math.sin(a * 7) * 0.032;
      const r = 0.215 * spread + wave;
      const x = Math.sin(a) * r;
      const z = Math.cos(a) * r - (1 - v) * 0.05;
      const nl = Math.hypot(x, 0.2 * v, z) || 1;
      pos.push(x, y, z);
      norm.push(x / nl, (0.2 * v) / nl, z / nl);
      uv.push(u, v);
    }
  }
  for (let iy = 0; iy < rows; iy++) {
    for (let ix = 0; ix < seg; ix++) {
      const a = iy * (seg + 1) + ix;
      const b = a + seg + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  return { pos, norm, uv, idx };
}

export class HorrorScene {
  constructor(canvas, quality = 'medium') {
    this.canvas = canvas;
    this.quality = QUALITY_PRESETS[quality] ? quality : 'medium';
    this.brightness = 1.12;
    this.gl = null;
    this.isWebGL2 = false;
    this.instExt = null;
    this.resources = { buffers: [], textures: [], programs: [] };

    this.projMat = new Float32Array(16);
    this.viewMat = new Float32Array(16);
    this.tmpMat = new Float32Array(16);
    this.lightPos = new Float32Array(12);
    this.lightCol = new Float32Array(12);

    this.cachedAspect = 16 / 9;
    this.currentFov = 68;
    this.lastProjFov = -1;
    this.time = 0;
    this.echoTimer = 0;
    this.echoActive = false;
    this.echoTriggered = false;
    this.echoAlpha = 0;
    this.echoPos = { x: 9.0 * CELL_SIZE, y: 1.25, z: 4.0 * CELL_SIZE };

    const S = CELL_SIZE;
    // 25×19 hastane kompleksi hasta, soluk ve ürkütücü tavan floresanları
    this.lamps = [
      { x: 2.2 * S, y: 3.18, z: 1.6 * S, color: [0.68, 0.56, 0.38] },   // Hasta 101 (loş sarı)
      { x: 7.2 * S, y: 3.18, z: 1.5 * S, color: [0.80, 0.24, 0.20] },   // Güvenlik 102 (kırmızı ikaz)
      { x: 13.0 * S, y: 3.18, z: 1.5 * S, color: [0.50, 0.62, 0.56] },  // Arşiv 103
      { x: 20.5 * S, y: 3.18, z: 1.5 * S, color: [0.68, 0.52, 0.28] },  // Radyoloji 104
      { x: 5.5 * S, y: 3.18, z: 4.0 * S, color: [0.46, 0.60, 0.50] },   // Kuzey Koridor Batı
      { x: 12.5 * S, y: 3.18, z: 4.0 * S, color: [0.44, 0.56, 0.48] },  // Kuzey Koridor Orta
      { x: 19.5 * S, y: 3.18, z: 4.0 * S, color: [0.42, 0.54, 0.46] },  // Kuzey Koridor Doğu
      { x: 4.8 * S, y: 3.18, z: 7.0 * S, color: [0.68, 0.50, 0.30] },   // Morg 201
      { x: 12.0 * S, y: 3.18, z: 7.0 * S, color: [0.52, 0.60, 0.56] },  // Resepsiyon 202
      { x: 19.5 * S, y: 3.18, z: 7.0 * S, color: [0.46, 0.66, 0.58] },  // Ameliyathane 203
      { x: 4.8 * S, y: 3.18, z: 10.0 * S, color: [0.76, 0.24, 0.22] },  // Orta Koridor Batı (kanlı ışık)
      { x: 12.0 * S, y: 3.18, z: 10.0 * S, color: [0.46, 0.58, 0.50] }, // Orta Koridor Orta
      { x: 19.5 * S, y: 3.18, z: 10.0 * S, color: [0.46, 0.56, 0.48] }, // Orta Koridor Doğu
      { x: 4.8 * S, y: 3.18, z: 12.8 * S, color: [0.40, 0.64, 0.50] },  // Eczane 301
      { x: 12.0 * S, y: 3.18, z: 12.8 * S, color: [0.52, 0.58, 0.52] }, // YB 302
      { x: 19.8 * S, y: 3.18, z: 12.8 * S, color: [0.78, 0.52, 0.24] }, // Trafo 303
      { x: 5.5 * S, y: 3.18, z: 15.0 * S, color: [0.74, 0.26, 0.24] },  // Güney Koridor Batı
      { x: 12.5 * S, y: 3.18, z: 15.0 * S, color: [0.44, 0.58, 0.50] }, // Güney Koridor Orta
      { x: 19.5 * S, y: 3.18, z: 15.0 * S, color: [0.80, 0.22, 0.20] }, // Güney Koridor Doğu
      { x: 3.2 * S, y: 3.18, z: 17.0 * S, color: [0.40, 0.58, 0.46] },  // Depo 401
      { x: 12.0 * S, y: 3.18, z: 17.0 * S, color: [0.22, 0.68, 0.62] }, // Akustik Lab 402
      { x: 20.8 * S, y: 3.18, z: 17.0 * S, color: [0.82, 0.22, 0.20] }, // Tahliye 403
    ];

    // Çökmüş tavan bölgeleri (karanlık oyuk + paslı demirler + sarkık kırık panel + kablolar + yer molozları!)
    this.collapsedCeilings = [
      { x: 4.0 * S, z: 4.0 * S, yaw: 0.2, spark: true, rubbleSide: -1.1 },
      { x: 14.0 * S, z: 4.0 * S, yaw: -0.45, spark: false, rubbleSide: 1.05 },
      { x: 11.2 * S, z: 10.0 * S, yaw: 0.35, spark: true, rubbleSide: -1.05 },
      { x: 20.2 * S, z: 10.0 * S, yaw: -0.25, spark: false, rubbleSide: 1.1 },
      { x: 7.5 * S, z: 15.0 * S, yaw: 0.55, spark: true, rubbleSide: -1.0 },
      { x: 16.5 * S, z: 15.0 * S, yaw: -0.35, spark: false, rubbleSide: 1.05 },
      { x: 12.0 * S, z: 12.2 * S, yaw: 0.15, spark: false, rubbleSide: -0.8 },
    ];

    // Duvar kenarlarına sıfır oturtulmuş zengin hastane mobilyaları & donanımı
    this.props = [
      { x: 1.0 * S - 1.4, z: 2.0 * S + 1.35, r: 0.28, h: 0.76, type: 'table' },
      { x: 8.0 * S + 1.45, z: 2.0 * S + 1.35, r: 0.32, h: 0.96, type: 'barrel' },
      { x: 18.0 * S - 1.45, z: 2.0 * S + 1.35, r: 0.32, h: 0.96, type: 'barrel' },
      { x: 3.0 * S - 1.45, z: 7.0 * S + 1.35, r: 0.32, h: 0.96, type: 'barrel' },
      { x: 10.0 * S - 1.45, z: 6.0 * S - 1.35, r: 0.28, h: 0.76, type: 'table' },
      { x: 18.0 * S - 1.45, z: 7.0 * S + 1.35, r: 0.32, h: 0.96, type: 'barrel' },
      { x: 3.0 * S - 1.45, z: 13.0 * S + 1.35, r: 0.28, h: 0.76, type: 'table' },
      { x: 18.0 * S - 1.45, z: 13.0 * S + 1.35, r: 0.32, h: 0.96, type: 'barrel' },
      { x: 5.0 * S + 1.45, z: 17.0 * S + 1.35, r: 0.32, h: 0.96, type: 'barrel' },
      { x: 1.0 * S - 1.45, z: 4.0 * S + 1.35, r: 0.28, h: 0.86, type: 'barrel' },
      { x: 23.0 * S + 1.45, z: 4.0 * S + 1.35, r: 0.28, h: 0.86, type: 'barrel' },
      // Resepsiyon 202: uzun kayıt bankosu + monitör + telefon + sandalye
      { x: 12.0 * S, z: 6.95 * S, yaw: 0, type: 'reception' },
      // Ameliyathane 203: ameliyat masası + tavan cerrahi lambası
      { x: 19.6 * S, z: 6.8 * S, yaw: 0, type: 'optable' },
      // Koridor bekleme bankları (duvara tam sıfır)
      { x: 8.5 * S, z: 4.0 * S + 1.48, yaw: Math.PI, type: 'bench' },
      { x: 15.5 * S, z: 4.0 * S + 1.48, yaw: Math.PI, type: 'bench' },
      { x: 8.5 * S, z: 10.0 * S + 1.48, yaw: Math.PI, type: 'bench' },
      { x: 15.5 * S, z: 15.0 * S - 1.48, yaw: 0, type: 'bench' },
      // Koridor sedyeleri (hareket alanını kapatmadan kenarda)
      { x: 6.2 * S, z: 10.0 * S - 1.35, yaw: 0, type: 'stretcher' },
      { x: 18.2 * S, z: 15.0 * S + 1.35, yaw: 0, type: 'stretcher' },
      // Eczane 301 ecza rafları (kuzey duvar r=11->z=11.5*S)
      { x: 4.8 * S, z: 11.5 * S + 0.36, yaw: 0, type: 'shelf' },
      { x: 6.2 * S, z: 11.5 * S + 0.36, yaw: 0, type: 'shelf' },
      // Arşiv 103 dosya kolileri
      { x: 11.2 * S, z: 0.5 * S + 0.45, yaw: 0.12, type: 'crate' },
      { x: 14.5 * S, z: 2.0 * S + 1.32, yaw: -0.08, type: 'crate' },
      // Koridor yangın söndürücüler (duvara tam sıfır!)
      { x: 5.0 * S, z: 3.5 * S + 0.16, yaw: 0, type: 'extinguisher' },
      { x: 15.0 * S, z: 3.5 * S + 0.16, yaw: 0, type: 'extinguisher' },
      { x: 10.0 * S, z: 14.5 * S + 0.16, yaw: 0, type: 'extinguisher' },
      // Ameliyathane 203 & Resepsiyon 202 klinik arabaları
      { x: 20.6 * S, z: 7.45 * S, yaw: 0.3, type: 'medcart' },
      { x: 13.8 * S, z: 7.2 * S, yaw: -0.22, type: 'medcart' },
      // Trafo 303 & Depo 401 uyarı kolileri
      { x: 21.4 * S, z: 12.2 * S, yaw: 0.08, type: 'crate' },
      { x: 1.2 * S, z: 16.5 * S + 0.46, yaw: 0.15, type: 'crate' },
      // Kullanıcı GLB paketinden eklenen gerçekçi oda yatakları (sedyeler), raflar, dolaplar ve lavabolar!
      { x: 2.25 * S, z: 0.90 * S, yaw: 0, type: 'stretcher' },              // Hasta Odası 101 ek yatak
      { x: 1.0 * S - 1.25, z: 0.95 * S, yaw: 0, type: 'ward_cabinet' },    // Hasta Odası 101 komodin/dolap
      { x: 20.1 * S, z: 0.90 * S, yaw: 0, type: 'stretcher' },              // Radyoloji 104 ek yatak
      { x: 22.8 * S, z: 2.10 * S, yaw: Math.PI * 0.5, type: 'medcart' },   // Radyoloji 104 malzeme arabası
      { x: 3.4 * S, z: 6.10 * S, yaw: 0, type: 'draped_bed' },              // Morg 201 örtülü masa
      { x: 3.4 * S, z: 6.10 * S, yaw: 0, type: 'corpo', yOff: 0.28 },       // Morg 201 üst detay
      { x: 6.15 * S, z: 6.35 * S, yaw: Math.PI * 0.5, type: 'stretcher' }, // Morg 201 sedye
      { x: 3.0 * S - 1.50, z: 7.8 * S, yaw: Math.PI * 0.5, type: 'sink' }, // Morg 201 lavabo
      { x: 18.2 * S, z: 7.8 * S, yaw: Math.PI * 0.5, type: 'sink' },       // Ameliyathane 203 lavabo
      { x: 12.6 * S, z: 12.0 * S - 0.35, yaw: Math.PI * 0.5, type: 'stretcher' }, // Yoğun Bakım 302 yatak 2
      { x: 14.0 * S, z: 12.0 * S - 0.35, yaw: Math.PI * 0.5, type: 'stretcher' }, // Yoğun Bakım 302 yatak 3
      { x: 14.8 * S, z: 12.0 * S + 0.55, yaw: -Math.PI * 0.5, type: 'ward_cabinet' }, // YB 302 ek dolap
      { x: 2.9 * S, z: 13.0 * S, yaw: Math.PI * 0.5, type: 'sink' },       // Eczane 301 lavabo
      { x: 7.2 * S, z: 16.7 * S, yaw: 0, type: 'ward_cabinet' },           // Akustik Lab 402 ek dolap
      // Ek korku atmosferi: cesetler (corpo.glb), örtülü sedyeler ve yan oda dolapları (ana koridorları kapatmaz!)
      { x: 3.8 * S, z: 7.25 * S, yaw: 0.14, type: 'draped_bed' },          // Morg 201 ikinci örtülü masa
      { x: 3.8 * S, z: 7.25 * S, yaw: 0.14, type: 'corpo', yOff: 0.28 },   // Morg 201 ikinci ceset
      { x: 4.55 * S, z: 17.22 * S, yaw: 0.65, type: 'corpo', yOff: 0.0 },  // Karanlık Depo 401 yerde ceset
      { x: 21.6 * S, z: 2.15 * S, yaw: -0.92, type: 'corpo', yOff: 0.0 },  // Radyoloji 104 köşede ceset
      { x: 0.90 * S, z: 4.38 * S, yaw: 0.35, type: 'corpo', yOff: 0.0 },   // Kuzey Koridor batı çıkmazı ceset
      { x: 23.05 * S, z: 10.35 * S, yaw: -2.1, type: 'corpo', yOff: 0.0 }, // Orta Koridor doğu çıkmazı ceset
      { x: 10.55 * S, z: 13.15 * S, yaw: 0, type: 'draped_bed' },          // Yoğun Bakım 302 örtülü yatak
      { x: 18.25 * S, z: 12.1 * S, yaw: Math.PI * 0.5, type: 'ward_cabinet' }, // Trafo 303 çelik dolap
      { x: 21.9 * S, z: 17.1 * S, yaw: -Math.PI * 0.5, type: 'ward_cabinet' }, // Tahliye 403 çelik dolap
      { x: 18.2 * S, z: 6.1 * S, yaw: Math.PI * 0.5, type: 'ward_cabinet' },   // Ameliyathane 203 çelik dolap
      // Ek oda yoğunluğu ve çeşitlilik (kapı geçişlerini ve saklanma noktalarını kapatmadan!)
      { x: 3.15 * S, z: 1.15 * S, yaw: -Math.PI * 0.5, type: 'medcart' },     // Hasta 101 serum arabası
      { x: 1.15 * S, z: 2.55 * S, yaw: 0.18, type: 'crate' },                 // Hasta 101 köşe koli
      { x: 6.0 * S, z: 0.85 * S, yaw: 0, type: 'ward_cabinet' },              // Güvenlik 102 dolap
      { x: 8.1 * S, z: 1.05 * S, yaw: -0.25, type: 'shelf' },                 // Güvenlik 102 raf
      { x: 11.4 * S, z: 1.25 * S, yaw: 0.08, type: 'shelf' },                 // Arşiv 103 dosya rafı 1
      { x: 13.6 * S, z: 1.15 * S, yaw: -0.05, type: 'shelf' },                // Arşiv 103 dosya rafı 2
      { x: 15.1 * S, z: 2.45 * S, yaw: -0.35, type: 'bench' },                // Arşiv 103 bekleme bankı
      { x: 18.4 * S, z: 0.95 * S, yaw: 0.12, type: 'ward_cabinet' },          // Radyoloji 104 dolap
      { x: 22.9 * S, z: 0.95 * S, yaw: Math.PI * 0.5, type: 'sink' },         // Radyoloji 104 lavabo
      { x: 21.1 * S, z: 1.12 * S, yaw: -0.2, type: 'draped_bed' },            // Radyoloji 104 örtülü sedye
      { x: 4.9 * S, z: 6.12 * S, yaw: 0, type: 'medcart' },                   // Morg 201 cerrahi araba
      { x: 6.25 * S, z: 7.75 * S, yaw: Math.PI * 0.5, type: 'ward_cabinet' }, // Morg 201 çelik dolap
      { x: 10.4 * S, z: 7.95 * S, yaw: Math.PI * 0.5, type: 'bench' },        // Resepsiyon 202 bekleme bankı
      { x: 14.4 * S, z: 6.05 * S, yaw: -0.3, type: 'ward_cabinet' },          // Resepsiyon 202 dosya dolabı
      { x: 20.8 * S, z: 6.15 * S, yaw: -Math.PI * 0.5, type: 'shelf' },       // Ameliyathane 203 malzeme rafı
      { x: 19.6 * S, z: 8.20 * S, yaw: 0.12, type: 'crate' },                 // Ameliyathane 203 malzeme kolisi
      { x: 3.45 * S, z: 11.95 * S, yaw: 0, type: 'medcart' },                 // Eczane 301 ilaç arabası
      { x: 6.05 * S, z: 13.15 * S, yaw: 0.25, type: 'crate' },                // Eczane 301 ilaç kolileri
      { x: 11.2 * S, z: 11.95 * S, yaw: 0, type: 'sink' },                    // Yoğun Bakım 302 lavabo
      { x: 13.2 * S, z: 13.25 * S, yaw: 0.16, type: 'medcart' },              // Yoğun Bakım 302 monitör arabası
      { x: 19.2 * S, z: 13.25 * S, yaw: 0.35, type: 'barrel' },               // Trafo 303 yağ varili
      { x: 21.3 * S, z: 13.22 * S, yaw: -0.18, type: 'shelf' },               // Trafo 303 bakım rafı
      { x: 1.55 * S, z: 17.35 * S, yaw: 0.12, type: 'shelf' },                // Karanlık Depo 401 raf
      { x: 3.25 * S, z: 17.32 * S, yaw: -0.22, type: 'crate' },               // Karanlık Depo 401 koli
      { x: 9.2 * S, z: 16.9 * S, yaw: 0.15, type: 'medcart' },                // Akustik Lab 402 cihaz arabası
      { x: 14.2 * S, z: 17.1 * S, yaw: -0.2, type: 'crate' },                 // Akustik Lab 402 ekipman kutusu
      { x: 18.6 * S, z: 17.25 * S, yaw: 0.25, type: 'barrel' },               // Tahliye 403 varil
      { x: 20.5 * S, z: 17.35 * S, yaw: 0, type: 'bench' },                   // Tahliye 403 bank
    ];
    this.remoteAnimMap = new Map();
    this.nameTagCache = new Map();
    this.models = {};

    this._initGL();
    this._buildPrograms();
    this._buildTextures();
    this._buildWorldGeometry();
    this.resize();
    this._loadAllGlbModels();
  }

  async _loadAllGlbModels() {
    const manifest = [
      ['torch', './models/torch.glb'],
      ['pistol', './models/colt_python.glb'],
      ['ghost', './models/ghost.glb'],
      ['franklin', './models/franklin.glb'],
      ['franklinArmL', './models/franklin_arm_l.glb'],
      ['franklinArmR', './models/franklin_arm_r.glb'],
      ['stretcher', './models/stretcher.glb'],
      ['propCabinet', './models/prop_cabinet.glb'],
      ['propTable', './models/prop_table.glb'],
      ['propDesk', './models/prop_desk.glb'],
      ['propTrolley', './models/prop_trolley.glb'],
      ['propSink', './models/prop_sink.glb'],
      ['propDrapedBed', './models/prop_draped_bed.glb'],
      ['corpo', './models/corpo.glb'],
    ];
    const opts = { isWebGL2: this.isWebGL2, anisoExt: this.anisoExt, maxAniso: this.maxAniso };
    await Promise.all(
      manifest.map(async ([key, url]) => {
        try {
          const model = await loadGlbModel(this.gl, url, this.tex.white, opts);
          if (this.gl) this.models[key] = model;
          else model?.dispose();
        } catch (err) {
          console.warn('GLB yüklenemedi:', key, err);
        }
      })
    );
  }

  _initGL() {
    const attrs = {
      alpha: false,
      antialias: false,
      depth: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    };
    let gl = this.canvas.getContext('webgl2', attrs);
    if (gl) this.isWebGL2 = true;
    else {
      gl = this.canvas.getContext('webgl', attrs) || this.canvas.getContext('experimental-webgl', attrs);
      if (gl) this.instExt = gl.getExtension('ANGLE_instanced_arrays');
    }
    if (!gl) throw new Error('WebGL başlatılamadı.');
    this.gl = gl;
    this.anisoExt =
      gl.getExtension('EXT_texture_filter_anisotropic') ||
      gl.getExtension('WEBKIT_EXT_texture_filter_anisotropic') ||
      gl.getExtension('MOZ_EXT_texture_filter_anisotropic');
    this.maxAniso = this.anisoExt ? gl.getParameter(this.anisoExt.MAX_TEXTURE_MAX_ANISOTROPY_EXT) : 1;
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    gl.clearColor(0.024, 0.036, 0.042, 1.0);
  }

  _compileShader(type, src) {
    const gl = this.gl;
    const shader = gl.createShader(type);
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error(`Shader hatası: ${log}`);
    }
    return shader;
  }

  _linkProgram(vsSrc, fsSrc) {
    const gl = this.gl;
    const vs = this._compileShader(gl.VERTEX_SHADER, vsSrc);
    const fs = this._compileShader(gl.FRAGMENT_SHADER, fsSrc);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog);
      gl.deleteProgram(prog);
      throw new Error(`Program link hatası: ${log}`);
    }
    this.resources.programs.push(prog);
    return prog;
  }

  _buildPrograms() {
    const gl = this.gl;
    const fetchLocs = (prog) => ({
      prog,
      aPos: gl.getAttribLocation(prog, 'aPos'),
      aNorm: gl.getAttribLocation(prog, 'aNorm'),
      aUv: gl.getAttribLocation(prog, 'aUv'),
      aInstPos: gl.getAttribLocation(prog, 'aInstPos'),
      uProj: gl.getUniformLocation(prog, 'uProj'),
      uView: gl.getUniformLocation(prog, 'uView'),
      uModel: gl.getUniformLocation(prog, 'uModel'),
      uTex: gl.getUniformLocation(prog, 'uTex'),
      uBumpTex: gl.getUniformLocation(prog, 'uBumpTex'),
      uHasBump: gl.getUniformLocation(prog, 'uHasBump'),
      uBumpStrength: gl.getUniformLocation(prog, 'uBumpStrength'),
      uExposure: gl.getUniformLocation(prog, 'uExposure'),
      uAmbientMult: gl.getUniformLocation(prog, 'uAmbientMult'),
      uTint: gl.getUniformLocation(prog, 'uTint'),
      uEmissive: gl.getUniformLocation(prog, 'uEmissive'),
      uAlpha: gl.getUniformLocation(prog, 'uAlpha'),
      uSkipGrime: gl.getUniformLocation(prog, 'uSkipGrime'),
      uSpecStrength: gl.getUniformLocation(prog, 'uSpecStrength'),
      uRimStrength: gl.getUniformLocation(prog, 'uRimStrength'),
      uRimColor: gl.getUniformLocation(prog, 'uRimColor'),
      uCamPos: gl.getUniformLocation(prog, 'uCamPos'),
      uFlashPos: gl.getUniformLocation(prog, 'uFlashPos'),
      uFlashDir: gl.getUniformLocation(prog, 'uFlashDir'),
      uFlashIntensity: gl.getUniformLocation(prog, 'uFlashIntensity'),
      uFogDensity: gl.getUniformLocation(prog, 'uFogDensity'),
      uFogColor: gl.getUniformLocation(prog, 'uFogColor'),
      uAmbSky: gl.getUniformLocation(prog, 'uAmbSky'),
      uAmbGround: gl.getUniformLocation(prog, 'uAmbGround'),
      uLightPos: gl.getUniformLocation(prog, 'uLightPos[0]'),
      uLightColor: gl.getUniformLocation(prog, 'uLightColor[0]'),
      uTime: gl.getUniformLocation(prog, 'uTime'),
      uTension: gl.getUniformLocation(prog, 'uTension'),
      uRoughness: gl.getUniformLocation(prog, 'uRoughness'),
      uMetallic: gl.getUniformLocation(prog, 'uMetallic'),
    });

    this.mainProg = fetchLocs(this._linkProgram(MAIN_VERT, MAIN_FRAG));
    this.instProg = fetchLocs(this._linkProgram(INST_VERT, MAIN_FRAG));
    const pProg = this._linkProgram(PARTICLE_VERT, PARTICLE_FRAG);
    this.particleProg = {
      prog: pProg,
      aPos: gl.getAttribLocation(pProg, 'aPos'),
      uProj: gl.getUniformLocation(pProg, 'uProj'),
      uView: gl.getUniformLocation(pProg, 'uView'),
      uTime: gl.getUniformLocation(pProg, 'uTime'),
      uPointSize: gl.getUniformLocation(pProg, 'uPointSize'),
    };
  }

  _uploadTexture(sourceEl, repeat = true) {
    const gl = this.gl;
    const preset = QUALITY_PRESETS[this.quality] || QUALITY_PRESETS.medium;
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sourceEl);
    if (preset.pixelated) {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    } else {
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    }
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    if (!preset.pixelated) {
      gl.generateMipmap(gl.TEXTURE_2D);
      if (preset.aniso && this.anisoExt) {
        gl.texParameterf(gl.TEXTURE_2D, this.anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, this.maxAniso || 1));
      }
    }
    this.resources.textures.push(tex);
    return tex;
  }

  _loadImageTexture(url, fallbackTex) {
    const img = new Image();
    img.onload = () => {
      if (!this.gl) return;
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, fallbackTex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.generateMipmap(gl.TEXTURE_2D);
    };
    img.src = url;
    return fallbackTex;
  }

  _buildTextures() {
    const sz = QUALITY_PRESETS[this.quality].texSize;
    this._builtTexQuality = this.quality;
    const facePlaceholder = this._makeMonsterFaceFallback(128);
    this.tex = {
      wall: this._makeHospitalWallTexture(sz),
      floor: this._makeHospitalFloorTexture(sz),
      ceiling: this._makeHospitalCeilingTexture(sz),
      bumpWall: this._makeDetailMap('wall', Math.min(512, sz)),
      bumpFloor: this._makeDetailMap('floor', Math.min(512, sz)),
      bumpCeiling: this._makeDetailMap('ceiling', Math.min(256, sz)),
      bumpDoor: this._makeDetailMap('door', Math.min(256, sz)),
      metal: this._makeMetalTexture(Math.min(512, sz)),
      door: this._makeHospitalDoorTexture(sz),
      locker: this._makeLockerTexture(256),
      barrel: this._makeBarrelTexture(Math.min(512, sz)),
      mattress: this._makeMattressTexture(256),
      a4Paper: this._makeA4PaperTexture(Math.max(256, Math.min(512, sz))),
      book: this._makeA4PaperTexture(256),
      keycard: this._makeKeycardTexture(),
      gown: this._makeGownTexture(256),
      breaker: this._makeBreakerBackplateTex(Math.max(256, Math.min(512, sz))),
      hazard: this._makeHazardTex(256),
      white: this._makeWhiteTexture(),
      wood: this._makeWoodTexture(Math.min(512, sz)),
      monsterFace: this._loadImageTexture('./assets/stalker_face.png', facePlaceholder),
      signBed: this._makeSignTexture('101', 'HASTA ODASI', '#cfe8d8'),
      signArmory: this._makeSignTexture('102', 'GÜVENLİK / SİLAH', '#ff6b6b'),
      signArchive: this._makeSignTexture('103', 'ARŞİV', '#cbd8de'),
      signMorg: this._makeSignTexture('104', 'RADYOLOJİ / SİGORTA', '#ffc457'),
      signReception: this._makeSignTexture('202', 'RESEPSİYON', '#6ee7b7'),
      signOper: this._makeSignTexture('203', 'AMELİYATHANE', '#7dd3fc'),
      signPharm: this._makeSignTexture('301', 'ECZANE', '#5ee68a'),
      signIcu: this._makeSignTexture('302', 'YOĞUN BAKIM', '#cbd5e1'),
      signBreaker: this._makeSignTexture('303', 'TRAFO / SİGORTA', '#ffd166'),
      signAcoustic: this._makeSignTexture('402', 'KONTROL LAB', '#45e3d6'),
      signDark: this._makeSignTexture('401', 'DEPO / ANAHTAR', '#5ee68a'),
      signExit: this._makeSignTexture('403', 'TAHLİYE ÇIKIŞI', '#ff5247'),
      signGreenExit: this._makeGreenExitTexture(),
      bloodWarn1: this._makeBloodDecalTexture('SESSİZ OL'),
      bloodWarn2: this._makeBloodDecalTexture('DOLABA SAKLAN'),
      bloodWarn3: this._makeBloodDecalTexture('VUR · 30SN DON'),
    };
  }

  _makeWoodTexture(sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5c3b24';
    ctx.fillRect(0, 0, sz, sz);
    for (let y = 0; y < sz; y += 6) {
      const shade = Math.sin(y * 0.08) * 10 + (Math.random() - 0.5) * 12;
      ctx.fillStyle = `rgb(${Math.max(30, 88 + shade)}, ${Math.max(20, 56 + shade * 0.7)}, ${Math.max(12, 34 + shade * 0.45)})`;
      ctx.fillRect(0, y, sz, 6);
    }
    ctx.strokeStyle = 'rgba(28, 16, 8, 0.35)';
    ctx.lineWidth = 2;
    for (let x = 0; x < sz; x += Math.max(32, sz / 6)) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, sz); ctx.stroke();
    }
    return this._uploadTexture(c, true);
  }

  _makeGreenExitTexture() {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#072a17';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(8, 8, 240, 112);
    ctx.fillStyle = '#072a17';
    ctx.fillRect(14, 14, 228, 100);
    ctx.fillStyle = '#dcfce7';
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('ÇIKIŞ', 128, 52);
    ctx.fillStyle = '#86efac';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('EXIT ▸', 128, 92);
    return this._uploadTexture(c, false);
  }

  _makeHazardTex(sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#e5b118';
    ctx.fillRect(0, 0, sz, 64);
    ctx.fillStyle = '#141718';
    for (let x = -64; x < sz + 64; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 64); ctx.lineTo(x + 24, 64); ctx.lineTo(x + 56, 0); ctx.lineTo(x + 32, 0);
      ctx.closePath(); ctx.fill();
    }
    return this._uploadTexture(c, true);
  }

  _makeBreakerBackplateTex(sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#232a2e';
    ctx.fillRect(0, 0, sz, sz);
    // İnce yatay çelik fırça dokusu & vidalı kenar çerçevesi
    ctx.strokeStyle = '#3c484f';
    ctx.lineWidth = Math.max(4, sz * 0.02);
    ctx.strokeRect(sz * 0.03, sz * 0.03, sz * 0.94, sz * 0.94);
    // Üst sarı-siyah şerit & Yüksek Gerilim tabelası
    ctx.fillStyle = '#e6b119';
    ctx.fillRect(sz * 0.06, sz * 0.06, sz * 0.88, sz * 0.14);
    ctx.fillStyle = '#141718';
    ctx.font = `bold ${Math.round(sz * 0.068)}px sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚡ 380V TRAFO · TEHLİKE', sz * 0.5, sz * 0.13);
    // 3 sigorta yuva çizgisi & şema çizgileri
    [-0.25, 0, 0.25].forEach((ox, idx) => {
      const cx = sz * (0.5 + ox);
      ctx.strokeStyle = idx === 1 ? '#f59e0b' : '#52707a';
      ctx.lineWidth = Math.max(2, sz * 0.008);
      ctx.strokeRect(cx - sz * 0.08, sz * 0.30, sz * 0.16, sz * 0.34);
      ctx.fillStyle = idx === 1 ? '#fcd34d' : '#94a3b8';
      ctx.font = `bold ${Math.round(sz * 0.038)}px monospace`;
      ctx.fillText(`F${idx + 1}`, cx, sz * 0.26);
    });
    // Şalter etiketleri
    ctx.fillStyle = '#cbd5e1';
    ctx.font = `bold ${Math.round(sz * 0.034)}px monospace`;
    ['I-A', 'II-B', 'III-C', 'IV-D'].forEach((lbl, i) => {
      ctx.fillText(lbl, sz * (0.24 + i * 0.173), sz * 0.78);
    });
    // Köşe cıvataları
    [[0.07, 0.90], [0.93, 0.90], [0.07, 0.24], [0.93, 0.24]].forEach(([bx, by]) => {
      ctx.fillStyle = '#8b9aa1';
      ctx.beginPath(); ctx.arc(bx * sz, by * sz, sz * 0.018, 0, Math.PI * 2); ctx.fill();
    });
    return this._uploadTexture(c, false);
  }

  _makeWhiteTexture() {
    const c = document.createElement('canvas'); c.width = 4; c.height = 4;
    const ctx = c.getContext('2d'); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, 4, 4);
    return this._uploadTexture(c, false);
  }

  _makeMonsterFaceFallback(sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#89b095';
    ctx.beginPath(); ctx.ellipse(sz / 2, sz / 2, sz * 0.4, sz * 0.46, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#090b09';
    ctx.beginPath(); ctx.arc(sz * 0.36, sz * 0.42, 13, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(sz * 0.64, sz * 0.42, 13, 0, Math.PI * 2); ctx.fill();
    return this._uploadTexture(c, false);
  }

  /**
   * KARANLIK, YIPRANMIŞ, ÇATLAKLI VE KÜFLÜ HASTANE KORİDORU DUVARI
   * Tüm leke/çatlak/rutubet ölçüleri `sz`'ye oranlıdır -> 4K (1024px) modunda da
   * Düşük mod kadar (hatta çok daha keskin ve gerçekçi!) korkunç görünür!
   */
  _makeHospitalWallTexture(sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    const u = sz / 512;
    const splitY = sz * 0.56;

    // Üst sıva (kirli koyu küf-yeşili / rutubetli isli beton sıva — ASLA beyaz değil!)
    const topGrad = ctx.createLinearGradient(0, 0, 0, splitY);
    topGrad.addColorStop(0, '#161b19');
    topGrad.addColorStop(0.22, '#242b28');
    topGrad.addColorStop(0.65, '#333b37');
    topGrad.addColorStop(1, '#252c29');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, sz, splitY);

    // Üst kenardan aşağı sarkan ağır rutubet / kara küf ve su kaçağı izleri
    for (let i = 0; i < 18; i++) {
      const gx = (i / 18) * sz + (Math.random() - 0.5) * 28 * u;
      const gw = (26 + Math.random() * 54) * u;
      const gh = (34 + Math.random() * 115) * u;
      const mg = ctx.createLinearGradient(gx, 0, gx, gh);
      mg.addColorStop(0, 'rgba(8, 10, 9, 0.72)');
      mg.addColorStop(0.45, 'rgba(18, 24, 20, 0.42)');
      mg.addColorStop(1, 'rgba(18, 24, 20, 0.0)');
      ctx.fillStyle = mg;
      ctx.beginPath();
      ctx.ellipse(gx, gh * 0.25, gw * 0.5, gh * 0.75, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Kabaran boya, dökülen sıva ve büyük küf lekeleri (ölçekli!)
    for (let i = 0; i < 42; i++) {
      const px = Math.random() * sz;
      const py = Math.random() * splitY;
      const rw = (12 + Math.random() * 44) * u;
      const rh = (10 + Math.random() * 34) * u;
      ctx.fillStyle = i % 3 === 0 ? 'rgba(10, 14, 12, 0.34)' : i % 3 === 1 ? 'rgba(66, 70, 56, 0.16)' : 'rgba(28, 32, 26, 0.26)';
      ctx.beginPath();
      ctx.ellipse(px, py, rw * 0.5, rh * 0.5, Math.random() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }
    // İnce sıva pütür dokusu
    for (let i = 0; i < 950; i++) {
      const a = 0.05 + Math.random() * 0.12;
      ctx.fillStyle = i % 2 === 0 ? `rgba(10,12,11,${a})` : `rgba(108,116,108,${a * 0.5})`;
      ctx.fillRect(Math.random() * sz, Math.random() * splitY, (2 + Math.random() * 5) * u, (2 + Math.random() * 4) * u);
    }

    // Dallanan derin duvar çatlakları
    ctx.lineCap = 'round';
    for (let k = 0; k < 5; k++) {
      let x = Math.random() * sz;
      let y = Math.random() * (splitY * 0.45);
      ctx.strokeStyle = 'rgba(8, 10, 9, 0.72)';
      ctx.lineWidth = (1.6 + Math.random() * 1.4) * u;
      ctx.beginPath();
      ctx.moveTo(x, y);
      const segs = 5 + Math.floor(Math.random() * 4);
      for (let s = 0; s < segs; s++) {
        x += (Math.random() - 0.5) * 44 * u;
        y += (14 + Math.random() * 34) * u;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    // Alt klinik fayans lambri (koyu yıpranmış yeşil-gri, kirli derzler + kırık fayanslar!)
    ctx.fillStyle = '#182422';
    ctx.fillRect(0, splitY, sz, sz - splitY);
    const tileCols = 8, tileRows = 5;
    const tw = sz / tileCols, th = (sz * 0.36) / tileRows;
    for (let r = 0; r < tileRows; r++) {
      for (let col = 0; col < tileCols; col++) {
        const missing = (r === 2 && col === 3) || (r === 4 && col === 6) || (r === 1 && col === 1);
        if (missing) {
          ctx.fillStyle = '#0e1110';
          ctx.fillRect(col * tw + 1.5 * u, splitY + r * th + 1.5 * u, tw - 3 * u, th - 3 * u);
          continue;
        }
        const shade = ((r + col) % 2 === 0 ? 5 : -4) + Math.floor(Math.random() * 9) - 4;
        ctx.fillStyle = `rgb(${28 + shade},${44 + shade},${42 + shade})`;
        ctx.fillRect(col * tw + 1.5 * u, splitY + r * th + 1.5 * u, tw - 3 * u, th - 3 * u);
      }
    }
    // Kalın kirli derz çizgileri
    ctx.strokeStyle = 'rgba(7, 10, 10, 0.82)';
    ctx.lineWidth = Math.max(1.5, 3.0 * u);
    for (let col = 0; col <= tileCols; col++) {
      ctx.beginPath(); ctx.moveTo(col * tw, splitY); ctx.lineTo(col * tw, sz * 0.92); ctx.stroke();
    }
    for (let r = 0; r <= tileRows; r++) {
      ctx.beginPath(); ctx.moveTo(0, splitY + r * th); ctx.lineTo(sz, splitY + r * th); ctx.stroke();
    }

    // Dökülen sıva parçaları (altında çıplak gri beton + keskin kenarlı gölge!)
    for (let i = 0; i < 6; i++) {
      const px = (0.08 + Math.random() * 0.84) * sz;
      const py = (0.14 + Math.random() * 0.34) * sz;
      const pw = (28 + Math.random() * 52) * u;
      const ph = (18 + Math.random() * 34) * u;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate((Math.random() - 0.5) * 0.25);
      ctx.fillStyle = 'rgba(12, 14, 13, 0.55)';
      ctx.beginPath();
      ctx.moveTo(-pw * 0.48, -ph * 0.32);
      ctx.lineTo(pw * 0.12, -ph * 0.48);
      ctx.lineTo(pw * 0.52, -ph * 0.10);
      ctx.lineTo(pw * 0.34, ph * 0.44);
      ctx.lineTo(-pw * 0.26, ph * 0.40);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = 'rgba(56, 60, 56, 0.72)';
      ctx.beginPath();
      ctx.moveTo(-pw * 0.40, -ph * 0.24);
      ctx.lineTo(pw * 0.10, -ph * 0.38);
      ctx.lineTo(pw * 0.42, -ph * 0.08);
      ctx.lineTo(pw * 0.28, ph * 0.34);
      ctx.lineTo(-pw * 0.20, ph * 0.30);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Orta paslı çarpma bandı (dado rail) + kararmış kırmızı acil şerit + paslı perçinler
    ctx.fillStyle = '#121717';
    ctx.fillRect(0, splitY - sz * 0.032, sz, sz * 0.048);
    ctx.fillStyle = '#5a1618';
    ctx.fillRect(0, splitY - sz * 0.012, sz, sz * 0.014);
    ctx.fillStyle = '#525e59';
    ctx.fillRect(0, splitY - sz * 0.034, sz, sz * 0.006);
    for (let rx = 20 * u; rx < sz; rx += 64 * u) {
      ctx.fillStyle = 'rgba(18, 16, 14, 0.85)';
      ctx.beginPath(); ctx.arc(rx, splitY - sz * 0.022, 3.0 * u, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(104, 62, 34, 0.42)';
      ctx.fillRect(rx - 1.5 * u, splitY - sz * 0.022, 3.0 * u, (16 + Math.random() * 14) * u);
    }

    // Koyu çürük süpürgelik + zemin birleşimi kir gölgesi
    const botGrad = ctx.createLinearGradient(0, sz * 0.78, 0, sz);
    botGrad.addColorStop(0, 'rgba(6, 8, 8, 0.0)');
    botGrad.addColorStop(1, 'rgba(5, 7, 7, 0.82)');
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, sz * 0.78, sz, sz * 0.22);
    ctx.fillStyle = '#0d1111';
    ctx.fillRect(0, sz * 0.92, sz, sz * 0.08);

    // Ölçekli pas, rutubet ve kurumuş kan akıntıları (parlaklığı bozmadan net ürkütücü kontrast!)
    for (let d = 0; d < 26; d++) {
      const dx = Math.random() * sz;
      const dw = (4 + Math.random() * 11) * u;
      const dh = sz * (0.14 + Math.random() * 0.46);
      const isBlood = d % 4 === 0;
      const dg = ctx.createLinearGradient(dx, 0, dx, dh);
      dg.addColorStop(0, isBlood ? 'rgba(84, 12, 14, 0.68)' : 'rgba(11, 15, 13, 0.56)');
      dg.addColorStop(1, 'rgba(12, 14, 12, 0.0)');
      ctx.fillStyle = dg;
      ctx.fillRect(dx, isBlood ? sz * 0.32 : 0, dw, dh);
    }

    // Net kurumuş kanlı el izi (avuç + 5 sürüklenmiş parmak!)
    const hx = sz * 0.68, hy = splitY - sz * 0.10;
    ctx.save();
    ctx.translate(hx, hy);
    ctx.rotate(-0.18);
    ctx.fillStyle = 'rgba(78, 10, 13, 0.54)';
    ctx.beginPath(); ctx.ellipse(0, 0, 14 * u, 16 * u, 0, 0, Math.PI * 2); ctx.fill();
    [[-11, -18, 4.2, 16], [-4, -23, 4.0, 21], [3, -24, 4.0, 22], [10, -20, 3.8, 18], [-17, -6, 4.2, 12]].forEach(([fx, fy, fw, fh]) => {
      ctx.beginPath(); ctx.ellipse(fx * u, fy * u, fw * u, fh * 0.5 * u, 0.05, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(66, 8, 10, 0.42)';
      ctx.fillRect((fx - 1.4) * u, (fy + 4) * u, 2.8 * u, (26 + Math.random() * 22) * u);
      ctx.fillStyle = 'rgba(78, 10, 13, 0.54)';
    });
    ctx.restore();

    // Tırnak / kazıma izleri + sürüklenme çizgileri
    for (let s = 0; s < 3; s++) {
      const sx = (0.12 + s * 0.28) * sz;
      const sy = splitY + (0.04 + Math.random() * 0.14) * sz;
      ctx.strokeStyle = s === 1 ? 'rgba(84, 14, 16, 0.42)' : 'rgba(10, 12, 10, 0.44)';
      ctx.lineWidth = (2.2 + Math.random()) * u;
      for (let f = 0; f < 4; f++) {
        ctx.beginPath();
        ctx.moveTo(sx + f * 7.5 * u, sy);
        ctx.lineTo(sx + f * 7.5 * u + (Math.random() - 0.5) * 4 * u, sy + (30 + Math.random() * 34) * u);
        ctx.stroke();
      }
    }

    return this._uploadTexture(c, true);
  }

  /**
   * KARANLIK, ÇATLAK VE LEKELİ HASTANE LİNOLYUM ZEMİNİ
   */
  _makeHospitalFloorTexture(sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    const u = sz / 512;
    ctx.fillStyle = '#141919';
    ctx.fillRect(0, 0, sz, sz);
    const n = 4, step = sz / n;
    for (let gx = 0; gx < n; gx++) {
      for (let gy = 0; gy < n; gy++) {
        const alt = (gx + gy) % 2 === 0;
        const j = Math.floor((Math.random() - 0.5) * 8);
        ctx.fillStyle = alt ? `rgb(${36 + j},${42 + j},${41 + j})` : `rgb(${26 + j},${31 + j},${31 + j})`;
        ctx.fillRect(gx * step + 2 * u, gy * step + 2 * u, step - 4 * u, step - 4 * u);
      }
    }
    // Büyük nemli kir, yağ, pas ve kurumuş kan birikintileri (ölçekli!)
    for (let i = 0; i < 16; i++) {
      const px = Math.random() * sz, py = Math.random() * sz;
      const rad = (22 + Math.random() * 52) * u;
      const g = ctx.createRadialGradient(px, py, rad * 0.1, px, py, rad);
      if (i % 5 === 0) {
        g.addColorStop(0, 'rgba(62, 11, 13, 0.42)');
        g.addColorStop(1, 'rgba(62, 11, 13, 0)');
      } else {
        g.addColorStop(0, 'rgba(8, 11, 11, 0.48)');
        g.addColorStop(1, 'rgba(8, 11, 11, 0)');
      }
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(px, py, rad, 0, Math.PI * 2); ctx.fill();
    }
    // Zemin çatlakları & sürtünme çizgileri
    for (let k = 0; k < 6; k++) {
      let x = Math.random() * sz, y = Math.random() * sz;
      ctx.strokeStyle = 'rgba(7, 9, 9, 0.62)';
      ctx.lineWidth = (1.4 + Math.random() * 1.4) * u;
      ctx.beginPath(); ctx.moveTo(x, y);
      for (let s = 0; s < 4; s++) {
        x += (Math.random() - 0.5) * 65 * u;
        y += (Math.random() - 0.5) * 65 * u;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // İnce aşınma benekleri
    for (let i = 0; i < 420; i++) {
      ctx.fillStyle = i % 4 === 0 ? 'rgba(110,118,114,0.06)' : 'rgba(6,8,8,0.18)';
      ctx.fillRect(Math.random() * sz, Math.random() * sz, (3 + Math.random() * 6) * u, (3 + Math.random() * 6) * u);
    }
    return this._uploadTexture(c, true);
  }

  /**
   * ÇÜRÜMÜŞ, SU LEKELİ, EKSİK PANELLİ HASTANE ASMA TAVANI
   */
  _makeHospitalCeilingTexture(sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    const u = sz / 512;
    ctx.fillStyle = '#1b201f';
    ctx.fillRect(0, 0, sz, sz);
    const step = sz / 2;
    for (let x = 0; x < 2; x++) {
      for (let y = 0; y < 2; y++) {
        // Bazen panel eksik/karanlık boşluk gibi durur
        if (x === 1 && y === 0) {
          ctx.fillStyle = '#090c0c';
          ctx.fillRect(x * step + 6 * u, y * step + 6 * u, step - 12 * u, step - 12 * u);
          ctx.strokeStyle = 'rgba(72, 62, 54, 0.35)';
          ctx.lineWidth = 4 * u;
          ctx.beginPath();
          ctx.moveTo(x * step + 18 * u, y * step + step * 0.45);
          ctx.lineTo(x * step + step - 18 * u, y * step + step * 0.45);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#202624';
          ctx.fillRect(x * step + 6 * u, y * step + 6 * u, step - 12 * u, step - 12 * u);
          // Sarı-kahverengi ağır su kaçağı leke halkaları
          const cx = x * step + (0.28 + Math.random() * 0.44) * step;
          const cy = y * step + (0.28 + Math.random() * 0.44) * step;
          const rad = (48 + Math.random() * 68) * u;
          const rg = ctx.createRadialGradient(cx, cy, rad * 0.15, cx, cy, rad);
          rg.addColorStop(0, 'rgba(18, 15, 10, 0.62)');
          rg.addColorStop(0.75, 'rgba(42, 34, 22, 0.35)');
          rg.addColorStop(1, 'rgba(18, 15, 10, 0.0)');
          ctx.fillStyle = rg;
          ctx.beginPath(); ctx.arc(cx, cy, rad, 0, Math.PI * 2); ctx.fill();
        }
        ctx.strokeStyle = '#0c1010';
        ctx.lineWidth = Math.max(3, 6 * u);
        ctx.strokeRect(x * step, y * step, step, step);
      }
    }
    return this._uploadTexture(c, true);
  }

  /**
   * KARANLIK, PASLI VE KİRLİ HASTANE KAPISI
   */
  _makeHospitalDoorTexture(sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    const u = sz / 512;
    ctx.fillStyle = '#2c3532';
    ctx.fillRect(0, 0, sz, sz);
    ctx.strokeStyle = '#101413';
    ctx.lineWidth = Math.max(6, 16 * u);
    ctx.strokeRect(3 * u, 3 * u, sz - 6 * u, sz - 6 * u);
    // Alt paslı çelik tekme sacı
    const kick = ctx.createLinearGradient(0, sz * 0.78, 0, sz * 0.98);
    kick.addColorStop(0, '#3e4444'); kick.addColorStop(0.5, '#525858'); kick.addColorStop(1, '#262a2a');
    ctx.fillStyle = kick;
    ctx.fillRect(sz * 0.06, sz * 0.78, sz * 0.88, sz * 0.20);
    // Üst karanlık çatlak gözetleme camı
    ctx.fillStyle = '#0a1211';
    ctx.fillRect(sz * 0.34, sz * 0.14, sz * 0.32, sz * 0.34);
    ctx.strokeStyle = '#1a201e';
    ctx.lineWidth = Math.max(6, 12 * u);
    ctx.strokeRect(sz * 0.34, sz * 0.14, sz * 0.32, sz * 0.34);
    ctx.strokeStyle = 'rgba(180, 200, 195, 0.22)';
    ctx.lineWidth = 2.2 * u;
    ctx.beginPath();
    ctx.moveTo(sz * 0.38, sz * 0.20); ctx.lineTo(sz * 0.52, sz * 0.31); ctx.lineTo(sz * 0.61, sz * 0.44);
    ctx.moveTo(sz * 0.52, sz * 0.31); ctx.lineTo(sz * 0.42, sz * 0.45);
    ctx.stroke();
    // Ağır kir, pas ve kanlı el lekesi
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = i % 5 === 0 ? 'rgba(66,12,14,0.28)' : 'rgba(12,16,14,0.26)';
      ctx.fillRect(Math.random() * sz, Math.random() * sz, (12 + Math.random() * 24) * u, (10 + Math.random() * 22) * u);
    }
    return this._uploadTexture(c, false);
  }

  /**
   * GERÇEKÇİ HASTANE METAL DOLABI (panjurlu havalandırma + etiket + tutamak + pas)
   */
  _makeLockerTexture(sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#425256';
    ctx.fillRect(0, 0, sz, sz);
    ctx.strokeStyle = '#1a2224';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, sz - 8, sz - 8);
    // Üst havalandırma panjurları (6 adet)
    for (let i = 0; i < 6; i++) {
      const y = sz * 0.10 + i * (sz * 0.036);
      ctx.fillStyle = '#12181a';
      ctx.fillRect(sz * 0.22, y, sz * 0.56, sz * 0.018);
      ctx.fillStyle = 'rgba(180,200,205,0.22)';
      ctx.fillRect(sz * 0.22, y + sz * 0.018, sz * 0.56, 2);
    }
    // Alt panjurlar
    for (let i = 0; i < 4; i++) {
      const y = sz * 0.78 + i * (sz * 0.036);
      ctx.fillStyle = '#12181a';
      ctx.fillRect(sz * 0.22, y, sz * 0.56, sz * 0.018);
    }
    // İsim/Numara plakası
    ctx.fillStyle = '#c8d0c4';
    ctx.fillRect(sz * 0.36, sz * 0.35, sz * 0.28, sz * 0.07);
    ctx.fillStyle = '#1b201c';
    ctx.font = 'bold 14px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('09', sz * 0.5, sz * 0.40);
    // Gömülü kilit/kulp yuvası
    ctx.fillStyle = '#202628';
    ctx.fillRect(sz * 0.74, sz * 0.46, sz * 0.10, sz * 0.14);
    ctx.fillStyle = '#a0adb0';
    ctx.fillRect(sz * 0.77, sz * 0.49, sz * 0.04, sz * 0.08);
    return this._uploadTexture(c, false);
  }

  /**
   * GERÇEKÇİ PVC MANYETİK ERİŞİM KARTI (çip + barkod + fotoğraf + hologram + SEVİYE 3!)
   */
  _makeKeycardTexture() {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 320;
    const ctx = c.getContext('2d');
    // Gövde (açık beyaz-gümüş PVC + üst mavi klinik şerit)
    const bg = ctx.createLinearGradient(0, 0, 512, 320);
    bg.addColorStop(0, '#eef5f7');
    bg.addColorStop(1, '#cfdce2');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 320);
    // Üst şerit
    ctx.fillStyle = '#0d5e63';
    ctx.fillRect(0, 0, 512, 74);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText('BİRİM-09 HASTANESİ', 24, 34);
    ctx.fillStyle = '#8ef5eb';
    ctx.font = 'bold 15px monospace';
    ctx.fillText('ERİŞİM KARTI  ·  SEVİYE 3', 24, 58);
    // Hologram güvenlik rozeti (sağ üst)
    const holo = ctx.createLinearGradient(418, 12, 488, 62);
    holo.addColorStop(0, '#45e3d6'); holo.addColorStop(0.5, '#ffd166'); holo.addColorStop(1, '#9be7ff');
    ctx.fillStyle = holo;
    ctx.fillRect(418, 14, 70, 46);
    // Altın EMV Çip
    ctx.fillStyle = '#d4a62a';
    ctx.fillRect(28, 118, 72, 54);
    ctx.strokeStyle = '#78570e'; ctx.lineWidth = 3;
    ctx.strokeRect(28, 118, 72, 54);
    ctx.beginPath();
    ctx.moveTo(28, 138); ctx.lineTo(100, 138);
    ctx.moveTo(28, 154); ctx.lineTo(100, 154);
    ctx.moveTo(54, 118); ctx.lineTo(54, 172);
    ctx.moveTo(74, 118); ctx.lineTo(74, 172);
    ctx.stroke();
    // Personel fotoğraf kutusu
    ctx.fillStyle = '#243034';
    ctx.fillRect(366, 98, 120, 142);
    ctx.fillStyle = '#8fa4aa';
    ctx.beginPath(); ctx.arc(426, 142, 24, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(426, 202, 40, 32, 0, Math.PI, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#0d5e63'; ctx.lineWidth = 4;
    ctx.strokeRect(366, 98, 120, 142);
    // Kart bilgileri
    ctx.fillStyle = '#182428';
    ctx.font = 'bold 24px monospace';
    ctx.fillText('DR. H. KARAHAN', 124, 134);
    ctx.fillStyle = '#40545a';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('AKUSTİK LABORATUVARI', 124, 162);
    ctx.fillStyle = '#c42e35';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('ID: 09-442-K', 124, 198);
    // Alt manyetik şerit + barkod
    ctx.fillStyle = '#12181a';
    ctx.fillRect(0, 266, 512, 34);
    ctx.fillStyle = '#f2f7f8';
    ctx.fillRect(24, 214, 260, 42);
    ctx.fillStyle = '#0c1012';
    for (let x = 32; x < 274; x += 6) {
      const w = (x * 7) % 5 === 0 ? 4 : 2;
      ctx.fillRect(x, 218, w, 34);
    }
    return this._uploadTexture(c, false);
  }

  /**
   * Prosedürel yükseklik / pürüzlülük / derz AO haritası (R=bump, G=roughness, B=AO)
   */
  _makeDetailMap(kind, sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    const u = sz / 256;
    ctx.fillStyle = kind === 'floor' ? 'rgb(138,148,240)' : 'rgb(128,195,235)';
    ctx.fillRect(0, 0, sz, sz);

    // Granül / sıva / beton mikro yüksekliği
    for (let i = 0; i < 620; i++) {
      const h = 95 + Math.floor(Math.random() * 75);
      const r = kind === 'floor' ? 120 + Math.floor(Math.random() * 75) : 165 + Math.floor(Math.random() * 70);
      const ao = 200 + Math.floor(Math.random() * 55);
      ctx.fillStyle = `rgb(${h},${r},${ao})`;
      ctx.fillRect(Math.random() * sz, Math.random() * sz, (2 + Math.random() * 6) * u, (2 + Math.random() * 6) * u);
    }

    if (kind === 'wall') {
      const splitY = sz * 0.56;
      const cols = 8, rows = 5;
      const tw = sz / cols, th = (sz * 0.36) / rows;
      // Üst soyulmuş mat sıva yüzeyinde nemli yarı-parlak akıntı şeritleri
      for (let d = 0; d < 7; d++) {
        const dx = Math.random() * sz;
        const dw = (8 + Math.random() * 18) * u;
        const dh = splitY * (0.45 + Math.random() * 0.55);
        const dg = ctx.createLinearGradient(dx, 0, dx, dh);
        dg.addColorStop(0, 'rgba(116,74,210,0.48)');
        dg.addColorStop(1, 'rgba(128,195,235,0.0)');
        ctx.fillStyle = dg;
        ctx.fillRect(dx, 0, dw, dh);
      }
      // Alt fayanslar daha parlak/pürüzsüz, derzleri derin ve karanlık AO
      ctx.fillStyle = 'rgb(168,94,245)';
      ctx.fillRect(0, splitY, sz, sz * 0.36);
      // Fayans başına hafif aşınma / pürüzlülük farkı
      for (let col = 0; col < cols; col++) {
        for (let row = 0; row < rows; row++) {
          const rVal = 68 + Math.floor(Math.random() * 58);
          ctx.fillStyle = `rgba(170,${rVal},246,0.52)`;
          ctx.fillRect(col * tw + 1, splitY + row * th + 1, tw - 2, th - 2);
        }
      }
      ctx.strokeStyle = 'rgb(28,242,95)';
      ctx.lineWidth = Math.max(1.5, 2.2 * u);
      for (let col = 0; col <= cols; col++) {
        ctx.beginPath(); ctx.moveTo(col * tw, splitY); ctx.lineTo(col * tw, sz * 0.92); ctx.stroke();
      }
      for (let row = 0; row <= rows; row++) {
        ctx.beginPath(); ctx.moveTo(0, splitY + row * th); ctx.lineTo(sz, splitY + row * th); ctx.stroke();
      }
      // Kabarık çarpma bandı (dado rail — sürtünmeden yarı parlak!)
      ctx.fillStyle = 'rgb(230,96,255)';
      ctx.fillRect(0, splitY - sz * 0.032, sz, sz * 0.048);
      // Derin duvar çatlakları (mat & derin AO)
      ctx.strokeStyle = 'rgb(22,248,88)';
      ctx.lineWidth = 1.6 * u;
      for (let k = 0; k < 5; k++) {
        let x = Math.random() * sz, y = Math.random() * splitY * 0.4;
        ctx.beginPath(); ctx.moveTo(x, y);
        for (let s = 0; s < 5; s++) {
          x += (Math.random() - 0.5) * 32 * u; y += (10 + Math.random() * 20) * u;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else if (kind === 'floor') {
      const cells = 4;
      const cw = sz / cells;
      // Karo bazlı hafif cilalı / yıpranmış roughness farkı
      for (let cy = 0; cy < cells; cy++) {
        for (let cx = 0; cx < cells; cx++) {
          const rf = 108 + Math.floor(Math.random() * 88);
          ctx.fillStyle = `rgba(140,${rf},242,0.58)`;
          ctx.fillRect(cx * cw + 2, cy * cw + 2, cw - 4, cw - 4);
        }
      }
      // Yürüme çizik / aşınma izleri (daha mat veya hafif parlak izler)
      for (let sc = 0; sc < 28; sc++) {
        ctx.strokeStyle = Math.random() > 0.45 ? 'rgba(130,214,226,0.34)' : 'rgba(148,82,240,0.28)';
        ctx.lineWidth = (1 + Math.random() * 2.2) * u;
        const sx0 = Math.random() * sz, sy0 = Math.random() * sz;
        ctx.beginPath(); ctx.moveTo(sx0, sy0);
        ctx.lineTo(sx0 + (Math.random() - 0.5) * 38 * u, sy0 + (Math.random() - 0.5) * 38 * u);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgb(26,242,92)';
      ctx.lineWidth = Math.max(2, 2.6 * u);
      for (let i = 0; i <= cells; i++) {
        ctx.beginPath(); ctx.moveTo(i * cw, 0); ctx.lineTo(i * cw, sz); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * cw); ctx.lineTo(sz, i * cw); ctx.stroke();
      }
      // Nemli / su birikintisi parlak bölgeleri (çok düşük roughness -> gerçekçi ıslak yansıma!)
      for (let p = 0; p < 6; p++) {
        const gx = Math.random() * sz, gy = Math.random() * sz, rr = (24 + Math.random() * 46) * u;
        const g = ctx.createRadialGradient(gx, gy, 2, gx, gy, rr);
        g.addColorStop(0, 'rgba(128,34,230,0.78)');
        g.addColorStop(0.55, 'rgba(130,68,236,0.38)');
        g.addColorStop(1, 'rgba(130,148,240,0.0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(gx, gy, rr, 0, Math.PI * 2); ctx.fill();
      }
    } else if (kind === 'ceiling') {
      const gsz = sz / 4;
      // Akustik tavan panelleri: çoğu mat, birkaç nem lekesi yarı-parlak
      for (let cy = 0; cy < 4; cy++) {
        for (let cx = 0; cx < 4; cx++) {
          const rf = Math.random() > 0.72 ? (135 + Math.floor(Math.random() * 35)) : (214 + Math.floor(Math.random() * 32));
          ctx.fillStyle = `rgba(128,${rf},232,0.55)`;
          ctx.fillRect(cx * gsz + 2, cy * gsz + 2, gsz - 4, gsz - 4);
        }
      }
      ctx.strokeStyle = 'rgb(36,244,108)';
      ctx.lineWidth = Math.max(2, 2.8 * u);
      for (let i = 0; i <= 4; i++) {
        ctx.beginPath(); ctx.moveTo(i * gsz, 0); ctx.lineTo(i * gsz, sz); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, i * gsz); ctx.lineTo(sz, i * gsz); ctx.stroke();
      }
    } else if (kind === 'door') {
      // Metal kapı çerçeve, fırçalanmış çelik & parlak aşınmış kenarlar
      ctx.fillStyle = 'rgb(148,128,235)';
      ctx.fillRect(0, 0, sz, sz);
      for (let y = 0; y < sz; y += 3) {
        const rv = 104 + Math.floor(Math.random() * 52);
        ctx.fillStyle = `rgba(148,${rv},238,0.28)`;
        ctx.fillRect(0, y, sz, 2);
      }
      ctx.strokeStyle = 'rgb(42,232,112)';
      ctx.lineWidth = 3 * u;
      ctx.strokeRect(sz * 0.08, sz * 0.05, sz * 0.84, sz * 0.90);
      ctx.fillStyle = 'rgb(210,82,250)';
      ctx.fillRect(0, sz * 0.48, sz, sz * 0.06);
      ctx.fillRect(0, sz * 0.84, sz, sz * 0.16);
      // Alt köşelerde paslı mat lekeler
      for (let rs = 0; rs < 6; rs++) {
        const rx = Math.random() * sz, ry = sz * (0.68 + Math.random() * 0.30);
        ctx.fillStyle = 'rgba(110,234,200,0.48)';
        ctx.beginPath(); ctx.arc(rx, ry, (10 + Math.random() * 20) * u, 0, Math.PI * 2); ctx.fill();
      }
    }
    return this._uploadTexture(c, kind !== 'door');
  }

  _makeA4PaperTexture(sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    const u = sz / 256;
    // Sararmış, hafif nemli eski A4 rapor kağıdı
    const bg = ctx.createLinearGradient(0, 0, sz, sz);
    bg.addColorStop(0, '#ddd2b5');
    bg.addColorStop(0.55, '#cfc19d');
    bg.addColorStop(1, '#b6a37d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, sz, sz);

    // Kırışma / katlama izleri
    ctx.strokeStyle = 'rgba(72, 58, 40, 0.28)';
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath();
    ctx.moveTo(0, sz * 0.48); ctx.lineTo(sz, sz * 0.51);
    ctx.moveTo(sz * 0.47, 0); ctx.lineTo(sz * 0.52, sz);
    ctx.stroke();

    // Koyu kahverengi nem lekesi
    const st = ctx.createRadialGradient(sz * 0.22, sz * 0.18, 4 * u, sz * 0.22, sz * 0.18, 52 * u);
    st.addColorStop(0, 'rgba(92, 62, 34, 0.32)');
    st.addColorStop(1, 'rgba(92, 62, 34, 0.0)');
    ctx.fillStyle = st;
    ctx.beginPath(); ctx.arc(sz * 0.22, sz * 0.18, 52 * u, 0, Math.PI * 2); ctx.fill();

    // Kurumuş kan lekesi köşede
    const bl = ctx.createRadialGradient(sz * 0.80, sz * 0.78, 3 * u, sz * 0.80, sz * 0.78, 44 * u);
    bl.addColorStop(0, 'rgba(98, 16, 18, 0.58)');
    bl.addColorStop(0.6, 'rgba(76, 14, 14, 0.24)');
    bl.addColorStop(1, 'rgba(76, 14, 14, 0.0)');
    ctx.fillStyle = bl;
    ctx.beginPath(); ctx.arc(sz * 0.80, sz * 0.78, 44 * u, 0, Math.PI * 2); ctx.fill();

    // Üst başlık şeridi & yazı satırları
    ctx.fillStyle = '#241e18';
    ctx.fillRect(sz * 0.12, sz * 0.11, sz * 0.48, 8 * u);
    ctx.fillStyle = 'rgba(34, 28, 22, 0.72)';
    for (let i = 0; i < 9; i++) {
      const ly = sz * (0.24 + i * 0.072);
      const lw = sz * (0.52 + ((i * 37) % 24) * 0.01);
      ctx.fillRect(sz * 0.12, ly, lw, 3.2 * u);
    }
    // Kırmızı onay / acil damgası
    ctx.strokeStyle = 'rgba(130, 22, 22, 0.62)';
    ctx.lineWidth = 2.5 * u;
    ctx.strokeRect(sz * 0.62, sz * 0.09, sz * 0.26, sz * 0.11);
    return this._uploadTexture(c, false);
  }

  _makeGownTexture(sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    const u = sz / 256;
    const g = ctx.createLinearGradient(0, 0, 0, sz);
    g.addColorStop(0, '#7c8a80');
    g.addColorStop(0.45, '#465249');
    g.addColorStop(1, '#151916');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, sz, sz);
    // Derin kumaş kıvrım gölgeleri
    for (let i = 0; i < 16; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(8,12,9,0.28)' : 'rgba(185,200,190,0.08)';
      ctx.fillRect((sz / 16) * i, 0, sz / 32, sz);
    }
    // Ağır kurumuş kan, çamur ve yırtık izleri
    for (let i = 0; i < 68; i++) {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(86,10,12,0.44)' : 'rgba(14,18,14,0.38)';
      ctx.fillRect(Math.random() * sz, sz * 0.22 + Math.random() * sz * 0.78, (4 + Math.random() * 14) * u, (16 + Math.random() * 52) * u);
    }
    return this._uploadTexture(c, false);
  }

  _makeMattressTexture(sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#c4c9be';
    ctx.fillRect(0, 0, sz, sz);
    ctx.strokeStyle = 'rgba(72,82,76,0.35)';
    ctx.lineWidth = 3;
    for (let i = 1; i < 6; i++) {
      ctx.beginPath(); ctx.moveTo(0, (sz * i) / 6); ctx.lineTo(sz, (sz * i) / 6); ctx.stroke();
    }
    for (let i = 0; i < 18; i++) {
      ctx.fillStyle = i % 4 === 0 ? 'rgba(110,36,28,0.14)' : 'rgba(80,88,74,0.16)';
      ctx.beginPath(); ctx.arc(Math.random() * sz, Math.random() * sz, 10 + Math.random() * 20, 0, Math.PI * 2); ctx.fill();
    }
    return this._uploadTexture(c, false);
  }

  _makeBarrelTexture(sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#5a2f22';
    ctx.fillRect(0, 0, sz, sz);
    ctx.fillStyle = '#c47e24';
    ctx.fillRect(0, sz * 0.34, sz, sz * 0.24);
    ctx.fillStyle = '#181414';
    ctx.fillRect(0, sz * 0.31, sz, 6);
    ctx.fillRect(0, sz * 0.58, sz, 6);
    for (let i = 0; i < 60; i++) {
      ctx.fillStyle = 'rgba(24,12,8,0.30)';
      ctx.fillRect(Math.random() * sz, Math.random() * sz, 8, 6);
    }
    return this._uploadTexture(c, false);
  }

  _makeMetalTexture(sz) {
    const c = document.createElement('canvas'); c.width = sz; c.height = sz;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#586468';
    ctx.fillRect(0, 0, sz, sz);
    for (let i = 0; i < 36; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.10)';
      ctx.fillRect(0, Math.random() * sz, sz, 2);
    }
    return this._uploadTexture(c, false);
  }

  _makeBloodDecalTexture(word) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 128);
    ctx.fillStyle = 'rgba(155, 16, 20, 0.88)';
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(word, 128, 52);
    for (let i = 0; i < 16; i++) {
      ctx.fillRect(28 + Math.random() * 200, 60, 2 + Math.random() * 4, 14 + Math.random() * 42);
    }
    return this._uploadTexture(c, false);
  }

  _makeSignTexture(topText, subText, accent) {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#131d1f';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 244, 116);
    ctx.fillStyle = accent;
    ctx.font = 'bold 46px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(topText, 128, 48);
    ctx.fillStyle = '#e6f0f0';
    ctx.font = 'bold 18px sans-serif';
    ctx.fillText(subText, 128, 94);
    return this._uploadTexture(c, false);
  }

  _uploadMesh(builder) {
    const gl = this.gl;
    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(builder.pos), gl.STATIC_DRAW);
    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(builder.norm), gl.STATIC_DRAW);
    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(builder.uv), gl.STATIC_DRAW);
    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(builder.idx), gl.STATIC_DRAW);
    this.resources.buffers.push(posBuf, normBuf, uvBuf, idxBuf);
    return { posBuf, normBuf, uvBuf, idxBuf, count: builder.idx.length };
  }

  _buildWorldGeometry() {
    const walls = makeMeshBuilder(), floors = makeMeshBuilder(), ceilings = makeMeshBuilder();
    const pillarInst = [], pipeInst = [];
    const rows = WORLD_MAP.length, cols = WORLD_MAP[0].length;
    const S = CELL_SIZE, half = S * 0.5, H = WALL_HEIGHT;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (WORLD_MAP[r][c] !== 0) continue;
        const cx = c * S, cz = r * S;
        const x0 = cx - half, x1 = cx + half, z0 = cz - half, z1 = cz + half;
        floors.addQuad([x0, 0, z1], [x1, 0, z1], [x1, 0, z0], [x0, 0, z0], 0, 1, 0, 0, 0, 1, 1);
        ceilings.addQuad([x0, H, z0], [x1, H, z0], [x1, H, z1], [x0, H, z1], 0, -1, 0, 0, 0, 1, 1);
        if (r === 0 || WORLD_MAP[r - 1][c] === 1) {
          walls.addQuad([x0, 0, z0], [x1, 0, z0], [x1, H, z0], [x0, H, z0], 0, 0, 1, 0, 0, 1, 1);
          if ((c + r) % 2 === 0) pillarInst.push(cx, H * 0.5, z0 + 0.04, 0);
        }
        if (r === rows - 1 || WORLD_MAP[r + 1][c] === 1) {
          walls.addQuad([x1, 0, z1], [x0, 0, z1], [x0, H, z1], [x1, H, z1], 0, 0, -1, 0, 0, 1, 1);
          if ((c + r) % 2 === 1) pillarInst.push(cx, H * 0.5, z1 - 0.04, Math.PI);
        }
        if (c === 0 || WORLD_MAP[r][c - 1] === 1) {
          walls.addQuad([x0, 0, z1], [x0, 0, z0], [x0, H, z0], [x0, H, z1], 1, 0, 0, 0, 0, 1, 1);
        }
        if (c === cols - 1 || WORLD_MAP[r][c + 1] === 1) {
          walls.addQuad([x1, 0, z0], [x1, 0, z1], [x1, H, z1], [x1, H, z0], -1, 0, 0, 0, 0, 1, 1);
        }
        if (r === 4 || r === 10 || r === 15) pipeInst.push(cx, H - 0.08, cz, 0);
      }
    }

    this.meshWalls = this._uploadMesh(walls);
    this.meshFloors = this._uploadMesh(floors);
    this.meshCeilings = this._uploadMesh(ceilings);

    const pil = makeCylinderBuilder(8, 0.07, 0.07, H, false);
    this.meshPillar = this._uploadMesh(pil);
    this.pillarCount = pillarInst.length / 4;
    this.pillarInstBuf = this._uploadInstanceBuffer(new Float32Array(pillarInst));

    const beam = makeMeshBuilder(); beam.addBox(0, 0, 0, 0.18, 0.12, S * 0.96, 1.0, 0.4);
    this.meshBeam = this._uploadMesh(beam);
    this.beamCount = pipeInst.length / 4;
    this.beamInstBuf = this._uploadInstanceBuffer(new Float32Array(pipeInst));

    // Pürüzsüz temel primitifler
    const box = makeMeshBuilder(); box.addBox(0, 0, 0, 1, 1, 1, 1, 1);
    this.meshBox = this._uploadMesh(box);
    this.meshSphere = this._uploadMesh(makeSphereBuilder(10, 14));
    this.meshCyl = this._uploadMesh(makeCylinderBuilder(14, 0.5, 0.5, 1.0, true));
    this.meshLimb = this._uploadMesh(makeCylinderBuilder(10, 0.42, 0.5, 1.0, true));
    this.meshCrystal = this._uploadMesh(makeCylinderBuilder(6, 0.02, 0.45, 1.0, true));

    // Gerçekçi insan silueti mesh'leri (kutu DEĞİL!)
    this.meshWomanDress = this._uploadMesh(makeLatheBuilder([
      { y: 0.00, rx: 0.44, rz: 0.34, wave: 0.11 },
      { y: 0.28, rx: 0.36, rz: 0.28, wave: 0.08 },
      { y: 0.62, rx: 0.27, rz: 0.21, wave: 0.05 },
      { y: 0.96, rx: 0.19, rz: 0.15, wave: 0.02 },
    ], 16));
    this.meshWomanTorso = this._uploadMesh(makeLatheBuilder([
      { y: -0.32, rx: 0.15, rz: 0.11, wave: 0 },
      { y: -0.10, rx: 0.18, rz: 0.13, wave: 0 },
      { y: 0.14, rx: 0.22, rz: 0.15, wave: 0 },
      { y: 0.28, rx: 0.24, rz: 0.14, wave: 0 },
      { y: 0.36, rx: 0.10, rz: 0.09, wave: 0 },
    ], 14));
    this.meshHead = this._uploadMesh(makeLatheBuilder([
      { y: -0.16, rx: 0.08, rz: 0.09, wave: 0 },
      { y: -0.08, rx: 0.14, rz: 0.15, wave: 0 },
      { y: 0.04, rx: 0.165, rz: 0.18, wave: 0 },
      { y: 0.16, rx: 0.15, rz: 0.165, wave: 0 },
      { y: 0.24, rx: 0.06, rz: 0.07, wave: 0 },
    ], 14));
    this.meshHairCurtain = this._uploadMesh(makeHairCurtainBuilder());
    this.meshFaceMask = this._uploadMesh(makeCurvedFaceMaskBuilder(12, Math.PI * 0.60, 0.195, 0.38));

    const plane = makeMeshBuilder();
    plane.addQuad([-0.5, -0.5, 0], [0.5, -0.5, 0], [0.5, 0.5, 0], [-0.5, 0.5, 0], 0, 0, 1, 0, 0, 1, 1);
    this.meshPlane = this._uploadMesh(plane);

    const pCount = QUALITY_PRESETS[this.quality].particles;
    const pts = [];
    for (let i = 0; i < pCount; i++) {
      let gx = 1, gz = 1;
      for (let t = 0; t < 24; t++) {
        gx = 1 + Math.floor(Math.random() * (cols - 2));
        gz = 1 + Math.floor(Math.random() * (rows - 2));
        if (WORLD_MAP[gz][gx] === 0) break;
      }
      pts.push(gx * S + (Math.random() - 0.5) * 3.0, 0.5 + Math.random() * 2.7, gz * S + (Math.random() - 0.5) * 3.0);
    }
    const gl = this.gl;
    this.particleBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.particleBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(pts), gl.STATIC_DRAW);
    this.particleCount = pCount;
    this.resources.buffers.push(this.particleBuf);

    const dFace = DOOR_WALL_THICK * 0.5 + 0.032;
    this.signs = [
      // Üst kat kapı pervazları (r=3 -> lintel merkezi z=3.0*S, koridora bakan yüz +dFace)
      { tex: this.tex.signBed, x: 2.0 * S, y: 2.86, z: 3.0 * S + dFace, yaw: 0, sx: 1.12, sy: 0.44, alpha: false },
      { tex: this.tex.signArmory, x: 7.0 * S, y: 2.86, z: 3.0 * S + dFace, yaw: 0, sx: 1.16, sy: 0.44, alpha: false },
      { tex: this.tex.signArchive, x: 12.0 * S, y: 2.86, z: 3.0 * S + dFace, yaw: 0, sx: 1.12, sy: 0.44, alpha: false },
      { tex: this.tex.signMorg, x: 19.0 * S, y: 2.86, z: 3.0 * S + dFace, yaw: 0, sx: 1.18, sy: 0.44, alpha: false },
      // Orta kat: Resepsiyon 202 (r=5 kuzey, r=9 güney) & Ameliyathane 203 (c=17 batı)
      { tex: this.tex.signReception, x: 12.0 * S, y: 2.86, z: 5.0 * S - dFace, yaw: Math.PI, sx: 1.16, sy: 0.44, alpha: false },
      { tex: this.tex.signReception, x: 12.0 * S, y: 2.86, z: 9.0 * S + dFace, yaw: 0, sx: 1.16, sy: 0.44, alpha: false },
      { tex: this.tex.signOper, x: 17.0 * S - dFace, y: 2.86, z: 8.0 * S, yaw: -Math.PI * 0.5, sx: 1.16, sy: 0.44, alpha: false },
      // Güney kanat kapı pervazları (r=14 -> lintel z=14.0*S, güney koridora bakan yüz +dFace)
      { tex: this.tex.signPharm, x: 4.0 * S, y: 2.86, z: 14.0 * S + dFace, yaw: 0, sx: 1.12, sy: 0.44, alpha: false },
      { tex: this.tex.signIcu, x: 12.0 * S, y: 2.86, z: 14.0 * S + dFace, yaw: 0, sx: 1.14, sy: 0.44, alpha: false },
      { tex: this.tex.signBreaker, x: 20.0 * S, y: 2.86, z: 14.0 * S + dFace, yaw: 0, sx: 1.18, sy: 0.44, alpha: false },
      // Alt kat kapı pervazları (r=16 -> lintel z=16.0*S, kuzey koridora bakan yüz -dFace)
      { tex: this.tex.signDark, x: 2.0 * S, y: 2.86, z: 16.0 * S - dFace, yaw: Math.PI, sx: 1.16, sy: 0.44, alpha: false },
      { tex: this.tex.signAcoustic, x: 12.0 * S, y: 2.86, z: 16.0 * S - dFace, yaw: Math.PI, sx: 1.16, sy: 0.44, alpha: false },
      { tex: this.tex.signExit, x: 19.0 * S, y: 2.86, z: 16.0 * S - dFace, yaw: Math.PI, sx: 1.18, sy: 0.44, alpha: false },
      { tex: this.tex.signGreenExit, x: 19.0 * S, y: 2.46, z: 16.0 * S - dFace - 0.01, yaw: Math.PI, sx: 0.72, sy: 0.28, alpha: false, glow: true },
      // Kanlı uyarı yazıları (katı duvarların güney yüzü z=3.5*S / z=9.5*S)
      { tex: this.tex.bloodWarn1, x: 4.5 * S, y: 1.65, z: 3.515 * S, yaw: 0, sx: 1.9, sy: 0.85, alpha: true },
      { tex: this.tex.bloodWarn2, x: 10.0 * S, y: 1.65, z: 3.515 * S, yaw: 0, sx: 2.2, sy: 0.85, alpha: true },
      { tex: this.tex.bloodWarn3, x: 14.5 * S, y: 1.62, z: 9.515 * S, yaw: 0, sx: 2.2, sy: 0.85, alpha: true },
    ];
  }

  _uploadInstanceBuffer(floatData) {
    const gl = this.gl;
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, floatData, gl.STATIC_DRAW);
    this.resources.buffers.push(buf);
    return buf;
  }

  setQuality(qualityKey) {
    if (!QUALITY_PRESETS[qualityKey]) return;
    this.quality = qualityKey;
    const preset = QUALITY_PRESETS[qualityKey];
    document.body.dataset.gfx = qualityKey;
    this.canvas.style.imageRendering = preset.pixelated ? 'pixelated' : 'auto';
    if (this.gl && this._builtTexQuality !== qualityKey) {
      // Eski dokuları temizleyip yeni çözünürlükte (128px / 512px / 1024px) yeniden üret!
      const gl = this.gl;
      for (const t of this.resources.textures) {
        try { gl.deleteTexture(t); } catch (_e) {}
      }
      this.resources.textures = [];
      this.nameTagCache.clear();
      this._buildTextures();
    }
    this.resize();
  }

  resize() {
    const gl = this.gl;
    if (!gl) return;
    const preset = QUALITY_PRESETS[this.quality];
    const baseDpr = Math.max(window.devicePixelRatio || 1, this.quality === 'high' ? 1.85 : 1.0);
    const dpr = Math.min(baseDpr, preset.dprCap);
    const w = Math.max(1, Math.floor((this.canvas.clientWidth || window.innerWidth) * dpr));
    const h = Math.max(1, Math.floor((this.canvas.clientHeight || window.innerHeight) * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    this.cachedAspect = w / h;
    gl.viewport(0, 0, w, h);
    this.lastProjFov = this.currentFov;
    mat4Perspective(this.projMat, (this.currentFov * Math.PI) / 180, this.cachedAspect, 0.08, 74.0);
  }

  triggerEcho() {
    if (this.echoTriggered) return false;
    this.echoTriggered = true;
    this.echoActive = true;
    this.echoTimer = 3.2;
    return true;
  }

  resetEffects() {
    this.echoTriggered = false;
    this.echoActive = false;
    this.echoTimer = 0;
    this.echoAlpha = 0;
  }

  _bindMainAttribs(mesh, prog) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.posBuf);
    gl.enableVertexAttribArray(prog.aPos);
    gl.vertexAttribPointer(prog.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.normBuf);
    gl.enableVertexAttribArray(prog.aNorm);
    gl.vertexAttribPointer(prog.aNorm, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, mesh.uvBuf);
    gl.enableVertexAttribArray(prog.aUv);
    gl.vertexAttribPointer(prog.aUv, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, mesh.idxBuf);
  }

  setBrightness(val) {
    const n = Number(val);
    if (!Number.isFinite(n)) return this.brightness;
    this.brightness = Math.max(0.55, Math.min(1.65, n));
    return this.brightness;
  }

  _setSharedLighting(prog, camPos, flashPos, flashDir, flashPower, stalker, alarmActive, jumpscare, muzzleFlash) {
    const gl = this.gl;
    const preset = QUALITY_PRESETS[this.quality];
    const br = this.brightness || 1.12;
    gl.uniformMatrix4fv(prog.uProj, false, this.projMat);
    gl.uniformMatrix4fv(prog.uView, false, this.viewMat);
    gl.uniform3f(prog.uCamPos, camPos[0], camPos[1], camPos[2]);
    gl.uniform3f(
      prog.uFogColor,
      jumpscare > 0 ? 0.12 : alarmActive ? 0.056 : 0.016,
      jumpscare > 0 ? 0.010 : alarmActive ? 0.014 : 0.022,
      jumpscare > 0 ? 0.010 : alarmActive ? 0.016 : 0.026
    );
    gl.uniform1f(prog.uFogDensity, jumpscare > 0 ? 0.036 : preset.fogDensity);
    // Dengeli, ürkütücü ama oynanabilir hastane ortam ışığı (Parlaklık kaydırıcısına bağlı!)
    gl.uniform3f(prog.uAmbSky, alarmActive ? 0.24 : 0.16, alarmActive ? 0.09 : 0.19, alarmActive ? 0.09 : 0.19);
    gl.uniform3f(prog.uAmbGround, alarmActive ? 0.12 : 0.08, alarmActive ? 0.045 : 0.095, alarmActive ? 0.045 : 0.095);
    gl.uniform1f(prog.uExposure, 1.18 * br);
    gl.uniform1f(prog.uAmbientMult, 0.72 + br * 0.38);
    gl.uniform1f(prog.uHasBump, 0.0);
    gl.uniform1f(prog.uBumpStrength, 0.0);
    if (prog.uBumpTex) gl.uniform1i(prog.uBumpTex, 1);
    gl.uniform1f(prog.uRimStrength, 0.0);
    gl.uniform3f(prog.uRimColor, 0, 0, 0);
    gl.uniform1f(prog.uSkipGrime, 0.0);
    if (prog.uRoughness) gl.uniform1f(prog.uRoughness, -1.0);
    if (prog.uMetallic) gl.uniform1f(prog.uMetallic, 0.0);
    if (prog.uTime) gl.uniform1f(prog.uTime, this.time || 0);
    if (prog.uTension) {
      let sTen = jumpscare > 0 ? 1.0 : alarmActive ? 0.42 : 0.0;
      if (stalker && stalker.state !== 'FROZEN') {
        const sd = Math.hypot((stalker.x || 0) - camPos[0], (stalker.z || 0) - camPos[2]);
        const nearT = Math.max(0, Math.min(1, 1 - sd / 14));
        const chaseT = stalker.state === 'CHASE' ? 0.78 : nearT * 0.65;
        sTen = Math.max(sTen, chaseT);
      }
      gl.uniform1f(prog.uTension, this.quality === 'low' ? sTen * 0.35 : sTen);
    }

    gl.uniform3f(prog.uFlashPos, flashPos[0], flashPos[1], flashPos[2]);
    gl.uniform3f(prog.uFlashDir, flashDir[0], flashDir[1], flashDir[2]);
    gl.uniform1f(prog.uFlashIntensity, flashPower);

    if (muzzleFlash > 0.01) {
      this.lightPos[0] = camPos[0] + flashDir[0] * 0.9;
      this.lightPos[1] = camPos[1];
      this.lightPos[2] = camPos[2] + flashDir[2] * 0.9;
      this.lightCol[0] = 4.2; this.lightCol[1] = 2.6; this.lightCol[2] = 0.95;
    } else {
      let nearestLamp = this.lamps[0], bestD = Infinity;
      for (let i = 0; i < this.lamps.length; i++) {
        const l = this.lamps[i];
        const d = (l.x - camPos[0]) * (l.x - camPos[0]) + (l.z - camPos[2]) * (l.z - camPos[2]);
        if (d < bestD) { bestD = d; nearestLamp = l; }
      }
      const nPulse = Math.sin(this.time * 13.7) * Math.cos(this.time * 23.3);
      const flick = this.echoActive || stalker.state === 'CHASE'
        ? 0.42 + Math.abs(Math.sin(this.time * 29 + nPulse * 2.1)) * 0.88
        : 1.12 + nPulse * 0.09 + Math.sin(this.time * 3.1) * 0.08;
      this.lightPos[0] = nearestLamp.x; this.lightPos[1] = nearestLamp.y; this.lightPos[2] = nearestLamp.z;
      this.lightCol[0] = nearestLamp.color[0] * flick;
      this.lightCol[1] = nearestLamp.color[1] * flick;
      this.lightCol[2] = nearestLamp.color[2] * flick;
    }

    const pulse = 0.78 + Math.sin(this.time * 2.5) * 0.22;
    this.lightPos[3] = 12.0 * CELL_SIZE; this.lightPos[4] = 2.1; this.lightPos[5] = 17.2 * CELL_SIZE;
    this.lightCol[3] = 0.18 * pulse; this.lightCol[4] = 0.98 * pulse; this.lightCol[5] = 0.92 * pulse;

    if (jumpscare > 0) {
      const st = Math.sin(this.time * 76) > 0 ? 4.4 : 1.5;
      this.lightPos[6] = camPos[0]; this.lightPos[7] = camPos[1]; this.lightPos[8] = camPos[2];
      this.lightCol[6] = st; this.lightCol[7] = st * 0.28; this.lightCol[8] = st * 0.22;
    } else if (stalker.state === 'FROZEN') {
      const fzPulse = 1.2 + Math.sin(this.time * 8.0) * 0.3;
      this.lightPos[6] = stalker.x; this.lightPos[7] = 1.9; this.lightPos[8] = stalker.z;
      this.lightCol[6] = 0.24 * fzPulse; this.lightCol[7] = 1.5 * fzPulse; this.lightCol[8] = 1.95 * fzPulse;
    } else {
      const boost = stalker.state === 'CHASE' ? 1.8 : 0.9;
      this.lightPos[6] = stalker.x; this.lightPos[7] = 2.0; this.lightPos[8] = stalker.z;
      this.lightCol[6] = (stalker.state === 'CHASE' ? 1.05 : 0.42) * boost;
      this.lightCol[7] = (stalker.state === 'CHASE' ? 0.24 : 0.88) * boost;
      this.lightCol[8] = (stalker.state === 'CHASE' ? 0.20 : 0.56) * boost;
    }

    const ep = alarmActive ? (Math.sin(this.time * 6.5) > 0 ? 2.4 : 0.3) : 0.9;
    this.lightPos[9] = 22.0 * CELL_SIZE; this.lightPos[10] = 2.5; this.lightPos[11] = 17.1 * CELL_SIZE;
    this.lightCol[9] = alarmActive ? ep : 0.95;
    this.lightCol[10] = alarmActive ? ep * 0.16 : 0.32;
    this.lightCol[11] = alarmActive ? 0.14 : 0.28;

    gl.uniform3fv(prog.uLightPos, this.lightPos);
    gl.uniform3fv(prog.uLightColor, this.lightCol);
    gl.uniform1f(prog.uSpecStrength, preset.specPower);
  }

  _bindBump(tex, strength = 2.0) {
    const gl = this.gl;
    const p = this.mainProg;
    if (!tex || !p.uBumpTex || this.quality === 'low') {
      gl.uniform1f(p.uHasBump, 0.0);
      return;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(p.uBumpTex, 1);
    gl.uniform1f(p.uHasBump, 1.0);
    gl.uniform1f(p.uBumpStrength, strength);
    gl.activeTexture(gl.TEXTURE0);
  }

  _clearBump() {
    const gl = this.gl;
    if (this.mainProg && this.mainProg.uHasBump) gl.uniform1f(this.mainProg.uHasBump, 0.0);
  }

  _drawMesh(mesh, x, y, z, yaw, pitch, sx, sy, sz, tex, tint, emissive = [0, 0, 0], alpha = 1.0, rim = 0, rimCol = [0, 0, 0]) {
    const gl = this.gl;
    const p = this.mainProg;
    this._bindMainAttribs(mesh, p);
    mat4TRS(this.tmpMat, x, y, z, yaw, pitch, sx, sy, sz);
    gl.uniformMatrix4fv(p.uModel, false, this.tmpMat);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(p.uTex, 0);
    gl.uniform3f(p.uTint, tint[0], tint[1], tint[2]);
    gl.uniform3f(p.uEmissive, emissive[0], emissive[1], emissive[2]);
    gl.uniform1f(p.uAlpha, alpha);
    gl.uniform1f(p.uSkipGrime, 0.0);
    gl.uniform1f(p.uRimStrength, rim);
    gl.uniform3f(p.uRimColor, rimCol[0], rimCol[1], rimCol[2]);
    gl.drawElements(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0);
  }

  _drawGlbModel(model, x, y, z, yaw, pitch, sx, sy, sz, tint = [1, 1, 1], emissive = [0, 0, 0], alpha = 1.0, rim = 0, rimCol = [0, 0, 0]) {
    if (!model || !model.parts) return false;
    const gl = this.gl;
    const p = this.mainProg;
    this._clearBump();
    mat4TRS(this.tmpMat, x, y, z, yaw, pitch, sx, sy, sz);
    gl.uniformMatrix4fv(p.uModel, false, this.tmpMat);
    gl.uniform3f(p.uEmissive, emissive[0], emissive[1], emissive[2]);
    gl.uniform1f(p.uAlpha, alpha);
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
      gl.bindTexture(gl.TEXTURE_2D, part.tex || this.tex.white);
      gl.uniform1i(p.uTex, 0);
      gl.uniform3f(p.uTint, part.color[0] * tint[0], part.color[1] * tint[1], part.color[2] * tint[2]);
      if (p.uRoughness) gl.uniform1f(p.uRoughness, part.roughness !== undefined ? part.roughness : 0.68);
      if (p.uMetallic) gl.uniform1f(p.uMetallic, part.metallic !== undefined ? part.metallic : 0.0);
      gl.drawElements(gl.TRIANGLES, part.count, part.indexType, 0);
      if (part.doubleSided) gl.enable(gl.CULL_FACE);
    }
    gl.uniform1f(p.uSkipGrime, 0.0);
    if (p.uRoughness) gl.uniform1f(p.uRoughness, -1.0);
    if (p.uMetallic) gl.uniform1f(p.uMetallic, 0.0);
    return true;
  }

  _drawInstanced(mesh, instBuf, count, tex, tint) {
    if (count <= 0) return;
    const gl = this.gl;
    const p = this.instProg;
    this._bindMainAttribs(mesh, p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(p.uTex, 0);
    gl.uniform3f(p.uTint, tint[0], tint[1], tint[2]);
    gl.uniform3f(p.uEmissive, 0, 0, 0);
    gl.uniform1f(p.uAlpha, 1.0);
    gl.uniform1f(p.uRimStrength, 0.0);
    if (this.isWebGL2) {
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.enableVertexAttribArray(p.aInstPos);
      gl.vertexAttribPointer(p.aInstPos, 4, gl.FLOAT, false, 0, 0);
      gl.vertexAttribDivisor(p.aInstPos, 1);
      gl.drawElementsInstanced(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0, count);
      gl.vertexAttribDivisor(p.aInstPos, 0);
      gl.disableVertexAttribArray(p.aInstPos);
    } else if (this.instExt) {
      gl.bindBuffer(gl.ARRAY_BUFFER, instBuf);
      gl.enableVertexAttribArray(p.aInstPos);
      gl.vertexAttribPointer(p.aInstPos, 4, gl.FLOAT, false, 0, 0);
      this.instExt.vertexAttribDivisorANGLE(p.aInstPos, 1);
      this.instExt.drawElementsInstancedANGLE(gl.TRIANGLES, mesh.count, gl.UNSIGNED_SHORT, 0, count);
      this.instExt.vertexAttribDivisorANGLE(p.aInstPos, 0);
      gl.disableVertexAttribArray(p.aInstPos);
    }
  }

  /**
   * GERÇEKÇİ 3D HASTANE YATAĞI — Altı tamamen açık (0.64m yüksekliğinde)!
   * Tekerlekler y=0.00'a tam basar, şilte 0.72..0.90 -> göz y=0.28 iken tertemiz görüş!
   */
  _drawHospitalBed(bx, bz, yaw = 0) {
    if (this.models.stretcher) {
      // Kullanıcı GLB hastane sedyesi/yatağı (biraz yüksek alt boşluk -> alttan net ve temiz görüş!)
      this._drawGlbModel(this.models.stretcher, bx, 0, bz, yaw + Math.PI * 0.5, 0, 1.02, 1.12, 1.02, [0.95, 0.96, 0.94]);
      return;
    }
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const pt = (lx, lz) => [bx + lx * c + lz * s, bz - lx * s + lz * c];
    const chrome = [0.76, 0.80, 0.82];
    const sheet = [0.90, 0.92, 0.88];
    const blanket = [0.30, 0.48, 0.44];
    // 4 yuvarlak ayak + tekerlek (taban tam y = 0.00!)
    [[-0.56, -0.98], [0.56, -0.98], [-0.56, 0.98], [0.56, 0.98]].forEach(([lx, lz]) => {
      const [wx, wz] = pt(lx, lz);
      this._drawMesh(this.meshSphere, wx, 0.055, wz, 0, 0, 0.11, 0.11, 0.11, this.tex.metal, [0.16, 0.18, 0.20]);
      this._drawMesh(this.meshCyl, wx, 0.37, wz, yaw, 0, 0.058, 0.56, 0.058, this.tex.metal, chrome);
    });
    // Altı boş çelik karyola (alt yüzey 0.64m -> oyuncu gözü 0.28m rahatça sığar!)
    this._drawMesh(this.meshBox, bx, 0.68, bz, yaw, 0, 1.24, 0.08, 2.08, this.tex.metal, [0.42, 0.48, 0.50]);
    this._drawMesh(this.meshBox, bx, 0.82, bz, yaw, 0, 1.18, 0.20, 2.00, this.tex.mattress, sheet);
    const [blX, blZ] = pt(0, 0.34);
    this._drawMesh(this.meshBox, blX, 0.94, blZ, yaw, 0, 1.22, 0.08, 1.24, this.tex.gown, blanket);
    const [pilX, pilZ] = pt(0, -0.72);
    this._drawMesh(this.meshSphere, pilX, 0.98, pilZ, yaw, 0, 0.80, 0.20, 0.40, this.tex.mattress, [0.95, 0.95, 0.90]);
    // Başlık & ayak korkulukları (ayaklarla birebir birleşik!)
    const [hdX, hdZ] = pt(0, -0.98);
    this._drawMesh(this.meshCyl, hdX, 1.14, hdZ, yaw, Math.PI * 0.5, 0.055, 1.18, 0.055, this.tex.metal, chrome);
    const [ftX, ftZ] = pt(0, 0.98);
    this._drawMesh(this.meshCyl, ftX, 0.96, ftZ, yaw, Math.PI * 0.5, 0.055, 1.18, 0.055, this.tex.metal, chrome);
    // Serum askısı (yere tam oturan taban!)
    const [ivX, ivZ] = pt(-0.82, -0.82);
    this._drawMesh(this.meshCyl, ivX, 0.03, ivZ, 0, 0, 0.32, 0.06, 0.32, this.tex.metal, [0.40, 0.44, 0.46]);
    this._drawMesh(this.meshCyl, ivX, 0.96, ivZ, 0, 0, 0.034, 1.88, 0.034, this.tex.metal, chrome);
    this._drawMesh(this.meshCyl, ivX, 1.82, ivZ, 0, Math.PI * 0.5, 0.024, 0.34, 0.024, this.tex.metal, chrome);
    this._drawMesh(this.meshSphere, ivX + 0.14, 1.62, ivZ, 0, 0, 0.10, 0.20, 0.08, this.tex.white, [0.68, 0.90, 0.96], [0.06, 0.14, 0.16], 0.82);
  }

  /**
   * GERÇEKÇİ İÇİ BOŞ 5 PANELLİ METAL DOLAP — Duvara 0.00m sıfır oturtulmuş!
   * İçine saklanınca ön kapak gizlenir ve sadece yan çerçeve + panjur çubukları kalır (tam görüş!)
   */
  _drawMetalLocker(lx, lz, yaw = 0, isHidingHere = false) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const pt = (rx, fz) => [lx + rx * c + fz * s, lz - rx * s + fz * c];
    const bodyCol = [0.34, 0.41, 0.44];
    const trimCol = [0.20, 0.25, 0.27];
    const rustCol = [0.42, 0.26, 0.18];
    const chrome = [0.76, 0.80, 0.82];
    const W = 1.02, D = 0.72, H = 2.28, T = 0.055;

    // Taban kaidesi + ön paslı tekmelik + eğimli toz kapağı
    this._drawMesh(this.meshBox, lx, 0.045, lz, yaw, 0, W + 0.02, 0.09, D + 0.02, this.tex.metal, trimCol);
    this._drawMesh(this.meshBox, lx, H - T * 0.5, lz, yaw, 0, W + 0.03, T + 0.02, D + 0.03, this.tex.metal, trimCol);
    const [capX, capZ] = pt(0, -0.02);
    this._drawMesh(this.meshBox, capX, H + 0.07, capZ, yaw, -0.22, W + 0.02, 0.08, D * 0.98, this.tex.metal, rustCol);
    // Arka, sol, sağ kalın sac duvarlar + üst/alt köşe çerçeve şeritleri
    const [bkX, bkZ] = pt(0, -D * 0.5 + T * 0.5);
    this._drawMesh(this.meshBox, bkX, H * 0.5, bkZ, yaw, 0, W, H, T, this.tex.metal, bodyCol);
    const [ltX, ltZ] = pt(-W * 0.5 + T * 0.5, 0);
    const [rtX, rtZ] = pt(W * 0.5 - T * 0.5, 0);
    this._drawMesh(this.meshBox, ltX, H * 0.5, ltZ, yaw, 0, T, H, D, this.tex.metal, bodyCol);
    this._drawMesh(this.meshBox, rtX, H * 0.5, rtZ, yaw, 0, T, H, D, this.tex.metal, bodyCol);
    // Ön dikey köşe direkleri (derinlik ve perçin görünümü)
    const [flX, flZ] = pt(-W * 0.46, D * 0.5 - 0.02);
    const [frX, frZ] = pt(W * 0.46, D * 0.5 - 0.02);
    this._drawMesh(this.meshBox, flX, H * 0.5, flZ, yaw, 0, 0.055, H - 0.06, 0.065, this.tex.metal, trimCol);
    this._drawMesh(this.meshBox, frX, H * 0.5, frZ, yaw, 0, 0.055, H - 0.06, 0.065, this.tex.metal, trimCol);

    if (!isHidingHere) {
      // Dışarıdan görünüm: girintili panjurlu sac kapak, havalandırma yarıkları, etiket, asma kilit mandalı ve pas/kan izi!
      const [drX, drZ] = pt(0, D * 0.5 - 0.032);
      this._drawMesh(this.meshBox, drX, H * 0.5, drZ, yaw, 0, W - 0.11, H - 0.16, 0.045, this.tex.locker, [0.92, 0.96, 0.98]);
      // Üst & alt 3D eğik panjur çıtaları
      for (let v = 0; v < 4; v++) {
        const [vx, vz] = pt(0, D * 0.5 - 0.002);
        this._drawMesh(this.meshBox, vx, 1.98 - v * 0.068, vz, yaw, 0.25, W - 0.30, 0.026, 0.024, this.tex.metal, [0.14, 0.18, 0.20]);
        this._drawMesh(this.meshBox, vx, 0.54 - v * 0.062, vz, yaw, 0.25, W - 0.30, 0.024, 0.022, this.tex.metal, [0.14, 0.18, 0.20]);
      }
      // Numara plakası
      const [plX, plZ] = pt(0, D * 0.5 + 0.004);
      this._drawMesh(this.meshBox, plX, 2.09, plZ, yaw, 0, 0.22, 0.07, 0.015, this.tex.metal, [0.68, 0.58, 0.36]);
      // Köşe menteşeleri
      [0.42, 1.16, 1.88].forEach((hy) => {
        const [mX, mZ] = pt(-W * 0.43, D * 0.5 + 0.005);
        this._drawMesh(this.meshCyl, mX, hy, mZ, yaw, 0, 0.028, 0.10, 0.028, this.tex.metal, chrome);
      });
      // Gömme kulp, mandal ve küçük asma kilit
      const [hx, hz] = pt(0.30, D * 0.5 + 0.006);
      this._drawMesh(this.meshBox, hx, 1.14, hz, yaw, 0, 0.075, 0.24, 0.022, this.tex.metal, [0.16, 0.19, 0.21]);
      const [lX, lZ] = pt(0.30, D * 0.5 + 0.028);
      this._drawMesh(this.meshCyl, lX, 1.16, lZ, yaw, 0, 0.024, 0.14, 0.024, this.tex.metal, chrome);
      this._drawMesh(this.meshBox, lX, 1.05, lZ + 0.01 * c, yaw, 0, 0.055, 0.062, 0.026, this.tex.metal, [0.58, 0.44, 0.20]);
      // Alt kısımda kurumuş koyu kan / pas lekesi
      const [bX, bZ] = pt(-0.18, D * 0.5 - 0.004);
      this._drawMesh(this.meshBox, bX, 0.78, bZ, yaw, 0.08, 0.22, 0.36, 0.01, this.tex.white, [0.34, 0.06, 0.06]);
    } else {
      // İçeriden bakarken: ön yüz açık + ince üst/alt panjur çıtaları -> dışarıyı net gör!
      const [barX, barZ] = pt(0, D * 0.5 - 0.02);
      this._drawMesh(this.meshBox, barX, 2.02, barZ, yaw, 0, W - 0.08, 0.055, 0.036, this.tex.metal, trimCol);
      this._drawMesh(this.meshBox, barX, 1.18, barZ, yaw, 0, W - 0.08, 0.04, 0.036, this.tex.metal, trimCol);
    }
  }

  /**
   * DETAYLI VE KORKUTUCU HASTANE KAPILARI (Çelik kasa, hidrolik kapatıcı, kırık camlı gözetleme penceresi,
   * paslanmaz tekmelik, kol kilidi, menteşeler ve kan izi!)
   */
  _drawDoors(puzzles) {
    if (!puzzles || !puzzles.doors) return;
    const doorH = 2.40;
    const wingLen = (CELL_SIZE - DOOR_WIDTH) * 0.5 + 0.08;
    const wingCenterOffset = DOOR_HALF + (CELL_SIZE - DOOR_WIDTH) * 0.25;
    const frameTint = [0.22, 0.27, 0.28];
    const steelTint = [0.46, 0.50, 0.52];
    const brassTint = [0.76, 0.66, 0.42];
    const leafW = DOOR_WIDTH - 0.05;

    const drawLeafDetails = (cx, cz, yaw, fwdX, fwdZ, rightX, rightZ) => {
      // Ana çelik/ahşap kapı kanadı (bump/pürüzlülük ile!)
      this._bindBump(this.tex.bumpDoor, 2.2);
      this._drawMesh(this.meshBox, cx, doorH * 0.5, cz, yaw, 0, leafW, doorH - 0.02, 0.092, this.tex.door, [0.84, 0.88, 0.86]);
      this._clearBump();
      // Alt paslanmaz çelik tekmelik (kick plate)
      this._drawMesh(this.meshBox, cx, 0.20, cz, yaw, 0, leafW - 0.04, 0.34, 0.106, this.tex.metal, [0.36, 0.40, 0.42]);
      // Üst gözetleme penceresi koyu çelik çerçevesi + loş kirli/kırık cam
      this._drawMesh(this.meshBox, cx, 1.72, cz, yaw, 0, 0.44, 0.60, 0.108, this.tex.metal, [0.16, 0.20, 0.22]);
      this._drawMesh(this.meshBox, cx, 1.72, cz, yaw, 0, 0.34, 0.50, 0.114, this.tex.white, [0.24, 0.34, 0.34], [0.04, 0.08, 0.08]);
      // Çatlak cam çizgisi (diyagonal ince siyah hat)
      this._drawMesh(this.meshBox, cx, 1.70, cz, yaw, 0.55, 0.014, 0.46, 0.118, this.tex.white, [0.05, 0.07, 0.08]);
      // Orta yatay takviye/çarpma bandı
      this._drawMesh(this.meshBox, cx, 1.06, cz, yaw, 0, leafW - 0.03, 0.12, 0.104, this.tex.metal, [0.22, 0.26, 0.28]);
      // İki yüz için kollu hastane kapı kolu + kilit rozeti
      const kx = cx + rightX * (leafW * 0.36);
      const kz = cz + rightZ * (leafW * 0.36);
      this._drawMesh(this.meshBox, kx, 1.04, kz, yaw, 0, 0.07, 0.22, 0.112, this.tex.metal, [0.20, 0.23, 0.25]);
      this._drawMesh(this.meshBox, kx - rightX * 0.05, 1.06, kz - rightZ * 0.05, yaw, 0, 0.15, 0.034, 0.22, this.tex.white, brassTint, [0.10, 0.08, 0.03]);
      // Üst hidrolik kapı kapatıcı kutu + mafsal kolu
      const clX = cx - rightX * (leafW * 0.26);
      const clZ = cz - rightZ * (leafW * 0.26);
      this._drawMesh(this.meshBox, clX, doorH - 0.14, clZ, yaw, 0, 0.28, 0.085, 0.135, this.tex.metal, steelTint);
      // Menteşe tarafı 2 ağır silindir menteşe
      const mOff = leafW * 0.48;
      [0.44, 1.92].forEach((hy) => {
        this._drawMesh(this.meshCyl, cx - rightX * mOff, hy, cz - rightZ * mOff, yaw, 0, 0.042, 0.14, 0.042, this.tex.metal, [0.24, 0.27, 0.29]);
      });
      // Kurumuş kan lekesi (kol hizası yakınında ürpertici detay)
      this._drawMesh(this.meshBox, cx + rightX * 0.16, 1.24, cz + rightZ * 0.16, yaw, 0.12, 0.18, 0.24, 0.100, this.tex.white, [0.32, 0.06, 0.06]);
      void fwdX; void fwdZ;
    };

    for (let i = 0; i < puzzles.doors.length; i++) {
      const d = puzzles.doors[i];
      const a = d.angle || 0;
      const hxOff = DOOR_HALF - 0.02;
      if (d.axis === 'x') {
        this._drawMesh(this.meshBox, d.x - wingCenterOffset, WALL_HEIGHT * 0.5, d.z, 0, 0, wingLen, WALL_HEIGHT, DOOR_WALL_THICK, this.tex.wall, [0.95, 0.98, 0.96]);
        this._drawMesh(this.meshBox, d.x + wingCenterOffset, WALL_HEIGHT * 0.5, d.z, 0, 0, wingLen, WALL_HEIGHT, DOOR_WALL_THICK, this.tex.wall, [0.95, 0.98, 0.96]);
        this._drawMesh(this.meshBox, d.x, (WALL_HEIGHT + doorH) * 0.5, d.z, 0, 0, DOOR_WIDTH + 0.06, WALL_HEIGHT - doorH, DOOR_WALL_THICK, this.tex.wall, [0.92, 0.95, 0.94]);
        // Çelik gömme kasa + zemin eşiği
        this._drawMesh(this.meshBox, d.x - DOOR_HALF, doorH * 0.5, d.z, 0, 0, 0.12, doorH + 0.04, DOOR_WALL_THICK + 0.08, this.tex.metal, frameTint);
        this._drawMesh(this.meshBox, d.x + DOOR_HALF, doorH * 0.5, d.z, 0, 0, 0.12, doorH + 0.04, DOOR_WALL_THICK + 0.08, this.tex.metal, frameTint);
        this._drawMesh(this.meshBox, d.x, doorH + 0.035, d.z, 0, 0, DOOR_WIDTH + 0.24, 0.12, DOOR_WALL_THICK + 0.08, this.tex.metal, frameTint);
        this._drawMesh(this.meshBox, d.x, 0.014, d.z, 0, 0, DOOR_WIDTH + 0.08, 0.028, DOOR_WALL_THICK + 0.08, this.tex.metal, [0.30, 0.34, 0.36]);
        const hx = d.x - hxOff, hz = d.z;
        const cx = hx + Math.cos(a) * DOOR_HALF;
        const cz = hz - Math.sin(a) * DOOR_HALF;
        drawLeafDetails(cx, cz, a, Math.sin(a), Math.cos(a), Math.cos(a), -Math.sin(a));
      } else {
        this._drawMesh(this.meshBox, d.x, WALL_HEIGHT * 0.5, d.z - wingCenterOffset, 0, 0, DOOR_WALL_THICK, WALL_HEIGHT, wingLen, this.tex.wall, [0.95, 0.98, 0.96]);
        this._drawMesh(this.meshBox, d.x, WALL_HEIGHT * 0.5, d.z + wingCenterOffset, 0, 0, DOOR_WALL_THICK, WALL_HEIGHT, wingLen, this.tex.wall, [0.95, 0.98, 0.96]);
        this._drawMesh(this.meshBox, d.x, (WALL_HEIGHT + doorH) * 0.5, d.z, 0, 0, DOOR_WALL_THICK, WALL_HEIGHT - doorH, DOOR_WIDTH, this.tex.wall, [0.92, 0.95, 0.94]);
        this._drawMesh(this.meshBox, d.x, doorH * 0.5, d.z - DOOR_HALF, 0, 0, DOOR_WALL_THICK + 0.08, doorH + 0.04, 0.12, this.tex.metal, frameTint);
        this._drawMesh(this.meshBox, d.x, doorH * 0.5, d.z + DOOR_HALF, 0, 0, DOOR_WALL_THICK + 0.08, doorH + 0.04, 0.12, this.tex.metal, frameTint);
        this._drawMesh(this.meshBox, d.x, doorH + 0.035, d.z, 0, 0, DOOR_WALL_THICK + 0.08, 0.12, DOOR_WIDTH + 0.24, this.tex.metal, frameTint);
        this._drawMesh(this.meshBox, d.x, 0.014, d.z, 0, 0, DOOR_WALL_THICK + 0.08, 0.028, DOOR_WIDTH + 0.08, this.tex.metal, [0.30, 0.34, 0.36]);
        const hx = d.x, hz = d.z - hxOff;
        const yaw = -Math.PI * 0.5 + a;
        const cx = hx + Math.sin(a) * DOOR_HALF;
        const cz = hz + Math.cos(a) * DOOR_HALF;
        drawLeafDetails(cx, cz, yaw, Math.sin(yaw), Math.cos(yaw), Math.cos(yaw), -Math.sin(yaw));
      }
    }
  }

  render(dt, player, stalker, puzzles, alarmActive, jumpscareFactor = 0, shakeAmount = 0, remotePlayers = []) {
    this.time += dt;
    if (this.echoActive) {
      this.echoTimer -= dt;
      this.echoAlpha = Math.max(0, Math.min(0.65, this.echoTimer * 0.45));
      if (this.echoTimer <= 0) { this.echoActive = false; this.echoAlpha = 0; }
    }

    const gl = this.gl;
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    const targetFov = jumpscareFactor > 0
      ? 48 + Math.sin(this.time * 74) * 9
      : (player.sprinting && player.moving ? 78 : player.hidingSpot ? 68 : 68) + (player.fovPunch || 0);
    this.currentFov += (targetFov - this.currentFov) * Math.min(1, dt * 11);
    if (Math.abs(this.currentFov - this.lastProjFov) > 0.12) {
      this.lastProjFov = this.currentFov;
      mat4Perspective(this.projMat, (this.currentFov * Math.PI) / 180, this.cachedAspect, 0.08, 68.0);
    }

    let camX, camY, camZ, fx, fy, fz, upX = 0, upY = 1, upZ = 0;
    let flashPos, flashDir, flashPower;
    let rs = stalker;
    const muzzleFlash = player.muzzleFlash || 0;

    if (jumpscareFactor > 0) {
      const lungeDist = 1.18 - Math.min(1, jumpscareFactor * 2.15) * 0.60;
      const sx = Math.sin(this.time * 98) * 0.12 * jumpscareFactor;
      const sy = Math.cos(this.time * 108) * 0.09 * jumpscareFactor;
      camX = player.x + sx; camY = 1.92 + sy; camZ = player.z;
      fx = -Math.sin(player.yaw); fy = 0.05; fz = -Math.cos(player.yaw);
      rs = {
        ...stalker,
        x: camX + fx * lungeDist, z: camZ + fz * lungeDist,
        yaw: player.yaw, lagYaw: player.yaw,
        runBounce: 0, bodyLean: 0.14, dressSway: Math.sin(this.time * 48) * 0.26,
        armReach: 1.0, headTwitch: Math.sin(this.time * 92) * 0.34,
        armSwingLag: Math.sin(this.time * 54) * 0.40, legSwing: 0, state: 'CHASE',
      };
      flashPos = [camX, camY, camZ];
      flashDir = [fx, fy, fz];
      flashPower = 3.2 + Math.sin(this.time * 82) * 1.4;
    } else {
      const totalShake = shakeAmount + (player.stepShake || 0);
      const shX = totalShake > 0.001 ? Math.sin(this.time * 52) * totalShake * 0.045 : 0;
      const shY = totalShake > 0.001 ? Math.cos(this.time * 46) * totalShake * 0.050 : 0;
      const viewYaw = player.yaw + (player.recoilYaw || 0);
      const rX = Math.cos(viewYaw), rZ = -Math.sin(viewYaw);
      const bobX = player.headBobX || 0;
      camX = player.x + rX * bobX + shX;
      camY = player.eyeY + player.headBobY + (player.stepDipY || 0) + shY;
      camZ = player.z + rZ * bobX;

      const pBob = Math.max(-1.12, Math.min(1.12, player.pitch + (player.pitchBob || 0) + (player.recoilPitch || 0)));
      fx = -Math.sin(viewYaw) * Math.cos(pBob);
      fy = Math.sin(pBob);
      fz = -Math.cos(viewYaw) * Math.cos(pBob);

      const roll = player.cameraRoll || 0;
      upX = rX * Math.sin(roll);
      upY = Math.cos(roll);
      upZ = rZ * Math.sin(roll);

      const fSwayX = player.flashSwayX || 0;
      const fSwayY = player.flashSwayY || 0;
      flashPos = [camX - rX * 0.18, camY - 0.12, camZ - rZ * 0.18];
      flashDir = [fx + rX * fSwayX, fy + fSwayY, fz + rZ * fSwayX];

      const preset = QUALITY_PRESETS[this.quality];
      const dMonster = Math.hypot(stalker.x - player.x, stalker.z - player.z);
      const disrupt = stalker.state !== 'FROZEN' && dMonster < 12 ? (Math.sin(this.time * 38) > 0.72 ? 0.35 : 1.0) : 1.0;
      flashPower = player.flashlightOn
        ? (player.battery > 15 ? 2.45 * preset.flashMult : 1.05 + Math.sin(this.time * 18) * 0.14) * disrupt
        : 0;
    }

    // Kamera duvar/kapı içine girmesini önle (yakın düzlem kırpma koruması)
    if (jumpscareFactor <= 0.02 && !player.hidingSpot) {
      const margin = 0.24;
      const isWallSolid = (wx, wz) => {
        const gx = Math.round(wx / CELL_SIZE);
        const gz = Math.round(wz / CELL_SIZE);
        if (gz < 0 || gz >= WORLD_MAP.length || gx < 0 || gx >= WORLD_MAP[0].length) return true;
        if (WORLD_MAP[gz][gx] === 1) return true;
        if (puzzles && puzzles.isClosedDoorPanelOnly && puzzles.isClosedDoorPanelOnly(wx, wz, 0.08)) return true;
        return false;
      };
      if (isWallSolid(camX + margin, camZ)) camX -= 0.14;
      else if (isWallSolid(camX - margin, camZ)) camX += 0.14;
      if (isWallSolid(camX, camZ + margin)) camZ -= 0.14;
      else if (isWallSolid(camX, camZ - margin)) camZ += 0.14;
    }

    mat4LookAt(this.viewMat, camX, camY, camZ, camX + fx, camY + fy, camZ + fz, upX, upY, upZ);

    // 1) Statik hastane koridoru (prosedürel bump/roughness/AO haritalarıyla!)
    const mp = this.mainProg;
    gl.useProgram(mp.prog);
    this._setSharedLighting(mp, [camX, camY, camZ], flashPos, flashDir, flashPower, rs, alarmActive, jumpscareFactor, muzzleFlash);
    mat4Identity(this.tmpMat);
    gl.uniformMatrix4fv(mp.uModel, false, this.tmpMat);
    gl.uniform3f(mp.uEmissive, 0, 0, 0);
    gl.uniform1f(mp.uAlpha, 1.0);
    gl.uniform1i(mp.uTex, 0);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tex.wall);
    this._bindBump(this.tex.bumpWall, 2.8);
    gl.uniform3f(mp.uTint, 0.80, 0.82, 0.79);
    this._bindMainAttribs(this.meshWalls, mp);
    gl.drawElements(gl.TRIANGLES, this.meshWalls.count, gl.UNSIGNED_SHORT, 0);

    gl.bindTexture(gl.TEXTURE_2D, this.tex.floor);
    this._bindBump(this.tex.bumpFloor, 2.2);
    gl.uniform3f(mp.uTint, 0.76, 0.78, 0.77);
    this._bindMainAttribs(this.meshFloors, mp);
    gl.drawElements(gl.TRIANGLES, this.meshFloors.count, gl.UNSIGNED_SHORT, 0);

    gl.bindTexture(gl.TEXTURE_2D, this.tex.ceiling);
    this._bindBump(this.tex.bumpCeiling, 1.7);
    gl.uniform3f(mp.uTint, 0.66, 0.70, 0.68);
    this._bindMainAttribs(this.meshCeilings, mp);
    gl.drawElements(gl.TRIANGLES, this.meshCeilings.count, gl.UNSIGNED_SHORT, 0);
    this._clearBump();

    // 2) Instanced duvar boruları & tavan profilleri (LOW modunda FPS için atlanır!)
    if ((this.isWebGL2 || this.instExt) && QUALITY_PRESETS[this.quality].detailProps) {
      gl.useProgram(this.instProg.prog);
      this._setSharedLighting(this.instProg, [camX, camY, camZ], flashPos, flashDir, flashPower, rs, alarmActive, jumpscareFactor, muzzleFlash);
      this._drawInstanced(this.meshPillar, this.pillarInstBuf, this.pillarCount, this.tex.metal, [0.50, 0.54, 0.54]);
      this._drawInstanced(this.meshBeam, this.beamInstBuf, this.beamCount, this.tex.metal, [0.36, 0.40, 0.40]);
    }

    // 3) Dinamik 3D nesneler
    gl.useProgram(mp.prog);
    this._setSharedLighting(mp, [camX, camY, camZ], flashPos, flashDir, flashPower, rs, alarmActive, jumpscareFactor, muzzleFlash);

    // Çökmüş tavan oyukları, paslı demirler, sarkık kırık paneller, sallanan kablolar & molozlar
    this._drawCollapsedCeilings(QUALITY_PRESETS[this.quality].detailProps);

    // Tavan floresan tüpleri + montaj plakaları (loş, titrek hasta ışık!)
    for (let i = 0; i < this.lamps.length; i++) {
      const l = this.lamps[i];
      const dead = i % 5 === 3;
      const flick = dead ? (Math.sin(this.time * 21 + l.x) > 0.86 ? 0.55 : 0.04) : (0.50 + Math.sin(this.time * 5.2 + l.x) * 0.14);
      this._drawMesh(this.meshBox, l.x, WALL_HEIGHT - 0.03, l.z, 0, 0, 1.48, 0.06, 0.24, this.tex.metal, [0.24, 0.28, 0.28]);
      this._drawMesh(this.meshCyl, l.x, WALL_HEIGHT - 0.09, l.z, 0, Math.PI * 0.5, 0.075, 1.32, 0.075, this.tex.white, [1, 1, 1],
        [l.color[0] * flick * 0.72, l.color[1] * flick * 0.72, l.color[2] * flick * 0.72]);
    }

    // Saklanma noktaları (4 Yüksek Hastane Yatağı + 4 Duvara Sıfır İçi Boş Metal Dolap!)
    if (puzzles && puzzles.hidingSpots) {
      const hideId = player.hidingSpot ? player.hidingSpot.id : null;
      for (let i = 0; i < puzzles.hidingSpots.length; i++) {
        const h = puzzles.hidingSpots[i];
        if (h.type === 'bed') this._drawHospitalBed(h.x, h.z, h.yaw);
        else this._drawMetalLocker(h.x, h.z, h.yaw, hideId === h.id);
      }
    }

    // Zengin hastane mobilya & ortam detayları (LOW modunda sadeleştirilir!)
    if (QUALITY_PRESETS[this.quality].detailProps) {
      for (let i = 0; i < this.props.length; i++) {
        this._drawHospitalProp(this.props[i]);
      }
    }

    // Normal boyutlu (1.28m x 2.38m) hastane kapıları
    this._drawDoors(puzzles);

    // Açılır kapaklı ahşap eşya dolapları (enerji ilacı & mermi)
    if (puzzles && puzzles.lootCabinets) {
      const pulseCab = 0.58 + Math.sin(this.time * 4.2) * 0.34;
      for (let i = 0; i < puzzles.lootCabinets.length; i++) {
        this._drawWoodenCabinet(puzzles.lootCabinets[i], pulseCab);
      }
    }

    // Etkileşimli nesneler (ahşap masalar üzerinde kitap/tabanca/mermi/ilaç/sigorta/kart/anahtar!)
    const pulse = 0.58 + Math.sin(this.time * 4.2) * 0.34;
    const hover = Math.sin(this.time * 2.8) * 0.04;
    for (let i = 0; i < puzzles.interactables.length; i++) {
      const it = puzzles.interactables[i];
      if (it.type === 'note') {
        const got = puzzles.collectedNotes.has(it.id);
        this._drawDeskModel(it.x, it.z, 0, [0.88, 0.78, 0.68]);
        // Eskimiş, hafif eğik, kan lekeli tek sayfa A4 hastane raporu!
        this._drawMesh(this.meshBox, it.x, 0.806, it.z, 0.24 + (i % 3) * 0.14, 0, 0.29, 0.010, 0.40, this.tex.a4Paper, got ? [0.68, 0.66, 0.62] : [1, 0.98, 0.94],
          got ? [0, 0, 0] : [0.30 * pulse, 0.23 * pulse, 0.08 * pulse]);
      } else if (it.type === 'pistol') {
        if (puzzles.collectedPickups.has(it.id)) continue;
        this._drawDeskModel(it.x, it.z, 0, [0.78, 0.70, 0.62]);
        this._drawMesh(this.meshBox, it.x, 0.81, it.z, 0, 0, 0.52, 0.025, 0.34, this.tex.white, [0.85, 0.22, 0.20], [0.45 * pulse, 0.06, 0.04]);
        this._drawPistolModel(it.x, 0.96 + hover, it.z, this.time * 0.9, 0.08, 1.50, 0, 0);
      } else if (it.type === 'ammo') {
        if (puzzles.collectedPickups.has(it.id)) continue;
        this._drawDeskModel(it.x, it.z, 0.12, [0.82, 0.74, 0.64]);
        const ay = 0.88 + hover * 0.28;
        this._drawMesh(this.meshBox, it.x, ay, it.z, 0.22, 0, 0.38, 0.14, 0.24, this.tex.metal, [0.24, 0.34, 0.22], [0.26 * pulse, 0.18 * pulse, 0.03]);
        for (let b = -1.5; b <= 1.5; b += 1) {
          this._drawMesh(this.meshCyl, it.x + b * 0.075, ay + 0.10, it.z, 0.22, 0, 0.042, 0.11, 0.042, this.tex.metal, [0.95, 0.78, 0.26], [0.38 * pulse, 0.28 * pulse, 0.05]);
          this._drawMesh(this.meshSphere, it.x + b * 0.075, ay + 0.16, it.z, 0.22, 0, 0.04, 0.06, 0.04, this.tex.white, [0.85, 0.48, 0.22]);
        }
      } else if (it.type === 'med') {
        if (puzzles.collectedPickups.has(it.id)) continue;
        // Resepsiyon bankosunun üzerinde durur; zemin boşluğu yok!
        const my = 0.96 + hover * 0.28;
        this._drawMedicineBottle(it.x, my, it.z, pulse);
      } else if (it.type === 'item') {
        if (puzzles.collectedItems.has(it.id)) continue;
        this._drawDeskModel(it.x, it.z, 0, [0.85, 0.78, 0.70]);
        const iy = 1.06 + hover, spin = this.time * 1.1;
        if (it.id === 'item_fuse') {
          this._drawFuseCartridge(it.x, iy, it.z, spin, 0.26, 1.45, true, pulse);
        } else if (it.id === 'item_card') {
          this._drawMesh(this.meshBox, it.x, iy, it.z, spin, 0.14, 0.58, 0.36, 0.028, this.tex.keycard, [1, 1, 1], [0.10, 0.46 * pulse, 0.48 * pulse], 1, 0.8, [0.3, 1.0, 0.95]);
        } else {
          // Gerçekçi ince pirinç/krom hastane ana anahtarı (delikli halka baş + yivli boğaz + ince şaft + 3 diş!)
          const kYaw = spin;
          const kx = Math.cos(kYaw), kz = -Math.sin(kYaw);
          const gold = [0.92, 0.78, 0.36];
          const kEm = [0.18 * pulse, 0.72 * pulse, 0.34 * pulse];
          // Üst halka (4 yay parçalı içi boş görünüm)
          const rY = iy + 0.18, r = 0.088;
          this._drawMesh(this.meshBox, it.x, rY + r, it.z, kYaw, 0, 0.12, 0.036, 0.030, this.tex.metal, gold, kEm);
          this._drawMesh(this.meshBox, it.x, rY - r, it.z, kYaw, 0, 0.12, 0.036, 0.030, this.tex.metal, gold, kEm);
          this._drawMesh(this.meshBox, it.x - kx * r, rY, it.z - kz * r, kYaw, 0, 0.036, 0.17, 0.030, this.tex.metal, gold, kEm);
          this._drawMesh(this.meshBox, it.x + kx * r, rY, it.z + kz * r, kYaw, 0, 0.036, 0.17, 0.030, this.tex.metal, gold, kEm);
          // Yivli omuz / boğaz
          this._drawMesh(this.meshCyl, it.x, iy + 0.065, it.z, kYaw, 0, 0.072, 0.038, 0.036, this.tex.metal, [0.85, 0.88, 0.90], kEm);
          // İnce metal şaft
          this._drawMesh(this.meshCyl, it.x, iy - 0.10, it.z, kYaw, 0, 0.032, 0.32, 0.032, this.tex.metal, [0.88, 0.84, 0.62], kEm);
          // 3 kademeli diş (bitting)
          this._drawMesh(this.meshBox, it.x + kx * 0.048, iy - 0.16, it.z + kz * 0.048, kYaw, 0, 0.082, 0.034, 0.022, this.tex.metal, gold, kEm);
          this._drawMesh(this.meshBox, it.x + kx * 0.038, iy - 0.21, it.z + kz * 0.038, kYaw, 0, 0.062, 0.028, 0.022, this.tex.metal, gold, kEm);
          this._drawMesh(this.meshBox, it.x + kx * 0.056, iy - 0.25, it.z + kz * 0.056, kYaw, 0, 0.094, 0.036, 0.022, this.tex.metal, gold, kEm);
        }
      } else if (it.type === 'breaker') {
        this._drawBreakerCabinet(it.x, it.z, puzzles, pulse);
      } else if (it.type === 'acoustic') {
        // Güney duvara sıfır ağır güvenlik kontrol konsolu!
        this._drawMesh(this.meshBox, it.x, 0.52, it.z, 0, 0, 1.56, 1.04, 0.88, this.tex.metal, [0.34, 0.40, 0.44]);
        this._drawMesh(this.meshBox, it.x, 1.24, it.z + 0.16, 0, 0, 1.52, 0.56, 0.48, this.tex.metal, [0.22, 0.26, 0.30]);
        this._drawMesh(this.meshBox, it.x, 1.26, it.z - 0.10, 0, 0, 1.18, 0.36, 0.04, this.tex.white, [1, 1, 1],
          puzzles.acousticSolved ? [0.14, 0.92, 0.42] : [0.10 * pulse, 0.86 * pulse, 0.84 * pulse]);
        for (let k = -2; k <= 2; k++) {
          this._drawMesh(this.meshSphere, it.x + k * 0.22, 1.05, it.z - 0.24, 0, 0, 0.07, 0.07, 0.07, this.tex.white,
            [1, 1, 1], puzzles.acousticSolved ? [0.18, 0.95, 0.4] : (k % 2 === 0 ? [0.95, 0.65, 0.1] : [0.2, 0.9, 0.85]));
        }
      } else if (it.type === 'keypad') {
        // Kuzey duvara tam sıfır tahliye kod paneli
        this._drawMesh(this.meshBox, it.x, 1.38, it.z - 0.08, 0, 0, 0.82, 1.14, 0.26, this.tex.metal, [0.28, 0.32, 0.36]);
        this._drawMesh(this.meshBox, it.x, 1.66, it.z + 0.06, 0, 0, 0.54, 0.22, 0.04, this.tex.white, [1, 1, 1],
          puzzles.evacSolved ? [0.14, 0.95, 0.42] : [0.95 * pulse, 0.22 * pulse, 0.18]);
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 3; c++) {
            this._drawMesh(this.meshBox, it.x + (c - 1) * 0.15, 1.38 - r * 0.14, it.z + 0.06, 0, 0, 0.09, 0.09, 0.04,
              this.tex.white, [0.68, 0.78, 0.82], [0.12, 0.30, 0.36]);
          }
        }
      } else if (it.type === 'exit_main') {
        const unlocked = puzzles.canEscape();
        // Ağır çift kanatlı çelik acil tahliye kapısı + panik barı + kasa + lomboz cam + tepe lambası!
        this._drawMesh(this.meshBox, it.x, 1.40, it.z, -Math.PI / 2, 0, 2.08, 2.86, 0.34, this.tex.metal, [0.18, 0.22, 0.24]);
        this._drawMesh(this.meshBox, it.x - 0.08, 1.34, it.z, -Math.PI / 2, 0, 1.84, 2.66, 0.18, this.tex.door, [0.76, 0.82, 0.80]);
        // Orta kapı ayrımı & paslanmaz tekmelik
        this._drawMesh(this.meshBox, it.x - 0.16, 1.34, it.z, -Math.PI / 2, 0, 0.055, 2.66, 0.05, this.tex.metal, [0.12, 0.14, 0.16]);
        this._drawMesh(this.meshBox, it.x - 0.17, 0.22, it.z, -Math.PI / 2, 0, 1.80, 0.36, 0.04, this.tex.metal, [0.34, 0.38, 0.40]);
        // Çift zırhlı gözetleme penceresi
        [-0.44, 0.44].forEach((oz) => {
          this._drawMesh(this.meshBox, it.x - 0.18, 1.76, it.z + oz, -Math.PI / 2, 0, 0.38, 0.54, 0.04, this.tex.metal, [0.14, 0.18, 0.20]);
          this._drawMesh(this.meshBox, it.x - 0.19, 1.76, it.z + oz, -Math.PI / 2, 0, 0.28, 0.44, 0.04, this.tex.white, [0.22, 0.34, 0.32], unlocked ? [0.12, 0.45, 0.24] : [0.06, 0.08, 0.08]);
        });
        // Kırmızı/krom panik itme barı
        [-0.44, 0.44].forEach((oz) => {
          this._drawMesh(this.meshBox, it.x - 0.25, 1.06, it.z + oz, -Math.PI / 2, 0, 0.66, 0.09, 0.09, this.tex.metal, unlocked ? [0.22, 0.72, 0.38] : [0.68, 0.18, 0.16]);
          this._drawMesh(this.meshBox, it.x - 0.20, 1.06, it.z + oz - 0.30, -Math.PI / 2, 0, 0.08, 0.13, 0.10, this.tex.metal, [0.22, 0.25, 0.27]);
          this._drawMesh(this.meshBox, it.x - 0.20, 1.06, it.z + oz + 0.30, -Math.PI / 2, 0, 0.08, 0.13, 0.10, this.tex.metal, [0.22, 0.25, 0.27]);
        });
        // Çıkış ışıklı tabelası + acil tepe lambası
        this._drawMesh(this.meshBox, it.x - 0.16, 2.98, it.z, -Math.PI / 2, 0, 1.24, 0.48, 0.14, this.tex.metal, [0.12, 0.16, 0.18]);
        this._drawMesh(this.meshPlane, it.x - 0.24, 2.98, it.z, -Math.PI / 2, 0, 1.12, 0.38, 1, this.tex.signGreenExit, [1, 1, 1],
          unlocked ? [0.35, 1.35 * pulse, 0.58] : [0.12, 0.42, 0.20]);
        this._drawMesh(this.meshSphere, it.x - 0.20, 2.98, it.z - 0.86, 0, 0, 0.16, 0.18, 0.16, this.tex.white, [1, 1, 1],
          unlocked ? [0.25, 1.35 * pulse, 0.48] : [1.15 * pulse, 0.14, 0.12]);
      } else if (it.type === 'exit_service') {
        const unlocked = puzzles.canEscape();
        // Sessiz servis tahliye çelik kapısı + panik barı + kasa + lomboz + durum lambası
        this._drawMesh(this.meshBox, it.x, 1.30, it.z, Math.PI / 2, 0, 1.56, 2.62, 0.32, this.tex.metal, [0.18, 0.22, 0.24]);
        this._drawMesh(this.meshBox, it.x + 0.08, 1.26, it.z, Math.PI / 2, 0, 1.36, 2.48, 0.18, this.tex.door, [0.68, 0.78, 0.80]);
        this._drawMesh(this.meshBox, it.x + 0.16, 0.20, it.z, Math.PI / 2, 0, 1.30, 0.34, 0.04, this.tex.metal, [0.30, 0.36, 0.38]);
        this._drawMesh(this.meshBox, it.x + 0.18, 1.72, it.z, Math.PI / 2, 0, 0.40, 0.52, 0.04, this.tex.metal, [0.14, 0.18, 0.20]);
        this._drawMesh(this.meshBox, it.x + 0.19, 1.72, it.z, Math.PI / 2, 0, 0.30, 0.42, 0.04, this.tex.white, [0.20, 0.34, 0.36], unlocked ? [0.10, 0.42, 0.38] : [0.04, 0.08, 0.09]);
        this._drawMesh(this.meshBox, it.x + 0.24, 1.04, it.z, Math.PI / 2, 0, 0.94, 0.085, 0.085, this.tex.metal, unlocked ? [0.18, 0.76, 0.68] : [0.58, 0.22, 0.16]);
        this._drawMesh(this.meshBox, it.x + 0.16, 2.76, it.z, Math.PI / 2, 0, 1.08, 0.42, 0.14, this.tex.metal, [0.12, 0.16, 0.18]);
        this._drawMesh(this.meshPlane, it.x + 0.24, 2.76, it.z, Math.PI / 2, 0, 0.98, 0.34, 1, this.tex.signGreenExit, [1, 1, 1],
          unlocked ? [0.22, 1.18 * pulse, 0.76] : [0.08, 0.28, 0.22]);
        this._drawMesh(this.meshSphere, it.x + 0.20, 2.76, it.z + 0.72, 0, 0, 0.14, 0.16, 0.14, this.tex.white, [1, 1, 1],
          unlocked ? [0.20, 1.2 * pulse, 0.78] : [0.95 * pulse, 0.20, 0.16]);
      }
    }

    // GERÇEKÇİ İNSAN SİLUETLİ KORKU KARAKTERİ (kutu DEĞİL!)
    this._renderRealisticHorrorWoman(rs, jumpscareFactor > 0);

    // ÇOK OYUNCULU TAKIM ARKADAŞLARI (gerçekçi 3D insan teknisyen + fener ışığı + isim etiketi!)
    if (remotePlayers && remotePlayers.length > 0) {
      for (let i = 0; i < remotePlayers.length; i++) {
        this._renderRemotePlayer(remotePlayers[i], dt, camX, camZ);
      }
    }

    // Birinci şahıs ELLER + KOLLAR + DETAYLI FENER + TABANCA + SİGORTA TAKMA ANİMASYONU!
    if (jumpscareFactor <= 0 && !player.hidingSpot && player.moving !== undefined) {
      this._drawFirstPersonViewmodels(camX, camY, camZ, fx, fy, fz, player, puzzles, muzzleFlash);
    }

    // Tabelalar (duvara çelik çerçeveli montaj) & kanlı duvar yazıları
    for (let i = 0; i < this.signs.length; i++) {
      const s = this.signs[i];
      if (!s.alpha) {
        const bx = s.x - Math.sin(s.yaw) * 0.024;
        const bz = s.z - Math.cos(s.yaw) * 0.024;
        this._drawMesh(this.meshBox, bx, s.y, bz, s.yaw, 0, s.sx + 0.08, s.sy + 0.07, 0.045, this.tex.metal, [0.14, 0.17, 0.19]);
      } else {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }
      const em = s.alpha ? [0.14, 0.01, 0.01] : s.glow ? [0.16, 0.62, 0.26] : [0.03, 0.04, 0.04];
      this._drawMesh(this.meshPlane, s.x, s.y, s.z, s.yaw, 0, s.sx, s.sy, 1, s.tex, s.alpha ? [1, 1, 1] : [0.76, 0.78, 0.76], em, 1.0);
      if (s.alpha) gl.disable(gl.BLEND);
    }

    // Hayalet Yankı
    if (this.echoActive && this.echoAlpha > 0.02) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      this._drawMesh(this.meshWomanDress, this.echoPos.x, 0.25, this.echoPos.z, 0, 0, 1.0, 1.9, 1.0, this.tex.white,
        [0.45, 0.72, 0.78], [0.15, 0.42, 0.48], this.echoAlpha);
      gl.disable(gl.BLEND);
    }

    // Havadaki toz tanecikleri (LOW modunda tamamen kapalı!)
    const activeParticles = QUALITY_PRESETS[this.quality].particles;
    if (activeParticles > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      gl.depthMask(false);
      gl.useProgram(this.particleProg.prog);
      gl.uniformMatrix4fv(this.particleProg.uProj, false, this.projMat);
      gl.uniformMatrix4fv(this.particleProg.uView, false, this.viewMat);
      gl.uniform1f(this.particleProg.uTime, this.time);
      gl.uniform1f(this.particleProg.uPointSize, this.quality === 'high' ? 32.0 : 20.0);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.particleBuf);
      gl.enableVertexAttribArray(this.particleProg.aPos);
      gl.vertexAttribPointer(this.particleProg.aPos, 3, gl.FLOAT, false, 0, 0);
      gl.drawArrays(gl.POINTS, 0, Math.min(this.particleCount, activeParticles));
      gl.depthMask(true);
      gl.disable(gl.BLEND);
    }
  }

  /**
   * SİNEMATİK BİTİŞ / KAÇIŞ ANİMASYONU:
   * Çıkış kapısı ardına kadar açılır, şafak ışığı koridora dolar;
   * oyuncu ışığa koşar, bir anlığına karanlık hastaneye omzunun üzerinden bakar ve kurtulur!
   */
  renderEscapeCutscene(dt, progress, player, stalker, puzzles) {
    this.time += dt;
    const S = CELL_SIZE;
    const p = Math.max(0, Math.min(1, progress));
    // Tahliye 403 koridorundan (19.0*S, 17.0*S) doğudaki ana çıkışa (23.5*S, 17.0*S)
    const runT = Math.min(1, p * 1.15);
    const ex = (19.2 + runT * 4.1) * S;
    const ez = 17.0 * S + Math.sin(this.time * 9.5) * 0.08;
    const bobY = Math.abs(Math.sin(this.time * 9.5)) * 0.09;
    // 0.42–0.62 arasında kısa bir arkaya bakış (gerilim!)
    let yaw = -Math.PI * 0.5;
    if (p > 0.40 && p < 0.64) {
      const lookBack = Math.sin(((p - 0.40) / 0.24) * Math.PI);
      yaw += lookBack * 2.65;
    }
    const cutscenePlayer = {
      ...player,
      x: ex,
      z: ez,
      eyeY: 1.66 + bobY,
      headBobY: 0,
      headBobX: 0,
      pitchBob: Math.sin(this.time * 9.5) * 0.025,
      stepShake: 0.14 * (1 - p * 0.5),
      cameraRoll: Math.sin(this.time * 4.8) * 0.04,
      yaw,
      pitch: 0.03 + p * 0.08,
      flashlightOn: p < 0.55,
      battery: 90,
      sprinting: true,
      moving: true,
      hidingSpot: null,
    };

    const gl = this.gl;
    // Gün doğumu ışığı arka planı
    const dawn = Math.max(0, (p - 0.25) / 0.75);
    gl.clearColor(0.05 + dawn * 0.88, 0.08 + dawn * 0.84, 0.09 + dawn * 0.72, 1.0);
    this.render(dt, cutscenePlayer, stalker, puzzles, false, 0, 0.10 * (1 - p), []);
    // Çıkış kapısında parlak sabah güneşi parlaması (particleProg yerine mainProg bağla)
    gl.useProgram(this.mainProg.prog);
    gl.uniformMatrix4fv(this.mainProg.uProj, false, this.projMat);
    gl.uniformMatrix4fv(this.mainProg.uView, false, this.viewMat);
    this._drawMesh(
      this.meshPlane,
      23.5 * S - 0.20, 1.55, 17.0 * S,
      -Math.PI * 0.5, 0,
      2.6 + dawn * 2.2, 3.2 + dawn * 1.4, 1,
      this.tex.white, [1.0, 0.96, 0.84], [1.6 + dawn * 2.8, 1.4 + dawn * 2.4, 0.9 + dawn * 1.8], 1.0
    );
    gl.clearColor(0.024, 0.036, 0.042, 1.0);
  }

  /**
   * ÇÖKMÜŞ TAVANLAR, SARKAN PANELLER, PASLI DEMİRLER, SALLANAN KABLOLAR & YER MOLOZLARI
   */
  _drawCollapsedCeilings(detailProps) {
    if (!this.collapsedCeilings) return;
    const H = WALL_HEIGHT;
    for (let i = 0; i < this.collapsedCeilings.length; i++) {
      const cc = this.collapsedCeilings[i];
      const y = cc.yaw || 0;
      const sway = Math.sin(this.time * 1.4 + i * 1.9) * 0.08;
      // 1) Tavan oyuğu (koyu kırık çerçeve + siyah boşluk)
      this._drawMesh(this.meshBox, cc.x, H - 0.012, cc.z, y, 0, 1.56, 0.03, 1.38, this.tex.metal, [0.03, 0.035, 0.035]);
      this._drawMesh(this.meshBox, cc.x, H - 0.025, cc.z - 0.70, y, 0, 1.62, 0.06, 0.08, this.tex.metal, [0.22, 0.20, 0.18]);
      this._drawMesh(this.meshBox, cc.x, H - 0.025, cc.z + 0.70, y, 0, 1.62, 0.06, 0.08, this.tex.metal, [0.22, 0.20, 0.18]);
      // 2) Çapraz paslı çelik çubuk / taşıyıcı boru
      this._drawMesh(this.meshCyl, cc.x - 0.18, H - 0.04, cc.z, y + 0.25, Math.PI * 0.5, 0.045, 1.52, 0.045, this.tex.metal, [0.34, 0.22, 0.16]);
      this._drawMesh(this.meshCyl, cc.x + 0.22, H - 0.05, cc.z, y - 0.2, Math.PI * 0.5, 0.038, 1.38, 0.038, this.tex.metal, [0.28, 0.20, 0.15]);
      // 3) Bir köşesinden aşağı sarkan kırık asma tavan paneli
      this._drawMesh(this.meshBox, cc.x + 0.42, H - 0.48, cc.z + 0.12, y + 0.2, 0.72 + sway * 0.35, 0.78, 0.05, 0.86, this.tex.ceiling, [0.58, 0.54, 0.48]);
      // 4) Sallanan kopuk elektrik kabloları & ara sıra kıvılcım
      this._drawMesh(this.meshCyl, cc.x - 0.32, H - 0.58, cc.z + 0.15, y, 0.08 + sway, 0.026, 1.18, 0.026, this.tex.metal, [0.06, 0.07, 0.08]);
      this._drawMesh(this.meshCyl, cc.x - 0.12, H - 0.42, cc.z - 0.18, y, -0.10 - sway * 0.8, 0.022, 0.84, 0.022, this.tex.metal, [0.16, 0.08, 0.06]);
      if (cc.spark && Math.sin(this.time * 19 + i * 3.7) > 0.89) {
        this._drawMesh(this.meshSphere, cc.x - 0.32, H - 1.14, cc.z + 0.15, 0, 0, 0.14, 0.14, 0.14, this.tex.white, [1.0, 0.92, 0.65], [2.4, 1.7, 0.45]);
      }
      // 5) Yere dökülmüş beton moloz ve kırık tavan levhası (yürüyüş yolunu kapatmadan kenara yakın!)
      const rz = cc.z + (cc.rubbleSide || -1.05);
      this._drawMesh(this.meshBox, cc.x, 0.035, rz, y + 0.3, 0.04, 0.76, 0.06, 0.58, this.tex.ceiling, [0.46, 0.44, 0.40]);
      if (detailProps) {
        this._drawMesh(this.meshBox, cc.x - 0.42, 0.06, rz + 0.16, y + 0.8, 0.18, 0.18, 0.12, 0.15, this.tex.metal, [0.30, 0.28, 0.26]);
        this._drawMesh(this.meshBox, cc.x + 0.38, 0.05, rz - 0.14, y - 0.5, -0.12, 0.15, 0.10, 0.14, this.tex.metal, [0.26, 0.25, 0.22]);
        this._drawMesh(this.meshSphere, cc.x + 0.12, 0.04, rz + 0.24, 0, 0, 0.14, 0.08, 0.12, this.tex.metal, [0.28, 0.26, 0.24]);
      }
    }
  }

  /**
   * Zengin hastane mobilya & ortam detayları — tamamı zemine y=0.00 tam basar!
   */
  _drawHospitalProp(p) {
    if (p.type === 'barrel') {
      this._drawMesh(this.meshCyl, p.x, p.h * 0.5, p.z, 0.4, 0, p.r * 2, p.h, p.r * 2, this.tex.barrel, [0.95, 0.90, 0.86]);
      this._drawMesh(this.meshCyl, p.x, p.h + 0.01, p.z, 0.4, 0, p.r * 2.04, 0.03, p.r * 2.04, this.tex.metal, [0.28, 0.30, 0.32]);
    } else if (p.type === 'table') {
      if (this.models.propTrolley) {
        this._drawGlbModel(this.models.propTrolley, p.x, 0, p.z, p.yaw || 0, 0, 0.95, 0.92, 0.75, [0.96, 0.96, 0.94]);
        return;
      }
      this._drawMesh(this.meshCyl, p.x, 0.02, p.z, 0, 0, 0.46, 0.04, 0.46, this.tex.metal, [0.35, 0.40, 0.42]);
      this._drawMesh(this.meshCyl, p.x, p.h * 0.5, p.z, 0, 0, 0.07, p.h, 0.07, this.tex.metal, [0.70, 0.74, 0.76]);
      this._drawMesh(this.meshCyl, p.x, p.h, p.z, 0, 0, p.r * 2.1, 0.06, p.r * 2.1, this.tex.metal, [0.85, 0.88, 0.90]);
    } else if (p.type === 'shelf' || p.type === 'ward_cabinet') {
      if (this.models.propCabinet) {
        const sc = p.type === 'shelf' ? 1.0 : 0.85;
        this._drawGlbModel(this.models.propCabinet, p.x, 0, p.z, p.yaw || 0, 0, sc * 0.82, sc * 1.0, sc * 0.62, [0.94, 0.96, 0.94]);
        return;
      }
      // Eczane ilaç rafı (3 katlı çelik gövde + ilaç şişeleri)
      const yaw = p.yaw || 0;
      this._drawMesh(this.meshBox, p.x, 1.05, p.z, yaw, 0, 1.24, 2.10, 0.10, this.tex.metal, [0.32, 0.38, 0.40]);
      this._drawMesh(this.meshBox, p.x - 0.58, 1.05, p.z + 0.16, yaw, 0, 0.08, 2.10, 0.42, this.tex.metal, [0.48, 0.54, 0.56]);
      this._drawMesh(this.meshBox, p.x + 0.58, 1.05, p.z + 0.16, yaw, 0, 0.08, 2.10, 0.42, this.tex.metal, [0.48, 0.54, 0.56]);
      [0.45, 1.02, 1.58, 2.06].forEach((sy, idx) => {
        this._drawMesh(this.meshBox, p.x, sy, p.z + 0.16, yaw, 0, 1.18, 0.06, 0.42, this.tex.metal, [0.62, 0.68, 0.70]);
        if (idx < 3) {
          for (let k = -2; k <= 2; k++) {
            const col = (k + idx) % 2 === 0 ? [0.28, 0.76, 0.72] : [0.82, 0.86, 0.90];
            this._drawMesh(this.meshCyl, p.x + k * 0.21, sy + 0.14, p.z + 0.18, 0, 0, 0.09, 0.22, 0.09, this.tex.white, col);
          }
        }
      });
    } else if (p.type === 'sink') {
      if (this.models.propSink) {
        this._drawGlbModel(this.models.propSink, p.x, 0.82, p.z, p.yaw || 0, 0, 1.0, 1.0, 1.0, [0.95, 0.96, 0.96]);
        this._drawMesh(this.meshCyl, p.x, 0.42, p.z, 0, 0, 0.16, 0.84, 0.16, this.tex.metal, [0.55, 0.60, 0.62]);
      }
    } else if (p.type === 'draped_bed') {
      if (this.models.propDrapedBed) {
        this._drawGlbModel(this.models.propDrapedBed, p.x, 0, p.z, p.yaw || 0, 0, 1.85, 1.9, 1.85, [0.92, 0.92, 0.90]);
      }
    } else if (p.type === 'corpo') {
      if (this.models.corpo) {
        this._drawGlbModel(this.models.corpo, p.x, p.yOff || 0, p.z, p.yaw || 0, 0, 1.15, 1.15, 1.15, [0.90, 0.86, 0.84]);
      }
    } else if (p.type === 'crate') {
      // Yığılı arşiv/depo kolileri
      const y = p.yaw || 0;
      this._drawMesh(this.meshBox, p.x, 0.28, p.z, y, 0, 0.62, 0.56, 0.54, this.tex.wood, [0.82, 0.70, 0.52]);
      this._drawMesh(this.meshBox, p.x + 0.06, 0.72, p.z - 0.04, y + 0.35, 0, 0.44, 0.34, 0.40, this.tex.wood, [0.74, 0.62, 0.44]);
    } else if (p.type === 'extinguisher') {
      // Duvara monteli kırmızı yangın söndürücü
      this._drawMesh(this.meshBox, p.x, 1.08, p.z - 0.08, 0, 0, 0.18, 0.44, 0.08, this.tex.metal, [0.25, 0.28, 0.30]);
      this._drawMesh(this.meshCyl, p.x, 1.04, p.z + 0.06, 0, 0, 0.18, 0.52, 0.18, this.tex.white, [0.82, 0.16, 0.16]);
      this._drawMesh(this.meshCyl, p.x, 1.34, p.z + 0.06, 0, 0, 0.07, 0.10, 0.07, this.tex.metal, [0.18, 0.20, 0.22]);
    } else if (p.type === 'medcart') {
      if (this.models.propTrolley) {
        this._drawGlbModel(this.models.propTrolley, p.x, 0, p.z, p.yaw || 0, 0, 0.90, 0.95, 0.72, [0.95, 0.96, 0.96]);
        return;
      }
      // Tekerlekli çelik hastane malzeme arabası
      const yaw = p.yaw || 0, c = Math.cos(yaw), s = Math.sin(yaw);
      const pt = (lx, lz) => [p.x + lx * c + lz * s, p.z - lx * s + lz * c];
      [[-0.32, -0.22], [0.32, -0.22], [-0.32, 0.22], [0.32, 0.22]].forEach(([lx, lz]) => {
        const [wx, wz] = pt(lx, lz);
        this._drawMesh(this.meshSphere, wx, 0.045, wz, 0, 0, 0.09, 0.09, 0.09, this.tex.metal, [0.15, 0.17, 0.18]);
        this._drawMesh(this.meshCyl, wx, 0.46, wz, yaw, 0, 0.04, 0.78, 0.04, this.tex.metal, [0.75, 0.80, 0.82]);
      });
      this._drawMesh(this.meshBox, p.x, 0.36, p.z, yaw, 0, 0.72, 0.05, 0.48, this.tex.metal, [0.72, 0.78, 0.80]);
      this._drawMesh(this.meshBox, p.x, 0.84, p.z, yaw, 0, 0.72, 0.05, 0.48, this.tex.metal, [0.80, 0.86, 0.88]);
      this._drawMesh(this.meshBox, p.x - 0.12, 0.94, p.z, yaw + 0.15, 0, 0.26, 0.14, 0.18, this.tex.white, [0.88, 0.94, 0.94]);
    } else if (p.type === 'reception') {
      if (this.models.propDesk) {
        this._drawGlbModel(this.models.propDesk, p.x, 0, p.z, Math.PI * 0.5, 0, 0.92, 0.84, 1.15, [0.95, 0.95, 0.94]);
      } else {
        this._drawMesh(this.meshBox, p.x, 0.44, p.z, 0, 0, 2.58, 0.88, 0.68, this.tex.wood, [0.92, 0.84, 0.76]);
        this._drawMesh(this.meshBox, p.x, 0.90, p.z, 0, 0, 2.68, 0.06, 0.78, this.tex.metal, [0.82, 0.88, 0.90]);
      }
      // Bilgisayar monitörü + taban
      this._drawMesh(this.meshBox, p.x - 0.68, 1.18, p.z + 0.08, 0.18, 0, 0.48, 0.30, 0.04, this.tex.metal, [0.16, 0.18, 0.20]);
      this._drawMesh(this.meshPlane, p.x - 0.68, 1.18, p.z + 0.055, Math.PI + 0.18, 0, 0.42, 0.24, 1, this.tex.white, [0.16, 0.52, 0.48], [0.05, 0.20, 0.18]);
      this._drawMesh(this.meshCyl, p.x - 0.68, 0.99, p.z + 0.08, 0, 0, 0.06, 0.12, 0.06, this.tex.metal, [0.24, 0.26, 0.28]);
      // Sabit masa telefonu & evrak dosyaları
      this._drawMesh(this.meshBox, p.x + 0.68, 0.97, p.z - 0.04, -0.25, 0, 0.20, 0.08, 0.18, this.tex.metal, [0.18, 0.20, 0.22]);
      this._drawMesh(this.meshBox, p.x + 0.36, 0.955, p.z + 0.06, 0.12, 0, 0.26, 0.012, 0.34, this.tex.a4Paper, [0.96, 0.92, 0.85]);
      // Banko arkası döner sandalye
      this._drawMesh(this.meshCyl, p.x - 0.18, 0.24, p.z - 0.68, 0, 0, 0.08, 0.44, 0.08, this.tex.metal, [0.28, 0.30, 0.32]);
      this._drawMesh(this.meshBox, p.x - 0.18, 0.48, p.z - 0.68, 0, 0, 0.46, 0.08, 0.44, this.tex.metal, [0.18, 0.24, 0.26]);
      this._drawMesh(this.meshBox, p.x - 0.18, 0.76, p.z - 0.86, 0, 0, 0.44, 0.48, 0.07, this.tex.metal, [0.18, 0.24, 0.26]);
    } else if (p.type === 'bench') {
      // Koridor bekleme bankı (ahşap çıtalar + döküm demir ayaklar)
      const yaw = p.yaw || 0;
      const s = Math.cos(yaw);
      [-0.58, 0.58].forEach((ox) => {
        this._drawMesh(this.meshBox, p.x + ox * s, 0.22, p.z, yaw, 0, 0.08, 0.44, 0.42, this.tex.metal, [0.18, 0.20, 0.22]);
        this._drawMesh(this.meshBox, p.x + ox * s, 0.60, p.z - s * 0.19, yaw, 0, 0.08, 0.42, 0.06, this.tex.metal, [0.18, 0.20, 0.22]);
      });
      this._drawMesh(this.meshBox, p.x, 0.46, p.z, yaw, 0, 1.46, 0.06, 0.42, this.tex.wood, [0.92, 0.84, 0.74]);
      this._drawMesh(this.meshBox, p.x, 0.72, p.z - s * 0.19, yaw, 0, 1.46, 0.28, 0.055, this.tex.wood, [0.88, 0.80, 0.70]);
    } else if (p.type === 'stretcher') {
      if (this.models.stretcher) {
        this._drawGlbModel(this.models.stretcher, p.x, 0, p.z, p.yaw || 0, 0, 0.96, 0.98, 0.96, [0.95, 0.96, 0.94]);
        return;
      }
      // Tekerlekli hastane sedyesi
      [[-0.74, -0.30], [0.74, -0.30], [-0.74, 0.30], [0.74, 0.30]].forEach(([ox, oz]) => {
        this._drawMesh(this.meshSphere, p.x + ox, 0.055, p.z + oz, 0, 0, 0.11, 0.11, 0.11, this.tex.metal, [0.14, 0.16, 0.18]);
        this._drawMesh(this.meshCyl, p.x + ox, 0.38, p.z + oz, 0, 0, 0.05, 0.64, 0.05, this.tex.metal, [0.72, 0.78, 0.80]);
      });
      this._drawMesh(this.meshBox, p.x, 0.72, p.z, 0, 0, 1.82, 0.06, 0.76, this.tex.metal, [0.64, 0.70, 0.72]);
      this._drawMesh(this.meshBox, p.x, 0.80, p.z, 0, 0, 1.76, 0.11, 0.72, this.tex.mattress, [0.94, 0.96, 0.94]);
      this._drawMesh(this.meshBox, p.x - 0.62, 0.89, p.z, 0, 0, 0.36, 0.09, 0.56, this.tex.white, [0.90, 0.92, 0.90]);
    } else if (p.type === 'optable') {
      if (this.models.stretcher) {
        this._drawGlbModel(this.models.stretcher, p.x, 0, p.z, p.yaw || 0, 0, 1.0, 0.96, 1.05, [0.84, 0.92, 0.90]);
      } else {
        this._drawMesh(this.meshCyl, p.x, 0.04, p.z, 0, 0, 0.88, 0.08, 0.64, this.tex.metal, [0.58, 0.64, 0.68]);
        this._drawMesh(this.meshCyl, p.x, 0.44, p.z, 0, 0, 0.32, 0.78, 0.32, this.tex.metal, [0.72, 0.78, 0.82]);
        this._drawMesh(this.meshBox, p.x, 0.86, p.z, 0, 0, 1.92, 0.09, 0.76, this.tex.metal, [0.24, 0.28, 0.30]);
        this._drawMesh(this.meshBox, p.x, 0.94, p.z, 0, 0, 1.84, 0.08, 0.70, this.tex.mattress, [0.72, 0.84, 0.82]);
      }
      // Tavandan inen dairesel cerrahi lamba
      this._drawMesh(this.meshCyl, p.x, 2.98, p.z, 0, 0, 0.12, 1.12, 0.12, this.tex.metal, [0.72, 0.76, 0.80]);
      this._drawMesh(this.meshCyl, p.x, 2.40, p.z, 0, 0, 0.84, 0.10, 0.84, this.tex.metal, [0.80, 0.86, 0.88]);
      this._drawMesh(this.meshCyl, p.x, 2.34, p.z, 0, 0, 0.68, 0.04, 0.68, this.tex.white, [0.92, 1.0, 0.96], [0.95, 1.05, 0.98]);
    }
  }

  _drawDeskModel(x, z, yaw = 0, tint = [0.9, 0.82, 0.72]) {
    if (this.models.propTable) {
      // Kullanıcı GLB hastane masası: ölçekli yükseklik tam 0.78m (üzerindeki eşyalar kusursuz oturur!)
      this._drawGlbModel(this.models.propTable, x, 0, z, yaw, 0, 0.64, 0.885, 0.88, [0.96, 0.95, 0.92]);
      return;
    }
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const pt = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
    const W = 0.86, D = 0.60, H = 0.76;
    [[-W * 0.42, -D * 0.38], [W * 0.42, -D * 0.38], [-W * 0.42, D * 0.38], [W * 0.42, D * 0.38]].forEach(([lx, lz]) => {
      const [wx, wz] = pt(lx, lz);
      this._drawMesh(this.meshBox, wx, H * 0.5, wz, yaw, 0, 0.065, H, 0.065, this.tex.wood, [0.68, 0.60, 0.52]);
    });
    this._drawMesh(this.meshBox, x, H + 0.025, z, yaw, 0, W, 0.05, D, this.tex.wood, tint);
    this._drawMesh(this.meshBox, x, H - 0.09, z, yaw, 0, W * 0.86, 0.16, D * 0.80, this.tex.wood, [0.76, 0.68, 0.58]);
    const [hx, hz] = pt(0, D * 0.42);
    this._drawMesh(this.meshBox, hx, H - 0.09, hz, yaw, 0, 0.14, 0.03, 0.04, this.tex.metal, [0.88, 0.76, 0.34]);
  }

  _drawMedicineBottle(x, y, z, pulse = 0.8) {
    this._drawMesh(this.meshCyl, x, y, z, 0, 0, 0.12, 0.22, 0.12, this.tex.white, [0.22, 0.92, 0.56], [0.08, 0.52 * pulse, 0.24 * pulse]);
    this._drawMesh(this.meshCyl, x, y + 0.13, z, 0, 0, 0.10, 0.055, 0.10, this.tex.white, [0.96, 0.98, 0.96]);
    this._drawMesh(this.meshBox, x, y + 0.01, z + 0.062, 0, 0, 0.075, 0.024, 0.012, this.tex.white, [1, 1, 1], [0.35, 0.9, 0.55]);
    this._drawMesh(this.meshBox, x, y + 0.01, z + 0.062, 0, 0, 0.024, 0.075, 0.012, this.tex.white, [1, 1, 1], [0.35, 0.9, 0.55]);
  }

  _drawWoodenCabinet(cab, pulse = 0.8) {
    const yaw = cab.yaw || 0, c = Math.cos(yaw), s = Math.sin(yaw);
    const pt = (lx, lz) => [cab.x + lx * c + lz * s, cab.z - lx * s + lz * c];
    const W = 0.78, H = 1.62, D = 0.46;
    // Gövde (arka, yanlar, üst, alt, orta raf)
    const [bkX, bkZ] = pt(0, -D * 0.45);
    this._drawMesh(this.meshBox, bkX, H * 0.5, bkZ, yaw, 0, W, H, 0.05, this.tex.wood, [0.58, 0.50, 0.42]);
    const [ltX, ltZ] = pt(-W * 0.46, 0);
    const [rtX, rtZ] = pt(W * 0.46, 0);
    this._drawMesh(this.meshBox, ltX, H * 0.5, ltZ, yaw, 0, 0.05, H, D, this.tex.wood, [0.78, 0.68, 0.58]);
    this._drawMesh(this.meshBox, rtX, H * 0.5, rtZ, yaw, 0, 0.05, H, D, this.tex.wood, [0.78, 0.68, 0.58]);
    this._drawMesh(this.meshBox, cab.x, H - 0.03, cab.z, yaw, 0, W, 0.06, D, this.tex.wood, [0.85, 0.76, 0.66]);
    this._drawMesh(this.meshBox, cab.x, 0.04, cab.z, yaw, 0, W, 0.08, D, this.tex.wood, [0.64, 0.56, 0.48]);
    this._drawMesh(this.meshBox, cab.x, 0.88, cab.z, yaw, 0, W - 0.08, 0.04, D - 0.08, this.tex.wood, [0.74, 0.64, 0.54]);

    // İçerideki eşya (ilaç şişesi veya mermi kutusu)
    if (!cab.taken) {
      const [ix, iz] = pt(0, 0.04);
      if (cab.lootType === 'med') {
        this._drawMedicineBottle(ix, 1.01, iz, pulse);
      } else {
        this._drawMesh(this.meshBox, ix, 0.99, iz, yaw, 0, 0.34, 0.14, 0.22, this.tex.metal, [0.28, 0.40, 0.26], [0.28 * pulse, 0.20 * pulse, 0.04]);
      }
    }

    // Menteşeden yumuşak açılan ahşap kapak + pirinç kulp
    const ang = cab.angle || 0;
    const [hx, hz] = pt(-W * 0.45, D * 0.50);
    const doorYaw = yaw + ang;
    const dCos = Math.cos(doorYaw), dSin = Math.sin(doorYaw);
    const dx = hx + dCos * (W * 0.45);
    const dz = hz - dSin * (W * 0.45);
    this._drawMesh(this.meshBox, dx, H * 0.5, dz, doorYaw, 0, W - 0.06, H - 0.10, 0.045, this.tex.wood, [0.96, 0.88, 0.78]);
    const kx = hx + dCos * (W - 0.18) + dSin * 0.045;
    const kz = hz - dSin * (W - 0.18) + dCos * 0.045;
    this._drawMesh(this.meshSphere, kx, 0.98, kz, doorYaw, 0, 0.06, 0.06, 0.06, this.tex.white, [0.92, 0.76, 0.32], [0.18, 0.12, 0.02]);
  }

  /**
   * DETAYLI CAM/SERAMİK & BAKIR BAŞLIKLI SİGORTA FİŞEĞİ
   */
  _drawFuseCartridge(x, y, z, yaw, pitch, scale = 1.0, glowing = true, pulse = 0.8) {
    const em = glowing ? [0.95 * pulse, 0.62 * pulse, 0.10] : [0.08, 0.08, 0.08];
    this._drawMesh(this.meshCyl, x, y, z, yaw, pitch, 0.11 * scale, 0.34 * scale, 0.11 * scale, this.tex.white, [1.0, 0.86, 0.36], em, 1.0, 0.85, [1.0, 0.78, 0.22]);
    // Bakır uç kapaklar
    const dy = Math.cos(pitch) * 0.145 * scale;
    const dx = Math.sin(pitch) * Math.sin(yaw) * 0.145 * scale;
    const dz = Math.sin(pitch) * Math.cos(yaw) * 0.145 * scale;
    this._drawMesh(this.meshCyl, x + dx, y + dy, z + dz, yaw, pitch, 0.135 * scale, 0.085 * scale, 0.135 * scale, this.tex.metal, [0.92, 0.58, 0.24]);
    this._drawMesh(this.meshCyl, x - dx, y - dy, z - dz, yaw, pitch, 0.135 * scale, 0.085 * scale, 0.135 * scale, this.tex.metal, [0.92, 0.58, 0.24]);
    // İç tel filament parlaması
    if (glowing) {
      this._drawMesh(this.meshCyl, x, y, z, yaw, pitch, 0.032 * scale, 0.22 * scale, 0.032 * scale, this.tex.white, [1.0, 0.96, 0.72], [1.6 * pulse, 1.0 * pulse, 0.25]);
    }
  }

  /**
   * ENDÜSTRİYEL KATÎ SİGORTA / TRAFO PANOSU (Trafo 303 kuzey duvarına tam sıfır, yüksek detaylı!)
   */
  _drawBreakerCabinet(bx, bz, puzzles, pulse) {
    const steel = [0.36, 0.42, 0.46];
    const copper = [0.92, 0.58, 0.24];
    const redWire = [0.78, 0.16, 0.14];
    const blkWire = [0.14, 0.16, 0.18];

    // Yerden yükselen ağır çelik kaide + sarı-siyah tehlike şeridi
    this._drawMesh(this.meshBox, bx, 0.26, bz - 0.02, 0, 0, 1.66, 0.52, 0.56, this.tex.metal, [0.22, 0.26, 0.28]);
    this._drawMesh(this.meshBox, bx, 0.48, bz + 0.27, 0, 0, 1.64, 0.10, 0.04, this.tex.hazard, [1, 1, 1], [0.14, 0.10, 0.01]);
    // Tavana çıkan kalın çelik kablo boruları
    this._drawMesh(this.meshCyl, bx - 0.54, 2.92, bz - 0.10, 0, 0, 0.14, 1.44, 0.14, this.tex.metal, [0.46, 0.50, 0.52]);
    this._drawMesh(this.meshCyl, bx + 0.54, 2.92, bz - 0.10, 0, 0, 0.14, 1.44, 0.14, this.tex.metal, [0.46, 0.50, 0.52]);
    this._drawMesh(this.meshCyl, bx, 2.92, bz - 0.10, 0, 0, 0.11, 1.44, 0.11, this.tex.metal, [0.34, 0.38, 0.40]);

    // Katı 5-panelli kabin gövdesi + yüksek gerilim arka şema paneli!
    this._drawMesh(this.meshBox, bx, 1.42, bz - 0.18, 0, 0, 1.68, 1.80, 0.22, this.tex.metal, [0.16, 0.19, 0.22]);
    this._drawMesh(this.meshPlane, bx, 1.42, bz - 0.06, 0, 0, 1.46, 1.60, 1, this.tex.breaker || this.tex.metal, [1, 1, 1], [0.06, 0.06, 0.05]);
    this._drawMesh(this.meshBox, bx - 0.78, 1.42, bz + 0.06, 0, 0, 0.12, 1.80, 0.52, this.tex.metal, steel);
    this._drawMesh(this.meshBox, bx + 0.78, 1.42, bz + 0.06, 0, 0, 0.12, 1.80, 0.52, this.tex.metal, steel);
    this._drawMesh(this.meshBox, bx, 2.28, bz + 0.06, 0, 0, 1.68, 0.12, 0.52, this.tex.metal, steel);
    this._drawMesh(this.meshBox, bx, 0.56, bz + 0.06, 0, 0, 1.68, 0.12, 0.52, this.tex.metal, steel);
    // Üst sarı-siyah şerit
    this._drawMesh(this.meshBox, bx, 2.28, bz + 0.33, 0, 0, 1.64, 0.10, 0.04, this.tex.hazard, [1, 1, 1], [0.16, 0.11, 0.02]);

    // Açık menteşeli çelik yan kapak (sağlam kenar çerçeveli)
    this._drawMesh(this.meshBox, bx - 1.02, 1.42, bz + 0.52, -1.12, 0, 0.80, 1.68, 0.06, this.tex.metal, [0.42, 0.48, 0.52]);

    // Kalın izoleli kırmızı/siyah enerji kabloları
    this._drawMesh(this.meshCyl, bx - 0.54, 1.88, bz + 0.02, 0, 0, 0.05, 0.72, 0.05, this.tex.metal, redWire);
    this._drawMesh(this.meshCyl, bx + 0.54, 1.88, bz + 0.02, 0, 0, 0.05, 0.72, 0.05, this.tex.metal, blkWire);

    // İç bakır baralar + porselen izolatör başlıkları
    this._drawMesh(this.meshBox, bx, 1.82, bz + 0.01, 0, 0, 1.24, 0.09, 0.08, this.tex.metal, copper);
    this._drawMesh(this.meshBox, bx, 1.14, bz + 0.01, 0, 0, 1.24, 0.09, 0.08, this.tex.metal, copper);

    // 3 sigorta yuvası (solda & sağda takılı, ortada eksik -> kırmızı nabız, takılınca parlak altın!)
    [-0.38, 0, 0.38].forEach((ox, idx) => {
      this._drawMesh(this.meshCyl, bx + ox, 1.72, bz + 0.06, 0, Math.PI * 0.5, 0.15, 0.12, 0.15, this.tex.white, [0.88, 0.90, 0.92]);
      this._drawMesh(this.meshCyl, bx + ox, 1.24, bz + 0.06, 0, Math.PI * 0.5, 0.15, 0.12, 0.15, this.tex.white, [0.88, 0.90, 0.92]);
      if (idx === 1 && !puzzles.fuseInserted && !puzzles.breakerSolved) {
        this._drawMesh(this.meshBox, bx + ox, 1.48, bz + 0.01, 0, 0, 0.24, 0.44, 0.08, this.tex.white, [1.0, 0.20, 0.16], [1.0 * pulse, 0.12, 0.06]);
        // Dikkat çekici yanıp sönen ok / çerçeve
        this._drawMesh(this.meshBox, bx + ox, 1.48, bz + 0.09, 0, 0, 0.26, 0.04, 0.04, this.tex.white, [1.0, 0.85, 0.20], [1.2 * pulse, 0.8 * pulse, 0.1]);
      } else {
        this._drawFuseCartridge(bx + ox, 1.48, bz + 0.08, 0, 0, 1.18, idx === 1 || puzzles.breakerSolved, puzzles.breakerSolved ? 1.15 : pulse);
        if (idx === 1 && (puzzles.fuseInserted || puzzles.breakerSolved) && Math.sin(this.time * 24) > 0.68) {
          this._drawMesh(this.meshSphere, bx + ox, 1.66, bz + 0.16, 0, 0, 0.14, 0.14, 0.14, this.tex.white, [0.75, 0.98, 1.0], [1.8, 2.2, 2.6]);
        }
      }
    });

    // Alt kısımda 4 adet fiziksel ağır şalter kolu
    for (let s = 0; s < 4; s++) {
      const sx = bx - 0.42 + s * 0.28;
      const isOn = puzzles.breakerSolved || puzzles.breakerProgress.includes(s);
      this._drawMesh(this.meshBox, sx, 0.86, bz + 0.01, 0, 0, 0.14, 0.26, 0.10, this.tex.metal, [0.20, 0.22, 0.24]);
      this._drawMesh(this.meshBox, sx, isOn ? 0.95 : 0.78, bz + 0.09, 0, isOn ? -0.45 : 0.45, 0.08, 0.08, 0.16,
        this.tex.white, isOn ? [0.22, 0.95, 0.42] : [0.90, 0.22, 0.20], isOn ? [0.12, 0.75, 0.28] : [0.22, 0.04, 0.04]);
    }

    // Üst ikaz sireni / durum lambası
    const ledCol = puzzles.breakerSolved
      ? [0.16, 1.0, 0.46]
      : puzzles.fuseInserted
        ? [1.0 * pulse, 0.76 * pulse, 0.14]
        : [1.0 * pulse, 0.16, 0.14];
    this._drawMesh(this.meshCyl, bx, 2.38, bz + 0.14, 0, 0, 0.26, 0.10, 0.26, this.tex.metal, [0.24, 0.26, 0.28]);
    this._drawMesh(this.meshSphere, bx, 2.48, bz + 0.14, 0, 0, 0.22, 0.22, 0.22, this.tex.white, [1, 1, 1], ledCol);
  }

  /**
   * DETAYLI 9MM YARI OTOMATİK TABANCA MODELİ (sürgü, namlu, tetik korkuluğu, kabza, gez-arpacık, şarjör!)
   */
  _drawPistolModel(x, y, z, yaw, pitch, scale = 1.0, slideBack = 0, muzzleFlash = 0) {
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const fX = -sy, fZ = -cy;
    if (this.models.pistol) {
      // Kullanıcı GLB Colt Python 6" revolver!
      const rec = slideBack * 0.055 * scale;
      this._drawGlbModel(
        this.models.pistol,
        x - fX * rec, y + 0.01 * scale, z - fZ * rec,
        yaw, pitch,
        scale * 1.12, scale * 1.12, scale * 1.12,
        [1.0, 1.0, 1.0],
        [0.05, 0.05, 0.06],
        1.0,
        0.55,
        [0.88, 0.92, 0.96]
      );
      if (muzzleFlash > 0.01) {
        const mx = x + fX * 0.28 * scale, my = y + 0.065 * scale, mz = z + fZ * 0.28 * scale;
        this._drawMesh(this.meshSphere, mx, my, mz, yaw, pitch, 0.20 * scale, 0.20 * scale, 0.32 * scale, this.tex.white, [1.0, 0.94, 0.58], [3.2, 2.0, 0.48]);
        this._drawMesh(this.meshBox, mx, my, mz, yaw, pitch, 0.38 * scale, 0.045 * scale, 0.06 * scale, this.tex.white, [1.0, 0.88, 0.40], [2.6, 1.4, 0.30]);
        this._drawMesh(this.meshBox, mx, my, mz, yaw, pitch, 0.045 * scale, 0.34 * scale, 0.06 * scale, this.tex.white, [1.0, 0.88, 0.40], [2.6, 1.4, 0.30]);
      }
      return;
    }
    const gunSteel = [0.26, 0.29, 0.32];
    const slideSteel = [0.68, 0.72, 0.76];
    const gripCol = [0.14, 0.12, 0.12];

    const sb = slideBack * 0.065 * scale;
    // Üst sürgü (slide) + taktik tırtıklar + boş kovan penceresi
    this._drawMesh(this.meshBox, x - fX * sb, y + 0.042 * scale, z - fZ * sb, yaw, pitch, 0.042 * scale, 0.048 * scale, 0.28 * scale, this.tex.metal, slideSteel, [0.06, 0.06, 0.07], 1.0, 0.65, [0.90, 0.92, 0.96]);
    this._drawMesh(this.meshBox, x - fX * (sb + 0.095 * scale), y + 0.042 * scale, z - fZ * (sb + 0.095 * scale), yaw, pitch, 0.046 * scale, 0.036 * scale, 0.055 * scale, this.tex.metal, [0.36, 0.40, 0.44]);
    // Nişangah noktaları (gez + arpacık)
    this._drawMesh(this.meshBox, x - fX * (sb + 0.11 * scale), y + 0.070 * scale, z - fZ * (sb + 0.11 * scale), yaw, pitch, 0.036 * scale, 0.016 * scale, 0.022 * scale, this.tex.white, [0.45, 0.95, 0.65], [0.18, 0.65, 0.32]);
    this._drawMesh(this.meshBox, x + fX * (0.12 * scale - sb), y + 0.070 * scale, z + fZ * (0.12 * scale - sb), yaw, pitch, 0.012 * scale, 0.018 * scale, 0.016 * scale, this.tex.white, [0.95, 0.95, 0.80], [0.45, 0.45, 0.20]);
    // Alt gövde (frame), taktik ray & namlu
    this._drawMesh(this.meshBox, x, y + 0.006 * scale, z, yaw, pitch, 0.038 * scale, 0.030 * scale, 0.25 * scale, this.tex.metal, gunSteel);
    this._drawMesh(this.meshBox, x + fX * 0.075 * scale, y - 0.012 * scale, z + fZ * 0.075 * scale, yaw, pitch, 0.030 * scale, 0.014 * scale, 0.09 * scale, this.tex.metal, [0.18, 0.20, 0.22]);
    this._drawMesh(this.meshCyl, x + fX * 0.145 * scale, y + 0.042 * scale, z + fZ * 0.145 * scale, yaw, pitch + Math.PI * 0.5, 0.024 * scale, 0.105 * scale, 0.024 * scale, this.tex.metal, [0.16, 0.18, 0.20]);
    // Tetik korkuluğu
    this._drawMesh(this.meshBox, x + fX * 0.01 * scale, y - 0.030 * scale, z + fZ * 0.01 * scale, yaw, pitch, 0.018 * scale, 0.010 * scale, 0.075 * scale, this.tex.metal, gunSteel);
    // Eğimli kabza & şarjör tabanı
    this._drawMesh(this.meshBox, x - fX * 0.078 * scale, y - 0.068 * scale, z - fZ * 0.078 * scale, yaw, pitch + 0.28, 0.038 * scale, 0.138 * scale, 0.064 * scale, this.tex.metal, gripCol);
    this._drawMesh(this.meshBox, x - fX * 0.098 * scale, y - 0.134 * scale, z - fZ * 0.098 * scale, yaw, pitch + 0.28, 0.042 * scale, 0.018 * scale, 0.072 * scale, this.tex.metal, [0.45, 0.48, 0.52]);

    // Yıldız namlu alevi + duman halkası
    if (muzzleFlash > 0.01) {
      const mx = x + fX * 0.25 * scale, my = y + 0.042 * scale, mz = z + fZ * 0.25 * scale;
      this._drawMesh(this.meshSphere, mx, my, mz, yaw, pitch, 0.20 * scale, 0.20 * scale, 0.32 * scale, this.tex.white, [1.0, 0.94, 0.58], [3.2, 2.0, 0.48]);
      this._drawMesh(this.meshBox, mx, my, mz, yaw, pitch, 0.38 * scale, 0.045 * scale, 0.06 * scale, this.tex.white, [1.0, 0.88, 0.40], [2.6, 1.4, 0.30]);
      this._drawMesh(this.meshBox, mx, my, mz, yaw, pitch, 0.045 * scale, 0.34 * scale, 0.06 * scale, this.tex.white, [1.0, 0.88, 0.40], [2.6, 1.4, 0.30]);
    }
  }

  /**
   * BİRİNCİ ŞAHIS GERÇEK FRANKLIN GLB KOLLARI/ELLERİ + EL FENERİ + COLT PYTHON + SİGORTA ANİMASYONU!
   */
  _drawFirstPersonViewmodels(camX, camY, camZ, fx, fy, fz, player, puzzles, muzzleFlash) {
    const viewYaw = player.yaw + (player.recoilYaw || 0);
    const viewPitch = Math.max(-1.10, Math.min(1.10, player.pitch + (player.recoilPitch || 0) * 0.55));
    const rX = Math.cos(viewYaw), rZ = -Math.sin(viewYaw);
    const pump = (player.handPump || 0) * 0.028;
    const bobSide = (player.headBobX || 0) * 0.28;
    const swX = (player.flashSwayX || 0) * 0.17 + bobSide;
    const swY = (player.flashSwayY || 0) * 0.13;
    const gSwX = (player.gunSwayX !== undefined ? player.gunSwayX : (player.flashSwayX || 0)) * 0.20 + bobSide * 0.9;
    const gSwY = (player.gunSwayY !== undefined ? player.gunSwayY : (player.flashSwayY || 0)) * 0.16;
    const skin = [0.51, 0.36, 0.29];
    const armTint = [1.08, 1.06, 1.04];
    const armEm = [0.05, 0.045, 0.04];
    const armRim = [0.76, 0.80, 0.78];

    // mat4TRS ile birebir aynı yerel eksen yardımcı fonksiyonu (el içi nesne kaymasını önler!)
    const trsPoint = (ox, oy, oz, yaw, pitch, lxOff, lyOff, lzOff) => {
      const cy = Math.cos(yaw), sy = Math.sin(yaw);
      const cp = Math.cos(pitch), sp = Math.sin(pitch);
      return [
        ox + cy * lxOff + sy * sp * lyOff + sy * cp * lzOff,
        oy + cp * lyOff - sp * lzOff,
        oz - sy * lxOff + cy * sp * lyOff + cy * cp * lzOff,
      ];
    };

    // -------- SOL EL & KOL: GERÇEK FRANKLIN SOL KOLU/ELİ + EL FENERİ --------
    const lYaw = viewYaw + 0.08 + (player.flashSwayX || 0) * 0.16;
    const lPitch = viewPitch + 0.02 + (player.flashSwayY || 0) * 0.12;
    const lx = camX + fx * 0.42 - rX * (0.23 - swX);
    const ly = camY - 0.21 + pump + swY;
    const lz = camZ + fz * 0.42 - rZ * (0.23 - swX);

    if (this.models.franklinArmL) {
      this._drawGlbModel(
        this.models.franklinArmL,
        lx, ly, lz,
        lYaw, lPitch,
        1.0, 1.0, 1.0,
        armTint, armEm, 1.0, 0.24, armRim
      );
    } else {
      this._drawMesh(this.meshLimb, lx - fx * 0.12 - rX * 0.05, ly - 0.08, lz - fz * 0.12 - rZ * 0.05,
        lYaw + 0.14, lPitch + 1.08, 0.086, 0.24, 0.078, this.tex.white, skin);
    }

    // GLB El Feneri (torch.glb) — küçültülmüş gerçekçi ebat (0.62) & sol avucun tam kavrama boşluğuna kilitli!
    const torchScale = 0.62;
    const torchYaw = lYaw - 0.04;
    const torchPitch = lPitch + 0.01;
    const [tx, ty, tz] = trsPoint(lx, ly, lz, lYaw, lPitch, 0.058, 0.010, -0.058);
    const [lensX, lensY, lensZ] = trsPoint(tx, ty, tz, torchYaw, torchPitch, 0, 0, -0.1425 * torchScale);

    if (this.models.torch) {
      this._drawGlbModel(
        this.models.torch,
        tx, ty, tz,
        torchYaw, torchPitch,
        torchScale, torchScale, torchScale,
        [1.12, 1.12, 1.12],
        player.flashlightOn ? [0.06, 0.06, 0.04] : [0, 0, 0],
        1.0, 0.38, [0.72, 0.78, 0.82]
      );
      this._drawMesh(this.meshSphere, lensX, lensY, lensZ, torchYaw, torchPitch,
        0.048, 0.048, 0.016, this.tex.white, [1, 0.98, 0.88], player.flashlightOn ? [1.45, 1.35, 1.0] : [0, 0, 0]);
    } else {
      this._drawMesh(this.meshCyl, tx, ty, tz, torchYaw, torchPitch + Math.PI * 0.5, 0.036, 0.18, 0.036, this.tex.metal, [0.24, 0.28, 0.32]);
      this._drawMesh(this.meshSphere, lensX, lensY, lensZ, torchYaw, torchPitch, 0.048, 0.048, 0.018,
        this.tex.white, [1, 0.98, 0.88], player.flashlightOn ? [1.25, 1.15, 0.85] : [0, 0, 0]);
    }

    // -------- SAĞ EL: SİGORTA TAKMA ANİMASYONU (gerçek Franklin sağ kolu ile!) --------
    const fuseT = player.fuseInsertAnim || 0;
    if (fuseT > 0.01) {
      const p = 1.0 - fuseT / 0.95;
      const thrust = Math.sin(Math.min(1, p * 1.15) * Math.PI);
      const ax = camX + fx * (0.36 + thrust * 0.34) + rX * (0.18 * (1 - thrust * 0.72));
      const ay = camY - 0.18 + thrust * 0.12;
      const az = camZ + fz * (0.36 + thrust * 0.34) + rZ * (0.18 * (1 - thrust * 0.72));
      if (this.models.franklinArmR) {
        this._drawGlbModel(
          this.models.franklinArmR,
          ax, ay, az,
          viewYaw - 0.08, viewPitch + 0.06,
          1.0, 1.0, 1.0,
          armTint, armEm, 1.0, 0.24, armRim
        );
      } else {
        this._drawMesh(this.meshLimb, ax - fx * 0.12 + rX * 0.04, ay - 0.08, az - fz * 0.12 + rZ * 0.04,
          viewYaw - 0.20, viewPitch + 1.14, 0.084, 0.20, 0.074, this.tex.white, skin);
      }
      this._drawFuseCartridge(ax + fx * 0.06, ay + 0.03, az + fz * 0.06, viewYaw, viewPitch + 0.18, 0.48, true, 1.1);
      if (p > 0.42 && p < 0.78) {
        const sp = Math.sin((p - 0.42) * 18) * 0.5 + 0.5;
        this._drawMesh(this.meshSphere, ax + fx * 0.14, ay + 0.06, az + fz * 0.14, 0, 0, 0.14 + sp * 0.08, 0.14 + sp * 0.08, 0.14,
          this.tex.white, [0.85, 0.98, 1.0], [2.4, 1.9, 0.65]);
      }
      return;
    }

    // -------- SAĞ EL & KOL: GERÇEK FRANKLIN SAĞ KOLU/ELİ + COLT PYTHON KAVRAYIŞI --------
    if (puzzles && puzzles.hasPistol) {
      const rec = player.gunRecoil || 0;
      const gYaw = viewYaw - 0.06 + (player.gunSwayX || 0) * 0.18;
      const gPitch = viewPitch + 0.03 + rec * 0.30 + (player.gunSwayY || 0) * 0.14;
      const gx = camX + fx * (0.44 - rec * 0.095) + rX * (0.22 + gSwX);
      const gy = camY - 0.20 - pump * 0.52 + rec * 0.062 + gSwY;
      const gz = camZ + fz * (0.44 - rec * 0.095) + rZ * (0.22 + gSwX);

      if (this.models.franklinArmR) {
        this._drawGlbModel(
          this.models.franklinArmR,
          gx, gy, gz,
          gYaw, gPitch,
          1.0, 1.0, 1.0,
          armTint, armEm, 1.0, 0.24, armRim
        );
      } else {
        this._drawMesh(this.meshLimb, gx - fx * 0.15 + rX * 0.05, gy - 0.10, gz - fz * 0.15 + rZ * 0.05,
          gYaw - 0.14, gPitch + 1.13, 0.088, 0.20, 0.078, this.tex.white, skin);
      }

      // Colt Python kabzası sağ kolun döndürülmüş eksenine kilitli — yukarı/aşağı bakarken de kaymaz!
      const [px, py, pz] = trsPoint(gx, gy, gz, gYaw, gPitch, -0.014, 0.038, -0.135);
      this._drawPistolModel(px, py, pz, gYaw + 0.04, gPitch - 0.01, 1.04, player.slideBlowback || 0, muzzleFlash);

      // Fırlayan dönen pirinç kovan!
      const sh = player.shellEject || 0;
      if (sh > 0.02) {
        const t = 1.0 - sh / 0.48;
        const sx = px + rX * (0.08 + t * 0.44) + fx * (0.02 - t * 0.12);
        const sy = py + 0.08 + Math.sin(t * Math.PI) * 0.20 - t * 0.24;
        const sz = pz + rZ * (0.08 + t * 0.44) + fz * (0.02 - t * 0.12);
        this._drawMesh(this.meshCyl, sx, sy, sz, t * 18, t * 22, 0.016, 0.044, 0.016, this.tex.white, [0.98, 0.82, 0.28], [0.55, 0.40, 0.06]);
      }
    }
  }

  /**
   * GERÇEKÇİ İNSAN SİLUETLİ KORKU KARAKTERİ (Smooth organic meshes — sıfır kutu görünümü!)
   */
  _renderRealisticHorrorWoman(stalker, isJumpscare) {
    const gl = this.gl;
    const sx = stalker.x, sz = stalker.z, yaw = stalker.yaw;
    const bounce = stalker.runBounce || 0;
    const lean = stalker.bodyLean || 0.08;
    const dressSway = stalker.dressSway || 0;
    const reach = stalker.armReach || 0;
    const twitch = stalker.headTwitch || 0;
    const legSwing = stalker.legSwing || 0;
    const chase = stalker.state === 'CHASE' || isJumpscare;
    const frozen = stalker.state === 'FROZEN' && !isJumpscare;

    if (this.models.ghost) {
      // Kullanıcı GLB Kanlı Ruh (ghost.glb) — prosedürel korku animasyonu:
      // çok eksenli yürüme/sürünme, ileri atılma eğimi, ani tik sıçraması, nefes/saldırı ölçek nabzı ve zemin gölgesi!
      const moveSpd = stalker.moveSpeed || 0;
      const moving = Boolean(stalker.isMoving) || moveSpd > 0.2;
      const lunge = isJumpscare ? 1.0 : (stalker.attackLunge || 0);
      const stepPulse = stalker.stepPulse || 0;
      const spdFreq = chase ? 11.5 : (moving ? 5.6 : 2.1);
      const breath = Math.sin(this.time * 2.5);
      const lurchYaw = frozen ? 0 : (Math.sin(this.time * spdFreq * 0.85) * (chase ? 0.14 : 0.06) + twitch * 1.15);
      const lurchPitch = frozen ? 0 : (Math.sin(this.time * spdFreq * 1.1) * (chase ? 0.08 : 0.03) + lunge * 0.20 + stepPulse * (chase ? 0.07 : 0.025));
      const floatY = isJumpscare
        ? 0.06 + Math.abs(Math.sin(this.time * 18)) * 0.08
        : frozen
          ? 0.0
          : Math.max(0.0, (moving ? bounce * 1.15 : (breath * 0.045 + 0.055)) + stepPulse * 0.035);

      const pulse = frozen ? 0 : (chase ? Math.sin(this.time * 14.0) * 0.028 : breath * 0.014);
      const baseScale = isJumpscare ? 1.22 : (1.04 + lunge * 0.10);
      const sxScale = baseScale * (1.0 + pulse + stepPulse * 0.025);
      const syScale = baseScale * (1.0 - pulse * 0.65 + lunge * 0.06 - stepPulse * 0.02);
      const szScale = baseScale * (1.0 + pulse + lunge * 0.05);

      const rimFlicker = frozen ? 1.0 : (0.78 + 0.28 * Math.sin(this.time * (chase ? 23.0 : 5.4)));
      const gTint = frozen
        ? [0.55, 0.94, 1.0]
        : chase
          ? [1.0, 0.78 - lunge * 0.14, 0.76 - lunge * 0.16]
          : [0.95, 0.98, 0.96];
      const gEm = frozen
        ? [0.12, 0.42, 0.65]
        : isJumpscare
          ? [0.62, 0.14, 0.12]
          : chase
            ? [0.24 + lunge * 0.22, 0.06, 0.05]
            : [0.06, 0.08, 0.07];
      const gRimCol = frozen ? [0.35, 0.92, 1.0] : chase ? [1.0, 0.16, 0.14] : [0.42, 0.78, 0.58];
      const gRimPow = (frozen ? 1.25 : chase ? (0.95 + lunge * 0.45) : 0.58) * rimFlicker;

      // Zeminde dinamik temas gölgesi (karakteri yere oturtur)
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      const shadowRad = 0.58 + (chase ? 0.16 : 0) + (floatY * 0.4);
      this._drawMesh(
        this.meshCyl,
        sx, 0.022, sz,
        0, 0,
        shadowRad, 0.012, shadowRad,
        this.tex.white,
        chase ? [0.18, 0.02, 0.02] : [0.02, 0.03, 0.03],
        [0, 0, 0],
        0.52
      );
      gl.disable(gl.BLEND);

      // Hafif yanal sarsıntı ofseti (kaymayan, ürkütücü yürüyüş)
      const sideSway = frozen ? 0 : Math.sin(this.time * spdFreq * 0.5) * (chase ? 0.08 : 0.035);
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      this._drawGlbModel(
        this.models.ghost,
        sx + rx * sideSway, floatY, sz + rz * sideSway,
        yaw + lurchYaw,
        lean * 0.92 + lurchPitch,
        sxScale, syScale, szScale,
        gTint, gEm, 1.0, gRimPow, gRimCol
      );
      if (frozen) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        for (let k = 0; k < 6; k++) {
          const ang = (k / 6) * Math.PI * 2 + 0.2;
          const cx = sx + Math.cos(ang) * 0.58;
          const cz = sz + Math.sin(ang) * 0.58;
          const ch = 1.7 + (k % 2) * 0.6;
          this._drawMesh(this.meshCrystal, cx, ch * 0.5, cz, ang, 0.14, 0.56, ch, 0.56, this.tex.white, [0.55, 0.94, 1.0], [0.18, 0.62, 0.90], 0.56, 1.0, [0.7, 1.0, 1.0]);
        }
        gl.disable(gl.BLEND);
      }
      return;
    }

    const fX = Math.sin(yaw), fZ = Math.cos(yaw);
    const rX = Math.cos(yaw), rZ = -Math.sin(yaw);

    const gownTint = frozen ? [0.54, 0.92, 1.0] : chase ? [0.76, 0.66, 0.64] : [0.64, 0.70, 0.66];
    const skinTint = frozen ? [0.62, 0.95, 1.0] : [0.62, 0.74, 0.64];
    const rimCol = frozen ? [0.35, 0.92, 1.0] : chase ? [1.0, 0.14, 0.12] : [0.38, 0.74, 0.54];
    const rimPow = frozen ? 1.15 : chase ? 0.88 : 0.46;

    [-1, 1].forEach((side) => {
      const lx = sx + rX * side * 0.12 + fX * (legSwing * side * 0.16);
      const lz = sz + rZ * side * 0.12 + fZ * (legSwing * side * 0.16);
      this._drawMesh(this.meshLimb, lx, 0.22 + bounce * 0.3, lz, yaw, legSwing * side * 0.45, 0.10, 0.46, 0.10, this.tex.white, skinTint);
    });

    this._drawMesh(
      this.meshWomanDress,
      sx - fX * 0.04, 0.24 + bounce * 0.55, sz - fZ * 0.04,
      yaw, -0.04 + dressSway * 0.46,
      0.98, 1.14, 0.96,
      this.tex.gown, gownTint, frozen ? [0.10, 0.42, 0.64] : [0, 0, 0], 1.0, rimPow, rimCol
    );

    // İnce bel, daha belirgin kambur omurga ve ürkütücü duruş
    this._drawMesh(
      this.meshWomanTorso,
      sx + fX * 0.07, 1.40 + bounce, sz + fZ * 0.07,
      yaw, lean + 0.14,
      0.92, 1.14, 0.86,
      this.tex.gown, gownTint, frozen ? [0.12, 0.44, 0.68] : [0, 0, 0], 1.0, rimPow, rimCol
    );

    [-1, 1].forEach((side) => {
      const shX = sx + rX * side * 0.21 + fX * 0.08;
      const shZ = sz + rZ * side * 0.21 + fZ * 0.08;
      const shY = 1.63 + bounce;
      const swing = side * (stalker.armSwingLag || 0);
      const upPitch = -0.18 - reach * 0.78 + swing * 0.48;

      this._drawMesh(this.meshSphere, shX, shY, shZ, 0, 0, 0.11, 0.11, 0.11, this.tex.gown, gownTint);

      const elbX = shX + fX * (0.10 + reach * 0.24) + rX * side * 0.03;
      const elbZ = shZ + fZ * (0.10 + reach * 0.24) + rZ * side * 0.03;
      const elbY = shY - 0.20 + reach * 0.10;
      this._drawMesh(this.meshLimb, (shX + elbX) * 0.5, (shY + elbY) * 0.5, (shZ + elbZ) * 0.5, yaw, upPitch, 0.082, 0.39, 0.082, this.tex.gown, gownTint);
      this._drawMesh(this.meshSphere, elbX, elbY, elbZ, 0, 0, 0.082, 0.082, 0.082, this.tex.gown, gownTint);

      const handX = elbX + fX * (0.17 + reach * 0.34);
      const handZ = elbZ + fZ * (0.17 + reach * 0.34);
      const handY = elbY - 0.09 + reach * 0.19;
      this._drawMesh(this.meshLimb, (elbX + handX) * 0.5, (elbY + handY) * 0.5, (elbZ + handZ) * 0.5, yaw, upPitch - 0.28, 0.064, 0.42, 0.064, this.tex.white, skinTint,
        frozen ? [0.14, 0.48, 0.72] : [0, 0, 0], 1.0, rimPow, rimCol);
      this._drawMesh(this.meshSphere, handX, handY, handZ, yaw, upPitch, 0.088, 0.135, 0.050, this.tex.white, skinTint,
        frozen ? [0.22, 0.65, 0.92] : chase ? [0.24, 0.04, 0.04] : [0.02, 0.05, 0.03]);
      // Uzun pençemsi ayrık parmaklar
      [-0.034, -0.012, 0.012, 0.034].forEach((fo, idx) => {
        this._drawMesh(this.meshCyl, handX + rX * fo + fX * 0.072, handY - 0.045 - (idx === 1 || idx === 2 ? 0.02 : 0), handZ + rZ * fo + fZ * 0.072,
          yaw, upPitch - 0.38, 0.015, 0.155, 0.015, this.tex.white, skinTint);
      });
    });

    // Kırık/çarpık boyun + karanlıktan parlayan yeni fotogerçekçi korku yüzü!
    const headYaw = yaw + twitch;
    const headTilt = frozen ? 0 : Math.sin(this.time * (chase ? 18 : 2.3)) * (chase ? 0.18 : 0.08) + (chase ? 0.10 : 0.04);
    const headX = sx + fX * (isJumpscare ? 0.12 : 0.16);
    const headZ = sz + fZ * (isJumpscare ? 0.12 : 0.16);
    const headY = isJumpscare ? 1.96 : 1.99 + bounce * 1.12;
    const hScale = isJumpscare ? 1.42 : 1.08;

    this._drawMesh(this.meshCyl, headX, headY - 0.19, headZ, headYaw, 0.14, 0.080, 0.25, 0.080, this.tex.white, skinTint);
    this._drawMesh(this.meshHead, headX, headY, headZ, headYaw, 0.08 + headTilt * 0.4, hScale, hScale, hScale, this.tex.white, [0.02, 0.025, 0.025], [0, 0, 0], 1.0, rimPow * 0.72, rimCol);
    this._drawMesh(this.meshHairCurtain, headX - Math.sin(headYaw) * 0.025, headY - 0.03, headZ - Math.cos(headYaw) * 0.025, headYaw, 0.08, hScale * 1.06, hScale * 1.22, hScale * 1.06, this.tex.white, [0.015, 0.018, 0.020], [0, 0, 0], 1.0, rimPow * 0.45, rimCol);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this._drawMesh(
      this.meshFaceMask,
      headX + Math.sin(headYaw) * (0.026 * hScale),
      headY + 0.01,
      headZ + Math.cos(headYaw) * (0.026 * hScale),
      headYaw, 0.02 + headTilt * 0.5,
      hScale * 1.08, hScale * 1.10, hScale * 1.04,
      this.tex.monsterFace,
      frozen ? [0.62, 0.95, 1.0] : [0.98, 1.0, 0.96],
      frozen ? [0.18, 0.48, 0.72] : isJumpscare ? [0.62, 0.26, 0.22] : chase ? [0.42, 0.16, 0.14] : [0.16, 0.24, 0.18],
      1.0
    );

    if (frozen) {
      for (let k = 0; k < 6; k++) {
        const ang = (k / 6) * Math.PI * 2 + 0.2;
        const cx = sx + Math.cos(ang) * 0.56;
        const cz = sz + Math.sin(ang) * 0.56;
        const ch = 1.65 + (k % 2) * 0.65;
        this._drawMesh(this.meshCrystal, cx, ch * 0.5, cz, ang, 0.14, 0.55, ch, 0.55, this.tex.white, [0.55, 0.94, 1.0], [0.18, 0.62, 0.90], 0.56, 1.0, [0.7, 1.0, 1.0]);
      }
    }
    gl.disable(gl.BLEND);
  }

  _getNameTagTex(label, colorHex) {
    const key = `${label}|${colorHex}`;
    if (this.nameTagCache.has(key)) return this.nameTagCache.get(key);
    const c = document.createElement('canvas');
    c.width = 256; c.height = 64;
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 64);
    ctx.fillStyle = 'rgba(8, 14, 18, 0.84)';
    ctx.beginPath();
    if (typeof ctx.roundRect === 'function') {
      ctx.roundRect(10, 8, 236, 48, 16);
    } else {
      ctx.rect(10, 8, 236, 48);
    }
    ctx.fill();
    ctx.strokeStyle = colorHex || '#45e3d6';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#f2fafc';
    ctx.font = 'bold 26px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText((label || 'OYUNCU').slice(0, 14), 128, 33);
    const tex = this._uploadTexture(c, false);
    this.nameTagCache.set(key, tex);
    return tex;
  }

  /**
   * ÇOK OYUNCULU GERÇEKÇİ 3D İNSAN TAKIM ARKADAŞI (baret, yüz, reflektörlü mont, sırt çantası, animasyonlu bacak/kol, fener ışığı huzmesi & isim etiketi!)
   */
  _renderRemotePlayer(rp, dt, camX, camZ) {
    if (!rp) return;
    const gl = this.gl;
    const id = rp.uid || rp.name || 'mate';
    const tx = Number(rp.x) || 0;
    const tz = Number(rp.z) || 0;
    const tyaw = Number(rp.yaw) || 0;
    const teyeY = Number(rp.eyeY) || 1.68;
    let anim = this.remoteAnimMap.get(id);
    const nowMs = performance.now();
    if (!anim) {
      anim = { x: tx, z: tz, yaw: tyaw, eyeY: teyeY, phase: 0, lastTx: tx, lastTz: tz, lastMs: nowMs, vx: 0, vz: 0 };
      this.remoteAnimMap.set(id, anim);
    }
    const stepDt = Math.min(0.1, Math.max(0.012, dt || 0.016));
    const snapDist = Math.hypot(tx - anim.x, tz - anim.z);
    if (snapDist > 6.0) {
      // Işınlanma / yeniden doğma durumunda anında oturt
      anim.x = tx; anim.z = tz; anim.yaw = tyaw; anim.eyeY = teyeY; anim.vx = 0; anim.vz = 0;
    } else {
      if (Math.hypot(tx - anim.lastTx, tz - anim.lastTz) > 0.005) {
        const netDt = Math.max(0.04, Math.min(0.5, (nowMs - anim.lastMs) * 0.001));
        anim.vx = Math.max(-8, Math.min(8, (tx - anim.lastTx) / netDt));
        anim.vz = Math.max(-8, Math.min(8, (tz - anim.lastTz) / netDt));
        anim.lastTx = tx;
        anim.lastTz = tz;
        anim.lastMs = nowMs;
      }
      const lead = Math.min(0.16, Math.max(0, (nowMs - anim.lastMs) * 0.001));
      const estX = tx + anim.vx * lead * 0.45;
      const estZ = tz + anim.vz * lead * 0.45;
      const posAlpha = 1 - Math.exp(-stepDt * 13.5);
      anim.x += (estX - anim.x) * posAlpha;
      anim.z += (estZ - anim.z) * posAlpha;
      anim.eyeY += (teyeY - anim.eyeY) * posAlpha;
      let yawDiff = tyaw - anim.yaw;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      anim.yaw += yawDiff * (1 - Math.exp(-stepDt * 14.5));
    }
    const moveSpd = Math.hypot(anim.vx, anim.vz);
    if (moveSpd > 0.25) anim.phase += stepDt * Math.min(13, 6 + moveSpd * 1.4);

    const x = anim.x, z = anim.z, yaw = anim.yaw;
    const fX = -Math.sin(yaw), fZ = -Math.cos(yaw);
    const rX = Math.cos(yaw), rZ = -Math.sin(yaw);
    const crouch = Boolean(rp.crouching) || rp.hiding === 'bed';
    const scaleY = crouch ? 0.68 : 1.0;
    const legSw = moveSpd > 0.25 ? Math.sin(anim.phase) * 0.42 : 0;
    const bob = moveSpd > 0.25 ? Math.abs(Math.sin(anim.phase)) * 0.05 : Math.sin(this.time * 2.2) * 0.012;

    const hex = rp.colorHex || '#45e3d6';
    const cr = parseInt(hex.slice(1, 3), 16) / 255 || 0.27;
    const cg = parseInt(hex.slice(3, 5), 16) / 255 || 0.89;
    const cb = parseInt(hex.slice(5, 7), 16) / 255 || 0.84;

    const pants = [0.16, 0.20, 0.24];
    const boots = [0.10, 0.11, 0.12];
    const jacket = [cr * 0.65, cg * 0.65, cb * 0.65];
    const skin = [0.88, 0.72, 0.58];
    const rim = [cr, cg, cb];

    if (this.models.franklin) {
      // Kullanıcı GLB Franklin Karakteri (omuzlar doğal aşağı indirilmiş!) — akıcı yürüyüş, temas gölgesi, net ışık & isim etiketi!
      const isHero = Boolean(rp.hideTag);
      const walkBob = moveSpd > 0.25 ? Math.abs(Math.sin(anim.phase)) * 0.045 : Math.sin(this.time * 1.9) * 0.012;
      const walkLean = moveSpd > 0.25 ? 0.075 : (isHero ? 0.02 : 0.0);
      const swayYaw = moveSpd > 0.25 ? Math.sin(anim.phase) * 0.05 : Math.sin(this.time * 1.1) * (isHero ? 0.06 : 0.0);
      const frTint = isHero
        ? [1.14, 1.14, 1.12]
        : [1.02 + cr * 0.14, 1.02 + cg * 0.14, 1.02 + cb * 0.14];
      const frEm = isHero
        ? [0.16, 0.18, 0.19]
        : [0.11 + cr * 0.08, 0.11 + cg * 0.08, 0.11 + cb * 0.08];
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      this._drawMesh(this.meshCyl, x, 0.02, z, 0, 0, 0.42, 0.01, 0.42, this.tex.white, [0.02, 0.03, 0.03], [0, 0, 0], 0.42);
      gl.disable(gl.BLEND);
      this._drawGlbModel(
        this.models.franklin,
        x, walkBob, z,
        yaw + Math.PI + swayYaw, walkLean,
        1.0, scaleY, 1.0,
        frTint,
        frEm,
        1.0,
        isHero ? 0.78 : 0.64,
        isHero ? [0.45, 0.88, 0.94] : rim
      );
      if (rp.flashlightOn) {
        const fxPos = x + rX * 0.28 + fX * 0.26, fzPos = z + rZ * 0.28 + fZ * 0.26;
        if (this.models.torch) {
          this._drawGlbModel(this.models.torch, fxPos, 1.04 * scaleY + walkBob, fzPos, yaw, 0, 0.62, 0.62, 0.62, [1.2, 1.2, 1.2]);
        }
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
        this._drawMesh(this.meshCyl, fxPos + fX * 1.1, 1.02 * scaleY + walkBob, fzPos + fZ * 1.1, yaw, Math.PI * 0.5, 0.28, 2.0, 0.28, this.tex.white, [1.0, 0.96, 0.80], [0.55, 0.50, 0.30], isHero ? 0.18 : 0.14);
        gl.disable(gl.BLEND);
      }
      if (!rp.hideTag) {
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
        this._drawMesh(this.meshCyl, x, 0.02, z, 0, 0, 0.74, 0.015, 0.74, this.tex.white, rim, [cr * 0.48, cg * 0.48, cb * 0.48], 0.38);
        const faceCamYaw = Math.atan2(camX - x, camZ - z);
        const tagTex = this._getNameTagTex(rp.name || 'TAKIM', hex);
        this._drawMesh(this.meshPlane, x, 1.88 * scaleY + 0.28, z, faceCamYaw, 0, 1.05, 0.26, 1.0, tagTex, [1, 1, 1], [0.38, 0.45, 0.48], 0.95);
        gl.disable(gl.BLEND);
      }
      return;
    }

    // 1) Ayakkabı & animasyonlu bacaklar (uyluk + baldır)
    [-1, 1].forEach((side) => {
      const sw = side * legSw;
      const lx = x + rX * side * 0.12 + fX * (sw * 0.16);
      const lz = z + rZ * side * 0.12 + fZ * (sw * 0.16);
      this._drawMesh(this.meshBox, lx + fX * 0.05, 0.05, lz + fZ * 0.05, yaw, 0, 0.12, 0.10, 0.24, this.tex.metal, boots);
      this._drawMesh(this.meshLimb, lx, 0.44 * scaleY + bob * 0.3, lz, yaw, sw * 0.42, 0.13, 0.78 * scaleY, 0.13, this.tex.metal, pants);
    });

    // 2) Taktik kemer + biçimli insan gövdesi + reflektörlü güvenlik şeridi!
    this._drawMesh(this.meshCyl, x, 0.84 * scaleY + bob, z, yaw, 0, 0.34, 0.10, 0.24, this.tex.metal, [0.14, 0.16, 0.18]);
    this._drawMesh(this.meshWomanTorso, x, 1.18 * scaleY + bob, z, yaw, 0.04, 1.24, 1.02 * scaleY, 1.18, this.tex.metal, jacket, [cr * 0.16, cg * 0.16, cb * 0.16], 1.0, 0.72, rim);
    this._drawMesh(this.meshCyl, x, 1.20 * scaleY + bob, z, yaw, 0, 0.44, 0.075, 0.30, this.tex.white, [0.95, 0.98, 0.90], [cr * 0.42, cg * 0.42, cb * 0.42]);

    // 3) Sırt çantası + yanıp sönen yeşil telsiz LED'i
    this._drawMesh(this.meshBox, x - fX * 0.20, 1.16 * scaleY + bob, z - fZ * 0.20, yaw, 0, 0.30, 0.38 * scaleY, 0.16, this.tex.metal, [0.20, 0.24, 0.26]);
    const ledP = Math.sin(this.time * 5.0) > 0.2 ? 1.0 : 0.25;
    this._drawMesh(this.meshSphere, x - fX * 0.29 + rX * 0.10, 1.30 * scaleY + bob, z - fZ * 0.29 + rZ * 0.10, 0, 0, 0.05, 0.05, 0.05, this.tex.white, [0.3, 1, 0.55], [0.2 * ledP, 1.0 * ledP, 0.4 * ledP]);

    // 4) Eklemli kollar: sol kol yürüyüşe göre sallanır, sağ kol el feneri taşır!
    const lShX = x - rX * 0.26, lShZ = z - rZ * 0.26, shY = 1.36 * scaleY + bob;
    this._drawMesh(this.meshSphere, lShX, shY, lShZ, 0, 0, 0.13, 0.13, 0.13, this.tex.metal, jacket);
    this._drawMesh(this.meshLimb, lShX - fX * legSw * 0.12, shY - 0.22 * scaleY, lShZ - fZ * legSw * 0.12, yaw, -legSw * 0.4, 0.105, 0.50 * scaleY, 0.105, this.tex.metal, jacket);
    this._drawMesh(this.meshSphere, lShX - fX * legSw * 0.20, shY - 0.46 * scaleY, lShZ - fZ * legSw * 0.20, 0, 0, 0.09, 0.09, 0.09, this.tex.white, skin);

    const rShX = x + rX * 0.26, rShZ = z + rZ * 0.26;
    this._drawMesh(this.meshSphere, rShX, shY, rShZ, 0, 0, 0.13, 0.13, 0.13, this.tex.metal, jacket);
    this._drawMesh(this.meshLimb, rShX + fX * 0.20, shY - 0.12 * scaleY, rShZ + fZ * 0.20, yaw, Math.PI * 0.42, 0.105, 0.48 * scaleY, 0.105, this.tex.metal, jacket);
    this._drawMesh(this.meshSphere, rShX + fX * 0.36, shY - 0.15 * scaleY, rShZ + fZ * 0.36, 0, 0, 0.09, 0.09, 0.09, this.tex.white, skin);

    // 5) Boyun + kafa + gözler + teknisyen bareti!
    const hY = 1.66 * scaleY + bob;
    this._drawMesh(this.meshCyl, x, hY - 0.18, z, yaw, 0, 0.11, 0.14, 0.11, this.tex.white, skin);
    this._drawMesh(this.meshHead, x, hY, z, yaw, 0, 1.0, 1.0, 1.0, this.tex.white, skin, [0.06, 0.05, 0.04], 1.0, 0.42, rim);
    // Gözler
    [-0.055, 0.055].forEach((ex) => {
      this._drawMesh(this.meshSphere, x + fX * 0.155 + rX * ex, hY + 0.02, z + fZ * 0.155 + rZ * ex, 0, 0, 0.036, 0.036, 0.026, this.tex.white, [0.10, 0.12, 0.14]);
    });
    // Renkli güvenlik bareti + ön kafa lambası
    this._drawMesh(this.meshSphere, x, hY + 0.10, z, yaw, 0, 0.36, 0.20, 0.38, this.tex.metal, [cr * 0.95, cg * 0.95, cb * 0.95], [cr * 0.18, cg * 0.18, cb * 0.18]);
    this._drawMesh(this.meshSphere, x + fX * 0.18, hY + 0.12, z + fZ * 0.18, yaw, 0, 0.075, 0.065, 0.045, this.tex.white, [1, 0.98, 0.85], rp.flashlightOn ? [1.2, 1.1, 0.7] : [0, 0, 0]);

    // 6) El feneri + hacimsel ışık konisi & yer halkası (arkadaşı uzaktan net gör!)
    if (rp.flashlightOn) {
      const fxPos = x + rX * 0.26 + fX * 0.46, fzPos = z + rZ * 0.26 + fZ * 0.46;
      this._drawMesh(this.meshCyl, fxPos, shY - 0.15 * scaleY, fzPos, yaw, Math.PI * 0.5, 0.055, 0.20, 0.055, this.tex.metal, [0.28, 0.32, 0.35]);
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
      this._drawMesh(this.meshCyl, fxPos + fX * 1.1, shY - 0.18 * scaleY, fzPos + fZ * 1.1, yaw, Math.PI * 0.5, 0.26, 1.9, 0.26, this.tex.white, [1.0, 0.96, 0.78], [0.55, 0.50, 0.30], 0.13);
      gl.disable(gl.BLEND);
    }

    // Zemin konum halkası & kameraya dönük isim etiketi
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    this._drawMesh(this.meshCyl, x, 0.02, z, 0, 0, 0.72, 0.015, 0.72, this.tex.white, rim, [cr * 0.48, cg * 0.48, cb * 0.48], 0.38);
    const faceCamYaw = Math.atan2(camX - x, camZ - z);
    const tagTex = this._getNameTagTex(rp.name || 'TAKIM', hex);
    this._drawMesh(this.meshPlane, x, hY + 0.48, z, faceCamYaw, 0, 1.05, 0.26, 1.0, tagTex, [1, 1, 1], [0.35, 0.42, 0.44], 0.95);
    gl.disable(gl.BLEND);
  }

  dispose() {
    const gl = this.gl;
    if (!gl) return;
    if (this.models) {
      for (const m of Object.values(this.models)) m?.dispose?.();
      this.models = {};
    }
    for (const b of this.resources.buffers) gl.deleteBuffer(b);
    for (const t of this.resources.textures) gl.deleteTexture(t);
    for (const p of this.resources.programs) gl.deleteProgram(p);
    this.resources.buffers = [];
    this.resources.textures = [];
    this.resources.programs = [];
    this.gl = null;
  }
}
