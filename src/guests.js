// The guests: three low-poly 80s partygoers who ring the bell at the end of a won shift, walk in, react to
// the state of the place, and dance with the cats. Rig: hips/knees, shoulders/elbows, torso and head.
import * as THREE from 'three';
import { PI, mat, mesh, at, box, sph, cyl, rand, clamp, lerp, angDiff, setFX } from './gfx.js';

// where each guest dances (around the cats' PARTY.spots), and their moves (one per 8 beats)
const LOOKS = [
  { // big curly hair, headband, teal/pink windbreaker, leg warmers
    skin: '#f1c7a5', top: '#2ec4b6', accent: '#ff4fa3', legs: '#f5f2ea', shoes: '#ffffff', hair: '#6b3d22',
    style: 'curls', warmers: '#ff4fa3', vox: { pitch: 0.52, rasp: 0.05, nasal: 0.1, vib: 0.2 },
    moves: ['stepClap', 'discoPoint', 'raiseRoof', 'runningMan'],
  },
  { // high-top fade, shades, purple tracksuit with yellow stripes, red high-tops
    skin: '#7a4a2e', top: '#6a3fb5', accent: '#f2c641', legs: '#6a3fb5', shoes: '#d9443c', hair: '#1a1410',
    style: 'fade', shades: true, stripe: '#f2c641', vox: { pitch: 0.3, rasp: 0.15, nasal: 0.05, vib: 0.1 },
    moves: ['robot', 'runningMan', 'sprinkler', 'raiseRoof'],
  },
  { // side ponytail + scrunchie, denim jacket over a neon tee, black jeans
    skin: '#d9a07a', top: '#5b7fb8', accent: '#b6f03c', legs: '#24222a', shoes: '#f5f2ea', hair: '#2b1c14',
    style: 'pony', scrunchie: '#f2e13c', vox: { pitch: 0.58, rasp: 0.02, nasal: 0.25, vib: 0.3 },
    moves: ['discoPoint', 'stepClap', 'sprinkler', 'robot'],
  },
];
// what they say walking in, by grade
const LINES = {
  S: ['Wow, it\'s spotless!', 'Wait, you have cats?!', 'Is that a disco ball?!'],
  A: ['So tidy!', 'Aww, kitties!', 'Is that a disco ball?!'],
  B: ['Cute place!', 'Aww, kitties!', 'Love the TV!'],
  C: ['Hi! …what\'s that smell?', 'Aww, kitties!', 'Love the poster!'],
  D: ['…is that poop?', 'Uh… hi!', 'I\'ll keep my shoes on.'],
};

export class Guests {
  constructor(game) {
    this.game = game;
    this.list = LOOKS.map((L) => this.build(L));
    this.reset();
  }

