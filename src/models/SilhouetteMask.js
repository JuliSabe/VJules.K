import * as THREE from 'three';

// Sólo el negro conectado al marco por cuatro vecinos es fondo.
export function floodMask(rgba, width, height, tolerance = 14, feather = true) {
  const size = width * height;
  const mask = new Uint8Array(size).fill(255);
  const queue = new Uint32Array(size);
  let tail = 0;
  function visit(i) {
    if (!mask[i]) return;
    const k = 4 * i;
    if (Math.max(rgba[k], rgba[k + 1], rgba[k + 2]) > tolerance) return;
    mask[i] = 0;
    queue[tail++] = i;
  }
  for (let x = 0; x < width; x++) {
    visit(x);
    visit(size - width + x);
  }
  for (let y = 0; y < size; y += width) {
    visit(y);
    visit(y + width - 1);
  }
  for (let head = 0; head < tail; head++) {
    const i = queue[head], x = i % width;
    if (x) visit(i - 1);
    if (x < width - 1) visit(i + 1);
    if (i >= width) visit(i - width);
    if (i < size - width) visit(i + width);
  }
  if (!feather) return mask;
  // Gaussiano separable de radio 1, replicando los píxeles del borde.
  const tmp = new Uint8Array(size);
  for (let i = 0; i < size; i++) {
    const x = i % width;
    tmp[i] = (mask[x ? i-1 : i] + 2*mask[i] + mask[x < width-1 ? i+1 : i] + 2) >> 2;
  }
  for (let i = 0; i < size; i++) {
    mask[i] = (tmp[i >= width ? i-width : i] + 2*tmp[i] + tmp[i < size-width ? i+width : i] + 2) >> 2;
  }
  return mask;
}

export function silhouetteTexture(image, tolerance = 14) {
  const { naturalWidth: w, naturalHeight: h } = image;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(image, 0, 0);
  const data = floodMask(ctx.getImageData(0, 0, w, h).data, w, h, tolerance);
  const tex = new THREE.DataTexture(data, w, h, THREE.RedFormat);
  tex.flipY = true;
  tex.minFilter = tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
