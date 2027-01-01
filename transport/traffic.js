// Lane-following cars and pedestrians (InstancedMesh), signals, queues and road wear
import { WORLD_W, WORLD_H, ROAD_TIERS } from '../research/models.js';
import { TransportNetwork } from './network.js';

export function createTraffic(THREE, scene, net) {
  const CARS = 70, WALKERS = 120;
  const pos = i => ({ x: TransportNetwork.tileX(i) - WORLD_W / 2 + .5, z: TransportNetwork.tileZ(i) - WORLD_H / 2 + .5 });
  const links = i => TransportNetwork.neighbors4(i).filter(n => net.roads.has(n));
  const junction = i => links(i).length >= 3;
  const tiles = [...net.roads];
  const pick = a => a[Math.random() * a.length | 0];
  function instances(geo, n) {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .45, metalness: .25 }), n);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) m.setColorAt(i, c.setHSL(Math.random(), .6, .55));
    m.castShadow = true; m.frustumCulled = false; scene.add(m); return m;
  }
  const carMesh = instances(new THREE.BoxGeometry(.24, .11, .13), CARS);
  const walkMesh = instances(new THREE.CapsuleGeometry(.025, .07, 2, 6), WALKERS);
  const agents = (n, walker) => Array.from({ length: n }, () => {
    const a = pick(tiles);
    return { a, b: pick(links(a)), p: Math.random(), walker, wait: 0, x: null, z: 0 };
  });
  const cars = agents(CARS, false), walkers = agents(WALKERS, true);

  // Signal masts at every junction
  const green = (from, to, t) => (Math.abs(to - from) === 1) === (Math.floor(t / 5) % 2 === 0);
  const lamps = tiles.filter(junction).map(i => {
    const make = dz => {
      const l = new THREE.Mesh(new THREE.SphereGeometry(.05, 8, 8), new THREE.MeshBasicMaterial());
      l.position.set(pos(i).x + .46, .45, pos(i).z + dz); scene.add(l);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(.012, .012, .45, 6), new THREE.MeshStandardMaterial({ color: 0x333333 }));
      pole.position.set(pos(i).x + .46, .22, pos(i).z + dz); scene.add(pole);
      return l;
    };
    return { ew: make(.46), ns: make(-.46) };
  });

  const dummy = new THREE.Object3D();
  let waiting = 0;
  function move(list, mesh, count, dt, t) {
    const lanes = new Map();
    for (const c of list.slice(0, count)) {
      const key = c.a * 1000 + c.b;
      if (!lanes.has(key)) lanes.set(key, []);
      lanes.get(key).push(c);
    }
    for (let i = 0; i < count; i++) {
      const c = list[i];
      const speed = c.walker ? .22 : .8 * ROAD_TIERS[net.roadTiers.get(c.a) || 'collector'].speed;
      let p = c.p + speed * dt;
      const stop = junction(c.b) && !junction(c.a) && c.p <= .5 && p > .5 && !green(c.a, c.b, t);
      const queued = !c.walker && lanes.get(c.a * 1000 + c.b).some(o => o !== c && o.p > c.p && o.p - c.p < .32);
      if (stop || (queued && c.wait < 6)) { c.wait += dt; p = c.p; if (!c.walker) waiting++; } else c.wait = 0;
      if (p >= 1) {
        const options = links(c.b).filter(n => n !== c.a);
        const next = options.length ? pick(options) : c.a;
        c.a = c.b; c.b = next; p -= 1;
        if (!c.walker) net.roadWear.set(c.a, Math.min(100, (net.roadWear.get(c.a) || 0) + .12));
      }
      c.p = p;
      const A = pos(c.a), B = pos(c.b), dx = B.x - A.x, dz = B.z - A.z;
      const off = c.walker ? .37 : .15; // left-hand traffic
      const tx = A.x + dx * p + dz * off, tz = A.z + dz * p - dx * off;
      if (c.x === null) { c.x = tx; c.z = tz; }
      const k = Math.min(1, dt * 14);
      c.x += (tx - c.x) * k; c.z += (tz - c.z) * k;
      dummy.position.set(c.x, c.walker ? .13 : .13, c.z);
      dummy.rotation.y = Math.atan2(-dz, dx); dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.count = count; mesh.instanceMatrix.needsUpdate = true;
  }
  const worn = new THREE.Color(0x8a6a4a);
  return {
    update(dt, t, demand, employed) {
      waiting = 0;
      const n = Math.round(Math.min(CARS, employed * .8) * demand) + 3;
      move(cars, carMesh, Math.min(CARS, n), dt, t);
      move(walkers, walkMesh, Math.min(WALKERS, Math.round(employed * (.3 + demand))), dt, t);
      for (const l of lamps) {
        const ew = Math.floor(t / 5) % 2 === 0;
        l.ew.material.color.set(ew ? 0x22dd55 : 0xee3333);
        l.ns.material.color.set(ew ? 0xee3333 : 0x22dd55);
      }
      for (const [i, slab] of net.slabs) slab.material.color.set(ROAD_TIERS[net.roadTiers.get(i)].color).lerp(worn, (net.roadWear.get(i) || 0) / 100);
      return { cars: Math.min(CARS, n), waiting };
    }
  };
}
