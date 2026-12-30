// Writes public/data/strategy.json: the deterministic synthetic dataset.
// Its dates are base dates; the app moves them forward by whole weeks (src/domain/roll.ts).
// Fixed seed, no clock: running it twice gives the same bytes. Bump DATASET_VERSION with any change.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const DATASET_VERSION = '2026.12.2', DEMO_TODAY = '2026-12-15';
let seed = 20261215;
const random = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const between = (low, high) => low + (high - low) * random();
const pad = (n, width = 2) => String(n).padStart(width, '0');
const DAY = 86400000;
const parse = iso => Date.parse(iso + 'T00:00:00Z');
const iso = ms => new Date(ms).toISOString().slice(0, 10);
const isWorkday = ms => ![0, 6].includes(new Date(ms).getUTCDay());
const addWorkdays = (from, days) => {
  let ms = parse(from), left = Math.abs(days); const step = Math.sign(days) * DAY;
  while (left > 0) { ms += step; if (isWorkday(ms)) left--; }
  return iso(ms);
};
const onWorkday = ms => { while (!isWorkday(ms)) ms += DAY; return iso(ms); };
const daysBetween = (a, b) => Math.round((parse(b) - parse(a)) / DAY);

const pillars = ['Grow recurring revenue', 'Delight every customer', 'Run a disciplined operation', 'Build a stronger organization']
  .map((name, i) => ({ id: `PIL-${i + 1}`, name, order: i + 1 }));

const people = [
  ['Maya Lindqvist', 'Chief Revenue Officer', 'Revenue'], ['Daniel Okafor', 'VP, Sales', 'Revenue'], ['Priya Raman', 'Director, Partnerships', 'Revenue'], ['Tomas Vega', 'Head of Pricing', 'Revenue'],
  ['Elena Brandt', 'Chief Customer Officer', 'Customer'], ['Marcus Hale', 'Director, Onboarding', 'Customer'], ['Aiko Tanaka', 'Head of Support', 'Customer'], ['Noor Haddad', 'Lead, Customer Insights', 'Customer'],
  ['Victor Almeida', 'Chief Operating Officer', 'Operations'], ['Grace Whitfield', 'VP, Platform Engineering', 'Technology'], ['Samuel Adeyemi', 'Director, Finance Operations', 'Finance'], ['Ingrid Sorensen', 'Head of Security', 'Technology'],
  ['Rosa Delgado', 'Chief People Officer', 'People'], ['Ben Carrow', 'Director, Talent', 'People'], ['Leila Farouk', 'Head of Learning', 'People'], ['Owen Pritchard', 'Director, PMO', 'Operations'],
].map(([name, role, department], i) => ({ id: `PER-${pad(i + 1)}`, name, role, department }));

