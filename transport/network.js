// transport/network.js — Fixed grade-crossing road/rail network, road hierarchy, BFS rail routing & wear
import { WORLD_W, WORLD_H, ROAD_TIERS } from '../research/models.js';

export class TransportNetwork {
  constructor() {
    this.roads = new Set();
    this.rails = new Set();
    this.roadTiers = new Map();
    this.roadWear = new Map();
    this.activeTier = 'collector';
  }

  static tileX(i) { return i % WORLD_W; }
  static tileZ(i) { return (i / WORLD_W) | 0; }
  static neighbors4(i) {
    const out = [];
    const x = i % WORLD_W;
    if (x > 0) out.push(i - 1);
    if (x < WORLD_W - 1) out.push(i + 1);
    if (i >= WORLD_W) out.push(i - WORLD_W);
    if (i + WORLD_W < WORLD_W * WORLD_H) out.push(i + WORLD_W);
    return out;
  }

  // Grade-crossing fix: paving a road NEVER deletes an existing rail on the same tile
  paveRoad(i, state, tierKey = this.activeTier) {
    if (i < 0 || i >= WORLD_W * WORLD_H || this.roads.has(i)) return false;
    const tier = ROAD_TIERS[tierKey] || ROAD_TIERS.collector;
    if (state.cash < tier.cost) return false;
    state.cash -= tier.cost;
    this.roads.add(i);
    this.roadTiers.set(i, tierKey);
    this.roadWear.set(i, 0);
    return true;
  }

  // Grade-crossing fix: laying rail NEVER deletes an existing road on the same tile
  layRail(i, state) {
    if (i < 0 || i >= WORLD_W * WORLD_H || this.rails.has(i)) return false;
    if (state.cash < 12) return false;
    state.cash -= 12;
    this.rails.add(i);
    return true;
  }

  clearTile(i) {
    const changed = this.roads.delete(i) | this.rails.delete(i);
    this.roadTiers.delete(i);
    this.roadWear.delete(i);
    return Boolean(changed);
  }

  isGradeCrossing(i) {
    return this.roads.has(i) && this.rails.has(i);
  }

  repaveAll(state) {
    let dirty = 0;
    for (const i of this.roads) if ((this.roadWear.get(i) || 0) > 12) dirty++;
    const cost = Math.max(10, Math.round(dirty * 2.5));
    if (dirty === 0 || state.cash < cost) return { ok: false, dirty, cost };
    state.cash -= cost;
    for (const i of this.roads) this.roadWear.set(i, 0);
    return { ok: true, dirty, cost };
  }

  // BFS longest connected rail component so freight trains never stall on disconnected spurs
  getPrimaryRailLoop() {
    const seen = new Set();
    let best = [];
    for (const start of this.rails) {
      if (seen.has(start)) continue;
      const comp = [];
      const q = [start];
      seen.add(start);
      while (q.length) {
        const cur = q.shift();
        comp.push(cur);
        for (const n of TransportNetwork.neighbors4(cur)) {
          if (this.rails.has(n) && !seen.has(n)) {
            seen.add(n);
            q.push(n);
          }
        }
      }
      if (comp.length > best.length) best = comp;
    }
    return best;
  }

  rebuildMeshes(THREE, group, elevFn) {
    while (group.children.length) group.remove(group.children.pop());
    this.slabs = new Map();
    const railSteel = new THREE.MeshStandardMaterial({ color: 0xc2c9d2, roughness: 0.35, metalness: 0.8 });
    const sleeperMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.92 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf6df82 });

    for (const i of this.roads) {
      const tx = TransportNetwork.tileX(i), tz = TransportNetwork.tileZ(i);
      const wx = tx - WORLD_W / 2 + 0.5, wz = tz - WORLD_H / 2 + 0.5;
      const y = elevFn(i) + 0.03;
      const tier = ROAD_TIERS[this.roadTiers.get(i) || 'collector'];
      const ew = [i - 1, i + 1].some(n => this.roads.has(n) && TransportNetwork.tileZ(n) === tz);
      const ns = [i - WORLD_W, i + WORLD_W].some(n => this.roads.has(n));
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(ew ? 1 : tier.width, 0.03, ns ? 1 : tier.width),
        new THREE.MeshStandardMaterial({ color: tier.color, map: this.asphalt, bumpMap: this.asphalt, bumpScale: 0.4, roughness: 0.93 })
      );
      slab.position.set(wx, y, wz);
      slab.receiveShadow = true;
      group.add(slab);
      this.slabs.set(i, slab);

      const dash = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.025), stripeMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(wx, y + 0.017, wz);
      if (ns) dash.rotation.z = Math.PI / 2;
      if (!(ew && ns)) group.add(dash);
    }

    // Dual oriented steel rails + wooden sleepers raised slightly at grade crossings
    for (const i of this.rails) {
      const tx = TransportNetwork.tileX(i), tz = TransportNetwork.tileZ(i);
      const wx = tx - WORLD_W / 2 + 0.5, wz = tz - WORLD_H / 2 + 0.5;
      const y = elevFn(i) + (this.isGradeCrossing(i) ? 0.056 : 0.042);
      const hasNS = TransportNetwork.neighbors4(i).some(n => this.rails.has(n) && TransportNetwork.tileX(n) === tx);

      const railGroup = new THREE.Group();
      railGroup.position.set(wx, y, wz);
      if (hasNS) railGroup.rotation.y = Math.PI / 2;

      for (const off of [-0.14, 0.14]) {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.022, 0.03), railSteel);
        rail.position.z = off;
        railGroup.add(rail);
      }
      for (let s = -0.36; s <= 0.361; s += 0.18) {
        const sl = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.014, 0.42), sleeperMat);
        sl.position.set(s, -0.008, 0);
        railGroup.add(sl);
      }
      group.add(railGroup);
    }
  }
}
