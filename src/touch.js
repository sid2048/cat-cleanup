// Touch controls for phones and tablets. Switched on for coarse-pointer touch devices (or ?touch=1, or the first
// time anyone touches the screen); mouse + keyboard keep working alongside.
//   left half      floating joystick: walk (push it all the way out to run)
//   right half     drag to look around
//   USE            the current tool (hold it; drag the button to keep aiming while you use it)
//   ✋             context action for whatever is under the crosshair: pet (hold), fill bowl, party, phone, printer
//   👏 📸 🐟 🧻↻   clap, photo, treat, tear a fresh lint sheet          ⏸ pause
import { upgradeLevel } from './meta.js';

// decided once at startup (renderer + shadow quality depend on it); ?touch=1 / ?touch=0 force it either way
export function wantsTouch() {
  const q = new URLSearchParams(location.search).get('touch');
  if (q === '1') return true;
  if (q === '0') return false;
  return matchMedia('(pointer: coarse)').matches && navigator.maxTouchPoints > 0;
}

// on-screen wording: keyboard/mouse hints -> the touch buttons
export function touchText(s) {
  return s
    .replace(/Hold <b>LMB<\/b>/g, 'Hold <b>USE</b>')
    .replace(/\bClick to\b/g, 'Tap <b>USE</b> to')
    .replace(/Press <b>R<\/b>/g, 'Tap <b>🧻↻</b>')
    .replace(/(Press|Hold) <b>E<\/b>/g, (m, w) => `${w === 'Press' ? 'Tap' : 'Hold'} <b>✋</b>`)
    .replace(/\(<b>E<\/b>\)|\(E\)/g, '(✋)')
    .replace(/\(hold E\)/g, '(hold ✋)')
    .replace(/hold E\b/g, 'hold ✋')
    .replace(/\(F\)/g, '(📸)')
    .replace(/\(T\)/g, '(🐟)')
    .replace(/FULL – R/g, 'FULL');
}

const STICK_R = 56;        // joystick throw (px)
const STICK_ZONE = 0.42;   // left fraction of the screen that starts the joystick
const LOOK_RATE = 4.2;     // radians of turn for a drag across the full screen width
const DEAD = 0.12;         // joystick dead zone (fraction of the throw)

