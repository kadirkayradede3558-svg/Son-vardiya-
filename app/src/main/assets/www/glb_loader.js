/**
 * SON VARDİYA: KARA KORİDOR & BÖLÜM 2: METRO İSTASYONU
 * glb_loader.js — Sıfır Bağımlılıklı WebGL GLB Yükleyici + Çevrimdışı DRACOLoader
 * - Android WebView içi %100 çevrimdışı (harici CDN yok!)
 * - Yerleşik DRACOLoader (KHR_draco_mesh_compression için yerel draco_decoder_gltf.wasm)
 * - Yerleşik MeshoptDecoder (EXT_meshopt_compression + KHR_mesh_quantization)
 * - KHR_materials_pbrSpecularGlossiness (diffuseTexture) ve KHR_materials_unlit desteği
 * - Çoklu mesh, düğüm (node) hiyerarşi matrisleri, otomatik zeminleme & boyutlandırma
 * - Her mesh için AABB frustum-culling kutusu
 */

import { MeshoptDecoder } from './meshopt/meshopt_decoder.mjs';

const COMP_TYPE_SIZE = {
  5120: 1,
  5121: 1,
  5122: 2,
  5123: 2,
  5125: 4,
  5126: 4,
};

const TYPE_COUNT = {
  SCALAR: 1,
  VEC2: 2,
  VEC3: 3,
  VEC4: 4,
};

/**
 * Çevrimdışı DRACOLoader (yerel ./draco/ klasöründen WASM çözer)
 */
export class DRACOLoader {
  constructor(decoderPath = './draco/') {
    this.decoderPath = decoderPath;
    this._modulePromise = null;
  }