  build(L) {
    const g = new THREE.Group(), skin = mat(L.skin), top = mat(L.top), legs = mat(L.legs);
    const torso = at(new THREE.Group(), 0, 0.88, 0, g);
    at(box(0.34, 0.16, 0.2, legs), 0, 0.05, 0, torso);                         // hips
    at(box(0.4, 0.42, 0.22, top), 0, 0.33, 0, torso);                          // chest
    at(box(0.41, 0.06, 0.225, L.accent), 0, 0.3, 0, torso);                    // stripe / tee band
    if (L.style === 'pony') at(box(0.16, 0.4, 0.01, L.accent), 0, 0.33, 0.112, torso); // tee under the open jacket
    at(cyl(0.045, 0.05, 0.1, skin), 0, 0.58, 0, torso);                        // neck
    const head = at(new THREE.Group(), 0, 0.72, 0, torso);
    head.rotation.order = 'YXZ';
    at(sph(0.12, skin), 0, 0, 0, head).scale.set(0.9, 1.05, 0.95);
    for (const s of [-1, 1]) at(sph(0.016, '#1b1520'), s * 0.042, 0.02, 0.105, head);
    at(sph(0.018, skin), 0, -0.01, 0.118, head);
    at(box(0.05, 0.012, 0.01, '#8a3b3b'), 0, -0.055, 0.105, head);             // smile
    const hair = mat(L.hair);
    if (L.style === 'curls') {
      for (let i = 0; i < 11; i++) {
        const a = (i / 11) * PI * 2, r = 0.1;
        at(sph(0.075, hair), Math.cos(a) * r, 0.06 + Math.sin(a * 2) * 0.02, -0.03 + Math.sin(a) * r * 0.9, head);
      }
      at(sph(0.11, hair), 0, 0.09, -0.02, head);
      at(cyl(0.128, 0.128, 0.035, L.accent, 10), 0, 0.06, 0, head, -0.15);     // headband
    } else if (L.style === 'fade') {
      at(box(0.2, 0.17, 0.2, hair), 0, 0.14, -0.01, head);
      at(sph(0.118, hair), 0, 0.03, -0.015, head).scale.set(0.92, 0.9, 0.95);
    } else {
      at(sph(0.125, hair), 0, 0.035, -0.02, head).scale.set(0.95, 0.95, 0.98);
      const tail = at(new THREE.Group(), 0.1, 0.08, -0.04, head, 0, 0, -0.5);
      at(mesh(new THREE.TorusGeometry(0.03, 0.014, 5, 8), L.scrunchie), 0, 0, 0, tail, PI / 2);
      at(cyl(0.04, 0.02, 0.24, hair, 6), 0, -0.12, 0, tail);
    }
    if (L.shades) {
      at(box(0.2, 0.04, 0.02, '#111'), 0, 0.025, 0.11, head);
      for (const s of [-1, 1]) at(box(0.07, 0.045, 0.012, '#2a2a40'), s * 0.045, 0.022, 0.12, head);
    }
    const limb = (parent, x, y, len, r, m, end) => {
      const p = at(new THREE.Group(), x, y, 0, parent);
      at(mesh(new THREE.CylinderGeometry(r, r * 0.9, len, 6).translate(0, -len / 2, 0), m), 0, 0, 0, p);
      const j = at(new THREE.Group(), 0, -len, 0, p);
      return { p, j };
    };
    const arms = [-1, 1].map((s) => { // s = -1: right arm (cat convention: facing +z, right is -x)
      const sh = limb(torso, s * 0.245, 0.5, 0.3, 0.05, top);
      at(sph(0.055, top), 0, 0, 0, sh.p);
      at(mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.26, 6).translate(0, -0.13, 0), top), 0, 0, 0, sh.j);
      at(sph(0.05, skin), 0, -0.29, 0, sh.j);
      if (L.stripe) at(box(0.012, 0.3, 0.02, L.stripe), s * 0.048, -0.15, 0, sh.p);
      return { sh: sh.p, el: sh.j, s };
    });
    const legsR = [-1, 1].map((s) => {
      const hip = limb(g, s * 0.1, 0.88, 0.44, 0.07, legs);
      at(mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.4, 6).translate(0, -0.2, 0), legs), 0, 0, 0, hip.j);
      if (L.warmers) at(cyl(0.068, 0.068, 0.2, L.warmers, 7), 0, -0.25, 0, hip.j);
      if (L.stripe) at(box(0.012, 0.42, 0.02, L.stripe), s * 0.07, -0.21, 0, hip.p);
      at(box(0.12, 0.07, 0.24, L.shoes), 0, -0.405, 0.045, hip.j);
      return { hip: hip.p, knee: hip.j, s };
    });
    setFX(g);
    g.visible = false;
    this.game.scene.add(g);
    return { L, root: g, torso, head, arms, legs: legsR, pos: new THREE.Vector3(), yaw: 0, cur: {}, phase: 0 };
  }

  reset() {
    for (const q of this.list) {
      q.root.visible = false;
      q.state = 'away';
      if (q.bubble) { this.game.scene.remove(q.bubble); q.bubble = null; }
    }
  }

  // the doorbell rang: guests step in one by one (delay apart) and head for their dance spots
  enter(grade, delay = 0.8) {
    const lines = LINES[grade] || LINES.B, nav = this.game.nav;
    this.grade = grade;
    const G = this.game.world.guest; // spawn (in the doorway), enter (a step inside), spots (where each dances), yaw
    const side = new THREE.Vector3(Math.cos(G.yaw), 0, -Math.sin(G.yaw)); // along the door's wall
    this.list.forEach((q, i) => {
      q.state = 'wait'; q.wait = i * delay; q.t = 0;
      q.pos.copy(G.spawn).addScaledVector(side, (i - 1) * 0.15);
      q.yaw = G.yaw;
      q.line = lines[i];
      const sp = G.spots[i], c = nav.nearestFree(sp.x, sp.z), goal = nav.center(c[0], c[1]);
      const e = G.enter.clone().addScaledVector(side, (i - 1) * 0.2);
      q.path = [{ x: e.x, z: e.z }, ...(nav.findPath({ x: G.enter.x, z: G.enter.z }, goal) || [goal])];
      q.i = 0;
      q.root.visible = false;
    });
  }

  update(dt, beat, partying) {
    const cam = this.game.camera.position;
    for (const q of this.list) {
      if (q.state === 'away') continue;
      q.t += dt;
      const T = {}; // targets for this frame (radians unless noted)
      if (q.state === 'wait') {
        if ((q.wait -= dt) <= 0) { q.state = 'walk'; q.root.visible = true; this.say(q, q.line); this.game.audio.vocal(q.pos, q.L.vox, 'hey'); }
      } else if (q.state === 'walk') {
        const wp = q.path[q.i];
        if (!wp) { q.state = 'arrive'; q.at = q.t; }
        else {
          const dx = wp.x - q.pos.x, dz = wp.z - q.pos.z, d = Math.hypot(dx, dz);
          if (d < 0.12) q.i++;
          else {
            const m = Math.min(d, 1.15 * dt);
            q.pos.x += (dx / d) * m; q.pos.z += (dz / d) * m;
            q.yaw += clamp(angDiff(q.yaw, Math.atan2(dx, dz)), -7 * dt, 7 * dt);
            q.phase += dt * 7.5;
          }
        }
        this.walkPose(q, T);
        if (q.t < 2.2) this.wave(q, T, -1); // waving hello on the way in
      }
      if (q.state === 'arrive' || q.state === 'dance') {
        const face = Math.atan2(cam.x - q.pos.x, cam.z - q.pos.z);
        q.yaw += clamp(angDiff(q.yaw, face), -4 * dt, 4 * dt);
        if (partying) { q.state = 'dance'; this.dancePose(q, T, beat); }
        else { this.idlePose(q, T); if (q.t - q.at < 1.5) this.wave(q, T, -1); }
      }
      this.apply(q, T, dt);
      if (q.bubble) {
        q.bubbleT -= dt;
        q.bubble.position.set(q.pos.x, 2.05, q.pos.z);
        q.bubble.material.opacity = clamp(q.bubbleT, 0, 1);
        if (q.bubbleT <= 0) { this.game.scene.remove(q.bubble); q.bubble = null; }
      }
    }
  }
  // the party just started: everyone cheers
  woo() {
    this.list.forEach((q, i) => setTimeout(() => q.state !== 'away' && this.game.audio.vocal(q.pos, q.L.vox, 'woo'), 150 + i * 260));
  }

  walkPose(q, T) {
    const s = Math.sin(q.phase);
    T.hipL = s * 0.45; T.hipR = -s * 0.45;
    T.kneeL = Math.max(0, -Math.cos(q.phase)) * 0.7; T.kneeR = Math.max(0, Math.cos(q.phase)) * 0.7;
    T.shL = [s * -0.4, 0.08]; T.shR = [s * 0.4, -0.08]; T.elL = -0.35; T.elR = -0.35;
    T.bob = Math.abs(Math.cos(q.phase)) * 0.03;
  }
  idlePose(q, T) {
    T.shL = [0, 0.12]; T.shR = [0, -0.12]; T.elL = -0.2; T.elR = -0.2;
    T.headZ = Math.sin(q.t * 1.3) * 0.06;
  }
  wave(q, T, side) { // side -1 = right arm
    const k = side < 0 ? 'R' : 'L';
    T['sh' + k] = [-0.15, side * 2.55];
    T['el' + k] = -0.6 + Math.sin(q.t * 14) * 0.45;
  }

  dancePose(q, T, b) {
    const L = q.L, hop = Math.sin((b % 1) * PI), sw = Math.sin(b * PI), B = Math.floor(b);
    let move = L.moves[Math.floor(b / 8) % L.moves.length];
    const gross = this.grade === 'D' && q === this.list[0]; // dances anyway, holding their nose
    T.bob = hop * 0.035;
    T.kneeL = T.kneeR = 0.12 + hop * 0.15; T.hipL = T.hipR = -T.kneeL * 0.5;
    switch (move) {
      case 'stepClap': { // side to side, clapping on the beat
        T.side = sw * 0.13;
        const clap = Math.pow(Math.abs(Math.cos(b * PI)), 6);
        T.shL = [-1.05, lerp(0.55, -0.1, clap)]; T.shR = [-1.05, lerp(-0.55, 0.1, clap)];
        T.elL = T.elR = -1.2;
        if (B % 2) { T.kneeL = 0.45 * hop; T.hipL = -0.25 * hop; } else { T.kneeR = 0.45 * hop; T.hipR = -0.25 * hop; }
        T.torsoZ = sw * 0.06; T.headZ = sw * 0.12;
        break;
      }
      case 'runningMan': { // one knee up, the other slides back; arms pumping
        const s = Math.sin(b * PI);
        T.hipL = -Math.max(0, s) * 0.9 + Math.max(0, -s) * 0.35; T.hipR = -Math.max(0, -s) * 0.9 + Math.max(0, s) * 0.35;
        T.kneeL = 0.2 + Math.max(0, s) * 1.1; T.kneeR = 0.2 + Math.max(0, -s) * 1.1;
        T.shL = [s * 0.7 - 0.3, 0.15]; T.shR = [-s * 0.7 - 0.3, -0.15]; T.elL = T.elR = -1.5;
        T.bob = hop * 0.05; T.lean = 0.08;
        break;
      }
      case 'robot': { // snaps into a new stiff pose every beat
        const P = [[[-1.57, 0], -1.57, [0, 1.57], 0], [[0, 1.57], -1.57, [-1.57, 0], 0], [[-1.57, 0.3], 0, [-1.57, -0.3], 0], [[0, 0.4], -1.57, [0, -0.4], -1.57]][B % 4];
        T.shL = P[0]; T.elL = P[1]; T.shR = P[2]; T.elR = P[3];
        T.headY = [0.5, -0.5, 0, 0.3][B % 4]; T.torsoY = [0.2, -0.2, 0, 0][B % 4];
        T.kneeL = T.kneeR = 0.1 + (b % 1 < 0.15 ? 0.15 : 0);
        T.snap = true;
        break;
      }
      case 'discoPoint': { // right arm points to the sky, then down across the body; left hand on the hip
        const up = B % 2 === 0;
        T.shR = up ? [-0.3, -2.5] : [-0.55, 0.45]; T.elR = 0;
        T.shL = [0.1, 0.75]; T.elL = -1.9;
        T.torsoZ = sw * 0.12; T.side = sw * 0.05; T.headZ = up ? -0.15 : 0.1;
        break;
      }
      case 'raiseRoof': { // pushing the ceiling up on every beat
        const k = hop;
        T.shL = [-0.2, 2.3 - k * 0.25]; T.shR = [-0.2, -2.3 + k * 0.25];
        T.elL = T.elR = -1.7 + k * 1.0;
        T.headX = -0.25 * k;
        break;
      }
      case 'sprinkler': { // hand behind the head, other arm ticking round like a lawn sprinkler
        T.shL = [-0.6, 2.4]; T.elL = -2.3;
        T.shR = [-1.57, -0.15]; T.elR = 0;
        T.torsoY = [-0.6, -0.3, 0, 0.3, 0.6, 0.6, 0, -0.6][Math.floor(b * 2) % 8];
        T.snap = true;
        break;
      }
    }
    if (gross) { T.shR = [-1.4, 0.75]; T.elR = -2.0; T.headX = 0.12; T.headY = -0.2; T.headZ = 0.1; } // pinching their nose
    if (this.grade === 'S' && b < 2) { T.shL = [0, 2.8]; T.shR = [0, -2.8]; T.elL = T.elR = 0; T.bob = Math.max(T.bob, hop * 0.18); } // cheer jump
  }

  apply(q, T, dt) {
    const k = 1 - Math.exp(-(T.snap ? 30 : 14) * dt), C = q.cur;
    const sm = (key, v) => (C[key] = (C[key] ?? v) + (v - (C[key] ?? v)) * k);
    const right = new THREE.Vector3(-Math.cos(q.yaw), 0, Math.sin(q.yaw));
    const side = sm('side', T.side || 0);
    q.root.position.set(q.pos.x + right.x * side, sm('bob', T.bob || 0), q.pos.z + right.z * side);
    q.root.rotation.y = q.yaw;
    q.torso.rotation.set(sm('lean', T.lean || 0), sm('torsoY', T.torsoY || 0), sm('torsoZ', T.torsoZ || 0));
    q.head.rotation.set(sm('headX', T.headX || 0), sm('headY', T.headY || 0), sm('headZ', T.headZ || 0));
    for (const a of q.arms) {
      const K = a.s < 0 ? 'R' : 'L', sh = T['sh' + K] || [0, a.s * 0.1];
      a.sh.rotation.set(sm('shx' + K, sh[0]), 0, sm('shz' + K, sh[1]));
      a.el.rotation.x = sm('el' + K, T['el' + K] ?? -0.15);
    }
    for (const l of q.legs) {
      const K = l.s < 0 ? 'R' : 'L';
      l.hip.rotation.x = sm('hip' + K, T['hip' + K] || 0);
      l.knee.rotation.x = sm('knee' + K, T['knee' + K] || 0);
    }
  }

  say(q, text) {
    if (q.bubble) this.game.scene.remove(q.bubble);
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const g = cv.getContext('2d');
    g.font = 'bold 44px "Trebuchet MS", sans-serif';
    const w = Math.min(500, g.measureText(text).width + 50);
    g.fillStyle = '#fff8ec'; g.strokeStyle = '#5a3a24'; g.lineWidth = 5;
    g.beginPath(); g.roundRect(256 - w / 2, 8, w, 84, 30); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(240, 90); g.lineTo(256, 120); g.lineTo(272, 90); g.fill();
    g.fillStyle = '#3b2416'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 52);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false }));
    s.scale.set(1.0, 0.25, 1);
    s.renderOrder = 5;
    setFX(s);
    this.game.scene.add(s);
    q.bubble = s; q.bubbleT = 3.2;
  }
}