// 12 themes, 3 per pillar. Each key-result metric: [title, unit, Q1 baseline, change per quarter, decimals].
const themes = [
  { owner: 1, type: 'committed', titles: ['Set the pace on recurring revenue', 'Widen the recurring revenue base', 'Accelerate recurring revenue', 'Close the year at the revenue plan'],
    krs: [['annual recurring revenue', 'usd', 38000000, 2600000, 0], ['gross revenue retention', 'percent', 86, 1.5, 1], ['qualified pipeline', 'usd', 21000000, 2400000, 0]] },
  { owner: 3, type: 'aspirational', titles: ['Open the partner channel', 'Recruit partners that sell', 'Make partners a growth engine', 'Turn partners into a second sales team'],
    krs: [['active selling partners', 'count', 12, 9, 0], ['partner-sourced bookings', 'usd', 900000, 650000, 0], ['partner certification rate', 'percent', 34, 9, 1]] },
  { owner: 4, type: 'aspirational', titles: ['Understand what customers value', 'Test value-based packages', 'Move new deals to value pricing', 'Price for the value customers get'],
    krs: [['new deals on value packages', 'percent', 8, 15, 1], ['average discount', 'percent', 24, -2.5, 1], ['average contract value', 'usd', 41000, 3500, 0]] },
  { owner: 7, type: 'committed', titles: ['Steady the support experience', 'Answer customers faster', 'Resolve issues the first time', 'Make support a reason to stay'],
    krs: [['first response time in hours', 'count', 18, -3, 1], ['first-contact resolution', 'percent', 58, 5, 1], ['support satisfaction rating', 'rating', 3.9, 0.15, 2]] },
  { owner: 6, type: 'aspirational', titles: ['Map the onboarding journey', 'Remove the slowest onboarding steps', 'Guide new customers to first value', 'Make onboarding effortless for new customers'],
    krs: [['time to first value', 'days', 46, -5, 0], ['activation rate', 'percent', 40, 4, 1], ['onboarding rating', 'rating', 3.4, 0.13, 2]] },
  { owner: 8, type: 'aspirational', titles: ['Hear every customer segment', 'Act on what customers tell us', 'Close the loop on feedback', 'Let customer insight steer the roadmap'],
    krs: [['feedback items closed with a reply', 'percent', 31, 12, 1], ['net promoter score', 'count', 28, 5, 0], ['roadmap items citing customer evidence', 'percent', 22, 14, 1]] },
  { owner: 10, type: 'committed', titles: ['Know where the platform fails', 'Harden the critical services', 'Recover before customers notice', 'Run a platform customers can depend on'],
    krs: [['monthly availability', 'percent', 99.1, 0.2, 2], ['severity-one incidents', 'count', 14, -3, 0], ['median recovery time in minutes', 'count', 95, -18, 0]] },
  { owner: 11, type: 'aspirational', titles: ['Baseline the cost to serve', 'Automate the monthly close', 'Take waste out of operations', 'Do more with every operating dollar'],
    krs: [['days to close the books', 'days', 11, -1.5, 1], ['manual invoices', 'percent', 46, -9, 1], ['annualized run-rate savings', 'usd', 300000, 700000, 0]] },
  { owner: 12, type: 'committed', titles: ['Inventory our security risk', 'Fix the riskiest gaps', 'Prove our controls work', 'Finish the year audit-ready'],
    krs: [['controls with current evidence', 'percent', 35, 16, 1], ['critical findings open', 'count', 32, -8, 0], ['staff security training complete', 'percent', 52, 12, 1]] },
  { owner: 14, type: 'aspirational', titles: ['Hire with a clear bar', 'Shorten the path to an offer', 'Win the candidates we want', 'Hire critical roles without delay'],
    krs: [['time to fill critical roles', 'days', 71, -7, 0], ['offer acceptance', 'percent', 68, 4, 1], ['critical roles with a successor', 'percent', 25, 11, 1]] },
  { owner: 15, type: 'aspirational', titles: ['Find the skills we lack', 'Give every manager a coach', 'Build skills in the flow of work', 'Grow the leaders we will need next'],
    krs: [['managers through the leadership program', 'percent', 15, 17, 1], ['internal promotions to open lead roles', 'percent', 30, 6, 1], ['learning hours per person', 'count', 5, 3, 1]] },
  { owner: 13, type: 'aspirational', titles: ['Listen to our people', 'Make priorities clear to every team', 'Give teams room to do great work', 'Be the place people choose to stay'],
    krs: [['employee engagement score', 'count', 64, 3, 0], ['regretted attrition', 'percent', 13, -1.2, 1], ['teams with goals linked to strategy', 'percent', 38, 15, 1]] },
];
const quarters = [['2026-Q1', '2026-01-01', '2026-03-31'], ['2026-Q2', '2026-04-01', '2026-06-30'], ['2026-Q3', '2026-07-01', '2026-09-30'], ['2026-Q4', '2026-10-01', '2026-12-31']];
// Q4: pace each objective is generated around. Closed quarters: the final share of the goal score.
const paceQ4 = [0.97, 1.08, 0.5, 1.03, null, 0.99, 0.74, 1.12, 0.95, 0.52, 1.02, 0.8];
const closeShare = [[1, 1.05, 0.6, 1, 0.9, 1.1, 0.8, 1.02, 1, 0.45, 1.1, 1.03], [1, 0.8, 1.04, 0.9, 1.08, 1.02, 1, 0.5, 1, 1.05, 0.7, 1.1], [0.88, 1.1, 0.9, 1, 1.06, 0.55, 1, 1.12, 0.92, 0.75, 1.04, 1.02]];