  _loadScript(src) {
    return new Promise((resolve, reject) => {
      if (typeof window !== 'undefined' && typeof window.DracoDecoderModule === 'function') {
        resolve(window.DracoDecoderModule);
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => {
        if (typeof window.DracoDecoderModule === 'function') resolve(window.DracoDecoderModule);
        else reject(new Error('DracoDecoderModule yüklenemedi'));
      };
      s.onerror = () => reject(new Error('Draco script yüklenemedi: ' + src));
      document.head.appendChild(s);
    });
  }

  async getModule() {
    if (!this._modulePromise) {
      this._modulePromise = (async () => {
        const wasmRes = await fetch(this.decoderPath + 'draco_decoder_gltf.wasm');
        if (!wasmRes.ok) throw new Error('Draco WASM HTTP ' + wasmRes.status);
        const wasmBinary = await wasmRes.arrayBuffer();
        const factory = await this._loadScript(this.decoderPath + 'draco_decoder_gltf_nodejs.js');
        return factory({ wasmBinary });
      })();
    }
    return this._modulePromise;
  }

  async decodePrimitive(buffer, binOffset, gltf, ext, canUseUint32) {
    const mod = await this.getModule();
    const bv = gltf.bufferViews[ext.bufferView];
    const raw = new Int8Array(buffer, binOffset + (bv.byteOffset || 0), bv.byteLength);

    const decoder = new mod.Decoder();
    const dracoBuf = new mod.DecoderBuffer();
    dracoBuf.Init(raw, raw.byteLength);
    const geom = new mod.Mesh();

    try {
      const status = decoder.DecodeBufferToMesh(dracoBuf, geom);
      if (!status.ok()) throw new Error('Draco decode failed: ' + status.error_msg());

      const numPts = geom.num_points();
      const numFaces = geom.num_faces();
      const attrMap = ext.attributes || {};

      const readVecAttr = (uniqueId, comps) => {
        if (uniqueId === undefined) return null;
        const attr = decoder.GetAttributeByUniqueId(geom, uniqueId);
        if (!attr) return null;
        const out = new mod.DracoFloat32Array();
        decoder.GetAttributeFloatForAllPoints(geom, attr, out);
        const arr = new Float32Array(numPts * comps);
        for (let i = 0; i < numPts * comps; i++) arr[i] = out.GetValue(i);
        mod.destroy(out);
        return arr;
      };

      const pos = readVecAttr(attrMap.POSITION, 3) || new Float32Array(numPts * 3);
      const norm = readVecAttr(attrMap.NORMAL, 3) || (() => {
        const a = new Float32Array(numPts * 3);
        for (let i = 1; i < a.length; i += 3) a[i] = 1.0;
        return a;
      })();
      const uv = readVecAttr(attrMap.TEXCOORD_0, 2) || new Float32Array(numPts * 2);

      const useU32 = numPts > 65535 && canUseUint32;
      const idxArr = useU32 ? new Uint32Array(numFaces * 3) : new Uint16Array(numFaces * 3);
      const faceArr = new mod.DracoInt32Array();
      for (let f = 0; f < numFaces; f++) {
        decoder.GetFaceFromMesh(geom, f, faceArr);
        const base = f * 3;
        idxArr[base] = faceArr.GetValue(0);
        idxArr[base + 1] = faceArr.GetValue(1);
        idxArr[base + 2] = faceArr.GetValue(2);
      }
      mod.destroy(faceArr);

      return {
        pos,
        norm,
        uv,
        indices: idxArr,
        indexType: useU32 ? 5125 : 5123,
      };
    } finally {
      mod.destroy(geom);
      mod.destroy(dracoBuf);
      mod.destroy(decoder);
    }
  }
}

export const sharedDracoLoader = new DRACOLoader('./draco/');

function getBufferViewInfo(buffer, binOffset, gltf, bvIdx, decodedBvs) {
  const bv = gltf.bufferViews[bvIdx];
  const ext = bv.extensions?.EXT_meshopt_compression;
  if (ext) {
    let dst = decodedBvs?.get(bvIdx);
    if (!dst) {
      const src = new Uint8Array(buffer, binOffset + (ext.byteOffset || 0), ext.byteLength);
      dst = new Uint8Array(ext.count * ext.byteStride);
      MeshoptDecoder.decodeGltfBuffer(
        dst,
        ext.count,
        ext.byteStride,
        src,
        ext.mode,
        ext.filter || 'NONE'
      );
      if (decodedBvs) decodedBvs.set(bvIdx, dst);
    }
    return {
      arrayBuf: dst.buffer,
      baseOffset: dst.byteOffset,
      stride: ext.byteStride || bv.byteStride || 0,
    };
  }
  return {
    arrayBuf: buffer,
    baseOffset: binOffset + (bv.byteOffset || 0),
    stride: bv.byteStride || 0,
  };
}

function readFloatArray(buffer, binOffset, gltf, accessorIdx, decodedBvs = null) {
  const acc = gltf.accessors[accessorIdx];
  const info = getBufferViewInfo(buffer, binOffset, gltf, acc.bufferView, decodedBvs);
  const comps = TYPE_COUNT[acc.type];
  const count = acc.count;
  const ct = acc.componentType || 5126;
  const norm = Boolean(acc.normalized);
  const compSize = COMP_TYPE_SIZE[ct] || 4;
  const start = info.baseOffset + (acc.byteOffset || 0);
  const stride = info.stride || comps * compSize;

  if (ct === 5126 && stride === comps * 4 && start % 4 === 0) {
    return new Float32Array(info.arrayBuf, start, count * comps);
  }
  const dv = new DataView(info.arrayBuf);
  const out = new Float32Array(count * comps);
  for (let i = 0; i < count; i++) {
    const base = start + i * stride;
    for (let k = 0; k < comps; k++) {
      const o = base + k * compSize;
      let v;
      if (ct === 5126) v = dv.getFloat32(o, true);
      else if (ct === 5122) v = norm ? Math.max(-1, dv.getInt16(o, true) / 32767) : dv.getInt16(o, true);
      else if (ct === 5123) v = norm ? dv.getUint16(o, true) / 65535 : dv.getUint16(o, true);
      else if (ct === 5120) v = norm ? Math.max(-1, dv.getInt8(o) / 127) : dv.getInt8(o);
      else v = norm ? dv.getUint8(o) / 255 : dv.getUint8(o);
      out[i * comps + k] = v;
    }
  }
  return out;
}

function readIndexArray(buffer, binOffset, gltf, accessorIdx, canUseUint32, decodedBvs = null) {
  const acc = gltf.accessors[accessorIdx];
  const info = getBufferViewInfo(buffer, binOffset, gltf, acc.bufferView, decodedBvs);
  const count = acc.count;
  const start = info.baseOffset + (acc.byteOffset || 0);
  const compSize = COMP_TYPE_SIZE[acc.componentType] || 2;
  const stride = info.stride || compSize;

  if (acc.componentType === 5125) {
    const u32 = (stride === 4 && start % 4 === 0)
      ? new Uint32Array(info.arrayBuf, start, count)
      : (() => {
          const dv = new DataView(info.arrayBuf);
          const arr = new Uint32Array(count);
          for (let i = 0; i < count; i++) arr[i] = dv.getUint32(start + i * stride, true);
          return arr;
        })();
    if (canUseUint32) return { data: u32, glType: 5125 };
    const u16 = new Uint16Array(count);
    for (let i = 0; i < count; i++) u16[i] = u32[i] & 0xffff;
    return { data: u16, glType: 5123 };
  }

  if (acc.componentType === 5121) {
    const dv = new DataView(info.arrayBuf);
    const u16 = new Uint16Array(count);
    for (let i = 0; i < count; i++) u16[i] = dv.getUint8(start + i * stride);
    return { data: u16, glType: 5123 };
  }

  const u16 = (stride === 2 && start % 2 === 0)
    ? new Uint16Array(info.arrayBuf, start, count)
    : (() => {
        const dv = new DataView(info.arrayBuf);
        const arr = new Uint16Array(count);
        for (let i = 0; i < count; i++) arr[i] = dv.getUint16(start + i * stride, true);
        return arr;
      })();
  return { data: u16, glType: 5123 };
}

function decodeImage(bytes, mimeType) {
  return new Promise((resolve, reject) => {
    const blob = new Blob([bytes], { type: mimeType || 'image/jpeg' });
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = (err) => { URL.revokeObjectURL(url); reject(err); };
    img.src = url;
  });
}

function uploadGlbTexture(gl, img, anisoExt, maxAniso) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
  const isPow2 = (v) => (v & (v - 1)) === 0;
  if (isPow2(img.width) && isPow2(img.height)) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  if (anisoExt && maxAniso > 1) {
    gl.texParameterf(gl.TEXTURE_2D, anisoExt.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(4, maxAniso));
  }
  return tex;
}

