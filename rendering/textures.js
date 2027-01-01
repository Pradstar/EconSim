// Procedural canvas textures (no image assets)
export function canvasTex(THREE, draw, size = 256, repeat = 1, color = true) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
export const speckle = (base, spread, n = 9000) => (g, s) => {
  g.fillStyle = `rgb(${base},${base},${base})`; g.fillRect(0, 0, s, s);
  for (let i = 0; i < n; i++) {
    const v = base + (Math.random() - .5) * spread | 0;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(Math.random() * s, Math.random() * s, 2, 2);
  }
};
