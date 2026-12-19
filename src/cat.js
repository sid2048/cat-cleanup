// Cat: procedural low-poly rig (legs always reach from inside the body to the ground) + activity brain.
import * as THREE from 'three';
import { PAL, PI, mat, mesh, at, box, sph, cone, rand, pick, clamp, lerp, angDiff, setFX, SEG } from './gfx.js';

export const CAT_DEFS = [
  {
    name: 'Mochi', title: 'the Shedder', base: '#f0b97a', accent: '#fff5e6', eye: '#7ec8e3', fluffy: true,
    scale: 1.1, speed: 0.6, shed: 1.5,
    p: { nap: 5, knock: 0.7, wander: 2, zoom: 0.4, idle: 2, litter: 1 / 120, picky: 4 },
    // needs: hunger/attention fill per second; patience = seconds of being ignored before revenge;
    // laserLove = how eagerly it chases the dot, laserBore = seconds of chasing before it gets bored
    needs: { hunger: 1 / 120, attention: 1 / 75, patience: 18, laserLove: 0.7, laserBore: 9 },
    // voice: deep, a bit raspy, chatty meows; slow rumbly purr
    vox: { pitch: 0.85, rasp: 0.3, nasal: 0.15, vib: 0.5, purr: { rate: 22, tone: 150, cycle: 2.7 },
           chat: { meow: 4, mrrp: 2, mew: 1 } },
    // dance: one move per `bar` beats at a boombox party; `jig` = the short victory dance. Mochi barely moves but clearly feels it
    dance: { moves: ['sway', 'loafBounce', 'sway', 'disco'], bar: 8, amp: 0.75, jig: 'sway' },
  },
  {
    name: 'Pixel', title: 'the Gremlin', base: '#2b2730', accent: '#45404c', eye: '#f2c641',
    scale: 0.95, speed: 0.8, shed: 0.5,
    p: { nap: 1, knock: 3.5, wander: 2, zoom: 1.8, idle: 1, litter: 1 / 130, picky: 4 },
    needs: { hunger: 1 / 100, attention: 1 / 160, patience: 12, laserLove: 1.6, laserBore: 22 },
    // voice: high, clean and squeaky; mostly chirps and trills; fast buzzy purr
    vox: { pitch: 1.25, rasp: 0.05, nasal: 0.1, vib: 0.15, purr: { rate: 30, tone: 230, cycle: 1.9 },
           chat: { mrrp: 4, mew: 2, chatter: 1, meow: 1 } },
    // Pixel overcommits: spins, flops, moonwalks
    dance: { moves: ['spinFlop', 'shuffle', 'moonwalk', 'wiggle'], bar: 8, amp: 1.35, jig: 'spin' },
  },
  {
    name: 'Biscuit', title: 'the Picky One', base: '#8f959e', accent: '#f4f1ea', eye: '#8fd16a',
    scale: 1.0, speed: 0.7, shed: 0.8,
    p: { nap: 2, knock: 0.9, wander: 2, zoom: 0.8, idle: 2, litter: 1 / 55, picky: 2 },
    needs: { hunger: 1 / 80, attention: 1 / 120, patience: 15, laserLove: 1.0, laserBore: 14 },
    // voice: nasal, whiny little mews; medium purr
    vox: { pitch: 1.05, rasp: 0.12, nasal: 0.75, vib: 0.3, purr: { rate: 25, tone: 190, cycle: 2.3 },
           chat: { mew: 3, meow: 2, mrrp: 1 } },
    // Biscuit is too cool for this... for about four seconds
    dance: { moves: ['shy', 'shuffle', 'wiggle', 'disco'], bar: 8, amp: 1, jig: 'shuffle' },
  },
  {
    // tiny, fast, into everything: zoomies all day, small knock-offs, a squeaky mew
    name: 'Noodle', title: 'the Kitten', base: '#e8a65a', accent: '#fff3e0', eye: '#7bd36a', headScale: 1.22,
    scale: 0.72, speed: 1.0, shed: 0.3, chatty: 1.3,
    p: { nap: 1, knock: 2.2, wander: 2, zoom: 3.0, idle: 0.8, litter: 1 / 110, picky: 5 },
    needs: { hunger: 1 / 90, attention: 1 / 110, patience: 14, laserLove: 2.0, laserBore: 30 },
    vox: { pitch: 1.6, rasp: 0.0, nasal: 0.2, vib: 0.1, purr: { rate: 32, tone: 260, cycle: 1.7 }, chat: { mew: 5, mrrp: 2, chatter: 1 } },
    dance: { moves: ['shuffle', 'spinFlop', 'loafBounce', 'wiggle'], bar: 4, amp: 1.4, jig: 'spin' },
  },
  {
    // a fluffy old lady: naps most of the day, sheds like crazy and coughs up hairballs
    name: 'Duchess', title: 'the Senior', base: '#f4f1ec', accent: '#e2dccf', eye: '#e3b341', fluffy: true,
    scale: 1.05, speed: 0.45, shed: 2.2, hairball: 1 / 75,
    p: { nap: 7, knock: 0.3, wander: 1, zoom: 0.1, idle: 2, litter: 1 / 100, picky: 3 },
    needs: { hunger: 1 / 110, attention: 1 / 90, patience: 25, laserLove: 0.3, laserBore: 5 },
    vox: { pitch: 0.78, rasp: 0.45, nasal: 0.2, vib: 0.7, purr: { rate: 20, tone: 140, cycle: 3.0 }, chat: { meow: 2, mrrp: 1 } },
    dance: { moves: ['sway', 'loafBounce', 'sway', 'disco'], bar: 8, amp: 0.55, jig: 'sway' },
  },
  {
    // loud, needy and proud of it: demands attention constantly, yowls
    name: 'Opal', title: 'the Siamese', base: '#efe4d2', accent: '#4a3428', chest: '#f6eee2', points: '#4a3428', eye: '#5fb0f0',
    scale: 0.98, speed: 0.8, shed: 0.6, chatty: 2.2,
    p: { nap: 2, knock: 1.2, wander: 2, zoom: 1, idle: 1.5, litter: 1 / 120, picky: 3 },
    needs: { hunger: 1 / 100, attention: 1 / 42, patience: 10, laserLove: 1.2, laserBore: 14 },
    vox: { pitch: 1.0, rasp: 0.2, nasal: 0.65, vib: 0.8, purr: { rate: 26, tone: 200, cycle: 2.2 }, chat: { meow: 4, demand: 2, mew: 1 } },
    dance: { moves: ['disco', 'shuffle', 'wiggle', 'disco'], bar: 8, amp: 1.1, jig: 'shuffle' },
  },
  {
    // a big round boy: always hungry, slow, and when he knocks something off he takes the neighbour with it
    name: 'Tank', title: 'the Chonk', base: '#6f7a86', accent: '#8d97a3', eye: '#e8a33c', chonk: 1.38,
    scale: 1.2, speed: 0.45, shed: 1.2, bellyFlop: true,
    p: { nap: 5, knock: 1.4, wander: 1, zoom: 0.2, idle: 2, litter: 1 / 90, picky: 4 },
    needs: { hunger: 1 / 55, attention: 1 / 150, patience: 20, laserLove: 0.5, laserBore: 6 },
    vox: { pitch: 0.68, rasp: 0.25, nasal: 0.1, vib: 0.3, purr: { rate: 21, tone: 130, cycle: 2.9 }, chat: { meow: 3, mrrp: 2 } },
    dance: { moves: ['loafBounce', 'sway', 'shuffle', 'loafBounce'], bar: 8, amp: 0.9, jig: 'shuffle' },
  },
  {
    // the hunter: prowls, chatters, and proudly brings you "gifts" (toy mice, socks, leaves…)
    name: 'Scout', title: 'the Hunter', base: '#a37a52', accent: '#efe3cf', eye: '#9ccf4a', stripes: '#5a3f28',
    scale: 1.0, speed: 0.9, shed: 0.7, gifts: 1 / 45,
    p: { nap: 2, knock: 1.0, wander: 3, zoom: 1.2, idle: 1, litter: 1 / 120, picky: 4 },
    needs: { hunger: 1 / 90, attention: 1 / 120, patience: 15, laserLove: 1.8, laserBore: 25 },
    vox: { pitch: 1.1, rasp: 0.1, nasal: 0.15, vib: 0.2, purr: { rate: 27, tone: 210, cycle: 2.1 }, chat: { chatter: 3, mrrp: 2, meow: 1 } },
    dance: { moves: ['wiggle', 'shuffle', 'moonwalk', 'spinFlop'], bar: 8, amp: 1.2, jig: 'spin' },
  },
];

