'use strict';
// Hired hands. A carrier fetches boards and furniture and stands them where the drawing says; a hammerer nails down whatever
// stands loose, no matter who put it there. They read the same list of jobs as the player (siteJobs in craft.js) and walk the
// same lot. s.crew keeps who was hired and what they were told (saved with the house); c.men are their bodies on the lot.
const ROLES = [
  { k: 'carry', name: 'Thợ khuân ván', does: 'Lấy ván và đồ đạc, đặt đúng chỗ trong bản vẽ', vest: '#e5805d', tasks: ['auto', 'floor', 'wall', 'open', 'obj'] },
  { k: 'hammer', name: 'Thợ đóng búa', does: 'Đóng chặt mọi tấm ván đã đặt, kể cả ván của bạn', vest: '#5b93b8', tasks: ['auto', 'floor', 'wall', 'open'] },
];
const TASK_NAME = { auto: 'Theo bản vẽ', floor: 'Sàn', wall: 'Tường', open: 'Cửa', obj: 'Đồ đạc' };
const roleOf = k => ROLES.find(r => r.k === k), manOf = (s, role) => s.crew.find(w => w.role === role);
const working = (s, role) => { const w = manOf(s, role); return !!w && !w.off && !s.crewStop; };
const workLeft = c => c.jobs.reduce((a, J) => a + J.shell + J.obj.size, 0); // boards and furniture; the painting is left to you
const looseCost = c => (c.placed ? [...c.loose, c.placed] : c.loose).reduce((a, p) => { const o = (p.lv ? state.b2 : state.b).struct[p.i]; return a + unit(p.ty) - (p.k !== 'floor' && o ? unit(o) : 0); }, 0); // stands there, but is only paid for when it is nailed down

// ---- Hiring -------------------------------------------------------------------------------------------------------------
function crewPrice(s, role, good) { // for this whole job; at your own house by how much the drawing still asks for
  if (s.mode === 'free') return 0; const g = good ? 'good' : 'plain';
  if (s.mode === 'home') return Math.max(20, round5(tune['home_' + g] * workLeft(s.tour.craft)));
  return round5(tune['hire_' + g] * (s.run ? GUEST.job.cost * tune.guest_pay : wageOf(s.order)));
}
const hirePrice = (s, role, good) => { const w = manOf(s, role); return crewPrice(s, role, good) - (w ? crewPrice(s, role, false) : 0); }; // a better hand in place of a plain one costs the difference
function hire(role, good) {
  const s = state, w = manOf(s, role), no = m => { toast(m); sfx.err(); }; if (!s.tour || !s.tour.craft || (w && (w.good || !good))) return; if (!workLeft(s.tour.craft)) return no('Bản vẽ không còn việc cho thợ');
  const p = hirePrice(s, role, good); if (p > purse.money) return no(`Ví thiếu ${money(p - purse.money)} để thuê thợ này`);
  purse.money -= p; keepPurse(); s.crewPaid += p; if (w) w.good = true; else s.crew.push({ role, good, task: 'auto', off: false }); homeSettle(); saveNow(); sfx.done();
}
function readCrew(L) { return !Array.isArray(L) ? [] : ROLES.map(r => L.find(w => w && w.role === r.k)).filter(Boolean).map(w => ({ role: w.role, good: w.good === true, task: roleOf(w.role).tasks.includes(w.task) ? w.task : 'auto', off: w.off === true })); }

