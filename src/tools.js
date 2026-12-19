// Cleaning tools. Each tool has a first-person viewmodel (overlay scene, never clips walls) for when it's idle,
// and a world-space rig for when it's actually touching something: the roller rolls on the cushion, the broom
// sweeps the floor, the towel wipes the spill, the scoop/dustpan reach out and dump into the trash can.
import * as THREE from 'three';
import { PAL, PI, mat, mesh, at, box, cyl, sph, rand, lerp, clamp, setFX, SEG } from './gfx.js';

export const REACH = 2.8;
const UP = new THREE.Vector3(0, 1, 0);
const UNIT_CYL = new THREE.CylinderGeometry(1, 1, 1, 7);
const SKIN = '#f1c7a5', SLEEVE = '#6d8fc7';
const _a = new THREE.Vector3(), _b = new THREE.Vector3();

function segment(m, a, b, r) {
  const d = _a.subVectors(b, a), L = d.length() || 1e-4;
  m.position.copy(a).addScaledVector(d, 0.5);
  m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / L));
  m.scale.set(r, L, r);
}
// distance from point p to segment ab
function segDist(p, a, b) {
  const ab = new THREE.Vector3().subVectors(b, a), t = clamp(new THREE.Vector3().subVectors(p, a).dot(ab) / (ab.lengthSq() || 1e-6), 0, 1);
  return a.clone().addScaledVector(ab, t).distanceTo(p);
}
const ease = (u) => u * u * (3 - 2 * u);

function hand() {
  const g = new THREE.Group();
  at(box(0.075, 0.06, 0.09, SKIN), 0, 0, 0, g);
  at(cyl(0.045, 0.05, 0.25, SLEEVE), 0, -0.01, 0.16, g, PI / 2);
  return g;
}
// open hand for petting / holding a towel: wrist at +z, fingers toward -z
function openHand() {
  const g = new THREE.Group();
  at(box(0.085, 0.028, 0.09, SKIN), 0, 0, 0, g);
  for (let i = 0; i < 4; i++) at(box(0.016, 0.018, 0.05, SKIN), -0.03 + i * 0.02, -0.002, -0.065, g, 0.15);
  at(box(0.018, 0.018, 0.045, SKIN), 0.05, -0.002, -0.01, g, 0, -0.6);
  return g;
}

// World-space tool: a head placed in the world + a fixed-length handle pointing back toward the player's
// shoulder, a hand at the end of the handle and a sleeve (the arm) from there to the shoulder.
class Rig {
  constructor(game, head, o = {}) {
    this.game = game;
    this.head = head;
    this.o = {
      socket: new THREE.Vector3(0, 0, 0.08), shoulder: new THREE.Vector3(0.34, -0.6, -0.08),
      handleLen: 0, handleR: 0.014, handleColor: '#f2b134', ...o,
    };
    this.root = new THREE.Group();
    this.root.add(head);
    if (this.o.handleLen) {
      this.handle = mesh(UNIT_CYL, this.o.handleColor);
      this.palm = box(0.07, 0.09, 0.06, SKIN);
      this.root.add(this.handle, this.palm);
    }
    this.sleeve = mesh(UNIT_CYL, SLEEVE);
    this.root.add(this.sleeve);
    if (this.o.elbow) { this.upper = mesh(UNIT_CYL, SLEEVE); this.root.add(this.upper); this.elbowPt = new THREE.Vector3(); }
    this.root.traverse((m) => { m.castShadow = true; });
    this.sleeve.castShadow = false;
    if (this.upper) this.upper.castShadow = false;
    setFX(this.root);
    this.root.visible = false;
    game.scene.add(this.root);
    this.pos = new THREE.Vector3();
    this.active = false;
  }
  hide() { this.root.visible = false; this.active = false; }
  // begin from where the viewmodel was on screen, so the tool visibly reaches out
  begin(fromCam) {
    if (this.active) return;
    this.pos.copy(this.game.camera.localToWorld(fromCam.clone()));
    this.active = true;
    this.root.visible = true;
  }
  place(target, yaw, dt, { rate = 22, pitch = 0, roll = 0 } = {}) {
    this.pos.lerp(target, 1 - Math.exp(-rate * dt));
    this.head.position.copy(this.pos);
    this.head.rotation.set(pitch, yaw, roll, 'YXZ');
    this.head.updateMatrixWorld(true);
    const cam = this.game.camera;
    const sock = this.head.localToWorld(this.o.socket.clone());
    const shoulder = cam.localToWorld(this.o.shoulder.clone());
    if (this.o.handleLen) {
      const dir = _b.subVectors(shoulder, sock).normalize();
      const end = sock.clone().addScaledVector(dir, this.o.handleLen);
      segment(this.handle, sock, end, this.o.handleR);
      this.palm.position.copy(end);
      this.palm.quaternion.copy(this.handle.quaternion);
      segment(this.sleeve, end, shoulder, 0.034);
    } else if (this.upper) {
      // raised elbow: the forearm comes down onto the target from above instead of skewering what's in front of it
      const e = this.elbowPt.lerpVectors(sock, shoulder, 0.45);
      e.y += this.o.elbow;
      segment(this.sleeve, sock, e, 0.034);
      segment(this.upper, e, shoulder, 0.036);
    } else {
      segment(this.sleeve, sock, shoulder, 0.034);
    }
    this.sock = sock;
  }
}

