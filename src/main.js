import * as THREE from 'three';
import { LAYER_FX, rand, pick } from './gfx.js';
import { Guests } from './guests.js';
import { Events } from './events.js';
import { buildWorld } from './world.js';
import { LEVELS, levelById } from './levels/index.js';
import { pickObjectives, updateObjectives, finalizeObjectives, Achievements, upgradeLevel, photoKind, shiftStars, ACHIEVEMENTS } from './meta.js';
import { Gadgets } from './gadgets.js';
import { buildMenu } from './menu.js';
import { Save } from './save.js';
import { NavGrid } from './nav.js';
import { Cat, CAT_DEFS } from './cat.js';
import { Messes } from './messes.js';
import { Tools, REACH } from './tools.js';
import { Player } from './player.js';
import { HUD } from './hud.js';
import { Sfx } from './audio.js';
import { TouchControls, wantsTouch, touchText } from './touch.js';

// the guests' arrival: when things happen (s); where the cats wait and the camera shots come from the level (W.outro)
const OUTRO = { doorAt: 1.6, partyAt: 9.5, wideAt: 5.2, cardAt: 13 };
const clamp01 = (v) => Math.max(0, Math.min(1, v));
// boombox dance party: length (s), recharge (s), tempo (the cats' dance spots come from the level: W.partySpots)
const PARTY = { dur: 16, cd: 75, bpm: 120 };
const COMBO = { window: 4.5, kindGap: 0.9 }; // seconds to keep a combo alive; min gap between hits of the same kind
const PET_REACH = 1.9;
const CENTER = new THREE.Vector2(0, 0);
const _sphere = new THREE.Sphere(), _hit = new THREE.Vector3();

