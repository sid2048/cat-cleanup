// All the cat chaos: fur tufts, poop, stains/puddles, glass shards, knockable items.
import * as THREE from 'three';
import { PAL, PI, mat, mesh, at, box, cyl, sph, rand, pick, glassMat, setFX, SEG, canvasTex } from './gfx.js';

const SPOTLESS_MIN = 10; // tufts you must have rolled off a surface for its "spotless!" cheer
export const WEIGHTS = { fur: 0.08, poopIn: 2.5, poopOut: 6, decal: 2.6, shard: 0.25, dirt: 0.1 };
const SOIL = '#4a3426';
const POO_LENS = [0.012, 0.026, 0.04, 0.056, 0.075];        // capsule segment lengths (short nugget .. long log)
const POO_SHADES = ['#6b4329', '#5c3a24', '#7a4e30', '#634022'];
const FLY_AFTER = { out: 28, box: 45 };                    // seconds a poop sits before flies find it
const FLY_EVERY = 18, FLY_MAX = { out: 4, box: 2 };       // another fly joins every FLY_EVERY s

const SHARD_GLASS = () => mat('#eefcff', { emissive: '#4a6f7a', transparent: true, opacity: 0.9, roughness: 0.05 });

export const ITEM_TYPES = {
  glass: {
    name: 'glass', shards: 10, glass: true, liquid: '#a8d4ea',
    build() {
      const g = new THREE.Group();
      at(cyl(0.034, 0.029, 0.11, glassMat()), 0, 0.055, 0, g);
      at(cyl(0.029, 0.026, 0.065, mat('#a8d4ea', { transparent: true, opacity: 0.7 })), 0, 0.034, 0, g);
      return g;
    },
  },
  mug: {
    name: 'mug', shards: 8, liquid: '#5a3a22',
    build() {
      const g = new THREE.Group();
      const c = (this.color = pick(['#e56b6f', '#f2b134', '#6d8fc7', '#f5f2ea', '#7fb7be']));
      at(cyl(0.042, 0.038, 0.095, c), 0, 0.0475, 0, g);
      at(cyl(0.036, 0.036, 0.005, '#5a3a22'), 0, 0.088, 0, g);
      at(mesh(new THREE.TorusGeometry(0.028, 0.008, 4, 7), c), 0.045, 0.05, 0, g, 0, 0, 0);
      return g;
    },
  },
  wine: {
    name: 'wine glass', shards: 9, glass: true, liquid: '#7a1f3d',
    build() {
      const g = new THREE.Group();
      const prof = [[0, 0], [0.035, 0], [0.035, 0.006], [0.005, 0.012], [0.005, 0.09], [0.035, 0.12], [0.04, 0.17]];
      at(mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 7), glassMat()), 0, 0, 0, g);
      at(cyl(0.03, 0.012, 0.03, mat('#7a1f3d', { transparent: true, opacity: 0.85 })), 0, 0.11, 0, g);
      return g;
    },
  },
  vase: {
    name: 'vase', shards: 14, glass: true, liquid: '#a8d4ea',
    build() {
      const g = new THREE.Group();
      const prof = [[0, 0], [0.06, 0], [0.075, 0.05], [0.07, 0.12], [0.04, 0.2], [0.035, 0.24], [0.05, 0.27]];
      at(mesh(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 7), glassMat()), 0, 0, 0, g);
      at(cyl(0.004, 0.004, 0.22, PAL.leaf, 4), 0, 0.33, 0, g, 0, 0, 0.1);
      at(sph(0.035, '#e26d8a'), -0.01, 0.45, 0, g);
      return g;
    },
  },
  plate: {
    name: 'plate', shards: 10, liquid: null,
    build() {
      const g = new THREE.Group();
      this.color = '#f5f2ea';
      at(cyl(0.11, 0.08, 0.018, '#f5f2ea', 10), 0, 0.009, 0, g);
      at(sph(0.03, '#e9b44c'), 0.02, 0.025, 0.01, g).scale.set(1.4, 0.4, 1);
      return g;
    },
  },
};
// small potted plants: pot + soil + one of a few low-poly plants. They break into pot shards, dirt and leaves.
const POTS = ['#c8714b', '#c8714b', '#f1ece2', '#6d8fc7', '#e8a1a8', '#7fb7be'];
const PLANTS = {
  succulent(g, top) {
    for (let ring = 0; ring < 2; ring++) for (let i = 0; i < 7; i++) {
      const a = (i / 7) * PI * 2 + ring * 0.45, piv = new THREE.Group();
      const l = at(sph(0.03, ring ? '#9cc7a4' : '#7fb39a'), 0, 0.028, 0, piv);
      l.scale.set(0.55, 1.2, 0.35);
      at(piv, 0, top, 0, g).rotation.set(ring ? 0.55 : 1.1, a, 0, 'YXZ');
    }
    return '#7fb39a';
  },
  cactus(g, top) {
    const c = '#5d9a5a';
    at(mesh(new THREE.CapsuleGeometry(0.03, 0.09, 2, 7), c), 0, top + 0.07, 0, g);
    at(mesh(new THREE.CapsuleGeometry(0.016, 0.035, 2, 6), c), 0.04, top + 0.08, 0, g, 0, 0, -0.5);
    at(mesh(new THREE.CapsuleGeometry(0.014, 0.03, 2, 6), c), -0.035, top + 0.06, 0.01, g, 0, 0, 0.6);
    at(sph(0.016, '#f28ab2'), 0, top + 0.145, 0, g);
    return c;
  },
  snake(g, top) {
    for (let i = 0; i < 5; i++) {
      const piv = new THREE.Group(), h = rand(0.13, 0.2);
      const b = at(sph(0.5, i % 2 ? '#4f8a4b' : '#5f9c55'), 0, h / 2, 0, piv);
      b.scale.set(0.03, h, 0.008);
      at(piv, rand(-0.02, 0.02), top, rand(-0.02, 0.02), g).rotation.set(rand(-0.25, 0.25), (i / 5) * PI, rand(-0.25, 0.25), 'YXZ');
    }
    return '#4f8a4b';
  },
  pothos(g, top) { // round leaves, some trailing over the rim
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * PI * 2, r = i % 3 === 0 ? 0.058 : 0.032, y = i % 3 === 0 ? top - 0.025 : top + rand(0.02, 0.06);
      const l = at(sph(0.025, i % 2 ? '#6fae5a' : '#8cc46a'), Math.cos(a) * r, y, Math.sin(a) * r, g);
      l.scale.set(1, 0.35, 0.8);
      l.rotation.set(rand(-0.6, 0.6), a, rand(-0.4, 0.4));
    }
    return '#6fae5a';
  },
  violet(g, top) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * PI * 2;
      const l = at(sph(0.03, '#4d7f4a'), Math.cos(a) * 0.035, top + 0.012, Math.sin(a) * 0.035, g);
      l.scale.set(1, 0.3, 0.75); l.rotation.y = -a;
    }
    for (let i = 0; i < 5; i++) at(sph(0.012, i % 2 ? '#9b6bd1' : '#b88be6'), rand(-0.025, 0.025), top + 0.04, rand(-0.025, 0.025), g);
    return '#4d7f4a';
  },
};
const PLANT_NAMES = { succulent: 'succulent', cactus: 'little cactus', snake: 'snake plant', pothos: 'pothos', violet: 'African violet' };
ITEM_TYPES.plant = {
  name: 'potted plant', shards: 5, liquid: null, plant: true,
  build() {
    const g = new THREE.Group();
    let kind;
    do kind = pick(Object.keys(PLANTS)); while (kind === ITEM_TYPES.plant.lastKind);
    ITEM_TYPES.plant.lastKind = kind;
    this.name = PLANT_NAMES[kind];
    this.color = pick(POTS);
    const H = 0.08;
    at(cyl(0.05, 0.038, H, this.color, 8), 0, H / 2, 0, g);
    at(cyl(0.054, 0.054, 0.012, this.color, 8), 0, H - 0.004, 0, g); // rim
    at(cyl(0.045, 0.045, 0.008, SOIL, 8), 0, H + 0.002, 0, g);
    this.leaf = PLANTS[kind](g, H + 0.004);
    g.scale.setScalar(1.3);
    return g;
  },
};
// ---- retro knickknacks: each has its own way of making a mess (smash) ----
const STICKERS = ['#f5f5f0', '#f2c230', '#e0402f', '#f08a24', '#2f6fd8', '#2fa35a'];
let cubeMats = null;
const cubeFaces = () => cubeMats || (cubeMats = Array.from({ length: 6 }, () => {
  const t = canvasTex(64, (g) => {
    g.fillStyle = '#141414'; g.fillRect(0, 0, 64, 64);
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) { g.fillStyle = pick(STICKERS); g.fillRect(3 + c * 20, 3 + r * 20, 18, 18); }
  });
  return new THREE.MeshStandardMaterial({ map: t, roughness: 0.4 });
}));
ITEM_TYPES.cassette = {
  name: 'cassette', shards: 0, liquid: null,
  build() {
    const g = new THREE.Group();
    this.color = pick(['#e0402f', '#2f6fd8', '#f2c230', '#2fa35a', '#ff6bb5']);
    at(box(0.1, 0.016, 0.064, '#2a2930'), 0, 0.008, 0, g);
    at(box(0.074, 0.017, 0.03, '#f2ead8'), 0, 0.008, -0.008, g);
    at(box(0.074, 0.0172, 0.008, this.color), 0, 0.008, -0.018, g);
    for (const x of [-0.021, 0.021]) at(cyl(0.008, 0.008, 0.018, '#0e0d10', 8), x, 0.008, 0.01, g);
    at(box(0.04, 0.0174, 0.012, mat('#6b5a4a', { transparent: true, opacity: 0.8 })), 0, 0.008, 0.012, g);
    g.scale.setScalar(1.3);
    return g;
  },
  smash(M, x, z) { // cracked case + tape unspooled across the floor
    M.spawnShards(x, z, 4, mat('#2a2930', { roughness: 0.4 }), { soft: true, speed: 0.8 });
    M.spawnShards(x, z, 2, mat(this.color || '#e0402f'), { soft: true, speed: 0.6 });
    M.spawnShards(x, z, 4, M.tapeMat, { soft: true, speed: 0.55, geo: () => pick(M.tapeGeos), size: () => [1, 1, 1], y: 0.004 });
    M.game.audio.clack(new THREE.Vector3(x, 0, z), 6);
    return ['📼', 'Tape everywhere…'];
  },
};
ITEM_TYPES.snowglobe = {
  name: 'snow globe', shards: 0, liquid: null,
  build() {
    const g = new THREE.Group();
    at(cyl(0.045, 0.052, 0.035, '#b5523b', 10), 0, 0.0175, 0, g);
    at(cyl(0.046, 0.046, 0.006, '#e8c35a', 10), 0, 0.034, 0, g);
    at(box(0.026, 0.02, 0.022, '#f5f2ea'), -0.008, 0.047, 0, g);
    at(mesh(new THREE.ConeGeometry(0.02, 0.016, 4), '#d2453f'), -0.008, 0.065, 0, g, 0, PI / 4);
    at(mesh(new THREE.ConeGeometry(0.012, 0.035, 6), '#2f7a4a'), 0.02, 0.055, 0.008, g);
    for (let i = 0; i < 7; i++) at(sph(0.003, '#ffffff'), rand(-0.03, 0.03), rand(0.045, 0.1), rand(-0.03, 0.03), g);
    at(sph(0.05, mat('#dff3ff', { transparent: true, opacity: 0.35, roughness: 0.05 })), 0, 0.075, 0, g);
    g.scale.setScalar(1.25);
    return g;
  },
  smash(M, x, z) { // glass, water and a whole lot of glitter
    M.addDecal('puddle', x, z, rand(0.18, 0.24), '#cfe6f0', 0.55, rand(1.1, 1.4), rand(0.8, 1.0));
    M.spawnShards(x, z, 8, SHARD_GLASS(), { glint: 1 });
    M.spawnShards(x, z, 14, () => mat(pick(['#ffffff', '#e8eef5', '#ffd6ec'])), { soft: true, glint: 0.8, speed: 0.9, size: () => [rand(0.008, 0.012), 0.004, rand(0.008, 0.012)] });
    M.spawnShards(x, z, 1, mat('#b5523b'), { soft: true, speed: 0.3, size: () => [0.05, 0.03, 0.05] });
    M.spawnShards(x, z, 1, mat('#f5f2ea'), { soft: true, speed: 0.5, size: () => [0.025, 0.02, 0.022] });
    M.game.audio.crash(new THREE.Vector3(x, 0, z));
    M.game.audio.splash(new THREE.Vector3(x, 0, z));
    return ['❄️', 'Glass, water and glitter everywhere…'];
  },
};
ITEM_TYPES.cube = {
  name: 'puzzle cube', shards: 0, liquid: null,
  build() {
    const g = new THREE.Group();
    const faces = [...cubeFaces()].sort(() => Math.random() - 0.5);
    at(mesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), faces), 0, 0.03, 0, g, 0, rand(0, PI), 0);
    return g;
  },
  smash(M, x, z) { // pops apart into little cubies that hurt to step on
    M.spawnShards(x, z, 9, () => mat(pick(STICKERS), { roughness: 0.4 }), {
      glint: 0, speed: 0.9, geo: () => M.cubieGeo, size: () => [0.024, 0.024, 0.024], y: 0.012, hurt: 'Stepped on a puzzle cube piece!',
    });
    M.game.audio.clack(new THREE.Vector3(x, 0, z), 12);
    return ['🧩', 'It popped apart…'];
  },
};
const ITEM_BAG = ['glass', 'glass', 'mug', 'mug', 'wine', 'plate', 'vase', 'plant', 'cassette', 'snowglobe', 'cube'];