class Tool {
  constructor(game) {
    this.game = game; this.vm = new THREE.Group(); this.using = false; this.t = 0; this.active = 0; this.reach = null;
    this.build();
  }
  build() {}
  status() { return ''; }
  onDown() {}
  onHeld() {}
  onReload() {}
  prompt() { return ''; }
  animate() {}
  get busy() { return !!this.reach; }
  // horizontal camera forward + its perpendicular (the "axle" direction)
  frame() {
    const y = this.game.player.yaw;
    const fwd = new THREE.Vector3(-Math.sin(y), 0, -Math.cos(y));
    return { fwd, side: new THREE.Vector3(-fwd.z, 0, fwd.x), yaw: y };
  }
  // scoop/dustpan style: reach out to a point, do something at contact, come back
  startReach(target, onContact, dump = false) {
    if (this.reach) return;
    this.reach = { target: target.clone(), onContact, dump, t: 0, done: false };
    this.rig.begin(this.vmHeadCam);
  }
  updateReach(dt) {
    const r = this.reach;
    if (!r) return false;
    r.t += dt / 0.55;
    const u = r.t < 0.5 ? ease(r.t / 0.5) : ease(Math.max(0, (1 - r.t) / 0.5));
    if (!r.done && r.t >= 0.5) { r.done = true; r.onContact(); }
    const home = this.game.camera.localToWorld(this.vmHeadCam.clone());
    const tgt = r.target.clone().add(new THREE.Vector3(0, r.dump ? 0.12 : 0.012, 0));
    const p = home.lerp(tgt, u);
    const { yaw } = this.frame();
    this.rig.place(p, yaw, dt, { rate: 60, pitch: r.dump ? u * 1.9 : -u * 0.25 });
    if (r.t >= 1) { this.reach = null; this.rig.hide(); }
    return true;
  }
  dumpTo(aim, n, label, pts, after) {
    if (aim.kind !== 'trash' || n <= 0 || !aim.trash) return false;
    const can = aim.trash;
    this.startReach(new THREE.Vector3(can.x, 0.6, can.z), () => {
      this.game.cleanScore(n * pts, `🗑️ Dumped ${n} ${label}`, 'dump');
      this.game.audio.dump();
      after();
    }, true);
    return true;
  }
}

// ---------------- 1: Lint roller ----------------
const SPECKS = 26;
function rollerHead(sheetMat) {
  const g = new THREE.Group(), spin = new THREE.Group();
  g.add(spin);
  at(mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.13, 10), sheetMat), 0, 0, 0, spin, 0, 0, PI / 2);
  const specks = [];
  const cols = ['#f0b97a', '#fff5e6', '#2b2730', '#8f959e'];
  for (let i = 0; i < SPECKS; i++) {
    const a = rand(0, PI * 2);
    const s = box(rand(0.012, 0.022), 0.003, 0.005, cols[i % 4]);
    s.castShadow = false;
    at(s, rand(-0.058, 0.058), Math.cos(a) * 0.0505, Math.sin(a) * 0.0505, spin, a, 0, rand(-0.5, 0.5));
    s.visible = false;
    specks.push(s);
  }
  for (const x of [-0.068, 0.068]) at(cyl(0.036, 0.036, 0.006, '#f2b134'), x, 0, 0, g, 0, 0, PI / 2);
  at(cyl(0.007, 0.007, 0.075, '#f2b134'), 0.071, 0, 0.037, g, PI / 2);
  at(cyl(0.007, 0.007, 0.075, '#f2b134'), 0.035, 0, 0.074, g, 0, 0, PI / 2);
  return { g, spin, specks };
}

