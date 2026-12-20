// Main menu: a big PLAY button (continues the campaign), everything else tucked into a ☰ menu:
// Levels · Endless · Shop · Album · Trophies · How to play. Stars (⭐) are earned per shift.
import { LEVELS } from './levels/index.js';
import { CAT_DEFS } from './cat.js';
import { Save } from './save.js';
import { UPGRADES, upgradeLevel, ACHIEVEMENTS, PHOTO_KINDS } from './meta.js';

const TABS = [['levels', '🏠 Levels'], ['endless', '♾️ Endless'], ['shop', '🛒 Shop'], ['album', '📸 Album'], ['trophies', '🏆 Trophies'], ['help', '❓ How to play']];
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
// the title logo: chunky sticker letters that wobble in a wave, cat ears on the P, a twinkle on "Spotless"
function logoHTML() {
  let k = 0;
  const word = (w, cls) => `<span class="ln ${cls}">${[...w].map((c, i) =>
    `<span class="ch" style="animation-delay:${(-k++ * 0.16).toFixed(2)}s">${cls === 'a' && i === 0 ? '<span class="ears"><i></i><i></i></span>' : ''}${c}</span>`).join('')}</span>`;
  return `<h1 class="logo" aria-label="Purrfectly Spotless">${word('Purrfectly', 'a')}${word('Spotless', 'b')}<span class="twinkle">✦</span><span class="twinkle t2">✦</span></h1>
    <div class="logo-paws">🐾 🐾 🐾</div>`;
}
const catDot = (n) => { const d = CAT_DEFS.find((q) => q.name === n); return `<span><i style="background:${d.base}"></i>${n}</span>`; };

// what PLAY starts: the first unlocked level you haven't won yet, else the level that's loaded
export function nextLevel(game) {
  const D = Save.d;
  const todo = LEVELS.find((L) => D.unlocked.includes(L.id) && !(D.best[L.id] && D.best[L.id].grade !== 'F'));
  return todo || game.level;
}

