// Shared sample data and small SVG chart helpers for the Accountable mockups.
// "Today" is fixed at 8 Dec 2026 so the late and overdue markers are stable.

const TODAY = '2026-12-08';

const C = {
  page: '#F0F4F5', panel: '#FFFFFF', ink: '#073B4C', muted: '#4F6E79', line: '#E1E8EA', mist: '#CDD8DB',
  sea: '#06D6A0', seaText: '#037A5B', seaTint: '#D5F7EE',
  marigold: '#FFC145', marigoldText: '#8A5A00', marigoldTint: '#FFF1D1',
  coral: '#F78C6B', coralText: '#B2452A', coralTint: '#FDE5DC',
  cerulean: '#118AB2', ceruleanText: '#0E7596', ceruleanTint: '#DDEFF5',
  raspberry: '#EF476F', raspberryText: '#C8264F', raspberryTint: '#FDE4EA',
};

const STAGES = [
  { key: 'new', name: 'New', prob: 10, color: C.cerulean, text: C.ceruleanText, tint: C.ceruleanTint, open: true },
  { key: 'qualified', name: 'Qualified', prob: 25, color: C.sea, text: C.seaText, tint: C.seaTint, open: true },
  { key: 'proposal', name: 'Proposal', prob: 50, color: C.marigold, text: C.marigoldText, tint: C.marigoldTint, open: true },
  { key: 'negotiation', name: 'Negotiation', prob: 75, color: C.coral, text: C.coralText, tint: C.coralTint, open: true },
  { key: 'won', name: 'Won', prob: 100, color: C.seaText, text: C.seaText, tint: C.seaTint, open: false },
  { key: 'lost', name: 'Lost', prob: 0, color: C.raspberry, text: C.raspberryText, tint: C.raspberryTint, open: false },
];
const STAGE = Object.fromEntries(STAGES.map(s => [s.key, s]));

// [name, organization, contact initials, contact name, stage, value, close date, probability override]
const DEALS = [
  ['Fleet telematics pilot', 'Brightline Logistics', 'MO', 'Maya Okafor', 'new', 24000, '2027-01-20'],
  ['Clinic scheduling rollout', 'Northfield Health', 'AK', 'Arjun Kapoor', 'new', 58000, '2027-02-14'],
  ['POS upgrade, 12 stores', 'Harbor & Pine Retail', 'JT', 'Jonas Theil', 'new', 41500, '2027-03-02'],
  ['Training portal', 'Westbrook College', 'SR', 'Sofia Reyes', 'new', 12800, '2026-11-28'],
  ['Guest Wi-Fi refresh', 'Saltmarsh Hotels', 'LB', 'Lena Brandt', 'new', 9600, '2027-01-30'],
  ['ERP integration', 'Corvane Manufacturing', 'DP', 'Daniel Price', 'qualified', 86000, '2027-01-15'],
  ['Data warehouse, phase 1', 'Meridian Capital', 'EH', 'Emma Hughes', 'qualified', 72000, '2026-12-19'],
  ['Route optimisation', 'Brightline Logistics', 'MO', 'Maya Okafor', 'qualified', 31000, '2026-12-02'],
  ['Patient portal', 'Northfield Health', 'AK', 'Arjun Kapoor', 'qualified', 44000, '2027-02-05'],
  ['Annual support renewal', 'Tidewater Software', 'CN', 'Chloe Nguyen', 'proposal', 38000, '2026-12-22'],
  ['Warehouse scanners', 'Corvane Manufacturing', 'RG', 'Rita Gomez', 'proposal', 52500, '2026-12-31'],
  ['Campus security system', 'Westbrook College', 'SR', 'Sofia Reyes', 'proposal', 67000, '2026-11-20', 40],
  ['Loyalty app', 'Harbor & Pine Retail', 'JT', 'Jonas Theil', 'proposal', 29000, '2027-01-12'],
  ['Multi-site licence', 'Tidewater Software', 'CN', 'Chloe Nguyen', 'negotiation', 124000, '2026-12-18'],
  ['Treasury reporting', 'Meridian Capital', 'EH', 'Emma Hughes', 'negotiation', 96000, '2026-12-12'],
  ['Conference AV package', 'Saltmarsh Hotels', 'LB', 'Lena Brandt', 'negotiation', 18500, '2026-12-04'],
  ['Inventory sync', 'Harbor & Pine Retail', 'JT', 'Jonas Theil', 'won', 22000, '2026-12-03'],
  ['Telehealth add-on', 'Northfield Health', 'AK', 'Arjun Kapoor', 'won', 16000, '2026-12-01'],
  ['Fleet tracking, 40 vans', 'Brightline Logistics', 'MO', 'Maya Okafor', 'won', 64000, '2026-11-24'],
  ['Payroll connector', 'Corvane Manufacturing', 'DP', 'Daniel Price', 'won', 35500, '2026-11-18'],
  ['Kiosk trial', 'Saltmarsh Hotels', 'LB', 'Lena Brandt', 'lost', 14000, '2026-11-30'],
  ['BI dashboards', 'Meridian Capital', 'EH', 'Emma Hughes', 'lost', 48000, '2026-11-10'],
].map(([name, org, initials, contact, stage, value, close, p]) => {
  const prob = p ?? STAGE[stage].prob;
  return { name, org, initials, contact, stage, value, close, prob, manual: p != null,
    expected: value * prob / 100, late: STAGE[stage].open && close < TODAY };
});

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const REVENUE = [62000, 48000, 91000, 74000, 118000, 96000, 132000, 88000, 141000, 156000, 124000, 38000];
const WON = [2, 1, 3, 2, 4, 3, 4, 2, 4, 5, 3, 2];
const LOST = [1, 2, 1, 1, 2, 1, 0, 2, 1, 1, 2, 0];

