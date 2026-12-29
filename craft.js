'use strict';
// Building by hand, in first person: the way every house in Nhà Xinh is built. The client's drawing (or the one the player
// drew at the drafting table) says what goes where; s.b and s.b2 hold only what really stands. What is missing is a list of
// jobs worked out from the two (siteJobs), so anyone who can take a job from the list can build: today that is the player.
// The rules, boards and the first-person scene live in index.html; the page over the picture in ui.js.

// ---- What a roof can look like. A new style needs a line here and a builder in world3d.js (ROOFER) -------------------
const ROOFS = [
  { k: 'modern', name: 'Hiện đại', note: 'Mái bằng trắng, viền mảnh', frame: '#4a4745' },
  { k: 'japan', name: 'Mái Nhật', note: 'Mái ngói dốc về bốn phía', frame: '#a9713f' },
];
const roofOf = k => ROOFS.find(r => r.k === k) || ROOFS[0];

const OPENINGS = ['door', 'window', 'bigwindow'];
const HAUL = { // what comes from the pile of boards: its name, what you do with it, and how many blows it takes
  floor: { name: 'tấm sàn', verb: 'lát sàn', short: 'Sàn', hits: 1, col: '#dcb988', alt: '#cfa873' },
  wall: { name: 'ván tường', verb: 'dựng tường', short: 'Tường', hits: 3, col: '#e6bd8b', alt: '#d6a874' },
  open: { name: 'khung cửa', verb: 'lắp cửa', short: 'Cửa', hits: 2, col: '#b97f4c', alt: '#a9713f' },
};
const HAULS = Object.keys(HAUL);
const SITE_REACH = 3.1, SITE_NEAR = 1.9, SWING = 0.26; // metres you can build at, metres from the pile that count as beside it, seconds a blow takes
const SITE_COL = { todo: '#4d9fe0', aim: '#54c27c', gold: '#ffc23a' };
const nameOf = t => PIECE[t].name.toLowerCase();

// ---- The drawing, and the jobs it still asks for --------------------------------------------------------------------
const orderPlans = {};
function planBoard(P, lv) { // a client's drawing as a board: big pieces get both of their tiles
  const S = newBoard(lv); if (!P) return S;
  S.struct = P.struct.slice(); S.ground = P.ground.slice();
  P.obj.forEach((o, i) => {
    if (!o) return; const st = footStep(o.t, o.r); if (!st) { S.obj[i] = { t: o.t, r: o.r }; return; }
    const j = i + st[0] + st[1] * N; S.obj[i] = { t: o.t, r: o.r, tail: j }; S.obj[j] = { t: o.t, r: o.r, head: i };
  });
  S.rev = 1; return S;
}
function planOf(s) { // the two floors to follow
  if (s.mode === 'orders') return orderPlans[s.order] || (orderPlans[s.order] = [0, 1].map(lv => planBoard(PLANS[s.order][lv], lv)));
  return s.plan || (s.plan = [newBoard(0), newBoard(1)]);
}
const builtOf = s => s.drawing ? s.built : [s.b, s.b2];
function siteJobs(P, S, loose = []) { // what the drawing P asks for and the floor S does not have yet; stuck: something else stands in the way
  const J = { floor: new Map(), wall: new Map(), open: new Map(), obj: new Map(), paint: new Map(), stuck: new Set(), n: 0, loose: { floor: 0, wall: 0, open: 0 } };
  for (let i = 0; i < N * N; i++) {
    const w = P.struct[i], o = P.obj[i];
    if (w && S.struct[i] !== w) { if (S.obj[i]) J.stuck.add(i); else J[w === 'wall' ? 'wall' : 'open'].set(i, w); }
    if (P.ground[i] && !S.ground[i]) { if (S.struct[i]) J.stuck.add(i); else J.floor.set(i, 'floor'); }
    if (o && o.head === undefined) {
      const at = S.obj[i], tail = o.tail === undefined ? -1 : o.tail; if (at && at.t === o.t && at.head === undefined) continue;
      if ([i, tail].some(k => k >= 0 && (S.obj[k] || S.struct[k]))) J.stuck.add(i); else J.obj.set(i, { t: o.t, r: o.r, tail });
    }
  }
  for (const k in P.paint) if (P.struct[+k.split(':')[0]] === 'wall' && S.paint[k] !== P.paint[k]) J.paint.set(k, P.paint[k]);
  for (const q of loose) { J[q.k].delete(q.i); J.loose[q.k]++; } // set in place already, waiting for the hammer
  J.shell = J.floor.size + J.wall.size + J.open.size + loose.length; J.n = J.shell + J.obj.size + J.paint.size; return J;
}
function siteDeck(s, P) { // the rough slab over the ground floor's closed rooms, which floor 2 is built on; null for a house of one floor
  if (!hasUpper(P[1]) && !hasUpper(s.b2)) return null;
  const an = analyze(s.b), D = new Uint8Array(N * N); let any = false;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = y * N + x; let c = !!an.encl[i]; if (isHole(s.b, i)) continue;
    if (!c && s.b.struct[i]) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < N && Y < N && an.encl[Y * N + X]) c = true; }
    if (c) { D[i] = 1; any = true; }
  }
  return any ? D : null;
}
function siteFresh(c) { // works the jobs out again when a board changed; true when it did
  const s = state, P = planOf(s), key = [s.b.rev, s.b2.rev, P[0].rev, P[1].rev, c.looseRev].join(); if (c.key === key) return false; c.key = key;
  c.jobs = [siteJobs(P[0], s.b, c.loose.filter(q => !q.lv)), siteJobs(P[1], s.b2, c.loose.filter(q => q.lv))]; c.deck = siteDeck(s, P); c.stale = true; return true;
}
const siteLeft = c => c.jobs[0].n + c.jobs[1].n, siteStuck = c => c.jobs[0].stuck.size + c.jobs[1].stuck.size, shellLeft = c => c.jobs[0].shell + c.jobs[1].shell;
const siteRoofed = c => !!state.roof && !shellLeft(c); // no roof while there is still something to build under it
const hasJob = (c, k) => c.jobs[0][k].size + c.jobs[1][k].size > 0;

