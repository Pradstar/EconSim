// Water, particles, post-processing, camera rig and reflection probe
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { Water } from 'three/addons/objects/Water.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { canvasTex } from './textures.js';

export function createWater(THREE, scene) {
  // tileable wave normal map
  const normals = canvasTex(THREE, (g, s) => {
    const img = g.createImageData(s, s), k = Math.PI * 2 / s;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) {
      const i = (y * s + x) * 4;
      img.data[i] = 128 + 45 * Math.sin(k * (3 * x + 2 * y)) + 30 * Math.sin(k * (7 * x - 5 * y));
      img.data[i + 1] = 128 + 45 * Math.cos(k * (2 * x - 4 * y)) + 30 * Math.cos(k * (6 * x + 8 * y));
      img.data[i + 2] = 255; img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, 256, 1, false);
  const water = new Water(new THREE.PlaneGeometry(90, 70), { textureWidth: 512, textureHeight: 512, waterNormals: normals, sunDirection: new THREE.Vector3(0, 1, 0), waterColor: 0x0f4c5c, distortionScale: 1.2, fog: true });
  water.material.uniforms.size.value = 4;
  water.rotation.x = -Math.PI / 2; water.position.y = -.25;
  scene.add(water);
  return water;
}

export function createParticles(THREE, scene) {
  const sprite = streak => canvasTex(THREE, (g, s) => {
    if (streak) { g.fillStyle = '#fff'; g.fillRect(s / 2 - 2, 4, 4, s - 8); return; }
    const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    r.addColorStop(0, '#fff'); r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r; g.fillRect(0, 0, s, s);
  }, 64);
  const soft = sprite(false), systems = [];
  function system(n, color, size, opacity, spawn, vel, map = soft) {
    const pos = new Float32Array(n * 3), life = new Float32Array(n);
    const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color, size, map, transparent: true, opacity, depthWrite: false }));
    pts.frustumCulled = false; scene.add(pts);
    const reset = (i, first) => { pos.set(spawn(), i * 3); life[i] = first ? Math.random() * vel.life : vel.life; };
    for (let i = 0; i < n; i++) reset(i, true);
    const s = { pts, update(dt, t) {
      if (!pts.visible) return;
      for (let i = 0; i < n; i++) {
        pos[i * 3] += (vel.x + Math.sin(t + i) * vel.sway) * dt;
        pos[i * 3 + 1] += vel.y * dt;
        pos[i * 3 + 2] += Math.cos(t * .7 + i) * vel.sway * dt;
        if ((life[i] -= dt) < 0 || pos[i * 3 + 1] < 0) reset(i);
      }
      geo.attributes.position.needsUpdate = true;
    } };
    systems.push(s);
    return s;
  }
  const rnd = a => (Math.random() - .5) * a;
  return {
    emit(type, p) {
      const at = () => [p.x + rnd(.08), p.y, p.z + rnd(.08)];
      if (type === 'smoke') system(45, 0x6f6f74, .42, .45, at, { x: .18, y: .5, sway: .12, life: 3.5 });
      else system(30, 0xf1f5f9, .32, .4, at, { x: .08, y: .65, sway: .08, life: 1.8 });
    },
    ambient(trees) {
      system(160, 0xcbb589, .1, .45, () => [rnd(24), .1 + Math.random() * .7, rnd(16)], { x: .5, y: .02, sway: .3, life: 6 });
      system(260, 0xd9822b, .12, 1, () => { const t = trees[Math.random() * trees.length | 0]; return [t.x + rnd(.8), t.y + .2, t.z + rnd(.8)]; }, { x: .25, y: -.28, sway: .5, life: 8 });
      return system(3500, 0xaecbe8, .34, .55, () => [rnd(44), 2 + Math.random() * 14, rnd(32)], { x: .8, y: -12, sway: 0, life: 1.5 }, sprite(true));
    },
    update: (dt, t) => systems.forEach(s => s.update(dt, t))
  };
}

export function createPost(THREE, renderer, scene, camera, w, h) {
  const target = new THREE.WebGLRenderTarget(w, h, { samples: 4, type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, target);
  const ao = new GTAOPass(scene, camera, w, h);
  ao.updateGtaoMaterial({ radius: .6, thickness: 1, distanceExponent: 1, scale: 1.2 });
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(ao);
  composer.addPass(new OutputPass());
  return { composer, ao };
}

export function createCameraRig(THREE, camera, dom, container) {
  const controls = new OrbitControls(camera, dom);
  Object.assign(controls, { enableDamping: true, dampingFactor: .07, minDistance: 4, maxDistance: 48, maxPolarAngle: 1.42, autoRotateSpeed: .7 });
  const views = { Overview: [[0, 17, 23], [0, 0, 0]], Street: [[-6, 2.4, 6], [-2, .4, 0]], Top: [[0, 36, .1], [0, 0, 0]] };
  let tween = null;
  const bar = document.createElement('div');
  bar.style.cssText = 'position:absolute;left:10px;bottom:10px;display:flex;gap:6px;flex-wrap:wrap;align-items:center;background:#0b1224cc;padding:6px;border-radius:8px;font:12px system-ui';
  const button = (label, fn) => { const b = document.createElement('button'); b.textContent = label; b.onclick = () => fn(b); bar.appendChild(b); };
  for (const [name, [pos, look]] of Object.entries(views)) button(name, () => {
    controls.autoRotate = false;
    tween = { k: 0, p0: camera.position.clone(), t0: controls.target.clone(), p1: new THREE.Vector3(...pos), t1: new THREE.Vector3(...look) };
  });
  button('Cinematic', () => { controls.autoRotate = !controls.autoRotate; });
  const fov = document.createElement('input');
  Object.assign(fov, { type: 'range', min: 22, max: 70, value: camera.fov, title: 'Perspective (field of view)' });
  fov.oninput = () => { camera.fov = +fov.value; camera.updateProjectionMatrix(); };
  bar.append('Lens', fov);
  container.appendChild(bar);
  controls.addEventListener('start', () => { tween = null; controls.autoRotate = false; });
  return { button, update(dt) {
    if (tween) {
      tween.k = Math.min(1, tween.k + dt / 1.8);
      const e = tween.k * tween.k * (3 - 2 * tween.k);
      camera.position.lerpVectors(tween.p0, tween.p1, e);
      controls.target.lerpVectors(tween.t0, tween.t1, e);
      if (tween.k === 1) tween = null;
    }
    controls.update(dt);
  } };
}
