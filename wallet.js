'use strict';
// The player's own trade: a wallet, a good name and a board of jobs. The client's building budget (s.budget, in index.html)
// is another purse altogether: what is left of it goes back to the client, and only the wage below lands in the wallet.
// Amounts are kept in the same units as the prices in config.js; one unit is 10.000 đồng on the screen.
const DONG = 10000;
const vnd = n => Math.round(n * DONG).toLocaleString('vi-VN') + 'đ'; // in full, for the wallet and the accounts
const money = n => { // short, for tiles and the clock bar: 400k, 1,5 tr
  const a = Math.round(n * DONG); return a === 0 ? '0đ' : Math.abs(a) < 1e6 ? Math.round(a / 1000) + 'k' : (a / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 2 }) + '\u00a0tr';
};
const TIERS = [{ k: 'S', name: 'Nhỏ', note: 'Không cần vốn, lúc nào cũng có việc.' }, { k: 'M', name: 'Vừa', note: 'Nhiều món hơn, tiền công khá hơn.' }, { k: 'L', name: 'Lớn', note: 'Nhà 2 tầng nhiều phòng, phải đặt cọc.' }];
const tierOf = i => TIERS.findIndex(q => q.k === ORDERS[i].tier);
const jobsIn = t => ORDERS.map((o, i) => i).filter(i => ORDERS[i].tier === TIERS[t].k).sort((a, b) => repFor(a) - repFor(b) || feeOf(a) - feeOf(b));
const feeOf = i => tune['fee' + (i + 1)], repFor = i => tune['rep' + (i + 1)], depositOf = i => ORDERS[i].tier === 'L' ? tune['deposit' + (i + 1)] : 0;
const round5 = v => Math.round(v / 5) * 5;

// ---- The wallet, saved on its own so that no game slot can take it along ------------------------------------------------
// { v, money, rep, done: [jobs finished once], seen: { wallet, big, crew }, hold: { order, amount } or null, land: 0 to 3 }
// hold is the deposit of the job in hand. Keys this version does not know are kept as they are.
const PURSE_KEY = 'nhaxinh.wallet';
let purse = null;
function readPurse() {
  const d = store(PURSE_KEY); if (!d || d.v !== 1 || !isInt(d.money, 0, 1e9) || !isInt(d.rep, 0, 1e7)) return null;
  const h = d.hold, ok = h && isInt(h.order, 0, ORDERS.length - 1) && isInt(h.amount, 0, 1e9);
  return { ...d, done: ORDERS.map((_, i) => Array.isArray(d.done) && d.done[i] === true), seen: d.seen && typeof d.seen === 'object' ? d.seen : {}, hold: ok ? { order: h.order, amount: h.amount } : null, land: isInt(d.land, 0, 3) ? d.land : 0 };
}
function loadPurse() { // a player from before the wallet brings the stars along as a good name
  purse = readPurse() || purse || { v: 1, money: 0, rep: readBest().reduce((a, b) => a + b, 0), done: ORDERS.map(() => false), seen: {}, hold: null, land: 0 };
}
const keepPurse = () => store(PURSE_KEY, purse);
function minePurse(saved) { // on every way back to the title: a deposit whose job is nowhere to be found comes back whole
  loadPurse(); const h = purse.hold; if (h && !(saved && !saved.done && saved.order === h.order)) { purse.money += h.amount; purse.hold = null; keepPurse(); }
}
const halfBack = a => a - round5(a * tune.deposit_lost);
function dropJob() { // another job is taken while one stands half built: half its deposit is gone
  if (purse.hold) { purse.money += halfBack(purse.hold.amount); purse.hold = null; keepPurse(); }
}
function payDeposit(i) { const a = depositOf(i); if (a) { purse.money -= a; purse.hold = { order: i, amount: a }; keepPurse(); } }

