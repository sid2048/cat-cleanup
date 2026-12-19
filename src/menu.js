// Main menu: Levels · Endless · Shop · Album · Trophies · How to play. Stars (⭐) are earned per shift.
import { LEVELS } from './levels/index.js';
import { CAT_DEFS } from './cat.js';
import { Save } from './save.js';
import { UPGRADES, upgradeLevel, ACHIEVEMENTS, PHOTO_KINDS } from './meta.js';

const TABS = [['levels', '🏠 Levels'], ['endless', '♾️ Endless'], ['shop', '🛒 Shop'], ['album', '📸 Album'], ['trophies', '🏆 Trophies'], ['help', '❓ How to play']];
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const catDot = (n) => { const d = CAT_DEFS.find((q) => q.name === n); return `<span><i style="background:${d.base}"></i>${n}</span>`; };

export function buildMenu(game) {
  const D = Save.d, tab = game.menuTab || 'levels';
  let body = '';
  if (tab === 'levels') {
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
    body = `<p>Press <kbd>F</kbd> during a shift to photograph the cat under your crosshair. Catch them in the act for new album photos (+15 each).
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
  game.hud.overlay(`
    <h1 class="title">Cat Cleanup</h1>
    <div class="stars-pill">⭐ ${D.stars} stars</div>
    <div class="tabs">${TABS.map(([id, label]) => `<button data-tab="${id}" class="${id === tab ? 'on' : ''}">${label}</button>`).join('')}</div>
    ${body}`, true);
  const P = game.hud.el.panel;
  P.querySelectorAll('[data-tab]').forEach((b) => (b.onclick = () => { game.menuTab = b.dataset.tab; buildMenu(game); }));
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
