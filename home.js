'use strict';
// A house of your own: a plot bought from the wallet, a drawing of your own, boards and furniture paid for as they are put in.
// It has no clock and no client, and its save is never written over by another game. s.paid is what the standing house has
// cost so far; homeSettle keeps the wallet in step with it, so taking something down brings its price back.
const PLOTS = [{ size: 8, name: 'Đất nhỏ', note: 'Vừa một căn hai phòng' }, { size: 10, name: 'Đất vừa', note: 'Đủ cho nhà có bếp, phòng tắm' }, { size: 14, name: 'Đất lớn', note: 'Rộng hết cỡ, thoải mái sân vườn' }];
const noClient = s => s.mode === 'free' || s.mode === 'home'; // nobody waits for the house: no clock, no order, no budget from outside
const landPrice = k => tune['land' + (k + 1)] - (purse.land ? tune['land' + purse.land] : 0); // moving up costs the difference
const plotEdge = () => { const n = PLOTS[Math.max(0, (purse.land || 1) - 1)].size, a = (N - n) / 2; return [a, a + n]; };
const inPlot = i => { if (state.mode !== 'home') return true; const [a, b] = plotEdge(), x = i % N, y = (i / N) | 0; return x >= a && y >= a && x < b && y < b; };
function homeSettle() { // after every step at your own house
  const s = state; if (s.mode !== 'home' || !s.live) return; const [A, B] = builtOf(s), t = s.tour, key = A.rev + '/' + B.rev;
  if (key !== s.paidKey && !(t && (t.held || t.drop))) { s.paidKey = key; const now = spent(A) + spent(B), d = now - s.paid; if (d) { purse.money = Math.max(0, purse.money - d); s.paid = now; saveNow(); keepPurse(); } }
  s.budget = purse.money + s.paid;
}
function goHome() { const s = state; if (!purse.land) { s.landAsk = true; return; } if (s.saves.home) resume('home'); else newGame('home', 0); }
function buyLand(k) {
  const s = state; if (!(k >= (purse.land || 0) && k < PLOTS.length)) return; const p = landPrice(k); if (p > purse.money) { toast(`Ví còn thiếu ${money(p - purse.money)}`); sfx.err(); return; }
  const first = !purse.land; purse.money -= p; purse.land = k + 1; keepPurse(); s.landAsk = false; if (scene === 'play') { homeSettle(); saveNow(); toast('Đất rộng hơn rồi, vẽ thêm thôi!'); } else { newGame('home', 0); toast(first ? 'Vẽ căn nhà của mình trước, vẽ chưa tốn tiền' : ''); state.msgT = 5; } sfx.done();
}
function landKeys() { const s = state; if (!s.landAsk) return false; if (pressed('Escape')) s.landAsk = false; else PLOTS.forEach((_, k) => { if (s.landAsk && pressed('Digit' + (k + 1))) buyLand(k); }); return true; }
