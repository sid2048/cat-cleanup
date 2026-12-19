// Level 3, "The Home Office": a big desk with an 80s computer (cats LOVE lying on the keyboard), a swivel chair,
// a dot-matrix printer that jams paper everywhere, filing cabinet, bookshelves of knick-knacks, a daybed.
import * as THREE from 'three';
import { PAL, PI, mat, mesh, at, box, sph, cyl, rand, pick, shade, canvasTex } from '../gfx.js';
import { buildBoombox, buildDisco } from '../retro.js';

export function buildOffice(K) {
  const { scene, W, colC } = K;
  const carpet = canvasTex(256, (g, s) => {
    g.fillStyle = '#6d7f96'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 5000; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '40,50,70' : '150,165,190'},${rand(0.08, 0.25)})`; g.fillRect(rand(0, s), rand(0, s), 2, 2); }
  }, 4, 3);
  const SAGE = '#a9c4a8', CREAM = '#ece4d2';
  K.shell({ floorTex: carpet, walls: [SAGE, SAGE, CREAM, CREAM], lamps: [[-1.2, -1.2], [1.5, 1.2]] });
  // window over the desk, with 80s venetian blinds half down
  K.window('n', -1.1, 1.8, 1.4, 0.95);
  { const bl = new THREE.Group(); for (let i = 0; i < 9; i++) at(box(1.42, 0.012, 0.05, '#f2ead8'), 0, 0.45 - i * 0.045, 0.09, bl, 0.5); at(box(1.5, 0.06, 0.08, '#f2ead8'), 0, 0.5, 0.09, bl); K.place(bl, 'n', -1.1, 1.8); }
  K.art('s', -2.0, 1.7, 0.8, 0.55, '#f4a259');
  K.door('s', 2.6, { color: '#9a6440', matColor: '#3d4a5c' });

  // ---------------- the desk ----------------
  const DZ = -3.12, DH = 0.75, DX0 = -2.9, DX1 = 0.7;
  const desk = new THREE.Group();
  const top = at(box(DX1 - DX0, 0.05, 0.75, '#7a5536'), 0, DH - 0.025, 0, desk);
  at(box(0.5, DH - 0.05, 0.7, '#6a4a30'), -(DX1 - DX0) / 2 + 0.27, (DH - 0.05) / 2, 0, desk); // drawer pedestal
  for (let r = 0; r < 3; r++) at(box(0.44, 0.18, 0.01, '#7a5536'), -(DX1 - DX0) / 2 + 0.27, 0.13 + r * 0.22, 0.355, desk);
  at(box(0.05, DH - 0.05, 0.7, '#6a4a30'), (DX1 - DX0) / 2 - 0.03, (DH - 0.05) / 2, 0, desk);
  at(desk, (DX0 + DX1) / 2, 0, DZ, scene);
  colC((DX0 + DX1) / 2, DZ, DX1 - DX0, 0.75, DH);
  const deskTop = K.furSurface('the desk', [top]);
  // beige computer: CRT monitor (green terminal text that types itself), keyboard, mouse
  const scr = document.createElement('canvas'); scr.width = 128; scr.height = 96;
  const sg = scr.getContext('2d'), stex = new THREE.CanvasTexture(scr);
  stex.colorSpace = THREE.SRGBColorSpace;
  const term = { lines: ['C:\\> DIR', 'CATS.TXT   MEOW.EXE', 'C:\\> _'], t: 0, gib: false };
  const drawTerm = () => {
    sg.fillStyle = '#06140a'; sg.fillRect(0, 0, 128, 96);
    sg.fillStyle = '#44ff7a'; sg.font = '9px monospace';
    term.lines.slice(-9).forEach((l, i) => sg.fillText(l, 5, 12 + i * 10));
    sg.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 0; y < 96; y += 2) sg.fillRect(0, y, 128, 1);
    stex.needsUpdate = true;
  };
  drawTerm();
  const MX = -1.55;
  const mon = new THREE.Group();
  at(box(0.42, 0.36, 0.36, '#e6dcc4'), 0, 0.2, 0, mon);
  at(box(0.32, 0.22, 0.2, '#d9cfb6'), 0, 0.2, -0.24, mon);
  at(mesh(new THREE.PlaneGeometry(0.32, 0.24), new THREE.MeshBasicMaterial({ map: stex, toneMapped: false }), { cast: false }), 0, 0.21, 0.181, mon);
  at(box(0.3, 0.03, 0.26, '#d9cfb6'), 0, 0.015, 0, mon);
  at(mon, MX, DH, -3.25, scene);
  const keys = canvasTex(128, (g, s) => {
    g.fillStyle = '#d9cfb6'; g.fillRect(0, 0, s, s);
    for (let r = 0; r < 5; r++) for (let c = 0; c < 14; c++) { g.fillStyle = r === 4 && c > 3 && c < 10 ? '#efe7d4' : '#f2ead8'; g.fillRect(3 + c * 8.9, 10 + r * 22, 7, 18); }
  });
  keys.wrapS = keys.wrapT = THREE.ClampToEdgeWrapping;
  const kb = at(mesh(new THREE.BoxGeometry(0.46, 0.03, 0.17), [mat('#d9cfb6'), mat('#d9cfb6'), new THREE.MeshStandardMaterial({ map: keys, roughness: 0.7 }), mat('#d9cfb6'), mat('#d9cfb6'), mat('#d9cfb6')]), MX, DH + 0.015, -2.9, scene);
  at(box(0.06, 0.025, 0.1, '#e6dcc4'), MX + 0.36, DH + 0.012, -2.9, scene);
  // the keyboard is a nap spot: a cat lying on it makes the computer type gibberish… and print it
  const kbSpot = K.napSpot(deskTop, MX, -2.98, MX, -2.35, { minX: MX - 0.45, maxX: MX + 0.45, minZ: -3.47, maxZ: -2.76 }, true);
  kbSpot.keyboard = true;
  W.computer = { term, kbSpot };
  K.anim((dt) => {
    term.t += dt;
    const gib = !!kbSpot.occupiedBy && kbSpot.occupiedBy.poseName === 'sleep';
    if (gib && term.t > 0.12) { term.t = 0; const l = term.lines; if (!term.gib) l.push(''); l[l.length - 1] += pick('fffffffjjjjjjj;;;;asdf'); if (l[l.length - 1].length > 19) l.push(''); drawTerm(); }
    else if (!gib && term.t > 0.5) { term.t = 0; const l = term.lines; l[l.length - 1] = l[l.length - 1].endsWith('_') ? l[l.length - 1].slice(0, -1) : l[l.length - 1] + '_'; drawTerm(); }
    term.gib = gib;
  });
  // desk lamp + desk clutter slots
  {
    const lamp = new THREE.Group();
    at(cyl(0.07, 0.08, 0.02, '#2a2930'), 0, 0.01, 0, lamp);
    at(cyl(0.008, 0.008, 0.32, '#2a2930', 5), 0, 0.17, 0, lamp, 0, 0, 0.3);
    at(cyl(0.008, 0.008, 0.28, '#2a2930', 5), -0.13, 0.42, 0, lamp, 0, 0, -0.9);
    at(cyl(0.04, 0.08, 0.1, mat('#d2453f', { side: THREE.DoubleSide }), 8, true), 0.05, 0.47, 0, lamp, 0, 0, 2.2);
    at(lamp, 0.48, DH, -3.35, scene);
  }
  for (const x of [-2.55, -0.65, 0.1]) K.slot('desk', [x, DH, -2.88], [x, DH, -3.2], [0, 1], [0, 1], [x, -2.3], null, ['mug', 'mug', 'pencup', 'frame', 'cube', 'glass']);
  // swivel chair
  {
    const ch = new THREE.Group();
    for (let i = 0; i < 5; i++) { const a = (i / 5) * PI * 2; at(box(0.3, 0.03, 0.04, '#2a2930'), Math.cos(a) * 0.15, 0.05, Math.sin(a) * 0.15, ch, 0, -a, 0); at(sph(0.03, '#2a2930'), Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3, ch); }
    at(cyl(0.03, 0.03, 0.38, '#5a5a62', 8), 0, 0.25, 0, ch);
    const seat = at(box(0.5, 0.09, 0.48, '#3d4a6c'), 0, 0.48, 0, ch);
    at(box(0.48, 0.55, 0.08, '#3d4a6c'), 0, 0.82, 0.24, ch, 0.1);
    at(ch, -1.6, 0, -2.25, scene, 0, 0.3);
    colC(-1.6, -2.25, 0.5, 0.5, 0.55);
    const s = K.furSurface('the office chair', [seat]);
    K.napSpot(s, -1.6, -2.27, -1.6, -1.6, { minX: -1.86, maxX: -1.34, minZ: -2.5, maxZ: -2.0 });
  }
  // dot-matrix printer on a little cabinet, fanfold paper behind it
  {
    const pc = K.tag(new THREE.Group(), 'printer');
    at(box(0.7, 0.6, 0.5, '#8a6a4a'), 0, 0.3, 0, pc);
    at(box(0.5, 0.18, 0.36, '#e6dcc4'), 0, 0.69, 0.02, pc);
    at(box(0.42, 0.02, 0.06, '#2a2930'), 0, 0.785, 0.12, pc);
    at(box(0.36, 0.2, 0.004, '#ffffff'), 0, 0.88, -0.12, pc, -0.25);
    for (let i = 0; i < 6; i++) at(box(0.38, 0.01, 0.28, '#ffffff'), 0, 0.04 + i * 0.012, 0.36, pc); // fanfold stack on the floor
    at(pc, 2.0, 0, -3.2, scene);
    colC(2.0, -3.2, 0.7, 0.5, 0.8);
    W.printer = { pos: new THREE.Vector3(2.0, 0.8, -3.2), out: { x: 2.0, z: -2.65 } };
  }
  // filing cabinet
  {
    const fc = new THREE.Group();
    at(box(0.45, 1.0, 0.5, '#8d97a3'), 0, 0.5, 0, fc);
    for (let r = 0; r < 3; r++) { at(box(0.4, 0.28, 0.01, '#9ea8b4'), 0, 0.18 + r * 0.32, 0.25, fc); at(box(0.1, 0.02, 0.02, '#c5ccd4'), 0, 0.26 + r * 0.32, 0.26, fc); }
    at(fc, 3.0, 0, -3.2, scene);
    colC(3.0, -3.2, 0.45, 0.5, 1.0);
    K.slot('filing cabinet', [3.0, 1.0, -3.08], [3.0, 1.0, -3.33], [0, 1], [0, 1], [3.0, -2.55], null, ['mug', 'plant', 'trophy', 'globe']);
  }
  // bookshelves on the east wall, knick-knacks on top
  for (const z of [-1.55, -0.45]) {
    const bs = new THREE.Group(), BW = 0.95, BH = 1.7, BD = 0.34;
    for (const s of [-1, 1]) at(box(BD, BH, 0.04, PAL.wood), 0, BH / 2, s * (BW / 2 - 0.02), bs);
    at(box(BD, 0.04, BW, PAL.wood), 0, BH - 0.02, 0, bs);
    at(box(0.02, BH, BW, shade(PAL.wood, 0.8)), BD / 2 - 0.01, BH / 2, 0, bs);
    for (const y of [0.02, 0.42, 0.84, 1.26]) {
      at(box(BD, 0.03, BW - 0.06, PAL.wood), 0, y, 0, bs);
      let zz = -BW / 2 + 0.06;
      while (zz < BW / 2 - 0.1) { const w = rand(0.03, 0.07), h = rand(0.2, 0.32); at(box(rand(0.2, 0.26), h, w, PAL.books[Math.floor(Math.random() * 7)]), -0.01, y + 0.015 + h / 2, zz + w / 2, bs); zz += w + 0.004; }
    }
    at(bs, 4.33, 0, z, scene);
    colC(4.33, z, BD, BW, BH);
    K.slot('bookshelf', [4.25, BH, z - 0.2], [4.3, BH, z + 0.22], [0, -1], [-1, -0.3], [3.6, z], null, ['globe', 'trophy', 'plant', 'cube', 'frame']);
  }
  // daybed under a corkboard
  {
    const db = new THREE.Group();
    at(box(0.85, 0.3, 1.95, '#c8955f'), 0, 0.2, 0, db);
    const mat1 = at(box(0.8, 0.14, 1.9, '#d97a5f'), 0, 0.42, 0, db);
    at(box(0.2, 0.45, 1.95, '#c8955f'), -0.33, 0.6, 0, db);
    for (const sz of [-1, 1]) at(cyl(0.11, 0.11, 0.7, '#f2c641', 8), 0, 0.6, sz * 0.86, db, 0, 0, PI / 2);
    at(db, -3.97, 0, 0.6, scene);
    colC(-3.97, 0.6, 0.85, 1.95, 0.5);
    const s = K.furSurface('the daybed', [mat1]);
    for (const z of [0.15, 1.05]) K.napSpot(s, -3.85, z, -3.2, z, { minX: -4.2, maxX: -3.6, minZ: z - 0.42, maxZ: z + 0.42 });
    const cb = new THREE.Group();
    at(box(1.2, 0.8, 0.03, '#c8955f'), 0, 0, 0.015, cb);
    at(box(1.12, 0.72, 0.01, '#c99a63'), 0, 0, 0.033, cb);
    for (let i = 0; i < 8; i++) at(box(0.16, 0.12, 0.004, pick(['#fff59d', '#ffffff', '#ffb3c7', '#b3e5fc'])), rand(-0.45, 0.45), rand(-0.26, 0.26), 0.04, cb, 0, 0, rand(-0.2, 0.2));
    K.place(cb, 'w', 0.6, 1.55);
  }
  // side table by the daybed, with the boombox
  K.table(-3.95, -1.1, 0.6, 0.45, 0.5, '#7a5536', '#5a3a24');
  buildBoombox(K, -3.95, 0.5, -1.1, PI / 2);
  K.rug(0.2, 0.6, 1.5, 1.0, '#b5523b');
  K.catTree(3.9, 2.8, { x: 3.3, z: 2.8 });
  K.catBed(1.2, 2.95, { x: 1.2, z: 2.4 });
  K.litterBox(-3.85, 2.9, { x: -3.25, z: 2.9 });
  K.bowl(3.95, 1.2, { x: 3.55, z: 1.2 }, PI / 2);
  K.trashCan(1.05, -3.15, '#5a6474');
  K.trashCan(-3.95, -2.2, '#5a6474');
  K.plant(-3.95, -3.05, 1.0);
  K.plant(4.05, -3.05, 1.1);

  K.lights({ hemi: ['#fff1de', '#9aa6b8', 1.4], points: [[0.53, 1.1, -3.25, 1.3], [-1.55, 1.0, -2.9, 0.6, '#7affb0'], [-2.0, 2.3, 1.5, 1.2]] });
  buildDisco(K, 0.2, 0.5);

  // ---------------- level data ----------------
  W.playerStart = { x: 1.6, z: 2.1, yaw: 0.45 };
  W.partySpots = [{ x: -0.35, z: 0.85 }, { x: 0.2, z: 1.15 }, { x: 0.75, z: 0.85 }];
  W.guest.spots = [{ x: -0.85, z: 0.05 }, { x: 0.1, z: -0.35 }, { x: 1.0, z: -0.05 }];
  W.outro = {
    greet: [{ x: 1.75, z: 2.55 }, { x: 1.45, z: 2.05 }, { x: 3.4, z: 2.0 }],
    cam: {
      door: { pos: new THREE.Vector3(0.4, 1.55, 0.4), look: new THREE.Vector3(2.6, 1.15, 3.4) },
      wide: { pos: new THREE.Vector3(1.9, 1.8, 2.75), look: new THREE.Vector3(0.0, 0.65, 0.25) },
    },
  };
  W.menuCam = (t) => ({ pos: new THREE.Vector3(Math.sin(t) * 1.0 + 2.0, 2.1, 2.6), look: new THREE.Vector3(-1.0, 0.6, -1.6) });
  W.zones = [];
  W.startMess = (game) => {
    const day = W.furSurfaces.find((s) => s.name === 'the daybed');
    game.messes.spawnFur(day, -3.9, 0.6, 0.5, ['#2b2730', '#efe4d2', '#6f7a86', '#4a3428'], 18);
    game.messes.spawnPaper(2.0, -2.5, 7);
  };
}