// Pose parameters. hipY = hip height; pitch > 0 raises the chest; leg "Ground"=1 means the paw is planted.
const BASE = {
  hipY: 0.21, pitch: 0, headPitch: 0, frontGround: 1, frontAngle: 0, frontLen: 0.19, hindGround: 1, hindAngle: 0, hindLen: 0.19,
  paw: 0, pawL: 0, tailLift: 1.0, tailSide: 0, tailSway: 0.25, eyes: 1, wiggle: 0,
};
const POSES = {
  stand: {},
  walk: { tailLift: 0.7 },
  sit: { hipY: 0.09, pitch: 0.95, hindGround: 0, hindAngle: 1.45, hindLen: 0.11, tailLift: -0.6, tailSide: 2.4, tailSway: 0.08 },
  loaf: { hipY: 0.085, frontGround: 0, frontAngle: 1.45, frontLen: 0.07, hindGround: 0, hindAngle: 1.4, hindLen: 0.06, tailLift: -0.5, tailSide: 2.8, tailSway: 0.05, headPitch: 0.05 },
  sleep: { hipY: 0.085, frontGround: 0, frontAngle: 1.45, frontLen: 0.07, hindGround: 0, hindAngle: 1.4, hindLen: 0.06, tailLift: -0.5, tailSide: 2.8, tailSway: 0.02, headPitch: 0.4, eyes: 0.08 },
  squat: { hipY: 0.12, pitch: 0.35, hindGround: 0, hindAngle: 1.0, hindLen: 0.12, tailLift: 2.4, tailSway: 0.1, eyes: 0.45 },
  sniff: { hipY: 0.18, pitch: -0.15, headPitch: 0.6, tailLift: 0.8 },
  windup: { hipY: 0.15, pitch: -0.2, headPitch: -0.1, tailLift: 0.3, tailSway: 0.7, wiggle: 1 },
  swipe: { hipY: 0.2, pitch: 0.15, paw: 1, tailLift: 1.2 },
  jump: { hipY: 0.21, pitch: 0.12, frontGround: 0, frontAngle: 0.9, frontLen: 0.18, hindGround: 0, hindAngle: -0.9, hindLen: 0.18, tailLift: 0.3 },
  scratch: { hipY: 0.14, pitch: -0.1, wiggle: 0.6, tailLift: 1.5 },
  crouch: { hipY: 0.12, pitch: -0.08, headPitch: 0.1, tailLift: 0.4, tailSway: 0.1 },
  groom: { hipY: 0.09, pitch: 0.95, hindGround: 0, hindAngle: 1.45, hindLen: 0.11, tailLift: -0.6, tailSide: 2.4, tailSway: 0.05, pawL: 1, headPitch: 0.35, eyes: 0.35 },
  eat: { hipY: 0.15, pitch: -0.3, headPitch: 0.85, tailLift: 0.9, tailSway: 0.35 },
  stalk: { hipY: 0.11, pitch: -0.12, headPitch: 0.1, tailLift: 0.15, tailSway: 0.6 },
  // up on the hind legs (dancing): chest high, tail down as a prop
  upright: { hipY: 0.2, pitch: 1.22, headPitch: 0, frontGround: 0, frontAngle: 1.9, frontLen: 0.15, tailLift: -0.9, tailSway: 0.05 },
  // being petted: eyes closed, head pushed up into your hand, tail up
  petStand: { hipY: 0.2, pitch: 0.05, headPitch: -0.3, tailLift: 2.2, tailSway: 0.12, eyes: 0.12 },
  petSit: { hipY: 0.09, pitch: 0.95, hindGround: 0, hindAngle: 1.45, hindLen: 0.11, tailLift: -0.4, tailSide: 2.2, tailSway: 0.15, headPitch: -0.35, eyes: 0.12 },
  petLoaf: { hipY: 0.085, frontGround: 0, frontAngle: 1.45, frontLen: 0.07, hindGround: 0, hindAngle: 1.4, hindLen: 0.06, tailLift: -0.5, tailSide: 2.8, tailSway: 0.1, headPitch: -0.2, eyes: 0.12 },
};
// base pose under each dance move (the beat-synced wiggling is layered on top in danceOverlay)
const DANCE_POSE = { sway: 'sit', loafBounce: 'loaf', disco: 'sit', shy: 'sit', shuffle: 'upright', wiggle: 'windup', spinFlop: 'stand', spin: 'stand', moonwalk: 'stand' };
const PET_POSE = { loaf: 'petLoaf', sleep: 'petLoaf', sit: 'petSit', groom: 'petSit', squat: 'petSit' };
for (const k in POSES) POSES[k] = { ...BASE, ...POSES[k] };

export class Cat {
  constructor(game, def) {
    this.game = game;
    this.def = def;
    this.name = def.name;
    this.build();
    this.pos = new THREE.Vector3();
    this.reset();
  }

  reset() {
    this.releaseAll(); // let go of nap spots / slots claimed last shift (or in the menu's attract mode)
    this.headHeave = 0;
    const p = this.game.nav.randomFree();
    this.pos.set(p.x, 0, p.z);
    this.yaw = rand(0, PI * 2);
    this.poseName = 'stand';
    this.pose = { ...BASE };
    this.phase = 0; this.speedNow = 0; this.time = rand(0, 10);
    this.queue = []; this.step = null;
    this.litterNeed = rand(0.05, 0.5);
    this.downPoint = null; this.slot = null; this.napSpot = null; this.windupSlot = null;
    this.knockCooldown = rand(15, 30); // grace period at the start of a shift
    this.calmT = 0; this.pettedT = 0; this.petNotified = false; this.earT = rand(2, 6); this.earFlick = 0; this.earSide = 0;
    this.headYaw = 0; this.blinkT = rand(2, 5); this.meowT = rand(4, 14); this.fleeCooldown = 0; this.shedAcc = 0;
    this.activity = 'idle';
    this.hunger = rand(0.1, 0.5); this.attention = rand(0, 0.4); this.demand = null; this.demandCd = rand(15, 30); this.patience = 1;
    this.laserBored = 0; this.boredLock = false;
    if (this.bubble) this.bubble.visible = false;
  }