const objectives = [], keyResults = [], checkIns = [];
quarters.forEach(([quarter, start, end], q) => themes.forEach((theme, t) => {
  const code = `26Q${q + 1}-${pad(t + 1)}`, objectiveId = `OBJ-${code}`;
  const owner = people[theme.owner - 1];
  objectives.push({ id: objectiveId, pillarId: pillars[Math.floor(t / 3)].id, quarter, title: theme.titles[q], type: theme.type, ownerId: owner.id, department: owner.department });
  const asOf = q === 3 ? DEMO_TODAY : end;
  const elapsed = (daysBetween(start, asOf) + 1) / (daysBetween(start, end) + 1);
  const goal = theme.type === 'committed' ? 1 : 0.7;
  const wobble = [between(-0.12, 0.12), between(-0.12, 0.12)]; wobble.push(-(wobble[0] + wobble[1]));
  theme.krs.forEach(([metric, unit, first, change, decimals], k) => {
    const id = `KR-${code}-${k + 1}`, round = value => Number(value.toFixed(decimals));
    let baseline = round(first + change * q), target = round(first + change * (q + 1)), current;
    const share = q === 3 ? paceQ4[t] : closeShare[q][t];
    const anchor = q === 3 && t === 4;
    if (anchor) [baseline, target, current] = [[30, 14, 26], [52, 70, 64.6], [3.8, 4.6, 4.2]][k];
    else {
      const full = q < 3 && theme.type === 'committed' && share === 1;
      const score = full ? 1 : Math.min(1, Math.max(0.02, share * goal * elapsed + wobble[k] * goal));
      current = round(baseline + (target - baseline) * score);
      if (full) current = target;
    }
    const verb = target < baseline ? ['Cut', 'Bring down', 'Reduce'][k] : ['Raise', 'Grow', 'Lift'][k];
    const show = value => unit === 'usd' ? (value >= 1e6 ? `$${Number((value / 1e6).toFixed(2))}M` : `$${value.toLocaleString('en-US')}`) : unit === 'percent' ? `${value}%` : `${value}`;
    keyResults.push({ id, objectiveId, title: `${verb} ${metric} from ${show(baseline)} to ${show(target)}${unit === 'days' ? ' days' : ''}`, unit, baseline, target,
      ownerId: k === 0 ? owner.id : people[(theme.owner - 1 + k * 5) % people.length].id });
    const mondays = [];
    for (let ms = parse(start); ms <= parse(asOf); ms += DAY) if (new Date(ms).getUTCDay() === 1) mondays.push(iso(ms));
    mondays.forEach((date, w) => {
      const last = w === mondays.length - 1, ramp = (w + 1) / mondays.length;
      const value = last ? current : round(baseline + (current - baseline) * Math.min(1, Math.max(0, ramp ** 1.15 + between(-0.05, 0.05))));
      checkIns.push({ id: `CHK-${id.slice(3)}-${date}`, keyResultId: id, date, value,
        note: last ? (share !== null && share < 0.85 ? 'Behind plan. Recovery actions agreed with the owner.' : anchor && k === 0 ? 'Data import still takes most new customers over a week.' : null) : null });
    });
  });
}));