function m4Identity() {
  return [1,0,0,0, 0,1,0,0, 0,0,1,0, 0,0,0,1];
}

function m4Mul(a, b) {
  const out = new Array(16);
  for (let c = 0; c < 4; c++) {
    const b0 = b[c*4], b1 = b[c*4+1], b2 = b[c*4+2], b3 = b[c*4+3];
    out[c*4]   = a[0]*b0 + a[4]*b1 + a[8]*b2  + a[12]*b3;
    out[c*4+1] = a[1]*b0 + a[5]*b1 + a[9]*b2  + a[13]*b3;
    out[c*4+2] = a[2]*b0 + a[6]*b1 + a[10]*b2 + a[14]*b3;
    out[c*4+3] = a[3]*b0 + a[7]*b1 + a[11]*b2 + a[15]*b3;
  }
  return out;
}

function nodeLocalMatrix(n) {
  if (n.matrix && n.matrix.length === 16) return n.matrix;
  const t = n.translation || [0, 0, 0];
  const r = n.rotation || [0, 0, 0, 1];
  const s = n.scale || [1, 1, 1];
  const x = r[0], y = r[1], z = r[2], w = r[3];
  const x2 = x + x, y2 = y + y, z2 = z + z;
  const xx = x * x2, xy = x * y2, xz = x * z2;
  const yy = y * y2, yz = y * z2, zz = z * z2;
  const wx = w * x2, wy = w * y2, wz = w * z2;
  return [
    (1 - (yy + zz)) * s[0], (xy + wz) * s[0],       (xz - wy) * s[0],       0,
    (xy - wz) * s[1],       (1 - (xx + zz)) * s[1], (yz + wx) * s[1],       0,
    (xz + wy) * s[2],       (yz - wx) * s[2],       (1 - (xx + yy)) * s[2], 0,
    t[0],                   t[1],                   t[2],                   1,
  ];
}

function transformPoint(m, x, y, z) {
  return [
    m[0]*x + m[4]*y + m[8]*z  + m[12],
    m[1]*x + m[5]*y + m[9]*z  + m[13],
    m[2]*x + m[6]*y + m[10]*z + m[14],
  ];
}

function transformNormal(m, x, y, z) {
  const nx = m[0]*x + m[4]*y + m[8]*z;
  const ny = m[1]*x + m[5]*y + m[9]*z;
  const nz = m[2]*x + m[6]*y + m[10]*z;
  const len = Math.hypot(nx, ny, nz) || 1;
  return [nx / len, ny / len, nz / len];
}

