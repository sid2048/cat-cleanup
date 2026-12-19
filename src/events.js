// Random events, from the current level's list (levels/index.js `events`), one at a time every ~45–75 s:
//   phone    the wall phone rings: answer it (E) or the ringing spooks the cats
//   storm    thunder and rain: the cats bolt and hide, the lights dim; zoomies afterwards
//   tp       a cat goes for the toilet roll: stop it (clap / pet) or there's paper everywhere
//   printer  the printer spews paper until you cancel it (E). In the office a cat asleep on the keyboard sets it off too
//   bird     a bird lands outside the window: every cat races over to chatter at it, and one gets wound up
//   fishing  a cat hops on the fish tank and splashes water onto the floor until you shoo it (clap)
import * as THREE from 'three';
import { PI, mesh, at, box, sph, cone, rand, pick, setFX } from './gfx.js';

export class Events {
  constructor(game) { this.game = game; this.cur = null; this.reset(); }
  get W() { return this.game.world; }

  reset() {
    this.t = rand(40, 60);
    if (this.cur && this.cur.cleanup) this.cur.cleanup();
    this.cur = null;
    this.kbT = 0;
    this.dim(1);
    if (this.W.tp) this.W.tp.paper.scale.set(1, 1, 1); // a fresh toilet roll every shift
    if (this.game.audio.ctx) this.game.audio.loop('rain', false);
  }
  available() {
    const W = this.W;
    const need = { phone: W.phone, tp: W.tp, printer: W.printer, bird: W.birdSpots, fishing: W.fishTank, storm: true };
    return (this.game.level.events || []).filter((k) => need[k]);
  }
  freeCat(prefer) {
    const free = this.game.cats.filter((c) => c.free() && c.pos.y < 0.6);
    return free.find((c) => c.name === prefer) || pick(free) || null;
  }

  update(dt) {
    const g = this.game, W = this.W;
    // office: a cat asleep on the keyboard prints gibberish
    const kb = W.computer && W.computer.kbSpot.occupiedBy;
    this.kbT = kb && kb.poseName === 'sleep' ? this.kbT + dt : 0;
    if (this.kbT > 4 && !this.cur && W.printer) { this.kbT = -60; this.start('printer', kb); }
    if (this.cur) {
      this.cur.t += dt;
      if (this[this.cur.kind + 'Update'](this.cur, dt)) this.end();
      return;
    }
    this.t -= dt * (g.mode === 'endless' ? 1 + (g.difficulty - 1) * 0.6 : 1);
    if (this.t <= 0) {
      this.t = rand(45, 75);
      const k = pick(this.available());
      if (k) this.start(k);
    }
  }
  start(kind, who = null) {
    const ev = { kind, t: 0, who };
    this.cur = ev;
    if (this[kind + 'Start'](ev) === false) this.cur = null;
    else this.game.stats.events = (this.game.stats.events || 0) + 1;
  }
  end() {
    const ev = this.cur;
    this.cur = null;
    if (ev && ev.cleanup) ev.cleanup();
  }
  // cats call this when their event activity finishes on its own
  onDone(kind) { if (this.cur && this.cur.kind === kind) this.cur.done = true; }
  // E on the phone / printer
  interact(kind) {
    const ev = this.cur, g = this.game;
    if (!ev || ev.kind !== kind) return false;
    g.stats.handled++;
    if (kind === 'phone') { g.addScore(20, '📞 You answered the phone. Wrong number!'); g.audio.clunk(); g.achieve('phone'); }
    if (kind === 'printer') { g.addScore(20, '🖨️ Print job cancelled'); g.audio.clunk(); g.achieve('printer'); }
    this.end();
    return true;
  }
  prompt(kind) {
    const ev = this.cur;
    if (kind === 'phone') return ev && ev.kind === 'phone' ? 'Press <b>E</b> to answer the phone 📞' : 'The phone';
    if (kind === 'printer') return ev && ev.kind === 'printer' ? 'Press <b>E</b> to cancel the print job 🖨️' : 'The printer';
    return null;
  }
  // scale the room lights (storms)
  dim(k) {
    const L = this.W.lights;
    if (!L) return;
    L.hemi.intensity = L.hemiBase * k;
    L.sun.intensity = L.sunBase * k;
  }

  // ---------------- phone ----------------
  phoneStart(ev) {
    this.game.notify('📞 The phone is ringing! Answer it (<b>E</b>) before it spooks the cats');
    ev.next = 0;
    ev.cleanup = () => { this.W.phone.group.rotation.z = 0; };
  }
  phoneUpdate(ev, dt) {
    const g = this.game, P = this.W.phone;
    if ((ev.next -= dt) <= 0) { ev.next = 3; g.audio.ring(P.pos); }
    P.group.rotation.z = (ev.next > 2.1 ? Math.sin(ev.t * 70) * 0.025 : 0);
    if (ev.t > 9.5) {
      for (const c of g.cats) if (c.free()) c.scare();
      g.notify('📞 Nobody answered… the ringing spooked the cats!');
      return true;
    }
  }

  // ---------------- storm ----------------
  stormStart(ev) {
    const g = this.game;
    g.notify('⛈️ A thunderstorm! The cats are bolting for cover…');
    if (g.audio.ctx) g.audio.loop('rain', true);
    ev.bolts = [0.6, 6.5, 12];
    ev.cleanup = () => { this.dim(1); if (g.audio.ctx) g.audio.loop('rain', false); };
  }
  stormUpdate(ev, dt) {
    const g = this.game;
    if (g.audio.ctx) g.audio.loop('rain', true); // re-assert: pausing or muting silences every loop
    this.dim(Math.max(0.5, 1 - ev.t * 0.5));
    if (ev.bolts.length && ev.t >= ev.bolts[0]) {
      ev.bolts.shift();
      g.hud.flash('rgba(235,240,255,0.75)');
      this.dim(1.6);
      g.audio.thunder();
      for (const c of g.cats) if (c.free() || c.activity === 'flee') { c.fleeCooldown = 0; c.scare(); }
    }
    if (ev.t > 16) {
      g.notify('🌤️ The storm passed. Someone has the zoomies…');
      const c = this.freeCat();
      if (c) { c.step = null; c.queue = []; c.actZoomies(); }
      g.achieve('storm');
      return true;
    }
  }

