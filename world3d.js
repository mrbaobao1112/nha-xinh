'use strict';
// The house in soft 3D: the diorama you build on, the finished house, the pictures in the tray, and the furniture of the tour.
// index.html owns the rules and the boards; this file only looks at them. 1 tile = 1 metre, x and z follow the grid, y is up.
// W3.ok is false in a browser without WebGL; index.html then draws the flat diorama it always had.
const W3 = (() => {
  const T = typeof THREE === 'undefined' ? null : THREE, TAU = Math.PI * 2;
  let N = 14, WALL = 2.6, STOREY = 2.75; // handed over by index.html in init()
  const EDIT = 1.9, LOW = 0.42, THICK = 0.24, BASE = 0.08; // while building: far walls, near walls, wall thickness, top of the floor boards
  const C = { wall: '#fff6e8', wood: '#c98f5c', wood2: '#a9713f', wood3: '#dda977', dark: '#4a4745', trim: '#fffaf2', sheet: '#fffaf2', blanket: '#f2a57e', fold: '#fdf0da', sofa: '#8fb59a', c1: '#f8cf74', c2: '#f4a08a',
    pot: '#f3efe6', leaf: '#6fae6c', leaf2: '#93c77c', rug: '#e5a988', rug2: '#fbe6c4', steel: '#c9ced2', white: '#fbfbf8', stone: '#e6ded1', slate: '#5d6470', slate2: '#6f7784', trunk: '#94694a', door: '#b9793f', glass: '#bfe3ee', soil: '#b98a62', grass: '#93bf66' };
  const GREEN = ['#6da75a', '#7db765', '#8fc572', '#649c55'], LIME = ['#a5c866', '#b7d474', '#94bb5c', '#c3da82'], PINK = ['#f5a9b8', '#fbc3cc', '#f294aa', '#fdd6da'];
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const V3 = (x, y, z) => new T.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // ---- Soft shapes, gathered into one coloured mesh ------------------------------------------
  class Shape { // collects parts; geo() gives one buffer with a colour per corner
    constructor() { this.p = []; this.n = []; this.c = []; this.i = []; }
    add(g, col, m) {
      const base = this.p.length / 3, P = g.attributes.position, Q = g.attributes.normal, k = new T.Color(col), v = V3(0, 0, 0), nm = m && new T.Matrix3().getNormalMatrix(m);
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z);
        v.fromBufferAttribute(Q, i); if (nm) v.applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.c.push(k.r, k.g, k.b);
      }
      if (g.index) for (let i = 0; i < g.index.count; i++) this.i.push(base + g.index.getX(i)); else for (let i = 0; i < P.count; i++) this.i.push(base + i);
      return this;
    }
    at(g, col, x, y, z, rx = 0, ry = 0, rz = 0, s = 1) { return this.add(g, col, new T.Matrix4().compose(V3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), typeof s === 'number' ? V3(s, s, s) : V3(...s))); }
    box(col, x0, y0, z0, x1, y1, z1, r = 0.05, rx = 0, ry = 0, rz = 0) { return this.at(rbox(x1 - x0, y1 - y0, z1 - z0, r), col, (x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2, rx, ry, rz); }
    blob(col, x, y, z, w, h, d, e = 0.55, rx = 0, ry = 0, rz = 0) { return this.at(sup(e), col, x, y, z, rx, ry, rz, [w, h, d]); }
    cyl(col, x, y, z, r0, r1, h) { return this.at(new T.CylinderGeometry(r1, r0, h, 20), col, x, y + h / 2, z); }
    turn(col, x, y, z, pts) { return this.at(new T.LatheGeometry(new T.SplineCurve(pts.map(q => new T.Vector2(...q))).getPoints(16), 24), col, x, y, z); }
    quad(col, a, b, c, d) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...a, ...c, ...d], 3)); g.computeVertexNormals(); return this.add(g, col); }
    get empty() { return !this.i.length; }
    geo() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setIndex(this.i); return g;
    }
  }
  function rbox(w, h, d, r) { // a box with rounded edges
    r = Math.min(r, w / 2.02, h / 2.02, d / 2.02); const s = r > 0.045 ? 5 : 3, g = new T.BoxGeometry(1, 1, 1, s, s, s), p = g.attributes.position, n = g.attributes.normal, hs = 0.5 / s, q = V3(0, 0, 0);
    const b = [w / 2 - r, h / 2 - r, d / 2 - r];
    for (let i = 0; i < p.count; i++) {
      const v = [p.getX(i), p.getY(i), p.getZ(i)], sg = v.map(Math.sign); q.set(...v.map((a, k) => a - sg[k] * hs)).normalize();
      p.setXYZ(i, b[0] * sg[0] + q.x * r, b[1] * sg[1] + q.y * r, b[2] * sg[2] + q.z * r); n.setXYZ(i, q.x, q.y, q.z);
    }
    return g;
  }
  const SUP = {};
  function sup(e, a = 16, b = 12) { // between a ball (1) and a cushion (0.4), one metre across
    const k = e + '/' + a; if (SUP[k]) return SUP[k];
    const g = new T.SphereGeometry(1, a, b), q = g.attributes.position, s = v => Math.sign(v) * Math.abs(v) ** e / 2;
    for (let i = 0; i < q.count; i++) q.setXYZ(i, s(q.getX(i)), s(q.getY(i)), s(q.getZ(i))); g.computeVertexNormals(); return (SUP[k] = g);
  }
  function plate(w, d, h, r, b) { // a flat slab with round corners
    const s = new T.Shape(), W = w - 2 * b, D = d - 2 * b, x = -W / 2, y = -D / 2;
    s.moveTo(x + r, y); s.lineTo(x + W - r, y); s.quadraticCurveTo(x + W, y, x + W, y + r); s.lineTo(x + W, y + D - r); s.quadraticCurveTo(x + W, y + D, x + W - r, y + D); s.lineTo(x + r, y + D); s.quadraticCurveTo(x, y + D, x, y + D - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const g = new T.ExtrudeGeometry(s, { depth: h - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 4, curveSegments: 10 }); g.rotateX(-Math.PI / 2); g.translate(0, b, 0); return g;
  }

  // ---- Furniture ------------------------------------------------------------------------------
  // Same places as the tour expects: the middle of its tiles at 0,0, its back or head to -z, standing on y = 0.
  // Each builder fills o (the plain parts) and may fill g (parts that shine). Doors that swing are separate builders: see LEAF.
  const legs = (o, col, xs, zs, h, r = 0.045) => { for (const x of xs) for (const z of zs) o.cyl(col, x, 0, z, r * 0.75, r, h); };
  const cabinet = (o, w) => { o.box('#dcc6a4', -w / 2, 0.06, -0.45, w / 2, 0.88, 0.14, 0.05); o.box(C.dark, -w / 2 + 0.05, 0, -0.4, w / 2 - 0.05, 0.09, 0.08, 0.02); o.box(C.stone, -w / 2 - 0.02, 0.87, -0.47, w / 2 + 0.02, 0.93, 0.17, 0.025);
    const n = Math.round(w / 0.48); for (let k = 0; k < n; k++) { const a = -w / 2 + k * w / n; o.box('#e8d5b6', a + 0.02, 0.12, 0.13, a + w / n - 0.02, 0.84, 0.165, 0.02); o.box(C.wood2, a + w / n - 0.09, 0.45, 0.16, a + w / n - 0.065, 0.68, 0.185, 0.01); } };
  const PIECES = {
    bed(o) { legs(o, C.wood2, [-0.4, 0.4], [-0.85, 0.85], 0.14); o.box(C.wood, -0.48, 0.12, -0.97, 0.48, 0.34, 0.97, 0.09); o.blob(C.sheet, 0, 0.42, 0, 0.92, 0.32, 1.88, 0.35); o.blob(C.wood3, 0, 0.6, -0.95, 0.99, 1.02, 0.15, 0.45);
      for (const x of [-0.22, 0.22]) o.blob('#ffffff', x, 0.61, -0.65, 0.42, 0.2, 0.36, 0.65); o.blob(C.blanket, 0, 0.45, 0.32, 0.97, 0.36, 1.3, 0.35); o.blob(C.fold, 0, 0.6, -0.27, 0.98, 0.12, 0.28, 0.6); o.blob(C.c1, 0.14, 0.64, 0.62, 0.42, 0.09, 0.4, 0.6); },
    sofa(o) { legs(o, C.wood, [-0.8, 0.8], [-0.32, 0.32], 0.14); o.blob(C.sofa, 0, 0.27, 0.02, 1.9, 0.32, 0.88, 0.38); o.blob(C.sofa, 0, 0.58, -0.32, 1.86, 0.74, 0.32, 0.5);
      for (const x of [-0.42, 0.42]) o.blob('#9dc0a6', x, 0.45, 0.1, 0.84, 0.24, 0.7, 0.5); for (const x of [-0.9, 0.9]) o.blob(C.sofa, x, 0.43, 0.02, 0.26, 0.52, 0.9, 0.6);
      o.blob(C.c1, -0.55, 0.7, -0.06, 0.4, 0.38, 0.17, 0.6, -0.3, 0.25, 0.12); o.blob(C.c2, 0.55, 0.7, -0.06, 0.4, 0.38, 0.17, 0.6, -0.3, -0.25, -0.12); },
    table(o) { legs(o, C.wood2, [-0.7, 0.7], [-0.27, 0.27], 0.7, 0.05); o.blob(C.wood, 0, 0.74, 0, 1.9, 0.11, 0.92, 0.55); o.turn('#ffffff', -0.4, 0.79, 0, [[0, 0], [0.1, 0.01], [0.14, 0.08], [0.13, 0.14]]); o.cyl('#c98a5e', -0.4, 0.885, 0, 0.115, 0.12, 0.01);
      o.blob(C.trim, 0.35, 0.81, 0.05, 0.32, 0.03, 0.28, 0.9); o.blob(C.c2, 0.35, 0.88, 0.05, 0.17, 0.13, 0.17, 0.9); },
    chair(o) { legs(o, C.wood2, [-0.19, 0.19], [-0.19, 0.19], 0.43, 0.035); o.blob(C.wood, 0, 0.45, 0, 0.52, 0.08, 0.52, 0.5); o.blob(C.c2, 0, 0.5, 0.01, 0.46, 0.08, 0.46, 0.55); for (const x of [-0.19, 0.19]) o.cyl(C.wood2, x, 0.45, -0.22, 0.022, 0.022, 0.4); o.blob(C.wood, 0, 0.86, -0.22, 0.52, 0.26, 0.07, 0.5); },
    rug(o) { o.blob(C.rug, 0, 0.012, 0, 1.92, 0.05, 0.94, 0.4); o.blob(C.rug2, 0, 0.022, 0, 1.6, 0.05, 0.68, 0.45); o.blob(C.rug, 0, 0.032, 0, 1.15, 0.05, 0.38, 0.6); },
    plant(o) { o.turn(C.pot, 0, 0, 0, [[0, 0], [0.16, 0.01], [0.23, 0.14], [0.24, 0.32], [0.2, 0.37], [0.17, 0.33]]); o.cyl('#8a6650', 0, 0.3, 0, 0.18, 0.2, 0.02);
      for (let i = 0; i < 15; i++) { const a = i * 2.4, t = 0.12 + (i % 5) * 0.17, v = V3(Math.cos(a) * Math.sin(t), Math.cos(t), Math.sin(a) * Math.sin(t)), l = 0.62 + (i % 3) * 0.14, m = new T.Matrix4().compose(V3(v.x * l * 0.52, 0.34 + v.y * l * 0.52, v.z * l * 0.52), new T.Quaternion().setFromUnitVectors(V3(0, 1, 0), v), V3(0.2, l, 0.06)); o.add(sup(1, 10, 8), i % 2 ? C.leaf : C.leaf2, m); } },
    lamp(o, g) { o.blob(C.wood, 0, 0.03, 0, 0.36, 0.08, 0.36, 0.9); o.cyl(C.wood, 0, 0.04, 0, 0.025, 0.025, 1.4); g.turn('#ffe3a0', 0, 1.36, 0, [[0.27, 0], [0.26, 0.12], [0.2, 0.28], [0.11, 0.36], [0, 0.38]]); g.cyl('#ffe9b8', 0, 1.37, 0, 0.25, 0.25, 0.01); },
    tv(o) { legs(o, C.dark, [-0.8, 0.8], [-0.28, 0.08], 0.12); o.box(C.wood, -0.95, 0.1, -0.36, 0.95, 0.46, 0.17, 0.06); for (const x of [-0.62, 0, 0.62]) o.box(C.wood3, x - 0.28, 0.15, 0.15, x + 0.28, 0.41, 0.185, 0.02); o.box('#26282d', -0.75, 0.49, -0.235, 0.75, 1.32, -0.165, 0.04); o.box('#3b4656', -0.7, 0.53, -0.18, 0.7, 1.27, -0.162, 0.008); o.box('#26282d', -0.2, 0.45, -0.25, 0.2, 0.52, -0.1, 0.02);
      o.turn(C.c2, 0.84, 0.46, -0.1, [[0, 0], [0.06, 0.01], [0.08, 0.09], [0.04, 0.17]]); },
    counter(o) { cabinet(o, 0.95); o.turn(C.c1, 0.2, 0.93, -0.2, [[0, 0], [0.1, 0.01], [0.15, 0.09]]); for (const [x, z] of [[0.16, -0.22], [0.25, -0.2], [0.2, -0.13]]) o.blob('#f08a5a', x, 1, z, 0.1, 0.1, 0.1, 1); },
    stove(o) { cabinet(o, 1.9); o.box('#33363c', -0.75, 0.915, -0.42, 0.75, 0.945, 0.1, 0.01); for (const x of [-0.5, 0.5]) for (const z of [-0.3, 0]) o.cyl('#1c1e22', x, 0.94, z, 0.13, 0.13, 0.015); o.box('#8a8e94', -0.45, 0.14, 0.15, 0.45, 0.82, 0.19, 0.03); o.box('#2a2d33', -0.36, 0.26, 0.17, 0.36, 0.62, 0.2, 0.03); o.box(C.steel, -0.36, 0.7, 0.18, 0.36, 0.735, 0.225, 0.015);
      o.turn(C.c2, 0.5, 0.955, -0.3, [[0, 0], [0.13, 0.01], [0.15, 0.08], [0.14, 0.17]]); o.cyl('#f6d9c4', 0.5, 1.09, -0.3, 0.13, 0.13, 0.02); },
    sink(o) { cabinet(o, 1.9); o.box('#9aa3a9', -0.82, 0.915, -0.34, -0.08, 0.94, 0.09, 0.012); o.box('#7e888f', -0.77, 0.925, -0.3, -0.13, 0.945, 0.05, 0.01); o.cyl(C.steel, -0.45, 0.93, -0.38, 0.025, 0.02, 0.3); o.box(C.steel, -0.47, 1.19, -0.4, -0.43, 1.23, -0.16, 0.018); for (const x of [0.25, 0.42]) o.turn('#ffffff', x, 0.93, -0.25, [[0, 0], [0.05, 0.01], [0.07, 0.1]]); },
    tub(o) { o.blob(C.white, 0, 0.3, 0, 1.92, 0.6, 0.86, 0.45); o.blob('#dfeef2', 0, 0.56, 0, 1.68, 0.12, 0.64, 0.5); o.cyl(C.steel, -0.8, 0.55, -0.3, 0.025, 0.025, 0.2); o.box(C.steel, -0.82, 0.74, -0.32, -0.78, 0.78, -0.12, 0.018); o.blob('#ffd98a', 0.5, 0.65, 0.05, 0.14, 0.1, 0.1, 0.9); o.blob('#ffd98a', 0.55, 0.72, 0.05, 0.08, 0.08, 0.08, 1); },
    toilet(o) { o.blob(C.white, 0, 0.2, 0.06, 0.36, 0.42, 0.5, 0.65); o.blob(C.white, 0, 0.42, 0.08, 0.44, 0.09, 0.54, 0.75); o.blob('#eef1f0', 0, 0.465, 0.08, 0.4, 0.04, 0.5, 0.75); o.box(C.white, -0.22, 0.38, -0.36, 0.22, 0.85, -0.16, 0.07); o.box(C.steel, -0.05, 0.84, -0.29, 0.05, 0.865, -0.23, 0.01); },
    basin(o) { o.turn(C.white, 0, 0, -0.15, [[0.14, 0], [0.09, 0.12], [0.08, 0.45], [0.13, 0.62]]); o.blob(C.white, 0, 0.7, -0.12, 0.6, 0.18, 0.46, 0.65); o.blob('#dbe9ec', 0, 0.78, -0.1, 0.44, 0.05, 0.3, 0.8); o.cyl(C.steel, 0, 0.76, -0.27, 0.02, 0.02, 0.16); o.box(C.steel, -0.02, 0.9, -0.28, 0.02, 0.94, -0.1, 0.015); },
    wardrobe(o) { o.box(C.wood2, -0.46, 0.04, -0.44, 0.46, 2, -0.39, 0.02); for (const x of [-0.44, 0.44]) o.box(C.wood, x - 0.025, 0.04, -0.43, x + 0.025, 2, 0.13, 0.02); o.box(C.wood, -0.49, 1.95, -0.45, 0.49, 2.04, 0.17, 0.035); o.box(C.wood, -0.46, 0.04, -0.43, 0.46, 0.1, 0.13, 0.02); legs(o, C.wood2, [-0.38, 0.38], [-0.36, 0.06], 0.06);
      o.box(C.wood3, -0.42, 0.44, -0.4, 0.42, 0.47, 0.1, 0.01); o.box(C.steel, -0.42, 1.74, -0.165, 0.42, 1.77, -0.135, 0.01); [C.c2, '#7fb0c4', C.fold, C.sofa, C.c1, '#c9a0c4'].forEach((k, i) => o.blob(k, -0.33 + i * 0.132, 1.3, -0.15, 0.1, 0.85, 0.36, 0.5)); },
    bookshelf(o) { o.box(C.wood2, -0.46, 0.04, -0.47, 0.46, 1.9, -0.42, 0.02); for (const x of [-0.45, 0.45]) o.box(C.wood, x - 0.03, 0, -0.47, x + 0.03, 1.92, -0.1, 0.025); for (let r = 0; r < 5; r++) o.box(C.wood, -0.46, 0.07 + r * 0.43, -0.46, 0.46, 0.12 + r * 0.43, -0.1, 0.015);
      const k = ['#e88a66', '#f8cf74', '#8fb59a', '#7fb0c4', '#fff0df', '#c98a7a']; for (let r = 0; r < 4; r++) for (let b = 0; b < 6; b++) { if (r === 1 && b === 2) continue; const h = 0.22 + ((b * 7 + r * 3) % 4) * 0.035, x = -0.38 + b * 0.15, y = 0.12 + r * 0.43; o.box(k[(b + r) % 6], x - 0.055, y, -0.4, x + 0.055, y + h, -0.13, 0.02); } o.blob(C.leaf, 0.2, 2.02, -0.28, 0.3, 0.24, 0.26, 1); o.blob(C.leaf2, 0.08, 1.99, -0.26, 0.2, 0.18, 0.2, 1); },
    fridge(o) { const w = '#eef0ee'; o.box(w, -0.425, 0.03, -0.45, 0.425, 1.76, -0.41, 0.02); for (const x of [-0.405, 0.405]) o.box(w, x - 0.022, 0.03, -0.45, x + 0.022, 1.76, 0.25, 0.02); o.box(w, -0.425, 1.71, -0.45, 0.425, 1.77, 0.25, 0.025); o.box(w, -0.425, 0.02, -0.45, 0.425, 0.08, 0.25, 0.02);
      const f = ['#f6f6f2', '#6aa84f', '#e2705a', '#f0c65a', '#6f9fd0']; for (const y of [0.5, 0.95, 1.3, 1.52]) { o.box('#cfe4ea', -0.385, y - 0.015, -0.42, 0.385, y + 0.015, 0.22, 0.008); for (let k = 0; k < 4; k++) o.blob(f[(k + (y * 10 | 0)) % 5], -0.28 + k * 0.19, y + 0.09, -0.1, 0.13, 0.15, 0.15, 0.6); } },
    stairs(o) { for (let k = 0; k < 10; k++) { const h = (k + 1) * STOREY / 10, z = 1 - (k + 0.5) * 0.2; o.box(C.wall, -0.47, 0, z - 0.1, 0.47, h - 0.04, z + 0.1, 0.01); o.box(k % 2 ? C.wood : C.wood3, -0.5, h - 0.06, z - 0.105, 0.5, h, z + 0.125, 0.025); } },
  };
  // The parts that swing or slide: where the hinge is, and the leaf as seen from the hinge
  const LEAF = {
    wardrobe: [-1, 1].map(s => ({ at: [s * 0.46, 1, 0.145], build(o) { o.box(C.wood3, Math.min(0, -s * 0.455), -0.9, -0.015, Math.max(0, -s * 0.455), 0.93, 0.025, 0.02); o.box(C.wood, -s * 0.23 - 0.15, -0.78, 0.02, -s * 0.23 + 0.15, 0.8, 0.036, 0.012); o.box('#f0d9a4', -s * 0.4 - 0.014, -0.1, 0.03, -s * 0.4 + 0.014, 0.12, 0.06, 0.012); } })),
    bookshelf: [{ at: [-0.08, 0.66, -0.26], build(o) { o.box('#f2b84a', -0.055, -0.11, -0.13, 0.055, 0.14, 0.13, 0.02); } }],
    fridge: [[0.615, 1.14], [1.47, 0.54]].map(([y, h]) => ({ at: [0.425, y, 0.27], build(o) { o.box('#f7f8f6', -0.85, -h / 2 + 0.01, -0.03, 0, h / 2 - 0.01, 0.035, 0.045); o.box('#9aa1a6', -0.775, -h * 0.22, 0.03, -0.735, h * 0.22, 0.07, 0.018); } })),
  };
  const BAKED = {};
  function baked(t, leaves = true) { // the piece as { o, g }: plain and shining geometry; leaves: with its doors shut
    const k = t + (leaves ? '' : '/open'); if (BAKED[k]) return BAKED[k];
    const o = new Shape(), g = new Shape(); PIECES[t](o, g);
    if (leaves) for (const l of LEAF[t] || []) { const s = new Shape(); l.build(s); o.add(s.geo(), '#ffffff', new T.Matrix4().makeTranslation(...l.at)); const n = s.c.length; o.c.splice(o.c.length - n, n, ...s.c); }
    const geo = o.geo(); geo.computeBoundingBox(); return (BAKED[k] = { o: geo, g: g.empty ? null : g.geo(), h: Math.max(geo.boundingBox.max.y, 0.2) });
  }

  // ---- Garden: leaves and blades of grass are copies of one tiny shape --------------------------
  function crown(L, x, y, z, r, cols, n) { for (let i = 0; i < n; i++) { const a = rnd() * TAU, q = 1 - 2 * (i + 0.5) / n, s = Math.sqrt(1 - q * q), k = 0.86 + rnd() * 0.24; L.push([x + Math.cos(a) * s * r * k, y + q * r * 0.93 * k, z + Math.sin(a) * s * r * k, r * (0.22 + rnd() * 0.14), cols[(rnd() * cols.length) | 0]]); } }
  function tree(o, L, x, z, s, cols) {
    o.at(new T.LatheGeometry(new T.SplineCurve([[0.17, 0], [0.1, 0.14], [0.08, 0.6], [0.1, 1]].map(q => new T.Vector2(...q))).getPoints(12), 14), C.trunk, x, 0, z, 0, 0, 0, s);
    for (const [a, b, c, r] of [[0, 1.45, 0, 0.5], [-0.33, 1.2, 0.2, 0.36], [0.33, 1.26, 0.13, 0.37], [0.04, 1.18, -0.33, 0.35], [0.02, 1.86, 0.02, 0.35], [0.05, 1.12, 0.35, 0.31]]) { o.at(sup(1, 12, 9), cols[3], x + a * s, b * s, z + c * s, 0, 0, 0, r * 1.76 * s); crown(L, x + a * s, b * s, z + c * s, r * s, cols, 44); }
  }
  function bush(o, L, x, z, s, cols, fl) { for (const [a, b, r] of [[0, 0, 0.3], [0.26, 0.1, 0.22], [-0.22, 0.12, 0.21]]) { o.at(sup(1, 12, 9), cols[3], x + a * s, r * 0.7 * s, z + b * s, 0, 0, 0, r * 1.7 * s); crown(L, x + a * s, r * 0.75 * s, z + b * s, r * s, cols, 30); if (fl) crown(L, x + a * s, r * 0.95 * s, z + b * s, r * 1.02 * s, fl, 9); } }
  function copies(geo, list, mat) { // [x, y, z, size, colour]
    const m = new T.InstancedMesh(geo, mat, list.length), o = new T.Object3D(), c = new T.Color();
    list.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.rotation.set(rnd() * 6, rnd() * 6, 0); o.scale.set(q[3], q[3] * 0.62, q[3]); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(q[4])); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
  }
  const RIM = 1.7; // grass around the lot, where the garden stands
  function garden(leafMat) { // four corners and four sides, so the ones between you and the house can step aside
    seed = 11; const parts = [], e = RIM * 0.52, mk = (nx, nz, fn) => { const o = new Shape(), L = []; fn(o, L); parts.push({ nx, nz, o, L }); };
    mk(-1, -1, (o, L) => { tree(o, L, -e, -e, 1.5, GREEN); }); mk(1, -1, (o, L) => { tree(o, L, N + e, -e, 1.35, PINK); }); mk(1, 1, (o, L) => { tree(o, L, N + e, N + e, 1.3, LIME); }); mk(-1, 1, (o, L) => { tree(o, L, -e, N + e, 1.35, PINK); });
    const row = (f, k) => { [0.1, 0.24, 0.4, 0.6, 0.76, 0.9].forEach((q, i) => f(q * N, [GREEN, LIME, GREEN][(i + k) % 3], (i + k) % 2 ? PINK : null, 0.85 + ((i * 7 + k) % 4) * 0.12)); };
    mk(0, -1, (o, L) => { row((x, c, fl, s) => bush(o, L, x, -e, s, c, fl), 0); tree(o, L, N * 0.5, -e, 1.05, LIME); }); mk(-1, 0, (o, L) => { row((z, c, fl, s) => bush(o, L, -e, z, s, c, fl), 1); tree(o, L, -e, N * 0.5, 1.1, GREEN); });
    mk(1, 0, (o, L) => row((z, c, fl, s) => bush(o, L, N + e, z, s * 0.8, c, fl), 2)); mk(0, 1, (o, L) => row((x, c, fl, s) => bush(o, L, x, N + e, s * 0.8, c, fl), 3));
    return parts;
  }

  // ---- The house out of a board ------------------------------------------------------------------
  const DIRS = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // side 0 N, 1 E, 2 S, 3 W, as in the boards
  const on = (S, x, y) => x >= 0 && y >= 0 && x < N && y < N && !!S.struct[y * N + x];
  function cutaway(S, S0, cam) { // which walls stand tall while you build: the ones with nothing of the house behind them
    const tall = new Uint8Array(N * N), [bx, bz] = [[-1, -1], [-1, 1], [1, 1], [1, -1]][cam], built = (x, y) => S.struct[y * N + x] || S.ground[y * N + x];
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      if (!S.struct[y * N + x]) continue; let a = false, b = false;
      for (let k = x + bx; k >= 0 && k < N; k += bx) if (built(k, y)) { a = true; break; } for (let k = y + bz; k >= 0 && k < N; k += bz) if (built(x, k)) { b = true; break; }
      tall[y * N + x] = !a || !b ? 1 : 0;
    }
    return tall;
  }
  const alongX = (S, x, y) => on(S, x + 1, y) || on(S, x - 1, y) || !(on(S, x, y - 1) || on(S, x, y + 1));
  function opening(o, glass, t, x, z, ax, full, h, style) { // a door or window with its frame; h: how high the wall runs above it (0: just the frame)
    const k = full ? 1 : 0.77, frame = style === 'japan' ? C.wood2 : C.dark, B = (g, col, a0, y0, b0, a1, y1, b1, r) => ax ? g.box(col, x + a0, y0, z + b0, x + a1, y1, z + b1, r) : g.box(col, x + b0, y0, z + a0, x + b1, y1, z + a1, r), H = THICK / 2;
    if (t === 'door') {
      const top = 2.1 * k; B(o, C.trim, -0.5, 0, -H - 0.02, -0.41, top, H + 0.02, 0.025); B(o, C.trim, 0.41, 0, -H - 0.02, 0.5, top, H + 0.02, 0.025); B(o, C.trim, -0.5, top - 0.03, -H - 0.02, 0.5, top + 0.07, H + 0.02, 0.025);
      B(o, style === 'japan' ? C.wood : C.door, -0.42, 0.02, -0.05, 0.42, top - 0.02, 0.05, 0.03);
      if (style === 'japan') for (const y of [0.3, 0.52, 0.74]) for (const s of [-1, 1]) B(glass, '#fff', -0.3, top * y, s * 0.052 - 0.006, 0.3, top * (y + 0.17), s * 0.052 + 0.006, 0.004);
      else for (const s of [-1, 1]) { for (let q = 0; q < 5; q++) B(o, C.wood3, -0.36 + q * 0.12, 0.1, s * 0.055 - 0.012, -0.29 + q * 0.12, top - 0.1, s * 0.055 + 0.012, 0.01); }
      for (const s of [-1, 1]) B(o, C.c1, 0.3, top * 0.38, s * 0.08 - 0.02, 0.33, top * 0.62, s * 0.08 + 0.02, 0.012);
      if (h) B(o, C.wall, -0.58, top + 0.05, -H, 0.58, h, H, 0.05); return;
    }
    const big = t === 'bigwindow', sill = (big ? 0.32 : 1) * k, top = (big ? 2.3 : 2.1) * k, p = big ? 0.03 : 0.12, f = 0.05;
    const w = h ? 0.58 : 0.5; B(o, C.wall, -w, 0, -H, w, sill, H, 0.05); if (h) { B(o, C.wall, -w, top, -H, w, h, H, 0.05); if (!big) for (const s of [-1, 1]) B(o, C.wall, s < 0 ? -0.58 : 0.5 - p, sill - 0.04, -H, s < 0 ? -0.5 + p : 0.58, top + 0.04, H, 0.03); }
    for (const s of [-1, 1]) B(o, frame, s < 0 ? -0.5 + p : 0.5 - p - f, sill, -H * 0.75, s < 0 ? -0.5 + p + f : 0.5 - p, top, H * 0.75, 0.015); for (const y of [sill, top - f]) B(o, frame, -0.5 + p, y, -H * 0.75, 0.5 - p, y + f, H * 0.75, 0.015);
    B(o, frame, -0.018, sill, -0.04, 0.018, top, 0.04, 0.01); if (style === 'japan') for (const y of [0.36, 0.68]) B(o, frame, -0.5 + p, sill + (top - sill) * y - 0.012, -0.035, 0.5 - p, sill + (top - sill) * y + 0.012, 0.035, 0.008);
    B(o, C.stone, -0.5 + p - 0.04, sill - 0.05, -H - 0.05, 0.5 - p + 0.04, sill + 0.01, H + 0.05, 0.02);
    B(glass, '#ffffff', -0.5 + p + 0.03, sill + 0.03, -0.012, 0.5 - p - 0.03, top - 0.03, 0.012, 0.005);
  }
  function house(S, o, glassFor, { full, tall, style, y0 }) { // walls, floors and openings of one floor into o
    const s = new Shape(), H = full ? WALL : EDIT, hOf = i => full ? WALL : tall[i] ? EDIT : LOW, T2 = THICK / 2, W = i => S.struct[i] === 'wall';
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { // the plinth and the boards
      const i = y * N + x, st = !!S.struct[i], gr = !!S.ground[i]; if (!st && !gr) continue;
      const off = (a, b) => { const X = x + a, Y = y + b; return X < 0 || Y < 0 || X >= N || Y >= N || !(S.struct[Y * N + X] || S.ground[Y * N + X]); }, e = [off(-1, 0), off(0, -1), off(1, 0), off(0, 1)].map(v => v ? (st ? -0.22 : 0.02) : 0);
      const lo = S.lv ? -0.17 : 0; s.at(new T.BoxGeometry(1 - e[0] - e[2], BASE - 0.03 - lo, 1 - e[1] - e[3]), S.lv ? C.trim : C.stone, x + 0.5 + (e[0] - e[2]) / 2, (BASE - 0.03 + lo) / 2, y + 0.5 + (e[1] - e[3]) / 2);
const fl = (a, b) => { const X = x + a, Y = y + b, k = Y * N + X; return X >= 0 && Y >= 0 && X < N && Y < N && !!S.ground[k] && !S.struct[k]; }; let b = gr ? [0, 0, 1, 1] : null; // the boards; under a wall only as far as the room beside it goes
      if (st) { const c = [-1, 0, 1].map(a => fl(a, -1) || fl(a, 0) || fl(a, 1)), r = [-1, 0, 1].map(a => fl(-1, a) || fl(0, a) || fl(1, a)); if (c.some(Boolean)) b = [c[0] || c[1] ? 0 : 0.5, r[0] || r[1] ? 0 : 0.5, c[2] || c[1] ? 1 : 0.5, r[2] || r[1] ? 1 : 0.5]; }
      if (b) for (let k = 0; k < 3; k++) { const z0 = Math.max(b[1], k / 3), z1 = Math.min(b[3], (k + 1) / 3); if (z1 - z0 < 0.01) continue; const c = ['#e4b985', '#dcae78', '#e9c292', '#d8a870'][(x * 5 + y * 3 + k * 7 + ((x + k + y) >> 1)) & 3]; s.at(new T.BoxGeometry(b[2] - b[0] - 0.006, 0.03, z1 - z0 - 0.01), c, x + (b[0] + b[2]) / 2, BASE - 0.015, y + (z0 + z1) / 2); }
    }
    const run = (a, b, i0, i1, ax, h) => { // one straight stretch of wall, from tile a to b on its row
      const c = ax ? ((i0 / N) | 0) + 0.5 : i0 % N + 0.5, open = (i, d) => { const x = i % N + (ax ? d : 0), y = ((i / N) | 0) + (ax ? 0 : d); return on(S, x, y); };
      const lo = open(i0, -1) ? a : a + 0.5 - T2, hi = open(i1, 1) ? b + 1 : b + 0.5 + T2;
      if (ax) s.box(C.wall, lo, 0, c - T2, hi, h, c + T2, 0.075); else s.box(C.wall, c - T2, 0, lo, c + T2, h, hi, 0.075);
      if (style === 'japan') { const m = 0.02, y1 = Math.min(0.3, h - 0.06); if (ax) s.box('#b89b7c', lo, 0, c - T2 - m, hi, y1, c + T2 + m, 0.03); else s.box('#b89b7c', c - T2 - m, 0, lo, c + T2 + m, y1, hi, 0.03); }
    };
    for (const ax of [true, false]) for (let r = 0; r < N; r++) for (let q = 0; q < N;) {
      const id = k => ax ? r * N + k : k * N + r, i = id(q); if (!W(i)) { q++; continue; }
      let e = q; while (e + 1 < N && W(id(e + 1)) && hOf(id(e + 1)) === hOf(i)) e++;
      const x = i % N, y = (i / N) | 0, side = ax ? on(S, x - 1, y) || on(S, id(e) % N + 1, y) : on(S, x, y - 1) || on(S, x, ((id(e) / N) | 0) + 1), other = ax ? on(S, x, y - 1) || on(S, x, y + 1) : on(S, x - 1, y) || on(S, x + 1, y);
      if (e > q || side || (ax && !other)) run(q, e, i, id(e), ax, hOf(i)); q = e + 1;
    }
    for (let i = 0; i < N * N; i++) {
      const x = i % N, y = (i / N) | 0, t = S.struct[i]; if (!t) continue;
      if (t !== 'wall') { opening(s, glassFor(i), t, x + 0.5, y + 0.5, alongX(S, x, y), full, hOf(i) > LOW ? H : 0, style); continue; }
      for (let d = 0; d < 4; d++) { // the coat of paint
        const col = S.paint[i + ':' + d]; if (!col) continue; const [nx, nz] = DIRS[d], h = hOf(i) - 0.07, a = nz ? on(S, x - 1, y) : on(S, x, y - 1), b = nz ? on(S, x + 1, y) : on(S, x, y + 1), lo = a ? 0 : 0.5 - T2 + 0.05, hi = b ? 1 : 0.5 + T2 - 0.05;
        const m = T2 + 0.006; if (nz) s.at(new T.BoxGeometry(hi - lo, h - 0.02, 0.012), col, x + (lo + hi) / 2, h / 2 + 0.01, y + 0.5 + nz * m); else s.at(new T.BoxGeometry(0.012, h - 0.02, hi - lo), col, x + 0.5 + nx * m, h / 2 + 0.01, y + (lo + hi) / 2);
      }
    }
    const g = s.geo(); g.translate(0, y0, 0); o.push(g);
  }
  function roofTiles(S, an, above) { // the tiles a roof covers: rooms and the walls around them, unless the second floor stands there
    const set = new Set(), up = new Set();
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x; let c = !!an.encl[i];
      if (!c && S.struct[i]) for (let b = -1; b <= 1 && !c; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < N && Y < N && an.encl[Y * N + X]) { c = true; break; } }
      if (c) (above && (above.ground[i] || above.struct[i]) ? up : set).add(i);
    }
    return { set, up };
  }
  function flatRoof(s, set, up, y) { // the modern house: a white slab with a thin edge that reaches past the walls
    const has = (x, z) => x >= 0 && z >= 0 && x < N && z < N && (set.has(z * N + x) || up.has(z * N + x)), O = 0.32;
    set.forEach(i => {
      const x = i % N, z = (i / N) | 0, w = has(x - 1, z) ? 0 : O, e = has(x + 1, z) ? 0 : O, n = has(x, z - 1) ? 0 : O, q = has(x, z + 1) ? 0 : O;
      s.at(new T.BoxGeometry(1 + w + e, 0.16, 1 + n + q), C.trim, x + 0.5 + (e - w) / 2, y + 0.08, z + 0.5 + (q - n) / 2);
      s.at(new T.BoxGeometry(1 + (w + e) * 0.6, 0.02, 1 + (n + q) * 0.6), '#bdb4a8', x + 0.5 + (e - w) * 0.3, y + 0.17, z + 0.5 + (q - n) * 0.3);
    });
    const edge = (ax, d) => { for (let r = 0; r < N; r++) for (let q = 0; q < N;) { const at = k => ax ? [k, r] : [r, k], out = k => { const [x, z] = at(k); return k < N && set.has(z * N + x) && !has(x + (ax ? 0 : d), z + (ax ? d : 0)); }; if (!out(q)) { q++; continue; } let e = q; while (out(e + 1)) e++;
      const c = r + 0.5 + d * (0.5 + O), [x0, z0] = at(q - 1), [x1, z1] = at(e + 1), a = q - (has(x0, z0) ? 0 : O), b = e + 1 + (has(x1, z1) ? 0 : O); if (ax) s.box(C.trim, a - 0.03, y - 0.02, c - 0.09, b + 0.03, y + 0.27, c + 0.05, 0.045); else s.box(C.trim, c - 0.09, y - 0.02, a - 0.03, c + 0.05, y + 0.27, b + 0.03, 0.045); q = e + 1; } };
    for (const ax of [true, false]) for (const d of [-1, 1]) edge(ax, d);
    const open = [...set].filter(i => { const x = i % N, z = (i / N) | 0; return has(x + 1, z) && set.has(z * N + x + 1) && set.has((z + 1) * N + x) && set.has((z + 1) * N + x + 1); }); // room for two solar panels
    open.filter(i => (i % N) % 2 === 0 && ((i / N) | 0) % 3 === 1).slice(0, 3).forEach(i => { const x = i % N + 1, z = ((i / N) | 0) + 1; s.box('#355a86', x - 0.8, y + 0.3, z - 0.5, x + 0.8, y + 0.35, z + 0.5, 0.02, 0.22); s.box(C.steel, x - 0.6, y + 0.15, z - 0.45, x + 0.6, y + 0.36, z - 0.4, 0.02); });
  }
  function hipRoof(s, L, set, up, y) { // the Japanese house: slopes rise from every edge and meet in ridges; L collects its tiles
    const O = 0.5, K = 0.52, CAP = up.size ? 1.15 : 2.2, all = i => set.has(i) || up.has(i), out = [];
    for (let z = -1; z <= N; z++) for (let x = -1; x <= N; x++) if (!(x >= 0 && z >= 0 && x < N && z < N && all(z * N + x))) { let near = false; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const X = x + a, Z = z + b; if (X >= 0 && Z >= 0 && X < N && Z < N && all(Z * N + X)) near = true; } if (near) out.push([x, z]); }
    const dist = (x, z) => { let d = 9, ax = 0, sg = 1; for (const [a, b] of out) { const dx = Math.max(a - x, x - a - 1, 0), dz = Math.max(b - z, z - b - 1, 0), inX = dx - (x < a || x > a + 1 ? 0 : 1), m = Math.max(dx, dz); if (m < d - 1e-6) { d = m; ax = dx >= dz ? 0 : 1; sg = ax ? (z < b ? -1 : 1) : (x < a ? -1 : 1); } } return [d, ax, sg]; };
    // distance from the eaves, which hang half a metre out: inside the walls it is that plus the way in, outside it runs down to 0
    const edgeD = (x, z) => { let inside = false; const X = Math.floor(x), Z = Math.floor(z); if (X >= 0 && Z >= 0 && X < N && Z < N && all(Z * N + X)) inside = true; if (inside) { const q = dist(x, z); return [q[0] + O, q[1], q[2]]; }
      let d = 9, ax = 0, sg = 1; for (const i of set) { const a = i % N, b = (i / N) | 0, dx = Math.max(a - x, x - a - 1, 0), dz = Math.max(b - z, z - b - 1, 0), m = Math.max(dx, dz); if (m < d - 1e-6) { d = m; ax = dx >= dz ? 0 : 1; sg = ax ? (z < b ? 1 : -1) : (x < a ? 1 : -1); } } return [O - d, ax, sg]; };
    const q = 0.25, H = (x, z) => y - 0.12 + Math.min(CAP, Math.max(0, edgeD(x, z)[0]) * K), cells = [], memo = {}, hh = (i, j) => memo[i + ',' + j] ?? (memo[i + ',' + j] = H(clamp(i * q, -O, N + O) + (0), j * q));
    for (let j = -2; j < N * 4 + 2; j++) for (let i = -2; i < N * 4 + 2; i++) { const x = (i + 0.5) * q, z = (j + 0.5) * q, X = Math.floor(x), Z = Math.floor(z); if (X >= 0 && Z >= 0 && X < N && Z < N && up.has(Z * N + X)) continue; const e = edgeD(x, z); if (e[0] > 0.01) cells.push([i, j, x, z, e]); }
    const inC = new Set(cells.map(c => c[0] + ',' + c[1]));
    for (const [i, j] of cells) {
      const a = [i * q, hh(i, j), j * q], b = [(i + 1) * q, hh(i + 1, j), j * q], c = [(i + 1) * q, hh(i + 1, j + 1), (j + 1) * q], d = [i * q, hh(i, j + 1), (j + 1) * q]; s.quad('#565d69', a, d, c, b);
      const lip = (p, r) => s.quad(C.wood2, [p[0], p[1] - 0.13, p[2]], [r[0], r[1] - 0.13, r[2]], r, p); if (!inC.has(i + ',' + (j + 1))) lip(d, c); if (!inC.has(i + ',' + (j - 1))) lip(b, a); if (!inC.has((i + 1) + ',' + j)) lip(c, b); if (!inC.has((i - 1) + ',' + j)) lip(a, d);
      if (((i + j) & 1) === 0) s.quad(C.trim, [a[0], a[1] - 0.13, a[2]], [b[0], b[1] - 0.13, b[2]], [c[0], c[1] - 0.13, c[2]], [d[0], d[1] - 0.13, d[2]]); else s.quad(C.trim, [a[0], a[1] - 0.13, a[2]], [b[0], b[1] - 0.13, b[2]], [c[0], c[1] - 0.13, c[2]], [d[0], d[1] - 0.13, d[2]]);
    }
    const an = Math.atan(K); // one rounded tile on every cell, in rows that overlap down the slope
    for (const [i, j, x, z, e] of cells) { const flat = e[0] * K > CAP - 0.02, ax = e[1], along = ax ? i : j, row = Math.round(e[0] / q - 0.5); if (flat) { L.push([x, y - 0.12 + CAP + 0.02, z, 0, 0, 0, (i + j) & 3]); continue; }
      const sh = row & 1 ? 0.02 : -0.02, py = y - 0.12 + e[0] * K + 0.035; L.push(ax ? [x + sh, py, z, e[2] * an * 0.82 * 1, 0, 0, (along * 7 + row * 5) & 7] : [x, py, z + sh, 0, Math.PI / 2, -e[2] * an * 0.82, (along * 7 + row * 5) & 7]); }
    // caps along the hips and ridges: where two slopes meet, a row of round tiles
    for (let j = -2; j <= N * 4 + 2; j++) for (let i = -2; i <= N * 4 + 2; i++) { const x = i * q, z = j * q, X = Math.floor(x), Z = Math.floor(z); if (X >= 0 && Z >= 0 && X < N && Z < N && up.has(Z * N + X)) continue; const m = edgeD(x, z)[0]; if (m < 0.05 || m * K > CAP - 0.02) continue; const w = 0.13, h = [edgeD(x - w, z)[0], edgeD(x + w, z)[0], edgeD(x, z - w)[0], edgeD(x, z + w)[0]], lowX = h[0] < m - 0.05 && h[1] < m - 0.05, lowZ = h[2] < m - 0.05 && h[3] < m - 0.05;
      const D = [[-w, -w], [w, -w], [w, w], [-w, w]].map(([a, b]) => edgeD(x + a, z + b)[0]), py = y - 0.12 + m * K + 0.07; let ry = null, tilt = 0;
      if (lowX && !lowZ) ry = Math.PI / 2; else if (lowZ && !lowX) ry = 0; else for (let k = 0; k < 4; k++) if (D[k] > m + 0.09 && D[(k + 2) % 4] < m - 0.09 && D[(k + 1) % 4] < m - 0.05 && D[(k + 3) % 4] < m - 0.05) { ry = [Math.PI * 0.75, Math.PI / 4, -Math.PI / 4, -Math.PI * 0.75][k]; tilt = Math.atan(K / Math.SQRT2); }
      if (ry !== null) s.at(sup(0.7, 12, 8), C.slate2, x, py, z, 0, ry, tilt, [tilt ? 0.44 : 0.32, 0.17, 0.2]); }
  }

  const ROOFER = { modern: (s, L, ...a) => flatRoof(s, ...a), japan: hipRoof }; // one builder for each style in ROOFS (craft.js)

  // ---- Renderer --------------------------------------------------------------------------------
  // While something moves, one quick picture a frame; when the view rests, soft light gathers over about a second and fades in.
  const R = { ok: false }; let wallG, wallKey = '', ren, cv, scene, over, cam, sun, sky, pts, M, small, MAX, HOLD = 10, stillG, houseG, roofG, pieceG, planG, gard, grassI, leafG;
  let one, acc, mov, mixQ, outQ, qc, quality, samples = 0, stale = true, busy = 0, lastT = 0, slow = 0, dirty = true, sp = [0, 0], sk = [0.9, 0.35], az = Math.PI / 4, el = 0.62, view = null, sig = '', light = '', sizeSig = '', MID, RAD, panes = [], pool = new Map(), pops = [], envs = {}, tilesG, bladeAt, still = false, lotM, spotAt = null, seen = null; // spotAt: what the finished view looks at: { x, z, w, h }; seen: where the camera looks now
  const LIGHT = { day: { sun: '#ffe9c8', si: 3.1, dir: [-0.62, 1, 0.72], sky: '#dcecff', ki: 1.5, env: 0.62, pt: 0, glow: 0 }, dusk: { sun: '#ffa566', si: 3.5, dir: [-1.05, 0.72, 0.72], sky: '#e6d8f8', ki: 1.75, env: 0.85, pt: 3.2, glow: 0.6 }, night: { sun: '#9db6ff', si: 0.75, dir: [-0.5, 1, 0.5], sky: '#8fa3e6', ki: 1.1, env: 0.9, pt: 7, glow: 1 } };
  function init(canvas, o) {
    if (!T) return false; N = o.N; WALL = o.WALL; STOREY = o.STOREY; cv = canvas; MID = V3(N / 2, 0.8, N / 2); RAD = N * 0.5 * 1.42 + RIM + 1;
    try { ren = new T.WebGLRenderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, powerPreference: 'high-performance' }); } catch (e) { return false; }
    small = matchMedia('(pointer:coarse)').matches; MAX = small ? 36 : 48; quality = small ? 0.62 : 0.8; if (o.cheap) { MAX = 1; quality = 0.35; } // ?render=cheap: no soft light, for a check on a machine without a graphics card
    ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFShadowMap; ren.shadowMap.autoUpdate = false; ren.setClearColor(0, 0); ren.autoClear = false;
    canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); }); canvas.addEventListener('webglcontextrestored', () => { fresh(); });
    scene = new T.Scene(); over = new T.Scene(); over.add(new T.HemisphereLight('#ffffff', '#cbbfae', 2.4)); { const l = new T.DirectionalLight('#fff', 1.4); l.position.set(-3, 6, 4); over.add(l); } cam = new T.PerspectiveCamera(24, 1, 4, 140);
    const std = o => new T.MeshStandardMaterial({ roughness: 0.82, ...o }), ghost = (c, a) => new T.MeshStandardMaterial({ color: c, transparent: true, opacity: a, roughness: 0.9, depthWrite: true });
    M = { plain: std({ vertexColors: true }), glow: std({ vertexColors: true, emissive: '#ffc970', emissiveIntensity: 0.35 }), glass: std({ color: '#cfe9f2', transparent: true, opacity: 0.34, roughness: 0.06, depthWrite: false, envMapIntensity: 1.5 }), pane: std({ color: '#a9cfdd', roughness: 0.12, envMapIntensity: 1.2 }), lit: std({ color: '#ffe0a0', roughness: 0.3, emissive: '#ffc46a', emissiveIntensity: 1.5 }),
      leaf: std({ roughness: 0.9 }), tile: std({ roughness: 0.75 }), plan: ghost('#4f8fe8', 0.42), planFloor: ghost('#a9cdf5', 0.3), planDoor: ghost('#f0a860', 0.5), planGlass: ghost('#58c4e0', 0.5), ok: ghost('#fff2cf', 0.72), bad: ghost('#f0705a', 0.6) };
    MAKE_ENV(); lights(); ground(); quads(); return (R.ok = true);
  }
  function MAKE_ENV() {
    const pm = new T.PMREMGenerator(ren);
    for (const [k, a, b, c] of [['day', '#9fd4f5', '#f4fbff', '#dfe8c8'], ['dusk', '#8f8fd0', '#ffc39a', '#b98a78'], ['night', '#18244c', '#3a4a80', '#1c2338']]) {
      const s = new T.Scene(), g = new T.SphereGeometry(10, 32, 24), P = g.attributes.position, q = new Float32Array(P.count * 3), A = new T.Color(a), B = new T.Color(b), D = new T.Color(c), t = new T.Color();
      for (let i = 0; i < P.count; i++) { const y = P.getY(i) / 10; if (y > 0) t.lerpColors(B, A, Math.min(1, y * 1.5)); else t.lerpColors(B, D, Math.min(1, -y * 5)); q.set([t.r, t.g, t.b], i * 3); }
      g.setAttribute('color', new T.BufferAttribute(q, 3)); s.add(new T.Mesh(g, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide }))); envs[k] = pm.fromScene(s, 0.02).texture;
    }
  }
  function lights() {
    const dl = () => { const l = new T.DirectionalLight(0xffffff, 1), s = l.shadow; l.castShadow = true; s.mapSize.set(small ? 1024 : 2048, small ? 1024 : 2048); s.autoUpdate = false; s.bias = -0.0005; s.normalBias = 0.03; Object.assign(s.camera, { left: -RAD, right: RAD, top: RAD, bottom: -RAD, near: 1, far: 50 }); l.target.position.copy(MID); scene.add(l, l.target); return l; };
    sun = dl(); sky = dl(); pts = [0, 1, 2, 3].map(() => { const p = new T.PointLight('#ffbd70', 0, 6.5, 1.7); scene.add(p); return p; });
  }
  function picture(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }
  function ground() { // the island, its lot marked by a soft check, grass and garden
    stillG = new T.Group(); houseG = new T.Group(); roofG = new T.Group(); pieceG = new T.Group(); planG = new T.Group(); scene.add(stillG, houseG, planG); wallG = new T.Group(); houseG.add(wallG, roofG, pieceG);
    const put = (g, m, y, sh) => { const o = new T.Mesh(g, m); o.position.set(N / 2, y, N / 2); o.receiveShadow = true; o.castShadow = !!sh; stillG.add(o); return o; }, S = N + 2 * RIM;
    put(plate(S - 0.2, S - 0.2, 0.62, 1.1, 0.28), new T.MeshStandardMaterial({ color: C.soil, roughness: 0.95 }), -0.82); put(plate(S, S, 0.34, 1.3, 0.15), new T.MeshStandardMaterial({ color: C.grass, roughness: 0.95 }), -0.34);
    const tx = picture(1024, (g, w) => { const q = w / N; g.clearRect(0, 0, w, w); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { g.fillStyle = (x + y) & 1 ? 'rgba(255,255,220,0.17)' : 'rgba(60,110,40,0.05)'; g.beginPath(); if (g.roundRect) g.roundRect(x * q + 2, y * q + 2, q - 4, q - 4, 12); else g.rect(x * q + 2, y * q + 2, q - 4, q - 4); g.fill(); } });
    const lot = new T.Mesh(new T.PlaneGeometry(N, N), new T.MeshStandardMaterial({ map: tx, transparent: true, roughness: 0.95, depthWrite: false })); lot.rotation.x = -Math.PI / 2; lot.position.set(N / 2, 0.012, N / 2); lot.receiveShadow = true; stillG.add(lot); lotM = lot;
    leafG = new T.IcosahedronGeometry(1, 0); leafG.setAttribute('normal', leafG.attributes.position.clone());
    gard = garden().map(p => { const g = new T.Group(), a = new T.Mesh(p.o.geo(), M.plain); a.castShadow = a.receiveShadow = true; g.add(a, copies(leafG, p.L, M.leaf)); stillG.add(g); return { g, nx: p.nx, nz: p.nz, L: p.L, geo: a.geometry }; });
    const blade = new Shape(); for (const [a, x, z, r] of [[0, 0, 0, 0], [1.5, 0.04, 0.01, 0.3], [3.7, -0.035, 0.02, -0.3]]) blade.at(new T.ConeGeometry(0.02, 0.15, 3, 1, true), '#fff', x, 0.07, z, 0, a, r);
    const g1 = new T.Color('#86b558'), g2 = new T.Color('#b6d67e'), c = new T.Color(), o = new T.Object3D(), n = small ? 1000 : 2600; seed = 5; bladeAt = [];
    for (let i = 0; i < n; i++) { const x = -RIM * 0.8 + rnd() * (N + RIM * 1.6), z = -RIM * 0.8 + rnd() * (N + RIM * 1.6); o.position.set(x, 0, z); o.rotation.set(0, rnd() * TAU, 0); o.scale.setScalar(0.55 + rnd() * 0.6); o.updateMatrix(); bladeAt.push({ m: o.matrix.clone(), c: c.lerpColors(g1, g2, rnd()).clone(), i: x >= 0 && z >= 0 && x < N && z < N ? Math.floor(z) * N + Math.floor(x) : -1 }); }
    grassI = new T.InstancedMesh(blade.geo(), M.leaf, n); grassI.receiveShadow = true; grassI.frustumCulled = false; bladeAt.forEach((b, i) => { grassI.setMatrixAt(i, b.m); grassI.setColorAt(i, b.c); }); stillG.add(grassI);
  }
  function mow(B) { let k = 0; for (const b of bladeAt) { if (b.i >= 0 && (B.ground[b.i] || B.struct[b.i] || B.obj[b.i])) continue; grassI.setMatrixAt(k, b.m); grassI.setColorAt(k++, b.c); } grassI.count = k; grassI.instanceMatrix.needsUpdate = true; grassI.instanceColor.needsUpdate = true; }
  function quads() {
    const quad = (fs, u, b) => { const m = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: fs, depthTest: false, depthWrite: false, toneMapped: false, ...b })); m.frustumCulled = false; const s = new T.Scene(); s.add(m); return { s, m: m.material }; };
    qc = new T.Camera();
    mixQ = quad('uniform sampler2D t;varying vec2 v;void main(){gl_FragColor=texture2D(t,v);}', { t: { value: null } }, { transparent: true, blending: T.CustomBlending, blendSrc: T.ConstantAlphaFactor, blendDst: T.OneMinusConstantAlphaFactor, blendSrcAlpha: T.ConstantAlphaFactor, blendDstAlpha: T.OneMinusConstantAlphaFactor });
    outQ = quad('uniform sampler2D t,m;uniform float k;varying vec2 v;vec3 f(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}void main(){vec4 c=k>=1.?texture2D(t,v):k<=0.?texture2D(m,v):mix(texture2D(m,v),texture2D(t,v),k);float a=clamp(c.a,0.,1.);vec3 x=c.rgb/max(a,1e-4);x=mix(f(x*.86),1.-exp(-x*1.3),.45);float l=dot(x,vec3(.3,.6,.1));x=clamp(mix(vec3(l),x,1.12),0.,1.);x=pow(x,vec3(1./2.2));gl_FragColor=vec4(x*a,a);}', { t: { value: null }, m: { value: null }, k: { value: 0 } }, { blending: T.NoBlending });
  }
  function fit() { // the canvas always covers the same rectangle as the game's own
    const w = cv.clientWidth || 1, h = cv.clientHeight || 1, r = Math.min(devicePixelRatio || 1, 2, Math.sqrt((small ? 1.5e6 : 2.6e6) / (w * h))), k = [w, h, r].join(); if (k === sizeSig) return; sizeSig = k;
    ren.setPixelRatio(r); ren.setSize(w, h, false); const W = Math.max(2, Math.floor(w * r)), H = Math.max(2, Math.floor(h * r)), t = { type: T.HalfFloatType }; [one, acc, mov].forEach(q => q && q.dispose());
    one = new T.WebGLRenderTarget(W, H, t); acc = new T.WebGLRenderTarget(W, H, { ...t, depthBuffer: false }); mov = new T.WebGLRenderTarget(Math.floor(W * quality), Math.floor(H * quality), { ...t, samples: small ? 2 : 4 }); wake();
  }
  const wake = () => { busy = performance.now(); samples = 0; dirty = true; }, fresh = () => { stale = true; wake(); };

  // ---- What stands on the lot now ----------------------------------------------------------------
  const ids = new WeakMap(); let idN = 0; const idOf = o => { if (!o) return 0; if (!ids.has(o)) ids.set(o, ++idN); return ids.get(o); };
  const empty = g => { for (const c of [...g.children]) { g.remove(c); if (c.userData.own) c.geometry.dispose(); if (c.isInstancedMesh) c.dispose(); } };
  const mesh = (geo, m, own, cast = true) => { const o = new T.Mesh(geo, m); o.castShadow = cast; o.receiveShadow = true; o.userData.own = own; return o; };
  const upper = S => !!S && (S.struct.some(Boolean) || S.ground.some(Boolean) || S.obj.some(Boolean));
  function spot(S, a) { const ob = S.obj[a], x = a % N + 0.5, z = ((a / N) | 0) + 0.5, j = ob.tail; return j === undefined ? [x, z] : [(x + j % N + 0.5) / 2, (z + ((j / N) | 0) + 0.5) / 2]; }
  function extent(v) { // the box round the house
    let x0 = N, z0 = N, x1 = -1, z1 = -1; for (const S of [v.b, v.b2]) for (let i = 0; i < N * N; i++) if (S.struct[i] || S.ground[i]) { const x = i % N, z = (i / N) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
    return x1 < 0 ? { x: N / 2, z: N / 2, w: N, h: 1 } : { x: (x0 + x1 + 1) / 2, z: (z0 + z1 + 1) / 2, w: Math.max(x1 - x0 + z1 - z0 + 2, 9), h: (upper(v.b2) ? STOREY : 0) + WALL + 1.2 };
  }
  function path(S, an) { // stepping stones from each front door to the edge of the lot
    const s = new Shape(); for (const d of an.doors) { const dx = d.outT[0] - d.i % N, dz = d.outT[1] - ((d.i / N) | 0); for (let k = 0; k < 24; k++) { const t = 0.95 + k * 0.62, x = d.i % N + 0.5 + dx * t + (k & 1 ? 0.09 : -0.09) * dz, z = ((d.i / N) | 0) + 0.5 + dz * t + (k & 1 ? 0.09 : -0.09) * dx, i = Math.floor(z) * N + Math.floor(x); if (x < 0.2 || z < 0.2 || x > N + 1 || z > N + 1) break; if (x < N && z < N && (S.struct[i] || S.obj[i])) break; s.blob(k % 3 ? '#e9dfce' : '#ddd0bc', x, 0.02, z, dx ? 0.5 : 0.72, 0.07, dx ? 0.72 : 0.5, 0.75); } } return s;
  }
  function rebuild(v) {
    lotM.visible = !v.full; spotAt = v.full ? extent(v) : null;
    const { b, b2, lvl, style } = v, full = !!v.full, two = upper(b2), showUp = two && (full || lvl === 1), levels = [b]; if (showUp || (lvl === 1 && !full)) levels.push(b2);
    const wk = levels.map(S => S.struct.join() + S.ground.join('') + (full || lvl === S.lv ? JSON.stringify(S.paint) : '')).join('|') + [v.cam * !full, full, style, lvl, b.obj.map(o => o && o.t === 'stairs' ? 1 : 0).join('')], same = wk === wallKey; wallKey = wk; // only furniture moved: the walls and the roof stay as they are
    if (!same) { empty(wallG); empty(roofG); panes = []; } empty(planG); mow(b);
    const seen = new Set(), anim = !v.quiet;
    const gone = []; for (const [k, p] of pool) { const [l, i, t, r, o] = k.split(','), S = levels[+l], ob = S && S.obj[+i]; if (!ob || ob.head !== undefined || [ob.t, ob.r, ob.on].join() !== [t, r, o].join()) gone.push({ k, p, t, l }); }
    levels.forEach((S, lv) => {
      const y0 = lv * STOREY, whole = full || (lvl === 1 && lv === 0), geos = [], an = v.analyze(S), glass = {}, tall = cutaway(S, b, v.cam);
      if (!same) house(S, geos, i => glass[i] || (glass[i] = new Shape()), { full: whole, tall, style, y0 }); geos.forEach(g => wallG.add(mesh(g, M.plain, true)));
      for (const i in glass) { if (glass[i].empty) continue; const g = glass[i].geo(); g.translate(0, y0, 0); const m = mesh(g, full ? M.pane : M.glass, true, false); m.receiveShadow = false; wallG.add(m); if (full) panes.push({ m, k: an.winIdx[i] ?? 0, lv }); }
      for (let i = 0; i < N * N; i++) { // furniture keeps its mesh from one rebuild to the next, so a new piece can pop in
        const ob = S.obj[i]; if (!ob || ob.head !== undefined) continue; const key = [lv, i, ob.t, ob.r, ob.on].join(); seen.add(key); if (pool.has(key) && !gone.some(q => q.k === key)) { pool.get(key).position.y = y0 + (ob.t === 'stairs' ? 0 : BASE); continue; }
        const [x, z] = spot(S, i), ry = -ob.r * Math.PI / 2, g = anim ? gone.findIndex(q => q.t === ob.t && q.l === String(lv) && pool.has(q.k)) : -1;
        if (g >= 0) { const { k, p } = gone.splice(g, 1)[0]; pool.delete(k); pool.set(key, p); pops = pops.filter(q => q.o !== p); p.scale.setScalar(1); let a = p.rotation.y; while (a - ry > Math.PI) a -= TAU; while (ry - a > Math.PI) a += TAU; pops.push({ o: p, t: performance.now(), from: [p.position.x, p.position.z, a], to: [x, z, ry] }); continue; }
        const p = piece(ob.t, ob.on); p.position.set(x, y0 + (ob.t === 'stairs' ? 0 : BASE), z); p.rotation.y = ry; pieceG.add(p); pool.set(key, p); if (anim) pops.push({ o: p, t: performance.now() });
      }
      if (full && !same) { const { set, up } = roofTiles(S, an, lv === 0 && two ? b2 : null); if (set.size) { const s = new Shape(), y = y0 + WALL, L = []; ROOFER[style](s, L, set, up, y); if (L.length) roofG.add(tiles(L, M.tile)); roofG.add(mesh(s.geo(), M.plain, true)); } }
      if (full && !lv && !same) { const s = path(S, an); if (!s.empty) wallG.add(mesh(s.geo(), M.plain, true)); }
      if (v.plan && v.plan[lv] && lv === lvl && !full) drawing(v.plan[lv], S, y0, style);
    });
    for (const [k, p] of pool) if (!seen.has(k)) { pieceG.remove(p); pool.delete(k); }
    const rooms = [...v.analyze(b).roomPts.map(r => [r.cx, 1.5, r.cy]), ...(showUp ? v.analyze(b2).roomPts.map(r => [r.cx, 1.5 + STOREY, r.cy]) : [])]; pts.forEach((p, i) => { const r = rooms[i]; p.userData.on = !!r; if (r) p.position.set(...r); });
    light = ''; fresh();
  }
  function tiles(L, mat) {
    if (!tilesG) tilesG = sup(0.5, 10, 6); const m = new T.InstancedMesh(tilesG, mat, L.length), o = new T.Object3D(), c = new T.Color(), k = ['#5f6672', '#636a76', '#5b626e', '#666d79', '#5f6672', '#626975', '#5d6470', '#646b77']; o.rotation.order = 'YXZ'; o.scale.set(0.29, 0.075, 0.32);
    L.forEach((q, i) => { o.position.set(q[0], q[1], q[2]); o.quaternion.identity(); if (q[4]) { o.rotation.set(0, 0, 0); o.quaternion.setFromEuler(new T.Euler(0, 0, q[5])).multiply(new T.Quaternion().setFromEuler(new T.Euler(0, Math.PI / 2, 0))); } else o.quaternion.setFromEuler(new T.Euler(q[3] * -1, 0, 0)); o.updateMatrix(); m.setMatrixAt(i, o.matrix); m.setColorAt(i, c.set(k[q[6]])); }); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; return m;
  }
  function drawing(P, S, y0, style) { // the client's drawing, where the house does not follow it yet
    const w = new Shape(), f = new Shape(), d = new Shape(), g = new Shape(), like = { struct: P.struct };
    for (let i = 0; i < N * N; i++) {
      const x = i % N + 0.5, z = ((i / N) | 0) + 0.5, t = P.struct[i];
      if (t && S.struct[i] !== t) { const ax = alongX(like, i % N, (i / N) | 0); if (t === 'wall') w.box('#fff', x - 0.46, 0.01, z - 0.46, x + 0.46, 0.5, z + 0.46, 0.08); else { const q = t === 'door' ? d : g, h = t === 'door' ? 1.5 : 1.3, y = t === 'window' ? 0.55 : 0.02; q.box('#fff', x - 0.46, 0.01, z - 0.46, x + 0.46, 0.06, z + 0.46, 0.02); if (ax) q.box('#fff', x - 0.42, y, z - 0.06, x + 0.42, h, z + 0.06, 0.04); else q.box('#fff', x - 0.06, y, z - 0.42, x + 0.06, h, z + 0.42, 0.04); } }
      else if (P.ground[i] && !S.ground[i]) f.box('#fff', x - 0.44, 0.012, z - 0.44, x + 0.44, 0.04, z + 0.44, 0.012);
      const po = P.obj[i]; if (po && !(S.obj[i] && S.obj[i].t === po.t)) { const st = v3step(po.t, po.r), p = mesh(baked(po.t).o, M.plan, false, false); p.position.set(x + st[0] / 2, y0 + 0.05, z + st[1] / 2); p.rotation.y = -po.r * Math.PI / 2; p.receiveShadow = false; planG.add(p); }
    }
    for (const [q, m] of [[w, M.plan], [f, M.planFloor], [d, M.planDoor], [g, M.planGlass]]) if (!q.empty) { const geo = q.geo(); geo.translate(0, y0, 0); const o = mesh(geo, m, true, false); o.receiveShadow = false; planG.add(o); }
  }
  let v3step = () => [0, 0]; // where the second tile of a big piece lies: index.html's footStep
  function piece(t, isOn) { const k = baked(t), g = new T.Group(); g.add(mesh(k.o, M.plain)); if (k.g) g.add(mesh(k.g, isOn === false ? M.plain : M.glow, false, false)); return g; }

  // ---- Marks that follow the pointer: drawn over the finished picture, so it never has to start again -------
  let ovSig = '', ring, tileM, ghostM, hoverM;
  let plotM = null; // the edge of your own land
  function marks(v) {
    const s = JSON.stringify([v.cursor, v.ghost, v.hover, v.sel, v.lvl, v.cam, v.plot]); if (s === ovSig) return; ovSig = s; dirty = true; for (const o of [ring, tileM, ghostM, hoverM, plotM]) if (o) { over.remove(o); if (o.userData.own) o.geometry.dispose(); } ring = tileM = ghostM = hoverM = plotM = null; const y0 = v.lvl * STOREY + 0.1, S = v.lvl ? v.b2 : v.b;
    const frame = (x0, z0, x1, z1, col) => { const q = new Shape(), t = 0.07; q.box('#fff', x0, 0, z0, x1, 0.03, z0 + t, 0.014).box('#fff', x0, 0, z1 - t, x1, 0.03, z1, 0.014).box('#fff', x0, 0, z0, x0 + t, 0.03, z1, 0.014).box('#fff', x1 - t, 0, z0, x1, 0.03, z1, 0.014); const m = new T.Mesh(q.geo(), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.95, depthTest: false })); m.position.y = y0; m.userData.own = true; over.add(m); return m; };
    if (v.plot && !v.full) plotM = frame(v.plot[0], v.plot[0], v.plot[1], v.plot[1], '#fffaf2');
    if (v.sel) { const [a, bad] = v.sel, ob = S.obj[a]; if (ob) { const j = ob.tail === undefined ? a : ob.tail, x = [a % N, j % N], z = [(a / N) | 0, (j / N) | 0]; ring = frame(Math.min(...x) - 0.04, Math.min(...z) - 0.04, Math.max(...x) + 1.04, Math.max(...z) + 1.04, bad ? '#e2543f' : '#ff9a3c'); } }
    if (v.cursor) tileM = frame(v.cursor.x + 0.02, v.cursor.y + 0.02, v.cursor.x + 0.98, v.cursor.y + 0.98, v.cursor.bad ? '#e2543f' : '#ffc34a');
    if (v.ghost) {
      const g = v.ghost, m = g.bad ? M.bad : M.ok; let geo; if (g.type === 'floor') geo = new Shape().box('#fff', 0.03, 0, 0.03, 0.97, 0.05, 0.97, 0.02).geo(); else if (g.layer === 'struct') { const q = new Shape(); if (g.type === 'wall') q.box('#fff', 0.1, 0, 0.1, 0.9, 0.9, 0.9, 0.12); else opening(q, q, g.type, 0.5, 0.5, alongX(S, g.x, g.y), false, 0, v.style); geo = q.geo(); } else geo = baked(g.type).o;
      ghostM = new T.Mesh(geo, m); ghostM.userData.own = geo !== (BAKED[g.type] || {}).o; if (g.layer === 'obj') { const st = v3step(g.type, g.rot); ghostM.position.set(g.x + 0.5 + st[0] / 2, y0, g.y + 0.5 + st[1] / 2); ghostM.rotation.y = -g.rot * Math.PI / 2; } else ghostM.position.set(g.x, y0, g.y); over.add(ghostM);
    }
    if (v.hover) { const q = new Shape(); for (const k of v.hover.keys) { const [i, d] = k.split(':').map(Number), x = i % N + 0.5, z = ((i / N) | 0) + 0.5, [nx, nz] = DIRS[d], h = heightOf(v, S, i), m = THICK / 2 + 0.03; if (nz) q.at(new T.BoxGeometry(1, h - 0.08, 0.02), '#fff', x, h / 2, z + nz * m); else q.at(new T.BoxGeometry(0.02, h - 0.08, 1), '#fff', x + nx * m, h / 2, z); } hoverM = new T.Mesh(q.geo(), new T.MeshBasicMaterial({ color: v.hover.col || '#ffffff', transparent: true, opacity: 0.72 })); hoverM.position.y = v.lvl * STOREY; hoverM.userData.own = true; over.add(hoverM); }
  }
  const tallOf = new WeakMap();
  function heightOf(v, S, i) { if (v.full) return WALL; const k = S.rev + '/' + v.cam; let q = tallOf.get(S); if (!q || q.k !== k) tallOf.set(S, q = { k, t: cutaway(S, S, v.cam) }); return q.t[i] ? EDIT : LOW; }

  // ---- A frame -------------------------------------------------------------------------------------
  const camAz = c => Math.PI / 4 + c * Math.PI / 2;
  function look(v) { // the point in the middle and how many logical px a metre takes: the lot while you build, the house itself once it is finished
    if (!v.full || !spotAt) return { x: N / 2, z: N / 2, y: v.lvl === 1 && !v.full ? 1.6 : 0.5, px: 66 * v.zoom };
    const q = spotAt, a = Math.SQRT1_2 * q.w + 1.6; return { x: q.x, z: q.z, y: q.h * 0.42, px: Math.min(v.fitW / a, v.fitH / (a * Math.sin(el) + q.h * Math.cos(el)), 120) * v.zoom };
  }
  function aim(v) {
    const { x: X, z: Z, y, px } = seen || (seen = look(v)), d = v.H / (2 * Math.tan(Math.PI * 12 / 180) * px); cam.aspect = v.W / v.H; cam.near = Math.max(1, d - 26); cam.far = d + 30;
    cam.position.set(X + Math.sin(az) * Math.cos(el) * d, y + Math.sin(el) * d, Z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(X, y, Z); cam.updateMatrixWorld();
  }
  const offset = (v, jx, jy) => { const w = one.width, h = one.height, k = w / v.W; cam.setViewOffset(w, h, -v.panX * k + jx, (v.H / 2 - v.cy - v.panY) * k + jy, w, h); cam.updateProjectionMatrix(); };
  const point = (sx, sy, a, r) => { const l = LIGHT[light]; sun.position.copy(MID).addScaledVector(V3(l.dir[0] + sx, l.dir[1], l.dir[2] + sy).normalize(), 24); sky.position.copy(MID).add(V3(Math.cos(a) * r, Math.sqrt(1 - r * r), Math.sin(a) * r).multiplyScalar(24)); };
  const shade = (a, b) => { sun.shadow.needsUpdate = a; sky.shadow.needsUpdate = b; ren.shadowMap.needsUpdate = a || b; };
  function setLight(k) { if (k === light) return; light = k; const l = LIGHT[k]; sun.color.set(l.sun); sun.intensity = l.si; sky.color.set(l.sky); sky.intensity = l.ki; scene.environment = envs[k]; scene.environmentIntensity = l.env; M.glow.emissiveIntensity = Math.max(0.35, l.glow * 1.6); pts.forEach(p => { p.visible = l.pt > 0; p.intensity = p.userData.on ? l.pt : 0; }); // by day the room lamps cost nothing
    fresh(); }
  // v: { b, b2, lvl, cam, zoom, panX, panY, cy, W, H, full, lift, style, light, plan, glowT, glowDelay, cursor, ghost, hover, sel, analyze, step, spin }
  function show(v) {
    if (!R.ok) return; fit(); v3step = v.step; view = v; const now = performance.now(), dt = Math.min(50, now - lastT); lastT = now;
    const s = [idOf(v.b), v.b.rev, idOf(v.b2), v.b2.rev, v.lvl, v.cam, !!v.full, v.style, v.plan ? idOf(v.plan) : 0].join(), was = sig.split(','), swap = was[0] !== String(idOf(v.b)) || !!was[6] !== !!v.full; const first = !sig || was[0] !== String(idOf(v.b)); if (s !== sig) { rebuild({ ...v, quiet: swap || !sig }); sig = s; }
    setLight(v.light); let mv = false; const want = camAz(v.cam) + (v.spin || 0), d = ((want - az + Math.PI) % TAU + TAU) % TAU - Math.PI; if (Math.abs(d) > 0.0008 && !still) { az += d * (1 - Math.exp(-dt / 90)); mv = true; } else if (d) { az = want; mv = Math.abs(d) > 1e-6; }
    { const to = look(v), q = still || !seen || first ? 1 : 1 - Math.exp(-dt / 110); if (!seen) seen = to; for (const k in to) { const e = to[k] - seen[k]; if (Math.abs(e) > (k === 'px' ? 0.05 : 0.002)) { seen[k] += e * q; mv = true; } else seen[k] = to[k]; } }
    const pose = [v.panX, v.panY, v.cy, v.W, v.H].join(); if (pose !== view0) { view0 = pose; mv = true; }
    const k = v.full ? clamp(v.lift, 0, 1) : 1, sy = 0.72 + 0.28 * k; if (houseG.scale.y !== sy) { houseG.scale.y = sy; stale = mv = true; } const ry = (1 - k) * 4; if (roofG.position.y !== ry) { roofG.position.y = ry; roofG.visible = k > 0.12; stale = mv = true; }
    for (const p of panes) { const m = v.glowT > p.k * v.glowDelay ? M.lit : M.pane; if (p.m.material !== m) { p.m.material = m; mv = true; } }
    if (pops.length) { for (const p of pops) { const q = Math.min(1, (now - p.t) / (p.to ? 150 : 260)); if (p.to) { const e = still ? 1 : 1 - (1 - q) ** 3, m = k => p.from[k] + (p.to[k] - p.from[k]) * e; p.o.position.x = m(0); p.o.position.z = m(1); p.o.rotation.y = m(2); p.done = e === 1; continue; } p.o.scale.setScalar(q < 1 && !still ? 1 + 0.12 * Math.sin(q * Math.PI) - (1 - q) * 0.35 : 1); p.done = q === 1 || still; } pops = pops.filter(p => !p.done); stale = mv = true; }
    for (const q of gard) { const near = q.nx * Math.sin(az) + q.nz * Math.cos(az) > 0.75 && !v.full; if (q.g.visible === near) { q.g.visible = !near; stale = mv = true; } }
    if (mv) wake(); marks(v); draw(v, now, dt);
  }
  let view0 = '';
  function present(v, k) { outQ.m.uniforms.k.value = k; ren.setRenderTarget(null); ren.clear(); ren.render(outQ.s, qc); if (over.children.length > 2) { offset(v, 0, 0); ren.clearDepth(); ren.render(over, cam); } dirty = false; }
  let lastK = 0;
  function draw(v, now, dt) {
    const rest = still || now - busy > 120; if (!rest) samples = 0;
    if (samples >= MAX) { if (dirty) { aim(v); present(v, lastK); } return; }
    aim(v);
    if (!rest || !samples) {
      point(0, 0, 0.9, 0.35); shade(stale, stale); stale = false; offset(v, 0, 0); ren.setRenderTarget(mov); ren.clear(); ren.render(scene, cam); outQ.m.uniforms.m.value = mov.texture; lastK = 0; present(v, 0); if (rest) samples = 1;
      if (!rest && dt < 49) { slow = dt > 21 ? slow + 1 : Math.max(0, slow - 0.5); if (slow > 9 && quality > 0.4) { quality = Math.max(0.4, quality * 0.82); slow = 0; mov.setSize(Math.floor(one.width * quality), Math.floor(one.height * quality)); } } // this phone is slower than we thought: a smaller moving picture
      return;
    }
    const i = samples - 1; offset(v, Math.random() - 0.5, Math.random() - 0.5); stale = true;
    if (!i || i % 2 === 0) sp = [(Math.random() - 0.5) * 0.28, (Math.random() - 0.5) * 0.28]; if (!i || i % 2) sk = [Math.random() * TAU, Math.sqrt(Math.random()) * 0.95]; point(...sp, ...sk); shade(!i || i % 2 === 0, !i || i % 2 === 1);
    ren.setRenderTarget(one); ren.clear(); ren.render(scene, cam); mixQ.m.uniforms.t.value = one.texture; mixQ.m.blendAlpha = 1 / (i + 1); ren.setRenderTarget(acc); ren.render(mixQ.s, qc); outQ.m.uniforms.t.value = acc.texture; samples++;
    if (i >= HOLD || still) { lastK = still ? 1 : Math.min(1, (i - HOLD + 1) / 10); present(v, lastK); } else if (dirty) present(v, lastK);
  }

  // ---- What is under the pointer -----------------------------------------------------------------
  const ray = T && new T.Raycaster();
  function shoot(mx, my) { if (!view || !one) return null; aim(view); offset(view, 0, 0); ray.setFromCamera(new T.Vector2(mx / view.W * 2 - 1, 1 - my / view.H * 2), cam); return ray.ray; }
  function floorAt(mx, my) { const r = shoot(mx, my); return r && r.intersectPlane(new T.Plane(V3(0, 1, 0), -(view.lvl * STOREY + BASE)), V3(0, 0, 0)); }
  function tileAt(mx, my) { const p = floorAt(mx, my); if (!p) return null; const x = Math.floor(p.x), y = Math.floor(p.z); return x < 0 || y < 0 || x >= N || y >= N ? null : { x, y }; }
  const bx = T && new T.Box3(), hit = T && V3(0, 0, 0);
  function wallAt(mx, my) { // the wall face under the pointer: { i, side }
    const r = shoot(mx, my), S = view && (view.lvl ? view.b2 : view.b); if (!r) return null; let best = null, bd = 1e9; const y0 = view.lvl * STOREY, t = THICK / 2;
    for (let i = 0; i < N * N; i++) { if (S.struct[i] !== 'wall') continue; const x = i % N, y = (i / N) | 0, h = heightOf(view, S, i), px = x + 0.5, pz = y + 0.5, w = on(S, x - 1, y), e = on(S, x + 1, y), n = on(S, x, y - 1), s = on(S, x, y + 1);
      for (const [a, b, c, d] of [[w ? x : px - t, pz - t, e ? x + 1 : px + t, pz + t], [px - t, n ? y : pz - t, px + t, s ? y + 1 : pz + t]]) { bx.min.set(a, y0, b); bx.max.set(c, y0 + h, d); if (!r.intersectBox(bx, hit)) continue; const q = hit.distanceTo(r.origin); if (q >= bd - 1e-6) continue; bd = q;
        const f = [Math.abs(hit.z - b), Math.abs(hit.x - c), Math.abs(hit.z - d), Math.abs(hit.x - a)], m = f.indexOf(Math.min(...f)); let side = m; if (f[m] > 0.01) { const vx = r.direction.x, vz = r.direction.z; side = (c - a > d - b) ? (vz < 0 ? 2 : 0) : (vx < 0 ? 1 : 3); } best = { i, side }; } }
    return best;
  }
  function pieceAt(mx, my) { // the first tile of the piece under the pointer, or -1
    const r = shoot(mx, my), S = view && (view.lvl ? view.b2 : view.b); if (!r) return -1; let best = -1, bd = 1e9; const y0 = view.lvl * STOREY;
    for (let i = 0; i < N * N; i++) { const ob = S.obj[i]; if (!ob || ob.head !== undefined) continue; const [x, z] = spot(S, i), g = baked(ob.t).o.boundingBox, q = ob.r & 1, c = [(g.max.x - g.min.x) / 2, (g.max.z - g.min.z) / 2]; bx.min.set(x - c[q], y0, z - c[1 - q]); bx.max.set(x + c[q], y0 + g.max.y, z + c[1 - q]); if (r.intersectBox(bx, hit)) { const d = hit.distanceTo(r.origin); if (d < bd) { bd = d; best = i; } } }
    return best;
  }
  function onScreen(x, y, z) { if (!view || !one) return [0, 0]; aim(view); offset(view, 0, 0); const p = V3(x, y, z).project(cam); return [(p.x + 1) / 2 * view.W, (1 - p.y) / 2 * view.H]; }

  // ---- Pictures for the tray, taken from the same models -----------------------------------------
  function icon(t) {
    const s = 168, rt = new T.WebGLRenderTarget(s, s, { samples: 4 }), sc = new T.Scene(), c = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 40), l = new T.DirectionalLight('#fff0dc', 2.6), b = new Uint8Array(s * s * 4), o = new Shape(), gl = new Shape(); l.position.set(-1.2, 2.5, 1.8); sc.add(l); sc.environment = envs.day; sc.environmentIntensity = 0.75;
    if (t === 'floor') { for (let i = 0; i < 3; i++) o.box(['#e4b985', '#dcae78', '#e9c292'][i], -0.7, 0, -0.7 + i * 0.47, 0.7, 0.14, -0.25 + i * 0.47, 0.03); } else if (t === 'wall') o.box(C.wall, -0.8, 0, -0.2, 0.8, 1.5, 0.2, 0.12); else if (['door', 'window', 'bigwindow'].includes(t)) opening(o, gl, t, 0, 0, true, true, 2.5, 'modern');
    if (!o.empty) { sc.add(new T.Mesh(o.geo(), M.plain)); if (!gl.empty) sc.add(new T.Mesh(gl.geo(), M.pane)); } else sc.add(piece(t));
    const q = new T.Box3().setFromObject(sc), m = q.getCenter(V3(0, 0, 0)), r = q.getSize(V3(0, 0, 0)).length() * 0.47; Object.assign(c, { left: -r, right: r, top: r, bottom: -r }); c.updateProjectionMatrix(); c.position.copy(m).add(t === 'bookshelf' || t === 'wardrobe' || t === 'fridge' || t === 'tv' ? V3(5, 3.2, 7) : V3(5, 4.5, 6)); c.lookAt(m);
    ren.setRenderTarget(rt); ren.clear(); ren.render(sc, c); ren.readRenderTargetPixels(rt, 0, 0, s, s, b); ren.setRenderTarget(null); rt.dispose();
    const w = document.createElement('canvas'); w.width = w.height = s; const x = w.getContext('2d'), d = x.createImageData(s, s);
    for (let y = 0; y < s; y++) for (let i = 0; i < s; i++) { const a = ((s - 1 - y) * s + i) * 4, e = (y * s + i) * 4, A = b[a + 3] / 255 || 1; for (let k = 0; k < 3; k++) d.data[e + k] = 255 * Math.min(1, b[a + k] / 255 / A) ** (1 / 2.2); d.data[e + 3] = b[a + 3]; } x.putImageData(d, 0, 0); return w.toDataURL();
  }

  // ---- For the first-person tour, which has its own scene and lights: everything in plain, cheap materials ------
  const leafGeos = {}, tourRoof = {};
  const TOUR = {
    pill: (r = 0.34) => rbox(1, 1, 1, r), board: (w, h, d, r) => rbox(w, h, d, r),
    leaf(t, i) { const k = t + i; if (!leafGeos[k]) { const s = new Shape(); LEAF[t][i].build(s); leafGeos[k] = s.geo(); } return leafGeos[k]; },
    roof(S, an, above, y, style, soft, tile) { // kept until its shape changes: the tour rebuilds the house for every lamp
      const { set, up } = roofTiles(S, an, above); for (const i of [...set]) if (!S.lv && S.obj[i] && S.obj[i].t === 'stairs') set.delete(i); if (!set.size) return null;
      const key = [style, y, [...set].join(), [...up].join()].join('/'), at = S.lv || 0; if (tourRoof[at] && tourRoof[at].key === key) return tourRoof[at].g;
      const s = new Shape(), L = [], g = new T.Group(); ROOFER[style](s, L, set, up, y); if (L.length) g.add(tiles(L, tile)); g.add(new T.Mesh(s.geo(), soft)); tourRoof[at] = { key, g }; return g;
    },
    yard(soft, leaf) { const g = new T.Group(), lg = leafG || new T.IcosahedronGeometry(1, 0); if (!leafG) lg.setAttribute('normal', lg.attributes.position.clone()); for (const p of garden()) g.add(new T.Mesh(p.o.geo(), soft), copies(lg, p.L, leaf)); return g; },
    path(S, an, soft) { const s = path(S, an); return s.empty ? null : new T.Mesh(s.geo(), soft); },
  };
  return Object.defineProperties(R, Object.getOwnPropertyDescriptors({ init, show, tileAt, wallAt, pieceAt, onScreen, icon, baked, LEAF, TOUR,
    settle(v, n = 24) { still = true; samples = 0; busy = -1e9; for (let i = 0; i <= n; i++) show(v); still = false; }, // a check asks for the finished picture at once
    get stats() { return { quality, samples, calls: ren && ren.info.render.calls, tris: ren && ren.info.render.triangles }; } }));
})();