class LintRoller extends Tool {
  get name() { return 'Lint Roller'; }
  get icon() { return '🧻'; }
  build() {
    this.cap = 40; this.sheet = 0; this.R = 0.0625; this.phase = 0; this.spinAngle = 0;
    this.sheetMat = new THREE.MeshStandardMaterial({ color: '#f5f5ef', flatShading: true, roughness: 0.9 });
    // viewmodel
    const v = rollerHead(this.sheetMat);
    this.vmHead = v;
    this.vm.add(v.g);
    at(cyl(0.017, 0.02, 0.17, '#f2b134'), 0, 0, 0.16, this.vm, PI / 2);
    at(hand(), 0, 0, 0.17, this.vm);
    this.vm.scale.setScalar(0.8);
    at(this.vm, 0.27, -0.24, -0.6, null, 0.45, 0.45, 0.2);
    this.home = this.vm.position.clone();
    this.vmHeadCam = new THREE.Vector3(0.27, -0.24, -0.6);
    // world rig
    const w = rollerHead(this.sheetMat);
    w.g.scale.setScalar(1.25);
    this.wHead = w;
    this.rig = new Rig(this.game, w.g, { socket: new THREE.Vector3(0, 0, 0.074), handleLen: 0.2, handleR: 0.02 });
  }
  status() { return this.sheet >= this.cap ? 'FULL – R' : `sheet ${Math.round((this.sheet / this.cap) * 100)}%`; }
  onHeld(aim) {
    this.using = false;
    if (aim.kind !== 'fur' || this.sheet >= this.cap || !aim.surface) return;
    this.using = true;
    this.target = { point: aim.point.clone(), surface: aim.surface };
  }
  onReload() {
    if (this.sheet <= 0) return;
    this.sheet = 0;
    this.game.audio.tear();
    this.tearT = 0.3;
  }
  prompt(aim) {
    if (this.sheet >= this.cap) return 'Sheet full! Press <b>R</b> to tear off a fresh one';
    if (aim.kind === 'fur') return 'Hold <b>LMB</b> and move to roll up the fur';
    return '';
  }
  clampToSurface(p, s) {
    if (s.circle) {
      const dx = p.x - s.circle.x, dz = p.z - s.circle.z, d = Math.hypot(dx, dz), m = s.circle.r - 0.03;
      if (d > m) { p.x = s.circle.x + (dx / d) * m; p.z = s.circle.z + (dz / d) * m; }
    } else {
      p.x = clamp(p.x, s.minX + 0.04, s.maxX - 0.04);
      p.z = clamp(p.z, s.minZ + 0.04, s.maxZ - 0.04);
    }
    return p;
  }
  animate(dt) {
    this.t += dt;
    const f = this.sheet / this.cap;
    this.sheetMat.color.set('#f5f5ef').lerp(new THREE.Color('#d9ccb4'), f);
    const shown = Math.round(f * SPECKS);
    [this.vmHead, this.wHead].forEach((h) => h.specks.forEach((s, i) => (s.visible = i < shown)));

    this.active = this.using ? 0.18 : this.active - dt;
    if (this.active > 0 && this.target) {
      const { fwd, side, yaw } = this.frame();
      this.rig.begin(this.vmHeadCam);
      // stroke back and forth along the view direction around the aim point
      this.phase += dt * (this.using ? 7.5 : 0);
      const s = this.target.surface;
      const goal = this.target.point.clone().addScaledVector(fwd, Math.sin(this.phase) * 0.14);
      this.clampToSurface(goal, s);
      goal.y = s.y + this.R;
      const prev = this.rig.pos.clone();
      this.rig.place(goal, yaw, dt, { rate: 25 });
      // spin by the distance actually travelled along the rolling direction
      const moved = _a.subVectors(this.rig.pos, prev).dot(fwd);
      this.spinAngle -= moved / this.R;
      this.rollSpeed = Math.abs(moved) / Math.max(dt, 1e-3);
      this.wHead.spin.rotation.x = this.spinAngle;
      // pick up fur under the roller's contact line
      if (this.using && this.sheet < this.cap) {
        const c = this.rig.pos.clone(); c.y = s.y;
        const n = this.game.messes.removeFurSegment(
          c.clone().addScaledVector(side, -0.085), c.clone().addScaledVector(side, 0.085), 0.055, this.cap - this.sheet);
        if (n) {
          if ((this.pluckT = (this.pluckT || 0) - 1) <= 0) { this.game.audio.pluck(); this.pluckT = 3; }
          this.sheet += n;
          this.game.stats.fur += n;
          this.game.cleanScore(n * 2, null, 'fur');
          if (this.sheet >= this.cap) this.game.notify('🧻 Lint sheet full! Press R to tear off a fresh one');
        }
      }
    } else if (this.rig.active) this.rig.hide();
    this.vm.visible = !this.rig.active;
    this.crouch = this.rig.active && this.target ? clamp(this.target.surface.y + 0.8, 1.05, 1.6) : 0;

    if (this.tearT > 0) { this.tearT -= dt; this.vm.rotation.z = 0.2 + Math.sin(this.tearT * 30) * 0.15; } else this.vm.rotation.z = 0.2;
    this.game.audio.roll(this.rig.active && this.using ? this.rollSpeed || 0 : 0, dt);
  }
}

