// What both scenes share to stay light: photos that load without blocking the page, frames drawn only when something moved,
// and a resolution that comes down by itself on a slow graphics chip.
import * as THREE from './vendor/three.module.min.js';

// Photos (already cropped to the card) into one texture array, decoded off the main thread and sent to the GPU one by one
export async function photoArray(r, urls, W, H, onProgress = () => {}) {
  const gl = r.getContext(), tex = new THREE.DataArrayTexture(null, W, H, urls.length), id = gl.createTexture(), T = gl.TEXTURE_2D_ARRAY; let done = 0;
  const bind = () => { r.state.activeTexture(gl.TEXTURE0); r.state.bindTexture(T, id); };
  bind(); gl.texStorage3D(T, Math.floor(Math.log2(Math.max(W, H))) + 1, gl.RGBA8, W, H, urls.length);
  const par = (k, v) => gl.texParameteri(T, k, v); par(gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); par(gl.TEXTURE_MAG_FILTER, gl.LINEAR); par(gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); par(gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) par(an.TEXTURE_MAX_ANISOTROPY_EXT, 4);
  let next = 0;
  const worker = async () => { while (next < urls.length) { const i = next++, im = await bitmap(urls[i], W, H);
    bind(); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texSubImage3D(T, 0, 0, 0, i, W, H, 1, gl.RGBA, gl.UNSIGNED_BYTE, im); im.close?.(); onProgress(++done / urls.length); } };
  await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
  bind(); gl.generateMipmap(T); r.state.unbindTexture();
  const p = r.properties.get(tex); p.__webglTexture = id; p.__webglInit = true; return tex;   // hand it to three.js as already uploaded
}
async function bitmap(url, w, h) {
  try { const res = await fetch(url); if (!res.ok) throw 0; return await createImageBitmap(await res.blob(), { resizeWidth: w, resizeHeight: h, resizeQuality: 'high' }); }
  catch { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').drawImage(im, 0, 0, w, h); return c; }   // older browsers
}
// One photo, decoded off the main thread and the right way up for three.js
export async function photo(url) {
  let t; try { const b = await createImageBitmap(await (await fetch(url)).blob(), { imageOrientation: 'flipY' }); t = new THREE.Texture(b); t.flipY = false; t.generateMipmaps = true; t.needsUpdate = true; }
  catch { t = await new THREE.TextureLoader().loadAsync(url); }
  return t;
}

// True when any number differs from the last call: a still picture is never drawn twice
export function watcher() {
  let old = new Float32Array(0), force = true;
  const f = (lists, n) => { let len = 0; for (let k = 0; k < lists.length; k++) len += Math.min(lists[k].length, n[k] ?? Infinity); let moved = force || len !== old.length; force = false; if (len !== old.length) old = new Float32Array(len);
    for (let k = 0, o = 0; k < lists.length; k++) { const a = lists[k], m = Math.min(a.length, n[k] ?? Infinity); for (let i = 0; i < m; i++, o++) { const v = Math.fround(a[i]); if (Math.abs(old[o] - v) > 2e-5) { moved = true; old[o] = v; } } }
    return moved; };
  f.reset = () => { force = true; }; return f;
}

// Pixels per CSS pixel. Starts sharp and steps down only if the computer cannot keep up
const steps = [1, .85, .72]; let level = 0, slow = 0, seen = 0; const listeners = [];
export const onQuality = f => listeners.push(f);
export const pixelRatio = (w, h, small) => Math.max(.75, Math.min(devicePixelRatio || 1, small ? 1.75 : 1.5, Math.sqrt(3.4e6 / (w * h))) * steps[level]);
export function pace(ms, drawing) {   // ms: time since the last frame
  if (!drawing || ms > 120 || document.hidden) { slow = seen = 0; return; }
  seen++; if (ms > 21) slow++;
  if (seen >= 50) { if (slow > 22 && level < steps.length - 1) { level++; for (const f of listeners) f(); } slow = seen = 0; }
}