// ---- room-specific knickknacks (bedroom, bathroom, office); slots pick from these with `kinds` ----
ITEM_TYPES.perfume = {
  name: 'perfume bottle', shards: 0, liquid: null,
  build() {
    const g = new THREE.Group();
    this.color = pick(['#ff8fc8', '#c39bff', '#ffd27a']);
    at(box(0.05, 0.06, 0.03, mat(this.color, { transparent: true, opacity: 0.7, roughness: 0.05 })), 0, 0.03, 0, g);
    at(cyl(0.008, 0.01, 0.015, '#e8c35a', 8), 0, 0.068, 0, g);
    at(sph(0.014, '#2a2930'), 0, 0.085, 0, g).scale.set(1, 0.8, 1);
    g.scale.setScalar(1.3);
    return g;
  },
  smash(M, x, z) {
    M.addDecal('puddle', x, z, rand(0.16, 0.22), this.color || '#ff8fc8', 0.45, 1.2, 0.9);
    M.spawnShards(x, z, 7, SHARD_GLASS(), { glint: 1 });
    M.game.audio.crash(new THREE.Vector3(x, 0, z));
    return ['🌸', 'The whole room smells like flowers…'];
  },
};
ITEM_TYPES.alarm = {
  name: 'alarm clock', shards: 0, liquid: null,
  build() {
    const g = new THREE.Group();
    this.color = pick(['#e0402f', '#2f6fd8', '#f2c230']);
    at(cyl(0.045, 0.045, 0.03, this.color, 14), 0, 0.05, 0, g, PI / 2);
    at(cyl(0.038, 0.038, 0.004, '#f5f2ea', 14), 0, 0.05, 0.016, g, PI / 2);
    for (const sx of [-1, 1]) { at(sph(0.02, '#c5ccd4'), sx * 0.03, 0.095, 0, g).scale.set(1, 0.6, 1); at(cyl(0.004, 0.004, 0.025, '#2a2930', 4), sx * 0.03, 0.012, 0, g, 0, 0, sx * 0.3); }
    at(box(0.002, 0.026, 0.002, '#2a2930'), 0, 0.058, 0.019, g);
    at(box(0.02, 0.002, 0.002, '#2a2930'), 0.008, 0.05, 0.019, g);
    g.scale.setScalar(1.2);
    return g;
  },
  smash(M, x, z) { // bells, springs and little gears that hurt to step on
    M.spawnShards(x, z, 4, mat(this.color || '#e0402f'), { glint: 0.4, hurt: 'Stepped on a clock spring!' });
    M.spawnShards(x, z, 6, mat('#c5ccd4', { metalness: 0.6, roughness: 0.3 }), { glint: 0.9, speed: 1.0, geo: () => M.cubieGeo, size: () => [0.014, 0.004, 0.014], hurt: 'Ow, a tiny gear!' });
    M.game.audio.clack(new THREE.Vector3(x, 0, z), 9);
    M.game.audio.ding();
    return ['⏰', 'Brrring… springs everywhere!'];
  },
};
ITEM_TYPES.lotion = {
  name: 'lotion bottle', shards: 0, liquid: null,
  build() {
    const g = new THREE.Group();
    this.color = pick(['#bfe3d0', '#f5d5b0', '#d6e4f5']);
    at(cyl(0.025, 0.028, 0.11, this.color, 10), 0, 0.055, 0, g);
    at(cyl(0.01, 0.013, 0.02, '#f5f2ea', 8), 0, 0.12, 0, g);
    at(box(0.035, 0.008, 0.01, '#f5f2ea'), 0.012, 0.135, 0, g);
    at(box(0.03, 0.04, 0.002, '#ffffff'), 0, 0.055, 0.026, g);
    return g;
  },
  smash(M, x, z) { // plastic: it doesn't break, it just squirts everywhere
    M.addDecal('puddle', x, z, rand(0.2, 0.26), '#f6f1e4', 0.75, rand(1.2, 1.5), 0.9);
    M.spawnShards(x, z, 1, mat(this.color || '#bfe3d0'), { soft: true, speed: 0.4, size: () => [0.03, 0.06, 0.03] });
    M.game.audio.splash(new THREE.Vector3(x, 0, z));
    return ['🧴', 'Squirted lotion all over the floor…'];
  },
};
ITEM_TYPES.toothcup = {
  name: 'toothbrush cup', shards: 0, liquid: null,
  build() {
    const g = new THREE.Group();
    at(cyl(0.03, 0.026, 0.08, glassMat(), 10), 0, 0.04, 0, g);
    for (const [c, a] of [['#3d9be9', 0.2], ['#f06292', -0.25]]) at(box(0.008, 0.13, 0.006, c), Math.sin(a) * 0.02, 0.1, 0, g, 0, 0, a);
    return g;
  },
  smash(M, x, z) {
    M.spawnShards(x, z, 8, SHARD_GLASS(), { glint: 1 });
    M.spawnShards(x, z, 2, () => mat(pick(['#3d9be9', '#f06292'])), { soft: true, speed: 0.8, size: () => [0.008, 0.006, 0.12] });
    M.game.audio.crash(new THREE.Vector3(x, 0, z));
    return ['🪥', 'Toothbrushes on the floor. Gross.'];
  },
};
ITEM_TYPES.frame = {
  name: 'photo frame', shards: 0, liquid: null,
  build() {
    const g = new THREE.Group();
    at(box(0.12, 0.09, 0.012, '#c8955f'), 0, 0.05, 0, g, -0.2);
    at(box(0.1, 0.07, 0.002, pick(['#7fb7be', '#f4a259', '#e26d8a'])), 0, 0.05, 0.007, g, -0.2);
    at(box(0.01, 0.07, 0.04, '#c8955f'), 0, 0.035, -0.02, g, 0.3);
    return g;
  },
  smash(M, x, z) {
    M.spawnShards(x, z, 7, SHARD_GLASS(), { glint: 1 });
    M.spawnShards(x, z, 1, mat('#7fb7be'), { soft: true, speed: 0.6, size: () => [0.09, 0.002, 0.065] });
    M.spawnShards(x, z, 2, mat('#c8955f'), { soft: true, speed: 0.6, size: () => [0.12, 0.01, 0.012] });
    M.game.audio.crash(new THREE.Vector3(x, 0, z));
    return ['🖼️', 'Glass all over the floor…'];
  },
};
ITEM_TYPES.pencup = {
  name: 'pen cup', shards: 0, liquid: null,
  build() {
    const g = new THREE.Group();
    at(cyl(0.035, 0.035, 0.09, '#2a2930', 10), 0, 0.045, 0, g);
    for (let i = 0; i < 6; i++) at(cyl(0.004, 0.004, 0.14, pick(['#f2c230', '#e0402f', '#2f6fd8', '#2fa35a']), 5), rand(-0.02, 0.02), 0.11, rand(-0.02, 0.02), g, rand(-0.2, 0.2), 0, rand(-0.2, 0.2));
    return g;
  },
  smash(M, x, z) { // pens and pencils roll everywhere (they're debris, not dangerous)
    M.spawnShards(x, z, 8, () => mat(pick(['#f2c230', '#e0402f', '#2f6fd8', '#2fa35a'])), { soft: true, speed: 1.3, size: () => [0.008, 0.008, 0.13] });
    M.spawnShards(x, z, 1, mat('#2a2930'), { soft: true, speed: 0.4, size: () => [0.05, 0.06, 0.05] });
    M.game.audio.clack(new THREE.Vector3(x, 0, z), 8);
    return ['✏️', 'Pens rolling everywhere…'];
  },
};
ITEM_TYPES.globe = {
  name: 'desk globe', shards: 0, liquid: null,
  build() {
    const g = new THREE.Group();
    at(cyl(0.035, 0.045, 0.012, '#5a3a24', 10), 0, 0.006, 0, g);
    at(cyl(0.004, 0.004, 0.06, '#c5ccd4', 5), 0, 0.04, 0, g);
    at(sph(0.05, '#3d7fd9'), 0, 0.1, 0, g, 0.4);
    for (let i = 0; i < 5; i++) at(sph(0.02, '#5aa55a'), Math.cos(i * 1.3) * 0.04, 0.1 + Math.sin(i * 2.1) * 0.025, Math.sin(i * 1.3) * 0.04, g).scale.set(1, 0.7, 0.5);
    return g;
  },
  smash(M, x, z) {
    M.spawnShards(x, z, 5, () => mat(pick(['#3d7fd9', '#5aa55a'])), { soft: true, speed: 0.9, size: () => [0.05, 0.02, 0.04] });
    M.spawnShards(x, z, 1, mat('#5a3a24'), { soft: true, speed: 0.3, size: () => [0.07, 0.012, 0.07] });
    M.game.audio.clack(new THREE.Vector3(x, 0, z), 5);
    return ['🌍', 'The world fell apart…'];
  },
};
ITEM_TYPES.trophy = {
  name: 'trophy', shards: 0, liquid: null,
  build() {
    const g = new THREE.Group();
    at(box(0.06, 0.02, 0.06, '#2a2930'), 0, 0.01, 0, g);
    at(cyl(0.008, 0.012, 0.05, '#e8c35a', 6), 0, 0.045, 0, g);
    at(cyl(0.035, 0.012, 0.05, mat('#e8c35a', { metalness: 0.6, roughness: 0.3 }), 10), 0, 0.095, 0, g);
    return g;
  },
  smash(M, x, z) {
    M.spawnShards(x, z, 5, mat('#e8c35a', { metalness: 0.6, roughness: 0.3 }), { glint: 0.9, hurt: 'Stepped on a trophy shard!' });
    M.spawnShards(x, z, 1, mat('#2a2930'), { soft: true, speed: 0.3, size: () => [0.06, 0.02, 0.06] });
    M.game.audio.clack(new THREE.Vector3(x, 0, z), 6);
    return ['🏆', 'Second place now…'];
  },
};

