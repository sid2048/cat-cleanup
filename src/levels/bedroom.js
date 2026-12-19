// Level 2, "Bed & Bath": a bedroom (big bed, nightstands, dresser, wardrobe, window seat) and, through a doorway,
// a tiled bathroom (bathtub the cats nap in, toilet + a toilet roll they love to shred, vanity full of toiletries).
import * as THREE from 'three';
import { PAL, PI, mat, mesh, at, box, sph, cyl, shade, roomEnv } from '../gfx.js';
import { buildBoombox, buildDisco } from '../retro.js';

export function buildBedroom(K) {
  const { scene, W, col, colC, tag } = K;
  const PX = 1.2; // the wall between bedroom (x < PX) and bathroom
  const MINT = '#d4ebe4', PINK = '#f0dcd4';

  K.shell({ floorTex: K.planks('#b98a62'), walls: [PINK, PINK, '#ead2c9', MINT], lamps: [[-2.2, -0.6], [3.1, 0]] });
  const BATH = K.floorPatch(3.1, 0, 3.8, 8, K.tiles('#86b8c6', '#6fa2b2', '#eef3f2', 1.0, 3.8, 8));
  K.partition(PX, -4, PX, 4, [0.4, 1.4], PINK);
  // bathroom walls: tiled wainscot below, mint paint above (over the shared outer walls)
  const wtex = K.tiles('#e9f2f2', '#d6e8ea', '#ffffff', 0.4, 3.8, 1.2, 4);
  const paint = (side, a0, a1) => {
    const len = a1 - a0, along = (a0 + a1) / 2;
    const g = new THREE.Group();
    at(mesh(new THREE.PlaneGeometry(len, 1.2), new THREE.MeshStandardMaterial({ map: wtex, roughness: 0.4 }), { cast: false }), 0, 0.6, 0.006, g);
    at(mesh(new THREE.PlaneGeometry(len, K.B.h - 1.2), mat(MINT, { flatShading: false }), { cast: false }), 0, 1.2 + (K.B.h - 1.2) / 2, 0.005, g);
    at(box(len, 0.04, 0.03, '#ffffff'), 0, 1.21, 0.02, g);
    K.place(g, side, along, 0);
  };
  paint('n', PX + 0.05, K.B.maxX); paint('s', PX + 0.05, K.B.maxX); paint('e', K.B.minZ, K.B.maxZ);
  // the bathroom side of the partition, either side of the doorway (local x runs toward -z here)
  for (const [z0, z1] of [[-4, 0.4], [1.4, 4]]) {
    const g = new THREE.Group(), len = z1 - z0;
    at(mesh(new THREE.PlaneGeometry(len, 1.2), new THREE.MeshStandardMaterial({ map: K.tiles('#e9f2f2', '#d6e8ea', '#ffffff', 0.4, len, 1.2, 4), roughness: 0.4 }), { cast: false }), 0, 0.6, 0, g);
    at(mesh(new THREE.PlaneGeometry(len, K.B.h - 1.2), mat(MINT, { flatShading: false }), { cast: false }), 0, 1.2 + (K.B.h - 1.2) / 2, -0.001, g);
    at(box(len, 0.04, 0.03, '#ffffff'), 0, 1.21, 0.015, g);
    at(g, PX + 0.056, 0, (z0 + z1) / 2, scene, 0, PI / 2);
  }

  K.window('n', 0.2, 1.65, 1.0, 1.0, { curtains: true, curtain: '#c97b9a' });
  K.window('s', 3.2, 1.95, 0.7, 0.5, { sky: '#dfeff2' }); // frosted bathroom window
  K.art('w', -2.2, 1.7, 0.7, 0.5, '#e8a1a8');
  K.art('n', -4.3, 1.7, 0.4, 0.55, '#7fb7be');
  K.door('s', -2.5, { color: '#c9a27a', matColor: '#8fb8de' });

  // ---------------- bedroom ----------------
  // double bed against the north wall: headboard, mattress, duvet with a folded band, two pillows
  const BX = -2.2, BZ0 = -3.92, BZ1 = -1.8, bcz = (BZ0 + BZ1) / 2;
  const bed = new THREE.Group();
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) at(box(0.07, 0.14, 0.07, PAL.woodDark), sx * 0.8, 0.07, sz * 1.0, bed);
  at(box(1.72, 0.24, 2.1, '#8a5a3a'), 0, 0.25, 0, bed);
  at(box(1.62, 0.18, 2.0, '#f5f2ea'), 0, 0.46, 0.02, bed);
  const duvet = at(box(1.7, 0.07, 1.45, '#8fb8de'), 0, 0.585, 0.32, bed);
  at(box(1.71, 0.075, 0.22, '#f5f2ea'), 0, 0.59, -0.33, bed);
  for (const sx of [-1, 1]) at(box(0.62, 0.13, 0.36, '#ffffff'), sx * 0.4, 0.62, -0.75, bed, -0.25);
  at(box(1.82, 1.05, 0.08, '#8a5a3a'), 0, 0.7, -1.04, bed);
  for (const sx of [-1, 0, 1]) at(box(0.5, 0.6, 0.02, shade('#8a5a3a', 1.15)), sx * 0.56, 0.82, -0.995, bed);
  at(bed, BX, 0, bcz, scene);
  colC(BX, bcz, 1.72, 2.12, 0.62);
  const sBed = K.furSurface('the bed', [duvet]);
  for (const x of [BX - 0.42, BX + 0.42])
    K.napSpot(sBed, x, -2.45, x, -1.42, { minX: x - 0.4, maxX: x + 0.4, minZ: -3.05, maxZ: -1.85 });
  // nightstands with little lamps
  for (const x of [-3.45, -0.95]) {
    const ns = new THREE.Group();
    at(box(0.45, 0.5, 0.42, '#c8955f'), 0, 0.27, 0, ns);
    at(box(0.47, 0.03, 0.44, '#a87445'), 0, 0.535, 0, ns);
    at(box(0.38, 0.16, 0.01, '#b98552'), 0, 0.36, 0.212, ns);
    at(sph(0.015, PAL.steel), 0, 0.36, 0.22, ns);
    at(cyl(0.05, 0.06, 0.04, '#f5f2ea'), -0.12, 0.57, -0.1, ns);
    at(cyl(0.01, 0.01, 0.16, '#f5f2ea'), -0.12, 0.66, -0.1, ns);
    at(cyl(0.07, 0.1, 0.13, mat('#ffe4c8', { emissive: '#ffe4c8', emissiveIntensity: 0.5, side: THREE.DoubleSide }), 8, true), -0.12, 0.79, -0.1, ns).castShadow = false;
    at(ns, x, 0, -3.72, scene);
    colC(x, -3.72, 0.45, 0.42, 0.56);
    K.slot('nightstand', [x + 0.06, 0.55, -3.6], [x + 0.06, 0.55, -3.84], [0, 1], [0, 1], [x, -3.05], null, ['alarm', 'glass', 'perfume', 'frame', 'mug']);
  }
  // dresser with a mirror (drawers face the room)
  {
    const dr = new THREE.Group(), L = 1.5;
    at(box(0.5, 0.82, L, '#e9dcc8'), 0, 0.41, 0, dr);
    at(box(0.52, 0.03, L + 0.02, '#c8955f'), 0, 0.835, 0, dr);
    for (let r = 0; r < 3; r++) for (const sz of [-1, 1]) {
      at(box(0.01, 0.2, L / 2 - 0.06, '#f4ead8'), 0.255, 0.18 + r * 0.24, sz * L / 4, dr);
      at(sph(0.016, '#c8955f'), 0.265, 0.18 + r * 0.24, sz * L / 4, dr);
    }
    at(dr, -4.73, 0, 0.2, scene);
    colC(-4.73, 0.2, 0.5, L, 0.85);
    const mirror = new THREE.Group();
    at(box(0.9, 0.7, 0.03, '#c8955f'), 0, 0, 0.015, mirror);
    at(mesh(new THREE.PlaneGeometry(0.82, 0.62), new THREE.MeshStandardMaterial({ color: '#dfe9ef', metalness: 0.9, roughness: 0.05, envMap: roomEnv() }), { cast: false }), 0, 0, 0.032, mirror);
    K.place(mirror, 'w', 0.2, 1.55);
    for (const z of [-0.3, 0.7]) K.slot('dresser', [-4.6, 0.85, z], [-4.86, 0.85, z], [1, 0], [1, 0], [-3.95, z], null, ['perfume', 'perfume', 'frame', 'snowglobe', 'cassette']);
    buildBoombox(K, -4.68, 0.85, 0.2, PI / 2);
  }
  // wardrobe
  {
    const wd = new THREE.Group();
    at(box(0.6, 2.0, 1.1, '#c8955f'), 0, 1.0, 0, wd);
    for (const sz of [-1, 1]) { at(box(0.01, 1.85, 0.5, '#d9a874'), 0.305, 1.0, sz * 0.27, wd); at(box(0.02, 0.12, 0.02, PAL.steel), 0.315, 1.05, sz * 0.05, wd); }
    at(box(0.62, 0.06, 1.12, '#a87445'), 0, 2.02, 0, wd);
    at(wd, -4.7, 0, 2.6, scene);
    colC(-4.7, 2.6, 0.6, 1.1, 2.05);
  }
  // window seat in the sun (warm: cats love it)
  {
    const ws = new THREE.Group();
    at(box(1.1, 0.4, 0.5, '#f4ead8'), 0, 0.2, 0, ws);
    const cush = at(box(1.06, 0.08, 0.46, '#c97b9a'), 0, 0.44, 0, ws);
    for (const sx of [-1, 1]) at(box(0.3, 0.26, 0.1, '#f2c6d6'), sx * 0.36, 0.58, -0.18, ws, -0.2);
    at(ws, 0.2, 0, -3.75, scene);
    colC(0.2, -3.75, 1.1, 0.5, 0.48);
    const s = K.furSurface('the window seat', [cush]);
    K.napSpot(s, 0.2, -3.7, 0.2, -3.05, { minX: -0.33, maxX: 0.73, minZ: -3.96, maxZ: -3.52 }, true);
    // a patch of sunlight on the floor in front of it
    at(mesh(new THREE.PlaneGeometry(1.0, 1.1), new THREE.MeshBasicMaterial({ color: '#fff2c2', transparent: true, opacity: 0.28, depthWrite: false }), { cast: false }), 0.2, 0.004, -2.9, scene, -PI / 2);
  }
  K.rug(-2.2, -0.6, 1.4, 0.8, '#c97b9a');
  // laundry basket overflowing with clothes
  {
    const lb = new THREE.Group();
    at(cyl(0.22, 0.18, 0.45, '#d8c39a', 10), 0, 0.225, 0, lb);
    for (const [c, x, z, y] of [['#e56b6f', -0.06, 0.02, 0.47], ['#86b3d1', 0.07, -0.04, 0.5], ['#f2b134', 0.0, 0.08, 0.46]]) at(sph(0.11, c), x, y, z, lb).scale.set(1, 0.45, 0.8);
    at(box(0.3, 0.02, 0.12, '#86b3d1'), 0.18, 0.4, 0.1, lb, 0.2, 0.3, -0.9);
    at(lb, 0.65, 0, 3.55, scene);
    colC(0.65, 3.55, 0.42, 0.42, 0.5);
  }
  K.catTree(-4.45, -1.6, { x: -3.85, z: -1.6 });
  K.catBed(-0.3, 3.35, { x: -0.3, z: 2.8 }, '#8fb8de');
  K.bowl(0.7, 2.3, { x: 0.3, z: 2.3 }, PI / 2);
  K.trashCan(-4.62, 3.6);
  K.plant(-3.65, 3.55, 0.9);

  // ---------------- bathroom ----------------
  const env = roomEnv();
  const chrome = new THREE.MeshStandardMaterial({ color: '#f1f4f7', metalness: 0.95, roughness: 0.1, envMap: env, envMapIntensity: 1.2 });
  const porcelain = mat('#fbfbf8', { roughness: 0.25, flatShading: false });
  // bathtub along the north wall: hollow, with a skirt, claw-ish feet and a chrome tap; cats nap inside it
  {
    const T = { x0: 3.15, x1: 4.97, z0: -3.98, z1: -3.2, h: 0.56, t: 0.07 };
    const cx = (T.x0 + T.x1) / 2, cz = (T.z0 + T.z1) / 2, w = T.x1 - T.x0, d = T.z1 - T.z0;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) at(sph(0.045, '#e8c35a'), cx + sx * (w / 2 - 0.12), 0.03, cz + sz * (d / 2 - 0.1), scene);
    at(box(w, 0.13, d, porcelain), cx, 0.04 + 0.065, cz, scene); // base under the inner floor
    for (const [bw, bd, x, z] of [[w, T.t, cx, T.z0 + T.t / 2], [w, T.t, cx, T.z1 - T.t / 2], [T.t, d, T.x0 + T.t / 2, cz], [T.t, d, T.x1 - T.t / 2, cz]]) {
      at(box(bw, T.h - 0.04, bd, porcelain), x, 0.04 + (T.h - 0.04) / 2, z, scene);
      at(box(bw + 0.01, 0.03, bd + 0.01, porcelain), x, T.h + 0.005, z, scene); // rolled rim
    }
    const inner = at(box(w - 2 * T.t, 0.02, d - 2 * T.t, mat('#eef4f5', { roughness: 0.2, flatShading: false })), cx, 0.17, cz, scene);
    at(cyl(0.02, 0.02, 0.005, chrome, 10), T.x1 - 0.25, 0.183, cz, scene);
    const tap = new THREE.CatmullRomCurve3([[T.x1 - 0.04, T.h + 0.02, cz], [T.x1 - 0.04, T.h + 0.2, cz], [T.x1 - 0.16, T.h + 0.22, cz], [T.x1 - 0.2, T.h + 0.14, cz]].map((p) => new THREE.Vector3(...p)));
    at(mesh(new THREE.TubeGeometry(tap, 20, 0.014, 8), chrome), 0, 0, 0, scene);
    col(T.x0, T.x1, T.z0, T.z1, T.h);
    const s = K.furSurface('the bathtub', [inner]);
    K.napSpot(s, cx - 0.1, cz, cx - 0.1, -2.55, { minX: T.x0 + 0.06, maxX: T.x1 - 0.06, minZ: T.z0 + 0.06, maxZ: T.z1 - 0.06 });
    at(tag(box(0.8, 0.012, 0.5, '#f2b134'), 'floor'), cx, 0.006, -2.85, scene).castShadow = false; // bath mat
  }
  // toilet, with a toilet-paper roll on the partition wall beside it
  {
    const tl = new THREE.Group();
    at(cyl(0.13, 0.16, 0.36, porcelain, 14), 0, 0.18, 0.05, tl);
    at(cyl(0.2, 0.17, 0.08, porcelain, 16), 0, 0.38, 0.08, tl).scale.set(1, 1, 1.25);
    at(cyl(0.2, 0.2, 0.025, '#f4f1ea', 16), 0, 0.435, 0.08, tl).scale.set(1, 1, 1.25);
    at(box(0.4, 0.36, 0.17, porcelain), 0, 0.62, -0.2, tl);
    at(box(0.42, 0.03, 0.19, porcelain), 0, 0.815, -0.2, tl);
    at(box(0.05, 0.02, 0.02, chrome), 0.13, 0.74, -0.1, tl);
    at(tl, 2.15, 0, -3.62, scene);
    colC(2.15, -3.6, 0.45, 0.72, 0.45);
    const roll = new THREE.Group();
    at(box(0.02, 0.03, 0.18, chrome), -0.01, 0, 0, roll);
    const paper = at(cyl(0.055, 0.055, 0.11, '#ffffff', 14), 0.06, -0.03, 0, roll, PI / 2);
    at(box(0.004, 0.14, 0.1, '#ffffff'), 0.11, -0.1, 0, roll); // the loose end hanging down
    at(roll, PX + 0.06, 0.7, -3.15, scene);
    W.tp = { pos: new THREE.Vector3(PX + 0.12, 0.7, -3.15), floor: { x: PX + 0.55, z: -3.0 }, roll, paper };
  }
  // vanity with a basin, chrome tap and mirror (toiletries to knock off)
  {
    const v = new THREE.Group(), L = 1.1;
    at(box(0.5, 0.8, L, '#86b3d1'), 0, 0.4, 0, v);
    at(box(0.54, 0.05, L + 0.04, '#f4f1ea'), 0, 0.825, 0, v);
    for (const sz of [-1, 1]) at(box(0.01, 0.6, L / 2 - 0.06, shade('#86b3d1', 1.1)), -0.255, 0.42, sz * L / 4, v);
    at(cyl(0.16, 0.13, 0.03, porcelain, 16), -0.02, 0.86, 0, v);
    at(cyl(0.135, 0.135, 0.005, mat('#dfe8ea', { flatShading: false }), 16), -0.02, 0.877, 0, v);
    at(cyl(0.012, 0.012, 0.16, chrome, 8), 0.18, 0.93, 0, v);
    at(cyl(0.01, 0.01, 0.12, chrome, 8), 0.12, 1.0, 0, v, 0, 0, PI / 2);
    at(v, 4.72, 0, -0.8, scene);
    colC(4.72, -0.8, 0.54, L, 0.86);
    const mirror = new THREE.Group();
    at(box(0.6, 0.75, 0.03, '#f4f1ea'), 0, 0, 0.015, mirror);
    at(mesh(new THREE.PlaneGeometry(0.52, 0.67), new THREE.MeshStandardMaterial({ color: '#dfe9ef', metalness: 0.9, roughness: 0.05, envMap: env }), { cast: false }), 0, 0, 0.032, mirror);
    K.place(mirror, 'e', -0.8, 1.6);
    for (const z of [-1.2, -0.42]) K.slot('vanity', [4.58, 0.85, z], [4.86, 0.85, z], [-1, 0], [-1, 0], [3.9, z], null, ['toothcup', 'lotion', 'perfume', 'toothcup', 'lotion']);
  }
  // towel rail
  {
    const tr = new THREE.Group();
    at(cyl(0.01, 0.01, 0.7, chrome, 6), 0, 0, 0.06, tr, 0, 0, PI / 2);
    for (const sx of [-1, 1]) at(box(0.02, 0.02, 0.06, chrome), sx * 0.34, 0, 0.03, tr);
    at(box(0.5, 0.6, 0.03, '#e56b6f'), 0, -0.28, 0.07, tr);
    K.place(tr, 's', 2.2, 1.25);
  }
  K.litterBox(4.4, 3.3, { x: 3.75, z: 3.3 });
  K.trashCan(1.75, 3.6, '#9fb8c8');
  K.plant(4.65, 1.5, 0.75, '#f1ece2');

  K.lights({ points: [[-3.57, 0.82, -3.82, 1.0], [-1.07, 0.82, -3.82, 1.0], [3.1, 2.4, 0, 1.5, '#fff1dc'], [0.2, 1.6, -3.2, 0.8, '#fff2c2']] });
  buildDisco(K, -2.0, 0.6);

  // ---------------- level data ----------------
  W.playerStart = { x: -1.2, z: 2.6, yaw: 0.3 };
  W.partySpots = [{ x: -2.55, z: 0.5 }, { x: -1.95, z: 0.9 }, { x: -1.35, z: 0.5 }];
  W.guest.spots = [{ x: -3.05, z: -0.2 }, { x: -2.15, z: -0.6 }, { x: -1.2, z: -0.35 }];
  W.outro = {
    greet: [{ x: -1.55, z: 3.0 }, { x: -1.15, z: 2.55 }, { x: -3.45, z: 2.9 }],
    cam: {
      door: { pos: new THREE.Vector3(-0.6, 1.55, 0.9), look: new THREE.Vector3(-2.5, 1.15, 3.8) },
      wide: { pos: new THREE.Vector3(0.3, 1.85, 2.9), look: new THREE.Vector3(-2.0, 0.6, 0.1) },
    },
  };
  W.menuCam = (t) => ({ pos: new THREE.Vector3(Math.sin(t) * 1.0 + 0.2, 2.2, 2.9), look: new THREE.Vector3(-2.0, 0.5, -1.6) });
  W.zones = [{ key: 'bathroom', thing: 'bathroom floor', quips: 'kitchen', rect: BATH, min: 4, area: 1.2 }];
  W.startMess = (game) => {
    game.messes.spawnFur(sBed, BX, -2.4, 0.5, ['#8f959e', '#f4f1ea', '#f4f1ec', '#e8a65a'], 20);
    game.messes.breakAt(3.3, 0.9, 'toothcup');
  };
}
