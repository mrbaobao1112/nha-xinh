#!/usr/bin/env node
// Balance bot for Nha Xinh: builds each order the way a player would, many times, and reports
// whether the budget, the clock and the star goal are in balance.
//
//   node tools/balance-bot.js                       # table for the current config.js
//   node tools/balance-bot.js --runs 5000           # more runs per player type (default 2000)
//   node tools/balance-bot.js --set budget1=4000 --set time2=180   # try other numbers without editing config.js
//   node tools/balance-bot.js --json                # the same numbers as JSON
//
// The game rules (analyze, grade, spent, the orders and their drawings) are read straight out of
// index.html, so the bot always judges the real game. What the bot cannot know is how fast and how
// careful real players are: those numbers are PROFILES below. They are guesses; replace them with
// what you measure from people playing, then trust the output more.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const RUNS = +opt('runs', 2000), AS_JSON = args.includes('--json');
const sets = []; args.forEach((a, i) => { if (a === '--set') sets.push(args[i + 1]); });

// ---- Load the real rules out of index.html and the real numbers out of config.js -------------
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const sandbox = { window: {}, console };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(ROOT, 'config.js'), 'utf8'), sandbox);
const CONFIG = sandbox.window.CONFIG;
for (const kv of sets) { const [k, v] = kv.split('='); if (!CONFIG[k]) throw new Error('no such setting: ' + k); CONFIG[k].value = +v; }
sandbox.CONFIG = CONFIG;

const cut = (from, to) => { const a = html.indexOf(from), b = html.indexOf(to, a); if (a < 0 || b < 0) throw new Error('index.html changed: cannot find ' + from + ' .. ' + to); return html.slice(a, b); };
const N = +/const N = (\d+)/.exec(html)[1];
const code = [
  `const N = ${N}, LOT_OFF = (N - 10) / 2;`,
  'const tune = new Proxy({}, { get: (_, k) => CONFIG[k].value });',
  'const PRICE = {};',                                      // the four fixed orders use the plain prices
  html.split('\n').find(l => l.startsWith('const unit = ')),
  cut('const BIG = {', 'function dimsView'),               // BIG and footStep: which pieces cover two tiles
  cut('function newBoard(', 'function makeDemo'),          // boards, spent, analyze, ORDERS, drawings, grade
  cut('function wallRun(', 'function paintWall'),          // which wall faces one paint stroke covers
  'this.api = { N, ORDERS, PLANS, newBoard, spent, grade, footStep, wallRun, unit, tune, BIG };',
].join('\n');
vm.runInContext(code, sandbox);
const { ORDERS, PLANS, newBoard, spent, grade, footStep, wallRun, unit, tune } = sandbox.api;

// ---- Who is playing: speed and carefulness (assumptions, tune them) -------------------------
// seconds: think = reading the order before the first piece; tool = pick another tool; start = begin a
// drag; tile = per tile of a drag; place = aim and click one piece; rot = turn a piece; floor = Tab.
// miss = chance a planned piece is forgotten or wrong the first time (the client's list shows it; they then fix it if time allows);
// extras = average pieces bought that nobody asked for; look = chance they check the budget bar before buying one of those.
const PROFILES = {
  'Cao thủ':    { think: 6,  tool: 0.5, start: 0.6, tile: 0.12, place: 0.7, rot: 0.3, floor: 0.8, miss: 0.00, extras: 0, look: 1.0 },
  'Cẩn thận':   { think: 10, tool: 1.0, start: 1.0, tile: 0.20, place: 1.4, rot: 0.6, floor: 1.2, miss: 0.02, extras: 2, look: 0.9 },
  'Bình thường': { think: 12, tool: 1.2, start: 1.2, tile: 0.25, place: 1.8, rot: 0.8, floor: 1.5, miss: 0.08, extras: 4, look: 0.6 },
  'Mới chơi':   { think: 25, tool: 2.0, start: 2.0, tile: 0.40, place: 2.8, rot: 1.2, floor: 2.5, miss: 0.15, extras: 6, look: 0.3 },
};
const EXTRA_TYPES = ['plant', 'lamp', 'wardrobe', 'bookshelf', 'fridge', 'chair', 'counter', 'toilet', 'basin']; // one-tile pieces a player might add on a whim

