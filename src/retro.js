// Retro corner: CRT TV (a warm nap spot that plays fish videos), VCR blinking 12:00, tapes, game console,
// boombox, wall phone with a curly cord, a pink neon cat sign, and the poster. Returns animate(dt).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PI, mat, basic, mesh, at, box, sph, cyl, rand, setFX, canvasTex, roomEnv } from './gfx.js';

const BLACK = '#2b2830', PLASTIC = '#1d1c21', SILVER = '#c5ccd4';

export function buildRetro(K) {
  const { scene, W, colC, tag, furSurface } = K;
  const napSpot = (...a) => K.napSpot(...a);
  const anim = [];

  // ---------------- TV stand + CRT ----------------
  // built facing +z, then turned to face the couch (-z)
  const STAND = { x: -2.45, z: -0.75, w: 1.4, d: 0.6, h: 0.42 };
  const tvg = new THREE.Group();
  at(box(STAND.w, 0.04, STAND.d, BLACK), 0, STAND.h - 0.02, 0, tvg);
  at(box(STAND.w, 0.04, STAND.d, BLACK), 0, 0.06, 0, tvg);
  at(box(STAND.w - 0.04, 0.04, STAND.d - 0.04, PLASTIC), 0, 0.02, 0, tvg);
  for (const s of [-1, 1]) at(box(0.04, STAND.h - 0.04, STAND.d, BLACK), s * (STAND.w / 2 - 0.02), STAND.h / 2, 0, tvg);
  at(box(0.03, 0.32, STAND.d - 0.04, BLACK), 0.15, 0.24, 0, tvg);
  at(box(STAND.w - 0.04, 0.32, 0.02, PLASTIC), 0, 0.24, -STAND.d / 2 + 0.01, tvg);
  at(box(STAND.w, 0.008, 0.012, SILVER), 0, STAND.h - 0.004, STAND.d / 2, tvg); // chrome edge

  // CRT: walnut woodgrain cabinet, tapered tube housing, curved glass in a raised bezel, silver control column
  const T = { x: 0.3, y: STAND.h, w: 0.76, h: 0.56, d: 0.42, z: 0.08 };
  const wood = canvasTex(128, (g, s) => {
    g.fillStyle = '#6b4528'; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 46; i++) {
      const y = Math.random() * s, a = rand(1, 4), f = rand(0.02, 0.06), ph = rand(0, 6);
      g.strokeStyle = `rgba(${Math.random() < 0.5 ? '40,22,10' : '150,98,58'},${rand(0.15, 0.45)})`;
      g.lineWidth = rand(0.6, 2);
      g.beginPath();
      for (let x = 0; x <= s; x += 4) g.lineTo(x, y + Math.sin(x * f + ph) * a);
      g.stroke();
    }
  }, 1, 1);
  const woodMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55, flatShading: true });
  const cab = mesh(new RoundedBoxGeometry(T.w, T.h, T.d, 2, 0.035), woodMat);
  at(cab, T.x, T.y + T.h / 2, T.z, tvg);
  const back = mesh(new THREE.CylinderGeometry(0.21, 0.33, 0.17, 4, 1), '#2a2830');
  back.scale.set(1.15, 1, 0.88);
  at(back, T.x, T.y + 0.27, T.z - T.d / 2 - 0.08, tvg, -PI / 2, PI / 4, 0);
  for (let i = 0; i < 5; i++) at(box(0.2, 0.006, 0.004, '#141317'), T.x, T.y + 0.36 - i * 0.02, T.z - T.d / 2 - 0.165, tvg); // vents
  const FZ = T.z + T.d / 2; // front face
  at(box(T.w - 0.05, T.h - 0.05, 0.012, '#26242b'), T.x, T.y + T.h / 2, FZ + 0.002, tvg);
  // raised bezel: a rounded-rectangle frame around the screen
  const SW = 0.5, SH = 0.385, SX = T.x - 0.075, SY = T.y + 0.3;
  const rr = (w, h, r) => {
    const sh = new THREE.Shape();
    sh.moveTo(-w / 2 + r, -h / 2); sh.lineTo(w / 2 - r, -h / 2); sh.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    sh.lineTo(w / 2, h / 2 - r); sh.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); sh.lineTo(-w / 2 + r, h / 2);
    sh.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); sh.lineTo(-w / 2, -h / 2 + r); sh.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    return sh;
  };
  const frame = rr(SW + 0.07, SH + 0.07, 0.06);
  frame.holes.push(rr(SW, SH, 0.045));
  at(mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.018, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 1, curveSegments: 4 }), '#4a4852'),
    SX, SY, FZ + 0.006, tvg);
  // curved glass: a plane bulged outward (0 at the edges), canvas masks the rounded corners
  const bulged = (w, h, amt) => {
    const g = new THREE.PlaneGeometry(w, h, 12, 10), pa = g.attributes.position;
    for (let i = 0; i < pa.count; i++) {
      const u = (2 * pa.getX(i)) / w, v = (2 * pa.getY(i)) / h;
      pa.setZ(i, amt * (1 - u * u) * (1 - v * v));
    }
    g.computeVertexNormals();
    return g;
  };
  const scr = document.createElement('canvas');
  scr.width = 128; scr.height = 96;
  const sctx = scr.getContext('2d');
  const screenTex = new THREE.CanvasTexture(scr);
  screenTex.colorSpace = THREE.SRGBColorSpace;
  const screen = mesh(bulged(SW, SH, 0.022), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }), { cast: false });
  at(screen, SX, SY, FZ + 0.012, tvg);
  const glare = canvasTex(64, (g, s) => {
    const lg = g.createLinearGradient(0, 0, s, s);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.28, 'rgba(255,255,255,0.0)');
    lg.addColorStop(0.36, 'rgba(255,255,255,0.75)'); lg.addColorStop(0.46, 'rgba(255,255,255,0)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg; g.fillRect(0, 0, s, s);
  });
  at(mesh(bulged(SW, SH, 0.024), new THREE.MeshBasicMaterial({ map: glare, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }), { cast: false }),
    SX, SY, FZ + 0.013, tvg);
  // control column: channel dial, volume knob, push buttons, speaker grille, power LED
  const CX = T.x + 0.28;
  at(box(0.13, T.h - 0.09, 0.01, '#b9c0c8'), CX, T.y + T.h / 2, FZ + 0.01, tvg);
  const dial = at(cyl(0.036, 0.04, 0.03, '#2a2830', 12), CX, SY + 0.12, FZ + 0.03, tvg, PI / 2);
  at(box(0.006, 0.032, 0.012, SILVER), 0, -0.02, 0, dial, -PI / 2); // pointer ridge
  for (let i = 0; i < 12; i++) { const a = (i / 12) * PI * 2; at(box(0.004, 0.004, 0.002, '#26242b'), CX + Math.cos(a) * 0.05, SY + 0.12 + Math.sin(a) * 0.05, FZ + 0.016, tvg); }
  at(cyl(0.022, 0.025, 0.024, '#2a2830', 10), CX, SY + 0.0, FZ + 0.027, tvg, PI / 2);
  for (let i = 0; i < 4; i++) at(box(0.022, 0.014, 0.012, i === 0 ? '#d2453f' : '#3a3841'), CX - 0.036 + i * 0.024, SY - 0.075, FZ + 0.018, tvg);
  for (let i = 0; i < 7; i++) at(box(0.09, 0.006, 0.004, '#26242b'), CX, T.y + 0.07 + i * 0.016, FZ + 0.017, tvg);
  at(sph(0.006, basic('#ff3b3b')), CX + 0.045, SY - 0.11, FZ + 0.017, tvg);
  at(box(0.08, 0.016, 0.004, '#cfd5dd'), SX - 0.17, T.y + 0.05, FZ + 0.01, tvg); // nameplate
  // rabbit-ear antenna at the back of the top
  const antBase = at(sph(0.03, "#26242b"), T.x, T.y + T.h, T.z - 0.15, tvg);
  antBase.scale.set(1.3, 0.6, 1);
  for (const sgn of [-1, 1]) {
    const rod = new THREE.Group();
    at(cyl(0.0035, 0.0035, 0.46, SILVER, 5), 0, 0.23, 0, rod);
    at(sph(0.007, SILVER), 0, 0.46, 0, rod);
    at(rod, T.x + sgn * 0.02, T.y + T.h + 0.01, T.z - 0.15, tvg, -0.3, 0, sgn * -0.5);
  }
  // the flat top the cats nap on (same veneer)
  const tvTop = at(mesh(new THREE.BoxGeometry(T.w - 0.05, 0.008, T.d - 0.05), woodMat), T.x, T.y + T.h + 0.002, T.z, tvg);

  // VCR in the right bay, blinking 12:00 forever
  at(box(0.42, 0.085, 0.3, PLASTIC), 0.4, 0.122, 0.08, tvg);
  at(box(0.2, 0.018, 0.004, '#0c0b0e'), 0.33, 0.135, 0.232, tvg);
  for (let i = 0; i < 4; i++) at(box(0.022, 0.01, 0.006, '#77757f'), 0.47 + i * 0.03, 0.1, 0.232, tvg);
  const clock = canvasTex(64, (g, s) => {
    g.fillStyle = '#000'; g.fillRect(0, 0, s, s);
    g.fillStyle = '#5dff7a'; g.font = 'bold 30px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('12:00', s / 2, s / 2);
  });
  const vcrClock = mesh(new THREE.PlaneGeometry(0.075, 0.03), new THREE.MeshBasicMaterial({ map: clock, toneMapped: false }), { cast: false });
  at(vcrClock, 0.53, 0.14, 0.234, tvg);
  // tapes in the left bay
  const sleeves = ['#d2453f', '#3f6fd2', '#f2b134', '#2fa37a', '#8e4fd0'];
  for (let i = 0; i < 3; i++) {
    const t = at(box(0.19, 0.026, 0.105, PLASTIC), -0.42 + rand(-0.01, 0.01), 0.093 + i * 0.027, 0.06, tvg, 0, rand(-0.12, 0.12));
    at(box(0.192, 0.02, 0.07, sleeves[i]), 0, 0, 0.01, t);
  }
  for (let i = 0; i < 3; i++) {
    const t = at(box(0.026, 0.19, 0.105, PLASTIC), -0.2 + i * 0.03, 0.175, 0.04, tvg);
    at(box(0.028, 0.15, 0.08, sleeves[i + 2]), 0, 0, 0.005, t);
  }

  at(tvg, STAND.x, 0, STAND.z, scene, 0, PI);
  buildBoombox(K, STAND.x + 0.42, STAND.h, STAND.z, PI + 0.12); // on the stand, left of the TV
  colC(STAND.x, STAND.z, STAND.w, STAND.d + 0.04, T.y + T.h);
  // nap spot on top of the warm TV (cats prefer it); a bit of overhang is allowed, it's a big flat box
  const sTV = furSurface('the TV', [tvTop]);
  const tvX = STAND.x - T.x, frontZ = STAND.z - T.z - T.d / 2; // world z of the screen side
  // the cat lies across the front of the top, clear of the antenna at the back (its nose may poke over the edge)
  napSpot(sTV, tvX, frontZ + 0.17, tvX, STAND.z - 0.6,
    { minX: tvX - T.w / 2 - 0.07, maxX: tvX + T.w / 2 + 0.07, minZ: frontZ - 0.06, maxZ: frontZ + 0.29 });
  W.napSpots[W.napSpots.length - 1].warm = true;

  // the screen: mostly a fish video (cats approve), sometimes a sunset-grid show, static between channels
  const fish = Array.from({ length: 4 }, (_, i) => ({ x: rand(0, 128), y: 20 + i * 18, v: rand(8, 18) * (i % 2 ? -1 : 1), c: ['#ff9f43', '#ffd93d', '#ff6b9d', '#6be3ff'][i] }));
  const bubbles = Array.from({ length: 8 }, () => ({ x: rand(0, 128), y: rand(0, 96), v: rand(6, 14) }));
  const tv = { ch: 'fish', t: 0, next: rand(10, 16), staticT: 0, draw: 0, glow: 1 };
  const CHANNELS = ['fish', 'fish', 'grid', 'bars'];
  const drawScreen = () => {
    const g = sctx, t = tv.t;
    if (tv.staticT > 0 && !tv.party) {
      const img = g.createImageData(128, 96);
      for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
      g.putImageData(img, 0, 0);
      tv.glow = 0.9 + Math.random() * 0.4;
    } else if (tv.party) {
      // party channel: aerobics cat on a flashing dance floor
      const b = tv.beat, B = Math.floor(b), hop = Math.sin((b % 1) * PI), sw = Math.sin(b * PI);
      const BG = ['#ff4fa3', '#36c5f0', '#f2b134', '#8a5cf6'];
      g.fillStyle = BG[B % 4]; g.fillRect(0, 0, 128, 96);
      for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) { g.fillStyle = (i + j + B) % 2 ? '#1b1030' : BG[(i + j + B + 1) % 4]; g.fillRect(i * 16, 70 + j * 9, 16, 9); }
      const cx = 64 + sw * 10, cy = 52 - hop * 6;
      g.fillStyle = '#1b1030'; g.strokeStyle = '#1b1030'; g.lineWidth = 4; g.lineCap = 'round';
      g.beginPath(); g.ellipse(cx, cy, 11, 15, sw * 0.2, 0, PI * 2); g.fill();                       // body
      g.beginPath(); g.arc(cx + sw * 3, cy - 20, 9, 0, PI * 2); g.fill();                             // head
      for (const s2 of [-1, 1]) {
        g.beginPath(); g.moveTo(cx + sw * 3 + s2 * 8, cy - 24); g.lineTo(cx + sw * 3 + s2 * 6, cy - 34); g.lineTo(cx + sw * 3 + s2 * 1, cy - 27); g.fill(); // ears
        const up = (B % 2 === 0) === (s2 > 0);
        g.beginPath(); g.moveTo(cx + s2 * 8, cy - 6); g.lineTo(cx + s2 * 20, cy + (up ? -22 : 0)); g.stroke(); // arms
        g.beginPath(); g.moveTo(cx + s2 * 5, cy + 12); g.lineTo(cx + s2 * 9, 72); g.stroke();                // legs
      }
      g.beginPath(); g.moveTo(cx - 8, cy + 8); g.quadraticCurveTo(cx - 28, cy + sw * 12, cx - 22, cy - 14); g.stroke(); // tail
      if (b % 1 < 0.6) { g.fillStyle = '#fff'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('DANCE!', 64, 16); }
      tv.glow = 1.2 + hop * 0.3;
      tv.color = BG[B % 4];
    } else if (tv.ch === 'fish') {
      const gr = g.createLinearGradient(0, 0, 0, 96);
      gr.addColorStop(0, '#1f7fd1'); gr.addColorStop(1, '#0a2f66');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 96);
      g.fillStyle = '#d9c38a'; g.fillRect(0, 86, 128, 10);
      g.fillStyle = '#2fa36b';
      for (let i = 0; i < 5; i++) { const x = 10 + i * 27, sw = Math.sin(t * 1.5 + i) * 4; g.beginPath(); g.moveTo(x, 90); g.quadraticCurveTo(x + sw, 70, x + sw * 1.5, 58); g.lineTo(x + 4, 90); g.fill(); }
      for (const f of fish) {
        f.x += f.v * 0.08; if (f.x > 145) f.x = -17; if (f.x < -17) f.x = 145;
        const d = Math.sign(f.v), y = f.y + Math.sin(t * 2 + f.y) * 2;
        g.fillStyle = f.c;
        g.beginPath(); g.ellipse(f.x, y, 8, 5, 0, 0, PI * 2); g.fill();
        g.beginPath(); g.moveTo(f.x - d * 7, y); g.lineTo(f.x - d * 13, y - 5); g.lineTo(f.x - d * 13, y + 5); g.fill();
        g.fillStyle = '#000'; g.fillRect(f.x + d * 4 - 1, y - 2, 2, 2);
      }
      g.fillStyle = 'rgba(255,255,255,0.6)';
      for (const b of bubbles) { b.y -= b.v * 0.08; if (b.y < -3) { b.y = 99; b.x = rand(0, 128); } g.beginPath(); g.arc(b.x + Math.sin(t * 3 + b.x) * 1.5, b.y, 1.5, 0, PI * 2); g.fill(); }
      tv.glow = 0.95 + Math.sin(t * 0.7) * 0.05;
    } else if (tv.ch === 'grid') {
      const gr = g.createLinearGradient(0, 0, 0, 56);
      gr.addColorStop(0, '#2a0b4d'); gr.addColorStop(1, '#ff4fa3');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 56);
      g.fillStyle = '#ffd93d'; g.beginPath(); g.arc(64, 52, 22, PI, 0); g.fill();
      g.fillStyle = '#2a0b4d'; for (let i = 0; i < 4; i++) g.fillRect(40, 38 + i * 4.5, 48, 1 + i * 0.6);
      g.fillStyle = '#12052a'; g.fillRect(0, 56, 128, 40);
      g.strokeStyle = '#ff4fd8'; g.lineWidth = 1;
      for (let i = -8; i <= 8; i++) { g.beginPath(); g.moveTo(64 + i * 4, 56); g.lineTo(64 + i * 22, 96); g.stroke(); }
      for (let i = 0; i < 6; i++) { const y = 56 + Math.pow(((i + (t * 0.8) % 1) / 6), 2) * 40; g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
      tv.glow = 0.85;
    } else {
      ['#c0c0c0', '#c0c000', '#00c0c0', '#00c000', '#c000c0', '#c00000', '#0000c0'].forEach((c, i) => { g.fillStyle = c; g.fillRect(i * 128 / 7, 0, 128 / 7 + 1, 70); });
      g.fillStyle = '#101010'; g.fillRect(0, 70, 128, 26);
      g.fillStyle = '#fff'; g.fillRect(56, 78, 16, 10);
      tv.glow = 1.05;
    }
    // rounded tube corners
    g.fillStyle = '#050506';
    g.beginPath(); g.rect(0, 0, 128, 96); g.roundRect(0, 0, 128, 96, 12); g.fill('evenodd');
    // scanlines + vignette sell the CRT
    g.fillStyle = 'rgba(0,0,0,0.18)';
    for (let y = 0; y < 96; y += 2) g.fillRect(0, y, 128, 1);
    const v = g.createRadialGradient(64, 48, 30, 64, 48, 80);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.45)');
    g.fillStyle = v; g.fillRect(0, 0, 128, 96);
    screenTex.needsUpdate = true;
  };
  drawScreen();
  const tvLight = new THREE.PointLight('#8ab4ff', 1.4, 3.6, 1.6);
  tvLight.position.set(tvX, T.y + 0.3, STAND.z - 0.6);
  scene.add(tvLight);
  let vcrT = 0;
  const tvBlue = new THREE.Color('#8ab4ff');
  anim.push((dt, game) => {
    const party = !!(game && game.party && game.party.active);
    if (party !== !!tv.party) tv.draw = 0;
    tv.party = party;
    if (party) tv.beat = game.party.beat;
    tv.t += dt;
    if ((tv.next -= dt) <= 0) { tv.staticT = 0.35; tv.next = rand(9, 18); tv.ch = CHANNELS[(Math.random() * CHANNELS.length) | 0]; }
    if (tv.staticT > 0) tv.staticT -= dt;
    if ((tv.draw -= dt) <= 0) { tv.draw = tv.staticT > 0 && !tv.party ? 0.04 : 1 / 15; drawScreen(); }
    tvLight.intensity = 1.4 * tv.glow * (0.9 + Math.random() * 0.12);
    if (tv.party) tvLight.color.set(tv.color); else tvLight.color.copy(tvBlue);
    vcrT += dt;
    vcrClock.visible = vcrT % 1 < 0.6;
  });

  // ---------------- game console + controllers on the rug ----------------
  {
    const RY = 0.012, cx = -2.4, cz = -1.28;
    const con = new THREE.Group();
    at(box(0.25, 0.05, 0.18, '#c9c8cf'), 0, 0.025, 0, con);
    at(box(0.25, 0.006, 0.07, '#5a5862'), 0, 0.051, -0.03, con);
    at(box(0.11, 0.07, 0.022, '#d2453f'), 0, 0.075, -0.035, con); // cartridge
    at(box(0.1, 0.03, 0.004, '#f2e9d8'), 0, 0.085, -0.023, con);
    at(box(0.03, 0.012, 0.02, '#77757f'), -0.08, 0.056, 0.05, con);
    at(sph(0.005, basic('#ff3b3b')), 0.09, 0.052, 0.07, con);
    at(con, cx, RY, cz, scene, 0, 0.2 + PI);
    const pad = (x, z, ry) => {
      const p = new THREE.Group();
      at(box(0.13, 0.022, 0.056, '#2d2b33'), 0, 0.011, 0, p);
      at(box(0.032, 0.006, 0.01, '#8a8893'), -0.035, 0.024, 0, p);
      at(box(0.01, 0.006, 0.032, '#8a8893'), -0.035, 0.024, 0, p);
      for (const bx of [0.03, 0.05]) at(cyl(0.008, 0.008, 0.006, '#d2453f', 8), bx, 0.024, bx === 0.03 ? 0.006 : -0.006, p);
      for (const bx of [-0.004, 0.012]) at(box(0.012, 0.004, 0.005, '#8a8893'), bx, 0.023, 0.012, p);
      at(p, x, RY, z, scene, 0, ry);
      return new THREE.Vector3(x + Math.sin(ry) * 0.035, RY + 0.006, z + Math.cos(ry) * 0.035);
    };
    const ends = [pad(cx - 0.42, cz - 0.38, PI - 0.5), pad(cx + 0.3, cz - 0.42, PI + 0.4)];
    const cordMat = mat('#1a191e');
    ends.forEach((e, i) => {
      const s = new THREE.Vector3(cx + (i ? 0.05 : -0.05), RY + 0.006, cz - 0.09);
      const pts = [s];
      for (let k = 1; k < 5; k++) {
        const u = k / 5;
        pts.push(new THREE.Vector3(THREE.MathUtils.lerp(s.x, e.x, u) + rand(-0.08, 0.08), RY + 0.005, THREE.MathUtils.lerp(s.z, e.z, u) + rand(-0.06, 0.06)));
      }
      pts.push(e);
      at(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.0035, 4), cordMat, { cast: false }), 0, 0, 0, scene);
    });
  }

  // ---------------- wall phone by the fridge, curly cord hanging down ----------------
  // Glossy red 80s touch-tone wall phone: rounded base, hook cradle, tiered keypad with printed digits,
  // a shaped handset (grip + angled ear and mouth cups) and a coiled cord looping down from the handset to the base.
  {
    const ph = tag(new THREE.Group(), 'phone');
    const red = new THREE.MeshPhysicalMaterial({ color: '#d42f2a', roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12, envMap: roomEnv(), envMapIntensity: 0.22 });
    const redDk = new THREE.MeshPhysicalMaterial({ color: '#9e1f1c', roughness: 0.45, clearcoat: 0.6 });
    const cream = new THREE.MeshPhysicalMaterial({ color: '#f4ecdc', roughness: 0.35, clearcoat: 0.8 });
    const RB = (w, h, d, r, m, seg = 3) => new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, r), m);
    const Y0 = 1.3; // base centre height
    // wall plate + body: a thin backplate and a deeper rounded shell with a slight forward lean
    at(RB(0.2, 0.28, 0.012, 0.005, redDk), 0, Y0, 0.006, ph);
    const body = at(new THREE.Group(), 0, Y0, 0.012, ph, -0.05);
    at(RB(0.19, 0.27, 0.06, 0.022, red, 4), 0, 0, 0.03, body);
    // hook cradle at the top: two rounded prongs and a hookswitch button between them
    for (const sx of [-1, 1]) at(RB(0.024, 0.05, 0.05, 0.01, red), -0.045 + sx * 0.032, 0.112, 0.075, body);
    at(RB(0.028, 0.016, 0.02, 0.006, cream), -0.045, 0.108, 0.072, body);
    // keypad: a recessed cream panel, 12 keys tiered in 4 rows, digits printed on a transparent overlay
    at(RB(0.082, 0.12, 0.01, 0.006, cream), 0.052, -0.0305, 0.062, body);
    const keys = '123456789*0#';
    for (let i = 0; i < 12; i++) {
      const r = Math.floor(i / 3), c = i % 3;
      at(RB(0.019, 0.017, 0.012, 0.004, cream), 0.052 + (c - 1) * 0.024, 0.01 - r * 0.027, 0.069, body);
    }
    const kt = canvasTex(128, (g, sz) => {
      g.clearRect(0, 0, sz, sz);
      g.fillStyle = '#3a2a26'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let i = 0; i < 12; i++) {
        const r = Math.floor(i / 3), c = i % 3;
        g.fillText(keys[i], sz / 2 + (c - 1) * 25.6, 21 + r * 28.8);
      }
    });
    kt.wrapS = kt.wrapT = THREE.ClampToEdgeWrapping;
    at(mesh(new THREE.PlaneGeometry(0.12, 0.12), new THREE.MeshBasicMaterial({ map: kt, transparent: true }), { cast: false }), 0.052, -0.0305, 0.0755, body);
    // ringer slots + a little cream badge
    for (let i = 0; i < 4; i++) at(box(0.05, 0.004, 0.003, '#7a1715'), 0.052, 0.1 - i * 0.01, 0.0605, body);
    at(RB(0.03, 0.01, 0.004, 0.002, cream), 0.052, -0.112, 0.0605, body);
    // handset, resting in the cradle: grip with the cups angled toward each other (the classic G-curve)
    const hs = at(new THREE.Group(), -0.045, -0.005, 0.1, body);
    at(RB(0.05, 0.13, 0.034, 0.016, red, 4), 0, 0, 0, hs);
    for (const sy of [1, -1]) {
      const end = at(new THREE.Group(), 0, sy * 0.085, 0.006, hs, sy * 0.35); // tilt the cups forward
      at(RB(0.056, 0.05, 0.04, 0.018, red, 4), 0, sy * 0.01, 0.008, end);
      const cup = at(mesh(new THREE.CylinderGeometry(0.029, 0.026, 0.026, 18), red), 0, sy * 0.016, 0.03, end, PI / 2);
      cup.rotation.x = PI / 2;
      at(mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.004, 18), cream), 0, sy * 0.016, 0.044, end, PI / 2);
      // speaker / mic holes
      for (let k = 0; k < 7; k++) {
        const a = (k / 6) * PI * 2, rr = k === 6 ? 0 : 0.011;
        at(mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.002, 6), '#5a4a44', { cast: false }), Math.cos(a) * rr, sy * 0.016 + Math.sin(a) * rr, 0.0465, end, PI / 2);
      }
    }
    // coiled cord: out of the bottom of the handset, sagging in a loop, back up into the base's underside
    ph.updateMatrixWorld(true);
    const from = hs.localToWorld(new THREE.Vector3(0, -0.11, 0.005)), to = body.localToWorld(new THREE.Vector3(0.06, -0.13, 0.035));
    const path = new THREE.CatmullRomCurve3([
      from, new THREE.Vector3(from.x, from.y - 0.12, from.z + 0.02), new THREE.Vector3(0.01, Y0 - 0.42, 0.1),
      new THREE.Vector3(0.06, Y0 - 0.5, 0.08), new THREE.Vector3(0.09, Y0 - 0.4, 0.06), new THREE.Vector3(to.x + 0.01, to.y - 0.08, to.z), to,
    ]);
    const N = 600, frames = path.computeFrenetFrames(N, false), coils = path.getLength() / 0.0105, pts = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, q = path.getPointAt(u), ang = u * coils * PI * 2;
      const rr = 0.0095 * Math.min(1, u * 12, (1 - u) * 12); // the coil tightens into straight stubs at each end
      pts.push(q.clone().addScaledVector(frames.normals[i], Math.cos(ang) * rr).addScaledVector(frames.binormals[i], Math.sin(ang) * rr));
    }
    at(mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 2800, 0.0032, 5), red, { cast: false }), 0, 0, 0, ph);
    at(ph, 4.985, 0, 2.0, scene, 0, -PI / 2);
    W.phone = { group: ph, pos: new THREE.Vector3(4.9, 1.3, 2.0) };
  }

  // ---------------- pink neon cat sign above the cat bed ----------------
  {
    const ng = new THREE.Group();
    const P = [
      [-0.16, 0.0], [-0.26, 0.02], [-0.31, 0.09], [-0.28, 0.13], // tail curling round the front
      [-0.2, 0.1], [-0.19, 0.22], [-0.12, 0.32], [-0.04, 0.38], [-0.06, 0.46], [-0.05, 0.52],
      [-0.04, 0.61], [0.0, 0.545], [0.045, 0.615], [0.065, 0.53], [0.11, 0.49], [0.1, 0.45], [0.05, 0.425],
      [0.07, 0.33], [0.09, 0.18], [0.1, 0.04], [0.14, 0.0], [0.0, 0.0], [-0.16, 0.0],
    ].map(([x, y]) => new THREE.Vector3(x * 1.35, y * 1.35, 0.06));
    const curve = new THREE.CatmullRomCurve3(P, false, 'centripetal');
    const core = new THREE.MeshBasicMaterial({ color: '#ffd6ec', toneMapped: false });
    const halo1 = new THREE.MeshBasicMaterial({ color: '#ff3d9a', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const halo2 = new THREE.MeshBasicMaterial({ color: '#ff2d8a', transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    for (const [r, m] of [[0.008, core], [0.018, halo1], [0.04, halo2]])
      at(setFX(mesh(new THREE.TubeGeometry(curve, 200, r, 6), m, { cast: false, receive: false })), 0, 0, 0, ng);
    at(setFX(mesh(new THREE.SphereGeometry(0.012, 6, 4), core, { cast: false })), 0.075 * 1.35, 0.49 * 1.35, 0.06, ng); // eye
    // soft pink wash on the wall behind it
    const wash = canvasTex(128, (g, s) => {
      const rg = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      rg.addColorStop(0, 'rgba(255,90,170,0.9)'); rg.addColorStop(0.45, 'rgba(255,60,150,0.35)'); rg.addColorStop(1, 'rgba(255,40,140,0)');
      g.fillStyle = rg; g.fillRect(0, 0, s, s);
    });
    const washMat = new THREE.MeshBasicMaterial({ map: wash, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    at(setFX(mesh(new THREE.PlaneGeometry(1.5, 1.5), washMat, { cast: false, receive: false })), 0, 0.38, 0.004, ng);
    // clear acrylic backing on standoffs
    at(box(0.62, 0.95, 0.008, mat('#ffffff', { transparent: true, opacity: 0.12, roughness: 0.1 })), 0, 0.4, 0.035, ng);
    for (const [x, y] of [[-0.27, -0.03], [0.27, -0.03], [-0.27, 0.83], [0.27, 0.83]]) at(cyl(0.008, 0.008, 0.035, '#c5ccd4', 6), x, y, 0.018, ng, PI / 2);
    const neonLight = new THREE.PointLight('#ff4fa3', 2.2, 3.4, 1.5);
    neonLight.position.set(0, 0.45, 0.4);
    ng.add(neonLight);
    at(ng, 1.0, 1.32, 3.97, scene, 0, PI);
    // every so often the tube buzzes and flickers
    const n = { next: rand(8, 20), t: 0, k: 1 };
    anim.push((dt, game) => {
      if ((n.next -= dt) <= 0) { n.t = rand(0.4, 0.9); n.next = rand(10, 25); }
      if (n.t > 0) { n.t -= dt; n.k = Math.random() < 0.45 ? 0.15 : 1; } else n.k = 1;
      core.color.set(n.k > 0.5 ? '#ffd6ec' : '#7a3d5c');
      halo1.opacity = 0.45 * n.k; halo2.opacity = 0.12 * n.k; washMat.opacity = 0.55 * n.k;
      neonLight.intensity = 2.2 * n.k;
      if (game && game.party && game.party.active) { // throbs on the beat
        const k = 0.7 + 0.9 * Math.pow(1 - (game.party.beat % 1), 2);
        halo1.opacity = 0.45 * k; halo2.opacity = 0.12 * k * 1.5; washMat.opacity = Math.min(1, 0.55 * k); neonLight.intensity = 2.2 * k;
      }
    });
  }

  // ---------------- cat wall clock: heart eyes roll, tail swings, tick-tock; shows your real time ----------------
  // Smooth glossy plastic (not the room's flat low-poly shading) with a little painted reflection map for highlights.
  {
    const cg = new THREE.Group();
    const env = canvasTex(256, (g, sz) => {
      const lg = g.createLinearGradient(0, 0, 0, sz);
      lg.addColorStop(0, '#fff8ec'); lg.addColorStop(0.42, '#e8cfa8'); lg.addColorStop(0.55, '#a8865f'); lg.addColorStop(1, '#3a2a1e');
      g.fillStyle = lg; g.fillRect(0, 0, sz, sz);
      g.fillStyle = '#ffffff'; g.fillRect(sz * 0.18, sz * 0.2, sz * 0.12, sz * 0.18); g.fillRect(sz * 0.62, sz * 0.24, sz * 0.2, sz * 0.12); // windows
      g.fillStyle = 'rgba(255,240,220,0.8)'; g.fillRect(0, sz * 0.06, sz, sz * 0.03); // ceiling lights
    });
    env.mapping = THREE.EquirectangularReflectionMapping;
    const plastic = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08, envMap: env, envMapIntensity: 0.9, ...o });
    const black = plastic('#08070a', { envMapIntensity: 0.4, roughness: 0.35 });
    const white = plastic('#f7f5ef', { roughness: 0.35, clearcoat: 0.5 });
    const smooth = (geo, m, o) => mesh(geo, m, o);
    // domed disc facing +z with planar UVs (eyeballs, clock face)
    const dome = (r, h) => {
      const g = new THREE.SphereGeometry(r, 32, 10, 0, PI * 2, 0, PI / 2);
      g.rotateX(PI / 2); g.scale(1, 1, h / r);
      const pa = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < pa.count; i++) uv.setXY(i, pa.getX(i) / (2 * r) + 0.5, pa.getY(i) / (2 * r) + 0.5);
      return g;
    };

    // head: a squashed sphere with the white smile mask painted onto it (equirect canvas: front centre = u 0.25)
    const faceTex = canvasTex(512, (g) => {
      g.fillStyle = '#0c0b0e'; g.fillRect(0, 0, 512, 512);
      const P = (az, el) => [(0.25 + az / 360) * 512, (0.5 - el / 180) * 512];
      g.fillStyle = '#f7f5ef';
      g.beginPath(); g.moveTo(...P(-66, -4));
      g.bezierCurveTo(...P(-58, 12), ...P(-30, 10), ...P(-14, 6)); g.bezierCurveTo(...P(-6, 4), ...P(-4, 16), ...P(0, 16));
      g.bezierCurveTo(...P(4, 16), ...P(6, 4), ...P(14, 6)); g.bezierCurveTo(...P(30, 10), ...P(58, 12), ...P(66, -4));
      g.bezierCurveTo(...P(64, -34), ...P(34, -58), ...P(0, -60)); g.bezierCurveTo(...P(-34, -58), ...P(-64, -34), ...P(-66, -4));
      g.fill();
      g.strokeStyle = '#0c0b0e'; g.lineCap = 'round';
      g.lineWidth = 9; g.beginPath(); g.moveTo(...P(-36, -20)); g.bezierCurveTo(...P(-18, -42), ...P(18, -42), ...P(36, -20)); g.stroke();
      g.lineWidth = 6; for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(...P(sx * 40, -16)); g.lineTo(...P(sx * 34, -24)); g.stroke(); } // smile dimples
      g.fillStyle = '#0c0b0e'; for (const sx of [-1, 1]) for (const [az, el] of [[20, -12], [27, -16], [21, -20]]) { g.beginPath(); g.arc(...P(sx * az, el), 4, 0, PI * 2); g.fill(); }
      g.lineWidth = 3; for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(...P(sx * 44, -6 - i * 6)); g.lineTo(...P(sx * 58, -4 - i * 8)); g.stroke(); } // whiskers
    });
    const head = smooth(new THREE.SphereGeometry(0.1, 48, 32), plastic('#ffffff', { map: faceTex }));
    head.scale.set(1.08, 0.86, 0.52);
    at(head, 0, 0.03, 0, cg);
    for (const sx of [-1, 1]) {
      const ear = smooth(new THREE.ConeGeometry(0.036, 0.07, 16), black);
      ear.scale.set(1, 1, 0.42);
      at(ear, sx * 0.062, 0.112, -0.004, cg, 0, 0, sx * -0.38);
    }
    // eyes: domed eyeballs; the heart is part of the eye's texture and slides as the eyes roll
    const heartTex = canvasTex(128, (g) => {
      g.fillStyle = '#f7f5ef'; g.fillRect(0, 0, 128, 128);
      g.save(); g.translate(64, 68); g.scale(1.55, 1.55);
      g.beginPath(); g.moveTo(0, 20); g.bezierCurveTo(-34, -2, -22, -30, 0, -14); g.bezierCurveTo(22, -30, 34, -2, 0, 20);
      g.fillStyle = '#e3162b'; g.fill(); g.lineWidth = 2; g.strokeStyle = '#9e0d1c'; g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.beginPath(); g.ellipse(-10, -12, 5, 3, -0.6, 0, PI * 2); g.fill();
      g.restore();
    });
    heartTex.wrapS = heartTex.wrapT = THREE.ClampToEdgeWrapping; // sliding the heart reveals plain white, not a second heart
    const eyeMat = plastic('#ffffff', { map: heartTex, roughness: 0.2 });
    for (const sx of [-1, 1]) {
      const eye = at(smooth(dome(0.036, 0.02), eyeMat, { cast: false }), sx * 0.046, 0.042, 0.036, cg, 0, sx * 0.28, 0);
      at(smooth(new THREE.TorusGeometry(0.036, 0.004, 8, 32), black), 0, 0, 0.001, eye); // rim
      for (let i = 0; i < 3; i++) { // lashes
        const lash = smooth(new THREE.ConeGeometry(0.0035, 0.016, 6), black);
        const a = 0.5 + i * 0.35;
        at(lash, sx * Math.cos(a) * 0.04, Math.sin(a) * 0.04 + 0.002, 0.004, eye, 0, 0, sx * -(a - PI / 2) * 1.1);
      }
    }
    at(smooth(new THREE.SphereGeometry(0.013, 24, 16), black), 0, 0.004, 0.054, cg); // nose
    // pearl collar
    const pearl = plastic('#f6f1e7', { roughness: 0.15, sheen: 1, sheenColor: new THREE.Color('#ffe8f0') });
    for (let i = 0; i < 15; i++) {
      const a = -1 + (i / 14) * 2;
      at(smooth(new THREE.SphereGeometry(0.0085, 16, 12), pearl), Math.sin(a) * 0.082, -0.05 - (1 - Math.cos(a)) * 0.018, 0.028 + Math.cos(a) * 0.012, cg);
    }
    // body, arms with white claws, feet with white toes
    at(smooth(new RoundedBoxGeometry(0.17, 0.21, 0.05, 5, 0.04), black), 0, -0.145, 0, cg);
    for (const sx of [-1, 1]) {
      const arm = smooth(new THREE.CapsuleGeometry(0.018, 0.06, 6, 16), black);
      arm.scale.set(1, 1, 0.8);
      at(arm, sx * 0.087, -0.1, 0.008, cg, 0, 0, sx * 0.12);
      for (let i = 0; i < 3; i++) at(smooth(new THREE.CapsuleGeometry(0.0022, 0.008, 3, 6), white), sx * (0.098 - i * 0.002), -0.115 - i * 0.011, 0.024, cg, 0, 0, PI / 2 - sx * 0.3);
      const foot = smooth(new THREE.SphereGeometry(0.03, 24, 16), black);
      foot.scale.set(1.15, 0.6, 0.75);
      at(foot, sx * 0.05, -0.25, 0.012, cg);
      for (let i = 0; i < 3; i++) at(smooth(new THREE.CapsuleGeometry(0.0025, 0.009, 3, 6), white), sx * (0.036 + i * 0.012), -0.256, 0.034, cg);
    }
    // clock face: white rim, black dial with numbers, pointed hands
    const FY = -0.15;
    const rim = at(smooth(dome(0.063, 0.006), white, { cast: false }), 0, FY, 0.024, cg);
    rim.scale.set(1, 1.3, 1);
    const dialTex = canvasTex(256, (g, sz) => {
      g.fillStyle = '#0c0b0e'; g.fillRect(0, 0, sz, sz);
      g.fillStyle = '#f7f5ef'; g.font = 'bold 30px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      for (let h = 1; h <= 12; h++) { const a = (h / 12) * PI * 2; g.fillText(String(h), sz / 2 + Math.sin(a) * 98, sz / 2 - Math.cos(a) * 98); }
    });
    const dial = at(smooth(new THREE.CircleGeometry(0.056, 48), plastic('#ffffff', { map: dialTex, roughness: 0.25 }), { cast: false }), 0, FY, 0.0312, cg);
    dial.scale.set(1, 1.3, 1);
    const handGeo = (len, w) => {
      const sh = new THREE.Shape();
      sh.moveTo(-w, -0.01); sh.lineTo(-w * 0.8, len * 0.7); sh.lineTo(0, len); sh.lineTo(w * 0.8, len * 0.7); sh.lineTo(w, -0.01);
      sh.quadraticCurveTo(0, -0.016, -w, -0.01);
      return new THREE.ShapeGeometry(sh);
    };
    const hand = (len, w) => { const h = new THREE.Group(); h.add(smooth(handGeo(len, w), white, { cast: false })); at(h, 0, FY, 0.033, cg); return h; };
    const hourHand = hand(0.042, 0.0055), minHand = hand(0.058, 0.004);
    at(smooth(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 16), white), 0, FY, 0.035, cg, PI / 2);

    // tail: one smooth tapered, slightly flattened tube along an S-curve
    const tailCurve = new THREE.CatmullRomCurve3([[0, 0.01], [0.006, -0.08], [0.028, -0.17], [0.018, -0.26], [-0.016, -0.33], [-0.034, -0.365]].map(([x, y]) => new THREE.Vector3(x, y, 0)));
    const tailGeo = (() => {
      const N = 48, R = 14, pos = [], idx = [];
      for (let i = 0; i <= N; i++) {
        const t = i / N, p = tailCurve.getPointAt(t), tn = tailCurve.getTangentAt(t);
        const nx = -tn.y, ny = tn.x, r = 0.028 * (1 - t) ** 0.85 + 0.0035;
        for (let j = 0; j <= R; j++) { const a = (j / R) * PI * 2; pos.push(p.x + nx * Math.cos(a) * r, p.y + ny * Math.cos(a) * r, Math.sin(a) * r * 0.55); }
        if (i) for (let j = 0; j < R; j++) { const a0 = (i - 1) * (R + 1) + j, b0 = i * (R + 1) + j; idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx); g.computeVertexNormals();
      return g;
    })();
    const tail = new THREE.Group();
    tail.add(smooth(tailGeo, black));
    at(tail, 0, -0.245, 0.0, cg);

    cg.scale.setScalar(1.25);
    at(cg, 1.1, 1.85, -3.94, scene);
    let last = 0;
    anim.push((dt, game) => {
      const t = performance.now() / 1000, sw = Math.sin(t * PI); // one swing per second
      tail.rotation.z = sw * 0.3;
      heartTex.offset.x = sw * 0.07; // hearts roll opposite to the tail
      const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60;
      minHand.rotation.z = -(m / 60) * PI * 2;
      hourHand.rotation.z = -(h / 12) * PI * 2;
      const side = Math.sign(sw);
      if (side && side !== last && game) {
        const pl = game.player.pos;
        if (Math.hypot(pl.x - 1.1, pl.z + 3.94) < 3.5) game.audio.tick(side > 0);
      }
      last = side;
    });
  }

  // ---------------- poster above the armchair ----------------
  {
    const tex = new THREE.TextureLoader().load('assets/poster.jpg');
    tex.colorSpace = THREE.SRGBColorSpace;
    const pg = new THREE.Group(), w = 0.62, h = 0.62 * (1000 / 673);
    at(mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, emissive: '#ffffff', emissiveMap: tex, emissiveIntensity: 0.3 }), { cast: false }), 0, 0, 0.012, pg);
    const chrome = mat('#cfd5dd', { metalness: 0.7, roughness: 0.25 });
    for (const [bw, bh, x, y] of [[w + 0.04, 0.02, 0, h / 2 + 0.01], [w + 0.04, 0.02, 0, -h / 2 - 0.01], [0.02, h, w / 2 + 0.01, 0], [0.02, h, -w / 2 - 0.01, 0]])
      at(box(bw, bh, 0.02, chrome), x, y, 0.01, pg);
    at(pg, -4.985, 1.62, -1.55, scene, 0, PI / 2);
  }

  buildDisco(K, -1.0, -0.2);

  return (dt, game) => { for (const f of anim) f(dt, game); };
}