// ---- The bodies ------------------------------------------------------------------------------------------------------------
function manModel(role, good) { // soft and round like everything else; a white helmet marks the skilled ones
  const g = new THREE.Group(), R = roleOf(role), skin = '#f2c9a0', limb = (x, y, w, h, col, tip) => { const q = new THREE.Group(); q.position.set(x, y, 0); pillAt(q, col, w, h, w, 0, -h / 2 + 0.05, 0); pillAt(q, tip, w * 1.08, 0.13, w * 1.25, 0, -h + 0.06, -0.02); g.add(q); return q; };
  const legs = [limb(-0.11, 0.62, 0.17, 0.62, '#56627a', '#6b4b36'), limb(0.11, 0.62, 0.17, 0.62, '#56627a', '#6b4b36')]; pillAt(g, '#f7efe0', 0.44, 0.56, 0.3, 0, 0.86, 0); pillAt(g, R.vest, 0.47, 0.42, 0.33, 0, 0.88, 0); pillAt(g, '#ffe39a', 0.48, 0.07, 0.34, 0, 0.84, 0);
  pillAt(g, skin, 0.33, 0.33, 0.31, 0, 1.3, 0); pillAt(g, good ? '#fffaf2' : '#f6c14b', 0.38, 0.2, 0.38, 0, 1.45, 0); pillAt(g, good ? '#fffaf2' : '#f6c14b', 0.34, 0.05, 0.2, 0, 1.38, -0.17); for (const x of [-0.07, 0.07]) pillAt(g, '#4a3f3a', 0.04, 0.055, 0.03, x, 1.29, -0.155);
  const arms = [limb(-0.28, 1.06, 0.13, 0.46, '#f7efe0', skin), limb(0.28, 1.06, 0.13, 0.46, '#f7efe0', skin)], load = new THREE.Group(); load.position.set(0, 0.92, -0.36); g.add(load);
  if (role === 'hammer') { pillAt(arms[1], '#c98f5e', 0.05, 0.05, 0.36, 0, -0.38, -0.16); pillAt(arms[1], '#7d8894', 0.1, 0.18, 0.1, 0, -0.38, -0.34); }
  return { g, legs, arms, load };
}
function loadUp(m) { // what is in his arms
  const L = m.body.load, h = m.hand; L.clear(); if (!h) return; if (h.k === 'obj') { const p = fpPiece(h.t); p.scale.setScalar(0.42); p.position.y = -0.1; L.add(p); return; }
  const H = HAUL[h.k]; for (let k = 0; k < Math.min(4, h.n); k++) h.k === 'floor' ? pillAt(L, k % 2 ? H.alt : H.col, 0.5, 0.06, 0.4, 0, k * 0.065, 0) : pillAt(L, k % 2 ? H.alt : H.col, 1.1, 0.07, 0.2, 0, k * 0.075, 0);
}
function crewBodies(c) { // one body for each hired hand, by the boards
  const s = state; for (const r of ROLES) {
    const w = manOf(s, r.k), i = c.men.findIndex(m => m.w.role === r.k), m = c.men[i]; if (m && (m.w !== w || m.good !== w.good)) { FP.scene.remove(m.body.g); c.men.splice(i, 1); } else if (m) continue; if (!w) continue;
    const at = m || { x: c.L[0].pile.x + (r.k === 'carry' ? -0.8 : 0.8), z: c.L[0].pile.z + 0.5, lv: 0, y: 0, yaw: 0 }, q = { w, good: w.good, x: clamp(at.x, 0.4, N - 0.4), z: clamp(at.z, 0.4, N - 0.4), y: at.y, lv: at.lv, yaw: at.yaw, path: null, wait: 0.3, then: null, hand: null, claim: null, bad: new Map(), say: '', step: 0, swing: 0, lost: 0, body: manModel(r.k, w.good) }; FP.scene.add(q.body.g); c.men.push(q);
  }
}