// ---- Walking onto the lot, and off it --------------------------------------------------------------------------------
const handsOn = () => W3.ok && fpInit(); // without WebGL the game is played from above, as it was before
function siteLayout(s, P) { // on the lawn: where you start, where the boards and the furniture wait
  const A = P[0], an = analyze(A), used = i => A.struct[i] || A.obj[i] || A.ground[i] || an.encl[i] || s.b.struct[i] || s.b.obj[i] || s.b.ground[i];
  const free = (x, y) => x >= 0 && y >= 0 && x < N && y < N && !used(y * N + x), d = an.doors[0] || analyze(s.b).doors[0];
  let ox = N >> 1, oy = N - 4, fx = 0, fy = 1; if (d) { [ox, oy] = d.outT; fx = ox - d.i % N; fy = oy - ((d.i / N) | 0); }
  let sx = ox, sy = oy; for (let k = 0; k < 3 && free(sx + fx, sy + fy); k++) { sx += fx; sy += fy; }
  if (!free(sx, sy)) { let b = 99; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (free(x, y) && Math.hypot(x - ox, y - oy) < b) { b = Math.hypot(x - ox, y - oy); sx = x; sy = y; } }
  const spot = (away, gap) => { // near the door but beside the path, with room to walk round
    let best = [sx, sy], bc = 1e9;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!free(x, y) || (x === sx && y === sy)) continue; const dx = x - ox, dy = y - oy, side = Math.abs(dx * fy - dy * fx), out = dx * fx + dy * fy; let c = Math.abs(side - 2) * 1.2 + Math.abs(out - 1);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) if (x + a < 0 || y + b < 0 || x + a >= N || y + b >= N || !free(x + a, y + b)) c += 0.6;
      if (away && Math.hypot(x - away[0], y - away[1]) < gap) c += 20; if (c < bc) { bc = c; best = [x, y]; }
    }
    return best;
  };
  const p = spot(null), k = spot(p, 3.5), mid = q => ({ x: q[0] + 0.5, z: q[1] + 0.5 });
  return { x: sx + 0.5, z: sy + 0.5, yaw: Math.atan2(fx, fy), pile: mid(p), crate: mid(k) };
}
function siteUpstairs(c) { // floor 2 gets its own boards and furniture, near the top of the stairs and off the drawing's walls
  const s = state, L = c.L[1]; L.pile = L.crate = null; if (!c.deck) return; const at = s.b.obj.findIndex(o => o && o.t === 'stairs' && o.tail !== undefined); if (at < 0) return;
  const land = stairsInfo(s.b, at).landing; if (land < 0) return; const B = planOf(s)[1], lx = land % N, ly = (land / N) | 0, list = [];
  for (let i = 0; i < N * N; i++) if (c.deck[i] && i !== land && !B.struct[i] && !B.obj[i] && !s.b2.struct[i] && !s.b2.obj[i]) list.push(i);
  const far = (i, x, y) => Math.hypot(i % N - x, ((i / N) | 0) - y); list.sort((a, b) => far(a, lx, ly) - far(b, lx, ly)); if (!list.length) return;
  const way = new Set([land]), Q = [land], open = i => c.deck[i] && !isHole(s.b, i) && (!B.struct[i] || B.struct[i] === 'door') && (!B.obj[i] || B.obj[i].t === 'rug'); while (Q.length) { const i = Q.pop(), x = i % N; for (const [d, ok] of [[1, x < N - 1], [-1, x > 0], [N, i < N * (N - 1)], [-N, i >= N]]) if (ok && !way.has(i + d) && open(i + d)) { way.add(i + d); Q.push(i + d); } }
  const good = list.filter(i => way.has(i)); if (good.length > 1) list.splice(0, list.length, ...good); // never in a corner that the furniture will close off
  const p = list[0], q = list.find(i => far(i, p % N, (p / N) | 0) >= 2) ?? list[list.length - 1], mid = i => ({ x: i % N + 0.5, z: ((i / N) | 0) + 0.5 }); L.pile = mid(p); L.crate = mid(q); L.land = mid(land);
}
function enterSite() { // out onto the lot with a hammer; false where this browser cannot show it
  const s = state; if (!handsOn()) return false; const P = planOf(s), lay = siteLayout(s, P);
  s.preview = false; s.walk = null; s.stroke = null; s.sel = null; s.drag = null; s.planOpen = false; s.roofAsk = false; s.handAsk = false; s.crewOpen = false; FP.door = {}; fpHold(null);
  const c = { loose: [], looseRev: 0, men: [], built: [], nav: null, age: 0, hand: null, placed: null, L: [0, 1].map(lv => { const g = new THREE.Group(); g.position.y = lv * FLOOR_H; FP.scene.add(g); return { lv, g, marks: new THREE.Group(), pile: null, crate: null }; }), jobs: null, deck: null, key: '', stale: true,
    act: null, goal: null, target: null, swing: 0, cool: 0, hitAt: null, rm: null, page: 0, drop: 0, fly: null, chips: null, askRoof: 0, learn: s.mode === 'orders' && s.order === 0 && !store('nhaxinh.learned') ? 0 : -1 };
  s.tour = { x: lay.x, z: lay.z, yaw: lay.yaw, pitch: -0.12, dist: 0, phase: 0, moving: false, held: null, aim: null, use: null, eye: EYE, rest: null, reach: 0, lv: 0, y: 0, jy: 0, vy: 0, show: 0, craft: c };
  c.L[0].pile = lay.pile; c.L[0].crate = lay.crate; c.start = lay; c.L.forEach(L => { L.g.add(L.marks); L.pileM = pileModel(); L.crateM = crateModel(); L.g.add(L.pileM, L.crateM); });
  c.ghost = new THREE.Mesh(FP.pill, FP.aimMat); c.ghost.visible = false; FP.scene.add(c.ghost);
  c.beacon = beaconModel(); FP.scene.add(c.beacon); hammerModel(); FP.hammer.visible = true;
  fpBuild(s.b, s.b2); const q = s.spot, t = s.tour; // back where you stood, if that spot is still clear
  if (q && (q.lv === 0 || c.deck) && !fpBlocked(q.x, q.z, q.lv)) { t.x = q.x; t.z = q.z; t.yaw = q.yaw; t.lv = q.lv; t.y = q.lv * FLOOR_H; }
  if (s.mode === 'home') { const [a, b] = plotEdge(), g = c.fence = new THREE.Group(), n = b - a; for (const [x, z] of [[a, a], [b, a], [a, b], [b, b]]) pillAt(g, '#fffaf2', 0.12, 0.7, 0.12, clamp(x, 0.08, N - 0.08), 0.33, clamp(z, 0.08, N - 0.08)); for (const q of [a, b]) { const e = clamp(q, 0.08, N - 0.08); pillAt(g, SITE_COL.gold, n, 0.03, 0.05, a + n / 2, 0.05, e); pillAt(g, SITE_COL.gold, 0.05, 0.03, n, e, 0.05, a + n / 2); } FP.scene.add(g); }
  craftUpdate(0, t); return true;
}
function leaveSite() { // the hands are emptied; what was not hammered in yet was never paid for
  const s = state, t = s.tour, c = t && t.craft; if (!c) return; if (c.fly) flyLand(c); if (t.rest) { t.x = t.rest.from.x; t.z = t.rest.from.z; }
  s.spot = { x: t.x, z: t.z, yaw: t.yaw, lv: t.lv }; c.L.forEach(L => { clearMarks(L); FP.scene.remove(L.g); }); [c.ghost, c.beacon, c.fence, c.placed && c.placed.mesh, c.chips, ...c.loose.map(q => q.mesh), ...c.men.map(m => m.body.g)].forEach(m => m && FP.scene.remove(m));
  FP.hammer.visible = false; fpHold(null); s.tour = null; unlock();
}
const unlock = () => { if (document.pointerLockElement && document.exitPointerLock) { FP.unlocking = true; document.exitPointerLock(); } };
function openLot() { // a job has just been taken, or a saved one opened: orders start on the lot, the others at the drafting table
  const s = state; if (!handsOn()) return; const P = s.mode === 'orders' ? null : planOf(s);
  if (!P || (!s.drawFirst && (hasUpper(P[0]) || hasUpper(P[1])))) enterSite(); else openDraft();
}

// ---- The drafting table: the view from above edits the drawing instead of the house ------------------------------------
function openDraft() {
  const s = state; if (s.drawing) return; leaveSite(); const P = planOf(s); s.built = [s.b, s.b2]; s.b = P[0]; s.b2 = P[1]; s.drawing = true; s.lvl = 0; s.undo = []; s.tool = 'wall'; s.preview = false; s.lift = 0; s.ck = null;
}
function closeDraft() { // the drawing is done: the house comes back to the boards
  const s = state; if (!s.drawing) return; if (s.tour) endTour(); s.plan = [s.b, s.b2]; [s.b, s.b2] = s.built; s.built = null; s.drawing = false; s.drawFirst = false; s.undo = []; s.stroke = null; s.sel = null; s.drag = null; s.preview = false; s.ck = null;
}
function draftDone() { // out to the lot with the drawing under your arm
  const s = state; if (!hasUpper(s.b) && !hasUpper(s.b2)) { toast('Vẽ vài bức tường trước đã nhé'); sfx.err(); return; }
  const shut = hasUpper(s.b2) && stairsAt() && !walkable(0); closeDraft(); enterSite(); toast(shut ? 'Lối tới cầu thang trong bản vẽ đang bị chắn, xem lại nhé' : 'Bản vẽ xong rồi, ra xây thôi!'); if (shut) state.msgT = 5;
}