// ---- What a finished house pays ------------------------------------------------------------------------------------------
const wageOf = i => round5(feeOf(i) * (purse.done[i] ? tune.pay_again : 1)); // the plain wage the board promises today
function settle(s, g) { // the client has given g.stars: pays the wage, settles the deposit, and returns the accounts to show
  const run = !!s.run, i = s.order, again = !run && purse.done[i], k = again ? tune.pay_again : 1, base = run ? round5(GUEST.job.cost * tune.guest_pay) : feeOf(i), rows = [], add = (label, v) => { if (v) rows.push({ label, v }); };
  const hold = !run && purse.hold && purse.hold.order === i ? purse.hold.amount : 0, start = purse.money + hold + s.crewPaid, rep0 = purse.rep;
  if (hold) add('Đặt cọc', -hold); add('Thuê thợ', -s.crewPaid);
  if (g.stars >= 1) {
    add(again ? `Tiền công (làm lại, còn ${Math.round(k * 100)}%)` : 'Tiền công', round5(base * k));
    add(`Thưởng ${g.stars} sao`, round5(base * k * tune.pay_star * (g.stars - 1)));
    if (g.stars >= 2) add('Thưởng xong sớm', round5(base * k * tune.pay_early * clamp(s.timeLeft / timeAt(i), 0, 1)));
  }
  if (hold) add(g.stars >= 1 ? 'Hoàn cọc' : 'Hoàn một nửa cọc', g.stars >= 1 ? hold : halfBack(hold));
  purse.money = start + rows.reduce((a, r) => a + r.v, 0); if (hold) purse.hold = null;
  if (g.stars >= 1) { purse.rep += run ? 1 : Math.max(1, g.stars - s.bestWas); if (!run) purse.done[i] = true; }
  keepPurse();
  return { start, rows, end: purse.money, rep: purse.rep - rep0, lost: hold && g.stars < 1 ? hold - halfBack(hold) : 0, opened: ORDERS.filter((o, q) => repFor(q) > rep0 && repFor(q) <= purse.rep).map(o => o.name) };
}

// ---- The board ------------------------------------------------------------------------------------------------------------
function jobGate(i) { // why a job cannot be taken yet: '' when it can
  if (purse.rep < repFor(i)) return `Cần ${repFor(i)} uy tín`; const d = depositOf(i) - purse.money; return d > 0 ? `Thiếu ${money(d)} tiền cọc` : '';
}
let boardTab = 0;
function openBoard(tab = boardTab) { state.sure = null; scene = 'jobs'; boardTurn(tab); }
function boardTurn(tab) { boardTab = clamp(tab, 0, TIERS.length - 1); state.tip = !purse.seen.wallet ? 'wallet' : boardTab === 2 && !purse.seen.big ? 'big' : null; }
function goBoard() { reset(); openBoard(); } // after a job: the accounts are closed, the next one is up to you
function takeJob(i, sure) {
  const why = jobGate(i); if (why) { toast(why); sfx.err(); return; }
  if (depositOf(i) && !sure) { state.sure = i; return; }
  state.sure = null; askNew('orders', i);
}
function askKeys() { // the question before a new game writes over a saved one; true while it is open
  const s = state; if (!s.ask) return false;
  if (pressed('KeyC')) resume(s.ask.mode); else if (pressed('KeyN')) newGame(s.ask.mode, s.ask.order); else if (pressed('Escape')) s.ask = null; return true;
}
function boardUpdate(dt) {
  const s = state; s.t += dt; s.msgT = Math.max(0, s.msgT - dt); if (askKeys()) return;
  if (s.tip) { if (pressed('Enter') || pressed('Escape') || pressed('Space')) { purse.seen = { ...purse.seen, [s.tip]: true }; keepPurse(); boardTurn(boardTab); } return; }
  if (s.sure !== null) { if (pressed('Enter')) takeJob(s.sure, true); else if (pressed('Escape')) s.sure = null; return; }
  if (pressed('Escape') || pressed('KeyT')) { scene = 'title'; return; }
  if (pressed('KeyK')) { askNew('guest', GUEST_I); return; }
  if (pressed('Tab') || pressed('ArrowRight')) boardTurn((boardTab + 1) % TIERS.length); else if (pressed('ArrowLeft')) boardTurn((boardTab + TIERS.length - 1) % TIERS.length);
  jobsIn(boardTab).forEach((i, k) => { if (scene === 'jobs' && pressed('Digit' + (k + 1))) takeJob(i); });
}
