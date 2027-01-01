// research/models.js — Economic calibration data, I/O matrix & Mindustry-style recipe table
export const WORLD_W = 30;
export const WORLD_H = 20;
export const TERRAIN_HEIGHTS = [-0.35, 0.02, 0.14, 0.55];

export const DEFAULT_POLICY = {
  corp: 0.12,
  inc: 0.14,
  gst: 0.08,
  wage: 4.2,
  workStart: 8,
  workEnd: 18,
  eduSpend: 0.18,
  healthSpend: 0.16,
  safetySpend: 0.12,
  welfareSpend: 0.10,
  pubInv: 0.15,
  rdGov: 0.16,
  rdCoop: 0.10,
  rdPriv: 0.14
};

export const IO_COEFFICIENTS = {
  STEEL:   { iron: 1.5, energy: 1.2, labor: 1.0, output: 'steel' },
  CANNERY: { protein: 1.2, energy: 0.6, labor: 0.8, output: 'goods' },
  PEARL:   { energy: 0.8, labor: 0.5, output: 'pearl' },
  POWER:   { labor: 0.4, output: 'energy' }
};

export const ROAD_TIERS = {
  street:    { label: 'Street',    cost: 5,  width: 0.62, speed: 0.85, cap: 3,  color: 0x5c5b58, stripe: 0xddd8c8 },
  collector: { label: 'Collector', cost: 9,  width: 0.74, speed: 1.10, cap: 6,  color: 0x4f5054, stripe: 0xf4df8c },
  arterial:  { label: 'Arterial',  cost: 14, width: 0.84, speed: 1.40, cap: 10, color: 0x45474e, stripe: 0xf8d24c },
  highway:   { label: 'Highway',   cost: 22, width: 0.94, speed: 1.85, cap: 16, color: 0x3b3e46, stripe: 0xffffff }
};

export const MINDUSTRY_META = [
  { key: 'copper',     label: 'Copper',     color: '#f59e0b' },
  { key: 'lead',       label: 'Lead',       color: '#94a3b8' },
  { key: 'sand',       label: 'Sand',       color: '#fde047' },
  { key: 'coal',       label: 'Coal',       color: '#475569' },
  { key: 'graphite',   label: 'Graphite',   color: '#818cf8' },
  { key: 'silicon',    label: 'Silicon',    color: '#38bdf8' },
  { key: 'titanium',   label: 'Titanium',   color: '#67e8f9' },
  { key: 'plastanium', label: 'Plastanium', color: '#34d399' },
  { key: 'surge',      label: 'Surge',      color: '#facc15' }
];