// ---- Soft tools and materials -----------------------------------------------------------------------------------------
function kitInit() { // shared shapes and paints of the lot, made once
  if (FP.pill) return; FP.pill = W3.TOUR.pill(); FP.slab = W3.TOUR.pill(0.09); // the slab keeps its corners when it is stretched
  const clear = (col, op) => new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: op, depthWrite: false, fog: false });
  FP.todoMat = clear(SITE_COL.todo, 0.42); FP.softMat = clear(SITE_COL.todo, 0.3); FP.aimMat = clear(SITE_COL.aim, 0.5); FP.edgeMat = clear(SITE_COL.gold, 0.9); FP.pillarMat = clear(SITE_COL.gold, 0.28);
  FP.goldMat = new THREE.MeshBasicMaterial({ color: SITE_COL.gold, fog: false, depthTest: false, transparent: true, opacity: 0.95 });
}
const softBox = (w, h, d) => { const k = [w, h, d].join(), G = FP.soft3 || (FP.soft3 = {}); return G[k] || (G[k] = W3.TOUR.board(w, h, d, Math.min(w, h, d) * 0.42)); }; // evenly rounded, whatever its shape
const pillAt = (g, col, w, h, d, x, y, z, ry = 0) => { const m = new THREE.Mesh(softBox(w, h, d), typeof col === 'string' ? fpMat(col) : col); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); return m; };
function pileModel() { // boards, floor tiles and a door frame on two rounded beams
  const g = new THREE.Group(); for (const x of [-0.4, 0.4]) pillAt(g, '#8f6b49', 0.14, 0.12, 0.72, x, 0.06, 0);
  for (let k = 0; k < 6; k++) pillAt(g, k % 2 ? HAUL.wall.alt : HAUL.wall.col, 1.25, 0.1, 0.24, (k % 3 - 1) * 0.02, 0.17 + ((k / 2) | 0) * 0.1, (k % 2 ? 0.14 : -0.14), ((k * 7) % 5 - 2) * 0.012);
  for (let k = 0; k < 3; k++) pillAt(g, k % 2 ? HAUL.floor.alt : HAUL.floor.col, 0.46, 0.07, 0.46, -0.24 + k * 0.01, 0.5 + k * 0.07, 0, k * 0.09);
  return g;
}
function crateModel() { // an open box of furniture with a lamp and a plant peeping out
  const g = new THREE.Group(); pillAt(g, '#c98f5e', 0.98, 0.5, 0.74, 0, 0.27, 0); for (const y of [0.14, 0.4]) pillAt(g, '#e6bd8b', 1.04, 0.1, 0.8, 0, y, 0); pillAt(g, '#8f6b49', 0.84, 0.05, 0.6, 0, 0.515, 0);
  pillAt(g, '#f0a48c', 0.4, 0.3, 0.3, -0.22, 0.6, 0.06, 0.3); for (const [t, x, k] of [['plant', 0.22, 0.55], ['lamp', 0.02, 0.5]]) { const p = fpPiece(t, false); p.scale.setScalar(k); p.position.set(x, 0.42, -0.12); g.add(p); }
  return g;
}
function hammerModel() { // in the left hand: a round handle and a soft, heavy head
  if (FP.hammer) return; const h = new THREE.Group(); let ro = 1500;
  const mk = (w, hh, d, x, y, z, col) => { const m = new THREE.Mesh(softBox(w, hh, d), new THREE.MeshLambertMaterial({ color: col, depthTest: false })); m.position.set(x, y, z); m.renderOrder = ro++; h.add(m); };
  mk(0.045, 0.045, 0.46, 0, 0, -0.78, '#c98f5e'); mk(0.055, 0.055, 0.14, 0, 0, -0.64, '#e5805d'); mk(0.2, 0.1, 0.1, 0, 0, -1.0, '#7d8894'); mk(0.06, 0.12, 0.12, -0.09, 0, -1.0, '#929daa'); FP.armL.add(h); FP.hammer = h;
}
function beaconModel() { // a round arrow that hops over the next place to go
  const g = new THREE.Group(), cone = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.3, 18), FP.goldMat), ball = new THREE.Mesh(new THREE.SphereGeometry(0.12, 16, 12), FP.goldMat); cone.rotation.x = Math.PI; ball.position.y = 0.2; g.add(cone, ball); g.traverse(m => { m.renderOrder = 900; }); return g;
}
function siteHold(c) { // shows what is in the right hand
  const h = c.hand; fpHold(null); if (!h) return; if (h.k === 'obj') { fpHold(h.t); return; }
  const mk = (w, hh, d, x, y, z, col, rz = 0) => { const m = new THREE.Mesh(softBox(w, hh, d), new THREE.MeshLambertMaterial({ color: col, depthTest: false })); m.position.set(x, y, z); m.rotation.set(0.2, 0.12, rz); m.renderOrder = 2000 + FP.carry.children.length; FP.carry.add(m); };
  if (h.k === 'paint') { mk(0.035, 0.26, 0.035, 0.05, -0.06, 0, '#c98f5e'); mk(0.02, 0.02, 0.1, 0.05, 0.09, -0.05, '#7d8894'); mk(0.3, 0.09, 0.09, 0.05, 0.1, -0.12, state.paintCol || '#fffaf2'); return; }
  const H = HAUL[h.k]; for (let k = 0; k < Math.min(h.n, 5); k++) { if (h.k === 'floor') mk(0.34, 0.045, 0.34, 0.1, -0.13 + k * 0.045, 0, k % 2 ? H.alt : H.col); else if (h.k === 'wall') mk(0.2, 0.05, 0.62, 0.1 + (k % 2) * 0.02, -0.12 + k * 0.05, 0, k % 2 ? H.alt : H.col); else mk(0.26, 0.5, 0.05, 0.05 + k * 0.06, 0, -k * 0.03, k % 2 ? H.alt : H.col); }
}

// ---- What shows on the lot: blue for what is still to build, a glowing edge upstairs ---------------------------------------
function clearMarks(L) { L.marks.children.forEach(m => m.isInstancedMesh && m.dispose()); L.marks.clear(); }
const joins = (B, i) => { const x = i % N, w = j => !!B.struct[j]; return [x < N - 1 && w(i + 1), x > 0 && w(i - 1), i < N * (N - 1) && w(i + N), i >= N && w(i - N)]; }; // E W S N
const alongX = (B, i) => { const [e, w, q, n] = joins(B, i); return e || w || !(q || n); };
function siteMarks(c) {
  c.stale = false; const s = state, P = planOf(s); siteUpstairs(c);
  c.L.forEach((L, lv) => {
    clearMarks(L); const J = c.jobs[lv], add = [], edge = [], M = new THREE.Matrix4(), many = (list, mat) => { if (!list.length) return; const m = new THREE.InstancedMesh(FP.slab, mat, list.length); list.forEach(([w, h, d, x, y, z], k) => { M.makeScale(w, h, d); M.setPosition(x, y, z); m.setMatrixAt(k, M); }); m.frustumCulled = false; L.marks.add(m); };
    const mid = i => [i % N + 0.5, ((i / N) | 0) + 0.5];
    J.floor.forEach((_, i) => { const [x, z] = mid(i); add.push([0.9, 0.04, 0.9, x, 0.035, z]); });
    J.wall.forEach((_, i) => { const [x, z] = mid(i), [e, w, q, n] = joins(P[lv], i); add.push([(e ? 0.5 : 0.13) + (w ? 0.5 : 0.13) - 0.04, 0.3, 0.26, x + ((e ? 0.5 : 0.13) - (w ? 0.5 : 0.13)) / 2, 0.16, z]); if (q || n) add.push([0.26, 0.3, (q ? 0.5 : 0.13) + (n ? 0.5 : 0.13) - 0.04, x, 0.16, z + ((q ? 0.5 : 0.13) - (n ? 0.5 : 0.13)) / 2]); });
    J.open.forEach((ty, i) => { const [x, z] = mid(i), ax = alongX(P[lv], i), top = ty === 'door' ? 2.1 : 2.2, on = (l, h, o, y) => add.push(ax ? [l, h, 0.16, x + o, y, z] : [0.16, h, l, x, y, z + o]); on(0.12, top, -0.42, top / 2); on(0.12, top, 0.42, top / 2); on(0.9, 0.12, 0, top); if (ty !== 'door') on(0.9, 0.12, 0, ty === 'window' ? 1 : 0.35); });
    many(add, FP.todoMat);
    J.obj.forEach((o, i) => { const [x, z] = mid(i), q = o.tail < 0 ? [x, z] : mid(o.tail), m = new THREE.Mesh(W3.baked(o.t, false).o, FP.softMat); m.position.set((x + q[0]) / 2, 0.03, (z + q[1]) / 2); m.rotation.y = -o.r * Math.PI / 2; L.marks.add(m); });
    if (lv && c.deck && !siteRoofed(c)) for (let i = 0; i < N * N; i++) { if (!c.deck[i] || s.b2.struct[i]) continue; const [x, z] = mid(i); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => { const X = i % N + a, Y = ((i / N) | 0) + b; if (X >= 0 && Y >= 0 && X < N && Y < N && (c.deck[Y * N + X] || isHole(s.b, Y * N + X))) return; edge.push([a ? 0.09 : 1.04, 0.07, a ? 1.04 : 0.09, x + a * 0.47, 0.06, z + b * 0.47]); }); }
    many(edge, FP.edgeMat);
    for (const [m, at] of [[L.pileM, L.pile], [L.crateM, L.crate]]) { m.visible = !!at; if (at) m.position.set(at.x, 0, at.z); }
  });
  if (!c.pillar) { c.pillar = new THREE.Mesh(FP.pill, FP.pillarMat); c.L[0].g.add(c.pillar); }
}

