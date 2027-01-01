// economy/macro.js — Markets, 3-approach Real GDP, monetary/fiscal accounting & Mindustry supply chain
export function createEconomyState() {
  return {
    day: 1,
    hour: 6.5,
    cash: 3600,
    gdpProd: 0,
    gdpExp: 0,
    gdpInc: 0,
    inflation: 0.02,
    policyRate: 0.04,
    gini: 0.34,
    debt: 0,
    cyclePhase: 'Expansion',
    resources: {
      copper: 45, lead: 32, sand: 40, coal: 28,
      graphite: 12, silicon: 8, titanium: 6, plastanium: 2, surge: 0
    },
    nodes: { drills: 2, presses: 1, smelters: 1, forges: 0 }
  };
}

export function stepMindustryChain(state) {
  const r = state.resources;
  const n = state.nodes;
  r.copper += n.drills * 0.9;
  r.lead   += n.drills * 0.65;
  r.sand   += n.drills * 0.8;
  r.coal   += n.drills * 0.55;

  if (r.coal >= 2 && n.presses > 0) {
    const take = Math.min(n.presses, Math.floor(r.coal / 2));
    r.coal -= take * 2;
    r.graphite += take;
  }
  if (r.sand >= 2 && r.coal >= 1 && n.smelters > 0) {
    const take = Math.min(n.smelters, Math.floor(r.sand / 2), Math.floor(r.coal));
    r.sand -= take * 2;
    r.coal -= take;
    r.silicon += take;
  }
  if (r.graphite >= 1 && r.copper >= 2) {
    r.titanium += 0.35 * n.drills;
    if (r.titanium >= 2 && r.coal >= 1) r.plastanium += 0.25;
  }
  if (n.forges > 0 && r.copper >= 3 && r.lead >= 4 && r.titanium >= 2 && r.silicon >= 3) {
    r.copper -= 3; r.lead -= 4; r.titanium -= 2; r.silicon -= 3;
    r.surge += 1;
    state.cash += 18;
  }
}

export function computeRealGDP(buildings, policy, workHoursLen) {
  const effort = Math.max(2, Math.min(16, workHoursLen)) / 10;
  let valueAdded = 0;
  for (const b of buildings) {
    if (b.destroyed) continue;
    valueAdded += (b.level || 1) * (b.cond ?? 1) * 14 * effort;
  }
  const govSpend = (policy.eduSpend + policy.healthSpend + policy.safetySpend + policy.pubInv) * 180;
  return {
    production: Math.round(valueAdded),
    expenditure: Math.round(valueAdded * 0.82 + govSpend),
    income: Math.round(valueAdded * 0.98)
  };
}