// ---------------- 2: Litter scoop ----------------
function scoopHead(withHand) {
  const g = new THREE.Group();
  at(box(0.13, 0.008, 0.15, '#f08a4b'), 0, 0, 0, g);
  for (const x of [-0.065, 0.065]) at(box(0.008, 0.035, 0.15, '#f08a4b'), x, 0.015, 0, g);
  at(box(0.13, 0.035, 0.008, '#f08a4b'), 0, 0.015, 0.075, g);
  at(box(0.03, 0.014, 0.18, '#f08a4b'), 0, 0.01, 0.16, g);
  if (withHand) at(box(0.07, 0.06, 0.09, SKIN), 0, 0.01, 0.25, g);
  const blobs = [];
  for (let i = 0; i < 3; i++) {
    const b = mesh(new THREE.CapsuleGeometry(0.018, 0.035, ...SEG.cap), PAL.poop);
    at(b, -0.035 + i * 0.035, 0.02, -0.01 + (i % 2) * 0.03, g, 0, rand(0, 3), PI / 2);
    b.visible = false;
    blobs.push(b);
  }
  return { g, blobs };
}
class Scoop extends Tool {
  get name() { return 'Litter Scoop'; }
  get icon() { return '🥄'; }
  build() {
    this.cap = 3; this.carried = 0;
    const v = scoopHead(false);
    this.vmBlobs = v.blobs;
    this.vm.add(v.g);
    at(hand(), 0, 0.01, 0.24, v.g);
    at(this.vm, 0.26, -0.25, -0.55, null, 0.35, 0.15, 0.05);
    this.vmHeadCam = new THREE.Vector3(0.26, -0.25, -0.55);
    const w = scoopHead(true);
    this.wBlobs = w.blobs;
    this.rig = new Rig(this.game, w.g, { socket: new THREE.Vector3(0, 0.01, 0.27) });
  }
  status() { return `${this.carried}/${this.cap}`; }
  onDown(aim) {
    if (this.busy) return;
    if (this.dumpTo(aim, this.carried, 'poop', 10, () => { this.game.stats.poop += this.carried; this.carried = 0; })) return;
    if (aim.poop) {
      if (this.carried >= this.cap) { this.game.notify('🥄 Scoop is full! Dump it in a trash can'); return; }
      const poop = aim.poop;
      this.startReach(poop.pos, () => {
        if (!this.game.messes.poops.includes(poop)) return;
        this.game.messes.removePoop(poop);
        if (poop.kind === 'hairball') this.game.achieve('hairball');
        this.carried++;
        this.game.cleanScore(5, null, 'scoop');
        this.game.audio.scoop();
      });
    }
  }
  prompt(aim) {
    if (aim.kind === 'trash' && this.carried) return `Click to dump <b>${this.carried}</b> into the trash`;
    if (aim.poop) return this.carried >= this.cap ? 'Scoop full! Find a 🗑️ trash can' : 'Click to <b>scoop</b> the poop';
    if (this.carried) return `Carrying ${this.carried} – find a trash can`;
    return '';
  }
  animate(dt) {
    [this.vmBlobs, this.wBlobs].forEach((bl) => bl.forEach((b, i) => (b.visible = i < this.carried)));
    this.updateReach(dt);
    this.vm.visible = !this.rig.active;
  }
}