// ---- What the big button would do now --------------------------------------------------------------------------------------
function inFront(t, i, near) { // how good a tile is as the next target, lower is better; null when it is out of reach or behind you
  const dx = i % N + 0.5 - t.x, dz = ((i / N) | 0) + 0.5 - t.z, d = Math.hypot(dx, dz); if (d > SITE_REACH || d < near) return null; if (d < 0.75) return d + 0.6;
  const cs = (dx * -Math.sin(t.yaw) + dz * -Math.cos(t.yaw)) / d; return cs < 0.3 ? null : d + (1 - cs) * 2.4;
}
function aimedTile(t) { // the tile of the floor under the crosshair, or -1
  const fy = Math.sin(t.pitch), k = Math.cos(t.pitch); if (fy > -0.05) return -1; const d = (t.y + t.eye - t.lv * FLOOR_H) / -fy; if (d * k > 4) return -1;
  const x = Math.floor(t.x - Math.sin(t.yaw) * k * d), y = Math.floor(t.z - Math.cos(t.yaw) * k * d); return x < 0 || y < 0 || x >= N || y >= N ? -1 : y * N + x;
}
const isMark = (lv, i) => { const m = state.mark; return !!m && m.lv === lv && m.i === i; };
function bestOf(t, jobs, near, ok) { // the nearest job in front of you; one you look straight at, or chose on the drawing, comes first
  let best = null, bs = 1e9; const eye = aimedTile(t);
  jobs.forEach((v, i) => { if (ok && !ok(v, i)) return; let q = inFront(t, i, near); if (q === null) return; if (i === eye) q -= 1.6; if (isMark(t.lv, i)) q -= 3; if (q < bs) { bs = q; best = { i, v }; } }); return best;
}
const laid = (s, lv, i) => { const P = planOf(s)[lv], S = lv ? s.b2 : s.b, o = P.obj[i]; return [i, o && o.tail !== undefined ? o.tail : i].every(k => !P.ground[k] || S.ground[k]); }; // its floor is down
const holds = (c, lv, i) => !lv || !!(c.deck && c.deck[i]); // floor 2 needs the ground floor under it
function fits(c, lv, i, ty, r, feet = -1) { // whether a piece the drawing does not ask for may stand with its first tile on i, turned r
  if (i < 0) return null; const s = state, S = lv ? s.b2 : s.b, J = c.jobs[lv], st = footStep(ty, r), x = i % N, y = (i / N) | 0; if (st && (x + st[0] >= N || y + st[1] >= N)) return null; const j = st ? i + st[0] + st[1] * N : -1, T = j >= 0 ? [i, j] : [i];
  if (ty === 'stairs' && (lv || stairsAt() || T.some(k => s.b2.ground[k] || s.b2.struct[k] || s.b2.obj[k]))) return null;
  for (const k of T) if (!inPlot(k) || c.loose.some(q => q.lv === lv && q.i === k) || S.struct[k] || S.obj[k] || k === feet || !holds(c, lv, k) || J.wall.has(k) || J.open.has(k) || [...J.obj].some(([a, o]) => a === k || o.tail === k)) return null;
  return { i, v: { t: ty, r, tail: j }, extra: true };
}
const back = r => [-N, 1, N, -1][r]; // the tile behind a piece, by its turn
function goodTurn(c, lv, i, ty, feet) { // the turn that puts its back to a wall
  const S = lv ? state.b2 : state.b; let any = null; for (const r of [0, 1, 3, 2]) { const q = fits(c, lv, i, ty, r, feet); if (!q) continue; if (S.struct[i + back(r)] && S.struct[i + back(r)] !== 'door') return { ...q, wall: true }; any = any || q; } return any;
}
function walkable(lv, more = []) { // how many tiles of a floor you can still walk to, with more pieces standing on it
  const s = state, S = lv ? s.b2 : s.b, st = stairsAt(), P = s.drawing ? S : planOf(s)[lv], solid = i => (S.struct[i] && S.struct[i] !== 'door') || (S.obj[i] && S.obj[i].t !== 'rug') || (P.obj[i] && P.obj[i].t !== 'rug') || more.includes(i) || (lv && isHole(s.b, i)), from = lv ? st ? st.landing : -1 : 0, seen = new Set([from]), Q = [from]; if (from < 0) return 0;
  while (Q.length) { const i = Q.pop(), x = i % N; for (const [d, ok] of [[1, x < N - 1], [-1, x > 0], [N, i < N * (N - 1)], [-N, i >= N]]) if (ok && !seen.has(i + d) && !solid(i + d)) { seen.add(i + d); Q.push(i + d); } } return st && !lv && !seen.has(st.bot + (st.bot - st.top)) ? 0 : seen.size;
}
function ownSpot(c, lv, ty) { // a good place for a piece the client asks for on top of the drawing: in a finished room, against a wall, out of the doorways
  const S = lv ? state.b2 : state.b, key = [c.key, lv, ty].join('/'); if (c.ownKey === key) return c.own; c.ownKey = key; const an = analyze(S), door = k => k >= 0 && [1, -1, N, -N].some(d => S.struct[k + d] === 'door'); let best = null, bs = 1e9; const room = walkable(lv);
  for (let i = 0; i < N * N; i++) { if (!an.encl[i] || !S.ground[i]) continue; const q = goodTurn(c, lv, i, ty); if (!q || (q.v.tail >= 0 && !an.encl[q.v.tail])) continue; const v = (q.wall ? 0 : 4) + (door(i) || door(q.v.tail) ? 6 : 0) + i * 0.001, T = q.v.tail >= 0 ? [i, q.v.tail] : [i]; if (v < bs && (ty === 'rug' || walkable(lv, T) >= room - T.length)) { bs = v; best = q; } } return (c.own = best);
}
const siteRoom = (c, ty) => !!(ownSpot(c, 0, ty) || ownSpot(c, 1, ty)); // the client only asks for what the house has room for
const ownNear = (c, t, h) => { const o = h.turned ? null : ownSpot(c, t.lv, h.t); return o && inFront(t, o.i, 0) !== null ? o : null; };
function freeSpot(c, t, h) { // the tile under the crosshair, else the place picked out for it, else one straight ahead
  const feet = Math.floor(t.z) * N + Math.floor(t.x), at = i => i < 0 ? null : h.turned ? fits(c, t.lv, i, h.t, h.r, feet) : goodTurn(c, t.lv, i, h.t, feet), eye = at(aimedTile(t)); if (eye) return eye;
  const own = ownNear(c, t, h); if (own) return own;
  for (const d of [1.4, 2, 2.6]) { const x = Math.floor(t.x - Math.sin(t.yaw) * d), y = Math.floor(t.z - Math.cos(t.yaw) * d), q = x >= 0 && y >= 0 && x < N && y < N ? at(y * N + x) : null; if (q) return q; } return null;
}
function crateList(c) { // the furniture box: the client's extra wish, what the drawing needs, a paint roller, then the rest
  const s = state, L = [], put = (t, n, tag) => { if (!L.some(q => q.t === t)) L.push({ t, n, tag }); }, w = s.wish, need = {};
  if (w && w.st === 'open') put(w.t, 1, 'khách nhờ'); for (const lv of [state.tour.lv, 1 - state.tour.lv]) c.jobs[lv].obj.forEach(o => { need[o.t] = (need[o.t] || 0) + 1; });
  if (need.stairs) put('stairs', need.stairs); for (const t in need) put(t, need[t]); const coats = paintNeed(c); if (coats) put('paint', coats); 
  if (!coats) L.push({ t: 'paint', n: 0 }); FURNITURE.concat('stairs').forEach(t => put(t, 0)); return L;
}
function paintNeed(c) { // wall faces still to paint: those drawn, or as many as the client wants
  const s = state, n = c.jobs[0].paint.size + c.jobs[1].paint.size, want = !noClient(s) && jobAt(s.order).need.paint || 0; return n || Math.max(0, want - paintCount(s.b) - paintCount(s.b2));
}
function nextJob(c, lv) { // what to fetch next for this floor: from the pile or the box
  const J = c.jobs[lv], m = state.mark, s = state; if (m && m.lv === lv) { for (const k of HAULS) if (J[k].has(m.i)) return { from: 'pile', k }; if (J.obj.has(m.i) && laid(s, lv, m.i)) return { from: 'crate', t: J.obj.get(m.i).t }; }
  if (s.wish && s.wish.st === 'open' && s.wish.left > 0) return { from: 'crate', t: s.wish.t };
  for (const k of HAULS) if (J[k].size) return { from: 'pile', k }; const o = [...J.obj.values()]; if (o.length) return { from: 'crate', t: (o.find(q => q.t === 'stairs') || o[0]).t }; return null;
}
function siteNext(c, lv) { // the same for the whole house, painting last
  const a = nextJob(c, lv); if (a) return { ...a, lv }; const b = nextJob(c, 1 - lv); if (b) return { ...b, lv: 1 - lv }; return paintNeed(c) ? { from: 'crate', t: 'paint', lv } : null;
}
const stairsAt = () => { const s = state, i = s.b.obj.findIndex(o => o && o.t === 'stairs' && o.tail !== undefined); return i < 0 ? null : { i, ...stairsInfo(s.b, i) }; };
const useName = u => u.kind === 'lamp' ? (u.it.on === false ? 'Bật đèn' : 'Tắt đèn') : u.kind === 'lie' ? 'Nằm nghỉ' : u.kind === 'sit' ? 'Ngồi nghỉ' : u.kind === 'toggle' ? (u.it.t === 'toilet' ? 'Xả nước' : STORE[u.it.t] ? (u.it.on ? 'Đóng lại' : 'Mở ra') : u.it.on ? 'Tắt' : 'Bật') : 'Dùng';
const spare = (c, t, k) => { const here = c.jobs[t.lv][k].size; return !here && (!c.jobs[1 - t.lv][k].size || (c.loose.length > 0 && !stairsAt())); }; // boards in hand that the workers left no place for
function looseNear(c, t) { let b = null, bs = 1e9; for (const p of c.loose) { if (p.lv !== t.lv) continue; const q = inFront(t, p.i, 0); if (q !== null && q < bs) { bs = q; b = p; } } return b; } // a board a worker has set, in front of you
function siteAct(c, t) { // { k, label, sub }: the one thing the big button does here
  const h = c.hand, s = state, L = c.L[t.lv], near = p => p ? Math.hypot(t.x - p.x, t.z - p.z) : 99, dp = near(L.pile), dk = near(L.crate); c.nearPile = dp < SITE_NEAR && dp <= dk; c.nearCrate = dk < SITE_NEAR && dk < dp; c.target = null;
  if (t.rest) return { k: 'use', label: 'Đứng dậy' }; if (c.fly) return null;
  const p = c.placed; if (p && p.lv === t.lv && Math.hypot(p.x - t.x, p.z - t.z) < SITE_REACH + 0.4) return { k: 'hit', label: 'Đóng búa', sub: `${p.hits}/${HAUL[p.k].hits}` };
  const lay = p ? null : looseNear(c, t), strike = lay && { k: 'hit', label: 'Đóng búa', sub: `${lay.hits}/${HAUL[lay.k].hits}`, p: lay };
  if (h && HAUL[h.k]) {
    const q = p ? null : bestOf(t, c.jobs[t.lv][h.k], h.k === 'floor' ? 0 : 0.62, (v, i) => holds(c, t.lv, i)); if (q) { c.target = q; return { k: 'place', label: 'Đặt', sub: h.k === 'open' ? PIECE[q.v].name.toLowerCase() : HAUL[h.k].name }; }
    const n = c.jobs[t.lv][h.k].size; if (!c.nearPile || (n && h.n >= Math.min(tune.carry, n))) return lay && !working(s, 'hammer') ? strike : null; // the hands are full enough: off you go
  }
  if (lay && !h && !working(s, 'hammer')) return strike;
  if (h && h.k === 'obj') {
    const own = o => o.t === h.t, any = [...c.jobs[0].obj.values(), ...c.jobs[1].obj.values()].some(own), wished = s.wish && s.wish.st === 'open' && s.wish.t === h.t, q = bestOf(t, c.jobs[t.lv].obj, 0, (o, i) => own(o) && holds(c, t.lv, i) && laid(s, t.lv, i)) || (any && !wished ? null : c.nearCrate ? ownNear(c, t, h) : freeSpot(c, t, h));
    if (q) { c.target = q; return { k: 'put', label: 'Đặt', sub: nameOf(h.t) }; } return c.nearCrate ? { k: 'back', label: 'Cất lại', sub: nameOf(h.t) } : null;
  }
  if (h && h.k === 'paint' && t.use && t.use.kind === 'paint') return { k: 'paint', label: s.paintCol ? 'Sơn' : 'Gỡ sơn', sub: 'cả bức tường' };
  if (c.nearPile) { const J = c.jobs[t.lv], n = nextJob(c, t.lv), k = n && n.k || HAULS.find(q => J[q].size) || HAULS.find(q => hasJob(c, q)); if (k && !(h && h.k === k && h.n >= tune.carry)) return { k: 'take', label: 'Lấy', sub: HAUL[k].name, haul: k }; }
  if (c.nearCrate) { const L2 = crateList(c), n = nextJob(c, t.lv), ready = v => v.t === 'paint' ? !siteLeft(c) : !!v.tag || [0, 1].some(lv => [...c.jobs[lv].obj].some(([i, o]) => o.t === v.t && laid(s, lv, i))), q = n && n.t ? L2.find(v => v.t === n.t) : L2.find(v => v.n && ready(v)); if (q && q.n && !(h && h.k === q.t)) return { k: 'take', label: 'Lấy', sub: q.t === 'paint' ? 'cọ sơn' : nameOf(q.t), t: q.t }; }
  if (lay && !h) return strike; if (!h && t.use && t.use.kind !== 'paint') return { k: 'use', label: useName(t.use) }; return null;
}
const ONTO = { floor: 'lát sàn', wall: 'dựng tường', open: 'lắp cửa' };
function siteGoal(c, t) { // where the arrow points and the one line that says what to do: { x, z, lv, h, say }
  const s = state, h = c.hand, S = lv => c.L[lv], go = (p, high, say) => ({ x: p.x, z: p.z, lv: t.lv, h: high, say }), mid = i => ({ x: i % N + 0.5, z: ((i / N) | 0) + 0.5 });
  const cross = say => { const st = stairsAt(); if (!st) return null; const m = mid(t.lv ? st.landing : st.bot); return { ...go(m, 1.5, say || (t.lv ? 'Xuống cầu thang, tầng 1 còn việc' : 'Lên cầu thang, xây tiếp tầng 2')), stairs: true }; };
  const own = working(s, 'hammer'), toLoose = () => { const here = c.loose.filter(p => p.lv === t.lv).sort((a, b) => Math.hypot(a.x - t.x, a.z - t.z) - Math.hypot(b.x - t.x, b.z - t.z))[0]; return here ? go(here, here.k === 'floor' ? 0.7 : 2.8, 'Ván thợ đã đặt, giữ nút để đóng búa') : cross('Ván thợ đã đặt ở tầng kia, sang đóng búa'); };
  if (c.placed) { const p = c.placed; return p.lv === t.lv ? go(p, p.k === 'floor' ? 0.7 : 2.8, 'Giữ nút để đóng búa') : cross('Còn miếng ván chưa đóng ở tầng kia'); }
  const nearest = (J, ok) => { let b = null, bd = 1e9; J.forEach((v, i) => { if (ok && !ok(v, i)) return; const m = mid(i), d = Math.hypot(m.x - t.x, m.z - t.z) - (isMark(t.lv, i) ? 50 : 0); if (d < bd) { bd = d; b = m; } }); return b; };
  if (h && HAUL[h.k]) { const m = nearest(c.jobs[t.lv][h.k], (v, i) => holds(c, t.lv, i)); if (m) return go(m, h.k === 'floor' ? 0.7 : 1.1, `Đem ${HAUL[h.k].name} tới chỗ xanh để ${ONTO[h.k]}`); if (c.loose.length && !own && ![...c.jobs[1 - t.lv][h.k].keys()].some(i => holds(c, 1 - t.lv, i))) return toLoose(); return cross(`Đem ${HAUL[h.k].name} sang tầng kia`); }
  if (h && h.k === 'obj') { const own = o => o.t === h.t, m = nearest(c.jobs[t.lv].obj, (o, i) => own(o) && laid(s, t.lv, i)); if (m) return go(m, 1.4, `Đem ${nameOf(h.t)} tới chỗ xanh rồi đặt xuống`); if ([...c.jobs[1 - t.lv].obj.values()].some(own)) return cross(); if ([...c.jobs[t.lv].obj.values()].some(own)) return { say: `Chỗ đặt ${nameOf(h.t)} chưa có sàn. Cất đi, lát sàn trước đã` }; const o = ownSpot(c, t.lv, h.t); if (o) return go(mid(o.i), 1.4, `Đem ${nameOf(h.t)} vào nhà rồi đặt xuống`); if (analyze(t.lv ? s.b : s.b2).rooms) return cross(`Đem ${nameOf(h.t)} sang tầng kia`); return { say: `Nhìn xuống chỗ trống trong phòng để đặt ${nameOf(h.t)}` }; }
  if (h && h.k === 'paint' && paintNeed(c)) return { say: `Nhìn vào tường rồi sơn, còn ${paintNeed(c)} mặt` };
  const next = siteNext(c, t.lv);
  if (c.loose.length && (!own || !next)) return own ? { say: 'Thợ đang đóng nốt mấy tấm ván cuối' } : toLoose();
  if (s.mode === 'home' && next && !afford(next.from === 'crate' ? unit(next.t) : next.k === 'open' ? Math.min(...[...c.jobs[next.lv].open.values()].map(unit)) : unit(next.k))) return { say: 'Ví hết tiền mua vật liệu. Đi làm đơn kiếm thêm rồi về xây tiếp nhé' };
  const n = next;
  if (!n) { const stuck = siteStuck(c), [k] = c.jobs[t.lv].stuck; if (k !== undefined) return go(mid(k), 1.4, `Còn ${stuck} chỗ bị vướng đồ khác, nhìn vào đó rồi bấm Gỡ`); return { say: stuck ? `Còn ${stuck} chỗ bị vướng đồ khác, gỡ ra rồi xây tiếp` : s.roofAsk || !s.roof ? '' : noClient(s) ? 'Xây xong bản vẽ rồi! Về bàn vẽ để vẽ thêm' : 'Xong hết rồi, nộp nhà cho khách nhé!', done: true }; }
  if (n.lv !== t.lv) { const q = cross(); return q || { say: 'Lên tầng 2 cần có cầu thang, vẽ thêm ở bàn vẽ nhé' }; }
  if (n.from === 'pile') return S(t.lv).pile ? go(S(t.lv).pile, 1.2, `Lấy ${HAUL[n.k].name} ở đống ván`) : null;
  return S(t.lv).crate ? go(S(t.lv).crate, 1.4, n.t === 'paint' ? 'Lấy cọ sơn ở thùng đồ' : n.t === 'stairs' ? 'Lấy cầu thang ở thùng đồ để lên tầng 2' : `${s.wish && s.wish.st === 'open' && s.wish.t === n.t ? 'Khách nhờ: lấy' : 'Lấy'} ${nameOf(n.t)} ở thùng đồ`) : null;
}
function boardShape(B, k, i, ty) { // size and height of a loose board before it is hammered in
  if (k === 'floor') return [0.96, 0.08, 0.96, 0.06]; const on = (l, h, d, y) => alongX(B, i) ? [l, h, d, y] : [d, h, l, y];
  return k === 'wall' ? on(1, WALL_H - 0.1, 0.24, WALL_H / 2) : ty === 'door' ? on(0.86, 2.05, 0.14, 1.03) : ty === 'window' ? on(0.9, 1.15, 0.2, 1.55) : on(0.9, 1.95, 0.2, 1.32);
}
function craftUpdate(dt, t) { // after you moved: jobs, target, button, arrow and everything that swings or flies
  const c = t.craft, s = state; siteFresh(c); if (c.stale) siteMarks(c);
  if (s.mark) { const J = c.jobs[s.mark.lv]; if (!['floor', 'wall', 'open', 'obj'].some(k => J[k].has(s.mark.i))) s.mark = null; }
  if (c.hand && HAUL[c.hand.k] && !hasJob(c, c.hand.k) && !c.placed) { c.hand = null; siteHold(c); }
  c.cool = Math.max(0, c.cool - dt);
  if (c.swing > 0) { const was = c.swing; c.swing = Math.max(0, c.swing - dt / SWING); if (was > 0.45 && c.swing <= 0.45 && c.hitAt) { const f = c.hitAt; c.hitAt = null; f(); siteFresh(c); if (c.stale) siteMarks(c); } }
  for (const p of c.placed ? [...c.loose, c.placed] : c.loose) { p.age += dt; const k = Math.min(1, p.age / 0.14), e = k * k * (3 - 2 * k); p.wob = Math.max(0, p.wob - dt); p.mesh.position.set(p.x + Math.sin(p.wob * 80) * p.wob * 0.14, p.y0 + p.sh[3] + (1 - e) * 0.5, p.z); p.mesh.scale.setScalar(0.7 + 0.3 * e); }
  if (c.fly) { const f = c.fly; f.u = Math.min(1, f.u + dt / f.dur); const e = f.u * f.u * (3 - 2 * f.u); f.mesh.position.copy(bez2(f.P0, f.P1, f.P2, e)); f.mesh.scale.setScalar(f.s0 + (1 - f.s0) * e); if (f.u >= 1) { flyLand(c); siteFresh(c); if (c.stale) siteMarks(c); } }
  if (c.chips) { const g = c.chips; g.t += dt; g.children.forEach(m => { m.position.addScaledVector(m.v, dt); m.v.y -= 9 * dt; m.rotation.z += 9 * dt; }); if (g.t > 0.45) { FP.scene.remove(g); c.chips = null; } }
  if (c.hand && !c.placed && !c.fly && (HAUL[c.hand.k] ? spare(c, t, c.hand.k) : c.hand.job && !asked(c, c.hand.t))) { toast(HAUL[c.hand.k] ? 'Thợ đặt hết chỗ rồi, cất ván đi' : `Đã có đủ ${nameOf(c.hand.t)}, cất món này đi`); c.hand = null; siteHold(c); }
  c.act = siteAct(c, t); c.goal = siteGoal(c, t); siteRemovable(c, t);
  const G = c.ghost, q = c.target; G.visible = !!q;
  if (q) {
    const y0 = t.lv * FLOOR_H; if (c.act.k === 'put') { const o = q.v, x = i => i % N + 0.5, z = i => ((i / N) | 0) + 0.5, j = o.tail < 0 ? q.i : o.tail; G.geometry = W3.baked(o.t, false).o; G.scale.setScalar(1.01); G.position.set((x(q.i) + x(j)) / 2, y0 + 0.03, (z(q.i) + z(j)) / 2); G.rotation.y = -o.r * Math.PI / 2; }
    else { const sh = boardShape(planOf(s)[t.lv], c.hand.k, q.i, q.v); G.geometry = FP.slab; G.rotation.y = 0; G.scale.set(sh[0], sh[1], sh[2]); G.position.set(q.i % N + 0.5, y0 + sh[3], ((q.i / N) | 0) + 0.5); }
  }
  const g = c.goal, B = c.beacon; B.visible = !!g && g.x !== undefined && !t.rest; if (B.visible) { const far = Math.hypot(g.x - t.x, g.z - t.z); B.visible = far > 1.7; B.scale.setScalar(clamp(far * 0.16, 0.5, 1.5)); B.position.set(g.x, g.lv * FLOOR_H + g.h + 0.35 + Math.abs(Math.sin(s.t * 3.2)) * 0.22, g.z); }
  c.L.forEach((L, lv) => { L.marks.visible = t.lv === lv && !t.show; L.g.visible = lv === 0 || !!c.deck; }); const m = s.mark; c.pillar.visible = !!m && m.lv === t.lv; if (m) { c.pillar.position.set(m.i % N + 0.5, m.lv * FLOOR_H + 1.6, ((m.i / N) | 0) + 0.5); c.pillar.scale.set(0.5, 3.2, 0.5); }
  if (c.askRoof > 0 && (c.askRoof -= dt) <= 0) { s.roofAsk = true; unlock(); sfx.done(); }
}