// Boombox (press E for a dance party): sets W.boomboxPos; its speaker cones pump to the beat
export function buildBoombox(K, x, y, z, ry) {
  const { W, tag } = K;
  const bb = tag(new THREE.Group(), 'boombox');
  const cones = [];
  at(box(0.5, 0.24, 0.14, '#bfc6ce'), 0, 0.12, 0, bb);
  at(box(0.5, 0.012, 0.142, '#2a2930'), 0, 0.006, 0, bb);
  for (const s of [-1, 1]) {
    at(cyl(0.078, 0.078, 0.012, '#1f1e24', 12), s * 0.155, 0.12, 0.068, bb, PI / 2);
    cones.push(at(cyl(0.032, 0.045, 0.014, '#4d4b55', 10), s * 0.155, 0.12, 0.072, bb, PI / 2));
    at(cyl(0.012, 0.012, 0.016, SILVER, 8), s * 0.155, 0.12, 0.075, bb, PI / 2);
  }
  at(box(0.13, 0.09, 0.006, '#2a2930'), 0, 0.12, 0.071, bb); // cassette deck
  at(box(0.09, 0.04, 0.004, '#6b5a4a'), 0, 0.12, 0.075, bb);
  for (let i = 0; i < 5; i++) at(box(0.022, 0.012, 0.03, ['#2a2930', '#2a2930', '#d2453f', '#2a2930', '#2a2930'][i]), -0.05 + i * 0.025, 0.246, 0.03, bb);
  for (let i = 0; i < 4; i++) at(box(0.006, 0.03, 0.004, '#f2b134'), -0.035 + i * 0.023, 0.205, 0.071, bb); // EQ sliders
  at(box(0.4, 0.02, 0.022, '#2a2930'), 0, 0.3, 0, bb);
  for (const s of [-1, 1]) at(box(0.022, 0.06, 0.022, '#2a2930'), s * 0.19, 0.27, 0, bb);
  at(cyl(0.003, 0.003, 0.32, SILVER, 4), 0.2, 0.38, -0.04, bb, 0, 0, -0.55);

  at(bb, x, y, z, K.scene, 0, ry);
  bb.updateMatrixWorld(true);
  W.boomboxPos = bb.getWorldPosition(new THREE.Vector3());
  K.anim((dt, game) => {
    const P = game && game.party;
    const k = P && P.active ? Math.pow(1 - (P.beat % 1), 3) : 0;
    for (const c of cones) { c.scale.y = 1 + k * 2.2; c.position.z = 0.072 + k * 0.008; }
  });
  return bb;
}