// 28 initiatives, 7 per pillar: [name, first day, stages, workdays per stage, slip in workdays, flag].
const plans = [
  [['Renewal forecasting cockpit', '2026-02-02', 4, 22, 0], ['Partner portal launch', '2026-04-06', 5, 28, 0], ['Partner certification program', '2026-06-01', 4, 32, 4], ['Value-based packaging rollout', '2026-05-04', 5, 34, 18], ['Discount approval workflow', '2026-08-03', 4, 26, 6], ['Enterprise account planning', '2026-09-14', 4, 24, 0], ['Usage-based billing pilot', '2027-01-11', 4, 24, 0]],
  [['Guided data import', '2026-07-06', 5, 27, 12], ['In-app onboarding checklist', '2026-08-10', 4, 25, 0], ['Support knowledge base rebuild', '2026-03-02', 4, 30, 0], ['Case routing automation', '2026-06-15', 5, 28, 0], ['Voice-of-customer hub', '2026-05-11', 5, 32, 3], ['Customer advisory council', '2026-09-07', 3, 30, 0], ['Self-service returns', '2027-02-01', 4, 22, 0]],
  [['Multi-region failover', '2026-04-13', 5, 38, 16], ['Incident response redesign', '2026-02-16', 4, 28, 0], ['Invoice automation', '2026-06-08', 5, 29, 0], ['Close calendar redesign', '2026-03-16', 4, 26, 0], ['Control evidence library', '2026-05-18', 5, 31, 2], ['Vulnerability backlog burn-down', '2026-07-13', 4, 32, 9, 'blocked'], ['Workspace consolidation', '2026-08-17', 4, 26, 0, 'orphan']],
  [['Structured interviewing', '2026-01-19', 4, 24, 0], ['Critical role succession plans', '2026-07-20', 4, 30, 15], ['Leadership academy', '2026-04-20', 5, 36, 0], ['Manager coaching circles', '2026-08-24', 4, 25, 5], ['Goal alignment workshops', '2026-09-21', 3, 26, 0], ['Engagement action teams', '2026-06-22', 4, 34, 0], ['Career paths library', '2027-01-18', 4, 25, 0]],
];
const stageNames = { 3: ['Plan', 'Pilot', 'Roll out'], 4: ['Discover', 'Design', 'Pilot', 'Roll out'], 5: ['Discover', 'Design', 'Build', 'Pilot', 'Roll out'] };
const initiatives = [], stages = [], flags = new Map(); let number = 0;
plans.forEach((list, p) => list.forEach(([name, firstDay, count, length, slip, flag]) => {
  const id = `INI-${pad(++number)}`; flags.set(id, flag);
  let planned = onWorkday(parse(firstDay)), actual = planned, done = 0, total = 0;
  for (let s = 0; s < count; s++) {
    const days = length + Math.round(between(-4, 4));
    const extra = s === count - 2 ? slip : 0; // the slip appears in the second-to-last stage and moves the last
    const baselineEnd = addWorkdays(planned, days - 1), end = addWorkdays(actual, days - 1 + extra);
    let progress = end < DEMO_TODAY ? 100 : actual > DEMO_TODAY ? 0 : Math.round(Math.min(95, 100 * daysBetween(actual, DEMO_TODAY) / (daysBetween(actual, end) + 1)));
    if (flag === 'blocked' && progress > 0 && progress < 100) progress = 35;
    stages.push({ id: `STG-${pad(number)}-${s + 1}`, initiativeId: id, name: stageNames[count][s], start: actual, end, baselineStart: planned, baselineEnd, progress, dependsOn: s ? `STG-${pad(number)}-${s}` : null });
    done += progress; total += 100;
    planned = addWorkdays(baselineEnd, 1); actual = addWorkdays(end, 1);
  }
  const share = done / total, budgetUsd = Math.round(between(18, 145)) * 10000;
  const status = share === 1 ? 'done' : share === 0 ? 'planned' : flag === 'blocked' ? 'blocked' : 'in-progress';
  const ownerPool = people.slice(p * 4, p * 4 + 4);
  initiatives.push({ id, name, pillarId: pillars[p].id, ownerId: ownerPool[number % 4].id, status, budgetUsd,
    spentUsd: Math.round(budgetUsd * share * between(0.88, 1.12) / 1000) * 1000, description: `${name}: a funded initiative under "${pillars[p].name}".` });
}));