// ---- Doing it -------------------------------------------------------------------------------------------------------------------
function siteDo(t, press, hold) { // the big button: a press does anything, holding it goes on hammering and setting boards
  const c = t.craft, a = c.act, s = state; if (!a || c.swing > 0 || c.cool > 0 || !(press || (hold && (a.k === 'hit' || a.k === 'place')))) return;
  if (a.k === 'use') tourUse(); else if (a.k === 'take') siteTake(c, a.haul || a.t); else if (a.k === 'back') { c.hand = null; siteHold(c); sfx.tick(); }
  else if (a.k === 'paint') { const u = t.use, S = t.lv ? s.b2 : s.b, own = planOf(s)[t.lv].paint[u.tile + ':' + u.side], keep = s.paintCol; if (own) s.paintCol = own; t.reach = 1; c.cool = 0.3; if (paintWall(u.tile, u.side, null, S)) fpBuild(s.b, s.b2); s.paintCol = keep; }
  else if (a.k === 'place') sitePlace(c, t); else if (a.k === 'put') sitePut(c, t); else if (a.k === 'hit') { const p = a.p || c.placed; c.swing = 1; c.hitAt = () => siteHit(c, t, p); }
}
const asked = (c, t) => c.jobs.some(J => [...J.obj.values()].some(o => o.t === t)); // the drawing still waits for one of these
function siteTake(c, k) { // from the pile or the box into your hands
  const t = state.tour, J = c.jobs; if (HAUL[k]) { const n = J[t.lv][k].size || J[1 - t.lv][k].size; if (!n) { toast('Bản vẽ không cần thêm ' + HAUL[k].name); sfx.err(); return; } c.hand = { k, n: Math.min(tune.carry, n) }; }
  else if (k === 'paint') { c.hand = { k }; if (!state.paintCol) state.paintCol = PAINTS[1].col; } else c.hand = { k: 'obj', t: k, r: 0, job: asked(c, k) };
  siteHold(c); t.reach = 1; c.cool = 0.12; sfx.tick();
}
let boardId = 0;
function boardAt(c, k, ty, i, lv) { // a board stood in its place, not nailed down yet
  const sh = boardShape(planOf(state)[lv], k, i, ty), mesh = new THREE.Mesh(softBox(...sh.slice(0, 3)), fpMat(HAUL[k].col)); FP.scene.add(mesh);
  return { id: ++boardId, k, ty, i, lv, x: i % N + 0.5, z: ((i / N) | 0) + 0.5, y0: lv * FLOOR_H, sh, mesh, hits: 0, wob: 0, age: 0 };
}
function setLoose(c, p) { c.loose.push(p); c.looseRev++; }
function nailed(c, p) { // the last blow: the board is part of the house, and that is when it is paid for
  const s = state, S = p.lv ? s.b2 : s.b; FP.scene.remove(p.mesh); if (c.placed === p) c.placed = null; else { c.loose = c.loose.filter(q => q !== p); c.looseRev++; }
  if (p.k === 'floor') S.ground[p.i] = 1; else S.struct[p.i] = p.ty; S.rev++; if (isMark(p.lv, p.i)) s.mark = null; events.push({ type: 'place', tool: p.ty, x: p.i % N, y: (p.i / N) | 0, lv: p.lv });
}
function putPiece(c, lv, i, { t, r, tail }) { // a piece of furniture lands on its tiles
  const s = state, S = lv ? s.b2 : s.b; S.obj[i] = tail >= 0 ? { t, r, tail } : { t, r }; if (tail >= 0) S.obj[tail] = { t, r, head: i }; S.rev++; if (isMark(lv, i)) s.mark = null; events.push({ type: 'place', tool: t, x: i % N, y: (i / N) | 0, lv }); if (t === 'stairs' && c.deck) toast('Có cầu thang rồi, lên tầng 2 thôi');
}
function sitePlace(c, t) {
  const s = state, h = c.hand, q = c.target, S = t.lv ? s.b2 : s.b; if (!q) return;
  if (!afford(unit(q.v) - (h.k !== 'floor' && S.struct[q.i] ? unit(S.struct[q.i]) : 0))) { toast('Không đủ ngân sách'); sfx.err(); c.cool = 0.6; return; }
  const p = boardAt(c, h.k, q.v, q.i, t.lv); if (working(s, 'hammer')) setLoose(c, p); else c.placed = p; // with a hammerer about you just go on setting boards
  if (--h.n <= 0) c.hand = null; siteHold(c); t.reach = 1; c.cool = 0.16; tone(300, 0.05, 'triangle', 0.16);
}
function woodChips(c, p) { // a few crumbs jump out under the hammer
  if (c.chips) FP.scene.remove(c.chips); const g = c.chips = new THREE.Group(); g.t = 0; for (let k = 0; k < 6; k++) { const m = pillAt(g, k % 2 ? '#f3d2a4' : '#d6a874', 0.07, 0.03, 0.05, p.x, p.y0 + (p.k === 'floor' ? 0.12 : 1.2), p.z), a = k * 1.05 + p.hits; m.v = new THREE.Vector3(Math.cos(a) * 1.3, 1.6 + (k % 3) * 0.5, Math.sin(a) * 1.3); } FP.scene.add(g);
}
function siteHit(c, t, p) { // your hammer lands
  const s = state; if (!p || (p !== c.placed && !c.loose.includes(p))) return; p.hits++; p.wob = 0.14; tone(150 + p.hits * 50, 0.07, 'square', 0.18); noise(0.06, 0.16, 1800); woodChips(c, p); if (p.hits < HAUL[p.k].hits) return;
  nailed(c, p); fpBuild(s.b, s.b2); clearFeet(t, p); sfx.place(); siteMile(c, p);
}
function clearFeet(t, p) { // nobody gets walled in: step back from the new piece to the nearest clear spot
  if (!fpBlocked(t.x, t.z, t.lv)) return; for (let r = 0.1; r < 1.8; r += 0.1) for (let k = 0; k < 16; k++) { const a = Math.atan2(t.z - p.z, t.x - p.x) + ((k & 1) ? 1 : -1) * ((k + 1) >> 1) * Math.PI / 8, x = t.x + Math.cos(a) * r, z = t.z + Math.sin(a) * r; if (!fpBlocked(x, z, t.lv)) { t.x = x; t.z = z; return; } }
}
function siteMile(c, p) { // what a finished piece leads to: a word when a kind is done, the way up, the roof
  siteFresh(c); const s = state, J = c.jobs[p.lv], O = c.jobs[1 - p.lv];
  if (!shellLeft(c)) { if (!s.roof && (analyze(s.b).anyRooms || analyze(s.b2).anyRooms)) { c.askRoof = 0.5; toast('Xong phần khung! Giờ chọn mái cho căn nhà'); } return; }
  if (J.shell && !J[p.k].size && !J.loose[p.k]) { toast({ floor: 'Đã lát xong sàn', wall: 'Đã dựng xong tường', open: 'Đã lắp xong cửa' }[p.k]); sfx.tick(); }
  else if (!J.shell && !p.lv && O.shell) { toast(stairsAt() ? 'Tầng 1 xong khung. Lên cầu thang xây tầng 2 nhé' : 'Lắp cầu thang để lên tầng 2'); s.msgT = 4; sfx.done(); }
}
function sitePut(c, t) { // the piece flies from your hands to its spot
  const s = state, h = c.hand, q = c.target; if (!afford(unit(h.t))) { toast('Không đủ ngân sách cho ' + nameOf(h.t)); sfx.err(); return; }
  const j = q.v.tail < 0 ? q.i : q.v.tail, y0 = t.lv * FLOOR_H, mesh = fpPiece(h.t); mesh.rotation.y = -q.v.r * Math.PI / 2; FP.scene.add(mesh); FP.cam.updateMatrixWorld(true);
  const P0 = FP.carry.getWorldPosition(new THREE.Vector3()), P2 = new THREE.Vector3((q.i % N + j % N) / 2 + 0.5, y0, (((q.i / N) | 0) + ((j / N) | 0)) / 2 + 0.5), P1 = P0.clone().lerp(P2, 0.5); P1.y = Math.max(P0.y, y0 + 1) + 0.7;
  c.fly = { mesh, P0, P1, P2, u: 0, dur: 0.3, s0: 0.35, lv: t.lv, i: q.i, v: q.v }; c.hand = null; siteHold(c); t.reach = 1; sfx.tick();
}
function flyLand(c) {
  const f = c.fly, s = state; c.fly = null; FP.scene.remove(f.mesh); putPiece(c, f.lv, f.i, f.v); fpBuild(s.b, s.b2); if (s.tour) clearFeet(s.tour, { x: f.P2.x, z: f.P2.z }); sfx.place();
}
function siteRemovable(c, t) { // what the small remove button would take away: the wall, door or piece you look at
  c.rm = null; if (t.rest || c.placed || (c.hand && c.hand.k !== 'paint')) return; const s = state, S = t.lv ? s.b2 : s.b, k = Math.cos(t.pitch), i = aimedTile(t), q = bestOf(t, new Map([...c.jobs[t.lv].stuck].map(v => [v, 1])), 0);
  if (q) { const T = [q.i, (planOf(s)[t.lv].obj[q.i] || {}).tail].find(v => S.obj[v] || S.struct[v]), o = S.obj[T]; if (T !== undefined) { c.rm = o ? { layer: 'obj', i: o.head === undefined ? T : o.head, name: nameOf(o.t) } : { layer: 'struct', i: T, name: nameOf(S.struct[T]) }; return; } } // what is in the way of the drawing comes first
  const ray = new THREE.Raycaster(new THREE.Vector3(t.x, t.y + t.eye, t.z), new THREE.Vector3(-Math.sin(t.yaw) * k, Math.sin(t.pitch), -Math.cos(t.yaw) * k), 0, 2.8), h = ray.intersectObjects(FP.wallMeshes[t.lv].concat(FP.openMeshes[t.lv]), false)[0], ob = i >= 0 && S.obj[i];
  const w = h ? h.object.userData.tile ?? h.object.userData.open : -1, od = ob ? Math.hypot(i % N + 0.5 - t.x, ((i / N) | 0) + 0.5 - t.z) : 99;
  if (ob && od < 3 && !(h && h.distance < od)) { const a = ob.head === undefined ? i : ob.head; c.rm = { layer: 'obj', i: a, name: nameOf(ob.t) }; } else if (w >= 0 && S.struct[w]) c.rm = { layer: 'struct', i: w, name: nameOf(S.struct[w]) };
}
function sitePull(t) { // take it down; its price comes back
  const c = t.craft, q = c.rm, s = state, S = t.lv ? s.b2 : s.b; if (!q || c.swing > 0) return; const no = m => { toast(m); sfx.err(); };
  if (!t.lv && q.layer === 'struct' && (s.b2.ground[q.i] || s.b2.struct[q.i])) return no('Tầng 2 đang dựa vào bức tường này'); if (q.layer === 'obj' && S.obj[q.i].t === 'stairs' && hasUpper(s.b2)) return no('Tầng 2 còn đang cần cầu thang này');
  c.swing = 1; c.hitAt = () => { const o = S.obj[q.i]; if (q.layer === 'struct') S.struct[q.i] = ''; else { if (!o) return; S.obj[q.i] = null; if (o.tail !== undefined) S.obj[o.tail] = null; } S.rev++; noise(0.08, 0.2, 700); fpBuild(s.b, s.b2); sfx.undo(); toast('Đã gỡ ' + q.name); };
}
function siteRoof(k) { // the style is chosen: step outside for a moment and watch it come down
  const s = state, t = s.tour, c = t.craft; s.roofAsk = false; s.roof = k; setStyle(k); fpBuild(s.b, s.b2); c.stale = true; c.drop = 1; t.show = 2.7; if (t.lv && fpBlocked(t.x, t.z, 1)) { const st = stairsAt(); if (st && st.landing >= 0) { t.x = st.landing % N + 0.5; t.z = ((st.landing / N) | 0) + 0.5; } } sfx.done();
}
function siteRestyle(k) { setStyle(k); state.roof = k; if (state.tour) fpBuild(state.b, state.b2); }
function siteSubmit() { const s = state, c = s.tour.craft; if (!s.roof && !siteLeft(c) && c.askRoof <= 0) c.askRoof = 0.01; if (c.askRoof > 0) return; if (siteLeft(c) || siteStuck(c) || paintNeed(c) || !s.roof) { s.handAsk = true; unlock(); return; } leaveSite(); submit(false); }
function sitePick(k) { // a tile of the picker, by finger or number key
  const s = state, c = s.tour && s.tour.craft; if (!c) return; if (c.hand && c.hand.k === 'paint' && !c.nearPile && !c.nearCrate) { s.paintCol = k || null; siteHold(c); sfx.tick(); return; } if (k === '>') { c.page++; sfx.tick(); return; } if (c.nearPile || c.nearCrate) siteTake(c, k);
}
const PICK_N = 5;
function sitePicks() { // what the picker shows: [{ k, name, sub, on, img|col }], or null when there is nothing to choose
  const s = state, t = s.tour, c = t && t.craft; if (!c || c.placed || t.rest || c.fly || t.show) return null; const h = c.hand;
  if (c.nearPile && (!h || h.k !== 'obj')) return HAULS.filter(k => hasJob(c, k)).map(k => ({ k, name: HAUL[k].short, img: k === 'open' ? 'door' : k, sub: `còn ${c.jobs[0][k].size + c.jobs[1][k].size}`, on: !!h && h.k === k }));
  if (c.nearCrate && (!h || !HAUL[h.k])) { const L = crateList(c), n = Math.ceil(L.length / PICK_N); return L.slice((c.page % n) * PICK_N, (c.page % n) * PICK_N + PICK_N).map(q => ({ k: q.t, name: PIECE[q.t].name, img: q.t, sub: q.tag || (q.n ? `cần ${q.n}` : money(unit(q.t))), hot: !!q.n, on: !!h && (h.t === q.t || h.k === q.t) })).concat({ k: '>', name: 'Món khác' }); }
  if (h && h.k === 'paint') return PAINTS.map((p, i) => ({ k: p.col || '', name: ['Gỡ sơn', 'Bạc hà', 'Nắng', 'Hồng đất', 'Xanh', 'Xám đá'][i], col: p.col || '#fffaf2', on: p.col === s.paintCol })); return null;
}