  // ---------------- model ----------------
  build() {
    const d = this.def, fur = mat(d.base), acc = mat(d.accent), chest = mat(d.chest || d.accent);
    const pts = d.points ? mat(d.points) : fur, dark = d.stripes ? mat(d.stripes) : null;
    const root = (this.root = new THREE.Group());
    root.scale.setScalar(d.scale);
    const torso = (this.torso = new THREE.Group());
    root.add(torso);

    const body = mesh(new THREE.CapsuleGeometry(0.095, 0.2, ...SEG.cap), fur);
    at(body, 0, 0.02, 0.1, torso, PI / 2);
    const ch = d.chonk || 1;
    body.scale.set(ch, 1 + (ch - 1) * 0.6, 0.92);
    at(sph(0.07, chest), 0, -0.03, 0.24, torso).scale.set(0.95 * ch, 1, 0.75); // chest
    if (dark) for (const z of [-0.06, 0.04, 0.14]) at(box(0.16 * ch, 0.03, 0.035, dark), 0, 0.105 + (ch - 1) * 0.05, z, torso, 0, 0, 0); // tabby stripes
    if (d.fluffy) {
      at(sph(0.085, chest), 0, 0.0, 0.27, torso).scale.set(1.15, 1, 0.8); // ruff
      at(sph(0.1, fur), 0, 0.04, -0.02, torso).scale.set(1.08, 0.95, 1.1); // fluffy rump
    }

    // head
    const head = (this.head = new THREE.Group());
    head.rotation.order = 'YXZ';
    at(head, 0, 0.09, 0.29, torso);
    head.scale.setScalar(d.headScale || 1);
    at(sph(0.09, fur), 0, 0.03, 0.05, head).scale.set(1.12, 0.95, 1);
    for (const s of [-1, 1]) at(sph(0.037, acc), s * 0.024, -0.005, 0.122, head);
    at(sph(0.011, PAL.nose), 0, 0.014, 0.138, head);
    this.eyes = [];
    for (const s of [-1, 1]) {
      const eg = new THREE.Group();
      at(sph(0.021, mat(d.eye)), 0, 0, 0, eg).scale.set(1, 1, 0.7);
      at(sph(0.012, PAL.pupil), s * 0.002, 0.001, 0.011, eg).scale.set(0.45, 1, 0.5);
      at(eg, s * 0.04, 0.045, 0.112, head, 0, s * 0.35, 0);
      this.eyes.push(eg);
      const ear = new THREE.Group();
      at(ear, s * 0.05, 0.09, 0.035, head, 0, 0, -s * 0.35);
      at(cone(0.04, 0.08, pts), 0, 0.03, 0, ear);
      at(cone(0.024, 0.05, PAL.earInner), 0, 0.022, 0.012, ear);
      (this.ears = this.ears || []).push(ear);
      if (d.fluffy) at(sph(0.045, fur), s * 0.083, 0.0, 0.05, head).scale.set(0.8, 1, 1);
    }

    // legs: pivots sit inside the body; leg mesh is a unit cylinder hanging down, scaled to reach the floor
    const legGeo = new THREE.CylinderGeometry(0.025, 0.022, 1, 6).translate(0, -0.5, 0);
    const makeLeg = (parent, x, y, z, front, side) => {
      const pivot = new THREE.Group();
      at(pivot, x, y, z, parent);
      const leg = mesh(legGeo, fur);
      pivot.add(leg);
      const paw = sph(0.03, acc);
      paw.scale.set(1, 0.6, 1.25);
      pivot.add(paw);
      return { pivot, leg, paw, front, side };
    };
    this.legs = [
      makeLeg(torso, -0.05 * ch, -0.03, 0.22, true, -1), // front right (cat's right = -x)
      makeLeg(torso, 0.05 * ch, -0.03, 0.22, true, 1),
      makeLeg(root, -0.055 * ch, 0.19, -0.1, false, -1),
      makeLeg(root, 0.055 * ch, 0.19, -0.1, false, 1),
    ];
    this.haunches = [-1, 1].map((s) => {
      const h = sph(0.072, fur);
      h.scale.set(0.72 * (d.chonk || 1), 1, 1.15);
      return at(h, s * 0.05 * ch, 0.2, -0.09, root);
    });

    // tail: chain of segments
    this.tail = [];
    let parent = (this.tailBase = new THREE.Group());
    at(this.tailBase, 0, 0.05, -0.08, torso);
    const segGeo = new THREE.CylinderGeometry(0.02, 0.022, 0.066, 6).rotateX(PI / 2).translate(0, 0, -0.03);
    const jointGeo = new THREE.SphereGeometry(0.021, 6, 4);
    for (let i = 0; i < 7; i++) {
      const seg = new THREE.Group();
      at(seg, 0, 0, i === 0 ? 0 : -0.055, parent);
      const s = 1 - i * 0.06;
      const tm = d.points && i >= 3 ? pts : dark && i % 2 ? dark : fur;
      const m = mesh(segGeo, tm);
      m.scale.set(s, s, 1); // taper the radius only, so segments always overlap
      const j = mesh(jointGeo, tm);
      j.scale.setScalar(s);
      seg.add(m, j);
      this.tail.push(seg);
      parent = seg;
    }
    at(sph(0.018, d.points ? pts : d.fluffy ? acc : fur), 0, 0, -0.06, parent);

    setFX(root);
    this.game.scene.add(root);
  }

  // ---------------- animation ----------------
  animate(dt) {
    const T = POSES[this.poseName] || POSES.stand;
    const P = this.pose;
    const k = 1 - Math.exp(-10 * dt);
    for (const key in T) P[key] += (T[key] - P[key]) * k;
    this.time += dt;

    const moving = this.speedNow > 0.01;
    if (moving) this.phase += dt * (6 + this.speedNow * 9);
    const amp = moving ? clamp(this.speedNow / 0.7, 0.4, 1.0) * 0.5 : 0;
    const bob = moving ? Math.abs(Math.sin(this.phase)) * 0.012 : 0;
    const p = P.pitch;

    this.root.position.copy(this.pos);
    this.root.rotation.set(0, this.yaw, 0);
    this.torso.position.set(0, P.hipY + bob, -0.1);
    this.torso.rotation.set(-p, 0, Math.sin(this.time * 20) * 0.14 * P.wiggle + (moving ? Math.sin(this.phase) * 0.035 : 0));
    // breathe while resting
    const resting = this.poseName === 'sleep' || this.poseName.startsWith('pet') || this.poseName === 'loaf';
    const breathe = resting ? 1 + Math.sin(this.time * (this.pettedT > 0 ? 5 : 2.2)) * 0.02 : 1;
    this.torso.scale.set(breathe, breathe, 1);

    // head: stays level in world; optional look-at yaw
    let targetYaw = 0;
    if (this.step && this.step.look) {
      const pl = this.game.player.pos;
      targetYaw = clamp(angDiff(this.yaw, Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z)), -1.1, 1.1);
    }
    this.headYaw += (targetYaw - this.headYaw) * k * 0.6;
    const lick = this.poseName === 'groom' ? Math.sin(this.time * 9) * 0.1 : 0;
    const nuzzle = this.pettedT > 0 ? Math.sin(this.time * 3) * 0.12 : 0;
    const chew = this.poseName === 'eat' ? Math.abs(Math.sin(this.time * 7)) * 0.12 : 0;
    this.head.rotation.x = p + P.headPitch + lick - chew + (this.activity === 'hairball' ? this.headHeave || 0 : 0) + (moving ? Math.sin(this.phase * 2) * 0.03 : 0);
    this.head.rotation.z = nuzzle;
    this.head.rotation.y = this.headYaw;

    const shoulderY = P.hipY + bob + (-0.03 * Math.cos(p) + 0.22 * Math.sin(p));
    const hipPivotY = P.hipY - 0.02;
    const swings = [Math.sin(this.phase) * amp, Math.sin(this.phase + PI) * amp, Math.sin(this.phase + PI) * amp, Math.sin(this.phase) * amp];
    this.legs.forEach((L, i) => {
      const a = swings[i];
      let angle, len;
      if (L.front) {
        const groundLen = clamp(shoulderY / Math.cos(a), 0.04, 0.45);
        angle = lerp(P.frontAngle, a, P.frontGround);
        len = lerp(P.frontLen, groundLen, P.frontGround);
        if (L.side < 0 && P.paw > 0.01) { angle = lerp(angle, 1.35, P.paw); len = lerp(len, 0.17, P.paw); }
        if (L.side > 0 && P.pawL > 0.01) { angle = lerp(angle, 2.25 + lick * 1.5, P.pawL); len = lerp(len, 0.13, P.pawL); }
        L.pivot.rotation.x = p - angle;
      } else {
        const groundLen = clamp(hipPivotY / Math.cos(a), 0.04, 0.45);
        angle = lerp(P.hindAngle, a, P.hindGround);
        len = lerp(P.hindLen, groundLen, P.hindGround);
        L.pivot.position.y = hipPivotY;
        L.pivot.rotation.x = -angle;
      }
      L.pivot.rotation.z = 0;
      L.leg.scale.y = len;
      L.paw.position.set(0, -len, 0.012);
    });
    this.haunches.forEach((h) => (h.position.y = P.hipY));

    // tail
    this.tailBase.rotation.x = p;
    const sway = P.tailSway * (moving ? 0.6 : 1);
    this.tail.forEach((s, i) => {
      s.rotation.x = P.tailLift / 7 + (i > 4 ? 0.05 : 0);
      s.rotation.y = P.tailSide / 7 + Math.sin(this.time * 2.6 - i * 0.6) * sway * 0.35;
    });

    // blink
    this.blinkT -= dt;
    let eyeY = P.eyes;
    if (this.blinkT < 0) { eyeY = 0.1; if (this.blinkT < -0.12) this.blinkT = rand(2.5, 6); }
    this.eyes.forEach((e) => (e.scale.y = eyeY));