// Value that reached each stage over the last 12 months (BR-13).
const FUNNEL = [
  { stage: 'new', value: 3480000, count: 161 },
  { stage: 'qualified', value: 2710000, count: 118 },
  { stage: 'proposal', value: 2050000, count: 82 },
  { stage: 'negotiation', value: 1540000, count: 52 },
  { stage: 'won', value: 1168000, count: 34 },
];

const FOLLOWUPS = [
  { group: 'overdue', text: 'Send revised quote', who: 'Campus security system', date: '2 Dec', rel: '6 days overdue', type: 'email' },
  { group: 'overdue', text: 'Call about AV dates', who: 'Lena Brandt', date: '4 Dec', rel: '4 days overdue', type: 'call' },
  { group: 'overdue', text: 'Check route data sample', who: 'Route optimisation', date: '7 Dec', rel: '1 day overdue', type: 'note' },
  { group: 'today', text: 'Confirm licence count', who: 'Multi-site licence', date: '8 Dec', rel: 'Today', type: 'call' },
  { group: 'today', text: 'Share treasury demo recording', who: 'Emma Hughes', date: '8 Dec', rel: 'Today', type: 'email' },
  { group: 'upcoming', text: 'Kick-off call', who: 'ERP integration', date: '10 Dec', rel: 'In 2 days', type: 'call' },
  { group: 'upcoming', text: 'Send renewal terms', who: 'Chloe Nguyen', date: '14 Dec', rel: 'In 6 days', type: 'email' },
];

const RECENT = [
  { type: 'stage', text: 'Moved from Proposal to Negotiation', who: 'Treasury reporting', when: 'Today, 9:42', from: 'proposal', to: 'negotiation' },
  { type: 'call', text: 'Walked through pricing tiers, wants 3-year option', who: 'Chloe Nguyen · Multi-site licence', when: 'Today, 9:10' },
  { type: 'stage', text: 'Moved from Negotiation to Won', who: 'Inventory sync', when: '3 Dec, 16:05', from: 'negotiation', to: 'won' },
  { type: 'email', text: 'Sent onboarding checklist', who: 'Jonas Theil', when: '3 Dec, 15:30' },
  { type: 'note', text: 'Budget approved for Q1, waiting on IT sign-off', who: 'Daniel Price · ERP integration', when: '2 Dec, 11:20' },
  { type: 'stage', text: 'Moved from New to Qualified', who: 'Patient portal', when: '1 Dec, 14:48', from: 'new', to: 'qualified' },
];