// ---- Finding the way: half-tile cells, worked out only where somebody looks and only until the house changes --------------------
const cellAt = (x, z) => clamp((z * 2) | 0, 0, N * 2 - 1) * N * 2 + clamp((x * 2) | 0, 0, N * 2 - 1), cellX = k => (k % (N * 2)) / 2 + 0.25, cellZ = k => ((k / (N * 2)) | 0) / 2 + 0.25;
function shut(c, lv, k) { // whether a cell is walled, furnished, on the stairs or in thin air
  if (!c.nav) c.nav = [new Int8Array(N * N * 4), new Int8Array(N * N * 4)]; const M = c.nav[lv]; if (!M[k]) { const x = cellX(k), z = cellZ(k); M[k] = fpBlocked(x, z, lv) || FP.stairs.some(r => x > r.rect[0] && x < r.rect[2] && z > r.rect[1] && z < r.rect[3]) ? 1 : 2; } return M[k] === 1;
}
function flood(c, m) { // the way from here to every cell of this floor
  const n = N * 2, from = cellAt(m.x, m.z), D = new Int16Array(n * n).fill(-1), B = new Int16Array(n * n).fill(-1), Q = [from]; D[from] = 0;
  for (let h = 0; h < Q.length; h++) { const k = Q[h], x = k % n, out = shut(c, m.lv, k); for (const [d, ok] of [[1, x < n - 1], [-1, x > 0], [n, k < n * (n - 1)], [-n, k >= n]]) { const q = k + d; if (!ok || D[q] >= 0 || (shut(c, m.lv, q) && !(out && D[k] < 3))) continue; D[q] = D[k] + 1; B[q] = k; Q.push(q); } } // someone a new wall went up around may step out of it
  return { D, B, from };
}
function standBy(c, m, F, x, z, lo, hi) { // the nearest cell between lo and hi metres from (x, z), or -1
  let best = -1, bd = 1e9; const r = Math.ceil(hi * 2), n = N * 2, cx = (x * 2) | 0, cz = (z * 2) | 0;
  for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const X = cx + a, Z = cz + b, k = Z * n + X; if (X < 0 || Z < 0 || X >= n || Z >= n || F.D[k] < 0 || shut(c, m.lv, k)) continue; const d = Math.hypot(cellX(k) - x, cellZ(k) - z); if (d < lo || d > hi) continue; if (F.D[k] < bd) { bd = F.D[k]; best = k; } } return best;
}
const reach = (c, m, F, x, z, lo, hi) => { const k = standBy(c, m, F, x, z, lo, hi); return k >= 0 ? k : standBy(c, m, F, x, z, 0, 3); }; // a corner behind the furniture: a long arm
function walkTo(m, F, k) { const p = []; for (let q = k; q >= 0 && q !== F.from; q = F.B[q]) p.unshift({ x: cellX(q), z: cellZ(q), y: m.lv * FLOOR_H, lv: m.lv }); m.path = p.length ? p : null; return !p.length; } // true when already there
function overStairs(c, m, F) { // to the stairs, and along them to the other floor; false when there is no way
  const st = stairsAt(); if (!st || st.landing < 0) return false; const X = i => i % N + 0.5, Z = i => ((i / N) | 0) + 0.5, foot = st.bot + (st.bot - st.top), a = m.lv ? st.landing : foot, b = m.lv ? foot : st.landing, k = standBy(c, m, F, X(a), Z(a), 0, 0.5); if (k < 0) return false;
  const to = 1 - m.lv; walkTo(m, F, k); m.path = [...(m.path || []), { x: X(a), z: Z(a), y: m.lv * FLOOR_H, lv: m.lv }, { x: (X(a) + X(m.lv ? st.top : st.bot)) / 2, z: (Z(a) + Z(m.lv ? st.top : st.bot)) / 2, y: m.lv * FLOOR_H, lv: m.lv }, { x: (X(b) + X(m.lv ? st.bot : st.top)) / 2, z: (Z(b) + Z(m.lv ? st.bot : st.top)) / 2, y: to * FLOOR_H, lv: to }, { x: X(b), z: Z(b), y: to * FLOOR_H, lv: to }]; return true;
}

