// ui/hud.js — Dashboard, variable workday controls, road hierarchy & Mindustry resource inspector
import { ROAD_TIERS, MINDUSTRY_META } from '../research/models.js';
import { getWorkdayLength } from '../citizens/population.js';

export function bindHUD(container, policy, state, transport, callbacks) {
  container.innerHTML = `
    <div style="display:flex;flex-direction:column;gap:8px;padding:12px;font-size:12px">
      <div style="font-weight:700;color:#fbbf24">Stellar Fiscal Command — Modular</div>
      <div id="hud-clock">Day 1 • 06:30 • Cash $3,600</div>
      <label>Workday Start <b id="v-ws">${policy.workStart}:00</b>
        <input type="range" id="s-ws" min="0" max="23" value="${policy.workStart}">
      </label>
      <label>Workday End <b id="v-we">${policy.workEnd}:00</b>
        <input type="range" id="s-we" min="0" max="23" value="${policy.workEnd}">
      </label>
      <div id="v-wlen">Shift Length: ${getWorkdayLength(policy)} hrs/day</div>
      <label>Road Hierarchy
        <select id="s-tier">
          ${Object.entries(ROAD_TIERS).map(([k, v]) => `<option value="${k}" ${k === transport.activeTier ? 'selected' : ''}>${v.label} ($${v.cost})</option>`).join('')}
        </select>
      </label>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button id="b-repave">Repave Roads</button>
        <button id="b-drill">+Drill ($60)</button>
        <button id="b-surge">+Surge ($180)</button>
      </div>
      <div id="mindustry-grid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:4px"></div>
    </div>
  `;

  const syncShift = () => {
    policy.workStart = Number(container.querySelector('#s-ws').value);
    policy.workEnd   = Number(container.querySelector('#s-we').value);
    container.querySelector('#v-ws').textContent = `${policy.workStart}:00`;
    container.querySelector('#v-we').textContent = `${policy.workEnd}:00`;
    container.querySelector('#v-wlen').textContent = `Shift Length: ${getWorkdayLength(policy)} hrs/day`;
  };
  container.querySelector('#s-ws').addEventListener('input', syncShift);
  container.querySelector('#s-we').addEventListener('input', syncShift);
  container.querySelector('#s-tier').addEventListener('change', e => { transport.activeTier = e.target.value; });
  container.querySelector('#b-repave').addEventListener('click', () => transport.repaveAll(state));
  container.querySelector('#b-drill').addEventListener('click', () => { if (state.cash >= 60) { state.cash -= 60; state.nodes.drills++; } });
  container.querySelector('#b-surge').addEventListener('click', () => { if (state.cash >= 180) { state.cash -= 180; state.nodes.forges++; } });

  return function refresh() {
    const h = Math.floor(state.hour % 24).toString().padStart(2, '0');
    const m = Math.floor((state.hour % 1) * 60).toString().padStart(2, '0');
    container.querySelector('#hud-clock').textContent = `Day ${state.day} • ${h}:${m} • Cash $${Math.round(state.cash)} • Rail loop: ${callbacks.railLen}`;
    container.querySelector('#mindustry-grid').innerHTML = MINDUSTRY_META.map(x =>
      `<div style="background:rgba(255,255,255,0.06);padding:3px 5px;border-radius:4px"><span style="color:${x.color}">${x.label}</span> <b>${Math.floor(state.resources[x.key])}</b></div>`
    ).join('');
  };
}
