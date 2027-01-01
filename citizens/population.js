// citizens/population.js — Population, variable workday hours, routines & social behaviour
export function getWorkdayLength(policy) {
  const s = Number(policy.workStart) || 8;
  const e = Number(policy.workEnd) || 18;
  if (s === e) return 8;
  return s < e ? (e - s) : (24 - s + e);
}

export function isWorkingHour(hour, policy) {
  const h = ((hour % 24) + 24) % 24;
  const s = Number(policy.workStart) || 8;
  const e = Number(policy.workEnd) || 18;
  if (s === e) return false;
  return s < e ? (h >= s && h < e) : (h >= s || h < e);
}

export function isRushHour(hour, policy) {
  const h = ((hour % 24) + 24) % 24;
  const s = Number(policy.workStart) || 8;
  const e = Number(policy.workEnd) || 18;
  const near = (a, b) => {
    const d = Math.abs(a - b);
    return Math.min(d, 24 - d) <= 1.0;
  };
  return near(h, s) || near(h, e);
}

export function getRoutinePhase(hour, buildingType, policy) {
  const h = ((hour % 24) + 24) % 24;
  const working = isWorkingHour(h, policy);
  if (buildingType === 'HOUSE') {
    return { factor: working ? 0.35 : 0.92, label: working ? 'Residents commuting / at work' : 'Residents at home' };
  }
  if (['MARKET', 'BANK', 'HOSPITAL'].includes(buildingType)) {
    const open = h >= 9 && h < 21;
    return { factor: open ? 0.84 : 0.22, label: open ? 'Shopping & service hours' : 'Night skeleton crew' };
  }
  return { factor: working ? 0.88 : 0.18, label: working ? 'Peak production shift' : 'Low night shift' };
}