// ---------------- 3: Broom ----------------
function broomHead() {
  const g = new THREE.Group();
  at(box(0.34, 0.05, 0.07, '#c0504d'), 0, 0.13, 0, g);
  at(box(0.32, 0.11, 0.055, '#d9c37a'), 0, 0.055, 0, g);
  for (let i = 0; i < 7; i++) at(box(0.004, 0.1, 0.057, '#b8a160'), -0.14 + i * 0.047, 0.055, 0, g);
  return g;
}
class Broom extends Tool {
  get name() { return 'Broom'; }
  get icon() { return '🧹'; }
  build() {
    this.phase = 0;
    const g = (this.swing = new THREE.Group());
    at(cyl(0.014, 0.014, 1.25, '#c0504d'), 0, -0.62, 0, g);
    const head = broomHead();
    at(head, 0, -1.4, 0, g);
    at(hand(), 0, -0.05, 0.0, g, -PI / 2);
    this.vm.add(g);
    at(this.vm, 0.3, -0.25, -0.4, null, 0.95, 0, 0.1);
    this.home = this.vm.position.clone();
    this.vmHeadCam = new THREE.Vector3(0.3, -1.0, -1.3);
    this.rig = new Rig(this.game, broomHead(), {
      socket: new THREE.Vector3(0, 0.15, 0.0), handleLen: 1.2, handleR: 0.014, handleColor: '#c0504d',
      shoulder: new THREE.Vector3(0.28, -0.35, 0.05),
    });
  }
  onHeld(aim, dt) {
    this.using = !!aim.floor;
    if (aim.floor) { this.target = aim.floor.clone(); this.game.messes.sweep(aim.floor, this.sweepR || 0.6, dt); }
  }
  prompt(aim) {
    if (aim.floor && this.game.messes.shardsNear(aim.floor, 0.8)) return 'Hold <b>LMB</b> to sweep it into a pile';
    return '';
  }
  animate(dt) {
    this.t += dt;
    this.active = this.using ? 0.2 : this.active - dt;
    if (this.active > 0 && this.target) {
      const { side, fwd, yaw } = this.frame();
      this.rig.begin(this.vmHeadCam);
      this.phase += dt * (this.using ? 8 : 0);
      const s = Math.sin(this.phase);
      const goal = this.target.clone().addScaledVector(side, s * 0.22).addScaledVector(fwd, 0.08);
      goal.y = 0;
      // bristles drag behind the stroke direction
      this.rig.place(goal, yaw, dt, { rate: 30, roll: -Math.cos(this.phase) * 0.25, pitch: -0.2 });
    } else if (this.rig.active) this.rig.hide();
    this.vm.visible = !this.rig.active;
    this.game.audio.loop('sweep', this.rig.active && this.using && Math.abs(Math.cos(this.phase)) > 0.3);
  }
}

// ---------------- 4: Dustpan ----------------
function panHead(withHand) {
  const g = new THREE.Group();
  at(box(0.26, 0.012, 0.22, '#e56b6f'), 0, 0.006, 0, g);
  at(box(0.26, 0.08, 0.014, '#e56b6f'), 0, 0.04, 0.105, g);
  for (const x of [-0.13, 0.13]) at(box(0.012, 0.06, 0.22, '#e56b6f'), x, 0.03, 0, g);
  at(cyl(0.014, 0.014, 0.16, '#e56b6f'), 0, 0.06, 0.18, g, PI / 2 - 0.3);
  if (withHand) at(box(0.07, 0.06, 0.09, SKIN), 0, 0.08, 0.26, g);
  const pile = new THREE.Group();
  for (let i = 0; i < 8; i++) {
    const s = mesh(new THREE.TetrahedronGeometry(1), mat('#eefcff', { emissive: '#4a6f7a' }));
    s.scale.set(rand(0.015, 0.03), 0.008, rand(0.015, 0.03));
    at(s, rand(-0.08, 0.08), 0.016, rand(-0.06, 0.06), pile, 0, rand(0, 3));
  }
  g.add(pile);
  return { g, pile };
}
class Dustpan extends Tool {
  get name() { return 'Dustpan'; }
  get icon() { return '🧺'; }
  build() {
    this.cap = 40; this.carried = 0;
    const v = panHead(false);
    this.vmPile = v.pile;
    this.vm.add(v.g);
    at(hand(), 0, 0.07, 0.26, v.g);
    at(this.vm, 0.22, -0.3, -0.6, null, 0.45, 0.1, 0.05);
    this.vmHeadCam = new THREE.Vector3(0.22, -0.3, -0.6);
    const w = panHead(true);
    this.wPile = w.pile;
    this.rig = new Rig(this.game, w.g, { socket: new THREE.Vector3(0, 0.08, 0.28) });
  }
  status() { return `${this.carried} bits`; }
  onDown(aim) {
    if (this.busy) return;
    if (this.dumpTo(aim, this.carried, 'shards', 2, () => { this.game.stats.shards += this.carried; this.carried = 0; })) return;
    if (!aim.floor) return;
    if (this.carried >= this.cap) { this.game.notify('🧺 Dustpan is full! Dump it in a trash can'); return; }
    const p = aim.floor.clone();
    if (!this.game.messes.shardsNear(p, 0.22)) return;
    this.startReach(p, () => {
      const n = this.game.messes.collectShards(p, 0.22, this.cap - this.carried);
      if (n) { this.carried += n; this.game.cleanScore(n * 3, null, 'pan'); this.game.audio.scoop(); }
    });
  }
  prompt(aim) {
    if (aim.kind === 'trash' && this.carried) return `Click to dump <b>${this.carried}</b> bits into the trash`;
    if (aim.floor) {
      const near = this.game.messes.shardsNear(aim.floor, 0.22);
      if (near) { const sharp = this.game.messes.shardsNear(aim.floor, 0.22, true); return `Click to pick up <b>${near}</b> ${sharp ? (sharp === near ? 'shard' : 'bit') : 'clump'}${near > 1 ? 's' : ''}`; }
      if (this.game.messes.shardsNear(aim.floor, 0.9)) return 'Too spread out. Sweep them into a pile with the 🧹 broom (3)';
    }
    if (this.carried) return `Carrying ${this.carried} bits – find a trash can`;
    return '';
  }
  animate(dt) {
    for (const pile of [this.vmPile, this.wPile]) {
      pile.visible = this.carried > 0;
      pile.scale.setScalar(0.5 + Math.min(1, this.carried / 20));
    }
    this.updateReach(dt);
    this.vm.visible = !this.rig.active;
  }
}

