// rendering/scene.js — PBR materials, day cycle, soft shadows, probe-based indirect light, AO
import { canvasTex, speckle } from './textures.js';
import { createTerrain } from './terrain.js';
import { createWater, createParticles, createPost, createCameraRig } from './effects.js';

export function createSceneRig(THREE, container) {
  const W = container.clientWidth, H = Math.max(1, container.clientHeight);
  const scene = new THREE.Scene();
  scene.background = new THREE.Color();
  scene.fog = new THREE.FogExp2(0x9ab8d0, .011);
  const camera = new THREE.PerspectiveCamera(41, W / H, .5, 200);
  camera.position.set(0, 17, 23);
  const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(W, H);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  container.appendChild(renderer.domElement);

  const hemi = new THREE.HemisphereLight(0xbcd8ff, 0x5a4a35, .4);
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(4096, 4096);
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 });
  sun.shadow.bias = -.0003; sun.shadow.normalBias = .02;
  scene.add(hemi, sun);

  const concrete = canvasTex(THREE, speckle(215, 45));
  const asphalt = canvasTex(THREE, speckle(200, 130, 14000));
  const brushed = canvasTex(THREE, (g, s) => { for (let y = 0; y < s; y++) { const v = 170 + Math.random() * 80 | 0; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(0, y, s, 1); } });
  const std = o => new THREE.MeshStandardMaterial(o);
  const pbrMats = {
    concrete: std({ color: 0xc2c6cc, map: concrete, bumpMap: concrete, bumpScale: .5, roughness: .88 }),
    metal: std({ color: 0x9aa6b4, map: brushed, roughness: .32, metalness: .9 }),
    glass: std({ color: 0x8fc6e8, roughness: .04, metalness: .95 }),
    windows: []
  };

  const { trees } = createTerrain(THREE, scene);
  const water = createWater(THREE, scene);
  const particles = createParticles(THREE, scene);
  const rain = particles.ambient(trees);
  rain.pts.visible = false;
  const post = createPost(THREE, renderer, scene, camera, W, H);
  const cam = createCameraRig(THREE, camera, renderer.domElement, container);
  let raining = false, probeAge = 99, probe = null;
  cam.button('Rain', () => { raining = !raining; rain.pts.visible = raining; probeAge = 99; });
  cam.button('AO', () => { post.ao.enabled = !post.ao.enabled; });
  new ResizeObserver(() => {
    const w = container.clientWidth, h = Math.max(1, container.clientHeight);
    camera.aspect = w / h; camera.updateProjectionMatrix();
    renderer.setSize(w, h); post.composer.setSize(w, h);
  }).observe(container);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const night = new THREE.Color(0x0b1224), noon = new THREE.Color(0x8fbce6), dusk = new THREE.Color(0xe08a55), grey = new THREE.Color(0x6b7683);

  function update(dt, t, hour) {
    const a = (hour - 6) / 12 * Math.PI, up = Math.sin(a);
    const day = THREE.MathUtils.smoothstep(up, -.1, .3);
    const low = Math.max(0, 1 - Math.abs(up) * 3);
    if (up > 0) sun.position.set(Math.cos(a) * 26, 2 + up * 26, 9);
    else sun.position.set(-10, 22, 8); // moonlight
    sun.color.set(up > 0 ? 0xfff3e0 : 0x8fa8ff).lerp(dusk, up > 0 ? low : 0);
    sun.intensity = (up > 0 ? .3 + 2.2 * day : .3) * (raining ? .35 : 1);
    hemi.intensity = .15 + .35 * day;
    scene.background.copy(night).lerp(noon, day).lerp(dusk, low * .6);
    if (raining) scene.background.lerp(grey, .7 * day);
    scene.fog.color.copy(scene.background);
    scene.fog.density = raining ? .025 : .011;
    for (const m of pbrMats.windows) m.emissiveIntensity = (1 - day) * 1.4;
    const u = water.material.uniforms;
    u.time.value += dt * (raining ? 1.6 : .5);
    u.sunDirection.value.copy(sun.position).normalize();
    u.sunColor.value.copy(sun.color).multiplyScalar(day);
    particles.update(dt, t);
    cam.update(dt);
    // Indirect light: re-capture the lit scene into an environment map (one global probe)
    if ((probeAge += dt) > 2) {
      probeAge = 0;
      const rainOn = rain.pts.visible;
      water.visible = rain.pts.visible = false;
      scene.position.y = -1.5; // lift the capture point above the streets
      const next = pmrem.fromScene(scene, .02, .1, 100);
      scene.position.y = 0;
      water.visible = true; rain.pts.visible = rainOn;
      scene.environment = next.texture;
      probe?.dispose(); probe = next;
    }
  }

  return { scene, camera, renderer, pbrMats, particles, asphalt, update, render: () => post.composer.render() };
}