function mulberry32(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---- The build plan: what a player who follows the client's drawing does, in order -----------
function planItems(oi) {
  const plans = PLANS[oi], need = ORDERS[oi].need, items = [];
  // work out where paint goes by building the walls on a scratch board first
  const scratch = plans.map((P, lv) => { const S = newBoard(lv); S.struct = P.struct.slice(); return S; });
  plans.forEach((P, lv) => {
    const runs = (cells, test) => { // contiguous tiles along a row
      const out = []; let cur = null;
      for (let y = 0; y < N; y++) { cur = null; for (let x = 0; x < N; x++) { const i = y * N + x; if (test(i)) { if (cur) cur.tiles.push(i); else out.push(cur = { tiles: [i] }); } else cur = null; } }
      return out;
    };
    items.push(...runs(null, i => P.ground[i]).map(r => ({ kind: 'drag', tool: 'floor', lv, tiles: r.tiles })));
    items.push(...runs(null, i => P.struct[i] === 'wall').map(r => ({ kind: 'drag', tool: 'wall', lv, tiles: r.tiles })));
    for (const t of ['door', 'window', 'bigwindow']) for (let i = 0; i < N * N; i++) if (P.struct[i] === t) items.push({ kind: 'click', tool: t, lv, tiles: [i] });
    const order = ['stairs', 'bed', 'sofa', 'table', 'stove', 'sink', 'plant', 'lamp'];
    const objs = []; for (let i = 0; i < N * N; i++) if (P.obj[i]) objs.push(i);
    objs.sort((a, b) => order.indexOf(P.obj[a].t) - order.indexOf(P.obj[b].t));
    for (const i of objs) items.push({ kind: 'click', tool: P.obj[i].t, lv, tiles: [i], r: P.obj[i].r });
  });
  if (need.paint) { // the smallest wall strokes that reach the number of painted faces the client wants
    const cand = new Map();
    scratch.forEach((S, lv) => { for (let i = 0; i < N * N; i++) if (S.struct[i] === 'wall') for (let side = 0; side < 4; side++) { const keys = wallRun(S, i, side); cand.set(lv + '|' + keys.slice().sort().join(','), { lv, keys }); } });
    const list = [...cand.values()].filter(c => c.lv === 0).sort((a, b) => a.keys.length - b.keys.length);
    const have = new Set(), picked = [];
    for (const c of list) { if (have.size >= need.paint) break; const add = c.keys.filter(k => !have.has(k)); if (!add.length) continue; add.forEach(k => have.add(k)); picked.push(c); }
    for (const c of picked) items.push({ kind: 'click', tool: 'paint', lv: 0, keys: c.keys });
  }
  return items;
}

function itemSeconds(it, prevTool, prevLv, P, j) {
  let s = 0;
  if (it.lv !== prevLv) s += P.floor;
  if (it.tool !== prevTool) s += P.tool;
  if (it.kind === 'drag') s += P.start + P.tile * it.tiles.length; else s += P.place + (it.r ? P.rot : 0);
  return s * j;
}

// ---- One run: a player builds, with their speed, the clock and the budget --------------------
function applyTile(B, it, i, budget) { // like placeAt: a piece that does not fit the budget is refused
  const S = B[it.lv], cost = () => spent(B[0]) + spent(B[1]);
  if (it.tool === 'floor') { if (S.ground[i]) return; if (cost() + unit('floor') <= budget) { S.ground[i] = 1; S.rev++; } return; }
  if (['wall', 'door', 'window', 'bigwindow'].includes(it.tool)) { if (cost() + unit(it.tool) <= budget) { S.struct[i] = it.tool; S.rev++; } return; }
  const t = it.tool, r = it.r || 0, st = footStep(t, r), j = st ? (((i / N) | 0) + st[1]) * N + (i % N + st[0]) : null;
  if (S.obj[i] || S.struct[i] || (j !== null && (S.obj[j] || S.struct[j]))) return;
  if (cost() + unit(t) > budget) return;
  S.obj[i] = st ? { t, r, tail: j } : { t, r }; if (st) S.obj[j] = { t, r, head: i }; S.rev++;
}
function applyPaint(B, it, budget) {
  const S = B[it.lv]; const fresh = it.keys.filter(k => !S.paint[k]);
  if (spent(B[0]) + spent(B[1]) + fresh.length * unit('paint') > budget) return;
  for (const k of it.keys) S.paint[k] = '#a8d5c4'; S.rev++;
}

const IDEAL = {}, RESERVED = {};
function reserved(oi) { // the tiles the drawing keeps for its furniture: a sensible player puts extras elsewhere
  if (RESERVED[oi]) return RESERVED[oi];
  const set = new Set();
  PLANS[oi].forEach(P => { for (let i = 0; i < N * N; i++) if (P.obj[i]) { set.add(i); const st = footStep(P.obj[i].t, P.obj[i].r); if (st) set.add(i + st[1] * N + st[0]); } });
  return RESERVED[oi] = set;
}
function play(oi, P, rand, ideal) {
  const budget = tune['budget' + (oi + 1)], limit = tune['time' + (oi + 1)];
  const B = [newBoard(0), newBoard(1)], jit = ideal ? 1 : 0.8 + rand() * 0.4;
  let items = planItems(oi);
  if (!ideal) { // pieces bought on a whim, at random points in the build
    let n = 0; for (let k = 0; k < 40; k++) if (rand() < P.extras / 40) n++;
    for (let k = 0; k < n; k++) items.splice(Math.floor(rand() * (items.length + 1)), 0, { kind: 'click', tool: EXTRA_TYPES[Math.floor(rand() * EXTRA_TYPES.length)], lv: 0, tiles: null, extra: true });
  }
  const missed = []; let extraSpent = 0;
  if (!ideal && !(oi in IDEAL)) IDEAL[oi] = play(oi, P, rand, true).spent;
  let t = ideal ? 0 : P.think * jit, prevTool = null, prevLv = 0, needTime = P.think;
  for (const it of items) {
    const sec = itemSeconds(it, prevTool, prevLv, P, jit); needTime += sec;
    { // the clock: a piece that would finish after time is up is not placed (a drag is cut short); the ideal build has no clock
      const frac = ideal || t + sec <= limit ? 1 : Math.max(0, (limit - t) / sec);
      if (frac <= 0) { prevTool = it.tool; continue; }
      t += sec; prevTool = it.tool; prevLv = it.lv;
      if (it.extra) { const S = B[0], free = []; for (let i = 0; i < N * N; i++) if (S.ground[i] && !S.obj[i] && !S.struct[i] && !reserved(oi).has(i)) free.push(i); const price = unit(it.tool), planned = spent(B[0]) + spent(B[1]) - extraSpent;
        if (free.length && frac === 1 && !(rand() < P.look && planned + extraSpent + price + (IDEAL[oi] - planned) > budget)) { const before = spent(B[0]) + spent(B[1]); applyTile(B, { ...it, lv: 0 }, free[Math.floor(rand() * free.length)], budget); extraSpent += spent(B[0]) + spent(B[1]) - before; } }
      else if (it.keys) { if (frac === 1) applyPaint(B, it, budget); }
      else { const m = it.kind === 'drag' ? Math.floor(it.tiles.length * frac + 1e-9) : frac === 1 ? 1 : 0; for (let k = 0; k < m; k++) { if (!ideal && rand() < P.miss * (it.kind === 'drag' ? 0.5 : 1)) { missed.push({ it, i: it.tiles[k] }); continue; } applyTile(B, it, it.tiles[k], budget); } }
      if (!ideal && t >= limit) { break; }
    }
  }
  if (!ideal) for (const m of missed) { // the list on screen shows what is missing: they go back and place it, if the clock allows
    const sec = (P.place + P.tool) * jit; if (t + sec > limit) break; t += sec; applyTile(B, m.it, m.i, budget);
  }
  const g = grade(B[0], B[1], oi, budget);
  return { stars: g.stars, ratio: g.ratio, left: g.left, spent: spent(B[0]) + spent(B[1]), needTime, fail: g.list.filter(l => !l.ok).map(l => l.k) };
}

// ---- Report ---------------------------------------------------------------------------------
const report = { orders: [], players: {} };
const pct = (a, b) => (100 * a / b).toFixed(0) + '%';
const mmss = s => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');

for (let oi = 0; oi < ORDERS.length; oi++) {
  const budget = tune['budget' + (oi + 1)], limit = tune['time' + (oi + 1)];
  const ideal = play(oi, PROFILES['Cao thủ'], Math.random, true); // the drawing built perfectly, no clock
  const need3 = budget * (1 - tune.star3_left);
  const o = { name: ORDERS[oi].name, budget, limit, blueprintCost: ideal.spent, slack: budget - ideal.spent, stars3Cost: Math.round(need3), perfectStars: ideal.stars, perfectFail: ideal.fail, times: {} };
  for (const [name, P] of Object.entries(PROFILES)) o.times[name] = Math.round(play(oi, P, Math.random, true).needTime);
  report.orders.push(o);
}

for (const [name, P] of Object.entries(PROFILES)) {
  const rand = mulberry32(12345 + name.length), per = ORDERS.map(() => ({ n: [0, 0, 0, 0], sum: 0, fail: {}, short: 0 })), totals = [];
  for (let run = 0; run < RUNS; run++) {
    let total = 0;
    for (let oi = 0; oi < ORDERS.length; oi++) { const r = play(oi, P, rand, false); per[oi].n[r.stars]++; per[oi].sum += r.stars; total += r.stars; r.fail.forEach(k => per[oi].fail[k] = (per[oi].fail[k] || 0) + 1); if (r.stars === 2 || (r.stars === 3 ? 0 : 0)) per[oi].short++; }
    totals.push(total);
  }
  const goal = tune.stars_goal;
  report.players[name] = {
    perOrder: per.map(p => ({ dist: p.n.map(x => x / RUNS), mean: p.sum / RUNS, fail: Object.fromEntries(Object.entries(p.fail).map(([k, v]) => [k, v / RUNS])) })),
    meanTotal: totals.reduce((a, b) => a + b, 0) / RUNS,
    reachGoal: totals.filter(x => x >= goal).length / RUNS,
    maxTotal: ORDERS.length * 3, goal,
  };
}

if (AS_JSON) { console.log(JSON.stringify(report, null, 2)); process.exit(0); }

console.log(`\nNhà Xinh · bot cân bằng · ${RUNS} lượt mỗi loại người chơi · cần ${tune.stars_goal}/${ORDERS.length * 3} sao để hoàn thành phiên\n`);
console.log('1) NGÂN SÁCH: xây đúng theo bản vẽ của khách (hoàn hảo, không giới hạn giờ)');
console.log('   đơn                          ngân sách  bản vẽ tốn  còn dư   ngưỡng 3★   sao   yêu cầu trượt');
report.orders.forEach(o => console.log('   ' + o.name.padEnd(28) + String(o.budget).padStart(9) + String(o.blueprintCost).padStart(11) + String(o.slack).padStart(8) + String(o.stars3Cost).padStart(11) + String(o.perfectStars + '★').padStart(7) + '   ' + (o.perfectFail.join(', ') || '-')));
console.log('\n2) THỜI GIAN: xây xong bản vẽ cần bao lâu (mm:ss) so với giới hạn');
console.log('   đơn                          giới hạn  ' + Object.keys(PROFILES).map(n => n.padStart(12)).join(''));
report.orders.forEach(o => console.log('   ' + o.name.padEnd(28) + mmss(o.limit).padStart(8) + '  ' + Object.keys(PROFILES).map(n => (mmss(o.times[n]) + (o.times[n] > o.limit ? ' !' : '')).padStart(12)).join('')));
console.log('   (dấu ! = không kịp giờ nếu xây trọn bản vẽ)');
console.log('\n3) NGƯỜI CHƠI THẬT: tỉ lệ nhận 0/1/2/3 sao ở lượt chơi đầu của mỗi đơn, rồi tổng sao cả phiên');
for (const [name, p] of Object.entries(report.players)) {
  console.log(`\n   ${name}  (nhanh ${PROFILES[name].tool < 1 ? 'nhất' : PROFILES[name].tool < 1.5 ? 'vừa' : 'chậm'}, bỏ sót ${pct(PROFILES[name].miss, 1)}, mua thừa ~${PROFILES[name].extras} món)`);
  console.log('   đơn                          0★    1★    2★    3★   trung bình');
  p.perOrder.forEach((r, oi) => console.log('   ' + ORDERS[oi].name.padEnd(28) + r.dist.map(x => pct(x, 1).padStart(5)).join(' ') + '   ' + r.mean.toFixed(2) + '   hay trượt: ' + (Object.entries(r.fail).filter(([, v]) => v >= 0.05).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => k + ' ' + pct(v, 1)).join(', ') || '-')));
  console.log(`   tổng sao trung bình ${p.meanTotal.toFixed(1)}/${p.maxTotal} · đạt ${p.goal} sao hoàn thành phiên: ${pct(p.reachGoal, 1)}`);
}
console.log('\nGhi chú: tốc độ và độ cẩn thận là GIẢ ĐỊNH (PROFILES trong file này). Muốn kết luận chắc, thay bằng số đo từ người chơi thật.\n');