// ---- The first order teaches by doing; its clock waits until you have done each thing once ---------------------------------
const LEARN = [
  { say: () => TOUCH ? 'Đẩy cần bên trái để đi tới mũi tên vàng. Kéo bên phải để nhìn quanh.' : 'Bấm W A S D để đi tới mũi tên vàng. Chuột để nhìn quanh.', ok: (c) => c.nearPile || c.hand },
  { say: () => `Tới đống ván rồi. ${TOUCH ? 'Bấm nút lớn' : 'Bấm E hoặc nhấp chuột'} để lấy ván.`, ok: c => !!c.hand },
  { say: () => `Đem tới chỗ xanh. Khi ô hiện màu lục, ${TOUCH ? 'bấm nút lớn' : 'bấm E'} để đặt.`, ok: c => !!c.placed },
  { say: () => `Giờ ${TOUCH ? 'giữ nút lớn' : 'giữ E hoặc giữ chuột'} để đóng búa. Cứ giữ là xây liên tục.`, ok: (c, s) => !c.placed && s.b.rev > c.rev0 },
  { say: () => `Mở Bản vẽ${TOUCH ? '' : ' (phím B)'} để xem còn thiếu gì. Lúc đó đồng hồ dừng.`, ok: (c, s) => !!s.planOpen },
];
function learnUpdate(c) { if (c.learn < 0) return; if (c.rev0 === undefined) c.rev0 = state.b.rev; if (!LEARN[c.learn].ok(c, state)) return; sfx.tick(); if (++c.learn >= LEARN.length) { c.learn = -1; store('nhaxinh.learned', 1); } }

