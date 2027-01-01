// City statistics panel and click-to-inspect building occupancy
export function bindCityPanel(THREE, hudEl, rig, buildings) {
  const el = document.createElement('div');
  el.style.cssText = 'padding:0 12px 12px;font-size:12px;line-height:1.6';
  el.innerHTML = '<div></div><div style="margin-top:8px;border-top:1px solid #334155;padding-top:8px">Click a building to see who lives or works there.</div>';
  hudEl.appendChild(el);
  const [stats, info] = el.children;
  let selected = null, occ = {}, down = [0, 0];
  const dom = rig.renderer.domElement, ray = new THREE.Raycaster();
  function show() {
    if (!selected) return;
    const o = occ[selected.i] || { count: 0, list: [] };
    const home = selected.k === 'HOUSE';
    info.innerHTML = `<b style="color:#fbbf24">${selected.name}</b><br>${home ? 'Residents' : 'Workers'}: <b>${o.count}</b> of ${selected.cap}<br>` +
      o.list.map(p => `${p.name}, ${Math.floor(p.age)}<br><span style="color:#9aa7c7">${p.occupation} · $${p.income}/month · happiness ${p.happy}</span>`).join('<br>');
  }
  dom.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
  dom.addEventListener('pointerup', e => {
    if (Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return;
    const r = dom.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), rig.camera);
    const hit = ray.intersectObjects(buildings.map(b => b.mesh), true)[0];
    if (!hit) return;
    selected = buildings.find(b => { for (let o = hit.object; o; o = o.parent) if (o === b.mesh) return true; return false; });
    show();
  });
  return (data, traffic) => {
    occ = data.occ; const s = data.stats;
    stats.innerHTML = `Population <b>${s.population}</b> in ${s.households} households<br>Employed ${s.employed}, seeking work ${s.seeking}<br>Vacancies ${s.vacancies}, free beds ${s.freeBeds}<br>Happiness ${s.happiness}/100<br>Struggling ${s.struggling}, affluent ${s.affluent}<br>Moved in ${s.movedIn}, moved out ${s.movedOut}<br>Cars ${traffic.cars}, waiting ${traffic.waiting}`;
    show();
  };
}