// ---------------- 5: Spray & towel ----------------
function towelHead() {
  const g = new THREE.Group();
  const t = box(0.16, 0.025, 0.13, '#f2b134');
  at(t, 0, 0.0125, 0, g);
  at(box(0.16, 0.012, 0.03, '#e09a1c'), 0, 0.03, 0.04, g, 0.3);
  const h = openHand();
  at(h, 0, 0.04, 0.0, g);
  return g;
}
class Spray extends Tool {
  get name() { return 'Spray & Towel'; }
  get icon() { return '🧴'; }
  build() {
    this.phase = 0;
    const g = new THREE.Group();
    at(cyl(0.035, 0.04, 0.14, '#7fb7be'), 0, 0, 0, g);
    at(box(0.04, 0.04, 0.07, '#f5f2ea'), 0, 0.09, -0.015, g);
    at(cyl(0.008, 0.008, 0.03, '#f5f2ea'), 0, 0.095, -0.06, g, PI / 2);
    this.trigger = at(box(0.012, 0.04, 0.012, '#f5f2ea'), 0, 0.055, -0.035, g, 0.4);
    at(hand(), 0, -0.05, 0.02, g, 0.5);
    this.mist = mesh(new THREE.ConeGeometry(0.07, 0.35, 6, 1, true), new THREE.MeshBasicMaterial({ color: '#e8f6ff', transparent: true, opacity: 0.35, depthWrite: false }), { cast: false });
    at(this.mist, 0, 0.095, -0.24, g, -PI / 2);
    this.bottle = g;
    this.vm.add(g);
    const towel = new THREE.Group();
    at(box(0.14, 0.03, 0.12, '#f2b134'), 0, 0, 0, towel);
    at(box(0.075, 0.06, 0.09, SKIN), 0, 0.03, 0.03, towel);
    at(towel, -0.5, -0.05, 0.05, this.vm);
    this.vmTowel = towel;
    at(this.vm, 0.28, -0.22, -0.5, null, 0.1, 0.05, 0);
    this.vmHeadCam = new THREE.Vector3(-0.22, -0.27, -0.45);
    this.rig = new Rig(this.game, towelHead(), { socket: new THREE.Vector3(0, 0.04, 0.05), shoulder: new THREE.Vector3(-0.3, -0.55, 0.2) });
  }
  onHeld(aim, dt) {
    this.using = false;
    if (!aim.floor) return;
    const d = this.game.messes.decalNear(aim.floor, 0.3);
    if (!d) return;
    if (d.kind === 'stain' && this.game.messes.poopNear(d.pos, 0.2)) return;
    this.using = true;
    this.target = aim.floor.clone();
    if (this.game.messes.scrubDecal(d, dt * 0.8)) {
      this.game.stats.spills++;
      this.game.cleanScore(25, d.kind === 'puddle' ? '✨ Spill wiped up' : d.kind === 'dirt' ? '✨ Dirt wiped up' : '✨ Stain scrubbed out', 'spray');
    }
  }
  prompt(aim) {
    if (!aim.floor) return '';
    const d = this.game.messes.decalNear(aim.floor, 0.3);
    if (!d) return '';
    if (d.kind === 'stain' && this.game.messes.poopNear(d.pos, 0.2)) return 'Scoop the poop first (2)';
    return `Hold <b>LMB</b> to spray &amp; wipe the ${{ puddle: 'spill', dirt: 'dirt' }[d.kind] || 'stain'}`;
  }
  animate(dt) {
    this.t += dt;
    this.active = this.using ? 0.2 : this.active - dt;
    if (this.active > 0 && this.target) {
      const { yaw } = this.frame();
      this.rig.begin(this.vmHeadCam);
      this.phase += dt * (this.using ? 9 : 0);
      const goal = this.target.clone().add(new THREE.Vector3(Math.cos(this.phase) * 0.08, 0.004, Math.sin(this.phase) * 0.06));
      this.rig.place(goal, yaw, dt, { rate: 30, roll: Math.sin(this.phase) * 0.1 });
    } else if (this.rig.active) this.rig.hide();
    this.vmTowel.visible = !this.rig.active;
    this.crouch = this.rig.active ? 0.95 : 0; // kneel down to scrub
    // spray in short bursts while wiping
    const burst = this.rig.active && this.using && Math.sin(this.t * 6) > 0.2;
    this.mist.visible = burst && Math.sin(this.t * 40) > -0.4;
    this.mist.scale.setScalar(0.8 + Math.random() * 0.4);
    this.trigger.rotation.x = burst ? 0.75 : 0.4;
    this.game.audio.loop('spray', burst);
  }
}