export function buildMenu(game) {
  const D = Save.d, tab = game.menuTab || 'home';
  let body = '';
  if (tab === 'home') {
    const L = nextLevel(game);
    body = `<button id="play" class="play">▶ PLAY</button>
      <p class="play-sub">Level ${L.n} · ${L.icon} ${L.name}</p>`;
  } else if (tab === 'levels') {
    body = `<div class="cards">${LEVELS.map((L, i) => {
      const open = D.unlocked.includes(L.id), best = D.best[L.id];
      return `<div class="card ${open ? '' : 'locked'}">
        ${best ? `<div class="best grade-mini g${best.grade}">${best.grade}</div>` : ''}
        <div class="big">${open ? L.icon : '🔒'}</div>
        <h3>${L.n}. ${L.name}</h3>
        <p>${L.blurb}</p>
        <div class="dots">${L.cats.map(catDot).join('')}</div>
        ${best ? `<p><small>Best: ${best.grade} · ${best.score} pts</small></p>` : ''}
        ${open ? `<button data-level="${L.id}">${best ? 'Play again' : 'Play'}</button>` : `<p><small>Survive ${LEVELS[i - 1].name} to unlock</small></p>`}
      </div>`;
    }).join('')}</div>`;
  } else if (tab === 'endless') {
    const met = CAT_DEFS.filter((d) => D.metCats.includes(d.name));
    const sel = game.endlessCats && game.endlessCats.length ? game.endlessCats : game.cats.map((c) => c.name).filter((n) => D.metCats.includes(n));
    game.endlessCats = sel;
    const lv = game.endlessLevel && D.unlocked.includes(game.endlessLevel) ? game.endlessLevel : game.levelId;
    game.endlessLevel = lv;
    body = `<p>No timer. The cats get wilder every minute and events come faster. How long can you keep it under 100%?</p>
      <h3>Where</h3><div class="pickcats">${LEVELS.filter((L) => D.unlocked.includes(L.id)).map((L) =>
        `<label><input type="radio" name="elv" value="${L.id}" ${L.id === lv ? 'checked' : ''}>${L.icon} ${L.name}${D.endless[L.id] ? ` <small>(best ${clock(D.endless[L.id])})</small>` : ''}</label>`).join('')}</div>
      <h3>Pick 3 cats <small>(cats you've met)</small></h3><div class="pickcats">${met.map((d) =>
        `<label><input type="checkbox" name="ecat" value="${d.name}" ${sel.includes(d.name) ? 'checked' : ''}><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${d.base}"></i> ${d.name} <small>${d.title}</small></label>`).join('')}</div>
      <p id="emsg"><small>${met.length < CAT_DEFS.length ? `Meet more cats by playing the levels (${met.length}/${CAT_DEFS.length} met).` : 'You know the whole gang!'}</small></p>
      <button id="endless-go">Start endless ▶</button>`;
  } else if (tab === 'shop') {
    body = `<div class="cards">${UPGRADES.map((u) => {
      const lv = upgradeLevel(u.id), max = u.cost.length, cost = u.cost[lv];
      return `<div class="card">
        <div class="big">${u.icon}</div><h3>${u.name}</h3><p>${u.desc}</p>
        <div class="pips">${'●'.repeat(lv)}${'○'.repeat(max - lv)}</div>
        ${lv >= max ? '<p><b>Owned ✓</b></p>' : `<button data-buy="${u.id}" ${D.stars < cost ? 'disabled' : ''}>Buy · ${cost} ⭐</button>`}
      </div>`;
    }).join('')}</div>`;
  } else if (tab === 'album') {
    const n = Object.keys(D.photos).length;
    body = `<p>${game.touch ? 'Tap <b>📸</b>' : 'Press <kbd>F</kbd>'} during a shift to photograph the cat under your crosshair. Catch them in the act for new album photos (+15 each).
      <b>${n}</b> / ${CAT_DEFS.length * PHOTO_KINDS.length} collected.</p>
      ${CAT_DEFS.map((d) => !D.metCats.includes(d.name) ? `<div class="album-row"><div class="who">❓ ???</div><div class="shots"><small>Not met yet</small></div></div>` :
        `<div class="album-row"><div class="who"><i style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${d.base}"></i> ${d.name}</div><div class="shots">${PHOTO_KINDS.map((k) => {
          const p = D.photos[`${d.name}:${k.id}`];
          return `<div class="shot" title="${p ? `${d.name} ${p.what}` : k.label}">${p ? `<img src="${p.img}">` : ''}<span>${k.label}</span></div>`;
        }).join('')}</div></div>`).join('')}`;
  } else if (tab === 'trophies') {
    const got = ACHIEVEMENTS.filter((a) => D.achievements[a.id]).length;
    body = `<p><b>${got}</b> / ${ACHIEVEMENTS.length} unlocked</p><div class="trophies">${ACHIEVEMENTS.map((a) =>
      `<div class="${D.achievements[a.id] ? '' : 'no'}"><b>${a.icon} ${a.name}</b>${a.desc}</div>`).join('')}</div>
      <p style="margin-top:16px"><button id="wipe" style="background:#e9d6c4;font-size:12px">Reset all progress</button></p>`;
  } else if (game.touch) {
    body = `<ul class="how" style="text-align:left">
        <li>👍 <b>Left thumb</b>: drag anywhere on the left half to walk. Push all the way out to run</li>
        <li>👆 <b>Right thumb</b>: drag on the right half to look around</li>
        <li>🧽 <b>USE</b>: use the tool in your hand. Hold it for rolling, sweeping, spraying and the laser, and drag it to keep aiming</li>
        <li>✋ pets a cat (hold), fills the bowl, starts a party, answers the phone, cancels the printer. Its label shows what it'll do</li>
        <li>👏 clap to shoo · 📸 photo · 🐟 treat · 🧻↻ fresh lint sheet · ⏸ pause, sound and quit. Tap the tool bar to switch tools</li>
        <li>🔥 Clean things in quick succession for a <b>combo</b>: every 3 actions adds ×0.5 to your points (up to ×4)</li>
        <li>⭐ Each shift has 3 <b>bonus goals</b>. Stars come from your score, grade and goals: spend them in the 🛒 shop</li>
        <li>🏆 Win a level to unlock the next. Try ♾️ Endless once you've met the cats</li>
      </ul>`;
  } else {
    body = `<div class="controls">
        <div><kbd>WASD</kbd> move &nbsp; <kbd>Shift</kbd> run &nbsp; <kbd>Mouse</kbd> look</div>
        <div><kbd>1</kbd>–<kbd>6</kbd> / <kbd>Wheel</kbd> switch tool &nbsp; <kbd>LMB</kbd> use &nbsp; <kbd>R</kbd> tear lint sheet</div>
        <div><kbd>E</kbd> pet a cat (hold) / fill the bowl / boombox party / answer the phone / cancel the printer</div>
        <div><kbd>RMB</kbd> clap to shoo &nbsp; <kbd>F</kbd> photo &nbsp; <kbd>T</kbd> treat &nbsp; <kbd>C</kbd> crouch &nbsp; <kbd>M</kbd> mute</div>
      </div>
      <ul class="how" style="text-align:left">
        <li>🧻 Roll fur off the furniture, 🥄 scoop poop and hairballs, 🧹 sweep and 🧺 dustpan debris, 🧴 spray spills, then dump it all in a 🗑️ trash can</li>
        <li>🔥 Clean things in quick succession for a <b>combo</b>: every 3 actions adds ×0.5 to your points (up to ×4)</li>
        <li>⭐ Each shift has 3 <b>bonus goals</b>. Stars come from your score, grade and goals: spend them in the 🛒 shop</li>
        <li>🙌 Stop a knock-off mid-wiggle by clapping, petting, a treat or the 🔴 laser. Happy cats make fewer messes</li>
        <li>⚡ Watch out for events: the phone ringing, thunderstorms, the printer, birds at the window, cats going fishing…</li>
        <li>🏆 Win a level to unlock the next. Try ♾️ Endless once you've met the cats</li>
      </ul>`;
  }
  const home = tab === 'home', label = (TABS.find(([id]) => id === tab) || [])[1];
  // the header (☰, section title, Back) stays pinned to the top while a long section scrolls
  game.hud.overlay(`
    <div class="panel-head${home ? ' home' : ''}">
      <button id="burger" class="burger" aria-label="Menu">☰</button>
      ${home ? '' : `<h2 class="section">${label}</h2><button id="back" class="back">← Back</button>`}
      <div id="burger-menu" class="burger-menu">${TABS.map(([id, l]) => `<button data-tab="${id}" class="${id === tab ? 'on' : ''}">${l}${id === 'shop' ? ` <small>⭐ ${D.stars}</small>` : ''}</button>`).join('')}</div>
    </div>
    ${home ? `${logoHTML()}${body}` : ''}<div class="stars-pill">⭐ ${D.stars} stars</div>${home ? '' : body}`, !home);
  const P = game.hud.el.panel, menu = P.querySelector('#burger-menu');
  P.querySelector('#burger').onclick = (e) => { e.stopPropagation(); menu.classList.toggle('open'); };
  P.onclick = (e) => { if (!menu.contains(e.target)) menu.classList.remove('open'); }; // click anywhere else closes it
  P.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { game.menuTab = b.dataset.tab; buildMenu(game); }));
  const back = P.querySelector('#back');
  if (back) back.onclick = () => { game.menuTab = 'home'; buildMenu(game); };
  const play = P.querySelector('#play');
  if (play) play.onclick = () => game.goLevel(nextLevel(game).id);
  P.querySelectorAll('[data-level]').forEach((b) => (b.onclick = () => game.goLevel(b.dataset.level)));
  P.querySelectorAll('[data-buy]').forEach((b) => (b.onclick = () => {
    const u = UPGRADES.find((q) => q.id === b.dataset.buy), lv = upgradeLevel(u.id), cost = u.cost[lv];
    if (cost === undefined || D.stars < cost) return;
    D.stars -= cost; D.upgrades[u.id] = lv + 1; Save.commit();
    game.audio.init(); game.audio.ding();
    game.achieve('shop1');
    if (UPGRADES.filter((q) => upgradeLevel(q.id) > 0).length >= 5) game.achieve('shop5');
    buildMenu(game);
  }));
  P.querySelectorAll('input[name=elv]').forEach((r) => (r.onchange = () => { game.endlessLevel = r.value; }));
  P.querySelectorAll('input[name=ecat]').forEach((c) => (c.onchange = () => {
    const on = [...P.querySelectorAll('input[name=ecat]:checked')].map((q) => q.value);
    if (on.length > 3) { c.checked = false; return; }
    game.endlessCats = on;
  }));
  const eg = P.querySelector('#endless-go');
  if (eg) eg.onclick = () => {
    if ((game.endlessCats || []).length !== 3) { P.querySelector('#emsg').innerHTML = '<b style="color:#b54a3a">Pick exactly 3 cats</b>'; return; }
    game.goLevel(game.endlessLevel, 'endless', game.endlessCats);
  };
  const wipe = P.querySelector('#wipe');
  if (wipe) wipe.onclick = () => { if (confirm('Erase all stars, upgrades, photos and trophies?')) { Save.reset(); location.search = ''; } };
}