export class Messes {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    // fur: one instanced mesh
    this.furMax = 2000;
    this.fur = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 5, 3), mat('#ffffff', { roughness: 1 }), this.furMax);
    this.fur.frustumCulled = false;
    this.fur.receiveShadow = true;
    this.furPos = new Float32Array(this.furMax * 3);
    this.furAlive = new Uint8Array(this.furMax);
    this.furFree = [];
    // per-surface tuft counts (couch seats share a name, so they count as one surface)
    this.furGroupOf = new Array(this.furMax).fill(null);
    this.furGroups = new Map();
    const zero = new THREE.Matrix4().makeScale(0, 0, 0), white = new THREE.Color(1, 1, 1);
    for (let i = 0; i < this.furMax; i++) { this.fur.setMatrixAt(i, zero); this.fur.setColorAt(i, white); }
    setFX(this.fur);
    this.scene.add(this.fur);
    this.dummy = new THREE.Object3D();

    this.shardGeo = new THREE.TetrahedronGeometry(1);
    this.cubieGeo = new THREE.BoxGeometry(1, 1, 1);
    // unspooled cassette tape: a few flat squiggly ribbons lying on the floor
    this.tapeMat = new THREE.MeshStandardMaterial({ color: '#3a2418', roughness: 0.3, metalness: 0.2, side: THREE.DoubleSide });
    const ribbon = (w, step, n) => {
      const pts = [new THREE.Vector3()];
      let a = rand(0, PI * 2);
      for (let i = 0; i < n; i++) { a += rand(-1.6, 1.6); pts.push(pts[i].clone().add(new THREE.Vector3(Math.cos(a) * step, 0, Math.sin(a) * step))); }
      const c = new THREE.CatmullRomCurve3(pts), N = 60, pos = [], idx = [];
      for (let i = 0; i <= N; i++) {
        const p = c.getPointAt(i / N), tn = c.getTangentAt(i / N), side = new THREE.Vector3(-tn.z, 0, tn.x).multiplyScalar(w);
        const y = 0.002 + Math.sin(i * 0.9) * 0.0015;
        pos.push(p.x + side.x, y, p.z + side.z, p.x - side.x, y, p.z - side.z);
        if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      geo.center();
      return geo;
    };
    this.tapeGeos = Array.from({ length: 4 }, () => ribbon(0.008, 0.085, 7));
    this.tpGeos = Array.from({ length: 4 }, () => ribbon(0.045, 0.12, 6));
    this.giftGeos = {
      mouse: new THREE.SphereGeometry(0.03, 6, 4).scale(0.8, 0.7, 1.4),
      leaf: new THREE.SphereGeometry(0.05, 6, 3).scale(0.6, 0.08, 1),
      cap: new THREE.CylinderGeometry(0.016, 0.016, 0.008, 10),
      tie: new THREE.TorusGeometry(0.02, 0.005, 4, 10).rotateX(Math.PI / 2),
    };
    this.poopGeos = POO_LENS.map((l) => new THREE.CapsuleGeometry(0.018, l, ...SEG.cap));
    this.poopRing = new THREE.TorusGeometry(0.03, 0.015, 5, 9);
    this.poopTip = new THREE.ConeGeometry(0.014, 0.03, 6);
    // a wavy stink line, faded at both ends (two variants so neighbouring lines don't match)
    this.stinkTex = [0, 1].map((v) => {
      const t = canvasTex(64, (g2, sz) => {
        const grad = g2.createLinearGradient(0, sz, 0, 0);
        grad.addColorStop(0, 'rgba(255,255,255,0)'); grad.addColorStop(0.25, 'rgba(255,255,255,1)');
        grad.addColorStop(0.7, 'rgba(255,255,255,0.9)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
        g2.strokeStyle = grad; g2.lineWidth = 8; g2.lineCap = 'round';
        g2.beginPath();
        for (let y = sz - 2; y >= 2; y -= 2) {
          const x = sz / 2 + Math.sin((y / sz) * PI * 2.2 + v * PI) * sz * 0.22;
          y === sz - 2 ? g2.moveTo(x, y) : g2.lineTo(x, y);
        }
        g2.stroke();
      });
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      return t;
    });
    this.flyGeo = {
      body: new THREE.SphereGeometry(0.006, 6, 4).scale(1, 0.85, 1.5),
      head: new THREE.SphereGeometry(0.0042, 6, 4),
      wing: new THREE.PlaneGeometry(0.011, 0.016).rotateX(-PI / 2).translate(0.0055, 0, -0.005),
    };
    this.leavingFlies = []; this.boxFlyNoted = false; this.flyNoteAt = -99;
    this.poops = [];
    this.decals = [];
    this.shards = [];
    this.falling = [];

    // areas that get a "✨ Spotless!" cheer when the player clears the last of their mess
    // (peak = biggest mess since it was last clean; it must reach `min` to be worth celebrating)
    // the level's floor zones (e.g. the tiled kitchen floor) cheer when the last shard/spill on them is cleaned
    const inR = (r, p, m = 0) => p.x > r.minX - m && p.x < r.maxX + m && p.z > r.minZ - m && p.z < r.maxZ + m;
    this.zones = [
      { key: 'litter', thing: 'litter box', min: 1, peak: 0, at: () => this.game.world.litter.center,
        count: () => this.poopsInBox() },
      ...(this.game.world.zones || []).map((z) => ({
        key: z.key, thing: z.thing, quips: z.quips, min: z.min ?? 5, peak: 0, area: z.area ?? 1.2,
        inside: (p, m) => inR(z.rect, p, m),
        count: () => this.shards.reduce((n, s) => n + inR(z.rect, s.pos), 0) + 4 * this.decals.reduce((n, d) => n + inR(z.rect, d.pos), 0),
      })),
    ];

    // glints: one additive sparkle per shard, twinkling as you move, so glass reads on any floor
    this.glintMax = 400;
    const gg = new THREE.BufferGeometry();
    for (const k of ['position', 'color'])
      gg.setAttribute(k, new THREE.BufferAttribute(new Float32Array(this.glintMax * 3), 3).setUsage(THREE.DynamicDrawUsage));
    gg.setDrawRange(0, 0);
    const star = canvasTex(64, (g, sz) => {
      const c = sz / 2;
      const rg = g.createRadialGradient(c, c, 0, c, c, c);
      rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.18, 'rgba(255,255,255,0.7)'); rg.addColorStop(0.5, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, sz, sz);
      g.fillStyle = 'rgba(255,255,255,0.85)';
      g.beginPath(); g.moveTo(c, 0); g.lineTo(c + 2.5, c); g.lineTo(c, sz); g.lineTo(c - 2.5, c); g.fill();
      g.beginPath(); g.moveTo(0, c); g.lineTo(c, c - 2.5); g.lineTo(sz, c); g.lineTo(c, c + 2.5); g.fill();
    });
    this.glints = new THREE.Points(gg, new THREE.PointsMaterial({
      size: 0.1, map: star, vertexColors: true, transparent: true, depthWrite: false,
      blending: THREE.AdditiveBlending, toneMapped: false,
    }));
    this.glints.frustumCulled = false;
    this.glints.renderOrder = 2;
    setFX(this.glints);
    this.scene.add(this.glints);
    this.t = 0;
  }

  reset() {
    for (const p of this.poops) {
      this.scene.remove(p.group);
      for (const l of p.smell) { this.scene.remove(l.sp); l.sp.material.dispose(); }
      for (const f of p.flies) this.scene.remove(f.g);
    }
    for (const f of this.leavingFlies) this.scene.remove(f.g);
    this.leavingFlies = []; this.boxFlyNoted = false; this.flyNoteAt = -99;
    for (const d of this.decals) this.scene.remove(d.mesh);
    for (const s of this.shards) this.scene.remove(s.mesh);
    for (const f of this.falling) this.scene.remove(f.mesh);
    for (const s of this.game.world.slots) {
      if (s.item) this.scene.remove(s.item.mesh);
      s.item = null; s.reservedBy = null; s.refillT = rand(5, 30);
    }
    this.poops = []; this.decals = []; this.shards = []; this.falling = [];
    this.glints.geometry.setDrawRange(0, 0);
    for (const z of this.zones) z.peak = 0;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    this.furFree = [];
    for (let i = this.furMax - 1; i >= 0; i--) { this.furAlive[i] = 0; this.fur.setMatrixAt(i, zero); this.furFree.push(i); this.furGroupOf[i] = null; }
    this.furGroups.clear();
    this.furCount = 0;
    this.fur.instanceMatrix.needsUpdate = true;
  }

  // ---------------- fur ----------------
  spawnFur(surface, cx, cz, radius, colors, n = 1) {
    for (let k = 0; k < n; k++) {
      if (!this.furFree.length) return;
      let x, z;
      for (let t = 0; t < 8; t++) {
        const a = rand(0, PI * 2), r = Math.sqrt(Math.random()) * radius;
        x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r;
        if (surface.circle) {
          const c = surface.circle;
          if (Math.hypot(x - c.x, z - c.z) <= c.r) break;
        } else if (x > surface.minX && x < surface.maxX && z > surface.minZ && z < surface.maxZ &&
          !(surface.exclude || []).some((e) => x > e.minX && x < e.maxX && z > e.minZ && z < e.maxZ)) break;
        x = undefined;
      }
      if (x === undefined) continue;
      const i = this.furFree.pop();
      this.furAlive[i] = 1;
      let grp = this.furGroups.get(surface.name);
      if (!grp) this.furGroups.set(surface.name, (grp = { name: surface.name, count: 0, rolled: 0 }));
      grp.count++;
      this.furGroupOf[i] = grp;
      this.furPos.set([x, surface.y + 0.004, z], i * 3);
      const d = this.dummy, s = rand(0.7, 1.35);
      d.position.set(x, surface.y + 0.004, z);
      d.rotation.set(0, rand(0, PI * 2), rand(-0.15, 0.15));
      d.scale.set(0.03 * s, 0.007 * s, 0.013 * s);
      d.updateMatrix();
      this.fur.setMatrixAt(i, d.matrix);
      this.fur.setColorAt(i, new THREE.Color(pick(colors)).multiplyScalar(rand(0.85, 1.1)));
      this.furCount++;
    }
    this.fur.instanceMatrix.needsUpdate = true;
    this.fur.instanceColor.needsUpdate = true;
  }
  removeFurNear(p, r, max = Infinity, rolled = false) {
    let n = 0;
    const r2 = r * r, zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.furMax && n < max; i++) {
      if (!this.furAlive[i]) continue;
      const dx = this.furPos[i * 3] - p.x, dy = this.furPos[i * 3 + 1] - p.y, dz = this.furPos[i * 3 + 2] - p.z;
      if (dx * dx + dy * dy * 4 + dz * dz < r2) {
        this.furAlive[i] = 0;
        this.fur.setMatrixAt(i, zero);
        this.furFree.push(i);
        this.unFur(i, rolled);
        n++;
      }
    }
    if (n) { this.furCount -= n; this.fur.instanceMatrix.needsUpdate = true; }
    return n;
  }

  // fur under a line segment (the lint roller's contact line), within r of it
  removeFurSegment(a, b, r, max = Infinity, rolled = true) {
    let n = 0;
    this.cleared = [];
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    const abx = b.x - a.x, abz = b.z - a.z, L2 = abx * abx + abz * abz || 1e-6;
    for (let i = 0; i < this.furMax && n < max; i++) {
      if (!this.furAlive[i]) continue;
      const x = this.furPos[i * 3], y = this.furPos[i * 3 + 1], z = this.furPos[i * 3 + 2];
      if (Math.abs(y - a.y) > 0.05) continue;
      const t = Math.max(0, Math.min(1, ((x - a.x) * abx + (z - a.z) * abz) / L2));
      const dx = x - (a.x + abx * t), dz = z - (a.z + abz * t);
      if (dx * dx + dz * dz < r * r) {
        this.furAlive[i] = 0;
        this.fur.setMatrixAt(i, zero);
        this.furFree.push(i);
        this.unFur(i, rolled);
        n++;
      }
    }
    if (n) { this.furCount -= n; this.fur.instanceMatrix.needsUpdate = true; }
    const cleared = this.cleared;
    this.cleared = null;
    for (const g of cleared) this.game.surfaceSpotless(g.name, a);
    return n;
  }
  // a tuft left its surface; a surface the player rolled clean (with real effort) gets celebrated
  unFur(i, rolled) {
    const g = this.furGroupOf[i];
    this.furGroupOf[i] = null;
    if (!g) return;
    g.count--;
    if (rolled) g.rolled++;
    if (g.count <= 0) {
      if (g.rolled >= SPOTLESS_MIN && this.cleared) this.cleared.push(g);
      g.rolled = 0;
    }
  }

  // ---------------- poop ----------------
  // Every poop is different: nuggets, a single log, a bent chain of segments, or (rarely) a swirl,
  // at a random overall size and shade. It stinks (rising smell lines) and, left too long, draws flies.
  spawnPoop(pos, inBox, cat = null, kind = 'poop') {
    const g = new THREE.Group();
    const hb = kind === 'hairball';
    const size = hb ? rand(0.8, 1.0) : Math.random() < 0.3 ? rand(0.7, 0.9) : Math.random() < 0.7 ? rand(0.9, 1.15) : rand(1.15, 1.45);
    const color = pick(POO_SHADES);
    const r = 0.018;
    let ext = 0.06; // rough footprint radius (for the stain)
    const style = hb ? -1 : Math.random();
    if (hb) {
      // a wet, lumpy sausage of fur, with a few loose strands in the cat's colour
      const wet = mat('#6e5e3c', { roughness: 0.15, metalness: 0.1 });
      for (let i = 0; i < 3; i++) at(sph(0.022, wet), (i - 1) * 0.022, 0.012, rand(-0.006, 0.006), g).scale.set(1.2, 0.6, 0.9);
      const fc = cat ? cat.def.base : '#f4f1ec';
      for (let i = 0; i < 5; i++) at(cyl(0.0025, 0.0025, rand(0.04, 0.07), fc, 3), rand(-0.03, 0.03), 0.018, rand(-0.015, 0.015), g, PI / 2 + rand(-0.3, 0.3), rand(0, PI), 0);
      ext = 0.05;
    } else if (style < 0.22) {
      // nuggets: a little scatter of short round bits
      const n = 3 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        const c = mesh(this.poopGeos[Math.random() < 0.6 ? 0 : 1], color);
        const t = rand(0.65, 0.95), a = rand(0, PI * 2), d = rand(0, 0.045);
        c.scale.set(t, 1, t);
        at(c, Math.cos(a) * d, r * t, Math.sin(a) * d, g, 0, rand(0, PI * 2), PI / 2 + rand(-0.3, 0.3));
      }
      ext = 0.06;
    } else if (style < 0.9) {
      // logs: 1–4 segments, each a random length, meandering and slightly overlapping
      const segs = style < 0.4 ? 1 : 1 + Math.ceil(Math.random() * 3);
      const pieces = [];
      let x = 0, z = 0, a = rand(0, PI * 2);
      for (let i = 0; i < segs; i++) {
        const gi = segs === 1 ? 2 + Math.floor(Math.random() * 3) : 1 + Math.floor(Math.random() * 3);
        const len = POO_LENS[gi] + 2 * r;
        const t = rand(0.85, 1.1) * (i === segs - 1 && segs > 1 ? 0.85 : 1); // the last one tapers
        const cx = x + Math.cos(a) * len / 2, cz = z + Math.sin(a) * len / 2;
        const c = mesh(this.poopGeos[gi], color);
        c.scale.set(t, 1, t);
        at(c, cx, r * t + (i % 2) * 0.004, cz, g, 0, -a, PI / 2 + rand(-0.15, 0.15));
        pieces.push(c);
        x += Math.cos(a) * len * 0.78; z += Math.sin(a) * len * 0.78;
        a += rand(-1.1, 1.1);
      }
      // center the chain on the drop point
      const cx = x / 2, cz = z / 2;
      for (const c of pieces) { c.position.x -= cx; c.position.z -= cz; }
      ext = Math.max(0.05, Math.hypot(x, z) / 2 + 0.03);
    } else {
      // the classic swirl: stacked shrinking rings and a curl on top
      for (let i = 0; i < 3; i++) {
        const R = 0.034 - i * 0.01, tr = 0.016 - i * 0.002;
        const c = mesh(this.poopRing, color);
        c.scale.set(R / 0.03, R / 0.03, tr / 0.015);
        at(c, 0, tr + i * 0.022, 0, g, PI / 2, 0, rand(0, PI * 2));
      }
      at(mesh(this.poopTip, color), 0, 0.072, 0, g, rand(-0.3, 0.3), 0, rand(-0.4, 0.4));
      ext = 0.06;
    }
    g.scale.setScalar(size);
    g.rotation.y = rand(0, PI * 2);
    g.position.copy(pos);
    g.position.y += inBox ? -0.004 * size : 0.002;
    const poop = { group: g, pos: g.position.clone(), inBox, stain: null, size, age: 0, smell: [], flies: [], fliesNoted: false, cat, kind };
    g.userData.kind = 'poop';
    g.userData.poop = poop;
    this.scene.add(g);
    this.poops.push(poop);
    // stink lines: 3 outside the box, 2 in it (the litter covers some of it)
    for (let i = 0, n = inBox ? 2 : 3; i < n; i++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this.stinkTex[i % 2], color: '#bcd35c', transparent: true, opacity: 0, depthWrite: false,
      }));
      sp.center.set(0.5, 0);
      setFX(sp);
      this.scene.add(sp);
      poop.smell.push({ sp, phase: i / n + rand(-0.08, 0.08), dx: (i - (n - 1) / 2) * 0.05 * size + rand(-0.01, 0.01), dz: rand(-0.02, 0.02), rate: rand(0.32, 0.42) });
    }
    if (!inBox) {
      poop.stain = this.addDecal('stain', pos.x, pos.z, Math.max(0.1, ext * size * 1.25), hb ? '#8a7a42' : PAL.stain, 0.55, 1.2, 0.9);
      if (cat && !hb) this.game.stats.outside = (this.game.stats.outside || 0) + 1;
      if (cat) this.game.notify(hb ? `🤮 ${cat.name} coughed up a hairball! Scoop it, then spray` : `💩 ${cat.name} pooped outside the litter box!`);
    }
    return poop;
  }
  poopsInBox() { return this.poops.filter((p) => p.inBox).length; }
  poopNear(p, r) {
    let best = null, bd = r;
    for (const q of this.poops) {
      const d = Math.hypot(q.pos.x - p.x, q.pos.z - p.z);
      if (d < bd) { bd = d; best = q; }
    }
    return best;
  }
  removePoop(poop) {
    this.scene.remove(poop.group);
    for (const l of poop.smell) { this.scene.remove(l.sp); l.sp.material.dispose(); }
    // the flies scatter instead of vanishing
    for (const f of poop.flies) { f.leaving = 0; f.vel.set(rand(-1, 1), rand(0.8, 1.4), rand(-1, 1)); this.leavingFlies.push(f); }
    poop.flies = [];
    this.poops = this.poops.filter((p) => p !== poop);
    if (poop.inBox && !this.poopsInBox()) this.boxFlyNoted = false;
    if (poop.inBox) this.checkZone('litter', poop.pos);
  }

  // ---------------- stains & puddles ----------------
  addDecal(kind, x, z, r, color, opacity, sx = 1, sz = 1) {
    const m = new THREE.Mesh(new THREE.CircleGeometry(r, 10), new THREE.MeshStandardMaterial({
      color, transparent: true, opacity, roughness: kind === 'puddle' ? 0.1 : 0.9, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    }));
    m.rotation.set(-PI / 2, 0, rand(0, PI * 2));
    m.scale.set(sx, sz, 1);
    m.position.set(x, 0.006 + this.game.world.floorY(x, z), z);
    m.receiveShadow = true;
    setFX(m);
    this.scene.add(m);
    const d = { kind, mesh: m, pos: new THREE.Vector3(x, 0, z), amount: 1, base: opacity, r: r * Math.max(sx, sz) };
    this.decals.push(d);
    return d;
  }
  decalNear(p, r) {
    let best = null, bd = Infinity;
    for (const d of this.decals) {
      const dist = Math.hypot(d.pos.x - p.x, d.pos.z - p.z);
      if (dist < r + d.r && dist < bd) { bd = dist; best = d; }
    }
    return best;
  }
  scrubDecal(d, amt) {
    d.amount -= amt;
    d.mesh.material.opacity = d.base * Math.max(0, d.amount);
    const s = 0.6 + 0.4 * Math.max(0, d.amount);
    d.mesh.scale.multiplyScalar(1 - (1 - s) * 0.02);
    if (d.amount <= 0) {
      this.scene.remove(d.mesh);
      this.decals = this.decals.filter((x) => x !== d);
      this.checkFloorZones(d.pos);
      return true;
    }
    return false;
  }

  // ---------------- shards ----------------
  // Debris that gets swept + dustpanned. o: { soft (harmless, counts as dirt), glint (sparkle 0..1), speed,
  // geo/size (functions for custom pieces), hurt (what the "Ouch!" says when you step on it) }. material may be a function.
  spawnShards(x, z, n, material, o = {}) {
    const soft = !!o.soft, speed = o.speed ?? 1, glint = o.glint ?? (soft ? 0 : 0.6);
    const hurt = soft ? null : (o.hurt || 'Glass!');
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(o.geo ? o.geo() : this.shardGeo, typeof material === 'function' ? material() : material);
      if (o.size) m.scale.set(...o.size());
      else if (soft) m.scale.set(rand(0.024, 0.042), rand(0.016, 0.028), rand(0.022, 0.04));
      else m.scale.set(rand(0.03, 0.065), rand(0.008, 0.016), rand(0.025, 0.055));
      if (o.geo) m.rotation.set(0, rand(0, PI * 2), 0); // custom pieces (tape, cubies) lie flat
      else m.rotation.set(rand(-0.2, 0.2), rand(0, PI * 2), rand(-0.2, 0.2));
      m.position.set(x, (o.y ?? 0.008) + this.game.world.floorY(x, z), z);
      setFX(m);
      this.scene.add(m);
      const a = rand(0, PI * 2), sp = rand(0.6, 2.4) * speed;
      this.shards.push({ mesh: m, pos: m.position, vel: new THREE.Vector3(Math.cos(a) * sp, 0, Math.sin(a) * sp), spin: rand(-8, 8),
        soft, hurt, glint, phase: rand(0, PI * 2), rate: rand(1.5, 3.5), fx: rand(6, 11), fz: rand(6, 11) });
    }
  }
  // the first sharp thing underfoot (its "Ouch!" text), or null
  hurtNear(p, r) {
    for (const s of this.shards) if (s.hurt && Math.hypot(s.pos.x - p.x, s.pos.z - p.z) < r) return s.hurt;
    return null;
  }
  shardsNear(p, r, sharpOnly = false) {
    let n = 0;
    for (const s of this.shards) if ((!sharpOnly || !s.soft) && Math.hypot(s.pos.x - p.x, s.pos.z - p.z) < r) n++;
    return n;
  }
  sweep(p, r, dt) {
    let moved = 0;
    for (const s of this.shards) {
      const dx = p.x - s.pos.x, dz = p.z - s.pos.z, d = Math.hypot(dx, dz);
      if (d < r && d > 0.05) {
        const step = Math.min(d - 0.04, 1.3 * dt), y0 = s.pos.y - this.game.world.floorY(s.pos.x, s.pos.z);
        s.pos.x += (dx / d) * step + rand(-0.01, 0.01);
        s.pos.z += (dz / d) * step + rand(-0.01, 0.01);
        s.pos.y = y0 + this.game.world.floorY(s.pos.x, s.pos.z);
        s.mesh.rotation.y += rand(-0.3, 0.3);
        moved++;
      }
    }
    return moved;
  }
  collectShards(p, r, max) {
    let n = 0;
    this.shards = this.shards.filter((s) => {
      if (n < max && Math.hypot(s.pos.x - p.x, s.pos.z - p.z) < r) { this.scene.remove(s.mesh); n++; return false; }
      return true;
    });
    if (n) this.checkFloorZones(p);
    return n;
  }

  // ---------------- knockable items ----------------
  spawnItem(slot, typeName = pick(slot.plants === 'only' ? ['plant'] : slot.kinds ? slot.kinds : slot.plants === 'often' ? [...ITEM_BAG, 'plant', 'plant', 'plant'] : ITEM_BAG)) {
    const type = Object.create(ITEM_TYPES[typeName]);
    const m = type.build();
    m.traverse((o) => { if (o.isMesh) o.castShadow = true; });
    m.position.copy(slot.itemPos);
    m.rotation.y = rand(0, PI * 2);
    this.scene.add(m);
    slot.item = { type, mesh: m, slot, falling: false, vel: new THREE.Vector3(), spin: new THREE.Vector3() };
  }
  knock(slot, cat) {
    const it = slot.item;
    if (!it) return;
    slot.item = null;
    slot.refillT = slot.plants === 'only' ? rand(60, 90) : rand(30, 50); // replacing a plant takes longer than a dish
    it.falling = true;
    it.cat = cat;
    it.vel.copy(slot.push).multiplyScalar(rand(1.3, 1.8));
    it.vel.y = 1.1;
    it.spin.set(rand(-9, 9), rand(-4, 4), rand(-9, 9));
    this.falling.push(it);
    this.game.audio.swipe(slot.itemPos);
  }
  breakAt(x, z, typeName) {
    const t = ITEM_TYPES[typeName];
    if (t.liquid) this.addDecal('puddle', x, z, 0.26, t.liquid, 0.65, 1.3, 0.9);
    if (t.smash) { t.smash.call(Object.create(t), this, x, z); return; }
    this.spawnShards(x, z, t.shards, t.glass ? SHARD_GLASS() : mat(t.plant ? '#c8714b' : '#f5f2ea'),
      { glint: t.glass ? 1 : 0.6, hurt: t.glass ? 'Glass!' : t.plant ? 'Pot shard!' : 'Broken china!' });
    if (t.plant) this.spillDirt(x, z, '#6fae5a');
  }
  // the hunter's offerings: a single (harmless) thing at your feet, swept up like any other debris
  spawnGift(cat) {
    const G = pick([
      ['a toy mouse', '#9aa0a8', () => this.giftGeos.mouse, [1, 1, 1]],
      ['a sock', pick(['#e56b6f', '#86b3d1', '#f2b134', '#ffffff']), () => this.cubieGeo, [0.07, 0.02, 0.18]],
      ['a leaf from the garden', '#6fae5a', () => this.giftGeos.leaf, [1, 1, 1]],
      ['a bottle cap', '#d2453f', () => this.giftGeos.cap, [1, 1, 1]],
      ['a hair tie', '#2a2930', () => this.giftGeos.tie, [1, 1, 1]],
    ]);
    const f = new THREE.Vector3(Math.sin(cat.yaw), 0, Math.cos(cat.yaw)).multiplyScalar(0.2);
    const p = this.game.world.pushOut(cat.pos.x + f.x, cat.pos.z + f.z, 0.05);
    this.spawnShards(p.x, p.z, 1, mat(G[1]), { soft: true, speed: 0.15, geo: G[2], size: () => G[3], y: 0.012 });
    this.game.notify(`🎁 ${cat.name} brought you a gift: ${G[0]}!`);
    this.game.stats.gifts = (this.game.stats.gifts || 0) + 1;
    this.game.achieve('gift');
  }
  // paper sheets fanned across the floor (printer jams, desks swept clean by a cat): sweep & dustpan
  spawnPaper(x, z, n = 8, speed = 1.2) {
    this.spawnShards(x, z, n, () => mat(pick(['#ffffff', '#fbfaf4', '#f6f9ff'])), {
      soft: true, speed, geo: () => this.cubieGeo, size: () => [0.21, 0.003, 0.28], y: 0.003,
    });
  }
  // shredded toilet paper: long white ribbons and little scraps
  spawnTP(x, z, n = 10) {
    const tp = mat('#ffffff', { roughness: 1, side: THREE.DoubleSide });
    this.spawnShards(x, z, Math.ceil(n / 3), tp, { soft: true, speed: 0.9, geo: () => pick(this.tpGeos), size: () => [1, 1, 1], y: 0.004 });
    this.spawnShards(x, z, n, tp, { soft: true, speed: 1.3, geo: () => this.cubieGeo, size: () => [rand(0.04, 0.07), 0.003, rand(0.04, 0.07)], y: 0.003 });
  }
  // a smashed pot: a dark patch of soil (spray & wipe), loose clumps and a few leaves (sweep & dustpan)
  spillDirt(x, z, leaf) {
    this.addDecal('dirt', x, z, rand(0.2, 0.26), '#7a5a3e', 0.7, rand(1.1, 1.5), rand(0.8, 1.1));
    this.spawnShards(x, z, 10, mat('#33231a', { roughness: 1 }), { soft: true, speed: 0.75 });
    this.spawnShards(x, z, 3, mat(leaf), { soft: true, speed: 0.6 });
  }
  shatter(it) {
    this.scene.remove(it.mesh);
    const p = this.game.world.pushOut(it.mesh.position.x, it.mesh.position.z, 0.08);
    const t = it.type;
    const material = t.glass ? SHARD_GLASS() : mat(t.color || '#f5f2ea');
    if (t.liquid) this.addDecal('puddle', p.x, p.z, rand(0.22, 0.3), t.liquid, 0.65, rand(1.1, 1.4), rand(0.8, 1.0));
    const who = it.cat ? it.cat.name : 'A cat';
    if (t.smash) {
      const [icon, tail] = t.smash(this, p.x, p.z);
      this.game.notify(`${icon} ${who} knocked a ${t.name} off the ${it.slot.where}! ${tail}`);
      this.game.stats.broken++;
      return;
    }
    this.spawnShards(p.x, p.z, t.shards, material, { glint: t.glass ? 1 : 0.6, hurt: t.glass ? 'Glass!' : t.plant ? 'Pot shard!' : 'Broken china!' });
    if (t.plant) {
      this.spillDirt(p.x, p.z, t.leaf);
      this.game.audio.potCrash(new THREE.Vector3(p.x, 0, p.z));
      this.game.notify(`🪴 ${who} knocked a ${t.name} off the ${it.slot.where}! Dirt everywhere…`);
    } else {
      this.game.audio.crash(new THREE.Vector3(p.x, 0, p.z));
      this.game.notify(`💥 ${who} knocked a ${t.name} off the ${it.slot.where}!`);
    }
    this.game.stats.broken++;
  }

  update(dt) {
    const W = this.game.world;
    // falling items
    this.falling = this.falling.filter((it) => {
      it.vel.y -= 9.8 * dt;
      const m = it.mesh;
      m.position.addScaledVector(it.vel, dt);
      m.rotation.x += it.spin.x * dt; m.rotation.y += it.spin.y * dt; m.rotation.z += it.spin.z * dt;
      const b = W.bounds;
      if (m.position.x < b.minX + 0.08 || m.position.x > b.maxX - 0.08) it.vel.x *= -0.4;
      if (m.position.z < b.minZ + 0.08 || m.position.z > b.maxZ - 0.08) it.vel.z *= -0.4;
      if (m.position.y <= 0.02) { this.shatter(it); return false; }
      return true;
    });
    // skittering shards
    for (const s of this.shards) {
      if (s.vel.lengthSq() < 1e-4) continue;
      const y0 = s.pos.y - W.floorY(s.pos.x, s.pos.z);
      s.pos.addScaledVector(s.vel, dt);
      s.pos.y = y0 + W.floorY(s.pos.x, s.pos.z);
      s.mesh.rotation.y += s.spin * dt;
      s.vel.multiplyScalar(Math.exp(-7 * dt));
      if (W.isInsideCollider(s.pos.x, s.pos.z, 0.02) || s.pos.x < W.bounds.minX + 0.1 || s.pos.x > W.bounds.maxX - 0.1 || s.pos.z < W.bounds.minZ + 0.1 || s.pos.z > W.bounds.maxZ - 0.1) {
        const q = W.pushOut(s.pos.x, s.pos.z, 0.04);
        s.pos.x = q.x; s.pos.z = q.z;
        s.vel.set(0, 0, 0);
      }
    }
    this.updateGlints(dt);
    this.updatePoopFx(dt);
    for (const z of this.zones) z.peak = Math.max(z.peak, z.count());
    // refill empty slots (someone keeps leaving dishes out...)
    for (const s of W.slots) {
      if (s.item || s.reservedBy || s.disabled) continue;
      s.refillT -= dt;
      if (s.refillT <= 0) this.spawnItem(s);
    }
  }

  // every floor zone (kitchen tiles, bathroom floor…) that `pos` is in
  checkFloorZones(pos) { for (const z of this.zones) if (z.inside) this.checkZone(z.key, pos); }
  // the player just cleaned something at `pos`: if that emptied a zone that was properly messy, celebrate
  checkZone(key, pos) {
    const z = this.zones.find((q) => q.key === key);
    if (!z) return;
    if (z.inside && !z.inside(pos, 0.3)) return;
    if (z.count() > 0) return;
    const peak = Math.max(z.peak, z.count());
    z.peak = 0;
    if (peak >= z.min) this.game.celebrate(z.quips || z.key, z.thing, z.at ? z.at() : pos, z.area);
  }
  updateGlints(dt) {
    this.t += dt;
    const cam = this.game.camera.position, g = this.glints.geometry;
    const P = g.attributes.position.array, C = g.attributes.color.array;
    let n = 0;
    for (const s of this.shards) {
      if (n >= this.glintMax) break;
      // the phase depends on where you're looking from, so shards flash as you walk past, like real glass
      const view = (cam.x - s.pos.x) * s.fx + (cam.z - s.pos.z) * s.fz + cam.y * 4;
      const tw = Math.pow(0.5 + 0.5 * Math.sin(this.t * s.rate + s.phase + view), 12);
      const b = s.glint * (0.28 + 1.1 * tw);
      P[n * 3] = s.pos.x; P[n * 3 + 1] = s.pos.y + 0.014; P[n * 3 + 2] = s.pos.z;
      C[n * 3] = b; C[n * 3 + 1] = b * 0.98; C[n * 3 + 2] = b * 0.92;
      n++;
    }
    g.setDrawRange(0, n);
    g.attributes.position.needsUpdate = true;
    g.attributes.color.needsUpdate = true;
  }

  // stink lines rise and sway; old poops gather flies that loop around them and sometimes land
  updatePoopFx(dt) {
    const t = this.t, cam = this.game.camera.position;
    let buzz = 0, buzzF = 0;
    for (const p of this.poops) {
      p.age += dt;
      const stink = Math.min(1, 0.55 + p.age / 90); // gets riper
      for (const l of p.smell) {
        const ph = (t * l.rate + l.phase) % 1;
        const h = 0.04 + ph * 0.32 * p.size;
        l.sp.position.set(p.pos.x + l.dx + Math.sin(t * 2.1 + l.phase * 9) * 0.02, p.pos.y + h, p.pos.z + l.dz);
        const w = 0.07 + ph * 0.04;
        l.sp.scale.set(w * p.size, 0.13 * p.size * (0.8 + ph * 0.5), 1);
        l.sp.material.opacity = Math.min(1, Math.sin(ph * PI) * 1.3) * 0.85 * stink;
        l.sp.material.rotation = Math.sin(t * 1.3 + l.phase * 7) * 0.25;
      }
      const due = FLY_AFTER[p.inBox ? 'box' : 'out'];
      if (p.age > due) {
        const want = Math.min(FLY_MAX[p.inBox ? 'box' : 'out'], 1 + Math.floor((p.age - due) / FLY_EVERY));
        while (p.flies.length < want) p.flies.push(this.makeFly(p));
        if (!p.fliesNoted) {
          p.fliesNoted = true;
          // one note per dirty litter box, and at most one every 15 s for the rest
          if (p.inBox ? !this.boxFlyNoted : t - (this.flyNoteAt ?? -99) > 15) {
            if (p.inBox) this.boxFlyNoted = true; else this.flyNoteAt = t;
            this.game.notify(p.inBox ? '🪰 Flies found the litter box! Scoop it!' : `🪰 Flies are buzzing around ${p.cat ? p.cat.name + "'s" : 'a'} poop!`);
          }
        }
      }
      for (const f of p.flies) {
        this.stepFly(f, p, dt);
        const d = f.g.position.distanceTo(cam);
        const k = Math.max(0, 1 - d / 3.2);
        if (f.land <= 0 && k * k > buzz) { buzz = k * k; buzzF = f.speed; }
      }
    }
    this.leavingFlies = this.leavingFlies.filter((f) => {
      f.leaving += dt;
      f.vel.x += rand(-6, 6) * dt; f.vel.z += rand(-6, 6) * dt;
      f.g.position.addScaledVector(f.vel, dt);
      this.flapFly(f, t);
      f.g.lookAt(f.g.position.clone().add(f.vel));
      if (f.leaving > 2.5) { this.scene.remove(f.g); return false; }
      return true;
    });
    if (this.game.audio.buzz) this.game.audio.buzz(buzz, buzzF, dt);
  }
  makeFly(p) {
    const g = new THREE.Group();
    const dark = mat('#1c1d22', { roughness: 0.5 });
    g.add(mesh(this.flyGeo.body, dark, { cast: false }));
    at(mesh(this.flyGeo.head, mat('#7a2a22', { roughness: 0.4 }), { cast: false }), 0, 0.001, 0.0095, g);
    const wm = mat('#dfe9f2', { transparent: true, opacity: 0.45, side: THREE.DoubleSide, roughness: 0.2 });
    const wl = at(mesh(this.flyGeo.wing, wm, { cast: false }), 0.002, 0.005, 0, g);
    const wr = at(mesh(this.flyGeo.wing, wm, { cast: false }), -0.002, 0.005, 0, g);
    wr.scale.x = -1;
    g.scale.setScalar(1.3); // a touch cartoonish so they read from standing height
    setFX(g);
    g.position.set(p.pos.x + rand(-0.4, 0.4), p.pos.y + rand(0.3, 0.6), p.pos.z + rand(-0.4, 0.4)); // flies in from nearby
    this.scene.add(g);
    return {
      g, wl, wr, vel: new THREE.Vector3(), speed: 0, prev: g.position.clone(),
      f: [rand(1.1, 1.9), rand(1.5, 2.6), rand(2.3, 3.4), rand(0.7, 1.2)], ph: [rand(0, 9), rand(0, 9), rand(0, 9)],
      rad: rand(0.1, 0.2) * p.size, hgt: rand(0.1, 0.24), land: 0, landIn: rand(3, 8), spot: new THREE.Vector3(),
    };
  }
  stepFly(f, p, dt) {
    const g = f.g, t = this.t;
    f.prev.copy(g.position);
    if (f.land > 0) {
      // sitting on the poop, rubbing its hands together
      f.land -= dt;
      g.position.lerp(f.spot, 1 - Math.exp(-12 * dt));
      f.wl.rotation.z = 0.15; f.wr.rotation.z = -0.15;
      g.rotation.y += Math.sin(t * 3 + f.ph[0]) * dt * 0.8;
      g.rotation.x = 0; g.rotation.z = 0;
      if (f.land <= 0) f.landIn = rand(3, 9);
      f.speed = 0;
      return;
    }
    f.landIn -= dt;
    if (f.landIn <= 0) {
      f.land = rand(0.8, 2.2);
      const a = rand(0, PI * 2), d = rand(0, 0.025) * p.size;
      f.spot.set(p.pos.x + Math.cos(a) * d, p.pos.y + 0.033 * p.size, p.pos.z + Math.sin(a) * d);
      return;
    }
    // erratic loops: two orbits at unrelated rates, plus darting up and down
    const [a, b, c, d] = f.f, [pa, pb, pc] = f.ph;
    const tx = p.pos.x + Math.sin(t * a + pa) * f.rad + Math.sin(t * c * 2.3 + pc) * 0.035;
    const tz = p.pos.z + Math.cos(t * b + pb) * f.rad + Math.cos(t * c * 1.9 + pa) * 0.035;
    const ty = p.pos.y + f.hgt + Math.sin(t * d * 3 + pc) * 0.06 + Math.sin(t * c * 4.1) * 0.015;
    g.position.lerp(new THREE.Vector3(tx, ty, tz), 1 - Math.exp(-6 * dt));
    const v = g.position.clone().sub(f.prev);
    f.speed = dt > 0 ? v.length() / dt : 0;
    if (v.lengthSq() > 1e-10) g.lookAt(g.position.clone().add(v));
    this.flapFly(f, t);
  }
  flapFly(f, t) {
    const w = Math.sin(t * 170) * 0.9; // faster than the frame rate: reads as a blur
    f.wl.rotation.z = 0.2 + w; f.wr.rotation.z = -0.2 - w;
  }

  meter() {
    let m = this.furCount * WEIGHTS.fur + this.shards.reduce((a, s) => a + (s.soft ? WEIGHTS.dirt : WEIGHTS.shard), 0);
    for (const p of this.poops) m += p.inBox ? WEIGHTS.poopIn : WEIGHTS.poopOut;
    for (const d of this.decals) m += WEIGHTS.decal * d.amount * (d.kind === 'dirt' ? 0.6 : 1); // dirt is less gross than a puddle
    return m;
  }
  counts() {
    return {
      fur: this.furCount, poop: this.poops.length, shards: this.shards.filter((s) => !s.soft).length,
      dirt: this.shards.filter((s) => s.soft).length,
      spills: this.decals.length,
    };
  }
}