// Links: initiatives serve key results of their pillar in the quarters they run through.
const links = [], seen = new Set();
const link = (keyResultId, initiativeId) => { const key = keyResultId + initiativeId; if (!seen.has(key)) { seen.add(key); links.push({ keyResultId, initiativeId }); } };
const running = (id, q) => { const own = stages.filter(s => s.initiativeId === id); return own[0].start <= quarters[q][2] && own.at(-1).end >= quarters[q][1]; };
link('KR-26Q4-05-1', 'INI-08'); link('KR-26Q4-05-2', 'INI-08'); link('KR-26Q4-05-3', 'INI-08');
link('KR-26Q4-05-1', 'INI-09'); link('KR-26Q4-05-2', 'INI-09');
const gaps = new Set(['KR-26Q4-03-3', 'KR-26Q4-06-3', 'KR-26Q4-08-3', 'KR-26Q4-10-2', 'KR-26Q4-12-2']);
for (const kr of keyResults) {
  const objective = objectives.find(o => o.id === kr.objectiveId), q = Number(objective.quarter.at(-1)) - 1;
  if (gaps.has(kr.id) || kr.objectiveId === 'OBJ-26Q4-05') continue;
  const pool = initiatives.filter(i => i.pillarId === objective.pillarId && flags.get(i.id) !== 'orphan' && running(i.id, q));
  if (!pool.length || (q < 3 && random() < 0.15)) continue;
  link(kr.id, pool[Math.floor(random() * pool.length)].id);
  if (random() < 0.3) link(kr.id, pool[Math.floor(random() * pool.length)].id);
}

const review = (id, quarter, title, authorId, status, when, paragraphs, actions) => ({ id, quarter, title, authorId, status, updatedAt: when, publishedAt: status === 'published' ? when : null,
  bodyHtml: paragraphs.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('') + `<h3>Decisions</h3><ul>${actions.map(a => `<li>${a}</li>`).join('')}</ul>` });
const reviews = [
  review('REV-01', '2026-Q1', 'Q1 close: a strong start on revenue', 'PER-16', 'published', '2026-04-08', [['What moved', 'Revenue and security commitments landed. Pricing research ran longer than planned.'], ['What we learned', 'Teams with one clear owner per key result reported sooner.']], ['Keep three key results per objective.', 'Name one owner for each.']),
  review('REV-02', '2026-Q2', 'Q2 close: onboarding finds its footing', 'PER-16', 'published', '2026-07-09', [['What moved', 'Onboarding and insight work both reached their goal scores.'], ['What slowed us', 'Close automation started late and missed its target.']], ['Fund invoice automation through the third quarter.']),
  review('REV-03', '2026-Q3', 'Q3 close: platform steady, feedback behind', 'PER-09', 'published', '2026-10-08', [['What moved', 'Platform commitments were met in full.'], ['What slowed us', 'Feedback replies fell behind as volume grew.']], ['Extend the voice-of-customer hub to support.']),
  review('REV-04', '2026-Q4', 'Early check-in: pace is healthy', 'PER-16', 'published', '2026-11-05', [['Headline', 'Most objectives are on pace four weeks in.'], ['Watch list', 'Value pricing and critical hiring need attention.']], ['Review pricing exceptions every week.']),
  review('REV-05', '2026-Q4', 'Mid-quarter check-in: two objectives need help', 'PER-09', 'published', '2026-12-03', [['Headline', 'Pricing and critical hiring remain off track.'], ['Watch list', 'Guided data import is late and holds back time to first value.']], ['Move two engineers to guided data import.']),
  review('REV-06', '2026-Q4', 'Q4 close: draft narrative', 'PER-16', 'draft', '2026-12-14', [['Headline', 'To be completed after the final check-ins.']], ['Confirm first-quarter priorities.']),
];

const data = { schemaVersion: 2, datasetVersion: DATASET_VERSION, demoToday: DEMO_TODAY, quarters: quarters.map(([id, start, end]) => ({ id, start, end })), pillars, people, objectives, keyResults, checkIns, initiatives, stages, links, reviews };
const text = '{\n' + Object.entries(data).map(([key, value]) => ` ${JSON.stringify(key)}: ` + (Array.isArray(value) ? '[\n' + value.map(row => '  ' + JSON.stringify(row)).join(',\n') + '\n ]' : JSON.stringify(value))).join(',\n') + '\n}\n';
writeFileSync(process.argv[2] ?? fileURLToPath(new URL('../public/data/strategy.json', import.meta.url)), text);
console.log(Object.fromEntries(Object.entries(data).filter(([, v]) => Array.isArray(v)).map(([k, v]) => [k, v.length])));