// ---- One step on the lot ------------------------------------------------------------------------------------------------------------
function siteUpdate(dt, click) {
  const s = state, t = s.tour, c = t.craft; s.msgT = Math.max(0, s.msgT - dt); s.t += dt;
  if (s.roofAsk) { const k = ROOFS.findIndex((_, i) => pressed('Digit' + (i + 1))); if (k >= 0) siteRoof(ROOFS[k].k); else if (pressed('Enter')) siteRoof(roofStyle); return; }
  if (s.handAsk) { if (pressed('Enter')) { s.handAsk = false; leaveSite(); submit(false); } else if (pressed('Escape') || pressed('KeyB')) s.handAsk = false; return; }
  if (s.planOpen) { learnUpdate(c); if (pressed('KeyB') || pressed('Escape') || pressed('Enter')) s.planOpen = false; if (pressed('Tab')) s.planLv ^= 1; if (pressed('KeyN')) s.pin = !s.pin; if (pressed('KeyT') && s.mode !== 'orders') openDraft(); return; }
  if (s.crewOpen) { crewKeys(); return; }
  if (pressed('KeyP') || pressed('Escape')) { unlock(); scene = 'pause'; return; }
  c.age += dt; if (c.learn < 0 && !t.show) { if (pressed('KeyG') || (!purse.seen.crew && s.mode !== 'free' && c.age > 0.6 && c.age < 1 && workLeft(c) && purse.money >= crewPrice(s, 'carry', false))) { s.crewOpen = true; unlock(); sfx.tick(); return; } if (pressed('KeyH')) crewRest(); }
  if (t.show > 0) { t.show = Math.max(0, t.show - dt * (click || pressed('KeyE') ? 9 : 1)); const u = clamp((2.7 - t.show - 0.5) / 1.1, 0, 1); c.drop = (1 - u) * (1 - u) * (1 - u); if (u >= 1 && !c.landed) { c.landed = true; tone(110, 0.2, 'triangle', 0.3); noise(0.15, 0.2, 500); } if (t.show <= 0) { c.drop = 0; toast('Có mái rồi! ' + (siteLeft(c) ? 'Giờ bày đồ vào nhà' : '')); } fpTops(c.drop); return; }
  if (pressed('KeyB')) { s.planOpen = true; s.planLv = t.lv; unlock(); sfx.tick(); return; }
  if (pressed('KeyN')) { s.pin = !s.pin; sfx.tick(); } if (pressed('KeyT') && s.mode !== 'orders') { openDraft(); return; } if (pressed('KeyV')) { leaveSite(); s.preview = true; s.lvl = 0; s.spin = 0; return; }
  if (pressed('Enter') && !noClient(s)) { siteSubmit(); return; }
  if (!noClient(s) && c.learn < 0) { s.timeLeft -= dt; if (s.timeLeft <= 0) { s.timeLeft = 0; leaveSite(); submit(true); return; } wishUpdate(dt); } // the clock runs only while you build
  if (pressed('Space') && !t.rest && t.jy === 0) t.vy = 3.4; if (pressed('KeyX')) sitePull(t); if (pressed('KeyQ') && c.hand) { c.hand = null; siteHold(c); sfx.undo(); }
  if (pressed('KeyR') && c.hand && c.hand.k === 'obj') { c.hand.r = ((c.target ? c.target.v.r : c.hand.r) + 1) & 3; c.hand.turned = true; sfx.tick(); } if (pressed('KeyC') && c.hand && c.hand.k === 'paint') { cyclePaint(); siteHold(c); }
  if (pressed('KeyL')) { s.night = !s.night; sfx.tick(); } s.nightK += clamp((s.night ? 1 : 0) - s.nightK, -dt / 1.2, dt / 1.2);
  const P = sitePicks(); if (P) P.forEach((p, i) => { if (pressed(p.k === '>' ? 'Digit0' : 'Digit' + (i + 1))) sitePick(p.k); });
  tourUpdate(dt); crewUpdate(dt, t, c); craftUpdate(dt, t); learnUpdate(c);
  const locked = document.pointerLockElement === canvas, press = ['KeyE', 'KeyF', 'Act'].some(pressed) || (click && (locked || FP.noLock)), hold = down.has('KeyE') || down.has('KeyF') || down.has('Act') || (mouse.down && locked); siteDo(t, press, hold);
  if (!noClient(s)) { const ck = checklist(s.b, s.b2, s.order); if (s.ck && ck.some((l, i) => l.ok && s.ck[i] && !s.ck[i].ok)) { sfx.tick(); if (s.msgT <= 0) toast('Một yêu cầu đã đạt'); } s.ck = ck; }
}
document.addEventListener('pointerlockchange', () => { // Esc frees the pointer before the page hears the key: take it as a pause
  if (document.pointerLockElement) { FP.noLock = false; return; } if (FP.unlocking) { FP.unlocking = false; return; } if (scene === 'play' && state.tour && state.tour.craft && !state.planOpen && !state.roofAsk && !state.handAsk && !state.crewOpen) scene = 'pause';
});
document.addEventListener('pointerlockerror', () => { FP.noLock = true; });
