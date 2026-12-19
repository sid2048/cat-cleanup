// Meta-game data: per-shift bonus objectives, shop upgrades, achievements, photo kinds, and the star rewards.
import { Save } from './save.js';
import { pick } from './gfx.js';

// ---------------- bonus objectives (3 per shift) ----------------
// type: 'goal' = done once reached; 'keep' = done unless you slip up; 'end' = judged when the shift ends
export const OBJECTIVES = [
  { id: 'saves2', type: 'goal', text: 'Save 2 things from being knocked off', check: (g) => g.stats.saves >= 2 },
  { id: 'petAll', type: 'goal', text: 'Pet every cat', check: (g) => g.cats.every((c) => g.petted.has(c)) },
  { id: 'combo3', type: 'goal', text: 'Reach a ×3 combo', check: (g) => g.stats.bestMult >= 3 },
  { id: 'party', type: 'goal', text: 'Throw a dance party', check: (g) => g.stats.parties >= 1 },
  { id: 'spotless2', type: 'goal', text: 'Get 2 ✨ Spotless moments', check: (g) => g.stats.spotless >= 2 },
  { id: 'fill2', type: 'goal', text: 'Fill the food bowl twice', check: (g) => g.stats.fills >= 2 },
  { id: 'photo', type: 'goal', text: 'Take a 📸 photo of a cat (F)', check: (g) => g.stats.photos >= 1 },
  { id: 'event', type: 'goal', text: 'Deal with an event (phone, printer, fishing…)', check: (g) => g.stats.handled >= 1, needsEvents: true },
  { id: 'scoop5', type: 'goal', text: 'Scoop 5 poops', check: (g) => g.stats.poop >= 5 },
  { id: 'noOutside', type: 'keep', text: 'No poop outside the litter box', fail: (g) => g.stats.outside > 0 },
  { id: 'noOuch', type: 'keep', text: 'Never step on anything sharp', fail: (g) => g.stats.ouch > 0 },
  { id: 'tidy', type: 'end', text: 'Finish with the mess under 30%', check: (g) => g.meter < 30 },
];
export function pickObjectives(g) {
  const pool = OBJECTIVES.filter((o) => !o.needsEvents || g.events.available().length).sort(() => Math.random() - 0.5);
  const out = [];
  for (const o of pool) {
    if (out.length >= 3) break;
    if (o.type !== 'goal' && out.some((q) => q.type !== 'goal')) continue; // at most one "don't slip up"
    out.push({ ...o, state: o.type === 'goal' ? 'pending' : o.type === 'keep' ? 'ok' : 'pending' });
  }
  return out;
}
// call every frame; returns objectives that just changed state
export function updateObjectives(g) {
  const changed = [];
  for (const o of g.objectives) {
    if (o.type === 'goal' && o.state === 'pending' && o.check(g)) { o.state = 'done'; changed.push(o); }
    if (o.type === 'keep' && o.state === 'ok' && o.fail(g)) { o.state = 'failed'; changed.push(o); }
  }
  return changed;
}
export function finalizeObjectives(g, won) {
  for (const o of g.objectives) {
    if (o.type === 'keep') o.state = won && o.state === 'ok' ? 'done' : o.state === 'ok' ? 'failed' : o.state;
    if (o.type === 'end') o.state = won && o.check(g) ? 'done' : 'failed';
    if (o.type === 'goal' && o.state === 'pending') o.state = 'failed';
  }
  return g.objectives.filter((o) => o.state === 'done').length;
}

// ---------------- shop upgrades (bought with ⭐, kept forever) ----------------
export const UPGRADES = [
  { id: 'roller', icon: '🧻', name: 'Mega Roller', desc: 'Lint sheets hold 50% more fur per level', cost: [80, 160] },
  { id: 'scoop', icon: '🥄', name: 'Big Scoop', desc: 'Carry 2 more poops per level', cost: [70, 140] },
  { id: 'broom', icon: '🧹', name: 'Wide Broom', desc: 'Sweep 30% wider per level', cost: [60, 120] },
  { id: 'shoes', icon: '👟', name: 'Comfy Sneakers', desc: 'Move 12% faster per level', cost: [90, 180] },
  { id: 'treats', icon: '🐟', name: 'Cat Treats', desc: '3 treats per shift: press T at a cat to calm it right down (5 with level 2)', cost: [100, 160] },
  { id: 'batteries', icon: '🔋', name: 'Boombox Batteries', desc: 'Dance parties recharge in 45 s instead of 75', cost: [120] },
  { id: 'feeder', icon: '🍽️', name: 'Auto-Feeder', desc: 'The food bowl tops itself up every minute', cost: [150] },
  { id: 'latches', icon: '🔒', name: 'Cabinet Latches', desc: 'Two fewer things left out to knock off', cost: [180] },
  { id: 'litterbot', icon: '🤖', name: 'Self-Cleaning Litter Box', desc: 'Rakes a poop out of the box every 45 s', cost: [220] },
  { id: 'roomba', icon: '🛸', name: 'Robo-Vacuum', desc: 'Roams the floor slowly hoovering up debris and shards', cost: [260] },
];
export const upgradeLevel = (id) => Save.d.upgrades[id] || 0;

