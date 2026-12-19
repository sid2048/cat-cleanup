// Level 1, "The Studio": the 80s living room + kitchen (couch, CRT corner, kitchen with sink, dining table).
import * as THREE from 'three';
import { PAL, PI, mat, basic, mesh, at, box, sph, cyl, cone, rand, shade, canvasTex, roomEnv } from '../gfx.js';
import { buildRetro } from '../retro.js';

export function buildApartment(K) {
  const { scene, W, col, colC, tag, furSurface, napSpot } = K;
  const ROOM = K.B;
  // ---------------- shell ----------------
  K.shell({ lamps: [[-2.5, -1.8], [3, -1.5], [-2.5, 2.4], [2, 2.4]] });
  // kitchen tiles: mid-tone slate-sage checker, so pale glass and white ceramic shards stand out
  const KITCHEN = K.floorPatch(3.2, -1.4, 3.6, 5.2, K.tiles(PAL.tile, PAL.tile2, PAL.grout, 1.6, 3.6, 5.2));

  K.window('n', -2.5, 1.75, 1.4, 1.0, { curtains: true });
  K.window('n', 3.3, 1.75, 1.1, 0.75);
  K.art('n', 0.1, 2.15, 0.6, 0.45, PAL.art2);

  // front door (the guests come in here at the end of the shift)
  K.door('s', -1.8);

  // ---------------- living room ----------------
  // couch
  const couch = new THREE.Group();
  for (const x of [-1, 1]) for (const z of [-0.38, 0.38]) at(cyl(0.03, 0.02, 0.08, PAL.woodDark), x, 0.04, z, couch);
  at(box(2.2, 0.26, 0.9, PAL.couch), 0, 0.21, 0, couch);
  const seats = [-0.45, 0.45].map((x) => at(box(0.9, 0.16, 0.68, PAL.cushion), x, 0.42, 0.08, couch));
  at(box(2.2, 0.5, 0.22, PAL.couch), 0, 0.59, -0.34, couch);
  for (const x of [-0.45, 0.45]) at(box(0.88, 0.42, 0.16, PAL.cushion), x, 0.7, -0.17, couch, -0.12);
  for (const x of [-1, 1]) at(box(0.2, 0.6, 0.9, PAL.couch), x, 0.38, 0, couch);
  at(box(0.36, 0.34, 0.12, PAL.pillow), -0.72, 0.64, -0.03, couch, -0.25, 0.3, 0.15);
  at(couch, -2.5, 0, -3.4, scene);
  colC(-2.5, -3.4, 2.2, 0.9, 0.9);
  const sL = furSurface('the couch', [seats[0]]);
  const sR = furSurface('the couch', [seats[1]]);
  // the leaning back cushions cover the rear ~17 cm of the seats: fur there would be hidden and unrollable
  for (const s of [sL, sR]) s.minZ = -3.44;
  sL.exclude = [{ minX: -3.44, maxX: -3.0, minZ: -3.6, maxZ: -3.3 }]; // under the throw pillow
  napSpot(sL, -2.95, -3.2, -2.95, -2.6, { minX: -3.38, maxX: -2.5, minZ: -3.36, maxZ: -2.84 });
  napSpot(sR, -2.05, -3.2, -2.05, -2.6, { minX: -2.5, maxX: -1.62, minZ: -3.45, maxZ: -2.84 });

  // rug + coffee table
  K.rug(-2.5, -2.3, 1.9, 1.15);
  const ct = new THREE.Group();
  at(box(1.1, 0.04, 0.55, PAL.woodLight), 0, 0.42, 0, ct);
  for (const x of [-0.5, 0.5]) for (const z of [-0.22, 0.22]) at(box(0.04, 0.4, 0.04, PAL.woodDark), x, 0.2, z, ct);
  at(box(1.0, 0.02, 0.45, PAL.woodLight), 0, 0.12, 0, ct);
  at(box(0.25, 0.04, 0.18, PAL.books[1]), -0.25, 0.155, 0, ct, 0, 0.2);
  at(ct, -2.5, 0, -2.0, scene);
  colC(-2.5, -2.0, 1.1, 0.55, 0.44);

  // armchair (faces +x)
  const ac = new THREE.Group();
  at(box(1.0, 0.26, 0.9, PAL.couch), 0, 0.2, 0, ac);
  const acSeat = at(box(0.6, 0.16, 0.68, PAL.cushion), 0, 0.41, 0.08, ac);
  at(box(1.0, 0.55, 0.2, PAL.couch), 0, 0.6, -0.35, ac);
  for (const x of [-0.4, 0.4]) at(box(0.2, 0.58, 0.9, PAL.couch), x, 0.37, 0, ac);
  at(ac, -4.35, 0, -1.5, scene, 0, PI / 2);
  colC(-4.35, -1.5, 0.9, 1.0, 0.85);
  const sA = furSurface('the armchair', [acSeat]);
  napSpot(sA, -4.2, -1.5, -3.6, -1.5, { minX: -4.58, maxX: -3.8, minZ: -1.79, maxZ: -1.21 });

  // floor lamp
  at(cyl(0.15, 0.16, 0.03, PAL.metal), -4.2, 0.015, -3.6, scene);
  at(cyl(0.012, 0.012, 1.4, PAL.metal), -4.2, 0.72, -3.6, scene);
  at(cyl(0.12, 0.22, 0.3, mat(PAL.lampshade, { emissive: PAL.lampshade, emissiveIntensity: 0.5, side: THREE.DoubleSide }), 7, true), -4.2, 1.5, -3.6, scene).castShadow = false;
  colC(-4.2, -3.6, 0.3, 0.3, 1.6);

  // side table with lamp
  const st = new THREE.Group();
  at(box(0.45, 0.04, 0.45, PAL.woodLight), 0, 0.53, 0, st);
  for (const x of [-0.19, 0.19]) for (const z of [-0.19, 0.19]) at(box(0.04, 0.52, 0.04, PAL.woodDark), x, 0.26, z, st);
  at(cyl(0.06, 0.08, 0.05, PAL.metal), -0.14, 0.575, -0.14, st);
  at(cyl(0.01, 0.01, 0.25, PAL.metal), -0.14, 0.7, -0.14, st);
  at(cyl(0.07, 0.12, 0.16, mat(PAL.lampshade, { emissive: PAL.lampshade, emissiveIntensity: 0.5, side: THREE.DoubleSide }), 7, true), -0.14, 0.86, -0.14, st).castShadow = false;
  at(st, -0.95, 0, -3.6, scene);
  colC(-0.95, -3.6, 0.45, 0.45, 0.55);

  // bookshelf
  const bs = new THREE.Group();
  const BW = 0.9, BH = 1.6, BD = 0.34;
  for (const s of [-1, 1]) at(box(0.04, BH, BD, PAL.wood), s * (BW / 2 - 0.02), BH / 2, 0, bs);
  at(box(BW, 0.04, BD, PAL.wood), 0, BH - 0.02, 0, bs);
  at(box(BW, 0.04, BD, PAL.wood), 0, 0.02, 0, bs);
  at(box(BW, BH, 0.02, shade(PAL.wood, 0.8)), 0, BH / 2, -BD / 2 + 0.01, bs);
  for (const y of [0.4, 0.8, 1.2]) at(box(BW - 0.08, 0.03, BD - 0.02, PAL.wood), 0, y, 0, bs);
  [0.04, 0.415, 0.815, 1.215].slice(0, 3).forEach((ly, L) => {
    let x = -BW / 2 + 0.06;
    while (x < BW / 2 - 0.1) {
      const w = rand(0.03, 0.07), h = rand(0.2, 0.32);
      at(box(w, h, rand(0.2, 0.26), PAL.books[Math.floor(Math.random() * 7)]), x + w / 2, ly + h / 2, 0.01, bs);
      x += w + 0.004;
      if (L === 1 && x > 0) { at(sph(0.08, '#e26d8a'), 0.25, ly + 0.08, 0.02, bs); break; }
    }
  });
  at(bs, 0.1, 0, -3.83, scene);
  colC(0.1, -3.83, BW, BD, BH);

  const plant = K.plant;
  plant(1.05, -3.6, 1.1);
  plant(4.6, 3.6, 1.2);
  plant(-2.8, 3.62, 0.85); // by the front door

  // tall snake plant in a white pot (entry corner)
  {
    const p = new THREE.Group();
    at(cyl(0.17, 0.13, 0.36, '#f1ece2', 8), 0, 0.18, 0, p);
    at(cyl(0.155, 0.155, 0.016, PAL.soil, 8), 0, 0.366, 0, p);
    for (let i = 0; i < 9; i++) {
      const piv = new THREE.Group(), h = rand(0.5, 0.85);
      const b = at(sph(0.5, i % 2 ? '#4f8a4b' : '#62a058'), 0, h / 2, 0, piv);
      b.scale.set(0.075, h, 0.018);
      at(piv, rand(-0.06, 0.06), 0.36, rand(-0.06, 0.06), p).rotation.set(rand(-0.2, 0.2), (i / 9) * PI * 2, rand(-0.2, 0.2), 'YXZ');
    }
    at(p, -4.68, 0, 2.15, scene);
    colC(-4.68, 2.15, 0.36, 0.36, 1.1);
  }

  // hanging macrame planter with trailing vines (corner by the armchair; decor only, out of reach)
  {
    const p = new THREE.Group(), Y = 1.75;
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * PI * 2, r = at(cyl(0.004, 0.004, ROOM.h - Y, PAL.rope, 3), Math.cos(a) * 0.07, Y + (ROOM.h - Y) / 2, Math.sin(a) * 0.07, p);
      r.rotation.set(Math.sin(a) * 0.07, 0, -Math.cos(a) * 0.07);
    }
    at(cyl(0.12, 0.08, 0.16, '#e8a1a8', 8), 0, Y, 0, p);
    at(cyl(0.11, 0.11, 0.012, PAL.soil, 8), 0, Y + 0.08, 0, p);
    for (let i = 0; i < 6; i++) { // vines spilling over the rim: a stem with leaves alternating along it
      const a = (i / 6) * PI * 2 + rand(-0.2, 0.2), len = rand(0.3, 0.65), out = 0.12;
      const vine = new THREE.Group();
      at(cyl(0.005, 0.004, len, '#5b8f45', 4), 0, -len / 2, 0, vine);
      for (let k = 0, n = Math.round(len / 0.055); k <= n; k++) {
        const side = k % 2 ? 1 : -1, y = -k * (len / n);
        const l = at(sph(0.034, k % 3 ? '#6fae5a' : '#8cc46a'), side * 0.022, y, 0.006, vine);
        l.scale.set(0.95, 0.75, 0.32);
        l.rotation.set(0, 0, side * 0.6);
      }
      at(vine, Math.cos(a) * out, Y + 0.07, Math.sin(a) * out, p);
      vine.rotation.set(0, -a + PI / 2, 0);
      vine.rotateX(-0.08); // hang slightly away from the pot
    }
    for (let i = 0; i < 6; i++) at(sph(0.035, '#7fbf62'), rand(-0.07, 0.07), Y + 0.11, rand(-0.07, 0.07), p).scale.set(1, 0.5, 1);
    at(p, -4.55, 0, -2.75, scene);
  }

  // floating plant shelf on the left wall (cats love knocking these off)
  const SHELF = { x: -4.87, y: 1.15, z0: 0.0, z1: 1.4 };
  {
    const midZ = (SHELF.z0 + SHELF.z1) / 2;
    at(box(0.26, 0.035, SHELF.z1 - SHELF.z0, PAL.woodLight), SHELF.x, SHELF.y, midZ, scene);
    for (const z of [SHELF.z0 + 0.2, SHELF.z1 - 0.2]) {
      at(box(0.02, 0.16, 0.025, PAL.metal), -4.985, SHELF.y - 0.09, z, scene);
      at(box(0.2, 0.02, 0.025, PAL.metal), -4.9, SHELF.y - 0.03, z, scene, 0, 0, -0.5);
    }
    col(-5, -4.74, SHELF.z0, SHELF.z1, SHELF.y + 0.1, { nav: false }); // head height: you bump it, cats walk under
  }

  // ---------------- kitchen ----------------
  const CT = 0.92;
  // hole = { minX, maxX, minZ, maxZ }: a cut-out in the worktop for the sink; the cabinet under it is shorter
  const counter = (minX, maxX, minZ, maxZ, hole = null) => {
    const w = maxX - minX, d = maxZ - minZ, cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    const body = (x0, x1, top) => at(box(x1 - x0, top - 0.08, d - 0.04, PAL.cabinet), (x0 + x1) / 2, (top - 0.08) / 2 + 0.08, cz, scene);
    const slab = (x0, x1, z0, z1) => at(box(x1 - x0, 0.04, z1 - z0, PAL.counter), (x0 + x1) / 2, CT - 0.02, (z0 + z1) / 2, scene);
    if (!hole) { body(minX + 0.02, maxX - 0.02, CT - 0.04); slab(minX, maxX, minZ, maxZ); }
    else {
      const h = hole;
      body(minX + 0.02, h.minX, CT - 0.04); body(h.maxX, maxX - 0.02, CT - 0.04); body(h.minX, h.maxX, CT - 0.3);
      at(box(h.maxX - h.minX, 0.26, 0.02, PAL.cabinet), (h.minX + h.maxX) / 2, CT - 0.17, maxZ - 0.03, scene); // fascia in front of the basin
      slab(minX, h.minX, minZ, maxZ); slab(h.maxX, maxX, minZ, maxZ);
      slab(h.minX, h.maxX, minZ, h.minZ); slab(h.minX, h.maxX, h.maxZ, maxZ);
    }
    at(box(w - 0.08, 0.08, d - 0.1, shade(PAL.cabinet, 0.6)), cx, 0.04, cz, scene);
    col(minX, maxX, minZ, maxZ, CT);
  };
  const SINK = { x: 3.3, z: -3.7, w: 0.56, d: 0.38, depth: 0.19 };
  counter(1.6, 5, -4, -3.35, { minX: SINK.x - SINK.w / 2, maxX: SINK.x + SINK.w / 2, minZ: SINK.z - SINK.d / 2, maxZ: SINK.z + SINK.d / 2 });
  counter(4.35, 5, -3.35, 0.6);
  // cabinet door lines + handles (back counter faces +z, right counter faces -x)
  for (let x = 1.8; x < 4.9; x += 0.5) at(box(0.12, 0.015, 0.02, PAL.steel), x, CT - 0.2, -3.33, scene);
  for (let z = -3.1; z < 0.5; z += 0.5) at(box(0.02, 0.015, 0.12, PAL.steel), 4.33, CT - 0.2, z, scene);
  // sink: brushed-steel basin dropped into the worktop, gooseneck faucet with hot/cold handles, soap + sponge
  let sinkAnim = () => {};
  {
    const sg = new THREE.Group(), S = SINK;
    const env = roomEnv();
    const steel = new THREE.MeshStandardMaterial({ color: '#d5dbe0', metalness: 0.8, roughness: 0.3, envMap: env, envMapIntensity: 1.1 });
    const inner = new THREE.MeshStandardMaterial({ color: '#c3cad1', metalness: 0.75, roughness: 0.42, envMap: env, envMapIntensity: 0.9 });
    const chrome = new THREE.MeshStandardMaterial({ color: '#f1f4f7', metalness: 0.95, roughness: 0.1, envMap: env, envMapIntensity: 1.3 });
    const iw = S.w - 0.05, id = S.d - 0.05, D = S.depth, t = 0.01;
    // rim: a flat steel lip lying on the worktop around the hole, rounded at the inner edge
    for (const [w2, d2, x, z] of [[S.w + 0.03, 0.03, 0, -S.d / 2], [S.w + 0.03, 0.03, 0, S.d / 2], [0.03, S.d, -S.w / 2, 0], [0.03, S.d, S.w / 2, 0]])
      at(box(w2, 0.008, d2, steel), x, CT + 0.004, z, sg);
    for (const [w2, d2, x, z] of [[S.w, 0.025, 0, -(id / 2 + 0.0125)], [S.w, 0.025, 0, id / 2 + 0.0125], [0.025, id, -(iw / 2 + 0.0125), 0], [0.025, id, iw / 2 + 0.0125, 0]])
      at(box(w2, 0.006, d2, steel), x, CT + 0.003, z, sg);
    // basin walls (slightly tapered in) and floor
    for (const [w2, d2, x, z, rx, rz] of [[iw, t, 0, -id / 2, 0.06, 0], [iw, t, 0, id / 2, -0.06, 0], [t, id, -iw / 2, 0, 0, -0.06], [t, id, iw / 2, 0, 0, 0.06]])
      at(box(w2, D, d2, inner), x, CT - D / 2, z, sg, rx, 0, rz);
    at(box(iw - 0.02, t, id - 0.02, inner), 0, CT - D, 0, sg);
    // drain: chrome ring, dark hole, basket cross
    at(cyl(0.035, 0.035, 0.006, chrome, 16), 0.06, CT - D + 0.006, 0.02, sg);
    at(cyl(0.026, 0.026, 0.007, '#2a2d31', 16), 0.06, CT - D + 0.007, 0.02, sg);
    for (const a of [0, PI / 2]) at(box(0.05, 0.004, 0.005, chrome), 0.06, CT - D + 0.011, 0.02, sg, 0, a, 0);
    // faucet: round deck plate, a tall gooseneck arching over the basin, aerator tip
    const fx = 0, fz = -S.d / 2 - 0.045;
    at(cyl(0.038, 0.042, 0.018, chrome, 16), fx, CT + 0.009, fz, sg);
    const neck = new THREE.CatmullRomCurve3([
      [fx, CT + 0.01, fz], [fx, CT + 0.2, fz], [fx, CT + 0.31, fz + 0.03], [fx, CT + 0.33, fz + 0.12], [fx, CT + 0.29, fz + 0.2], [fx, CT + 0.23, fz + 0.215],
    ].map((q) => new THREE.Vector3(...q)));
    at(mesh(new THREE.TubeGeometry(neck, 48, 0.014, 10), chrome), 0, 0, 0, sg);
    at(cyl(0.017, 0.016, 0.03, chrome, 12), fx, CT + 0.22, fz + 0.215, sg);
    at(cyl(0.013, 0.013, 0.004, '#3a3f45', 12), fx, CT + 0.204, fz + 0.215, sg);
    // hot and cold cross handles either side
    for (const sd of [-1, 1]) {
      const hx = fx + sd * 0.13;
      at(cyl(0.024, 0.028, 0.014, chrome, 12), hx, CT + 0.007, fz, sg);
      at(cyl(0.011, 0.013, 0.05, chrome, 10), hx, CT + 0.035, fz, sg);
      const hh = at(new THREE.Group(), hx, CT + 0.064, fz, sg, 0, PI / 4, 0);
      for (const a of [0, PI / 2]) at(box(0.075, 0.012, 0.014, chrome), 0, 0, 0, hh, 0, a, 0);
      at(sph(0.016, chrome), 0, 0.004, 0, hh);
      at(cyl(0.009, 0.009, 0.003, sd < 0 ? '#3d7fd9' : '#d9443c', 10), hx, CT + 0.074, fz, sg); // cold / hot dot
    }
    // dish soap with a pump, and a two-tone sponge on the rim
    const soap = at(new THREE.Group(), fx + 0.24, CT, fz + 0.02, sg);
    at(cyl(0.028, 0.03, 0.13, mat('#7fd38a', { transparent: true, opacity: 0.85, roughness: 0.2, flatShading: false }), 12), 0, 0.065, 0, soap);
    at(cyl(0.012, 0.016, 0.02, '#f5f2ea', 10), 0, 0.14, 0, soap);
    at(cyl(0.005, 0.005, 0.03, '#f5f2ea', 6), 0, 0.165, 0, soap);
    at(box(0.04, 0.01, 0.012, '#f5f2ea'), 0.012, 0.18, 0, soap);
    at(box(0.075, 0.022, 0.045, '#f2d14b'), -S.w / 2 - 0.06, CT + 0.011, 0.06, sg, 0, 0.3, 0);
    at(box(0.075, 0.008, 0.045, '#4f9e55'), -S.w / 2 - 0.06, CT + 0.026, 0.06, sg, 0, 0.3, 0);
    at(sg, S.x, 0, S.z, scene);
    // the tap drips now and then (a drop falls from the aerator and plinks into the basin)
    const drop = at(sph(0.007, mat('#cfe9f5', { transparent: true, opacity: 0.8, roughness: 0.05, flatShading: false })), fx, 0, fz + 0.215, sg);
    drop.scale.set(1, 1.4, 1);
    const dr = { t: rand(2, 6), y: 0, v: 0, on: false };
    sinkAnim = (dt, game) => {
      if (!dr.on) { drop.visible = false; if ((dr.t -= dt) <= 0) { dr.on = true; dr.y = CT + 0.2; dr.v = 0; dr.grow = 0; } return; }
      drop.visible = true;
      if (dr.grow < 1) { dr.grow += dt * 1.5; drop.scale.set(dr.grow, dr.grow * 1.4, dr.grow); drop.position.y = CT + 0.198 - dr.grow * 0.004; return; } // swelling at the tip
      dr.v += 9.8 * dt; dr.y -= dr.v * dt;
      drop.position.y = dr.y;
      if (dr.y <= CT - D + 0.012) {
        dr.on = false; dr.t = rand(4, 9);
        if (game && game.audio.plink) game.audio.plink(new THREE.Vector3(S.x, CT, S.z));
      }
    };
  }
  // kettle + toaster (decor)
  at(cyl(0.07, 0.09, 0.18, '#e56b6f'), 4.7, CT + 0.09, -3.7, scene);
  at(box(0.26, 0.16, 0.16, PAL.steel), 4.68, CT + 0.08, -2.0, scene, 0, PI / 2);
  // upper cabinets
  for (const [x0, x1] of [[1.6, 2.65], [3.95, 5]]) at(box(x1 - x0, 0.7, 0.35, PAL.cabinet), (x0 + x1) / 2, 1.8, -3.82, scene);
  at(box(0.35, 0.7, 3.0, PAL.cabinet), 4.82, 1.8, -1.85, scene);
  // fridge
  at(box(0.75, 1.9, 0.8, PAL.fridge), 4.62, 0.95, 1.0, scene);
  at(box(0.02, 0.5, 0.04, PAL.steel), 4.23, 1.25, 0.72, scene);
  at(box(0.02, 0.3, 0.04, PAL.steel), 4.23, 0.55, 0.72, scene);
  at(box(0.76, 0.01, 0.81, shade(PAL.fridge, 0.8)), 4.62, 1.2, 1.0, scene);
  col(4.25, 5, 0.6, 1.4, 1.9);

  // dining table + chairs
  const dt = new THREE.Group();
  at(box(1.4, 0.05, 0.9, PAL.woodLight), 0, 0.75, 0, dt);
  for (const x of [-0.62, 0.62]) for (const z of [-0.38, 0.38]) at(box(0.05, 0.73, 0.05, PAL.woodDark), x, 0.365, z, dt);
  at(dt, 2.2, 0, -0.6, scene);
  col(1.5, 2.9, -1.05, -0.15, 0.77);
  for (const [x, z, ry] of [[1.75, -1.35, 0], [2.65, -1.35, 0], [1.75, 0.15, PI], [2.65, 0.15, PI]]) {
    const ch = new THREE.Group();
    at(box(0.42, 0.04, 0.42, PAL.wood), 0, 0.45, 0, ch);
    for (const cx of [-0.18, 0.18]) for (const cz of [-0.18, 0.18]) at(box(0.035, 0.45, 0.035, PAL.woodDark), cx, 0.225, cz, ch);
    at(box(0.42, 0.45, 0.04, PAL.wood), 0, 0.7, -0.19, ch);
    at(ch, x, 0, z, scene, 0, ry);
    colC(x, z, 0.42, 0.42, 0.9);
  }

  // ---------------- entry ----------------
  // pegboard of tools (decor)
  at(box(0.03, 0.7, 1.1, PAL.woodLight), -4.98, 1.45, 3.2, scene);
  for (const [z, c] of [[2.85, '#f2b134'], [3.15, '#e56b6f'], [3.45, '#86b3d1']]) at(box(0.03, 0.35, 0.08, c), -4.95, 1.45, z, scene);

  K.litterBox(-4.35, 3.3, { x: -3.8, z: 3.3 });
  // food bowl beside the fridge (fill with E; hungry cats come and eat)
  K.bowl(3.95, 1.0, { x: 3.6, z: 1.0 }, PI / 2);
  K.trashCan(-3.3, 3.7);
  K.trashCan(4.62, 1.75);

  K.catTree(-0.3, 3.5, { x: -0.3, z: 2.85 });
  K.catBed(1.0, 3.5, { x: 1.0, z: 2.95 });

  // ---------------- knock-off slots ----------------
  const slot = K.slot;
  for (const x of [1.95, 2.6, 3.95]) slot('kitchen counter', [x, CT, -3.47], [x, CT, -3.73], [0, 1], [0, 1], [x, -2.85]);
  for (const z of [-2.7, -1.5, -0.4]) slot('kitchen counter', [4.47, CT, z], [4.73, CT, z], [-1, 0], [-1, 0], [3.85, z]);
  slot('dining table', [2.75, 0.775, -0.6], [2.45, 0.775, -0.6], [1, 0], [1, 0], [3.35, -0.6]);
  slot('dining table', [1.65, 0.775, -0.5], [1.95, 0.775, -0.5], [-1, 0], [-1, 0], [1.05, -0.5]);
  slot('coffee table', [-2.0, 0.44, -2.0], [-2.28, 0.44, -2.0], [1, 0], [1, 0], [-1.45, -2.0], 'often');
  slot('bookshelf', [0.42, 1.6, -3.78], [0.02, 1.6, -3.83], [1, 0], [0.25, 1], [0.1, -3.15], 'often');
  slot('side table', [-0.8, 0.55, -3.43], [-0.8, 0.55, -3.68], [0, 1], [0, 1], [-0.95, -2.95], 'often');
  const SY = SHELF.y + 0.0175;
  slot('plant shelf', [SHELF.x + 0.02, SY, 0.17], [SHELF.x, SY, 0.55], [0, -1], [1, -0.35], [-4.2, 0.45], 'only');
  slot('plant shelf', [SHELF.x + 0.02, SY, 1.23], [SHELF.x, SY, 0.85], [0, 1], [1, 0.35], [-4.2, 0.95], 'only');

  // ---------------- retro corner: CRT TV, VCR, console, boombox, wall phone, neon sign, poster ----------------
  K.anim(buildRetro(K));
  K.anim(sinkAnim);

  // ---------------- lights (a touch warmer: late-afternoon 80s glow) ----------------
  K.lights({ points: [[-4.2, 1.45, -3.6, 2.5], [-1.09, 0.85, -3.74, 1.2], [3, 2.5, -1.5, 1.6]] });

  // ---------------- level data ----------------
  W.playerStart = { x: 0, z: 2.6, yaw: 0 };
  W.partySpots = [{ x: -1.5, z: -0.35 }, { x: -1.0, z: 0.05 }, { x: -0.55, z: -0.4 }]; // where the cats dance
  W.guest.spots = [{ x: -2.05, z: 0.3 }, { x: -1.3, z: -1.05 }, { x: -0.3, z: -0.95 }];
  W.outro = {
    greet: [{ x: -0.75, z: 2.85 }, { x: -0.45, z: 2.35 }, { x: -2.55, z: 2.7 }],
    cam: {
      door: { pos: new THREE.Vector3(0.6, 1.55, 1.0), look: new THREE.Vector3(-1.8, 1.15, 3.8) },
      wide: { pos: new THREE.Vector3(1.3, 1.85, 2.35), look: new THREE.Vector3(-1.0, 0.65, -0.45) },
    },
  };
  W.menuCam = (t) => ({ pos: new THREE.Vector3(Math.sin(t) * 1.2 + 2.6, 2.3, 3.2), look: new THREE.Vector3(-1.5, 0.4, -1.2) });
  W.zones = [{ key: 'kitchen', thing: 'kitchen floor', quips: 'kitchen', rect: KITCHEN, min: 5, area: 1.3 }];
  // the place is already a bit of a mess when you get home
  W.startMess = (game) => {
    for (const s of W.furSurfaces.filter((s) => s.name === 'the couch'))
      game.messes.spawnFur(s, (s.minX + s.maxX) / 2, (s.minZ + s.maxZ) / 2, 0.55, ['#f0b97a', '#fff5e6', '#2b2730', '#8f959e'], 22);
    game.messes.breakAt(3.0, -2.3, 'glass');
  };
}
