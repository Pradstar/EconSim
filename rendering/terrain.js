// Terrain (flat build grid, river, hills) and instanced vegetation and rocks
import { WORLD_W, WORLD_H } from '../research/models.js';
import { canvasTex, speckle } from './textures.js';

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const noise = (x, z) => Math.sin(x * .23 + z * .11) * Math.cos(z * .19 - x * .07) + .5 * Math.sin(x * .57 - z * .43);
export const outside = (x, z) => Math.hypot(Math.max(Math.abs(x) - WORLD_W / 2, 0), Math.max(Math.abs(z) - WORLD_H / 2, 0));
export function heightAt(x, z) {
  const d = outside(x, z);
  const river = -.9 * smooth(.6, 2, d) * (1 - smooth(4, 6, d));
  const hills = smooth(5, 16, d) * (2.6 + 2.2 * noise(x, z));
  return river + Math.max(hills, -.2);
}

export function createTerrain(THREE, scene) {
  const geo = new THREE.PlaneGeometry(90, 70, 180, 140).rotateX(-Math.PI / 2);
  const p = geo.attributes.position, cols = [], c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), h = heightAt(x, z);
    p.setY(i, h);
    const n = noise(x * 3, z * 3);
    c.set(h < -.08 ? 0x8a7452 : h > 3.6 ? 0x85817a : n > .75 ? 0x7d6a45 : 0x557f3c).offsetHSL(0, 0, n * .025);
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  geo.computeVertexNormals();
  const tex = canvasTex(THREE, speckle(220, 70), 256, 24);
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: tex, bumpMap: tex, bumpScale: .6, roughness: .95 }));
  ground.receiveShadow = true;
  scene.add(ground);

  const dummy = new THREE.Object3D();
  function scatter(g, color, count, minD, scale, lift, shadow = true) {
    const m = new THREE.InstancedMesh(g, new THREE.MeshStandardMaterial({ color, roughness: .9, flatShading: true }), count);
    const spots = [];
    for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) {
      const x = (Math.random() - .5) * 70, z = (Math.random() - .5) * 52, y = heightAt(x, z);
      if (outside(x, z) < minD || y < -.05) continue;
      const s = scale * (.6 + Math.random() * .8);
      dummy.position.set(x, y + lift * s, z); dummy.scale.setScalar(s); dummy.rotation.y = Math.random() * 6.3; dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      m.setColorAt(i, c.setScalar(.8 + Math.random() * .35));
      spots.push(dummy.position.clone()); i++;
    }
    m.count = spots.length; m.castShadow = shadow; m.receiveShadow = true;
    scene.add(m);
    return spots;
  }
  const state = Math.random;
  let seed = 7; Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const start = seed;
  const trees = scatter(new THREE.IcosahedronGeometry(.45, 1), 0x3f7a35, 420, 6, 1, .85);
  const end = seed; seed = start;
  scatter(new THREE.CylinderGeometry(.06, .09, .6, 5), 0x5b4330, 420, 6, 1, .3);
  seed = end;
  scatter(new THREE.DodecahedronGeometry(.22), 0x8d8a83, 160, 1, 1, .1);
  scatter(new THREE.ConeGeometry(.04, .16, 4), 0x6b9a45, 1400, .15, 1, .07, false);
  Math.random = state;
  return { ground, trees };
}
