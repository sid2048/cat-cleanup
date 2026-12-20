// First-person controller: pointer-lock look, WASD (or the touch joystick), circle-vs-AABB collision, glass slowdown.
import * as THREE from 'three';
import { clamp } from './gfx.js';

export class Player {
  constructor(game) {
    this.game = game;
    this.pos = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.keys = {};
    this.radius = 0.28;
    this.sens = 0.0022;
    this.reset();
  }
  reset() {
    const s = this.game.world.playerStart;
    this.pos.set(s.x, 0, s.z);
    this.vel.set(0, 0, 0);
    this.yaw = s.yaw; this.pitch = -0.15;
    this.bobT = 0; this.bobAmt = 0; this.ouchT = 0; this.eye = 1.6; this.crouchTarget = 0;
  }
  look(dx, dy) {
    this.yaw -= dx * this.sens;
    this.pitch = clamp(this.pitch - dy * this.sens, -1.45, 1.35);
  }
  update(dt) {
    const k = this.keys;
    let f = (k.KeyW || k.ArrowUp ? 1 : 0) - (k.KeyS || k.ArrowDown ? 1 : 0);
    let r = (k.KeyD || k.ArrowRight ? 1 : 0) - (k.KeyA || k.ArrowLeft ? 1 : 0);
    let run = k.ShiftLeft || k.ShiftRight;
    // touch joystick (x right, y down, each -1..1): analog walk past a small dead zone, run at full throw
    const st = this.stick;
    if (st && !f && !r) {
      const m = Math.hypot(st.x, st.y);
      if (m > 0.12) {
        const s = Math.min(1, (m - 0.12) / 0.7) / m;
        f = -st.y * s; r = st.x * s;
        run = run || m > 0.97;
      }
    }
    const sy = Math.sin(this.yaw), cy = Math.cos(this.yaw);
    const wish = new THREE.Vector3(-sy * f + cy * r, 0, -cy * f - sy * r);
    if (wish.lengthSq() > 1) wish.normalize();

    const hurt = this.game.messes.hurtNear(this.pos, 0.32); // dirt, leaves and tape don't hurt
    const onGlass = !!hurt;
    const crouching = k.KeyC || k.ControlLeft || this.crouchTarget > 0;
    const speed = (run ? 4.6 : 2.9) * (this.speedMul || 1) * (onGlass ? 0.4 : 1) * (crouching ? 0.5 : 1);
    const eyeGoal = this.crouchTarget > 0 ? this.crouchTarget : crouching ? 1.0 : 1.6;
    const oldEye = this.eye;
    this.eye += (eyeGoal - this.eye) * (1 - Math.exp(-8 * dt));
    // while crouching to work on something, keep it under the crosshair
    if (this.anchor && Math.abs(this.eye - oldEye) > 1e-5) {
      const hd = Math.hypot(this.anchor.x - this.pos.x, this.anchor.z - this.pos.z);
      if (hd > 0.2) this.pitch += Math.atan2(this.anchor.y - this.eye, hd) - Math.atan2(this.anchor.y - oldEye, hd);
    }
    this.vel.lerp(wish.multiplyScalar(speed), 1 - Math.exp(-12 * dt));
    this.pos.addScaledVector(this.vel, dt);
    this.collide();

    const sp = Math.hypot(this.vel.x, this.vel.z);
    this.bobAmt += ((sp > 0.3 ? 1 : 0) - this.bobAmt) * (1 - Math.exp(-8 * dt));
    this.bobT += dt * sp * 3.2;

    this.ouchT -= dt;
    if (onGlass && sp > 0.4 && this.ouchT <= 0) {
      this.ouchT = 0.9;
      this.game.audio.ouch();
      this.game.hud.flash('rgba(255,60,60,0.25)');
      this.game.hud.toast(`Ouch! ${hurt}`);
      this.game.stats.ouch = (this.game.stats.ouch || 0) + 1;
    }

    const cam = this.game.camera;
    cam.position.set(this.pos.x, this.eye + Math.abs(Math.sin(this.bobT)) * 0.035 * this.bobAmt, this.pos.z);
    cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ');
  }
  collide() {
    const r = this.radius, W = this.game.world, b = W.bounds;
    for (let iter = 0; iter < 2; iter++) {
      for (const c of W.colliders) {
        if (!c.player) continue;
        const cx = clamp(this.pos.x, c.minX, c.maxX), cz = clamp(this.pos.z, c.minZ, c.maxZ);
        const dx = this.pos.x - cx, dz = this.pos.z - cz, d2 = dx * dx + dz * dz;
        if (d2 < r * r) {
          if (d2 > 1e-8) {
            const d = Math.sqrt(d2);
            this.pos.x = cx + (dx / d) * r;
            this.pos.z = cz + (dz / d) * r;
          } else {
            // center inside the box: push out along the shallowest axis
            const o = [[c.minX - r - this.pos.x, 0], [c.maxX + r - this.pos.x, 0], [0, c.minZ - r - this.pos.z], [0, c.maxZ + r - this.pos.z]]
              .sort((a, bb) => Math.abs(a[0] + a[1]) - Math.abs(bb[0] + bb[1]))[0];
            this.pos.x += o[0]; this.pos.z += o[1];
          }
        }
      }
    }
    this.pos.x = clamp(this.pos.x, b.minX + r, b.maxX - r);
    this.pos.z = clamp(this.pos.z, b.minZ + r, b.maxZ - r);
  }
}