function resolveMaterialTex(mat, texDefs, decodedTextures, fallbackTex) {
  let tex = fallbackTex;
  let color = [1, 1, 1];
  let alpha = 1.0;
  let unlit = false;
  let roughness = 0.68;
  let metallic = 0.0;
  if (mat) {
    unlit = Boolean(mat.extensions?.KHR_materials_unlit);
    const pbr = mat.pbrMetallicRoughness || {};
    const sg = mat.extensions?.KHR_materials_pbrSpecularGlossiness || {};
    if (pbr.baseColorTexture && pbr.baseColorTexture.index !== undefined) {
      const td = texDefs[pbr.baseColorTexture.index];
      if (td && td.source !== undefined && decodedTextures[td.source]) tex = decodedTextures[td.source];
    } else if (sg.diffuseTexture && sg.diffuseTexture.index !== undefined) {
      const td = texDefs[sg.diffuseTexture.index];
      if (td && td.source !== undefined && decodedTextures[td.source]) tex = decodedTextures[td.source];
    }
    const bc = pbr.baseColorFactor || sg.diffuseFactor || [1, 1, 1, 1];
    color = [bc[0], bc[1], bc[2]];
    alpha = bc[3] !== undefined ? bc[3] : 1.0;
    if (typeof pbr.roughnessFactor === 'number') roughness = pbr.roughnessFactor;
    else if (typeof sg.glossinessFactor === 'number') roughness = 1.0 - sg.glossinessFactor;
    roughness = Math.max(0.08, Math.min(1.0, roughness));
    if (typeof pbr.metallicFactor === 'number') metallic = Math.max(0.0, Math.min(1.0, pbr.metallicFactor));
  }
  return { tex, color, alpha, unlit, roughness, metallic, doubleSided: Boolean(mat?.doubleSided), name: mat?.name || '' };
}

/**
 * Bölüm 1 için mevcut tek-mesh hızlı yükleyici (geriye dönük %100 uyumlu!)
 */