// ---------- helpers ----------
const usd = n => '$' + Math.round(n).toLocaleString('en-US');
const usdShort = n => n >= 1e6 ? '$' + (n / 1e6).toFixed(2).replace(/0$/, '') + 'M'
  : n >= 1e3 ? '$' + (n / 1e3).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '') + 'k' : usd(n);
const fmtDate = iso => { const [y, m, d] = iso.split('-'); return `${+d} ${MONTHS[+m - 1]} ${y}`; };
const fmtDateShort = iso => { const [, m, d] = iso.split('-'); return `${+d} ${MONTHS[+m - 1]}`; };
const sum = (a, f = x => x) => a.reduce((s, x) => s + f(x), 0);
const openDeals = DEALS.filter(d => STAGE[d.stage].open);
const TOTALS = { count: openDeals.length, value: sum(openDeals, d => d.value), expected: sum(openDeals, d => d.expected) };
const column = key => { const ds = DEALS.filter(d => d.stage === key);
  return { deals: ds, count: ds.length, value: sum(ds, d => d.value), expected: sum(ds, d => d.expected) }; };

const ICONS = {
  dashboard: '<path d="M3 13h8V3H3zM13 21h8V11h-8zM3 21h8v-6H3zM13 3v6h8V3z"/>',
  orgs: '<path d="M3 21h18M5 21V7l7-4 7 4v14M9 9h1M14 9h1M9 13h1M14 13h1M9 17h1M14 17h1"/>',
  contacts: '<circle cx="9" cy="8" r="4"/><path d="M2 21c0-4 3-7 7-7s7 3 7 7M17 11a3 3 0 1 0 0-6M22 21c0-3-2-5.5-5-6"/>',
  deals: '<path d="M12 2v20M17 6H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/>',
  pipeline: '<rect x="3" y="3" width="5" height="18" rx="1.5"/><rect x="10" y="3" width="5" height="12" rx="1.5"/><rect x="17" y="3" width="4" height="8" rx="1.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  call: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/>',
  email: '<rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-10 6L2 7"/>',
  note: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6M8 13h8M8 17h5"/>',
  stage: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  filter: '<path d="M3 5h18M6 12h12M10 19h4"/>',
  more: '<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',
  check: '<path d="m5 12 5 5L20 7"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
};
const icon = (name, size = 18, stroke = 'currentColor', w = 1.8) =>
  `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

// Smooth path through points (monotone-ish cardinal spline).
function smoothPath(pts) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x0, y0] = pts[i - 1] || pts[i], [x1, y1] = pts[i], [x2, y2] = pts[i + 1], [x3, y3] = pts[i + 2] || pts[i + 1];
    const t = 0.18;
    d += ` C${x1 + (x2 - x0) * t},${y1 + (y2 - y0) * t} ${x2 - (x3 - x1) * t},${y2 - (y3 - y1) * t} ${x2},${y2}`;
  }
  return d;
}

// Line chart of monthly values. opts: w, h, stroke, fill (gradient top colour), grid, label, highlight index.
function lineChart(values, o = {}) {
  const w = o.w ?? 640, h = o.h ?? 240, pl = 48, pr = 16, pt = 16, pb = 28;
  const max = o.max ?? Math.ceil(Math.max(...values) / 50000) * 50000;
  const x = i => pl + i * (w - pl - pr) / (values.length - 1), y = v => pt + (h - pt - pb) * (1 - v / max);
  const pts = values.map((v, i) => [x(i), y(v)]);
  const id = 'g' + Math.random().toString(36).slice(2, 7);
  const grid = [0, .25, .5, .75, 1].map(f => { const yy = y(max * f);
    return `<line x1="${pl}" x2="${w - pr}" y1="${yy}" y2="${yy}" stroke="${o.grid ?? C.line}" stroke-dasharray="${f ? '3 4' : ''}"/>
      <text x="${pl - 8}" y="${yy + 4}" text-anchor="end" class="axis">${usdShort(max * f)}</text>`; }).join('');
  const labels = MONTHS.map((m, i) => `<text x="${x(i)}" y="${h - 8}" text-anchor="middle" class="axis">${m}</text>`).join('');
  const hi = o.highlight ?? 9;
  const area = smoothPath(pts) + ` L${x(values.length - 1)},${y(0)} L${x(0)},${y(0)} Z`;
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${o.label ?? 'Revenue won by month, last 12 months'}">
    <defs><linearGradient id="${id}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${o.fill ?? C.sea}" stop-opacity=".28"/><stop offset="1" stop-color="${o.fill ?? C.sea}" stop-opacity="0"/></linearGradient></defs>
    ${grid}${labels}
    <path d="${area}" fill="url(#${id})"/>
    <path d="${smoothPath(pts)}" fill="none" stroke="${o.stroke ?? C.seaText}" stroke-width="2.5" stroke-linecap="round"/>
    ${pts.map(([px, py], i) => `<circle cx="${px}" cy="${py}" r="${i === hi ? 5 : 3}" fill="${o.dot ?? '#fff'}" stroke="${o.stroke ?? C.seaText}" stroke-width="2"/>`).join('')}
    ${o.tooltip === false ? '' : `<g transform="translate(${Math.min(pts[hi][0] - 62, w - pr - 124)},${pts[hi][1] - 62})">
      <rect width="124" height="48" rx="8" fill="${o.tipBg ?? C.ink}"/>
      <text x="12" y="19" class="tip-l">${MONTHS[hi]} 2026 · ${WON[hi]} deals</text>
      <text x="12" y="38" class="tip-v">${usd(values[hi])}</text></g>`}
  </svg>`;
}

