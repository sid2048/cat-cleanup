// Bought upgrades that do things during a shift: auto-feeder, self-cleaning litter box, robo-vacuum, treats.
import * as THREE from 'three';
import { PI, mat, mesh, at, cyl, sph, box, rand, setFX } from './gfx.js';
import { upgradeLevel } from './meta.js';

export class Gadgets {
  constructor(game) {
    this.game = game;
    this.roomba = null;
  }
  reset() {
    const g = this.game;
    this.feedT = 60; this.litterT = 45;
    this.feeder = upgradeLevel('feeder') > 0;
    this.litterbot = upgradeLevel('litterbot') > 0;
    this.treats = [0, 3, 5][upgradeLevel('treats')] || 0;
    if (upgradeLevel('roomba') > 0) this.makeRoomba(); else if (this.roomba) { g.scene.remove(this.roomba.mesh); this.roomba = null; }
  }
  makeRoomba() {
    const g = this.game;
    if (!this.roomba) {
      const m = new THREE.Group();
      at(cyl(0.17, 0.17, 0.07, '#2a2b30', 18), 0, 0.045, 0, m);
      at(cyl(0.15, 0.15, 0.005, '#8d97a3', 18), 0, 0.082, 0, m);
      at(cyl(0.05, 0.05, 0.006, '#3a3b40', 12), 0, 0.086, 0.04, m);
      at(sph(0.008, mat('#5cff8a', { emissive: '#5cff8a', emissiveIntensity: 1 })), 0, 0.088, 0.1, m);
      at(box(0.2, 0.03, 0.03, '#45464c'), 0, 0.05, 0.155, m);
      setFX(m);
      g.scene.add(m);
      this.roomba = { mesh: m, pos: new THREE.Vector3(), yaw: 0, path: [], i: 0, wait: 0 };
    }
    const c = g.nav.randomFree(null, 99, 0);
    this.roomba.pos.set(c.x, 0, c.z);
    this.roomba.path = []; this.roomba.i = 0;
  }
  // T at a cat: an instant treat (calms it, cancels whatever mischief it was winding up)
  giveTreat() {
    const g = this.game, c = g.aim.cat;
    if (!this.treats) return g.hud.toast(upgradeLevel('treats') ? 'Out of treats for this shift' : 'Buy 🐟 Cat Treats in the shop');
    if (!c || g.aim.catDist > 2.6) return g.hud.toast('Look at a cat to give it a treat');
    this.treats--;
    if (c.windupSlot) {
      // same as being petted mid-windup: abandon the plan, enjoy the treat, hop back down
      const s = c.windupSlot, dp = c.downPoint || s.access;
      c.step = null; c.queue = []; c.releaseAll(); g.onPetSave(c, s);
      c.queue.push(c.sWait(1.5, 'sit', null, true), c.sJump(c.ground(dp)), c.sDo(() => { c.downPoint = null; }));
    }
    c.calmT = 40; c.attention = 0; c.hunger = Math.max(0, c.hunger - 0.4);
    if (c.demand) c.endDemand();
    c.say('mrrp');
    g.audio.kibble();
    g.spawnHeart(c.backPoint(0));
    g.notify(`🐟 ${c.name} gobbled a treat and calmed right down (${this.treats} left)`);
  }
  update(dt) {
    const g = this.game, M = g.messes;
    if (this.feeder && (this.feedT -= dt) <= 0) {
      this.feedT = 60;
      const B = g.world.bowl;
      if (B.level < 0.7) { B.setLevel(Math.min(1, B.level + 0.4)); g.notify('🍽️ The auto-feeder topped up the bowl'); }
    }
    if (this.litterbot && (this.litterT -= dt) <= 0) {
      this.litterT = 45;
      const p = M.poops.find((q) => q.inBox);
      if (p) { M.removePoop(p); g.stats.poop++; g.notify('🤖 The litter box raked itself clean(er)'); }
    }
    const R = this.roomba;
    if (R) {
      if (R.wait > 0) R.wait -= dt;
      else if (R.i >= R.path.length) {
        // head for the nearest debris if there is some, otherwise wander
        let best = null, bd = 4;
        for (const s of M.shards) { const d = Math.hypot(s.pos.x - R.pos.x, s.pos.z - R.pos.z); if (d < bd && d > 0.15) { bd = d; best = s.pos; } }
        const t = best || g.nav.randomFree(R.pos, 3, 0.8);
        R.path = g.nav.findPath(R.pos, { x: t.x, z: t.z }) || []; R.i = 0; R.wait = best ? 0 : rand(0.5, 2);
      } else {
        const wp = R.path[R.i], dx = wp.x - R.pos.x, dz = wp.z - R.pos.z, d = Math.hypot(dx, dz);
        if (d < 0.06) R.i++;
        else {
          const want = Math.atan2(dx, dz);
          let da = want - R.yaw; while (da > PI) da -= PI * 2; while (da < -PI) da += PI * 2;
          R.yaw += Math.max(-3 * dt, Math.min(3 * dt, da));
          if (Math.abs(da) < 0.5) { const m = Math.min(d, 0.32 * dt); R.pos.x += Math.sin(R.yaw) * m; R.pos.z += Math.cos(R.yaw) * m; }
        }
      }
      R.mesh.position.set(R.pos.x, g.world.floorY(R.pos.x, R.pos.z), R.pos.z);
      R.mesh.rotation.y = R.yaw;
      const n = M.collectShards(R.pos, 0.2, 3);
      if (n) g.stats.shards += n;
    }
  }
}
