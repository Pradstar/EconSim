// Background society simulation: households, jobs, schooling, spending, happiness, migration
const pick = a => a[Math.random() * a.length | 0];
const int = (a, b) => a + Math.random() * (b - a + 1) | 0;
const FIRST = ['Aarav','Diya','Kabir','Meera','Ishaan','Anaya','Rohan','Sara','Vivaan','Zoya','Arjun','Nisha','Dev','Tara'];
const LAST = ['Sharma','Reddy','Iyer','Khan','Das','Patil','Nair','Singh','Joshi','Fernandes','Gupta','Rao'];
const PAY = { BANK: 1.5, UNI: 1.35, HOSPITAL: 1.4, STEEL: 1.1, DEPOT: 1, CANNERY: .95, MARKET: .85, FARM: .8 };
let buildings = [], households = [], nextId = 1, moved = { in: 0, out: 0 };
const people = () => households.flatMap(h => h.members);
const residents = i => households.filter(h => h.home === i).reduce((n, h) => n + h.members.length, 0);
const staff = i => people().filter(p => p.job === i).length;

function arrive() {
  const size = int(1, 5);
  const home = buildings.find(b => b.k === 'HOUSE' && residents(b.i) + size <= b.cap);
  if (!home) return false;
  const surname = pick(LAST), names = [...FIRST].sort(() => Math.random() - .5);
  const members = Array.from({ length: size }, (_, n) => ({ id: nextId++, name: `${names[n]} ${surname}`, age: n < 2 ? int(22, 58) : int(1, 20), degree: Math.random() < .35, job: null, income: 0, happy: 60 }));
  households.push({ home: home.i, members, savings: int(20, 90), happy: 60 });
  return true;
}

function tick(policy) {
  for (const h of households) for (const p of h.members) {
    p.age += 1 / 12;
    const adult = p.age >= 18 && p.age < 65;
    const studying = p.age >= 18 && p.age < 23 && !p.degree && p.job === null && buildings.some(b => b.k === 'UNI');
    if (studying && Math.random() < .03) p.degree = true;
    // Job search, plus occasional moves to better pay
    if (adult && (p.job === null || Math.random() < .02) && !(studying && Math.random() < .9)) {
      const now = buildings.find(b => b.i === p.job);
      const open = buildings.filter(b => PAY[b.k] && staff(b.i) < b.cap && (p.degree || PAY[b.k] < 1.3) && (!now || PAY[b.k] > PAY[now.k]));
      if (open.length) p.job = pick(open).i;
    }
    if (p.age >= 65) p.job = null;
    const work = buildings.find(b => b.i === p.job);
    p.income = work ? Math.round(policy.wage * 10 * PAY[work.k] * (p.degree ? 1.25 : 1)) : p.age >= 65 ? 18 : 0;
    p.occupation = work ? `${p.degree ? 'Specialist' : 'Worker'}, ${work.name}` : p.age >= 65 ? 'Retired' : p.age < 6 ? 'At home' : p.age < 18 ? 'School pupil' : studying ? 'University student' : 'Seeking work';
  }
  const has = k => buildings.some(b => b.k === k);
  for (const h of households) {
    const net = h.members.reduce((s, p) => s + p.income * (1 - policy.inc), 0);
    const rent = 14, food = h.members.length * 7, other = Math.max(0, net - rent - food) * .6;
    h.savings = Math.max(-100, h.savings + net - rent - food * (1 + policy.gst) - other);
    h.spend = Math.round(food + other);
    const adults = h.members.filter(p => p.age >= 18 && p.age < 65);
    const jobless = adults.length ? adults.filter(p => p.job === null).length / adults.length : 0;
    const target = 62 - 35 * jobless + Math.max(-20, Math.min(15, h.savings / 8)) + (has('HOSPITAL') ? 5 : 0) + (has('MARKET') ? 5 : 0);
    h.happy += (target - h.happy) * .15;
    for (const p of h.members) p.happy = Math.round(h.happy);
    h.tier = h.savings < 10 ? 'Struggling' : h.savings < 120 ? 'Comfortable' : 'Affluent';
  }
  // Migration
  const before = households.length;
  households = households.filter(h => !(h.happy < 35 && Math.random() < .08));
  moved.out += before - households.length;
  const avg = households.reduce((s, h) => s + h.happy, 0) / (households.length || 1);
  if (avg > 50 && Math.random() < .25 && arrive()) moved.in++;
}

onmessage = ({ data }) => {
  if (data.buildings) { buildings = data.buildings; for (let n = 0; n < 24; n++) arrive(); }
  tick(data.policy);
  const all = people(), adults = all.filter(p => p.age >= 18 && p.age < 65);
  const occ = {};
  for (const b of buildings) {
    const list = b.k === 'HOUSE' ? households.filter(h => h.home === b.i).flatMap(h => h.members) : all.filter(p => p.job === b.i);
    occ[b.i] = { count: list.length, list: list.slice(0, 6) };
  }
  const beds = buildings.filter(b => b.k === 'HOUSE').reduce((s, b) => s + b.cap, 0);
  const jobs = buildings.filter(b => PAY[b.k]).reduce((s, b) => s + b.cap, 0);
  postMessage({ occ, stats: {
    population: all.length, households: households.length,
    employed: all.filter(p => p.job !== null).length, seeking: adults.filter(p => p.job === null).length,
    happiness: Math.round(households.reduce((s, h) => s + h.happy, 0) / (households.length || 1)),
    movedIn: moved.in, movedOut: moved.out, freeBeds: beds - all.length, vacancies: jobs - all.filter(p => p.job !== null).length,
    struggling: households.filter(h => h.tier === 'Struggling').length, affluent: households.filter(h => h.tier === 'Affluent').length
  } });
};