// Paired bar chart of won and lost deals per month.
function barChart(o = {}) {
  const w = o.w ?? 520, h = o.h ?? 220, pl = 28, pr = 8, pt = 12, pb = 28, max = 6;
  const step = (w - pl - pr) / 12, bw = Math.min(12, step / 3.2);
  const y = v => pt + (h - pt - pb) * (1 - v / max);
  const grid = [0, 2, 4, 6].map(v => `<line x1="${pl}" x2="${w - pr}" y1="${y(v)}" y2="${y(v)}" stroke="${o.grid ?? C.line}" stroke-dasharray="${v ? '3 4' : ''}"/><text x="${pl - 8}" y="${y(v) + 4}" text-anchor="end" class="axis">${v}</text>`).join('');
  const bars = MONTHS.map((m, i) => { const cx = pl + step * i + step / 2;
    return `<rect x="${cx - bw - 1.5}" y="${y(WON[i])}" width="${bw}" height="${y(0) - y(WON[i])}" rx="3" fill="${o.won ?? C.sea}"/>
      <rect x="${cx + 1.5}" y="${y(LOST[i])}" width="${bw}" height="${Math.max(0, y(0) - y(LOST[i]))}" rx="3" fill="${o.lost ?? C.raspberry}"/>
      <text x="${cx}" y="${h - 8}" text-anchor="middle" class="axis">${m}</text>`; }).join('');
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Deals won and lost by month, last 12 months">${grid}${bars}</svg>`;
}

const WIN_RATE = Math.round(sum(WON) / (sum(WON) + sum(LOST)) * 100);

// Sidebar nav items.
const NAV = [['dashboard', 'Dashboard', 'index'], ['orgs', 'Organizations'], ['contacts', 'Contacts'], ['deals', 'Deals'], ['pipeline', 'Pipeline']];
