// DOM overlay: timer, mess meter, score, toolbar, prompt, notification feed, menus.
import { touchText } from './touch.js';
const $ = (id) => document.getElementById(id);

export class HUD {
  constructor(game) {
    this.game = game;
    this.el = {
      hud: $('hud'), timer: $('timer'), fill: $('meter-fill'), label: $('meter-label'), score: $('score'),
      counts: $('counts'), feed: $('feed'), prompt: $('prompt'), toolbar: $('toolbar'), flash: $('flash'),
      toast: $('toast'), cheer: $('cheer'), overlay: $('overlay'), panel: $('panel'), crosshair: $('crosshair'),
      combo: $('combo'), goals: $('goals'), trophy: $('trophy'), shutter: $('shutter'),
    };
    this.slots = game.tools.list.map((t, i) => {
      const d = document.createElement('div');
      d.className = 'slot';
      d.innerHTML = `<span class="key">${i + 1}</span><span class="icon">${t.icon}</span><span class="name">${t.name}</span><span class="st"></span>`;
      d.onclick = () => game.tools.select(i);
      this.el.toolbar.appendChild(d);
      return d;
    });
    this.last = {};
    this.goalsAt = 0;
    this.el.goals.addEventListener('pointerdown', () => { this.goalsOpenUntil = performance.now() + 6000; });
  }
  set(key, el, prop, val) {
    if (this.last[key] === val) return;
    this.last[key] = val;
    el[prop] = val;
  }
  update(aim) {
    const g = this.game, e = this.el;
    const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
    if (g.mode === 'endless') {
      this.set('timer', e.timer, 'innerHTML', `Survived <b>${clock(g.elapsed)}</b> · Wave ${g.wave}`);
      e.timer.classList.remove('urgent');
    } else {
      const tl = Math.max(0, g.timeLeft);
      this.set('timer', e.timer, 'innerHTML', `Guests arrive in <b>${clock(tl)}</b>`);
      e.timer.classList.toggle('urgent', tl < 30);
    }
    const pct = Math.min(100, g.meter);
    e.fill.style.width = pct + '%';
    e.fill.style.background = `hsl(${120 - pct * 1.2}, 70%, 50%)`;
    this.set('label', e.label, 'textContent', `Mess ${Math.round(pct)}%`);
    e.label.parentElement.classList.toggle('danger', pct > 75);
    this.set('score', e.score, 'textContent', `★ ${g.score}`);
    const c = g.messes.counts();
    this.set('counts', e.counts, 'innerHTML',
      `<span>🐈 fur <b>${c.fur}</b></span><span>💩 poop <b>${c.poop}</b></span><span>💥 shards <b>${c.shards}</b></span><span>🧹 debris <b>${c.dirt}</b></span><span>💧 spills <b>${c.spills}</b></span>` +
      (g.gadgets && g.gadgets.treats ? `<span>🐟 treats <b>${g.gadgets.treats}</b> (T)</span>` : ''));
    // combo meter
    const C = g.combo;
    e.combo.classList.toggle('on', C.n >= 2);
    if (C.n >= 2) {
      this.set('combo', e.combo.firstChild, 'textContent', `🔥 Combo ×${C.mult} · ${C.n}`);
      e.combo.querySelector('i').style.width = `${Math.max(0, C.t / g.comboWindow) * 100}%`;
    }
    // shift objectives
    const goals = g.objectives || [];
    const sig = goals.map((o) => o.state).join();
    if (sig !== this.goalSig) { this.goalSig = sig; this.goalsAt = g.elapsed; }
    // touch screens: the list shrinks to a chip after a few seconds; it pops open when a goal changes, or on a tap
    const mini = g.touch && g.elapsed - this.goalsAt > 6 && !(this.goalsOpenUntil > performance.now());
    const done = goals.filter((o) => o.state === 'done').length;
    this.set('goals', e.goals, 'innerHTML', !goals.length ? '' : mini ? `<b>BONUS GOALS ⭐ ${done}/${goals.length}</b>` : '<b>BONUS GOALS ⭐</b>' + goals.map((o) =>
      `<div class="${o.state}">${o.state === 'done' ? '✅' : o.state === 'failed' ? '❌' : '⬜'} ${g.touch ? touchText(o.text) : o.text}</div>`).join(''));
    e.goals.classList.toggle('mini', mini);
    g.tools.list.forEach((t, i) => {
      this.slots[i].classList.toggle('on', i === g.tools.idx);
      this.set('st' + i, this.slots[i].lastChild, 'textContent', g.touch ? touchText(t.status()) : t.status());
    });
    // the laser dot is its own crosshair
    this.set('xh', e.crosshair.style, 'visibility', g.laser && g.laser.active ? 'hidden' : 'visible');
    const pr = g.promptFor(aim) || '';
    this.set('prompt', e.prompt, 'innerHTML', g.touch ? touchText(pr) : pr);
  }
  notify(text) {
    const d = document.createElement('div');
    d.className = 'note';
    d.innerHTML = this.game.touch ? touchText(text) : text;
    this.el.feed.prepend(d);
    setTimeout(() => d.classList.add('out'), 4200);
    setTimeout(() => d.remove(), 5000);
    while (this.el.feed.children.length > 5) this.el.feed.lastChild.remove();
  }
  toast(text) {
    const t = this.el.toast;
    t.textContent = this.game.touch ? touchText(text).replace(/<[^>]+>/g, '') : text;
    t.classList.remove('show');
    void t.offsetWidth;
    t.classList.add('show');
  }
  // big bouncy banner with a little emoji burst
  cheer(big, sub, bits = ['✨', '🧻', '🐾', '⭐']) {
    const c = this.el.cheer;
    let burst = '';
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + Math.random() * 0.3, r = 150 + Math.random() * 120;
      burst += `<span class="bit" style="--dx:${Math.round(Math.cos(a) * r * 1.6)}px;--dy:${Math.round(Math.sin(a) * r * 0.7)}px;` +
        `--rot:${Math.round((Math.random() - 0.5) * 540)}deg;animation-delay:${(Math.random() * 0.12).toFixed(2)}s">${bits[i % bits.length]}</span>`;
    }
    c.innerHTML = `${burst}<div class="big">${big}</div><div class="sub">${sub}</div>`;
    c.classList.remove('show');
    void c.offsetWidth;
    c.classList.add('show');
  }
  comboPop() { const c = this.el.combo; c.classList.remove('pop'); void c.offsetWidth; c.classList.add('pop'); }
  trophy(a) {
    const t = this.el.trophy;
    t.innerHTML = `<span class="ic">${a.icon}</span><div><small>ACHIEVEMENT UNLOCKED</small><b>${a.name}</b><br><span style="font-size:12px;opacity:.85">${a.desc}</span></div>`;
    t.classList.remove('show'); void t.offsetWidth; t.classList.add('show');
  }
  shutter(img) {
    const s = this.el.shutter;
    s.innerHTML = img ? `<img src="${img}">` : '';
    s.classList.remove('go'); void s.offsetWidth; s.classList.add('go');
    clearTimeout(this.shotT);
    this.shotT = setTimeout(() => (s.innerHTML = ''), 1800);
  }
  flash(color) {
    const f = this.el.flash;
    f.style.background = color;
    f.classList.remove('go');
    void f.offsetWidth;
    f.classList.add('go');
  }
  // wide: the tabbed main menu; every other panel (pause, briefing, end card) is the narrow card
  overlay(html, wide = false) {
    this.el.panel.classList.toggle('wide', wide);
    this.el.panel.onclick = null; // the menu sets its own
    this.el.panel.innerHTML = html;
    this.el.overlay.style.display = html ? 'flex' : 'none';
    this.el.hud.style.visibility = (html && this.game.state === 'menu') || this.game.state === 'outro' ? 'hidden' : 'visible';
  }
}