// ---- What to do next ----------------------------------------------------------------------------------------------------------
const tileX = i => i % N + 0.5, tileZ = i => ((i / N) | 0) + 0.5, atWork = (c, m, key) => c.men.some(o => o !== m && o.claim === key);
const inTheWay = (t, lv, T) => t.lv === lv && T.some(i => i >= 0 && Math.abs(t.x - tileX(i)) < 0.8 && Math.abs(t.z - tileZ(i)) < 0.8); // never build where the player stands
function openWork(c, m, t, lv, k) { // [tile, what] for one kind of work on one floor
  const s = state; return [...c.jobs[lv][k]].filter(([i, v]) => !(m.bad.get(lv + ':' + i) > s.t) && !atWork(c, m, lv + ':' + i) && !inTheWay(t, lv, [i, k === 'obj' ? v.tail : -1]) && holds(c, lv, i) && (k !== 'obj' || laid(s, lv, i)));
}
function carryNext(c, m, t) { // { lv, k, t }: what to fetch, in the order a house goes up
  const task = m.w.task, two = !!(stairsAt() && c.L[1].pile), some = (lv, k, ty) => { if (lv && !two) return null; const L = openWork(c, m, t, lv, k).filter(([, v]) => !ty || v.t === ty); return L.length ? { lv, k, t: k === 'obj' ? L[0][1].t : null } : null; };
  if (task !== 'auto') return some(m.lv, task) || some(1 - m.lv, task); for (const k of HAULS) { const q = some(0, k); if (q) return q; } const st = some(0, 'obj', 'stairs'); if (st) return st;
  for (const k of HAULS) { const q = some(1, k); if (q) return q; } return some(m.lv, 'obj') || some(1 - m.lv, 'obj');
}
const rest = (m, say, d = 0.5) => { m.say = say; m.claim = null; m.wait = d; };
function think(c, m, t) { const F = flood(c, m); m.w.role === 'carry' ? thinkCarry(c, m, t, F) : thinkHammer(c, m, t, F); }
function strand(c, m) { if (++m.lost < 8) { rest(m, 'Đang tìm đường'); return; } m.lost = 0; Object.assign(m, { x: c.start.x, z: c.start.z, y: 0, lv: 0, hand: null }); loadUp(m); } // walled in for good: back to the lawn
function nearestOf(c, m, F, list, lo, hi) { let b = null; for (const [i, v] of list) { const k = reach(c, m, F, tileX(i), tileZ(i), lo, hi); if (k < 0) { m.bad.set(m.lv + ':' + i, state.t + 3); continue; } if (!b || F.D[k] < F.D[b.cell]) b = { i, v, cell: k }; } return b; }
function thinkCarry(c, m, t, F) {
  const s = state; if (!m.hand) {
    if (c.loose.length >= 12) return rest(m, 'Chờ đóng búa bớt ván'); const q = carryNext(c, m, t); if (!q) return rest(m, !workLeft(c) ? 'Xong việc' : [0, 1].some(lv => ['floor', 'wall', 'open', 'obj'].some(k => [...c.jobs[lv][k]].some(([i, v]) => inTheWay(t, lv, [i, k === 'obj' ? v.tail : -1])))) ? 'Chờ bạn tránh ra một chút' : 'Chờ việc');
    if (q.lv !== m.lv) { m.say = 'Sang tầng kia'; if (!overStairs(c, m, F)) strand(c, m); return; } const src = q.k === 'obj' ? c.L[q.lv].crate : c.L[q.lv].pile, k = src ? standBy(c, m, F, src.x, src.z, 0.3, 1.5) : -1; if (k < 0) return strand(c, m); m.lost = 0;
    m.say = q.k === 'obj' ? 'Lấy ' + nameOf(q.t) : 'Lấy ' + HAUL[q.k].name; if (!walkTo(m, F, k)) return; face(m, src.x, src.z); m.wait = 0.35; m.then = () => { const n = openWork(c, m, t, q.lv, q.k).length; if (!n) return; m.hand = q.k === 'obj' ? { k: 'obj', t: q.t, n: 1 } : { k: q.k, n: Math.min(n, tune[m.good ? 'good_carry' : 'plain_carry']) }; loadUp(m); }; return;
  }
  const h = m.hand, mine = L => L.filter(([, v]) => h.k !== 'obj' || v.t === h.t), here = mine(openWork(c, m, t, m.lv, h.k)), b = nearestOf(c, m, F, here, h.k === 'floor' ? 0 : 0.7, h.k === 'obj' ? 2 : 1.7);
  if (!b) { if (here.length || !mine(openWork(c, m, t, 1 - m.lv, h.k)).length || !stairsAt()) { m.hand = null; loadUp(m); return rest(m, 'Chờ việc', 0.3); } m.say = 'Sang tầng kia'; if (!overStairs(c, m, F)) strand(c, m); return; }
  m.lost = 0; m.claim = m.lv + ':' + b.i; m.say = h.k === 'obj' ? 'Đặt ' + nameOf(h.t) : 'Đặt ' + HAUL[h.k].name; if (!walkTo(m, F, b.cell)) return; face(m, tileX(b.i), tileZ(b.i)); m.wait = m.good ? 0.2 : 0.4;
  m.then = () => { m.claim = null; const J = c.jobs[m.lv][h.k], v = J.get(b.i), S = m.lv ? s.b2 : s.b; if (!v || inTheWay(t, m.lv, [b.i, h.k === 'obj' ? v.tail : -1])) return;
    if (!afford(h.k === 'obj' ? unit(v.t) : unit(v) - (h.k !== 'floor' && S.struct[b.i] ? unit(S.struct[b.i]) : 0))) return rest(m, 'Hết tiền mua vật liệu', 1.5);
    if (h.k === 'obj') { putPiece(c, m.lv, b.i, v); c.built.push({ obj: true, x: tileX(b.i), z: tileZ(b.i) }); } else setLoose(c, boardAt(c, h.k, v, b.i, m.lv)); if (--h.n <= 0) m.hand = null; loadUp(m); siteFresh(c); };
}
function thinkHammer(c, m, t, F) {
  const task = m.w.task, L = c.loose.filter(p => (task === 'auto' || p.k === task) && !atWork(c, m, 'n' + p.id)); if (!L.length) return rest(m, workLeft(c) ? 'Chờ có ván để đóng' : 'Xong việc', 0.3);
  const mine = L.filter(p => p.lv === m.lv); if (!mine.length) { m.say = 'Sang tầng kia'; if (!overStairs(c, m, F)) strand(c, m); return; }
  let b = null; for (const p of mine) { const k = reach(c, m, F, p.x, p.z, p.k === 'floor' ? 0 : 0.6, 1.8); if (k >= 0 && (!b || F.D[k] < F.D[b.k])) b = { p, k }; } if (!b) return strand(c, m);
  const p = b.p; m.lost = 0; m.claim = 'n' + p.id; m.say = 'Đóng ' + HAUL[p.k].name; if (!walkTo(m, F, b.k)) return; face(m, p.x, p.z); const beat = tune[m.good ? 'good_blow' : 'plain_blow']; m.swing = 1; m.beat = beat; m.wait = beat;
  m.then = () => { if (!c.loose.includes(p)) return; p.hits++; p.wob = 0.14; const v = clamp(1 - Math.hypot(m.x - t.x, m.z - t.z) / 9, 0.12, 1); tone(150 + p.hits * 50, 0.06, 'square', 0.1 * v); noise(0.05, 0.08 * v, 1800); if (p.hits >= HAUL[p.k].hits) { m.claim = null; nailed(c, p); c.built.push(p); siteFresh(c); } };
}
function face(m, x, z) { m.to = Math.atan2(-(x - m.x), -(z - m.z)); }

