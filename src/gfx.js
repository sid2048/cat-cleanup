// Shared low-poly look: palette, cached flat-shaded materials, primitive helpers.
import * as THREE from 'three';

export const PI = Math.PI;
export const LAYER_FX = 1; // rendered, but ignored by the aim raycaster

export const PAL = {
  floor: '#c8935a', tile: '#7f9a96', tile2: '#6f8a87', grout: '#c9cbbf', wall: '#efe2cc', wall2: '#e6d4b8', ceiling: '#f7efe2', trim: '#fbf7f0',
  couch: '#5f8f8b', cushion: '#6c9e99', pillow: '#e9b44c', rug: '#d8735a',
  wood: '#9a6440', woodDark: '#5a3a24', woodLight: '#c8955f',
  cabinet: '#f1eadd', counter: '#8a8f96', fridge: '#e8eef0', metal: '#3a3a3a', steel: '#b8bec4',
  curtain: '#e9c46a', sky: '#bfe3ff', art1: '#7fb7be', art2: '#f4a259', lampshade: '#fff1d6',
  litterBox: '#86b3d1', litter: '#e3d6b8', poop: '#6b4329', stain: '#6e5034', trash: '#7d8b99',
  pot: '#c8714b', soil: '#4a3426', leaf: '#5c9e5a', door: '#b98a5e', mat: '#8f6f9e',
  bed: '#c96f8a', bedIn: '#f6e7d0', rope: '#d8c39a',
  glass: '#cdeef5', nose: '#e58a9a', earInner: '#f2a7b3', pupil: '#111111',
  books: ['#c0504d', '#4f81bd', '#9bbb59', '#f79646', '#8064a2', '#e8d36b', '#2f6f6a'],
};

export const SEG = { sph: [7, 5], cyl: 7, cone: 4, cap: [2, 7] };

const cache = new Map();
export function mat(color, opts = {}) {
  const key = color + '|' + JSON.stringify(opts);
  let m = cache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0, ...opts });
    cache.set(key, m);
  }
  return m;
}
export function basic(color, opts = {}) {
  const key = 'basic|' + color + JSON.stringify(opts);
  let m = cache.get(key);
  if (!m) { m = new THREE.MeshBasicMaterial({ color, ...opts }); cache.set(key, m); }
  return m;
}
export const glassMat = () => mat(PAL.glass, { transparent: true, opacity: 0.55, roughness: 0.1 });
const M = (c) => (typeof c === 'string' ? mat(c) : c);

export function mesh(geo, material, { cast = true, receive = true } = {}) {
  const m = new THREE.Mesh(geo, M(material));
  m.castShadow = cast;
  m.receiveShadow = receive;
  return m;
}
export function at(o, x, y, z, parent, rx = 0, ry = 0, rz = 0) {
  o.position.set(x, y, z);
  o.rotation.set(rx, ry, rz);
  if (parent) parent.add(o);
  return o;
}
export const box = (w, h, d, c) => mesh(new THREE.BoxGeometry(w, h, d), c);
export const sph = (r, c) => mesh(new THREE.SphereGeometry(r, ...SEG.sph), c);
export const cyl = (rt, rb, h, c, seg = SEG.cyl, open = false) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg, 1, open), c);
export const cone = (r, h, c, seg = SEG.cone) => mesh(new THREE.ConeGeometry(r, h, seg), c);

export const rand = (a, b) => a + (b - a) * Math.random();
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export function angDiff(a, b) {
  let d = (b - a) % (PI * 2);
  if (d > PI) d -= PI * 2;
  if (d < -PI) d += PI * 2;
  return d;
}
export function shade(hex, k) {
  return new THREE.Color(hex).multiplyScalar(k).getStyle();
}
export function setFX(obj) {
  obj.traverse((o) => o.layers.set(LAYER_FX));
  return obj;
}
export function canvasTex(size, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  return t;
}

// a painted equirect "room" for shiny metal to reflect: bright ceiling, warm walls with a window, wooden floor
let _env = null;
export function roomEnv() {
  if (_env) return _env;
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 128);
  gr.addColorStop(0, '#fffaf0'); gr.addColorStop(0.4, '#efe2cc'); gr.addColorStop(0.55, '#d9c3a0'); gr.addColorStop(0.62, '#a8754a'); gr.addColorStop(1, '#6e4a30');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 128);
  g.fillStyle = '#ffffff'; g.fillRect(40, 30, 36, 30); g.fillRect(170, 34, 26, 24); // windows
  g.fillStyle = '#cfe9ff'; g.fillRect(44, 34, 28, 22);
  g.fillStyle = '#7fae9a'; g.fillRect(110, 58, 40, 12); // the couch, roughly
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.mapping = THREE.EquirectangularReflectionMapping;
  return (_env = t);
}