    // ear twitch
    this.earT -= dt;
    if (this.earT < 0) { this.earT = rand(2, 7); this.earFlick = 1; this.earSide = Math.random() < 0.5 ? 0 : 1; }
    this.earFlick = Math.max(0, this.earFlick - dt * 6);
    this.ears.forEach((e, i) => (e.rotation.x = i === this.earSide ? -Math.sin(this.earFlick * PI) * 0.6 : 0));
    if (this.step && this.step.dance && this.pettedT <= 0) this.danceOverlay(P);
  }

  // beat-synced moves layered over the base pose. beat = beats since the music started (2 per second)
  danceOverlay(P) {
    const beat = this.beat || 0, A = this.def.dance.amp, sc = this.def.scale, p = P.pitch;
    const hop = Math.sin((beat % 1) * PI); // 0 on the beat, 1 halfway between beats
    const sw = Math.sin(beat * PI);        // leans one way per beat
    const setLeg = (L, angle, len, side = 0) => {
      L.pivot.rotation.x = L.front ? p - angle : -angle;
      L.pivot.rotation.z = side;
      L.leg.scale.y = len;
      L.paw.position.set(0, -len, 0.012);
    };
    const tail = (y, x = null) => this.tail.forEach((s, i) => { s.rotation.y = y * (0.6 + i * 0.1); if (x !== null) s.rotation.x = x; });
    const H = this.head, To = this.torso;
    switch (this.danceMove) {
      case 'sway': { // smug: a slow lean, head tilting the other way, eyes half shut, a little nod on every beat
        const s2 = Math.sin(beat * PI * 0.5);
        To.rotation.z += s2 * 0.16 * A;
        H.rotation.z = -s2 * 0.28;
        H.rotation.x += hop * 0.07;
        this.eyes.forEach((e) => (e.scale.y = Math.min(e.scale.y, 0.3)));
        tail(s2 * 0.3);
        break;
      }
      case 'loafBounce': // a loaf, bouncing on the beat, ears taking turns
        this.root.position.y += hop * 0.035 * A * sc;
        H.rotation.z = sw * 0.25;
        this.ears.forEach((e, i) => (e.rotation.x = i === Math.floor(beat) % 2 ? -0.7 * hop : 0));
        tail(sw * 0.2);
        break;
      case 'disco': { // sitting tall: pigeon head bob, paw punching up to the sky on the even beats
        const k = 0.5 + 0.5 * Math.cos(beat * PI);
        H.rotation.x += Math.sin(beat * PI * 2) * 0.17 * A;
        To.rotation.z += sw * 0.08 * A;
        setLeg(this.legs[0], 0.3 + 2.4 * k, 0.15, -0.45 * k);
        this.root.position.y += hop * 0.008 * sc;
        if (beat % 4 > 3.6) this.eyes.forEach((e) => (e.scale.y = 0.15)); // slow cool blink every bar
        tail(sw * 0.35);
        break;
      }
      case 'shy': // not dancing. Definitely not. (one paw is tapping)
        H.rotation.x += hop * 0.04;
        setLeg(this.legs[1], 0.35 * hop, 0.12);
        tail(Math.sin(beat * PI * 2) * 0.12);
        break;
      case 'shuffle': { // up on the hind legs, jazz hands, tail ticking like a metronome
        To.rotation.z += sw * 0.17 * A;
        H.rotation.z = -sw * 0.18;
        this.root.position.y += hop * 0.014 * A * sc;
        for (const L of this.legs) {
          if (L.front) {
            const ph = L.side > 0 ? PI : 0;
            setLeg(L, 1.85 + Math.sin(beat * PI * 2 + ph) * 0.4 * A, 0.15, L.side * (0.55 + 0.25 * Math.sin(beat * PI * 4)));
          } else if ((Math.floor(beat) % 2 === 0) === L.side > 0) {
            const len = L.leg.scale.y - 0.035 * hop;
            L.leg.scale.y = len; L.paw.position.y = -len; // step-touch
          }
        }
        tail(sw * 0.3);
        break;
      }
      case 'wiggle': { // the pre-pounce butt wiggle, on the beat; every 4th beat: freeze and look back at you
        const still = beat % 4 > 3;
        To.rotation.z = still ? 0 : Math.sin(beat * PI * 2) * 0.32 * A;
        tail(still ? 0 : Math.sin(beat * PI * 2 + 1) * 0.5);
        break;
      }
      case 'spinFlop': case 'spin': { // spin faster and faster, then flop on your back and bicycle the air
        const roll = (this.flop || 0) * PI;
        this.root.rotation.z = roll;
        this.root.position.y += sc * 0.1 * (1 - Math.cos(roll)) + (this.hopY || 0) * sc;
        if (this.flop > 0.5) {
          this.legs.forEach((L, i) => setLeg(L, (L.front ? 0.25 : -0.25) + Math.sin(beat * PI * 4 + i * 1.6) * 0.55, 0.14));
          tail(Math.sin(beat * PI * 2) * 0.5, -0.1);
          H.rotation.z = Math.sin(beat * PI) * 0.3;
        }
        break;
      }
      case 'moonwalk': // sliding backwards while the legs walk forwards, leaning back, head bobbing
        To.rotation.x += 0.1;
        H.rotation.x += Math.sin(beat * PI * 2) * 0.12;
        tail(sw * 0.25);
        break;
    }
  }

  // point on top of the cat's back, `along` metres toward the head (used by the petting hand)
  backPoint(along = 0) {
    this.root.updateMatrixWorld(true);
    return this.torso.localToWorld(new THREE.Vector3(0, 0.1, 0.1 + along));
  }

  headCenter() { this.root.updateMatrixWorld(true); return this.head.localToWorld(new THREE.Vector3(0, 0.04, 0.06)); }
  headRadius() { return 0.11 * this.def.scale; }

  turnTo(yaw, dt, rate = 8) {
    const d = angDiff(this.yaw, yaw);
    this.yaw += clamp(d, -rate * dt, rate * dt);
  }

  // ---------------- steps ----------------
  sWalk(x, z, speed = this.def.speed, pose = 'walk') {
    const cat = this;
    return {
      pose,
      start() { this.path = cat.game.nav.findPath(cat.pos, { x, z }) || []; this.i = 0; },
      update(dt) { return cat.followPath(this, speed, dt); },
    };
  }
  sJump(to, landYaw = null) {
    const cat = this;
    return {
      pose: 'jump',
      jump: true,
      start() {
        this.from = cat.pos.clone(); this.to = to.clone(); this.t = 0; this.stage = 'pre'; this.st = 0;
        const hd = Math.hypot(to.x - this.from.x, to.z - this.from.z), dy = Math.abs(to.y - this.from.y);
        this.dur = 0.3 + Math.min(hd, 1.5) * 0.2 + dy * 0.25;
        this.h = 0.12 + dy * 0.35 + hd * 0.08;
        this.yaw = hd > 0.05 ? Math.atan2(to.x - this.from.x, to.z - this.from.z) : null;
      },
      update(dt) {
        if (this.stage === 'pre') { // crouch and aim
          cat.poseName = 'crouch';
          if (this.yaw !== null) { cat.turnTo(this.yaw, dt, 12); cat.speedNow = 0.25; }
          if ((this.st += dt) > 0.18) { this.stage = 'air'; cat.poseName = 'jump'; cat.game.audio.hop(cat.pos); }
          return false;
        }
        if (this.stage === 'land') { // absorb the landing
          return (this.st += dt) > 0.14;
        }
        this.t = Math.min(1, this.t + dt / this.dur);
        const t = this.t;
        cat.pos.lerpVectors(this.from, this.to, t);
        cat.pos.y += 4 * this.h * t * (1 - t);
        // twist mid-air into the landing heading (e.g. to lie along a couch instead of facing its back)
        if (landYaw !== null && t > 0.3) cat.turnTo(landYaw, dt, 18);
        else if (this.yaw !== null) cat.turnTo(this.yaw, dt, 16);
        if (t >= 1) { this.stage = 'land'; this.st = 0; cat.poseName = 'crouch'; }
        return false;
      },
      finish() { if (this.stage !== 'pre') { cat.pos.copy(this.to); if (landYaw !== null) cat.yaw = landYaw; } },
    };
  }
  sWait(t, pose, tick = null, look = false) {
    return { pose, look, start() { this.t = t; }, update(dt) { tick && tick(dt); this.t -= dt; return this.t <= 0; } };
  }
  sFace(yaw) {
    const cat = this;
    return { pose: 'stand', update(dt) { cat.turnTo(yaw, dt, 5); cat.speedNow = 0.3; return Math.abs(angDiff(cat.yaw, yaw)) < 0.05; } };
  }
  sDo(fn) { return { update() { fn(); return true; } }; }
  ground(p) { return new THREE.Vector3(p.x, 0, p.z); }

  // ---------------- activities ----------------
  chooseActivity() {
    const g = this.game, P = this.def.p, d = g.difficulty;
    this.releaseAll();
    if (this.litterNeed >= 1 && this.actLitter()) return;
    const bowl = g.world.bowl;
    if (this.hunger >= 0.6 && bowl.level > 0.05 && !bowl.busyBy && this.actEat()) return;
    if (this.demandCd <= 0) {
      if (this.attention >= 1) return this.actDemand('attention');
      if (this.hunger >= 1 && bowl.level <= 0.05) return this.actDemand('food');
    }
    const calm = this.calmT > 0;
    const opts = [['nap', P.nap * (calm ? 2 : 1)], ['knock', P.knock * d * (calm ? 0.1 : 1)], ['wander', P.wander], ['zoomies', P.zoom * d * (calm ? 0.15 : 1)], ['idle', P.idle * (calm ? 1.5 : 1)]];
    let total = opts.reduce((s, o) => s + o[1], 0), r = Math.random() * total;
    let choice = 'wander';
    for (const [n, w] of opts) { if ((r -= w) <= 0) { choice = n; break; } }
    const ok = { nap: () => this.actNap(), knock: () => this.actKnock(), wander: () => this.actWander(), zoomies: () => this.actZoomies(), idle: () => this.actIdle() }[choice]();
    if (!ok) this.actWander();
  }

  actIdle() {
    this.activity = 'idle';
    const r = Math.random();
    if (r < 0.35) this.queue.push(this.sWait(rand(1, 2), 'sit', null, true), this.sWait(rand(2.5, 4), 'groom'));
    else this.queue.push(this.sWait(rand(2, 5), r < 0.8 ? 'sit' : 'loaf', null, true));
    return true;
  }
  actWander() {
    this.activity = 'wander';
    const t = this.game.nav.randomFree(this.pos, 3.5, 1.0);
    this.queue.push(this.sWalk(t.x, t.z), this.sWait(rand(1, 3.5), 'sit', null, true));
    return true;
  }
  actZoomies() {
    this.activity = 'zoomies';
    this.queue.push(this.sDo(() => this.say(pick(['mrrp', 'chatter']))));
    for (let i = 0; i < 4; i++) {
      const t = this.game.nav.randomFree(this.pos, 6, 2);
      this.queue.push(this.sWalk(t.x, t.z, 2.6));
    }
    this.queue.push(this.sWait(1.5, 'sit', null, true));
    return true;
  }
  actNap() {
    const spots = this.game.world.napSpots.filter((s) => !s.occupiedBy);
    if (!spots.length) return false;
    // warm spots (the CRT TV) are extra popular
    let r = Math.random() * spots.reduce((a, q) => a + (q.warm ? 2.5 : 1), 0), s = spots[spots.length - 1];
    for (const q of spots) if ((r -= q.warm ? 2.5 : 1) <= 0) { s = q; break; }
    const fit = this.fitNap(s);
    s.occupiedBy = this;
    this.napSpot = s;
    this.activity = 'nap';
    const shed = (dt) => {
      this.shedAcc += this.def.shed * dt;
      while (this.shedAcc >= 1) {
        this.shedAcc -= 1;
        this.game.messes.spawnFur(s.surface, this.pos.x, this.pos.z, 0.38, this.furColors());
      }
    };
    this.queue.push(
      this.sWalk(s.access.x, s.access.z),
      this.sJump(fit.pos, fit.yaw),
      this.sDo(() => { this.downPoint = s.access; }),
      this.sWait(rand(3, 5), 'loaf', shed, true),
      this.sWait(rand(10, 20), 'sleep', shed),
      this.sWait(rand(1, 2), 'loaf', shed, true),
      this.sJump(this.ground(s.access)),
      this.sDo(() => { this.downPoint = null; this.releaseAll(); }),
    );
    return true;
  }
  // pick a heading + hip position so the cat's whole body (nose..rump) fits inside the spot's clear box
  fitNap(s) {
    const c = s.clear;
    if (!c) return { pos: s.pos.clone(), yaw: rand(0, PI * 2) };
    const k = this.def.scale, F = 0.5 * k, B = 0.15 * k, W = 0.1 * k;
    const fits = [];
    for (let i = 0; i < 24; i++) {
      const yaw = (i / 24) * PI * 2 + rand(-0.1, 0.1), fx = Math.sin(yaw), fz = Math.cos(yaw);
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (const [a, l] of [[F, W], [F, -W], [-B, W], [-B, -W]]) {
        const ox = fx * a + fz * l, oz = fz * a - fx * l;
        x0 = Math.min(x0, ox); x1 = Math.max(x1, ox); z0 = Math.min(z0, oz); z1 = Math.max(z1, oz);
      }
      const lx = c.minX - x0, hx = c.maxX - x1, lz = c.minZ - z0, hz = c.maxZ - z1;
      if (lx > hx || lz > hz) continue;
      fits.push({ yaw, pos: new THREE.Vector3(clamp(s.pos.x, lx, hx), s.pos.y, clamp(s.pos.z, lz, hz)) });
    }
    if (fits.length) return pick(fits);
    return { pos: new THREE.Vector3((c.minX + c.maxX) / 2, s.pos.y, (c.minZ + c.maxZ) / 2), yaw: Math.atan2(s.access.x - s.pos.x, s.access.z - s.pos.z) };
  }
  actKnock(force = false) {
    if (this.knockCooldown > 0 && !force) return false;
    const slots = this.game.world.slots.filter((s) => s.item && !s.item.falling && !s.reservedBy);
    if (!slots.length) return false;
    const s = pick(slots);
    s.reservedBy = this;
    this.slot = s;
    this.activity = 'knock';
    const side = new THREE.Vector3(-s.push.z, 0, s.push.x).multiplyScalar(rand(-0.4, 0.4));
    this.queue.push(
      this.sWalk(s.access.x, s.access.z),
      this.sJump(s.stand),
      this.sDo(() => { this.downPoint = s.access; }),
      this.sFace(s.faceYaw),
      this.sWait(rand(0.6, 1.2), 'stand', null, true),
      this.sDo(() => { this.windupSlot = s; }),
      this.sWait(rand(1.3, 1.9), 'windup'),
      this.sDo(() => {
        this.windupSlot = null;
        this.knockCooldown = rand(14, 24) / this.game.difficulty;
        if (s.item) {
          this.game.messes.knock(s, this); this.say(pick(['mrrp', 'mew'])); // smug
          if (this.def.bellyFlop) { // the chonk takes the neighbour down with it
            const n = this.game.world.slots.find((q) => q !== s && q.item && !q.item.falling && !q.reservedBy && q.itemPos.distanceTo(s.itemPos) < 1.3);
            if (n) { this.game.messes.knock(n, this); this.game.notify(`🐘 ${this.name} belly-flopped and took the ${n.item ? n.item.type.name : 'next thing'} with him!`); }
          }
        }
      }),
      this.sWait(0.35, 'swipe'),
      this.sWait(rand(1.2, 2.2), 'sit', null, true),
      this.sJump(new THREE.Vector3(s.access.x + side.x, 0, s.access.z + side.z)),
      this.sDo(() => { this.downPoint = null; this.releaseAll(); }),
    );
    return true;
  }
  // ---------------- needs: food, attention, play ----------------
  actEat() {
    const g = this.game, B = g.world.bowl;
    B.busyBy = this;
    this.activity = 'eat';
    let eaten = 0;
    const munch = (dt) => {
      const bite = Math.min(B.level, (0.34 / 5) * dt);
      B.setLevel(B.level - bite);
      eaten += bite;
      if ((this.crunchT = (this.crunchT || 0) - dt) <= 0) { this.crunchT = 0.45; g.audio.crunch(this.pos); }
    };
    this.queue.push(
      this.sWalk(B.access.x, B.access.z),
      this.sFace(B.faceYaw),
      { pose: 'eat', start() { this.t = 5; }, update(dt) { munch(dt); this.t -= dt; return this.t <= 0 || B.level <= 0; } },
      this.sDo(() => {
        this.hunger = Math.max(0, this.hunger - eaten / 0.34);
        this.calmT = Math.min(40, this.calmT + 12 * Math.min(1, eaten / 0.34));
        if (B.busyBy === this) B.busyBy = null;
        g.stats.meals = (g.stats.meals || 0) + 1;
        if (Math.random() < 0.7) this.say('mrrp');
      }),
      this.sWait(rand(2, 3.5), 'groom'),
    );
    return true;
  }
  actDemand(reason) {
    const g = this.game;
    this.activity = 'demand';
    this.demand = reason;
    g.notify(reason === 'food'
      ? `🍽️ <b>${this.name}</b> is hungry and the bowl is empty! Fill the 🍽️ bowl (E)`
      : `💕 <b>${this.name}</b> wants attention! Pet them (hold E) before they get bored`);
    this.queue.push(this.sDemand(reason));
    return true;
  }
  // follow the player around meowing until the need is met, or get revenge when the patience runs out
  sDemand(reason) {
    const cat = this, g = this.game;
    return {
      pose: 'walk', look: true,
      start() { this.t = cat.def.needs.patience; this.repath = 0; this.path = []; this.i = 0; this.meow = 0.3; cat.patience = 1; },
      update(dt) {
        this.t -= dt;
        cat.patience = this.t / cat.def.needs.patience;
        if (reason === 'food' && g.world.bowl.level > 0.05) { cat.endDemand(); cat.say('mrrp'); return true; }
        if (reason === 'attention' && cat.attention < 0.25) {
          cat.endDemand();
          cat.queue.push(cat.sWait(rand(2, 3), 'sit', null, true));
          return true;
        }
        if (this.t <= 0) { cat.endDemand(); cat.revenge(reason); return true; }
        this.meow -= dt;
        if (this.meow <= 0) {
          const urgent = this.t < 5;
          this.meow = rand(2, 3) * (urgent ? 0.55 : 1);
          cat.say(urgent ? 'demand' : pick(['meow', 'meow', 'demand', reason === 'food' ? 'mew' : 'mrrp']));
        }
        const pl = g.player.pos, dx = pl.x - cat.pos.x, dz = pl.z - cat.pos.z, d = Math.hypot(dx, dz);
        if (d > 0.8) {
          this.repath -= dt;
          if (this.repath <= 0) {
            const tx = pl.x - (dx / d) * 0.55, tz = pl.z - (dz / d) * 0.55;
            this.path = g.nav.findPath(cat.pos, { x: tx, z: tz }) || [];
            this.i = 0; this.repath = 0.5;
          }
          cat.poseName = 'walk';
          if (cat.followPath(this, 1.4, dt)) this.repath = 0;
        } else {
          // sit at your feet, looking up; now and then weave around your legs
          const weave = Math.sin(cat.time * 0.9) > 0.55;
          cat.turnTo(Math.atan2(dx, dz) + (weave ? 1.4 : 0), dt, 4);
          cat.poseName = weave ? 'petStand' : 'sit';
          if (weave) cat.speedNow = 0.25;
        }
        return false;
      },
    };
  }
  // vocalize: kind = meow | mew | mrrp | chatter | demand | yowl | grumble (see SHAPES in audio.js)
  say(kind) { this.game.audio.vocal(this.pos, this.def.vox, kind); }
  chatKind() {
    const c = this.def.vox.chat;
    let r = Math.random() * Object.values(c).reduce((a, b) => a + b, 0);
    for (const k in c) if ((r -= c[k]) <= 0) return k;
    return 'meow';
  }
  endDemand() { this.demand = null; this.demandCd = rand(35, 55); }
  revenge(reason) {
    const g = this.game;
    this.attention = Math.min(this.attention, 0.5);
    g.stats.revenge = (g.stats.revenge || 0) + 1;
    g.notify(`😼 <b>${this.name}</b> got tired of being ignored${reason === 'food' ? ' (still hungry)' : ''}, and is looking for something to knock over…`);
    this.say('yowl');
    this.releaseAll();
    // ignored cats go on a spree: one knock-off, often a second one right after
    if (this.actKnock(true)) this.queue.push(this.sDo(() => { if (Math.random() < 0.6) this.actKnock(true); }));
    else this.actZoomies();
  }
  // move along a path held by `st` (path, i); returns true when it's used up
  followPath(st, speed, dt) {
    if (st.i >= st.path.length) return true;
    const t = st.path[st.i];
    const dx = t.x - this.pos.x, dz = t.z - this.pos.z, d = Math.hypot(dx, dz);
    if (d < 0.03) { st.i++; st.bestD = Infinity; return false; }
    // blocked (the player or another cat is standing on the waypoint and keeps pushing us back): give up on it
    if (d < (st.bestD ?? Infinity) - 0.02) { st.bestD = d; st.stuckT = 0; }
    else if ((st.stuckT = (st.stuckT || 0) + dt) > 1) { st.i++; st.bestD = Infinity; st.stuckT = 0; return false; }
    const m = Math.min(d, speed * dt);
    this.pos.x += (dx / d) * m; this.pos.z += (dz / d) * m;
    this.turnTo(Math.atan2(dx, dz), dt, 10);
    this.speedNow = speed;
    return false;
  }

  // ---------------- special behaviours (hairballs, gifts) and event activities ----------------
  // drop whatever we're doing; returns the queue steps that get us safely down to the floor first
  interrupt(activity) {
    if (this.step && this.step.jump && this.step.finish) this.step.finish();
    if (this.demand) this.endDemand();
    const up = this.pos.y > 0.02;
    const down = up ? this.downPoint || (() => { const c = this.game.nav.nearestFree(this.pos.x, this.pos.z); return this.game.nav.center(c[0], c[1]); })() : null;
    this.step = null; this.queue = []; this.releaseAll();
    this.activity = activity;
    return up ? [this.sJump(this.ground(down)), this.sDo(() => { this.downPoint = null; })] : [];
  }
  free() { return !(this.step && this.step.jump) && this.pettedT <= 0 && ['idle', 'wander', 'zoomies', 'nap', 'knock'].includes(this.activity) && !this.windupSlot; }
  // hunch, heave, hack… and leave a hairball on the floor
  actHairball() {
    this.queue.push(...this.interrupt('hairball'));
    let k = 0;
    this.queue.push(
      this.sWait(1.8, 'crouch', (dt) => {
        k += dt;
        this.headHeave = Math.sin(k * 14) * 0.25;
        if (Math.floor(k / 0.55) !== Math.floor((k - dt) / 0.55)) this.game.audio.hack(this.pos);
      }),
      this.sDo(() => {
        this.headHeave = 0;
        const f = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(0.22 * this.def.scale);
        const p = this.game.world.pushOut(this.pos.x + f.x, this.pos.z + f.z, 0.05);
        this.game.messes.spawnPoop(new THREE.Vector3(p.x, 0, p.z), false, this, 'hairball');
      }),
      this.sWait(1.2, 'sit', null, true),
    );
  }
  // proudly bring the player a "gift" and drop it at their feet
  actGift() {
    const g = this.game, pl = g.player.pos;
    this.queue.push(...this.interrupt('gift'));
    const c = g.nav.nearestFree(pl.x + rand(-0.6, 0.6), pl.z + rand(-0.6, 0.6)), t = g.nav.center(c[0], c[1]);
    const w = this.sWalk(t.x, t.z, 1.4), u = w.update;
    w.update = (dt) => (w.tt = (w.tt || 0) + dt) > 6 || u.call(w, dt);
    this.queue.push(w, this.sDo(() => { g.messes.spawnGift(this); this.say('mrrp'); }), this.sWait(2, 'sit', null, true));
  }
  // event: shred the toilet roll (interrupt with a clap or pets to keep the mess small)
  actTP() {
    const g = this.game, T = g.world.tp;
    this.queue.push(...this.interrupt('tp'));
    let k = 0, bits = 0;
    this.queue.push(
      this.sWalk(T.floor.x, T.floor.z, 1.3),
      this.sFace(Math.atan2(T.pos.x - T.floor.x, T.pos.z - T.floor.z)),
      this.sWait(4.5, 'swipe', (dt) => {
        k += dt;
        this.poseName = Math.floor(k / 0.3) % 2 ? 'swipe' : 'stand';
        if (k > 0.8 && Math.floor(k / 0.9) !== Math.floor((k - dt) / 0.9)) { g.messes.spawnTP(T.floor.x - 0.15, T.floor.z, 3); bits++; g.audio.swipe(this.pos); }
        T.paper.rotation.y = -k * 6; // the roll spins as it unwinds…
        const r = Math.max(0.45, 1 - k / 7); T.paper.scale.set(r, 1, r); // …and gets thinner
      }),
      this.sDo(() => { g.messes.spawnTP(T.floor.x - 0.2, T.floor.z + 0.1, 12); g.notify(`🧻 ${this.name} unrolled the whole toilet roll!`); g.events.onDone('tp'); }),
      this.sWait(1.5, 'sit', null, true),
    );
  }
  // event: hop on the fish tank lid and paw at the water (splashing the floor) until shooed
  actFish(perch) {
    const g = this.game, F = g.world.fishTank;
    this.queue.push(...this.interrupt('fishing'));
    perch.occupiedBy = this; this.napSpot = perch;
    let k = 0;
    this.queue.push(
      this.sWalk(perch.access.x, perch.access.z, 1.4),
      this.sJump(perch.pos.clone(), -PI / 2),
      this.sDo(() => { this.downPoint = perch.access; }),
      this.sWait(10, 'swipe', (dt) => {
        k += dt;
        this.poseName = Math.floor(k / 0.4) % 2 ? 'swipe' : 'windup';
        if (k > 1 && Math.floor(k / 1.7) !== Math.floor((k - dt) / 1.7)) {
          g.messes.addDecal('puddle', F.splash.x + rand(-0.15, 0.15), F.splash.z + rand(-0.3, 0.3), rand(0.12, 0.18), '#bfe2f0', 0.6, rand(1, 1.4), rand(0.8, 1));
          g.audio.splash(this.pos);
        }
      }),
      this.sJump(this.ground(perch.access)),
      this.sDo(() => { this.downPoint = null; this.releaseAll(); g.events.onDone('fishing'); }),
    );
  }
  // event: a bird outside: race to the window and chatter at it
  actWatchBird(at) {
    this.queue.push(...this.interrupt('bird'));
    const c = this.game.nav.nearestFree(at.x + rand(-0.4, 0.4), at.z + rand(-0.3, 0.3)), t = this.game.nav.center(c[0], c[1]);
    let k = rand(0, 1);
    this.queue.push(this.sWalk(t.x, t.z, 2.3), this.sWait(9, 'windup', (dt) => {
      k += dt;
      this.turnTo(Math.atan2(at.x - this.pos.x, (at.z < 0 ? at.z - 1 : at.z) - this.pos.z), dt, 4);
      if (Math.floor(k / 2.2) !== Math.floor((k - dt) / 2.2)) this.say('chatter');
    }));
  }

  // ---------------- dancing ----------------
  canDance() {
    if (this.step && this.step.jump) return false;
    if (this.activity === 'litter' && this.pos.y > 0.02) return false;
    return !['eat', 'dance'].includes(this.activity);
  }
  // drop everything and dance. party: boombox party (walk to the dance floor, follow the music's beat)
  // else a short victory jig on the spot. Returns the slot whose item was saved, if we were about to knock it off.
  dance(dur, party, spot = null) {
    const saved = this.windupSlot || (this.activity === 'knock' && this.pos.y > 0.02 ? this.slot : null);
    if (this.demand) this.endDemand();
    const up = this.pos.y > 0.02;
    const down = up ? this.downPoint || (() => { const c = this.game.nav.nearestFree(this.pos.x, this.pos.z); return this.game.nav.center(c[0], c[1]); })() : null;
    this.step = null; this.queue = []; this.releaseAll();
    this.activity = 'dance';
    if (spot && !up) {
      const w = this.sWalk(spot.x, spot.z, 1.9), u = w.update;
      w.update = (dt) => (w.tt = (w.tt || 0) + dt) > 3 || u.call(w, dt); // don't miss the whole party
      this.queue.push(w);
    }
    this.queue.push(this.sDance(dur, party));
    if (up) this.queue.push(this.sJump(this.ground(down)), this.sDo(() => { this.downPoint = null; }));
    return saved;
  }
  // the doorbell rang: come and see who it is (hop off furniture first), then sit and stare
  greet(spot) {
    if (this.step && this.step.jump && this.step.finish) this.step.finish();
    if (this.demand) this.endDemand();
    const up = this.pos.y > 0.02;
    const down = up ? this.downPoint || (() => { const c = this.game.nav.nearestFree(this.pos.x, this.pos.z); return this.game.nav.center(c[0], c[1]); })() : null;
    this.step = null; this.queue = []; this.releaseAll(); this.pettedT = 0;
    this.activity = 'greet';
    if (up) this.queue.push(this.sJump(this.ground(down)), this.sDo(() => { this.downPoint = null; }));
    this.queue.push(this.sWalk(spot.x, spot.z, 1.6), this.sWait(30, 'sit', null, true));
    if (this.bubble) this.bubble.visible = false;
  }
  sDance(dur, party) {
    const cat = this, g = this.game, D = this.def.dance;
    return {
      dance: true, pose: 'sit',
      start() { this.t = 0; cat.danceMove = null; cat.flop = 0; cat.hopY = 0; },
      update(dt) {
        this.t += dt;
        const live = party && g.party && g.party.active;
        const beat = (cat.beat = live ? g.party.beat : party ? (cat.beat || 0) + dt * 2 : this.t * 2);
        let move = !party ? D.jig : live || !cat.danceMove ? D.moves[Math.floor(beat / D.bar) % D.moves.length] : cat.danceMove;
        if (cat.pos.y > 0.02 && (move === 'moonwalk' || move === 'spinFlop')) move = 'shuffle'; // not on the furniture
        if (move !== cat.danceMove) { cat.danceMove = move; this.b0 = beat; }
        const b = beat - this.b0, ending = party ? !live : this.t > dur - 0.5;
        cat.poseName = DANCE_POSE[move];
        this.look = move === 'shy' || (move === 'wiggle' && beat % 4 > 3);
        const pl = g.player.pos, face = Math.atan2(pl.x - cat.pos.x, pl.z - cat.pos.z);
        let flop = 0;
        cat.hopY = 0;
        if (move === 'spinFlop' || move === 'spin') {
          const cb = move === 'spin' ? b : b % 8;
          if (cb < 3.5 || move === 'spin') {
            if (move === 'spin' && cb > 4) { cat.turnTo(face, dt, 14); cat.poseName = cb > 4.6 ? 'upright' : 'stand'; } // ta-da!
            else { cat.yaw += dt * (3 + cb * 3.2) * D.amp; cat.speedNow = 0.35; }
            if (move === 'spin' && cb > 3.6 && cb < 4.6) cat.hopY = Math.sin((cb - 3.6) * PI) * 0.12;
          } else if (cb < 7.2) { flop = 1; cat.poseName = cb < 3.8 ? 'crouch' : 'loaf'; }
        } else if (move === 'moonwalk') {
          const cb = b % 4;
          if (cb < 3) {
            const nx = cat.pos.x - Math.sin(cat.yaw) * 0.32 * dt, nz = cat.pos.z - Math.cos(cat.yaw) * 0.32 * dt;
            if (g.nav.freeAt(nx, nz)) { cat.pos.x = nx; cat.pos.z = nz; }
            cat.speedNow = 0.55;
          } else { cat.yaw += dt * PI * 2; cat.speedNow = 0.3; } // half-turn every bar, slide back the other way
        } else cat.turnTo(face, dt, 3); // everything else is performed for you
        if (ending) { flop = 0; cat.poseName = 'stand'; }
        cat.flop += (flop - cat.flop) * (1 - Math.exp(-(flop ? 12 : 8) * dt));
        if (ending && cat.flop < 0.05) { cat.flop = 0; return true; }
        return this.t >= dur + 3; // safety net
      },
    };
  }

  // laser pointer
  canLure() {
    if (this.boredLock || this.pettedT > 0) return false;
    if (this.step && this.step.jump) return false;
    return !['nap', 'litter', 'eat', 'chase', 'dance'].includes(this.activity);
  }
  // returns the slot whose item was saved, if we were about to knock something off
  lure() {
    const saved = this.windupSlot || (this.activity === 'knock' && this.pos.y > 0.02 ? this.slot : null);
    if (this.demand) this.endDemand();
    this.step = null; this.queue = []; this.releaseAll();
    this.activity = 'chase';
    if (this.pos.y > 0.02) {
      const dp = this.downPoint || (() => { const c = this.game.nav.nearestFree(this.pos.x, this.pos.z); return this.game.nav.center(c[0], c[1]); })();
      this.queue.push(this.sJump(this.ground(dp)), this.sDo(() => { this.downPoint = null; }));
    }
    this.queue.push(this.sChase());
    return saved;
  }
  sChase() {
    const cat = this, g = this.game;
    return {
      pose: 'stalk',
      start() { this.lost = 0; this.repath = 0; this.path = []; this.i = 0; this.mode = 'run'; this.mt = 0; this.goal = null; },
      update(dt) {
        const L = g.laser;
        cat.laserBored += dt / cat.def.needs.laserBore;
        cat.attention = Math.max(0, cat.attention - dt * 0.12);
        cat.calmT = Math.min(40, cat.calmT + dt * 0.6);
        if (cat.laserBored >= 1) {
          cat.boredLock = true;
          g.notify(`😑 ${cat.name} is bored of the laser`);
          cat.queue.push(cat.sWait(rand(2, 3), 'groom'));
          return true;
        }
        if (this.mode === 'pounce') { // short hop onto the dot
          this.pt = Math.min(1, this.pt + dt / 0.32);
          cat.pos.lerpVectors(this.from, this.to, this.pt);
          cat.pos.y = 4 * 0.1 * this.pt * (1 - this.pt);
          cat.poseName = 'jump';
          if (this.pt >= 1) { cat.pos.y = 0; this.mode = 'bat'; this.mt = 0.35; cat.poseName = 'swipe'; }
          return false;
        }
        if (this.mode === 'bat') { if ((this.mt -= dt) <= 0) this.mode = 'run'; return false; }
        if (!L.active || !L.floor) {
          cat.poseName = 'sit';
          if ((this.lost += dt) > 1.4) { cat.queue.push(cat.sWait(rand(1, 2), 'sit', null, true)); return true; }
          return false;
        }
        this.lost = 0;
        const tx = L.pos.x, tz = L.pos.z, dx = tx - cat.pos.x, dz = tz - cat.pos.z, d = Math.hypot(dx, dz);
        if (this.mode === 'wiggle') { // butt wiggle before the pounce
          cat.poseName = 'windup';
          cat.turnTo(Math.atan2(dx, dz), dt, 10);
          if ((this.mt -= dt) <= 0) {
            if (d < 0.7 && g.nav.freeAt(tx, tz)) {
              this.mode = 'pounce'; this.pt = 0; this.from = cat.pos.clone(); this.to = new THREE.Vector3(tx, 0, tz);
              g.audio.hop(cat.pos);
            } else this.mode = 'run';
          }
          return false;
        }
        if (d < 0.5 && g.nav.freeAt(tx, tz)) {
          this.mode = 'wiggle'; this.mt = rand(0.25, 0.55);
          if ((this.chatterCd = (this.chatterCd || 0) - 1) <= 0) { cat.say('chatter'); this.chatterCd = 2 + ((Math.random() * 2) | 0); }
          return false;
        }
        this.repath -= dt;
        if (this.repath <= 0 || !this.goal || Math.hypot(this.goal.x - tx, this.goal.z - tz) > 0.25) {
          const c = g.nav.nearestFree(tx, tz), t = g.nav.center(c[0], c[1]);
          this.path = g.nav.findPath(cat.pos, g.nav.freeAt(tx, tz) ? { x: tx, z: tz } : t) || [];
          this.i = 0; this.repath = 0.4; this.goal = { x: tx, z: tz };
        }
        const far = d > 1.3;
        cat.poseName = far ? 'walk' : 'stalk';
        cat.followPath(this, far ? 2.4 : 0.9, dt);
        return false;
      },
    };
  }

  actLitter() {
    const g = this.game, L = g.world.litter;
    this.litterNeed = 0;
    this.activity = 'litter';
    const spot = L.randomSpot();
    this.queue.push(
      this.sWalk(L.access.x, L.access.z),
      this.sJump(spot),
      this.sDo(() => { this.downPoint = L.access; }),
      this.sWait(1.0, 'sniff'),
      this.sDo(() => {
        const dirty = g.messes.poopsInBox() >= this.def.p.picky;
        if (dirty) {
          g.notify(`😾 ${this.name} refuses the dirty litter box!`);
          this.say('grumble');
          const o = L.outsideSpot();
          this.queue.unshift(
            this.sJump(new THREE.Vector3(o.x, 0, o.z)),
            this.sDo(() => { this.downPoint = null; }),
            this.sWait(2.2, 'squat'),
            this.sDo(() => this.dropPoop(false)),
            this.sWait(0.8, 'stand'),
          );
        } else {
          this.queue.unshift(
            this.sWait(2.2, 'squat'),
            this.sDo(() => this.dropPoop(true)),
            this.sWait(1.4, 'scratch'),
            this.sJump(this.ground(L.access)),
            this.sDo(() => { this.downPoint = null; }),
          );
        }
      }),
    );
    return true;
  }
  dropPoop(inBox) {
    const back = new THREE.Vector3(-Math.sin(this.yaw), 0, -Math.cos(this.yaw)).multiplyScalar(0.14 * this.def.scale);
    const p = this.pos.clone().add(back);
    if (inBox) {
      const L = this.game.world.litter;
      p.x = clamp(p.x, L.center.x - L.halfX, L.center.x + L.halfX);
      p.z = clamp(p.z, L.center.z - L.halfZ, L.center.z + L.halfZ);
      p.y = L.center.y;
    } else {
      const q = this.game.world.pushOut(p.x, p.z);
      p.set(q.x, 0, q.z);
    }
    this.game.messes.spawnPoop(p, inBox, this);
  }
  furColors() { return [this.def.base, this.def.base, this.def.accent]; }

  releaseAll() {
    if (this.napSpot) { this.napSpot.occupiedBy = null; this.napSpot = null; }
    if (this.slot) { this.slot.reservedBy = null; this.slot = null; }
    this.windupSlot = null;
    const B = this.game.world.bowl;
    if (B && B.busyBy === this) B.busyBy = null;
  }

  // Player clapped near us. Returns the slot if we were about to knock something off.
  scare() {
    if (this.fleeCooldown > 0) return null;
    const saved = this.windupSlot;
    if (this.step && this.step.jump) this.step.finish();
    this.step = null;
    this.queue = [];
    this.releaseAll();
    this.fleeCooldown = 4;
    if (this.demand) this.endDemand();
    this.activity = 'flee';
    this.game.audio.hiss(this.pos);
    const pl = this.game.player.pos;
    if (this.pos.y > 0.02) {
      const dp = this.downPoint || (() => { const c = this.game.nav.nearestFree(this.pos.x, this.pos.z); return this.game.nav.center(c[0], c[1]); })();
      this.queue.push(this.sJump(this.ground(dp)));
    }
    const t = this.game.nav.randomFree(this.pos, 7, 1.5, pl, 3.5);
    this.queue.push(this.sDo(() => { this.downPoint = null; }), this.sWalk(t.x, t.z, 2.3), this.sWait(rand(1.5, 3), 'sit', null, true));
    return saved;
  }

  // ---------------- petting ----------------
  // true, or a string explaining why not
  canPet() {
    if (this.step && this.step.jump) return 'busy';
    if (this.activity === 'litter' && this.pos.y > 0.05) return 'privacy';
    return true;
  }
  pet(dt) {
    if (this.pettedT <= 0) this.onPetStart();
    this.pettedT = 0.25;
    this.calmT = Math.min(40, this.calmT + dt * 8);
    this.attention = Math.max(0, this.attention - dt * 0.45);
  }
  onPetStart() {
    const g = this.game;
    if (this.windupSlot) {
      // distracted from knocking something off: abandon the plan, hop down afterwards
      const s = this.windupSlot;
      this.step = null; this.queue = []; this.releaseAll();
      const dp = this.downPoint || s.access;
      this.queue.push(this.sWait(1.5, 'sit', null, true), this.sJump(this.ground(dp)), this.sDo(() => { this.downPoint = null; }));
      g.onPetSave(this, s);
    }
    if (!this.petNotified) { this.petNotified = true; g.notify(`💕 ${this.name} is purring. Happy cats make fewer messes`); }
  }

  update(dt) {
    const g = this.game;
    this.calmT -= dt;
    if (this.pettedT > 0) {
      // hold still and enjoy it; the current activity resumes afterwards
      this.pettedT -= dt;
      const base = this.step && this.step.pose ? this.step.pose : 'stand';
      this.poseName = PET_POSE[base] || 'petStand';
      if (this.pos.y < 0.02 && !this.napSpot) {
        const pl = g.player.pos;
        this.turnTo(Math.atan2(pl.x - this.pos.x, pl.z - this.pos.z) + 1.2, dt, 1.5); // lean sideways into you
      }
      if (this.pettedT <= 0) { this.poseName = base; this.petNotified = this.calmT > 20 ? this.petNotified : false; }
      this.speedNow = 0;
      this.animate(dt);
      return;
    }
    this.fleeCooldown -= dt;
    this.knockCooldown -= dt;
    this.litterNeed += this.def.p.litter * dt * g.difficulty;
    const N = this.def.needs;
    if (this.activity !== 'eat') this.hunger += N.hunger * dt;
    if (this.activity !== 'chase') {
      this.attention += N.attention * dt * g.difficulty;
      this.laserBored = Math.max(0, this.laserBored - dt / 35);
      if (this.laserBored < 0.25) this.boredLock = false;
    }
    this.demandCd -= dt;
    if (this.def.hairball && this.free() && this.pos.y < 0.02 && this.activity !== 'knock' && Math.random() < this.def.hairball * dt * g.difficulty) this.actHairball();
    if (this.def.gifts && this.free() && this.activity !== 'nap' && Math.random() < this.def.gifts * dt) this.actGift();
    this.speedNow = 0;
    if (!this.step) {
      if (!this.queue.length) this.chooseActivity();
      this.step = this.queue.shift() || null;
      if (this.step) {
        this.step.start && this.step.start();
        if (this.step.pose) this.poseName = this.step.pose;
      }
    }
    if (this.step && this.step.update(dt)) this.step = null;

    this.meowT -= dt;
    if (this.meowT <= 0) {
      this.meowT = rand(10, 25) / (this.def.chatty || 1);
      if (this.poseName !== 'sleep' && this.activity !== 'eat') this.say(this.chatKind());
    }
    this.animate(dt);
  }
}