// ---- Every step -----------------------------------------------------------------------------------------------------------------
function crewUpdate(dt, t, c) {
  const s = state; crewBodies(c); if (!c.men.length) return;
  for (const m of c.men) {
    const B = m.body, on = !m.w.off && !s.crewStop, h = m.hand; let go = false;
    if (on) {
      if (m.wait > 0) { m.wait -= dt; if (m.wait <= 0 && m.then) { const f = m.then; m.then = null; f(); } }
      else if (m.path && m.path.length) {
        const p = m.path[0], dx = p.x - m.x, dz = p.z - m.z, d = Math.hypot(dx, dz), len = tune[m.good ? 'good_pace' : 'plain_pace'] * dt; go = true;
        if (p.lv === m.lv && p.y === m.y && d > len && shut(c, m.lv, cellAt(p.x, p.z)) && !shut(c, m.lv, cellAt(m.x, m.z)) && m.path.length < 40 && !FP.stairs.some(r => p.x > r.rect[0] - 0.3 && p.x < r.rect[2] + 0.3 && p.z > r.rect[1] - 0.3 && p.z < r.rect[3] + 0.3)) { m.path = null; continue; } // a wall went up on the way: look again
        if (d <= len) { m.x = p.x; m.z = p.z; m.y = p.y; m.lv = p.lv; m.path.shift(); if (!m.path.length) m.path = null; } else { m.x += dx / d * len; m.z += dz / d * len; m.y += (p.y - m.y) * len / d; m.to = Math.atan2(-dx, -dz); }
      } else think(c, m, t);
    } else m.say = 'Đang nghỉ';
    if (m.to !== undefined) m.yaw += angDiff(m.to, m.yaw) * Math.min(1, dt * 10);
    m.step = go ? m.step + dt * (m.good ? 11 : 8) : 0; const w = Math.sin(m.step) * 0.6; B.legs[0].rotation.x = w; B.legs[1].rotation.x = -w; m.swing = Math.max(0, m.swing - dt / (m.beat || 1));
    if (h) B.arms[0].rotation.x = B.arms[1].rotation.x = 1.15; else { B.arms[0].rotation.x = -w * 0.8; const q = 1 - m.swing; B.arms[1].rotation.x = m.swing > 0 ? (q < 0.7 ? 1 + q * 2.1 : 2.47 - (q - 0.7) * 6) : w * 0.8; }
    // stepping aside: the player can always walk on, and a worker you stand in is not drawn over your eyes
    const px = m.x - t.x, pz = m.z - t.z, near = Math.hypot(px, pz), same = Math.abs(m.y - t.y) < 1.2, k = same && near < 0.9 ? (0.9 - near) * 0.5 : 0, e = near || 1; B.g.visible = !(same && near < 0.5) && !t.show; B.g.position.set(m.x + px / e * k, m.y + Math.abs(Math.sin(m.step)) * 0.03, m.z + pz / e * k); B.g.rotation.y = m.yaw;
  }
  if (c.built.length) { const L = c.built; c.built = []; siteFresh(c); fpBuild(s.b, s.b2); for (const p of L) { clearFeet(t, p); if (!p.obj) siteMile(c, p); } sfx.place(); }
  if (s.mode === 'home' && !workLeft(c)) { s.crew = []; s.crewPaid = 0; crewBodies(c); toast('Thợ làm xong bản vẽ, cảm ơn rồi về'); s.msgT = 4; saveNow(); }
}
function crewKeys() { // the panel: hire, give work, rest
  const s = state; if (pressed('KeyG') || pressed('Escape') || pressed('Enter')) { crewShut(); return; } if (pressed('KeyH')) crewRest();
  ['carry', 'hammer'].forEach((r, i) => [false, true].forEach((g, k) => { if (pressed('Digit' + (i * 2 + k + 1))) hire(r, g); }));
}
function crewShut() { state.crewOpen = false; if (!purse.seen.crew) { purse.seen = { ...purse.seen, crew: true }; keepPurse(); } }
function crewRest() { const s = state; if (!s.crew.length) return; s.crewStop = !s.crewStop; sfx.tick(); toast(s.crewStop ? 'Thợ tạm nghỉ tay' : 'Thợ làm tiếp'); }
function crewTask(v) { const [r, k] = v.split(':'), w = manOf(state, r); if (!w) return; if (k === 'off') w.off = !w.off; else { w.task = k; w.off = false; } const c = state.tour.craft, m = c.men.find(q => q.w === w); if (m && k !== 'off') { m.path = null; m.then = null; m.wait = 0; m.claim = null; if (Math.abs(m.y - m.lv * FLOOR_H) > 0.01) m.y = m.lv * FLOOR_H; m.hand = null; loadUp(m); } saveNow(); }
