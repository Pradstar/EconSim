// simulation/engine.js — Main world simulation orchestrating all 8 modular folders
import { WORLD_W, WORLD_H, DEFAULT_POLICY, TERRAIN_HEIGHTS } from '../research/models.js';
import { createEconomyState, stepMindustryChain, computeRealGDP } from '../economy/macro.js';
import { createTraffic } from '../transport/traffic.js';
import { bindCityPanel } from '../ui/city.js';
import { getWorkdayLength, isRushHour, isWorkingHour } from '../citizens/population.js';
import { createBuildingMesh, BUILDING_TYPES } from '../buildings/catalog.js';
import { TransportNetwork } from '../transport/network.js';
import { createSceneRig } from '../rendering/scene.js';
import { bindHUD } from '../ui/hud.js';

export function startSimulation(THREE, viewportEl, hudEl) {
  const policy = { ...DEFAULT_POLICY };
  const state = createEconomyState();
  const transport = new TransportNetwork();
  const rig = createSceneRig(THREE, viewportEl);
  const netGroup = new THREE.Group();
  rig.scene.add(netGroup);

  const terr = new Uint8Array(WORLD_W * WORLD_H).fill(1);
  const elevFn = i => Math.max(TERRAIN_HEIGHTS[terr[i]] || 0, 0);

  // Seed initial road + rail grade crossing intersection demo
  for (let x = 8; x <= 21; x++) transport.paveRoad(10 * WORLD_W + x, state, 'arterial');
  for (let z = 5; z <= 15; z++) transport.layRail(z * WORLD_W + 14, state);
  transport.asphalt = rig.asphalt;
  const free = { cash: 1e9 };
  for (let x = 9; x <= 19; x++) for (const z of [7, 13]) transport.paveRoad(z * WORLD_W + x, free, 'street');
  for (let z = 7; z <= 13; z++) for (const x of [9, 19]) transport.paveRoad(z * WORLD_W + x, free, 'collector');
  transport.rebuildMeshes(THREE, netGroup, elevFn);

  // Seed starter buildings with LOD details
  const buildings = [];
  [['HOUSE', 9 * WORLD_W + 10], ['STEEL', 9 * WORLD_W + 17], ['DEPOT', 11 * WORLD_W + 15], ['BANK', 11 * WORLD_W + 11],
    ...[[11,8],[12,8],[13,8],[11,12],[12,12],[13,12],[10,6],[12,6]].map(([x, z]) => ['HOUSE', z * WORLD_W + x]),
    ...[['MARKET',16,8],['HOSPITAL',16,12],['UNI',17,6],['FARM',18,14],['CANNERY',16,14]].map(([k, x, z]) => [k, z * WORLD_W + x])].forEach(([k, idx]) => {
    const mesh = createBuildingMesh(THREE, k, idx, rig.pbrMats);
    mesh.position.set((idx % WORLD_W) - WORLD_W / 2 + 0.5, elevFn(idx), ((idx / WORLD_W) | 0) - WORLD_H / 2 + 0.5);
    rig.scene.add(mesh);
    for (const e of mesh.userData.emitters) rig.particles.emit(e.type, { x: mesh.position.x + e.x, y: mesh.position.y + e.y, z: mesh.position.z + e.z });
    buildings.push({ k, i: idx, level: 1, cond: 1, mesh });
  });

  const callbacks = { railLen: transport.getPrimaryRailLoop().length };
  const refreshHUD = bindHUD(hudEl, policy, state, transport, callbacks);

  const traffic = createTraffic(THREE, rig.scene, transport);
  const refreshCity = bindCityPanel(THREE, hudEl, rig, buildings.map(b => Object.assign(b, { name: BUILDING_TYPES[b.k].name, cap: BUILDING_TYPES[b.k].capacity })));
  const society = new Worker(new URL('../citizens/society.worker.js', import.meta.url), { type: 'module' });
  let flow = { cars: 0, waiting: 0 }, employed = 40;
  society.onmessage = ({ data }) => { employed = data.stats.employed; refreshCity(data, flow); };
  society.postMessage({ policy, buildings: buildings.map(({ k, i, name, cap }) => ({ k, i, name, cap })) });

  let last = performance.now();
  let chainAccum = 0;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    state.hour += dt * 0.45;
    if (state.hour >= 24) { state.hour -= 24; state.day++; }

    rig.update(dt, now / 1000, state.hour);

    const demand = isRushHour(state.hour, policy) ? 1 : isWorkingHour(state.hour, policy) ? .45 : .12;
    flow = traffic.update(dt, now / 1000, demand, employed);

    // Economic & Mindustry supply chain tick
    chainAccum += dt;
    if (chainAccum >= 0.8) {
      chainAccum = 0;
      stepMindustryChain(state);
      const gdp = computeRealGDP(buildings, policy, getWorkdayLength(policy));
      state.gdpProd = gdp.production;
      state.gdpExp = gdp.expenditure;
      state.gdpInc = gdp.income;
      callbacks.railLen = transport.getPrimaryRailLoop().length;
      refreshHUD();
      society.postMessage({ policy });
    }

    rig.render();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