// ---------------- 6: Laser pointer ----------------
// Hold LMB: a red dot wherever you point (much further than arm's reach). Cats chase it across the floor;
// shining it near a cat that's about to knock something off lures it down.
class Laser extends Tool {
  get name() { return 'Laser'; }
  get icon() { return '🔴'; }
  build() {
    const pen = new THREE.Group();
    at(cyl(0.012, 0.012, 0.14, '#3d4250', 8), 0, 0, 0, pen, PI / 2);
    at(cyl(0.013, 0.013, 0.02, '#c9ccd4', 8), 0, 0, -0.075, pen, PI / 2);
    this.tip = at(sph(0.006, new THREE.MeshStandardMaterial({ color: '#ff3030', flatShading: true })), 0, 0, -0.086, pen); // own material: it glows
    at(box(0.01, 0.006, 0.016, '#e04040'), 0, 0.012, -0.02, pen);
    at(hand(), 0, -0.02, 0.05, pen);
    at(pen, 0.24, -0.2, -0.42, this.vm, 0.08, 0.06, 0);
    this.rig = new Rig(this.game, new THREE.Group());
    this.ray = new THREE.Raycaster();
    this.ray.far = 14;
    const dotMat = new THREE.MeshBasicMaterial({ color: '#ff1a1a', toneMapped: false, depthWrite: false, transparent: true, opacity: 0.95, polygonOffset: true, polygonOffsetFactor: -4 });
    this.dot = new THREE.Mesh(new THREE.CircleGeometry(0.022, 10), dotMat);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(0.06, 14), new THREE.MeshBasicMaterial({ color: '#ff4040', toneMapped: false, transparent: true, opacity: 0.25, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }));
    this.dot.add(glow);
    this.dot.renderOrder = 5;
    setFX(this.dot);
    this.dot.visible = false;
    this.game.scene.add(this.dot);
    this.game.laser = { active: false, floor: false, pos: new THREE.Vector3() };
  }
  status() {
    const n = this.game.cats.filter((c) => c.activity === 'chase').length;
    return n ? `${n} chasing` : '';
  }
  onHeld() { this.using = true; }
  prompt() { return this.using ? '' : 'Hold <b>LMB</b> and point at the floor. Cats chase the dot'; }
  animate(dt) {
    const L = this.game.laser;
    L.active = false; L.floor = false;
    if (this.using) {
      const cam = this.game.camera;
      this.ray.setFromCamera(new THREE.Vector2(0, 0), cam);
      const h = this.ray.intersectObjects(this.game.scene.children, true).find((x) => x.object !== this.dot && x.object.parent !== this.dot);
      if (h) {
        const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : new THREE.Vector3(0, 1, 0);
        // a shaky hand: the dot jitters a little
        const p = h.point.clone().addScaledVector(n, 0.004);
        p.x += (Math.random() - 0.5) * 0.006; p.z += (Math.random() - 0.5) * 0.006;
        this.dot.position.copy(p);
        this.dot.lookAt(p.clone().add(n));
        this.dot.scale.setScalar(1 + Math.min(1, h.distance / 8));
        L.active = true; L.pos.copy(h.point); L.floor = n.y > 0.8 && h.point.y < 0.05;
      }
    }
    this.dot.visible = L.active;
    this.tip.material.emissive.set(L.active ? '#ff2020' : '#000000');
  }
}