export async function loadGlbModel(gl, url, fallbackTex, opts = {}) {
  const { isWebGL2 = false, anisoExt = null, maxAniso = 1 } = opts;
  const uintExt = isWebGL2 ? true : Boolean(gl.getExtension('OES_element_index_uint'));
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GLB HTTP ${res.status}: ${url}`);
  const buffer = await res.arrayBuffer();
  const dv = new DataView(buffer);
  const magic = dv.getUint32(0, true);
  if (magic !== 0x46546c67) throw new Error(`Geçersiz GLB başlığı: ${url}`);
  const jsonLen = dv.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder('utf-8').decode(new Uint8Array(buffer, 20, jsonLen)));
  const binOffset = 20 + jsonLen + 8;

  const createdBuffers = [];
  const createdTextures = [];
  const decodedTextures = [];
  const srcImgs = gltf.images || [];
  for (let i = 0; i < srcImgs.length; i++) {
    const im = srcImgs[i];
    if (im.bufferView === undefined) { decodedTextures.push(null); continue; }
    const bv = gltf.bufferViews[im.bufferView];
    const bytes = new Uint8Array(buffer, binOffset + (bv.byteOffset || 0), bv.byteLength);
    try {
      const imgEl = await decodeImage(bytes, im.mimeType || 'image/jpeg');
      const tex = uploadGlbTexture(gl, imgEl, anisoExt, maxAniso);
      createdTextures.push(tex);
      decodedTextures.push(tex);
    } catch (e) {
      decodedTextures.push(null);
    }
  }

  const mats = gltf.materials || [];
  const texDefs = gltf.textures || [];
  const parts = [];
  const mesh = gltf.meshes && gltf.meshes[0];
  if (!mesh) throw new Error(`GLB mesh yok: ${url}`);

  for (let pi = 0; pi < mesh.primitives.length; pi++) {
    const prim = mesh.primitives[pi];
    const attrs = prim.attributes || {};
    if (attrs.POSITION === undefined) continue;
    const pos = readFloatArray(buffer, binOffset, gltf, attrs.POSITION);
    const norm = attrs.NORMAL !== undefined
      ? readFloatArray(buffer, binOffset, gltf, attrs.NORMAL)
      : (() => { const a = new Float32Array(pos.length); for (let i = 1; i < a.length; i += 3) a[i] = 1.0; return a; })();
    const uv = attrs.TEXCOORD_0 !== undefined
      ? readFloatArray(buffer, binOffset, gltf, attrs.TEXCOORD_0)
      : new Float32Array((pos.length / 3) * 2);

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, norm, gl.STATIC_DRAW);
    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, uv, gl.STATIC_DRAW);

    const idxInfo = prim.indices !== undefined
      ? readIndexArray(buffer, binOffset, gltf, prim.indices, uintExt)
      : (() => {
          const n = pos.length / 3;
          const arr = n > 65535 && uintExt ? new Uint32Array(n) : new Uint16Array(n);
          for (let i = 0; i < n; i++) arr[i] = i;
          return { data: arr, glType: arr instanceof Uint32Array ? 5125 : 5123 };
        })();
    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idxInfo.data, gl.STATIC_DRAW);
    createdBuffers.push(posBuf, normBuf, uvBuf, idxBuf);

    const mInfo = resolveMaterialTex(prim.material !== undefined ? mats[prim.material] : null, texDefs, decodedTextures, fallbackTex);
    parts.push({
      posBuf, normBuf, uvBuf, idxBuf,
      count: idxInfo.data.length,
      indexType: idxInfo.glType,
      tex: mInfo.tex,
      color: mInfo.color,
      roughness: mInfo.roughness,
      metallic: mInfo.metallic,
      doubleSided: mInfo.doubleSided,
      matName: mInfo.name,
    });
  }

  return {
    parts,
    dispose() {
      for (const b of createdBuffers) gl.deleteBuffer(b);
      for (const t of createdTextures) gl.deleteTexture(t);
    },
  };
}

/**
 * Gelişmiş Çoklu-Mesh / Draco / Hiyerarşik GLB Sahne Yükleyici (Bölüm 2 için)
 */
export async function loadGlbScene(gl, url, fallbackTex, opts = {}) {
  const {
    isWebGL2 = false,
    anisoExt = null,
    maxAniso = 1,
    bakeTransforms = true,
    normalizeHeight = 0,
    normalizeLength = 0,
    centerXZ = false,
    groundY = false,
    skipPattern = null,
    forceDoubleSided = false,
    alignSkinnedUpright = false,
    dracoLoader = sharedDracoLoader,
    onProgress = null,
  } = opts;

  const uintExt = isWebGL2 ? true : Boolean(gl.getExtension('OES_element_index_uint'));
  const res = await fetch(url);
  if (!res.ok) throw new Error(`GLB HTTP ${res.status}: ${url}`);
  const buffer = await res.arrayBuffer();
  const dv = new DataView(buffer);
  if (dv.getUint32(0, true) !== 0x46546c67) throw new Error(`Geçersiz GLB başlığı: ${url}`);
  const jsonLen = dv.getUint32(12, true);
  const gltf = JSON.parse(new TextDecoder('utf-8').decode(new Uint8Array(buffer, 20, jsonLen)));
  const binOffset = 20 + jsonLen + 8;

  const needsMeshopt = (gltf.bufferViews || []).some((bv) => bv.extensions?.EXT_meshopt_compression);
  if (needsMeshopt) {
    await MeshoptDecoder.ready;
  }
  const decodedBvs = needsMeshopt ? new Map() : null;

  const createdBuffers = [];
  const createdTextures = [];
  const decodedTextures = [];
  const srcImgs = gltf.images || [];
  for (let i = 0; i < srcImgs.length; i++) {
    const im = srcImgs[i];
    if (im.bufferView === undefined) { decodedTextures.push(null); continue; }
    const bv = gltf.bufferViews[im.bufferView];
    const bytes = new Uint8Array(buffer, binOffset + (bv.byteOffset || 0), bv.byteLength);
    try {
      const imgEl = await decodeImage(bytes, im.mimeType || 'image/jpeg');
      const tex = uploadGlbTexture(gl, imgEl, anisoExt, maxAniso);
      createdTextures.push(tex);
      decodedTextures.push(tex);
    } catch (e) {
      decodedTextures.push(null);
    }
  }

  const nodes = gltf.nodes || [];
  const sceneIdx = gltf.scene || 0;
  const rootNodes = (gltf.scenes && gltf.scenes[sceneIdx]?.nodes) || [];
  const meshInstances = [];

  function walk(nodeIdx, parentM) {
    const n = nodes[nodeIdx];
    if (!n) return;
    const nm = n.name || '';
    if (/^(Lamp|Camera|Light)/i.test(nm)) return;
    const worldM = m4Mul(parentM, nodeLocalMatrix(n));
    if (n.mesh !== undefined && gltf.meshes[n.mesh]) {
      const meshName = gltf.meshes[n.mesh].name || nm;
      if (!skipPattern || !skipPattern.test(meshName)) {
        meshInstances.push({
          mesh: gltf.meshes[n.mesh],
          worldM,
          name: meshName,
          isSkinned: n.skin !== undefined,
        });
      }
    }
    if (n.children) {
      for (let i = 0; i < n.children.length; i++) walk(n.children[i], worldM);
    }
  }
  for (const rIdx of rootNodes) walk(rIdx, m4Identity());

  const mats = gltf.materials || [];
  const texDefs = gltf.textures || [];
  const rawParts = [];
  let gMinX = Infinity, gMinY = Infinity, gMinZ = Infinity;
  let gMaxX = -Infinity, gMaxY = -Infinity, gMaxZ = -Infinity;

  for (let ii = 0; ii < meshInstances.length; ii++) {
    const inst = meshInstances[ii];
    if (onProgress) onProgress(ii / Math.max(1, meshInstances.length), inst.name);
    for (let pi = 0; pi < inst.mesh.primitives.length; pi++) {
      const prim = inst.mesh.primitives[pi];
      const dracoExt = prim.extensions?.KHR_draco_mesh_compression;
      let pos, norm, uv, idxData, idxType;
      if (dracoExt) {
        const dec = await dracoLoader.decodePrimitive(buffer, binOffset, gltf, dracoExt, uintExt);
        pos = dec.pos;
        norm = dec.norm;
        uv = dec.uv;
        idxData = dec.indices;
        idxType = dec.indexType;
      } else {
        const attrs = prim.attributes || {};
        if (attrs.POSITION === undefined) continue;
        pos = new Float32Array(readFloatArray(buffer, binOffset, gltf, attrs.POSITION, decodedBvs));
        norm = attrs.NORMAL !== undefined
          ? new Float32Array(readFloatArray(buffer, binOffset, gltf, attrs.NORMAL, decodedBvs))
          : (() => { const a = new Float32Array(pos.length); for (let i = 1; i < a.length; i += 3) a[i] = 1.0; return a; })();
        uv = attrs.TEXCOORD_0 !== undefined
          ? readFloatArray(buffer, binOffset, gltf, attrs.TEXCOORD_0, decodedBvs)
          : new Float32Array((pos.length / 3) * 2);
        const idxInfo = prim.indices !== undefined
          ? readIndexArray(buffer, binOffset, gltf, prim.indices, uintExt, decodedBvs)
          : (() => {
              const n = pos.length / 3;
              const arr = n > 65535 && uintExt ? new Uint32Array(n) : new Uint16Array(n);
              for (let i = 0; i < n; i++) arr[i] = i;
              return { data: arr, glType: arr instanceof Uint32Array ? 5125 : 5123 };
            })();
        idxData = idxInfo.data;
        idxType = idxInfo.glType;
      }

      if (alignSkinnedUpright) {
        // Skinned mesh'ler zaten Y-yukarı bind-pose'dadır; unskinned ek parçaları (örn. göz/gözlük) Z-up -> Y-up çevir.
        if (!inst.isSkinned) {
          for (let v = 0; v < pos.length; v += 3) {
            const x = pos[v], y = pos[v+1], z = pos[v+2];
            pos[v] = x; pos[v+1] = z; pos[v+2] = -y;
            const nx = norm[v], ny = norm[v+1], nz = norm[v+2];
            norm[v] = nx; norm[v+1] = nz; norm[v+2] = -ny;
          }
        }
      } else if (bakeTransforms) {
        const wm = inst.worldM;
        const isId = wm[0]===1 && wm[5]===1 && wm[10]===1 && wm[12]===0 && wm[13]===0 && wm[14]===0 &&
          wm[1]===0 && wm[2]===0 && wm[4]===0 && wm[6]===0 && wm[8]===0 && wm[9]===0;
        if (!isId) {
          for (let v = 0; v < pos.length; v += 3) {
            const p = transformPoint(wm, pos[v], pos[v+1], pos[v+2]);
            pos[v] = p[0]; pos[v+1] = p[1]; pos[v+2] = p[2];
            const nn = transformNormal(wm, norm[v], norm[v+1], norm[v+2]);
            norm[v] = nn[0]; norm[v+1] = nn[1]; norm[v+2] = nn[2];
          }
        }
      }

      let mnX = Infinity, mnY = Infinity, mnZ = Infinity;
      let mxX = -Infinity, mxY = -Infinity, mxZ = -Infinity;
      for (let v = 0; v < pos.length; v += 3) {
        const x = pos[v], y = pos[v+1], z = pos[v+2];
        if (x < mnX) mnX = x; if (x > mxX) mxX = x;
        if (y < mnY) mnY = y; if (y > mxY) mxY = y;
        if (z < mnZ) mnZ = z; if (z > mxZ) mxZ = z;
      }
      if (mnX < gMinX) gMinX = mnX; if (mxX > gMaxX) gMaxX = mxX;
      if (mnY < gMinY) gMinY = mnY; if (mxY > gMaxY) gMaxY = mxY;
      if (mnZ < gMinZ) gMinZ = mnZ; if (mxZ > gMaxZ) gMaxZ = mxZ;

      const mInfo = resolveMaterialTex(prim.material !== undefined ? mats[prim.material] : null, texDefs, decodedTextures, fallbackTex);
      rawParts.push({ pos, norm, uv, idxData, idxType, mInfo, name: inst.name, min: [mnX, mnY, mnZ], max: [mxX, mxY, mxZ] });
    }
  }

  // Otomatik ölçekleme / ortalama / zemine oturtma
  const rawW = Math.max(0.0001, gMaxX - gMinX);
  const rawH = Math.max(0.0001, gMaxY - gMinY);
  const rawD = Math.max(0.0001, gMaxZ - gMinZ);
  let scale = 1.0;
  if (normalizeHeight > 0) scale = normalizeHeight / rawH;
  else if (normalizeLength > 0) scale = normalizeLength / Math.max(rawW, rawD);

  const offX = centerXZ ? -(gMinX + gMaxX) * 0.5 : 0;
  const offY = groundY ? -gMinY : (normalizeHeight > 0 && !groundY ? -(gMinY + gMaxY) * 0.5 : 0);
  const offZ = centerXZ ? -(gMinZ + gMaxZ) * 0.5 : 0;

  const parts = [];
  for (const rp of rawParts) {
    if (scale !== 1.0 || offX !== 0 || offY !== 0 || offZ !== 0) {
      for (let v = 0; v < rp.pos.length; v += 3) {
        rp.pos[v] = (rp.pos[v] + offX) * scale;
        rp.pos[v+1] = (rp.pos[v+1] + offY) * scale;
        rp.pos[v+2] = (rp.pos[v+2] + offZ) * scale;
      }
      rp.min = [(rp.min[0]+offX)*scale, (rp.min[1]+offY)*scale, (rp.min[2]+offZ)*scale];
      rp.max = [(rp.max[0]+offX)*scale, (rp.max[1]+offY)*scale, (rp.max[2]+offZ)*scale];
    }

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(gl.ARRAY_BUFFER, rp.pos, gl.STATIC_DRAW);
    const normBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normBuf);
    gl.bufferData(gl.ARRAY_BUFFER, rp.norm, gl.STATIC_DRAW);
    const uvBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, uvBuf);
    gl.bufferData(gl.ARRAY_BUFFER, rp.uv, gl.STATIC_DRAW);
    const idxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, rp.idxData, gl.STATIC_DRAW);
    createdBuffers.push(posBuf, normBuf, uvBuf, idxBuf);

    parts.push({
      posBuf, normBuf, uvBuf, idxBuf,
      count: rp.idxData.length,
      indexType: rp.idxType,
      tex: rp.mInfo.tex,
      color: rp.mInfo.color,
      alpha: rp.mInfo.alpha,
      unlit: rp.mInfo.unlit,
      roughness: rp.mInfo.roughness,
      metallic: rp.mInfo.metallic,
      doubleSided: forceDoubleSided || rp.mInfo.doubleSided,
      matName: rp.mInfo.name,
      name: rp.name,
      min: rp.min,
      max: rp.max,
    });
  }

  return {
    parts,
    animations: (gltf.animations || []).map((a) => ({ name: a.name || 'clip', channels: (a.channels || []).length })),
    bounds: {
      min: [(gMinX+offX)*scale, (gMinY+offY)*scale, (gMinZ+offZ)*scale],
      max: [(gMaxX+offX)*scale, (gMaxY+offY)*scale, (gMaxZ+offZ)*scale],
    },
    dispose() {
      for (const b of createdBuffers) gl.deleteBuffer(b);
      for (const t of createdTextures) gl.deleteTexture(t);
    },
  };
}
