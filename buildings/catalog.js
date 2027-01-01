import { canvasTex } from '../rendering/textures.js';
// buildings/catalog.js — Building catalog, occupancy, procedural architecture & 4-stage construction
export const BUILDING_TYPES = {
  MINE:     { name: 'Iron Mine',       cost: 150, color: 0x8a8f99, category: 'Industrial', capacity: 18 },
  POWER:    { name: 'Power Plant',     cost: 190, color: 0x4b93b8, category: 'Utilities',  capacity: 12 },
  STEEL:    { name: 'Steel Mill',      cost: 260, color: 0x99705f, category: 'Industrial', capacity: 20 },
  FARM:     { name: 'Protein Farm',    cost: 120, color: 0x8fae4a, category: 'Industrial', capacity: 14 },
  PEARL:    { name: 'Pearl Refinery',  cost: 220, color: 0x57c9c2, category: 'Industrial', capacity: 14 },
  CANNERY:  { name: 'Cannery',         cost: 240, color: 0xc46a45, category: 'Industrial', capacity: 18 },
  DEPOT:    { name: 'Freight Depot',   cost: 230, color: 0xd49c46, category: 'Transport',  capacity: 16 },
  WATER:    { name: 'Water Treatment', cost: 210, color: 0x3b82f6, category: 'Utilities',  capacity: 10 },
  WASTE:    { name: 'Waste Plant',     cost: 200, color: 0x65a30d, category: 'Utilities',  capacity: 10 },
  HOUSE:    { name: 'Residences',      cost: 110, color: 0xd4b996, category: 'Civic',      capacity: 12 },
  MARKET:   { name: 'Market',          cost: 140, color: 0xeab308, category: 'Commercial', capacity: 12 },
  BANK:     { name: 'Bank Tower',      cost: 300, color: 0x60a5fa, category: 'Commercial', capacity: 14 },
  HOSPITAL: { name: 'Hospital',        cost: 270, color: 0xf87171, category: 'Civic',      capacity: 16 },
  LAB:      { name: 'Research Lab',    cost: 310, color: 0xa78bfa, category: 'Research',   capacity: 12 },
  UNI:      { name: 'University',      cost: 330, color: 0x38bdf8, category: 'Research',   capacity: 22 }
};

const geoCache = new Map(), matCache = new Map();

function facade(THREE, color, glassy, pbrMats) {
  const key = color + (glassy ? 'g' : 'w');
  if (matCache.has(key)) return matCache.get(key);
  const paint = (wall, win) => canvasTex(THREE, (g, s) => {
    g.fillStyle = wall; g.fillRect(0, 0, s, s);
    for (let x = 0; x < 4; x++) for (let y = 0; y < 4; y++) {
      g.fillStyle = typeof win === 'function' ? win() : win;
      g.fillRect(x * 32 + (glassy ? 2 : 8), y * 32 + 7, glassy ? 28 : 16, glassy ? 23 : 18);
    }
  }, 128);
  const hex = '#' + color.toString(16).padStart(6, '0');
  const m = new THREE.MeshStandardMaterial({
    map: paint(hex, glassy ? '#6f9fc4' : '#27384d'),
    emissiveMap: paint('#000', () => Math.random() > .4 ? '#ffd58a' : '#000'),
    emissive: 0xffffff, emissiveIntensity: 0,
    roughness: glassy ? .12 : .75, metalness: glassy ? .7 : .05
  });
  pbrMats.windows.push(m); matCache.set(key, m);
  return m;
}

export function createBuildingMesh(THREE, typeKey, index, pbrMats) {
  const spec = BUILDING_TYPES[typeKey] || BUILDING_TYPES.HOUSE;
  let seed = (index * 2654435761 + typeKey.charCodeAt(0)) % 2147483646 + 1;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  rnd(); rnd();
  const near = new THREE.Group(), emitters = [];
  const add = (geo, mat, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true;
    near.add(m); return m;
  };
  const box = (w, h, d) => {
    const k = [w, h, d].map(n => n.toFixed(2)).join();
    if (!geoCache.has(k)) geoCache.set(k, new THREE.BoxGeometry(w, h, d));
    return geoCache.get(k);
  };
  const industrial = spec.category === 'Industrial' || spec.category === 'Utilities';
  const tall = typeKey === 'BANK';
  const wall = facade(THREE, spec.color, tall || typeKey === 'LAB', pbrMats);
  const sides = [wall, wall, pbrMats.concrete, pbrMats.concrete, wall, wall];
  const tiers = tall ? 3 : 1 + (rnd() > .55 ? 1 : 0);
  let w = .62 + rnd() * .2, d = .62 + rnd() * .2, y = 0;
  for (let i = 0; i < tiers; i++) {
    const h = (tall ? .6 : industrial ? .36 : .42) + rnd() * .22;
    add(box(w, h, d), sides, 0, y + h / 2, 0);
    y += h;
    add(box(w + .05, .04, d + .05), pbrMats.concrete, 0, y, 0);
    if (i < tiers - 1) { w *= .76; d *= .76; }
  }
  if (typeKey === 'HOUSE' && rnd() > .3) {
    const roof = new THREE.ConeGeometry(.72, .3, 4).rotateY(Math.PI / 4).scale(w, 1, d);
    add(roof, new THREE.MeshStandardMaterial({ color: rnd() > .5 ? 0x9a4a38 : 0x4d5866, roughness: .85 }), 0, y + .16, 0);
  } else if (industrial) {
    const n = 1 + (rnd() * 2 | 0);
    for (let i = 0; i < n; i++) {
      const x = -w * .28 + i * w * .42, h = .35 + rnd() * .3;
      add(new THREE.CylinderGeometry(.05, .07, h, 10), pbrMats.metal, x, y + h / 2, -d * .25);
      emitters.push({ type: typeKey === 'POWER' || typeKey === 'WATER' ? 'steam' : 'smoke', x, y: y + h, z: -d * .25 });
    }
    add(new THREE.CylinderGeometry(.14, .14, .2, 12), pbrMats.metal, w * .2, y + .1, d * .2);
  } else {
    for (let i = 0; i < 3; i++) add(box(.12, .08, .1), pbrMats.metal, (rnd() - .5) * w * .7, y + .05, (rnd() - .5) * d * .7);
    if (tall || rnd() > .5) add(new THREE.CylinderGeometry(.008, .015, .4, 6), pbrMats.metal, 0, y + .2, 0);
  }
  add(box(.14, .18, .03), pbrMats.glass, 0, .09, near.children[0].geometry.parameters.depth / 2 + .01);

  const far = new THREE.Mesh(box(.72, y, .72), new THREE.MeshStandardMaterial({ color: spec.color, roughness: .8 }));
  far.position.y = y / 2; far.castShadow = far.receiveShadow = true;
  const lod = new THREE.LOD();
  lod.addLevel(near, 0); lod.addLevel(far, 34, .08);
  lod.userData.emitters = emitters;
  return lod;
}