class Game {
  constructor() {
    const r = (this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }));
    // phones and tablets: fewer pixels and cheaper shadows (their screens are dense; the GPU isn't)
    const touchy = wantsTouch();
    r.setPixelRatio(Math.min(devicePixelRatio, touchy ? 1.5 : 2));
    r.setSize(innerWidth, innerHeight);
    r.shadowMap.enabled = true;
    r.shadowMap.type = touchy ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.1;
    r.outputColorSpace = THREE.SRGBColorSpace;
    r.autoClear = false;
    document.body.prepend(r.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#f6e7d0');
    this.camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.03, 40);
    this.camera.layers.enable(LAYER_FX);
    // viewmodel overlay scene (drawn after clearing depth, so tools never clip into walls)
    this.vmScene = new THREE.Scene();
    this.vmRoot = new THREE.Group();
    this.vmScene.add(this.vmRoot, new THREE.HemisphereLight('#fff3e0', '#8a7060', 2.0));
    const dl = new THREE.DirectionalLight('#ffffff', 1.4);
    dl.position.set(-1, 2, 1);
    this.vmScene.add(dl);

    // which level is loaded: ?level=… in the URL, else the last one picked (switching levels reloads the page)
    const Q = new URLSearchParams(location.search);
    this.levelId = levelById(Q.get('level') || Save.d.level).id;
    this.mode = Q.get('mode') === 'endless' ? 'endless' : 'shift';
    this.autoBrief = Q.get('go') === '1';
    this.world = buildWorld(this.scene, this.levelId);
    this.level = this.world.level;
    this.nav = new NavGrid(this.world.bounds, 0.15);
    for (const c of this.world.colliders) if (c.nav) this.nav.blockRect(c.minX - 0.14, c.maxX + 0.14, c.minZ - 0.14, c.maxZ + 0.14);
    this.nav.blockBorder(0.18);

    this.audio = new Sfx(this);
    this.stats = {};
    this.messes = new Messes(this);
    this.player = new Player(this);
    this.tools = new Tools(this, this.vmRoot);
    this.hud = new HUD(this);
    this.touchCtl = new TouchControls(this);
    // endless mode lets you pick any three cats you've met; otherwise it's the level's lineup
    const pickCats = (Q.get('cats') || '').split(',').filter((n) => CAT_DEFS.some((d) => d.name === n));
    const names = this.mode === 'endless' && pickCats.length === 3 ? pickCats : this.level.cats;
    this.cats = names.map((n) => new Cat(this, CAT_DEFS.find((d) => d.name === n)));
    for (const n of names) if (!Save.d.metCats.includes(n)) Save.d.metCats.push(n);
    Save.commit();
    this.guests = new Guests(this);
    this.events = new Events(this);
    this.gadgets = new Gadgets(this);
    this.ach = new Achievements(this);
    this.raycaster = new THREE.Raycaster();
    this.raycaster.far = REACH;

    this.state = 'menu';
    this.lmb = false;
    this.noLock = false;
    this.aim = { kind: null };
    this.bindInput();
    this.reset();
    if (this.autoBrief) this.showBriefing(); else this.showMenu();
    addEventListener('resize', () => {
      this.camera.aspect = innerWidth / innerHeight;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(innerWidth, innerHeight);
    });
    this.clock = new THREE.Clock();
    this.renderer.setAnimationLoop(() => this.frame());
    this.installDebug();
  }

  reset() {
    this.score = 0; this.elapsed = 0; this.timeLeft = this.level.shift; this.difficulty = this.level.difficulty; this.meter = 0;
    this.clapCd = 0; this.warned = false; this.wave = 1;
    this.stats = { fur: 0, poop: 0, shards: 0, spills: 0, saves: 0, broken: 0, cuddles: 0, meals: 0, revenge: 0, spotless: 0,
      fills: 0, parties: 0, ouch: 0, outside: 0, handled: 0, photos: 0, bestMult: 1, gifts: 0, events: 0 };
    this.petted = new Set();
    this.combo = { n: 0, t: 0, mult: 1, last: {} };
    this.comboWindow = COMBO.window;
    this.world.bowl.setLevel(0.34); // one meal left
    this.world.bowl.busyBy = null;
    for (const s of this.world.napSpots) s.occupiedBy = null;
    this.petting = null; this.petAcc = 0; this.cheerAt = {}; this.purrWho = null;
    if (this.party && this.party.active) this.audio.music(false);
    this.party = { active: false, t: 0, beat: 0, dur: PARTY.dur, cd: 0, noteBeat: 0 };
    this.outro = null;
    if (this.guests) this.guests.reset();
    if (this.events) this.events.reset();
    this.world.door.rotation.y = 0;
    this.hud.el.overlay.classList.remove('side');
    for (const h of this.hearts || []) this.scene.remove(h.sprite);
    this.hearts = [];
    this.messes.reset();
    this.player.reset();
    this.tools.reset();
    this.applyUpgrades();
    this.gadgets.reset();
    this.cats.forEach((c) => c.reset());
    // the place is already a bit of a mess when you get home
    this.messes.spawnPoop(this.world.litter.randomSpot(), true);
    // the plant shelf starts full; 7 other random spots start with something on them
    // cabinet latches: two spots stay empty all shift
    for (const s of this.world.slots) s.disabled = false;
    if (upgradeLevel('latches')) this.world.slots.filter((s) => s.plants !== 'only').sort(() => Math.random() - 0.5).slice(0, 2).forEach((s) => (s.disabled = true));
    const slots = this.world.slots.filter((s) => s.plants !== 'only' && !s.disabled).sort(() => Math.random() - 0.5);
    this.world.slots.filter((s) => s.plants === 'only').forEach((s) => this.messes.spawnItem(s));
    slots.slice(0, 7).forEach((s) => this.messes.spawnItem(s));
    if (this.world.startMess) this.world.startMess(this);
    this.hud.el.feed.innerHTML = '';
    this.objectives = this.mode === 'shift' ? pickObjectives(this) : [];
  }
  // shop upgrades take effect at the start of every shift
  applyUpgrades() {
    const T = this.tools.list;
    T[0].cap = Math.round(40 * (1 + 0.5 * upgradeLevel('roller')));
    T[1].cap = 3 + 2 * upgradeLevel('scoop');
    T[2].sweepR = 0.6 * (1 + 0.3 * upgradeLevel('broom'));
    this.player.speedMul = 1 + 0.12 * upgradeLevel('shoes');
    this.partyCd = upgradeLevel('batteries') ? 45 : PARTY.cd;
  }

  // ---------------- combos ----------------
  // every distinct cleaning action within COMBO.window of the last keeps the combo going; every 3 hits adds ×0.5
  comboHit(kind) {
    const C = this.combo, now = this.elapsed;
    if (now - (C.last[kind] ?? -9) < COMBO.kindGap) { C.t = COMBO.window; return; }
    C.last[kind] = now;
    C.n++; C.t = COMBO.window;
    const m = Math.min(4, 1 + Math.floor(C.n / 3) * 0.5);
    if (m > C.mult) {
      C.mult = m;
      this.hud.comboPop();
      if (m >= 2) this.audio.ding();
      this.stats.bestMult = Math.max(this.stats.bestMult, m);
      if (m >= 4) this.achieve('combo4');
    }
  }
  // score for a cleaning action, multiplied by the combo
  cleanScore(n, msg, kind = 'clean') {
    this.comboHit(kind);
    const pts = Math.round(n * this.combo.mult);
    this.addScore(pts, msg && this.combo.mult > 1 ? `${msg} <i>(×${this.combo.mult})</i>` : msg);
  }

  // ---------------- photos (F) ----------------
  takePhoto() {
    const c = this.aim.cat;
    this.audio.shutter && this.audio.shutter();
    // grab a small thumbnail of exactly what's on screen
    this.render();
    const src = this.renderer.domElement, cv = document.createElement('canvas');
    cv.width = 240; cv.height = 150;
    const sw = src.width, sh = src.height, ar = 240 / 150;
    const cw = Math.min(sw, sh * ar * 0.75), ch = cw / ar;
    cv.getContext('2d').drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, 240, 150);
    const img = cv.toDataURL('image/jpeg', 0.72);
    this.hud.shutter(img);
    if (!c || this.aim.catDist > 7) return this.hud.toast('📸 Snap! (point at a cat to collect photos)');
    const [kind, what] = photoKind(c);
    const id = `${c.name}:${kind}`;
    this.stats.photos++;
    Save.d.totals.photos++;
    this.achieve('photo1');
    if (kind === 'special') this.achieve('photoNap');
    if (Save.d.photos[id]) { Save.d.photos[id].img = img; Save.commit(); return this.notify(`📸 ${c.name} ${what}. (Already in your album: photo updated)`); }
    Save.d.photos[id] = { cat: c.name, kind, what, img, level: this.levelId, at: Date.now() };
    Save.commit();
    this.addScore(15, `📸 New album photo: ${c.name} ${what}!`);
    if (Object.keys(Save.d.photos).length >= 15) this.achieve('photo15');
  }

  start() {
    this.audio.init();
    this.reset();
    this.state = 'playing';
    this.hud.overlay('');
    this.lock();
    if (this.touch) this.goFullscreen();
    if (this.mode === 'endless') this.notify(`♾️ Endless mode: keep ${this.level.name} under control as long as you can!`);
    else this.notify(`🏠 You're home. Guests arrive in ${Math.round(this.level.shift / 60)} minutes. Clean up after the cats!`);
  }
  // phones: hide the browser bars and prefer landscape (Android; iOS Safari ignores both, which is fine)
  goFullscreen() {
    const d = document.documentElement;
    if (document.fullscreenElement || !d.requestFullscreen) return;
    try {
      d.requestFullscreen({ navigationUI: 'hide' })
        .then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {}))
        .catch(() => {});
    } catch (e) { /* not allowed here */ }
  }
  get touch() { return !!(this.touchCtl && this.touchCtl.on); }
  lock() {
    if (this.noLock || this.touch) return;
    const el = this.renderer.domElement;
    try { const p = el.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* ignore */ }
  }
  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.lmb = false;
    this.audio.silenceLoops();
    this.hud.overlay(`<h1>Paused</h1><p>The cats are not paused in spirit.</p><button id="resume">Resume</button>
      <p class="pause-row"><button id="sound" class="small">${this.audio.muted ? '🔇 Sound off' : '🔊 Sound on'}</button> <button id="quit" class="small">Quit to menu</button></p>`);
    document.getElementById('resume').onclick = () => this.resume();
    document.getElementById('sound').onclick = (e) => { this.audio.muted = !this.audio.muted; this.audio.silenceLoops(); e.target.textContent = this.audio.muted ? '🔇 Sound off' : '🔊 Sound on'; };
    document.getElementById('quit').onclick = () => this.quitToMenu();
  }
  // abandon the shift (nothing is saved) and go back to the main menu
  quitToMenu() {
    if (this.party.active) { this.party.active = false; this.audio.music(false); }
    this.events.reset();
    this.audio.silenceLoops();
    this.lmb = false;
    this.state = 'menu';
    this.showMenu();
  }
  resume() {
    this.state = 'playing';
    this.hud.overlay('');
    this.lock();
  }

  // Shift over. Win: the guests arrive (doorbell, door opens, they walk in, dance party), then the grade card
  // slides in beside the party. Lose (or Endless): straight to the card. Either way: stars, unlocks, best results.
  end(won) {
    if (this.party.active) { this.party.active = false; this.audio.music(false); }
    this.events.reset();
    this.lmb = false;
    this.audio.silenceLoops();
    if (document.pointerLockElement) document.exitPointerLock();
    const m = Math.round(this.meter);
    const grade = !won ? 'F' : m < 10 ? 'S' : m < 25 ? 'A' : m < 45 ? 'B' : m < 70 ? 'C' : 'D';
    this.finalGrade = { won, grade, m };
    this.saveProgress(won, grade);
    if (won) return this.startOutro(grade);
    this.state = 'over';
    this.showCard();
  }
  saveProgress(won, grade) {
    const D = Save.d, T = D.totals, s = this.stats, R = { newLevel: null, best: false };
    if (this.mode === 'endless') {
      const prev = D.endless[this.levelId] || 0;
      R.best = this.elapsed > prev;
      if (R.best) D.endless[this.levelId] = this.elapsed;
      R.prevBest = prev;
      R.stars = { fromTime: Math.floor(this.elapsed / 10), fromScore: Math.floor(this.score / 40) };
      R.stars.total = R.stars.fromTime + R.stars.fromScore;
    } else {
      R.objectives = finalizeObjectives(this, won);
      R.stars = shiftStars(this, grade, R.objectives);
      const ORDER = 'SABCDF', prev = D.best[this.levelId];
      if (!prev || ORDER.indexOf(grade) < ORDER.indexOf(prev.grade) || (grade === prev.grade && this.score > prev.score)) { D.best[this.levelId] = { grade, score: this.score }; R.best = !!prev; }
      const next = LEVELS[LEVELS.indexOf(this.level) + 1];
      if (won && next && !D.unlocked.includes(next.id)) { D.unlocked.push(next.id); R.newLevel = next; }
    }
    D.stars += R.stars.total;
    T.stars = (T.stars || 0) + R.stars.total;
    T.shifts++; if (won) T.wins++;
    T.poop += s.poop; T.fur += s.fur; T.saves += s.saves;
    Save.commit();
    this.result = R;
    // end-of-shift achievements
    if (won) this.achieve('firstWin');
    if (grade === 'S') this.achieve('gradeS');
    if (won && s.ouch === 0) this.achieve('untouched');
    if (s.spotless >= 3) this.achieve('spotless3');
    if (T.saves >= 10) this.achieve('saves10');
    if (T.stars >= 500) this.achieve('stars500');
    if (D.metCats.length >= CAT_DEFS.length) this.achieve('meetAll');
    if (LEVELS.every((l) => D.best[l.id] && D.best[l.id].grade !== 'F')) this.achieve('allLevels');
    if (LEVELS.every((l) => D.best[l.id] && 'SA'.includes(D.best[l.id].grade))) this.achieve('gradeA4');
  }
  showCard() {
    const { won, grade, m } = this.finalGrade, R = this.result || { stars: { total: 0 } };
    const s = this.stats, endless = this.mode === 'endless';
    const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    const msg = endless ? (R.best ? '🏆 New personal best!' : `Your best here: ${clock(R.prevBest || 0)}`)
      : !won ? 'The mess got out of hand. The cats won.'
      : { S: 'Spotless! The guests think you don\'t even have cats.', A: 'Nice and tidy. Only a little fur on the couch.', B: 'Presentable, if nobody looks too closely.', C: 'The guests are politely ignoring the smell.', D: 'Well... the cats are cute, at least.' }[grade];
    const st = R.stars;
    const reward = endless ? `⭐ <b>+${st.total}</b> stars <small>(survival ${st.fromTime}, score ${st.fromScore})</small>`
      : `⭐ <b>+${st.total}</b> stars <small>(score ${st.fromScore}, grade ${st.gradeBonus}, bonus goals ${st.objectives})</small>`;
    const goals = endless ? '' : `<div class="goal-result">${this.objectives.map((o) => `<div>${o.state === 'done' ? '✅' : '❌'} ${this.touch ? touchText(o.text) : o.text}</div>`).join('')}</div>`;
    const next = LEVELS[LEVELS.indexOf(this.level) + 1];
    const canNext = !endless && won && next && Save.d.unlocked.includes(next.id);
    this.hud.el.overlay.classList.toggle('side', !!this.outro);
    // ec-buttons come last on big screens; short screens (phones) move them up under the result so there's no scrolling
    this.hud.overlay(`<div class="endcard"><div class="ec-head">
      ${endless ? `<div class="grade gA">♾️</div>` : `<div class="grade g${grade}">${grade}</div>`}
      <h1>${endless ? `You lasted ${clock(this.elapsed)}` : won ? 'The guests have arrived!' : 'Total cat-astrophe'}</h1>
      <p>${msg}</p>
      <div class="reward">${reward}<br>You have <b>${Save.d.stars}</b> ⭐ to spend in the shop</div>
      ${R.newLevel ? `<p>🔓 <b>New level unlocked: ${R.newLevel.icon} ${R.newLevel.name}</b></p>` : ''}
      </div><div class="ec-details">
      ${goals}
      <table>
        <tr><td>Score</td><td><b>${this.score}</b></td></tr>
        <tr><td>${endless ? 'Waves survived' : 'Final mess'}</td><td>${endless ? this.wave : m + '%'}</td></tr>
        <tr><td>Fur rolled up</td><td>${s.fur} tufts</td></tr>
        <tr><td>Poop & hairballs disposed</td><td>${s.poop}</td></tr>
        <tr><td>Shards &amp; debris disposed</td><td>${s.shards} (${s.broken} ${s.broken === 1 ? 'thing' : 'things'} broken)</td></tr>
        <tr><td>Spills &amp; stains</td><td>${s.spills}</td></tr>
        <tr><td>Knock-offs prevented</td><td>${s.saves}</td></tr>
        <tr><td>Best combo</td><td>×${s.bestMult}</td></tr>
        <tr><td>Cat cuddles</td><td>${s.cuddles.toFixed(0)}s</td></tr>
        <tr><td>✨ Spotless moments</td><td>${s.spotless}</td></tr>
      </table></div>
      <div class="ec-buttons">${canNext ? `<button id="next">Next: ${next.icon} ${next.name} ▶</button> ` : ''}<button id="again">Play again</button> <button id="tomenu">Menu</button></div></div>`);
    document.getElementById('again').onclick = () => this.start();
    document.getElementById('tomenu').onclick = () => { this.resetOutroScene(); this.state = 'menu'; this.showMenu(); };
    if (canNext) document.getElementById('next').onclick = () => this.goLevel(next.id);
  }
  // leaving the end screen for the menu: stop the party and send the guests home
  resetOutroScene() {
    if (this.party.active) { this.party.active = false; this.audio.music(false); }
    this.outro = null;
    this.guests.reset();
    this.hud.el.overlay.classList.remove('side');
  }
  // switch level/mode. Each level is its own scene, so a different one means a page reload (with a briefing card)
  goLevel(id, mode = 'shift', cats = null) {
    const same = id === this.levelId && mode === this.mode && (!cats || cats.join(',') === this.cats.map((c) => c.name).join(','));
    Save.d.level = id; Save.commit();
    if (same) return this.start();
    location.search = `?level=${id}&mode=${mode}${cats ? '&cats=' + cats.join(',') : ''}&go=1`;
  }

  // ---------------- the guests arrive ----------------
  startOutro(grade) {
    this.state = 'outro';
    this.outro = { t: 0, grade, card: false, doorOpen: false, partyOn: false };
    this.hud.el.hud.style.visibility = 'hidden';
    this.hud.overlay('');
    this.hud.el.hud.style.visibility = 'hidden';
    this.audio.doorbell();
    this.hud.cheer('🔔 Ding-dong!', 'The guests are here!', ['🔔', '🎉', '🐾', '✨']);
    const greet = this.world.outro.greet;
    for (const c of this.cats) c.greet(greet[this.cats.indexOf(c) % greet.length]);
    this.guests.enter(grade);
    this.guests.list.forEach((q) => (q.wait += OUTRO.doorAt + 0.5));
    this.camFrom = this.camera.position.clone();
    this.camLookFrom = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion).multiplyScalar(2).add(this.camera.position);
    this.camLook = this.camLookFrom.clone();
    const skip = () => { if (this.outro && !this.outro.card) this.outro.t = Math.max(this.outro.t, OUTRO.cardAt); };
    this.skipOutro = skip;
  }
  updateOutro(dt) {
    const O = this.outro;
    if (!O) return;
    O.t += dt;
    // the door swings open, and closes again behind the last guest
    const door = this.world.door, open = O.t > OUTRO.doorAt && O.t < OUTRO.doorAt + 4.2;
    if (open && !O.doorOpen) { O.doorOpen = true; this.audio.creak(); }
    door.rotation.y += ((open ? 1.75 : 0) - door.rotation.y) * (1 - Math.exp(-(open ? 3 : 2.2) * dt));
    // the first guest to reach the dance floor presses play
    if (!O.partyOn && (O.t > OUTRO.partyAt || this.guests.list.every((q) => q.state === 'arrive'))) {
      O.partyOn = true;
      Object.assign(this.party, { active: true, t: 0, beat: 0, cd: 0, noteBeat: 0, joined: new Set(), dur: 1e9 });
      this.audio.music(true);
      this.guests.woo();
      this.hud.cheer('🎶 Party time! 🎶', 'The cats and the guests hit the dance floor', ['🎵', '🎶', '🪩', '🐾']);
      for (const c of this.cats) this.joinParty(c);
    }
    if (O.partyOn) this.updateParty(dt);
    // camera: watch the door, then pull back to a wide shot of the dance floor, drifting gently
    const C = this.world.outro.cam, k = clamp01((O.t - 0.2) / 1.4), k2 = clamp01((O.t - OUTRO.wideAt) / 2.5);
    const e = k * k * (3 - 2 * k), e2 = k2 * k2 * (3 - 2 * k2);
    const pos = this.camFrom.clone().lerp(C.door.pos, e).lerp(C.wide.pos, e2);
    const look = this.camLookFrom.clone().lerp(C.door.look, e).lerp(C.wide.look, e2);
    if (O.t > OUTRO.wideAt + 2.5) { const d = O.t * 0.12; pos.x += Math.sin(d) * 0.35; pos.z += (Math.cos(d) - 1) * 0.2; }
    // follow the guests as they come in
    if (e2 < 1 && O.t > OUTRO.doorAt + 0.8) {
      const vis = this.guests.list.filter((q) => q.root.visible);
      if (vis.length) {
        const avg = vis.reduce((a, q) => a.add(q.pos), new THREE.Vector3()).multiplyScalar(1 / vis.length);
        look.lerp(new THREE.Vector3(avg.x, 1.2, avg.z), 0.6 * (1 - e2));
      }
    }
    this.camLook.lerp(look, 1 - Math.exp(-5 * dt));
    this.camera.position.copy(pos);
    this.camera.lookAt(this.camLook);
    this.player.pos.set(pos.x, 0, pos.z); // cats and guests perform for the camera
    for (const c of this.cats) c.update(dt);
    this.separate();
    this.guests.update(dt, this.party.beat, this.party.active);
    this.updateHearts(dt);
    this.messes.update(dt);
    if (!O.card && O.t >= OUTRO.cardAt) { O.card = true; this.showCard(); }
  }

  showMenu() { this.menuTab = 'home'; buildMenu(this); }
  // shown after switching level (the page reloaded): a click here also unlocks audio + pointer lock
  showBriefing() {
    const L = this.level, endless = this.mode === 'endless';
    this.hud.overlay(`
      <div class="big" style="font-size:54px">${L.icon}</div>
      <h1>${endless ? '♾️ Endless · ' : `Level ${L.n} · `}${L.name}</h1>
      <p>${L.blurb}</p>
      <div class="dots" style="justify-content:center">${this.cats.map((c) => `<span><i style="background:${c.def.base}"></i>${c.name} ${c.def.title}</span>`).join('')}</div>
      <p><small>${endless ? 'No timer: the cats get wilder every minute. How long can you last?' : `Guests arrive in ${Math.round(L.shift / 60)} minutes. Keep the mess under 100%!`}</small></p>
      <button id="go">${endless ? 'Start endless' : 'Start shift'}</button> <button id="back">Menu</button>`);
    document.getElementById('go').onclick = () => this.start();
    document.getElementById('back').onclick = () => this.showMenu();
  }

  bindInput() {
    const P = this.player;
    addEventListener('mousemove', (e) => {
      if (this.state === 'playing' && document.pointerLockElement) P.look(e.movementX, e.movementY);
    });
    this.renderer.domElement.addEventListener('mousedown', (e) => {
      if (this.state === 'outro' && this.skipOutro) this.skipOutro();
      if (this.state !== 'playing') return;
      if (!document.pointerLockElement && !this.noLock) { this.lock(); return; }
      if (e.button === 0) { this.lmb = true; if (!this.petting) this.tools.current.onDown(this.aim); }
      if (e.button === 2) this.clap();
    });
    this.renderer.domElement.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && this.state === 'outro' && this.skipOutro) this.skipOutro(); });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.lmb = false; });
    addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('keydown', (e) => {
      P.keys[e.code] = true;
      if (this.state === 'outro' && ['Space', 'Enter', 'Escape'].includes(e.code) && this.skipOutro) this.skipOutro();
      if (this.state !== 'playing') return;
      if (e.code.startsWith('Digit')) this.tools.select(+e.code.slice(5) - 1);
      if (e.code === 'KeyR') this.tools.current.onReload();
      if (e.code === 'KeyF' && !e.repeat) this.takePhoto();
      if (e.code === 'KeyT' && !e.repeat) this.gadgets.giveTreat();
      if (e.code === 'KeyE' && !e.repeat) this.interact();
      if (e.code === 'KeyM') { this.audio.muted = !this.audio.muted; this.audio.silenceLoops(); this.hud.toast(this.audio.muted ? 'Muted' : 'Sound on'); }
    });
    addEventListener('keyup', (e) => (P.keys[e.code] = false));
    addEventListener('blur', () => { P.keys = {}; this.lmb = false; });
    addEventListener('wheel', (e) => {
      if (this.state !== 'playing') return;
      const n = this.tools.list.length;
      this.tools.select((this.tools.idx + (e.deltaY > 0 ? 1 : -1) + n) % n);
    });
    document.addEventListener('pointerlockchange', () => {
      if (!document.pointerLockElement && this.state === 'playing' && !this.noLock && !this.touch) this.pause();
    });
    // switching apps / tabs (phones never lose pointer lock, they just go to the background)
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.state === 'playing') this.pause();
    });
  }

  clap() {
    if (this.clapCd > 0) return;
    this.clapCd = 0.7;
    this.audio.clap();
    this.tools.clap();
    const p = this.player.pos, fx = -Math.sin(this.player.yaw), fz = -Math.cos(this.player.yaw);
    for (const c of this.cats) {
      const dx = c.pos.x - p.x, dz = c.pos.z - p.z, d = Math.hypot(dx, dz);
      if (d > 4.5) continue;
      if (d < 1.6 || (dx * fx + dz * fz) / (d || 1) > 0.55) {
        const saved = c.scare();
        if (saved && saved.item) {
          this.stats.saves++;
          this.addScore(50, `🙌 Saved the ${saved.item.type.name}! ${c.name} bolted`);
        }
      }
    }
  }

  computeAim() {
    const rc = this.raycaster;
    this.camera.updateMatrixWorld();
    rc.setFromCamera(CENTER, this.camera);
    const hits = rc.intersectObjects(this.scene.children, true);
    const aim = { kind: null, point: null, floor: null, poop: null, surface: null, cat: null, catDist: 0 };
    const h = hits[0];
    const ch = this.catUnderCrosshair(h ? h.distance : REACH);
    if (ch) { aim.cat = ch.cat; aim.catDist = ch.dist; }
    if (!h) return aim;
    let o = h.object, ud = null;
    while (o) { if (o.userData.kind) { ud = o.userData; break; } o = o.parent; }
    aim.kind = ud ? ud.kind : 'solid';
    aim.point = h.point;
    if (aim.kind === 'poop') aim.poop = ud.poop;
    if (aim.kind === 'fur') aim.surface = ud.surface;
    if (aim.kind === 'floor') aim.floor = h.point;
    if (aim.kind === 'floor' || aim.kind === 'litter') aim.poop = aim.poop || this.messes.poopNear(h.point, 0.15);
    if (aim.kind === 'trash') aim.trash = ud.can;
    return aim;
  }
  // cats aren't raycastable meshes; test the ray against a sphere around each cat's body
  catUnderCrosshair(worldDist) {
    let best = null, bd = Infinity;
    for (const c of this.cats) {
      _sphere.center.copy(c.backPoint(0)); _sphere.center.y -= 0.06 * c.def.scale;
      _sphere.radius = 0.2 * c.def.scale;
      if (!this.raycaster.ray.intersectSphere(_sphere, _hit)) continue;
      const d = _hit.distanceTo(this.raycaster.ray.origin);
      if (d < bd && d < worldDist + 0.25) { bd = d; best = c; }
    }
    return best ? { cat: best, dist: bd } : null;
  }

  promptFor(aim) {
    const c = this.petting || aim.cat;
    if (c && !this.tools.current.busy) {
      const ok = c.canPet();
      if (ok === 'privacy') return `Give ${c.name} some privacy 😾`;
      if (c.demand === 'food' && !this.petting) return `${c.name} is hungry! Fill the 🍽️ food bowl`;
      if (c.demand === 'attention' && !this.petting && ok === true)
        return aim.catDist <= PET_REACH ? `${c.name} wants attention! Hold <b>E</b> to pet 💕` : `${c.name} wants attention! Get closer`;
      if (ok === true && this.petting === c) return c.calmT >= 38 ? `${c.name} is blissed out 😻` : `Petting ${c.name}… 💕`;
      if (ok === true) return aim.catDist <= PET_REACH ? `Hold <b>E</b> to pet ${c.name} 💕` : `Get closer to pet ${c.name}`;
    }
    if (aim.kind === 'phone' || aim.kind === 'printer') return this.events.prompt(aim.kind);
    if (aim.kind === 'boombox') {
      const P = this.party;
      if (P.active) return '🎶 Dance party! 🎶';
      if (P.cd > 0) return `📼 Rewinding the tape… ${Math.ceil(P.cd)}s`;
      return 'Press <b>E</b> to start a 🎶 <b>dance party</b> (the cats can\'t resist)';
    }
    if (aim.kind === 'bowl') {
      const B = this.world.bowl;
      return B.level > 0.95 ? 'The food bowl is full' : `Press <b>E</b> to fill the food bowl (${Math.round(B.level * 100)}%)`;
    }
    return this.tools.current.prompt(aim);
  }
  // E (or the touch ✋ button): the one-shot interactions. Petting is "hold E" and handled in updatePetting
  interact() {
    const a = this.aim;
    if (a.kind === 'bowl' && !a.cat) this.fillBowl();
    if (a.kind === 'boombox' && !a.cat) this.startParty();
    if (a.kind === 'phone' || a.kind === 'printer') this.events.interact(a.kind);
  }
  // what E / ✋ would do right now (labels the touch button); on = it would actually do something
  contextAction() {
    const a = this.aim, c = this.petting || a.cat, P = this.party, ev = this.events.cur;
    if (this.petting) return { icon: '💕', label: 'Petting…', on: true };
    if (c && !this.tools.current.busy && c.canPet() === true && a.catDist <= PET_REACH) return { icon: '🤚', label: `Pet ${c.name}`, on: true };
    if (a.kind === 'bowl' && !a.cat) return { icon: '🍽️', label: 'Fill bowl', on: this.world.bowl.level <= 0.95 };
    if (a.kind === 'boombox' && !a.cat) return { icon: '🎶', label: P.active ? 'Party on!' : P.cd > 0 ? `${Math.ceil(P.cd)}s` : 'Party!', on: !P.active && P.cd <= 0 };
    if (a.kind === 'phone' && ev && ev.kind === 'phone') return { icon: '📞', label: 'Answer', on: true };
    if (a.kind === 'printer' && ev && ev.kind === 'printer') return { icon: '🖨️', label: 'Cancel', on: true };
    return null;
  }
  fillBowl() {
    const B = this.world.bowl;
    if (B.level > 0.95) return this.hud.toast('The bowl is already full');
    const wasLow = B.level < 0.35;
    B.setLevel(1);
    this.audio.kibble();
    this.stats.fills++;
    if (wasLow) this.addScore(10, '🍽️ Filled the food bowl');
    else this.hud.toast('Topped up the food bowl');
  }

  // laser pointer: cats near a dot on the floor may pounce on it
  updateLaser(dt) {
    const L = this.laser;
    if (!L || !L.active || !L.floor) return;
    for (const c of this.cats) {
      if (!c.canLure()) continue;
      const d = Math.hypot(c.pos.x - L.pos.x, c.pos.z - L.pos.z);
      if (d > 6.5 || Math.random() > dt * 3 * c.def.needs.laserLove) continue;
      const saved = c.lure();
      if (saved && saved.item) {
        this.stats.saves++;
        this.addScore(50, `🔴 ${c.name} chased the laser. The ${saved.item.type.name} is safe!`);
      }
    }
  }

  // cats don't walk through each other or through you (they step aside, staying on walkable floor)
  separate() {
    const P = this.player.pos, onFloor = (c) => c.pos.y < 0.03 && !(c.step && c.step.jump);
    const nudge = (c, x, z) => { if (this.nav.freeAt(c.pos.x + x, c.pos.z + z)) { c.pos.x += x; c.pos.z += z; } };
    for (const c of this.cats) {
      if (!onFloor(c) || c.pettedT > 0) continue;
      const dx = c.pos.x - P.x, dz = c.pos.z - P.z, d = Math.hypot(dx, dz), m = this.player.radius + 0.14 * c.def.scale;
      if (d < m && d > 1e-4) nudge(c, (dx / d) * (m - d), (dz / d) * (m - d));
    }
    for (let i = 0; i < this.cats.length; i++) for (let j = i + 1; j < this.cats.length; j++) {
      const a = this.cats[i], b = this.cats[j];
      if (!onFloor(a) || !onFloor(b)) continue;
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z, d = Math.hypot(dx, dz), m = 0.17 * (a.def.scale + b.def.scale);
      if (d >= m || d < 1e-4) continue;
      const k = (m - d) / d / 2;
      if (a.pettedT <= 0) nudge(a, -dx * k, -dz * k);
      if (b.pettedT <= 0) nudge(b, dx * k, dz * k);
    }
  }

  // ❤️ / 🍽️ thought bubbles over cats that want something
  updateBubbles(dt) {
    if (!this.bubbleTex) {
      const mk = (emoji) => {
        const cv = document.createElement('canvas'); cv.width = cv.height = 96;
        const g = cv.getContext('2d');
        g.fillStyle = 'rgba(255,250,240,0.95)';
        g.beginPath(); g.arc(48, 42, 36, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.moveTo(38, 72); g.lineTo(48, 92); g.lineTo(58, 72); g.fill();
        g.font = '44px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillText(emoji, 48, 44);
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
        return t;
      };
      this.bubbleTex = { food: mk('🐟'), attention: mk('💕') };
    }
    for (const c of this.cats) {
      if (!c.bubble) {
        c.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
        c.bubble.renderOrder = 10;
        c.bubble.layers.set(LAYER_FX);
        this.scene.add(c.bubble);
      }
      const b = c.bubble;
      b.visible = !!c.demand;
      if (!b.visible) continue;
      b.material.map = this.bubbleTex[c.demand];
      const urgent = c.patience < 0.35;
      const h = c.headCenter();
      b.position.set(h.x, h.y + 0.22 + Math.sin(c.time * 4) * 0.015, h.z);
      b.scale.setScalar(0.16 * (urgent ? 1 + Math.abs(Math.sin(c.time * 9)) * 0.18 : 1));
      b.material.color.set(urgent ? '#ffb0a0' : '#ffffff');
    }
  }
  onPetSave(cat, slot) {
    this.stats.saves++;
    this.addScore(50, `🙌 Distracted ${cat.name} with pets. The ${slot.item ? slot.item.type.name : 'dish'} is safe!`);
  }
  updatePetting(dt) {
    const a = this.aim, held = this.player.keys.KeyE, P = this.player;
    let c = held && a.cat && a.catDist <= PET_REACH && a.cat.canPet() === true ? a.cat : null;
    // keep petting the same cat while E is held, as long as it's still roughly in front of you and in reach
    // (crouching down to reach it moves the crosshair, which shouldn't break the cuddle)
    const prev = this.petting;
    if (!c && held && prev && prev.canPet() === true) {
      const b = prev.backPoint(0), dx = b.x - P.pos.x, dz = b.z - P.pos.z, d = Math.hypot(dx, dz);
      const facing = (dx * -Math.sin(P.yaw) + dz * -Math.cos(P.yaw)) / (d || 1);
      if (d < 1.9 && facing > 0.6) c = prev;
    }
    if (this.tools.current.busy) c = null;
    this.petting = c;
    this.player.crouchTarget = this.tools.crouch || 0;
    this.player.anchor = this.player.crouchTarget && this.aim.point ? this.aim.point.clone() : null;
    if (c) {
      c.pet(dt);
      if (!this.petted.has(c)) { this.petted.add(c); if (this.petted.size === this.cats.length) this.achieve('cuddles'); }
      this.stats.cuddles += dt;
      // crouch down to reach cats on the floor
      const back = c.backPoint(0);
      if (back.y < 0.45) { this.player.crouchTarget = 1.05; this.player.anchor = back; } // floor cats only: on furniture you'd end up below its head
      if (c.calmT < 38) { this.petAcc += dt; while (this.petAcc >= 0.5) { this.petAcc -= 0.5; this.score += 2; } }
      this.heartT = (this.heartT || 0) - dt;
      if (this.heartT <= 0) { this.heartT = 0.45; this.spawnHeart(back); }
    }
    // a happy trill when a cuddle starts (not every time you re-grab the same cat)
    if (c && c !== prev && this.elapsed - (c.trillAt ?? -99) > 6) { c.trillAt = this.elapsed; c.say('mrrp'); }
    this.updatePurr(c, dt);
  }
  // the petted cat purrs (swelling up as the cuddle goes on); otherwise a sleeping cat right next to you purrs softly
  updatePurr(c, dt) {
    let who = null;
    if (c) {
      this.purrT = c === this.purrWho ? (this.purrT || 0) + dt : 0;
      this.purrWho = c;
      who = { vox: c.def.vox, k: Math.min(1, 0.55 + this.purrT * 0.15) };
    } else {
      this.purrWho = null;
      let best = 1.4;
      for (const cat of this.cats) {
        if (cat.poseName !== 'sleep' && cat.poseName !== 'loaf') continue;
        const d = Math.hypot(cat.pos.x - this.player.pos.x, cat.pos.z - this.player.pos.z);
        if (d < best) { best = d; who = { vox: cat.def.vox, k: 0.35 * (1 - d / 1.4) + 0.05 }; }
      }
    }
    this.audio.purr(who, dt);
  }
  spawnHeart(p) {
    if (!this.heartTex) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const g = cv.getContext('2d');
      g.fillStyle = '#ff6b8b';
      g.beginPath(); g.moveTo(32, 56); g.bezierCurveTo(-8, 28, 14, 0, 32, 18); g.bezierCurveTo(50, 0, 72, 28, 32, 56); g.fill();
      this.heartTex = new THREE.CanvasTexture(cv);
      this.heartTex.colorSpace = THREE.SRGBColorSpace;
    }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.heartTex, transparent: true, depthWrite: false }));
    s.position.copy(p).add(new THREE.Vector3(rand(-0.08, 0.08), 0.12, rand(-0.08, 0.08)));
    s.scale.setScalar(0.07);
    s.layers.set(LAYER_FX);
    this.scene.add(s);
    this.hearts.push({ sprite: s, t: 0, x: s.position.x, ph: rand(0, 6) });
  }
  // ---------------- boombox dance party ----------------
  // Every cat that can drops what it's doing and dances (busy cats join when they're free). Dancing cats make no
  // messes, and afterwards they're calmer and less needy. Then the tape needs rewinding (PARTY.cd seconds).
  startParty() {
    const P = this.party;
    if (P.active) return;
    if (P.cd > 0) return this.hud.toast(`📼 The tape is still rewinding… ${Math.ceil(P.cd)}s`);
    Object.assign(P, { active: true, t: 0, beat: 0, cd: this.partyCd, noteBeat: 0, joined: new Set() });
    this.audio.music(true);
    this.stats.parties++;
    if (++Save.d.totals.parties >= 5) this.achieve('party');
    Save.commit();
    this.hud.cheer('🎶 Dance party! 🎶', 'The cats can\'t resist the beat', ['🎵', '🎶', '🪩', '🐾']);
    this.notify('📻 You hit play on the boombox. <b>Dance party!</b>');
    for (const c of this.cats) this.joinParty(c);
  }
  joinParty(c) {
    const P = this.party;
    if (P.joined.has(c) || !c.canDance()) return;
    P.joined.add(c);
    const spots = this.world.partySpots, i = this.cats.indexOf(c), spot = spots[i % spots.length];
    const saved = c.dance(P.dur, true, spot);
    if (saved && saved.item) {
      this.stats.saves++;
      this.addScore(50, `🙌 ${c.name} dropped everything to dance. The ${saved.item.type.name} is safe!`);
    }
  }
  updateParty(dt) {
    const P = this.party;
    P.cd -= dt;
    if (!P.active) return;
    P.t += dt;
    P.beat = P.t * (PARTY.bpm / 60);
    this.audio.musicTick(this.world.boomboxPos);
    if (P.t < P.dur - 4) for (const c of this.cats) if (!P.joined.has(c) && c.activity !== 'flee') this.joinParty(c); // latecomers
    // music notes float up from the dancers every other beat
    if (P.beat >= P.noteBeat) {
      P.noteBeat += 2;
      for (const c of this.cats) if (c.step && c.step.dance) this.spawnNote(c.headCenter());
    }
    if (P.t >= P.dur) {
      P.active = false;
      this.audio.music(false);
      let n = 0;
      for (const c of P.joined) {
        if (c.activity !== 'dance') continue;
        n++;
        c.calmT = Math.min(40, Math.max(c.calmT, 0) + 22);
        c.attention = Math.max(0, c.attention - 0.5);
        c.demandCd = Math.max(c.demandCd, 20);
      }
      if (n) this.notify(`😸 The cats are all danced out (and much calmer). The tape needs ${this.partyCd}s to rewind`);
    }
  }
  // the short victory jig when you clear a mess: cats nearby who aren't busy bust a move
  catsJig() {
    const pl = this.player.pos;
    for (const c of this.cats) {
      if (c.pos.y > 0.02 || !['idle', 'wander', 'zoomies', 'knock'].includes(c.activity) || !c.canDance()) continue;
      if (Math.hypot(c.pos.x - pl.x, c.pos.z - pl.z) > 8) continue;
      c.dance(3.2, false);
      this.spawnNote(c.headCenter());
    }
  }
  spawnNote(p) {
    if (!this.noteTex) {
      this.noteTex = ['♪', '♫', '♪', '♬'].map((ch, i) => {
        const cv = document.createElement('canvas'); cv.width = cv.height = 64;
        const g = cv.getContext('2d');
        g.font = 'bold 52px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.lineWidth = 6; g.strokeStyle = '#ffffff'; g.strokeText(ch, 32, 34);
        g.fillStyle = ['#ff4fa3', '#36c5f0', '#f2b134', '#8a5cf6'][i]; g.fillText(ch, 32, 34);
        const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
        return t;
      });
    }
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: pick(this.noteTex), transparent: true, depthWrite: false }));
    s.position.copy(p).add(new THREE.Vector3(rand(-0.1, 0.1), 0.15, rand(-0.1, 0.1)));
    s.scale.setScalar(0.08);
    s.layers.set(LAYER_FX);
    this.scene.add(s);
    this.hearts.push({ sprite: s, t: 0, x: s.position.x, ph: rand(0, 6) });
  }
  // a surface was lint-rolled completely clean
  surfaceSpotless(name, pos) { this.celebrate('fur', name.replace(/^the /, ''), pos); }
  // "✨ Spotless X! ✨": banner + pun + sparkles + fanfare + bonus. key picks the pun set.
  // Repeats of the same area within its cooldown only sparkle and ding (scooping every single poop shouldn't spam banners).
  celebrate(key, thing, pos, area = 0) {
    const cd = { litter: 40, kitchen: 20 }[key] || 0;
    this.cheerAt = this.cheerAt || {};
    const id = key + ':' + thing;
    this.spawnSparkles(pos, area);
    if (this.elapsed - (this.cheerAt[id] ?? -999) < cd) { this.audio.ding(); return; }
    this.cheerAt[id] = this.elapsed;
    const Thing = thing[0].toUpperCase() + thing.slice(1);
    const cat = pick(this.cats).name;
    const QUIPS = {
      fur: [
        'Hair today, gone today!', 'Fur real, that is spotless.', 'Lint-credible work!', 'Purr-fectly clean!',
        'Not a single hair. The cats are furious.', `${cat} is already eyeing it…`, `Shh… don't tell ${cat}.`,
        'The roller hungers for more.', 'Ready for guests. (For now.)',
      ],
      litter: [
        'Scoop, there it is!', 'Litter-ally perfect!', "Even Biscuit can't complain. Probably.", 'Poop-free zone!',
        'Freshly raked, zen garden vibes.', 'The cats thank you. Silently. Judgingly.', 'Number one at number two!',
      ],
      kitchen: [
        'Shard work pays off!', 'Safe for socks again!', 'Glass half… gone!', 'Sweep dreams are made of this.',
        'Not a shard in sight.', `${cat} will fix that shortly.`, 'You could eat off it. (Please don\'t.)',
      ],
    };
    const quips = QUIPS[key] || QUIPS.fur;
    let q;
    do q = pick(quips); while (q === this.lastQuip && quips.length > 1);
    this.lastQuip = q;
    const icon = { fur: '🧻', litter: '🥄', kitchen: '🧹' }[key] || '✨';
    const what = { fur: 'is fur-free', litter: 'is all scooped', kitchen: 'is sparkling' }[key] || 'is spotless';
    const bits = { fur: ['✨', '🧻', '🐾', '⭐'], litter: ['✨', '🥄', '🐾', '🌟'], kitchen: ['✨', '🧹', '💎', '⭐'] }[key];
    this.score += 25;
    this.stats.spotless++;
    this.hud.cheer(`✨ Spotless ${thing}! ✨`, `${q} <b>+25</b>`, bits);
    this.catsJig();
    this.notify(`${icon} ${Thing} ${what}! <b>+25</b>`);
    this.audio.tada();
  }
  // gold sparkles popping up at p; area > 0 also scatters twinkles across the floor around it
  spawnSparkles(p, area = 0) {
    if (!this.sparkTex) {
      const cv = document.createElement('canvas'); cv.width = cv.height = 64;
      const g = cv.getContext('2d');
      const rg = g.createRadialGradient(32, 32, 0, 32, 32, 30);
      rg.addColorStop(0, 'rgba(255,250,220,1)'); rg.addColorStop(0.25, 'rgba(255,220,120,0.8)'); rg.addColorStop(1, 'rgba(255,200,80,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
      g.fillStyle = '#fff6d0';
      g.beginPath(); g.moveTo(32, 0); g.lineTo(36, 32); g.lineTo(32, 64); g.lineTo(28, 32); g.fill();
      g.beginPath(); g.moveTo(0, 32); g.lineTo(32, 28); g.lineTo(64, 32); g.lineTo(32, 36); g.fill();
      this.sparkTex = new THREE.CanvasTexture(cv);
      this.sparkTex.colorSpace = THREE.SRGBColorSpace;
    }
    for (let i = 0; i < (area ? 46 : 22); i++) {
      const spread = area && i >= 22 ? area : 0.15;
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.sparkTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      }));
      const ang = rand(0, Math.PI * 2), rr = Math.sqrt(Math.random()) * spread;
      s.position.set(p.x + Math.cos(ang) * rr, p.y + 0.05, p.z + Math.sin(ang) * rr);
      s.layers.set(LAYER_FX);
      this.scene.add(s);
      const a = rand(0, Math.PI * 2), floor = spread > 0.15, sp = floor ? rand(0.05, 0.2) : rand(0.4, 1.1);
      this.hearts.push({ sprite: s, t: floor ? -rand(0, 0.6) : 0, life: rand(0.8, 1.3), size: rand(0.05, 0.1),
        vel: new THREE.Vector3(Math.cos(a) * sp, floor ? rand(0.6, 1.2) : rand(1.4, 2.6), Math.sin(a) * sp) });
    }
  }
  updateHearts(dt) {
    this.hearts = this.hearts.filter((h) => {
      h.t += dt;
      if (h.vel) { // sparkle: little ballistic pop that twinkles out (t < 0 = still waiting to appear)
        h.sprite.visible = h.t >= 0;
        if (h.t < 0) return true;
        h.vel.y -= 5 * dt;
        h.sprite.position.addScaledVector(h.vel, dt);
        const k = h.t / h.life;
        h.sprite.material.opacity = Math.max(0, 1 - k * k) * (0.7 + 0.3 * Math.sin(h.t * 40));
        h.sprite.scale.setScalar(h.size * (1 - 0.5 * k));
        if (h.t > h.life) { this.scene.remove(h.sprite); h.sprite.material.dispose(); return false; }
        return true;
      }
      h.sprite.position.y += dt * 0.35;
      h.sprite.position.x = h.x + Math.sin(h.t * 5 + h.ph) * 0.03;
      h.sprite.material.opacity = Math.max(0, 1 - h.t / 1.3);
      h.sprite.scale.setScalar(0.07 + h.t * 0.03);
      if (h.t > 1.3) { this.scene.remove(h.sprite); h.sprite.material.dispose(); return false; }
      return true;
    });
  }

  // achievements (see achievements.js); safe to call before that system exists
  achieve(id) { if (this.ach) this.ach.unlock(id); }
  addScore(n, msg) {
    this.score += n;
    if (msg) { this.notify(`${msg} <b>+${n}</b>`); this.audio.ding(); }
  }
  notify(t) { this.hud.notify(t); }

  update(dt) {
    this.elapsed += dt;
    this.timeLeft = this.level.shift - this.elapsed;
    if (this.mode === 'endless') {
      // keeps climbing; every minute is a new wave
      this.difficulty = this.level.difficulty * Math.min(4.5, 1 + this.elapsed / 100);
      const w = 1 + Math.floor(this.elapsed / 60);
      if (w > this.wave) {
        this.wave = w;
        this.hud.cheer(`🌊 Wave ${w}!`, 'The cats are getting wilder…', ['🐾', '💥', '😼', '⚡']);
        this.audio.alarm();
        if (this.elapsed >= 180) this.achieve('endless3');
        if (this.elapsed >= 480) this.achieve('endless8');
      }
    } else this.difficulty = this.level.difficulty * (1 + Math.min(1, this.elapsed / this.level.shift) * 1.2);
    const C = this.combo;
    if (C.n && (C.t -= dt) <= 0) { if (C.n >= 6) this.notify(`🔥 Combo ended: ${C.n} in a row, ×${C.mult}`); C.n = 0; C.mult = 1; }
    for (const o of updateObjectives(this)) {
      if (o.state === 'done') { this.notify(`⭐ Bonus goal done: ${o.text}`); this.audio.ding(); }
      else this.notify(`❌ Bonus goal missed: ${o.text}`);
    }
    this.gadgets.update(dt);
    this.clapCd -= dt;
    this.player.update(dt);
    this.aim = this.computeAim();
    this.updatePetting(dt);
    if (this.lmb && !this.petting) this.tools.current.onHeld(this.aim, dt);
    this.tools.update(dt, this.aim, this.lmb, this.petting);
    this.updateHearts(dt);
    this.updateLaser(dt);
    this.updateParty(dt);
    this.events.update(dt);
    for (const c of this.cats) c.update(dt);
    this.separate();
    this.updateBubbles(dt);
    this.messes.update(dt);
    this.meter = this.messes.meter();
    if (!this.warned && this.meter > 75) { this.warned = true; this.audio.alarm(); this.notify('⚠️ The place is getting <b>really</b> messy!'); }
    if (this.meter < 60) this.warned = false;
    if (this.meter >= 100) return this.end(false);
    if (this.mode !== 'endless' && this.timeLeft <= 0) return this.end(true);
    this.hud.update(this.aim);
  }

  frame() {
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.state !== 'paused') this.world.animate(dt, this.state === 'playing' || this.state === 'outro' ? this : null); // TV, neon, VCR, cat clock
    if (this.state === 'playing') this.update(dt);
    else if (this.state === 'outro') this.updateOutro(dt);
    else if (this.state === 'menu') {
      // attract mode: the cats roam while the menu is up
      for (const c of this.cats) c.update(dt);
      this.separate();
      this.updateBubbles(dt);
      this.messes.update(dt);
      const t = performance.now() * 0.00005;
      const mc = this.world.menuCam(t);
      this.camera.position.copy(mc.pos);
      this.camera.lookAt(mc.look);
    }
    this.touchCtl.update();
    this.render();
  }

  render() {
    const r = this.renderer;
    r.clear();
    r.render(this.scene, this.camera);
    if (this.state === 'playing' || this.state === 'paused') {
      r.clearDepth();
      this.vmRoot.position.copy(this.camera.position);
      this.vmRoot.quaternion.copy(this.camera.quaternion);
      r.render(this.vmScene, this.camera);
    }
  }

  // Hooks for automated playtesting over the DevTools protocol.
  installDebug() {
    window.game = this;
    this.debug = {
      start: () => { this.noLock = true; this.start(); },
      step: (sec, dt = 1 / 30) => { for (let t = 0; t < sec && this.state === 'playing'; t += dt) this.update(dt); return this.summary(); },
      view: (x, z, yaw, pitch = -0.2) => {
        Object.assign(this.player, { yaw, pitch });
        this.player.pos.set(x, 0, z);
        this.player.vel.set(0, 0, 0);
        this.player.update(0);
        this.aim = this.computeAim();
        this.hud.update(this.aim);
      },
      useTool: (i, sec = 0.5) => {
        this.tools.select(i);
        this.tools.switchT = 0;
        this.aim = this.computeAim();
        this.tools.current.onDown(this.aim);
        this.lmb = true;
        for (let t = 0; t < sec; t += 1 / 30) { this.player.update(1 / 30); this.aim = this.computeAim(); this.tools.current.onHeld(this.aim, 1 / 30); this.tools.update(1 / 30, this.aim, true); this.messes.update(0); }
        this.lmb = false;
        return { aim: this.aim.kind, ...this.summary() };
      },
      cat: (name) => this.cats.find((c) => c.name === name),
      // stand at (px,pz) and look at world point (tx,ty,tz)
      lookAt: (px, pz, tx, ty, tz) => {
        const dx = tx - px, dz = tz - pz, dy = ty - 1.6;
        this.debug.view(px, pz, Math.atan2(-dx, -dz), Math.atan2(dy, Math.hypot(dx, dz)));
        return this.aim.kind + (this.aim.poop ? '+poop' : '');
      },
      pause: () => { this.state = 'paused'; },
      // hold the laser on floor point (x,z) for sec seconds (camera stays where it is)
      laser: (x, z, sec = 1) => {
        for (let t = 0; t < sec; t += 1 / 30) {
          this.laser.active = true; this.laser.floor = true; this.laser.pos.set(x, 0, z);
          this.player.update(1 / 30); this.updateLaser(1 / 30); for (const c of this.cats) c.update(1 / 30); this.separate(); this.messes.update(1 / 30);
        }
        this.laser.active = false;
        return this.cats.map((c) => `${c.name}:${c.activity}@${c.pos.x.toFixed(2)},${c.pos.z.toFixed(2)} bored ${c.laserBored.toFixed(2)}`);
      },
      pet: (sec) => { this.player.keys.KeyE = true; for (let t = 0; t < sec; t += 1 / 30) this.update(1 / 30); this.player.keys.KeyE = false; this.update(1 / 30); return { petting: this.aim.cat && this.aim.cat.name, calm: this.cats.map((c) => c.name + ':' + c.calmT.toFixed(1)), score: this.score }; },
    };
  }
  summary() {
    return {
      state: this.state, t: +this.elapsed.toFixed(1), meter: +this.meter.toFixed(1), score: this.score, ...this.messes.counts(),
      cats: this.cats.map((c) => `${c.name}:${c.activity}@${c.pos.x.toFixed(1)},${c.pos.y.toFixed(2)},${c.pos.z.toFixed(1)}`),
    };
  }
}

new Game();