export class TouchControls {
  constructor(game) {
    this.game = game;
    this.on = false;
    this.stick = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
    this.looks = new Map();   // pointerId -> last {x, y} (look drags, including a finger held on USE)
    this.held = new Map();    // pointerId -> button action being held
    this.portraitOk = false;
    if (wantsTouch()) this.enable();
    // hybrid laptops / desktop browsers with a touchscreen: switch on at the first touch
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !this.on) this.enable(); }, true);
  }

  enable() {
    if (this.on) return;
    this.on = true;
    document.body.classList.add('touch');
    const el = (this.el = document.createElement('div'));
    el.id = 'touch';
    el.className = 'off';
    el.innerHTML = `
      <div class="stick-ghost"></div>
      <div id="stick"><div class="knob"></div></div>
      <div class="tb pause" data-act="pause" aria-label="Pause">⏸</div>
      <div class="tb use" data-act="use"><span class="ic"></span><b>USE</b></div>
      <div class="tb ctx" data-act="ctx"><span class="ic">✋</span><small></small></div>
      <div class="tb clap" data-act="clap" aria-label="Clap">👏</div>
      <div class="tb photo" data-act="photo" aria-label="Photo">📸</div>
      <div class="tb treat" data-act="treat" aria-label="Treat">🐟</div>
      <div class="tb sheet" data-act="sheet" aria-label="New lint sheet">🧻<i>↻</i></div>
      <div class="rotate-hint">📱↻ Turn your phone sideways for the best view <span data-act="portrait">✕</span></div>`;
    document.body.insertBefore(el, document.getElementById('hud')); // under the HUD (tool bar stays tappable), over the canvas
    this.$ = (s) => el.querySelector(s);
    this.stickEl = this.$('#stick');
    this.knob = this.$('#stick .knob');
    this.btn = Object.fromEntries([...el.querySelectorAll('[data-act]')].map((b) => [b.dataset.act, b]));

    el.addEventListener('pointerdown', (e) => this.down(e));
    addEventListener('pointermove', (e) => this.move(e), { passive: false });
    addEventListener('pointerup', (e) => this.up(e));
    addEventListener('pointercancel', (e) => this.up(e));
    // iOS: no double-tap zoom, magnifier or callout on the controls
    el.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    // the tool bar reacts on touch-down (not on the click that follows the finger lifting)
    this.game.hud.slots.forEach((s, i) => s.addEventListener('pointerdown', (e) => { e.preventDefault(); this.game.tools.select(i); }));
    this.game.hud.el.toolbar.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
  }

  // ---------------- pointers ----------------
  down(e) {
    const g = this.game;
    if (g.state !== 'playing') return;
    e.preventDefault();
    const b = e.target.closest('[data-act]');
    try { this.el.setPointerCapture(e.pointerId); } catch (_) { /* synthetic pointers can't always be captured */ }
    if (b) return this.press(b.dataset.act, e);
    if (e.clientX < innerWidth * STICK_ZONE && this.stick.id === null) {
      // the joystick appears under the thumb (kept fully on screen)
      const S = this.stick;
      S.id = e.pointerId;
      S.ox = Math.max(STICK_R + 8, Math.min(innerWidth * STICK_ZONE, e.clientX));
      S.oy = Math.max(STICK_R + 8, Math.min(innerHeight - STICK_R - 8, e.clientY));
      S.x = S.y = 0;
      this.placeStick(e.clientX, e.clientY);
      this.el.classList.add('sticking');
    } else {
      this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
  }
  move(e) {
    const S = this.stick;
    if (e.pointerId === S.id) {
      e.preventDefault();
      this.placeStick(e.clientX, e.clientY);
      return;
    }
    const L = this.looks.get(e.pointerId);
    if (!L) return;
    e.preventDefault();
    const dx = e.clientX - L.x, dy = e.clientY - L.y;
    L.x = e.clientX; L.y = e.clientY;
    if (this.game.state !== 'playing') return;
    const P = this.game.player, k = LOOK_RATE / Math.max(320, innerWidth) / P.sens;
    P.look(dx * k, dy * k);
  }
  up(e) {
    if (e.pointerId === this.stick.id) this.releaseStick();
    this.looks.delete(e.pointerId);
    const act = this.held.get(e.pointerId);
    if (act) { this.held.delete(e.pointerId); this.release(act); }
  }
  // the knob follows the finger; past the rim the whole stick slides along (so it never "sticks" at the edge)
  placeStick(x, y) {
    const S = this.stick;
    let dx = x - S.ox, dy = y - S.oy, d = Math.hypot(dx, dy);
    if (d > STICK_R) { S.ox = x - (dx / d) * STICK_R; S.oy = y - (dy / d) * STICK_R; dx = x - S.ox; dy = y - S.oy; d = STICK_R; }
    S.x = dx / STICK_R; S.y = dy / STICK_R;
    this.stickEl.style.transform = `translate(${S.ox}px, ${S.oy}px)`;
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
  }
  releaseStick() {
    const S = this.stick;
    S.id = null; S.x = S.y = 0;
    this.el.classList.remove('sticking');
  }

  // ---------------- buttons ----------------
  press(act, e) {
    const g = this.game, b = this.btn[act];
    if (b) b.classList.add('down');
    this.held.set(e.pointerId, act);
    if (act === 'use') {
      g.lmb = true;
      if (!g.petting) g.tools.current.onDown(g.aim);
      this.looks.set(e.pointerId, { x: e.clientX, y: e.clientY }); // keep aiming with the same thumb
    } else if (act === 'ctx') {
      g.player.keys.KeyE = true; // held: petting
      g.interact();              // tapped: bowl / boombox / phone / printer
    } else if (act === 'clap') g.clap();
    else if (act === 'photo') g.takePhoto();
    else if (act === 'treat') g.gadgets.giveTreat();
    else if (act === 'sheet') g.tools.current.onReload();
    else if (act === 'pause') g.pause();
    else if (act === 'portrait') this.portraitOk = true;
  }
  release(act) {
    const g = this.game, b = this.btn[act];
    if (b) b.classList.remove('down');
    if (act === 'use') g.lmb = false;
    if (act === 'ctx') g.player.keys.KeyE = false;
  }
  // drop every finger (pause, menus, end of shift)
  releaseAll() {
    this.releaseStick();
    this.looks.clear();
    for (const act of this.held.values()) this.release(act);
    this.held.clear();
  }

  // ---------------- every frame ----------------
  update() {
    if (!this.on) return;
    const g = this.game, playing = g.state === 'playing';
    if (this.el.classList.contains('off') === playing) {
      this.el.classList.toggle('off', !playing);
      if (!playing) this.releaseAll();
    }
    const S = this.stick;
    g.player.stick = S.id !== null ? { x: S.x, y: S.y } : null;
    if (!playing) return;
    // ✋ shows what it would do right now
    const ctx = g.contextAction(), C = this.btn.ctx;
    C.classList.toggle('idle', !ctx || !ctx.on);
    const icon = ctx ? ctx.icon : '✋', label = ctx ? ctx.label : '';
    if (C.dataset.icon !== icon) { C.dataset.icon = icon; C.querySelector('.ic').textContent = icon; }
    if (C.dataset.label !== label) { C.dataset.label = label; C.querySelector('small').textContent = label; }
    // USE wears the current tool's icon
    const t = g.tools.current, U = this.btn.use;
    if (U.dataset.tool !== t.icon) { U.dataset.tool = t.icon; U.querySelector('.ic').textContent = t.icon; }
    this.btn.treat.classList.toggle('gone', !upgradeLevel('treats'));
    this.btn.treat.classList.toggle('idle', !g.gadgets.treats);
    const roller = g.tools.idx === 0;
    this.btn.sheet.classList.toggle('gone', !roller || !t.sheet);
    this.btn.sheet.classList.toggle('full', roller && t.sheet >= t.cap);
    this.el.classList.toggle('portrait', innerHeight > innerWidth && !this.portraitOk);
  }
}
