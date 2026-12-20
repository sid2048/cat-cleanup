// Persistent progress in localStorage: stars (currency), unlocked levels, best results, upgrades,
// achievements, photo album, endless best times, cats met.
const KEY = 'catcleanup.save.v1'; // (the game's old name: kept so existing saves still load)
const DEFAULTS = () => ({
  level: 'apartment', stars: 0, unlocked: ['apartment'], best: {}, upgrades: {}, achievements: {}, photos: {},
  endless: {}, metCats: [], totals: { shifts: 0, wins: 0, poop: 0, fur: 0, saves: 0, parties: 0, photos: 0 },
});

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (d) { const base = DEFAULTS(); return { ...base, ...d, totals: { ...base.totals, ...(d.totals || {}) } }; }
  } catch (e) { /* corrupted or blocked storage: start fresh */ }
  return DEFAULTS();
}

export const Save = {
  d: load(),
  commit() { try { localStorage.setItem(KEY, JSON.stringify(this.d)); } catch (e) { /* quota or private mode */ } },
  reset() { this.d = DEFAULTS(); this.commit(); },
};