  // ---------------- toilet paper ----------------
  tpStart(ev) {
    const c = this.freeCat('Noodle');
    if (!c) return false;
    ev.cat = c;
    c.actTP();
    this.game.notify(`🧻 ${c.name} is heading for the toilet roll! Clap to stop them`);
  }
  tpUpdate(ev) {
    if (ev.done) return true;
    if (ev.cat.activity !== 'tp') { this.game.stats.handled++; this.game.addScore(20, `🙌 You saved the toilet roll from ${ev.cat.name}`); return true; }
  }

  // ---------------- printer ----------------
  printerStart(ev) {
    const g = this.game;
    g.notify(ev.who ? `⌨️ ${ev.who.name} fell asleep on the keyboard… the printer is going! Cancel it (<b>E</b>)` : '🖨️ The printer is printing all by itself! Cancel it (<b>E</b>)');
    ev.next = 0.4; ev.sheets = 0;
  }
  printerUpdate(ev, dt) {
    const g = this.game, P = this.W.printer;
    if ((ev.next -= dt) <= 0) {
      ev.next = 0.6;
      g.audio.printer(P.pos);
      g.messes.spawnPaper(P.out.x, P.out.z, 1, 1.1);
      if (++ev.sheets >= 18) { g.notify('🖨️ The printer finally ran out of paper…'); return true; }
    }
  }

  // ---------------- bird at the window ----------------
  birdStart(ev) {
    const g = this.game, spot = pick(this.W.birdSpots);
    ev.spot = spot;
    const b = new THREE.Group(), body = pick(['#8a5a3a', '#4f7fd9', '#d9443c']), breast = pick(['#f2a65a', '#f5f2ea', '#f2c641']);
    at(sph(0.05, body), 0, 0.05, 0, b).scale.set(1, 0.9, 1.3);
    at(sph(0.035, breast), 0, 0.04, 0.035, b).scale.set(0.9, 1, 0.8);
    at(sph(0.035, body), 0, 0.1, 0.05, b);
    at(cone(0.012, 0.03, '#f2b134'), 0, 0.1, 0.09, b, PI / 2);
    for (const s of [-1, 1]) at(sph(0.006, '#111'), s * 0.022, 0.11, 0.075, b);
    at(box(0.04, 0.01, 0.07, body), 0, 0.06, -0.08, b, 0.3);
    ev.wings = [-1, 1].map((s) => at(box(0.012, 0.035, 0.07, body), s * 0.05, 0.06, 0, b));
    b.scale.setScalar(2.2);
    setFX(b);
    at(b, spot.pos.x, spot.pos.y, spot.pos.z, g.scene, 0, spot.face);
    ev.bird = b;
    ev.watchers = g.cats.filter((c) => c.free());
    for (const c of ev.watchers) c.actWatchBird(spot.watch);
    g.notify('🐦 A bird landed outside the window! The cats are losing their minds…');
    ev.cleanup = () => g.scene.remove(b);
  }
  birdUpdate(ev, dt) {
    const g = this.game, b = ev.bird;
    if (ev.t < 9) {
      b.position.y = ev.spot.pos.y + Math.abs(Math.sin(ev.t * 5)) * (Math.sin(ev.t * 0.9) > 0.6 ? 0.04 : 0);
      b.rotation.y = ev.spot.face + Math.sin(ev.t * 1.7) * 0.5;
      if (Math.floor(ev.t / 1.6) !== Math.floor((ev.t - dt) / 1.6)) g.audio.tweet(ev.spot.pos);
      return false;
    }
    // fly away
    const k = ev.t - 9;
    b.position.y += dt * 1.6; // flutters up and out of view
    b.scale.multiplyScalar(Math.exp(-dt * 0.8));
    ev.wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * Math.sin(ev.t * 40) * 0.9));
    if (k > 2) {
      const wound = ev.watchers.filter((c) => c.activity === 'bird');
      for (const c of wound) { c.step = null; c.queue = []; c.activity = 'idle'; }
      const c = pick(wound);
      if (c && Math.random() < 0.6 && c.actKnock(true)) g.notify(`😼 The bird flew off. ${c.name} is all wound up…`);
      else if (c) c.actZoomies();
      g.achieve('bird');
      return true;
    }
  }

  // ---------------- fishing ----------------
  fishingStart(ev) {
    const F = this.W.fishTank;
    if (F.perch.occupiedBy) return false;
    const c = this.freeCat('Scout');
    if (!c) return false;
    ev.cat = c;
    c.actFish(F.perch);
    this.game.notify(`🐟 ${c.name} is going fishing in the tank! Clap to shoo them off`);
  }
  fishingUpdate(ev) {
    if (ev.done) return true;
    if (ev.cat.activity !== 'fishing') {
      this.game.stats.handled++;
      this.game.addScore(20, `🙌 Fishing trip cancelled. The fish thank you`);
      this.game.achieve('fishing');
      if (this.W.fishTank.perch.occupiedBy === ev.cat) this.W.fishTank.perch.occupiedBy = null;
      return true;
    }
  }
}