// ---------------- manager ----------------
export class Tools {
  constructor(game, vmRoot) {
    this.game = game;
    this.list = [new LintRoller(game), new Scoop(game), new Broom(game), new Dustpan(game), new Spray(game), new Laser(game)];
    this.idx = 0;
    this.sway = new THREE.Group();
    vmRoot.add(this.sway);
    for (const t of this.list) { this.sway.add(t.vm); t.vm.visible = false; }
    this.list[0].vm.visible = true;
    this.switchT = 0;
    this.lower = 0;
    // clap hands
    this.hands = [-1, 1].map((s) => {
      const h = hand();
      h.rotation.set(-PI / 2 + 0.3, 0, s * 0.3);
      h.visible = false;
      vmRoot.add(h);
      return h;
    });
    this.clapT = 0;
    // petting hand
    this.petRig = new Rig(game, openHand(), { socket: new THREE.Vector3(0, 0.0, 0.05), shoulder: new THREE.Vector3(0.28, -0.55, 0.15), elbow: 0.18 });
    this.petPhase = 0;
  }
  get current() { return this.list[this.idx]; }
  reset() {
    for (const t of this.list) { t.sheet = 0; t.carried = 0; t.using = false; t.active = 0; t.reach = null; t.rig.hide(); }
    this.petRig.hide();
    this.select(0);
  }
  select(i) {
    if (i === this.idx || i < 0 || i >= this.list.length || this.current.busy) return;
    const c = this.current;
    c.using = false; c.active = 0; c.rig.hide();
    c.vm.visible = false;
    this.idx = i;
    this.current.vm.visible = true;
    this.switchT = 0.25;
    this.game.audio.pop();
  }
  clap() { this.clapT = 0.3; }
  update(dt, aim, lmb, petCat = null) {
    const t = this.current;
    if (!lmb || petCat) t.using = false;
    this.crouch = 0;
    for (const x of this.list) {
      if (x === t) continue;
      x.using = false;
      x.animate(dt);
      x.vm.visible = false;
      x.rig.hide();
    }
    t.animate(dt);
    this.crouch = petCat ? 0 : t.crouch || 0;

    // petting: tool drops out of view, a hand strokes the cat's back from shoulders to tail
    this.lower += ((petCat ? 1 : 0) - this.lower) * (1 - Math.exp(-12 * dt));
    if (petCat) {
      this.petRig.begin(new THREE.Vector3(0.25, -0.3, -0.45));
      this.petPhase += dt * 3.2;
      const along = Math.sin(this.petPhase) * 0.09;
      const lift = Math.max(0, -Math.cos(this.petPhase)) * 0.03; // lift the hand on the way back
      // if the cat faces you, its head is between you and its back: stroke further toward the tail until the
      // forearm (hand -> raised elbow) clears the head
      const head = petCat.headCenter(), hr = petCat.headRadius() + 0.045;
      const shoulder = this.game.camera.localToWorld(this.petRig.o.shoulder.clone());
      let p, back = 0;
      for (let i = 0; i < 6; i++, back += 0.04) {
        p = petCat.backPoint(along * (1 - i / 6) - back);
        p.y += 0.035 + lift;
        const e = _b.lerpVectors(p, shoulder, 0.45); e.y += this.petRig.o.elbow;
        if (segDist(head, p, e) > hr) break;
      }
      const toPlayer = Math.atan2(this.game.player.pos.x - p.x, this.game.player.pos.z - p.z);
      this.petRig.place(p, toPlayer, dt, { rate: 14, pitch: -0.15 });
    } else if (this.petRig.active) this.petRig.hide();

    // switch + walk bob
    this.switchT = Math.max(0, this.switchT - dt);
    const p = this.game.player;
    this.sway.position.set(Math.cos(p.bobT) * 0.012 * p.bobAmt, -this.switchT * 1.2 - this.lower * 0.6 - Math.abs(Math.sin(p.bobT)) * 0.015 * p.bobAmt, 0);
    // clap
    this.clapT = Math.max(0, this.clapT - dt);
    const c = this.clapT > 0 ? 1 - this.clapT / 0.3 : 0;
    this.hands.forEach((h, i) => {
      const s = i ? 1 : -1;
      h.visible = this.clapT > 0;
      h.position.set(s * lerp(0.25, 0.04, Math.sin(c * PI)), -0.15, -0.45);
    });
  }
}
