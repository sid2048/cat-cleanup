// Level 4, "The Sunroom": glass on two sides looking out on the garden (birds land on the sill and drive the cats
// wild), terracotta tiles, wicker furniture, a hanging egg chair, a fish tank (cats go fishing), plants everywhere.
import * as THREE from 'three';
import { PAL, PI, mat, mesh, at, box, sph, cyl, rand, pick, shade, canvasTex } from '../gfx.js';
import { buildBoombox, buildDisco } from '../retro.js';

export function buildSunroom(K) {
  const { scene, W, col, colC, tag } = K;
  const B = K.B;
  const terracotta = K.tiles('#c8714b', '#b8643f', '#e6d3b5', 0.8, B.maxX - B.minX, B.maxZ - B.minZ);
  K.shell({ floorTex: terracotta, walls: ['#f6f1e6', '#f6f1e6', '#b5654a', '#f6f1e6'], ceiling: '#fbf7ee', lamps: [[-2.5, 0], [2.5, 0]] });
  const FLOOR = { minX: B.minX, maxX: B.maxX, minZ: B.minZ, maxZ: B.maxZ };
  // brick west wall
  {
    const brick = canvasTex(256, (g, s) => {
      g.fillStyle = '#e4d6c2'; g.fillRect(0, 0, s, s);
      for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) { g.fillStyle = shade('#b5654a', 0.85 + Math.random() * 0.3); g.fillRect(c * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28); }
    }, 8 / 1.6, B.h / 1.6);
    const m = mesh(new THREE.PlaneGeometry(B.maxZ - B.minZ, B.h), new THREE.MeshStandardMaterial({ map: brick, roughness: 0.9 }), { cast: false });
    K.place(m, 'w', 0, B.h / 2, 0.004);
  }
  // the garden outside: sky, a hedge, a tree, flowers
  const garden = canvasTex(256, (g, s) => {
    const sky = g.createLinearGradient(0, 0, 0, s * 0.7);
    sky.addColorStop(0, '#8fd0ff'); sky.addColorStop(1, '#d9f1ff');
    g.fillStyle = sky; g.fillRect(0, 0, s, s);
    g.fillStyle = 'rgba(255,255,255,0.9)';
    for (let i = 0; i < 5; i++) { const x = rand(0, s), y = rand(10, 70); for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + k * 14, y + Math.sin(k) * 4, 12, 0, PI * 2); g.fill(); } }
    g.fillStyle = '#6b8f4e'; g.beginPath(); g.arc(s * 0.7, s * 0.55, 60, 0, PI * 2); g.fill();
    g.fillStyle = '#7a5536'; g.fillRect(s * 0.68, s * 0.6, 12, 60);
    g.fillStyle = '#4f7a3e'; g.fillRect(0, s * 0.68, s, s * 0.32);
    g.fillStyle = '#5f9449'; for (let x = 0; x < s; x += 18) { g.beginPath(); g.arc(x, s * 0.7, 14, 0, PI * 2); g.fill(); }
    for (let i = 0; i < 40; i++) { g.fillStyle = pick(['#ff6b9d', '#ffd93d', '#ffffff', '#b88be6']); g.beginPath(); g.arc(rand(0, s), rand(s * 0.78, s), 3, 0, PI * 2); g.fill(); }
  });
  garden.wrapS = garden.wrapT = THREE.ClampToEdgeWrapping;
  W.windows = [];
  for (const x of [-3.2, 0, 3.2]) W.windows.push({ side: 'n', along: x, g: K.window('n', x, 1.65, 2.5, 2.0, { map: garden }) });
  for (const z of [-1.9, 1.9]) W.windows.push({ side: 'e', along: z, g: K.window('e', z, 1.65, 3.0, 2.0, { map: garden }) });
  // birds land on the sill of one of these, right against the glass (see the 'bird' event)
  W.birdSpots = [
    { pos: new THREE.Vector3(-3.2, 0.61, B.minZ + 0.06), watch: { x: -3.2, z: B.minZ + 0.7 }, face: 0 },
    { pos: new THREE.Vector3(0, 0.61, B.minZ + 0.06), watch: { x: 0.5, z: B.minZ + 1.0 }, face: 0 },
    { pos: new THREE.Vector3(B.maxX - 0.06, 0.61, 1.9), watch: { x: B.maxX - 0.8, z: 1.9 }, face: -PI / 2 },
  ];
  K.door('s', -2.5, { color: '#7fae9a', matColor: '#c8a06a' });

  // ---------------- wicker furniture ----------------
  const wicker = canvasTex(128, (g, s) => {
    g.fillStyle = '#c9a26a'; g.fillRect(0, 0, s, s);
    g.strokeStyle = 'rgba(110,75,35,0.55)'; g.lineWidth = 3;
    for (let i = -s; i < s * 2; i += 10) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s, s); g.stroke(); g.beginPath(); g.moveTo(i, s); g.lineTo(i + s, 0); g.stroke(); }
  }, 2, 1);
  const wk = new THREE.MeshStandardMaterial({ map: wicker, roughness: 0.9 });
  const SAGE = '#9cbf8f';
  // sofa against the brick wall
  {
    const sf = new THREE.Group(), L = 2.0;
    at(box(0.85, 0.32, L, wk), 0, 0.22, 0, sf);
    at(box(0.22, 0.5, L, wk), -0.32, 0.6, 0, sf);
    for (const sz of [-1, 1]) at(box(0.85, 0.45, 0.16, wk), 0, 0.35, sz * (L / 2 - 0.08), sf);
    const cush = [-1, 1].map((sz) => at(box(0.62, 0.12, L / 2 - 0.2, SAGE), 0.08, 0.44, sz * (L / 4 - 0.04), sf));
    for (const sz of [-1, 1]) at(box(0.14, 0.38, L / 2 - 0.25, shade(SAGE, 1.1)), -0.16, 0.66, sz * (L / 4 - 0.04), sf, 0, 0, 0.2);
    at(sf, -4.5, 0, -0.6, scene);
    colC(-4.5, -0.6, 0.85, L, 0.55);
    const s = K.furSurface('the wicker sofa', cush);
    for (const z of [-1.1, -0.1]) K.napSpot(s, -4.4, z, -3.75, z, { minX: -4.7, maxX: -4.1, minZ: z - 0.4, maxZ: z + 0.4 });
  }
  // low coffee table: a lemonade glass and the boombox
  {
    const t = K.table(-3.35, -0.6, 0.6, 1.0, 0.42, wk, '#8a6a3a');
    K.slot('coffee table', [-3.3, 0.42, -0.95], [-3.3, 0.42, -1.2], [0, 1], [0, 1], [-2.75, -0.95], 'often', ['glass', 'wine', 'mug', 'plant']);
    buildBoombox(K, -3.35, 0.42, -0.25, PI / 2);
  }
  // wicker armchair by the north glass
  {
    const ac = new THREE.Group();
    at(box(0.8, 0.32, 0.75, wk), 0, 0.22, 0, ac);
    at(box(0.8, 0.55, 0.16, wk), 0, 0.6, -0.3, ac);
    for (const sx of [-1, 1]) at(box(0.14, 0.45, 0.75, wk), sx * 0.33, 0.4, 0, ac);
    const seat = at(box(0.5, 0.1, 0.55, '#e8a1a8'), 0, 0.42, 0.05, ac);
    at(ac, -1.6, 0, -3.35, scene);
    colC(-1.6, -3.35, 0.8, 0.75, 0.55);
    const s = K.furSurface('the wicker armchair', [seat]);
    K.napSpot(s, -1.6, -3.32, -1.6, -2.65, { minX: -1.86, maxX: -1.34, minZ: -3.56, maxZ: -3.0 }, true);
  }
  // hanging rattan egg chair (a favourite nap spot)
  {
    const eg = new THREE.Group(), EX = 3.7, EZ = -2.8;
    const prof = []; for (let i = 0; i <= 10; i++) { const a = -PI / 2 + (i / 10) * PI * 0.85; prof.push(new THREE.Vector2(Math.cos(a) * 0.55, Math.sin(a) * 0.65 + 0.65)); }
    const shell = at(mesh(new THREE.LatheGeometry(prof, 14, PI * 0.15, PI * 1.7), new THREE.MeshStandardMaterial({ map: wicker, roughness: 0.9, side: THREE.DoubleSide })), 0, 0.25, 0, eg, 0, -PI / 4, 0);
    const cush = at(cyl(0.42, 0.45, 0.1, '#f2c641', 14), 0, 0.37, 0, eg);
    at(cyl(0.012, 0.012, B.h - 1.55, '#5a5a62', 5), 0, 1.55 + (B.h - 1.55) / 2, 0, eg);
    at(eg, EX, 0, EZ, scene);
    colC(EX, EZ, 0.9, 0.9, 0.5);
    const s = K.furSurface('the egg chair', [cush], { x: EX, z: EZ, r: 0.33 });
    K.napSpot(s, EX, EZ, EX - 0.75, EZ + 0.4, null, true);
    K.anim((dt, game) => { eg.rotation.z = Math.sin(performance.now() * 0.0007) * 0.03; }); // a gentle sway
  }
  // fish tank on a stand: cats sit on the lid and go fishing (see the 'fishing' event)
  {
    const FX = -4.55, FZ = 2.4;
    const st = new THREE.Group();
    at(box(0.5, 0.72, 1.1, '#5a3a24'), 0, 0.36, 0, st);
    at(st, FX, 0, FZ, scene);
    const tank = new THREE.Group();
    at(box(0.46, 0.44, 1.0, mat('#cfefff', { transparent: true, opacity: 0.25, roughness: 0.05 })), 0, 0.22, 0, tank);
    at(box(0.42, 0.34, 0.96, mat('#5fb6e0', { transparent: true, opacity: 0.45, roughness: 0.1 })), 0, 0.19, 0, tank);
    at(box(0.42, 0.04, 0.96, '#e6c58a'), 0, 0.02, 0, tank);
    for (let i = 0; i < 4; i++) at(cyl(0.008, 0.012, rand(0.15, 0.28), '#3f9a5a', 4), rand(-0.12, 0.12), 0.15, rand(-0.4, 0.4), tank, rand(-0.2, 0.2), 0, rand(-0.2, 0.2));
    const lid = at(box(0.48, 0.03, 1.02, '#2a2930'), 0, 0.455, 0, tank);
    const fish = [0, 1, 2].map((i) => { const f = at(sph(0.025, ['#ff9f43', '#ffd93d', '#ff6b9d'][i]), 0, 0.2, 0, tank); f.scale.set(0.6, 0.8, 1.3); return f; });
    at(tank, FX, 0.72, FZ, scene);
    colC(FX, FZ, 0.5, 1.1, 1.2);
    K.anim((dt, game) => {
      const t = performance.now() * 0.001;
      fish.forEach((f, i) => { const a = t * (0.6 + i * 0.25) + i * 2; f.position.set(Math.sin(a * 1.3) * 0.12, 0.12 + i * 0.07 + Math.sin(a * 2) * 0.02, Math.sin(a) * 0.4); f.rotation.y = Math.cos(a) > 0 ? 0 : PI; });
    });
    // the lid is a nap spot (a favourite photo spot); the 'fishing' event sends a cat up here to paw at the water
    const lidS = K.furSurface('the fish tank', [lid]);
    const perch = K.napSpot(lidS, FX, FZ, FX + 0.7, FZ, { minX: FX - 0.25, maxX: FX + 0.25, minZ: FZ - 0.5, maxZ: FZ + 0.5 });
    W.fishTank = { perch, splash: { x: FX + 0.55, z: FZ } };
  }
  // potting bench along the east glass: plants that get knocked off, a watering can, seed trays
  {
    const pb = new THREE.Group(), L = 2.2;
    at(box(0.55, 0.04, L, '#9a6440'), 0, 0.85, 0, pb);
    at(box(0.55, 0.03, L, '#7a5536'), 0, 0.25, 0, pb);
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) at(box(0.05, 0.85, 0.05, '#7a5536'), sx * 0.22, 0.425, sz * (L / 2 - 0.05), pb);
    for (let i = 0; i < 4; i++) at(cyl(0.07, 0.05, 0.1, PAL.pot, 8), rand(-0.15, 0.15), 0.32, -0.8 + i * 0.5, pb);
    const can = new THREE.Group();
    at(cyl(0.08, 0.09, 0.16, '#4f9e9a', 10), 0, 0.08, 0, can);
    at(cyl(0.012, 0.02, 0.22, '#4f9e9a', 6), 0.1, 0.13, 0, can, 0, 0, -1.0);
    at(can, 0, 0.87, 0.95, pb);
    at(pb, 4.65, 0, -0.1, scene);
    colC(4.65, -0.1, 0.55, L, 0.9);
    for (const z of [-0.85, -0.15, 0.55]) K.slot('potting bench', [4.5, 0.87, z], [4.78, 0.87, z], [-1, 0], [-1, 0], [3.95, z], 'only');
  }
  // plant ladder under the north glass
  {
    const pl = new THREE.Group();
    for (const [y, d] of [[0.35, 0.36], [0.7, 0.28], [1.05, 0.22]]) at(box(1.3, 0.03, d, '#c8955f'), 0, y, -0.2 + d / 2, pl);
    for (const sx of [-1, 1]) at(box(0.04, 1.1, 0.04, '#a87445'), sx * 0.63, 0.55, -0.02, pl, -0.15);
    at(pl, 1.6, 0, -3.78, scene);
    colC(1.6, -3.72, 1.3, 0.4, 1.1);
    for (const x of [1.25, 1.95]) K.slot('plant ladder', [x, 1.065, -3.86], [x - 0.3, 1.065, -3.86], [1, 0], [0, 1], [x, -3.1], 'only');
  }
  // big floor plants and hanging planters
  for (const [x, z, s] of [[-4.45, -3.45, 1.5], [4.45, 3.45, 1.4], [-0.2, 3.55, 1.1]]) K.plant(x, z, s, pick(['#c8714b', '#f1ece2']));
  for (const [x, z] of [[-1.2, -2.2], [3.5, -1.6], [-2.8, 2.2]]) {
    const hp = new THREE.Group(), Y = 1.95;
    at(cyl(0.004, 0.004, B.h - Y, PAL.rope, 3), 0, Y + (B.h - Y) / 2, 0, hp);
    at(cyl(0.12, 0.08, 0.15, '#f1ece2', 8), 0, Y, 0, hp);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2, v = at(cyl(0.005, 0.004, rand(0.3, 0.6), '#5b8f45', 4), Math.cos(a) * 0.1, Y - 0.2, Math.sin(a) * 0.1, hp); v.rotation.z = Math.cos(a) * 0.15; }
    for (let i = 0; i < 6; i++) at(sph(0.04, '#7fbf62'), rand(-0.07, 0.07), Y + 0.1, rand(-0.07, 0.07), hp).scale.set(1, 0.5, 1);
    at(hp, x, 0, z, scene);
  }
  // sunbeams on the floor
  for (const [x, z, w, d] of [[0.5, -2.6, 2.2, 1.4], [3.6, -0.2, 1.4, 2.4], [-3.0, -2.6, 2.0, 1.2]])
    at(mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ color: '#fff3c4', transparent: true, opacity: 0.22, depthWrite: false }), { cast: false }), x, 0.005, z, scene, -PI / 2);
  K.catBed(0.5, -2.55, { x: 0.5, z: -1.95 }, '#7fae9a');
  W.napSpots[W.napSpots.length - 1].warm = true; // in the sun
  K.catTree(2.4, 3.25, { x: 2.4, z: 2.6 });
  K.litterBox(4.35, 2.15, { x: 3.7, z: 2.15 });
  K.bowl(0.9, 3.6, { x: 0.9, z: 3.2 }, 0);
  K.trashCan(-4.5, 3.55, '#7fae9a');
  K.trashCan(3.4, 3.55, '#7fae9a');

  K.lights({ hemi: ['#fff6e0', '#d9b48a', 1.65], sun: ['#fff0c8', 2.6, [3, 7, -4]], points: [[0, 2.4, 0, 1.0, '#fff3d6']] });
  buildDisco(K, 0.6, 0.7);

  // ---------------- level data ----------------
  W.playerStart = { x: 0.6, z: 2.6, yaw: 0 };
  W.partySpots = [{ x: 0.05, z: 0.9 }, { x: 0.6, z: 1.25 }, { x: 1.15, z: 0.9 }];
  W.guest.spots = [{ x: -0.5, z: 0.05 }, { x: 0.6, z: -0.35 }, { x: 1.6, z: 0.05 }];
  W.outro = {
    greet: [{ x: -1.6, z: 2.95 }, { x: -1.2, z: 2.5 }, { x: -3.4, z: 2.85 }],
    cam: {
      door: { pos: new THREE.Vector3(-0.6, 1.55, 0.9), look: new THREE.Vector3(-2.5, 1.15, 3.8) },
      wide: { pos: new THREE.Vector3(2.4, 1.85, 3.0), look: new THREE.Vector3(0.4, 0.65, 0.3) },
    },
  };
  W.menuCam = (t) => ({ pos: new THREE.Vector3(Math.sin(t) * 1.2 + 0.5, 2.4, 3.0), look: new THREE.Vector3(0.5, 0.6, -1.8) });
  W.zones = [{ key: 'sunroom', thing: 'sunroom floor', quips: 'kitchen', rect: FLOOR, min: 6, area: 2.0 }];
  W.startMess = (game) => {
    const s = W.furSurfaces.find((q) => q.name === 'the wicker sofa');
    game.messes.spawnFur(s, -4.4, -0.6, 0.5, ['#f0b97a', '#fff5e6', '#a37a52', '#e8a65a'], 18);
    game.messes.breakAt(3.5, 0.8, 'plant');
  };
}