// Disco ball over the dance floor: drops from the ceiling during a party, throws dots across the walls
export function buildDisco(K, BX, BZ) {
  const scene = K.scene, anim = { push: (f) => K.anim(f) };
  {
    const CEIL = K.B.h, DROP = 0.62, R = 0.13;
    const env = canvasTex(256, (g, sz) => {
      g.fillStyle = '#6a6088'; g.fillRect(0, 0, sz, sz / 2);
      for (let i = 0; i < 70; i++) {
        g.fillStyle = ['#ffffff', '#ff7ac2', '#7ae0ff', '#ffe27a'][i % 4];
        g.globalAlpha = rand(0.4, 1); g.fillRect(rand(0, sz), rand(0, sz / 2), rand(3, 10), rand(2, 6));
      }
      g.globalAlpha = 1;
    });
    env.mapping = THREE.EquirectangularReflectionMapping;
    env.wrapS = THREE.RepeatWrapping; env.wrapT = THREE.ClampToEdgeWrapping;
    const ballMat = new THREE.MeshStandardMaterial({ color: '#e6ecf2', metalness: 0.85, roughness: 0.12, flatShading: true, envMap: env, envMapIntensity: 2.4, emissive: '#3a3644' });
    const dg = new THREE.Group();
    const ball = at(new THREE.Mesh(new THREE.IcosahedronGeometry(R, 2), ballMat), 0, 0, 0, dg);
    const cord = at(cyl(0.004, 0.004, 1, '#2a2930', 4), 0, 0, 0, dg);
    at(cyl(0.02, 0.02, 0.03, '#c5ccd4', 6), 0, R + 0.01, 0, ball); // cap
    setFX(dg);
    dg.visible = false;
    at(dg, BX, CEIL, BZ, scene);
    // two coloured lights circle the ball; its mirror tiles throw dots that sweep across the walls
    const lights = ['#ff5fb0', '#5fd7ff'].map((c) => { const l = new THREE.PointLight(c, 0, 4.5, 1.4); scene.add(l); return l; });
    const N = 110, dirs = [], cols = new Float32Array(N * 3), posA = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const y = 0.45 - ((i + 0.5) / N) * 1.3, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      dirs.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
      new THREE.Color(['#ffffff', '#ff8fd0', '#8fe6ff', '#fff0a0'][i % 4]).toArray(cols, i * 3);
    }
    const dg2 = new THREE.BufferGeometry();
    dg2.setAttribute('position', new THREE.BufferAttribute(posA, 3).setUsage(THREE.DynamicDrawUsage));
    dg2.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    const dotTex = canvasTex(32, (g, sz) => {
      const rg = g.createRadialGradient(sz / 2, sz / 2, 0, sz / 2, sz / 2, sz / 2);
      rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.5, 'rgba(255,255,255,0.6)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, sz, sz);
    });
    const dotMat = new THREE.PointsMaterial({ size: 0.16, map: dotTex, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const dots = new THREE.Points(dg2, dotMat);
    dots.frustumCulled = false;
    setFX(dots);
    dots.visible = false;
    scene.add(dots);
    const B = { k: 0, spin: 0 }, v = new THREE.Vector3(), c = new THREE.Vector3();
    const room = { minX: K.B.minX + 0.02, maxX: K.B.maxX - 0.02, minY: 0.01, maxY: CEIL - 0.01, minZ: K.B.minZ + 0.02, maxZ: K.B.maxZ - 0.02 };
    anim.push((dt, game) => {
      const on = !!(game && game.party && game.party.active);
      B.k = Math.max(0, Math.min(1, B.k + (on ? dt / 1.2 : -dt / 1.6)));
      const vis = B.k > 0.001;
      dg.visible = dots.visible = vis;
      for (const l of lights) l.intensity = 0;
      if (!vis) return;
      const e = B.k * B.k * (3 - 2 * B.k), y = CEIL - R - 0.02 - DROP * e;
      ball.position.y = y - CEIL;
      cord.scale.y = Math.max(0.001, CEIL - y - R);
      cord.position.y = (y + R - CEIL) / 2;
      B.spin += dt * 0.7;
      ball.rotation.y = B.spin;
      c.set(BX, y, BZ);
      const beatK = on ? 0.75 + 0.25 * Math.pow(1 - (game.party.beat % 1), 2) : 1;
      lights.forEach((l, i) => {
        const a = B.spin * 1.6 + i * PI;
        l.position.set(BX + Math.cos(a) * 0.7, y - 0.25, BZ + Math.sin(a) * 0.7);
        l.intensity = 2.6 * e * beatK;
      });
      // project each mirror direction (spinning with the ball) onto the walls, floor and ceiling
      const cs = Math.cos(B.spin), sn = Math.sin(B.spin);
      for (let i = 0; i < N; i++) {
        const d = dirs[i];
        v.set(d.x * cs - d.z * sn, d.y, d.x * sn + d.z * cs);
        let t = Infinity, hit = 'x';
        for (const [comp, lo, hi] of [['x', room.minX, room.maxX], ['y', room.minY, room.maxY], ['z', room.minZ, room.maxZ]]) {
          if (Math.abs(v[comp]) < 1e-4) continue;
          const tt = ((v[comp] > 0 ? hi : lo) - c[comp]) / v[comp];
          if (tt > 0 && tt < t) { t = tt; hit = comp; }
        }
        posA[i * 3] = c.x + v.x * t; posA[i * 3 + 1] = c.y + v.y * t; posA[i * 3 + 2] = c.z + v.z * t;
        posA[i * 3 + 'xyz'.indexOf(hit)] -= Math.sign(v[hit]) * 0.09; // stand off the surface so the dot isn't cut in half
      }
      dg2.attributes.position.needsUpdate = true;
      dotMat.opacity = 0.75 * e;
    });
  }

}