// ---------------- achievements ----------------
export const ACHIEVEMENTS = [
  { id: 'firstWin', icon: '🏠', name: 'Made It', desc: 'Survive your first shift' },
  { id: 'gradeS', icon: '🌟', name: 'Spotless!', desc: 'Get an S grade' },
  { id: 'gradeA4', icon: '🏅', name: 'Clean Sweep', desc: 'Get an A or better on every level' },
  { id: 'allLevels', icon: '🗝️', name: 'Moving Up', desc: 'Beat all four levels' },
  { id: 'party', icon: '🪩', name: 'Party Animal', desc: 'Throw 5 dance parties' },
  { id: 'saves10', icon: '🙌', name: 'Butterfingers Begone', desc: 'Save 10 things from being knocked off (total)' },
  { id: 'combo4', icon: '🔥', name: 'On Fire', desc: 'Reach a ×4 combo' },
  { id: 'spotless3', icon: '✨', name: 'Sparkle Spree', desc: '3 Spotless moments in one shift' },
  { id: 'cuddles', icon: '💕', name: 'Cat Whisperer', desc: 'Pet every cat in one shift' },
  { id: 'untouched', icon: '🧦', name: 'Socks Intact', desc: 'Win a shift without stepping on anything sharp' },
  { id: 'hairball', icon: '🤮', name: 'Hairball Hero', desc: 'Scoop up a hairball' },
  { id: 'gift', icon: '🎁', name: 'Thanks… I Guess', desc: 'Receive a gift from Scout' },
  { id: 'phone', icon: '📞', name: 'Hello?', desc: 'Answer the phone' },
  { id: 'printer', icon: '🖨️', name: 'PC LOAD LETTER', desc: 'Cancel a runaway print job' },
  { id: 'fishing', icon: '🐟', name: 'Catch and Release', desc: 'Stop a cat fishing in the tank' },
  { id: 'storm', icon: '⛈️', name: 'Weathered It', desc: 'Get through a thunderstorm' },
  { id: 'bird', icon: '🐦', name: 'Bird Watchers', desc: 'Witness the bird at the window' },
  { id: 'photo1', icon: '📸', name: 'Say Cheese', desc: 'Take your first cat photo' },
  { id: 'photo15', icon: '🖼️', name: 'Paparazzi', desc: 'Collect 15 different photos' },
  { id: 'photoNap', icon: '😴', name: 'Caught Napping', desc: 'Photograph a cat asleep on the TV, keyboard, bathtub or egg chair' },
  { id: 'shop1', icon: '🛒', name: 'Retail Therapy', desc: 'Buy an upgrade' },
  { id: 'shop5', icon: '💸', name: 'Fully Equipped', desc: 'Own 5 upgrades' },
  { id: 'endless3', icon: '⏱️', name: 'Survivor', desc: 'Last 3 minutes in Endless mode' },
  { id: 'endless8', icon: '🏃', name: 'Marathon', desc: 'Last 8 minutes in Endless mode' },
  { id: 'meetAll', icon: '🐾', name: 'Meet the Gang', desc: 'Meet all eight cats' },
  { id: 'stars500', icon: '⭐', name: 'Star Collector', desc: 'Earn 500 stars in total' },
];
export class Achievements {
  constructor(game) { this.game = game; }
  has(id) { return !!Save.d.achievements[id]; }
  unlock(id) {
    if (this.has(id)) return;
    const a = ACHIEVEMENTS.find((q) => q.id === id);
    if (!a) return;
    Save.d.achievements[id] = Date.now();
    Save.commit();
    this.game.hud.trophy(a);
    this.game.audio.ding();
  }
}

// ---------------- photo album ----------------
// what a cat can be caught doing (first photo of each cat + kind = a new album entry)
export const PHOTO_KINDS = [
  { id: 'portrait', label: 'Portrait' }, { id: 'nap', label: 'Napping' }, { id: 'loaf', label: 'Loafing' },
  { id: 'dance', label: 'Dancing' }, { id: 'zoomies', label: 'Zoomies' }, { id: 'laser', label: 'Laser hunt' },
  { id: 'eat', label: 'Dinner time' }, { id: 'cuddle', label: 'Cuddles' }, { id: 'mischief', label: 'Caught in the act' },
  { id: 'groom', label: 'Grooming' }, { id: 'special', label: 'Favourite spot' }, { id: 'event', label: 'Big moment' },
];
export function photoKind(c) {
  const sp = c.napSpot && c.napSpot.surface ? c.napSpot.surface.name : '';
  if (c.step && c.step.dance) return ['dance', 'dancing'];
  if (c.pettedT > 0) return ['cuddle', 'getting cuddles'];
  if (['fishing', 'bird', 'tp', 'hairball', 'gift'].includes(c.activity))
    return ['event', { fishing: 'fishing in the tank', bird: 'watching a bird', tp: 'shredding the toilet roll', hairball: 'coughing up a hairball', gift: 'bringing you a gift' }[c.activity]];
  if (c.poseName === 'sleep' && /TV|keyboard|desk|bathtub|egg chair|window seat|fish tank/.test(sp)) return ['special', `asleep on ${sp}`];
  if (c.poseName === 'sleep') return ['nap', sp ? `napping on ${sp}` : 'napping'];
  if (c.poseName === 'loaf' || c.poseName === 'petLoaf') return ['loaf', 'loafing'];
  if (c.activity === 'chase') return ['laser', 'hunting the laser dot'];
  if (c.activity === 'eat') return ['eat', 'eating dinner'];
  if (c.activity === 'zoomies') return ['zoomies', 'with the zoomies'];
  if (c.windupSlot || c.poseName === 'windup' || c.poseName === 'swipe') return ['mischief', 'up to no good'];
  if (c.poseName === 'groom') return ['groom', 'grooming'];
  return ['portrait', 'posing'];
}

// ---------------- stars for a finished shift ----------------
export function shiftStars(g, grade, objectivesDone) {
  const gradeBonus = { S: 40, A: 30, B: 20, C: 12, D: 6, F: 0 }[grade] ?? 0;
  const fromScore = Math.floor(g.score / 25);
  return { fromScore, gradeBonus, objectives: objectivesDone * 15, total: fromScore + gradeBonus + objectivesDone * 15 };
}
export const randomOf = pick;
