import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { OutlineEffect } from 'three/addons/effects/OutlineEffect.js';

const PI = Math.PI;
const params = new URLSearchParams(location.search);
const styleId = params.get('style') || 'lowpoly';
const SHOT = params.has('shot');

// ---------- seeded RNG so every style gets the identical layout ----------
let seed = 1337;
function rnd() {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const rr = (a, b) => a + (b - a) * rnd();

// ---------- canvas texture helpers ----------
function shade(hex, k) {
  return new THREE.Color(hex).multiplyScalar(k).getStyle();
}
function canvasTex(size, draw, { nearest = false, repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  if (nearest) {
    t.magFilter = t.minFilter = THREE.NearestFilter;
    t.generateMipmaps = false;
  } else t.anisotropy = 8;
  return t;
}
function noiseFill(g, s, base, amt, cell = 1) {
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  for (let y = 0; y < s; y += cell)
    for (let x = 0; x < s; x += cell) {
      const v = (Math.random() - 0.5) * amt;
      g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
      g.fillRect(x, y, cell, cell);
    }
}
const texCache = new Map();
function cachedTex(key, fn) {
  if (!texCache.has(key)) texCache.set(key, fn());
  return texCache.get(key);
}
const T = {
  wood: (base, size = 1024, nearest = false, repeat = [3, 3]) =>
    cachedTex('wood' + base + size, () =>
      canvasTex(size, (g, s) => {
        const planks = 8, ph = s / planks;
        for (let i = 0; i < planks; i++) {
          g.fillStyle = shade(base, 0.8 + Math.random() * 0.35);
          g.fillRect(0, i * ph, s, ph);
          for (let k = 0; k < (nearest ? 6 : 40); k++) {
            g.strokeStyle = `rgba(50,25,10,${Math.random() * 0.18})`;
            g.lineWidth = nearest ? 1 : Math.random() * 2 + 0.5;
            g.beginPath();
            const y = i * ph + Math.random() * ph;
            g.moveTo(0, y);
            for (let x = 0; x <= s; x += s / 8) g.lineTo(x, y + (Math.random() - 0.5) * (nearest ? 1 : 5));
            g.stroke();
          }
          g.fillStyle = 'rgba(25,12,4,0.55)';
          g.fillRect(0, i * ph, s, nearest ? 1 : 3);
          g.fillRect(Math.random() * s, i * ph, nearest ? 1 : 3, ph);
        }
      }, { nearest, repeat })),
  grain: (base) =>
    cachedTex('grain' + base, () =>
      canvasTex(256, (g, s) => {
        g.fillStyle = base; g.fillRect(0, 0, s, s);
        for (let k = 0; k < 60; k++) {
          g.strokeStyle = `rgba(40,20,8,${Math.random() * 0.2})`;
          g.lineWidth = Math.random() * 2;
          g.beginPath();
          const x = Math.random() * s;
          g.moveTo(x, 0);
          g.bezierCurveTo(x + 10, s / 3, x - 10, (2 * s) / 3, x + Math.random() * 8, s);
          g.stroke();
        }
      })),
  fabric: (base) =>
    cachedTex('fabric' + base, () =>
      canvasTex(256, (g, s) => {
        noiseFill(g, s, base, 0.14, 2);
        g.globalAlpha = 0.1;
        g.fillStyle = '#000';
        for (let i = 0; i < s; i += 4) { g.fillRect(i, 0, 1, s); g.fillRect(0, i, s, 1); }
      }, { repeat: [3, 3] })),
  noise: (base, amt = 0.08) =>
    cachedTex('noise' + base + amt, () => canvasTex(256, (g, s) => noiseFill(g, s, base, amt, 2), { repeat: [2, 2] })),
  speckle: (base) =>
    cachedTex('speckle' + base, () =>
      canvasTex(256, (g, s) => {
        noiseFill(g, s, base, 0.15, 2);
        for (let i = 0; i < 900; i++) {
          g.fillStyle = Math.random() < 0.5 ? 'rgba(80,70,55,0.5)' : 'rgba(255,255,255,0.6)';
          g.fillRect(Math.random() * s, Math.random() * s, 3, 3);
        }
      })),
  tabby: (base) =>
    cachedTex('tabby' + base, () =>
      canvasTex(256, (g, s) => {
        noiseFill(g, s, base, 0.1, 2);
        for (let i = 0; i < 11; i++) {
          g.fillStyle = shade(base, 0.62);
          g.beginPath();
          const y = (i + 0.5) * (s / 11);
          g.moveTo(0, y);
          for (let x = 0; x <= s; x += 16) g.lineTo(x, y + Math.sin(x * 0.05 + i) * 5);
          for (let x = s; x >= 0; x -= 16) g.lineTo(x, y + 7 + Math.sin(x * 0.06 + i) * 4);
          g.fill();
        }
      })),
  rug: (base) =>
    cachedTex('rug' + base, () =>
      canvasTex(512, (g, s) => {
        noiseFill(g, s, base, 0.12, 2);
        const rings = [[0.49, shade(base, 0.55)], [0.45, '#e9dcc5'], [0.43, base], [0.3, shade(base, 0.7)], [0.27, '#e9dcc5'], [0.25, base]];
        for (const [r, col] of rings) {
          g.fillStyle = col;
          g.beginPath(); g.arc(s / 2, s / 2, r * s, 0, PI * 2); g.fill();
        }
        g.globalAlpha = 0.15;
        for (let i = 0; i < 3000; i++) {
          g.fillStyle = Math.random() < 0.5 ? '#000' : '#fff';
          g.fillRect(Math.random() * s, Math.random() * s, 2, 2);
        }
      })),
  // PSX: tiny nearest-filtered textures
  px: (base, kind) =>
    cachedTex('px' + base + kind, () =>
      canvasTex(32, (g, s) => {
        if (kind === 'floor') {
          for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
            g.fillStyle = (x + y) % 2 ? shade(base, 1.15) : shade(base, 0.7);
            g.fillRect(x * 8, y * 8, 8, 8);
          }
          g.globalAlpha = 0.35; noiseFill(g, s, 'rgba(0,0,0,0)', 0.25, 1); g.globalAlpha = 1;
        } else if (kind === 'wall') {
          noiseFill(g, s, base, 0.12, 1);
          g.fillStyle = shade(base, 0.85);
          for (let x = 0; x < s; x += 8) g.fillRect(x, 0, 3, s);
        } else noiseFill(g, s, base, kind === 'fabric' ? 0.25 : 0.14, 1);
      }, { nearest: true, repeat: kind === 'floor' ? [6, 8] : kind === 'wall' ? [8, 4] : [1, 1] })),
};

// ---------- palettes ----------
const BASE_PAL = {
  floor: '#c8935a', wall: '#efe2cc', wall2: '#e6d4b8', ceiling: '#f7efe2', trim: '#fbf7f0',
  couch: '#5f8f8b', cushion: '#6c9e99', pillow: '#e9b44c', rug: '#d8735a',
  shelf: '#9a6440', shelfBack: '#80502f', darkwood: '#5a3a24',
  curtain: '#e9c46a', sky: '#bfe3ff', art1: '#7fb7be', art2: '#f4a259',
  lampshade: '#fff1d6', metal: '#3a3a3a',
  mochi: '#f0b97a', mochiAccent: '#fff5e6', pixel: '#2b2730', pixelAccent: '#3b3640',
  biscuit: '#8f959e', biscuitAccent: '#f4f1ea',
  eyeGreen: '#8fd16a', eyeYellow: '#f2c641', eyeBlue: '#7ec8e3', pupil: '#111111', nose: '#e58a9a', earInner: '#f2a7b3',
  litterBox: '#86b3d1', litter: '#e3d6b8', poop: '#6b4329', scoop: '#f08a4b',
  glass: '#cdeef5', vase: '#9ad1d4', puddle: '#bcd8e8',
  roller: '#f5f5ef', rollerHandle: '#f2b134', hand: '#f1c7a5', sleeve: '#6d8fc7',
  dustpan: '#e56b6f', bristle: '#d9c37a',
  pot: '#c8714b', soil: '#4a3426', leaf: '#5c9e5a', yarn: '#e26d8a',
  books: ['#c0504d', '#4f81bd', '#9bbb59', '#f79646', '#8064a2', '#e8d36b', '#2f6f6a'],
};

// ---------- style definitions ----------
const NO_OUTLINE = new Set(['furbits', 'litterbits', 'shard', 'emissive', 'puddle', 'glass']);

const STYLES = {
  lowpoly: {
    name: 'Cozy Low-Poly',
    pal: {},
    seg: { sph: [7, 5], cyl: 7, cone: 4, cap: [2, 7], tube: [12, 5], lathe: 7 },
    round: 0,
    fur: { type: 'tuft', count: 110, scale: [0.03, 0.008, 0.014] },
    mat(kind, color) {
      if (kind === 'emissive') return new THREE.MeshBasicMaterial({ color });
      if (kind === 'shard') return new THREE.MeshStandardMaterial({ color: '#eefcff', emissive: '#4a6f7a', transparent: true, opacity: 0.9, roughness: 0.05, flatShading: true });
      if (kind === 'glass') return new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.55, roughness: 0.1, flatShading: true });
      if (kind === 'puddle') return new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.35, roughness: 0.05 });
      if (kind === 'shade') return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.5, flatShading: true, side: THREE.DoubleSide });
      if (kind === 'furbits' || kind === 'litterbits') return new THREE.MeshStandardMaterial({ color: '#fff', flatShading: true, roughness: 1 });
      return new THREE.MeshStandardMaterial({ color, flatShading: true, roughness: 0.85, metalness: 0 });
    },
    setup({ scene, renderer, lampPos }) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.1;
      scene.background = new THREE.Color('#f6e7d0');
      scene.add(new THREE.HemisphereLight('#fff3e0', '#c9a27e', 1.7));
      addSun(scene, '#ffe2b8', 2.6, 2048);
      const lamp = new THREE.PointLight('#ffbb66', 2.5, 4, 1.5);
      lamp.position.copy(lampPos);
      scene.add(lamp);
    },
  },

  toon: {
    name: 'Cel-Shaded Cartoon',
    pal: {
      floor: '#e8a95b', wall: '#fff0c9', wall2: '#ffe3a8', ceiling: '#fff6df', couch: '#3d7dd8', cushion: '#4b8ff0',
      pillow: '#ffcf3f', rug: '#ff6b4a', shelf: '#b5683a', shelfBack: '#8e4f2a', curtain: '#ff8fab',
      mochi: '#ffad5c', pixel: '#34344e', pixelAccent: '#45456a', biscuit: '#a7b0c0',
      litterBox: '#5ad1a8', scoop: '#ff7b3a', glass: '#aef0ff', vase: '#7fe0ff', sleeve: '#ff6b4a',
      books: ['#ff5d5d', '#3fa7ff', '#7ed957', '#ffb340', '#a46bff', '#ffe14d', '#22c1a7'],
    },
    seg: { sph: [20, 14], cyl: 20, cone: 12, cap: [4, 14], tube: [32, 10], lathe: 24 },
    round: 0.7,
    roundSeg: 3,
    fur: { type: 'tuft', count: 110, scale: [0.032, 0.009, 0.015] },
    mat(kind, color) {
      let m;
      if (kind === 'emissive') m = new THREE.MeshBasicMaterial({ color });
      else if (kind === 'shard') m = new THREE.MeshToonMaterial({ color: '#f2fdff', emissive: '#3c8fa8', gradientMap: toonGrad() });
      else if (kind === 'glass') m = new THREE.MeshToonMaterial({ color, gradientMap: toonGrad(), transparent: true, opacity: 0.6 });
      else if (kind === 'puddle') m = new THREE.MeshToonMaterial({ color, gradientMap: toonGrad(), transparent: true, opacity: 0.4 });
      else if (kind === 'shade') m = new THREE.MeshToonMaterial({ color, gradientMap: toonGrad(), emissive: color, emissiveIntensity: 0.5, side: THREE.DoubleSide });
      else if (kind === 'furbits' || kind === 'litterbits') m = new THREE.MeshToonMaterial({ color: '#fff', gradientMap: toonGrad() });
      else m = new THREE.MeshToonMaterial({ color, gradientMap: toonGrad() });
      if (NO_OUTLINE.has(kind)) m.userData.outlineParameters = { visible: false };
      return m;
    },
    setup({ scene, renderer }) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      scene.background = new THREE.Color('#fff0c9');
      scene.add(new THREE.AmbientLight('#ffffff', 1.1));
      addSun(scene, '#ffffff', 2.6, 2048);
      this.effect = new OutlineEffect(renderer, { defaultThickness: 0.004, defaultColor: [0.12, 0.08, 0.1] });
    },
    render(renderer, scene, camera) { this.effect.render(scene, camera); },
  },

  clay: {
    name: 'Soft Clay Diorama',
    pal: {
      floor: '#f1c9a0', wall: '#bfe0d6', wall2: '#a9d3c7', ceiling: '#e8f3ef', trim: '#fff6ea',
      couch: '#ee9a9e', cushion: '#f4adb0', pillow: '#ffd57e', rug: '#8cc0de', shelf: '#e0a46e', shelfBack: '#c98d5a',
      curtain: '#fbe39b', mochi: '#ffc48a', pixel: '#4b4560', pixelAccent: '#5c5574', biscuit: '#b8bcc8',
      litterBox: '#c3a6e6', litter: '#f6ead2', poop: '#8a5a3c', glass: '#d6f3ff', vase: '#a6e3c3', sleeve: '#8cc0de',
      books: ['#f28b82', '#aecbfa', '#ccff90', '#fbbc04', '#d7aefb', '#fdcfe8', '#a7ffeb'],
    },
    seg: { sph: [32, 24], cyl: 32, cone: 20, cap: [8, 24], tube: [48, 16], lathe: 32 },
    round: 2.2,
    roundSeg: 5,
    fur: { type: 'tuft', count: 80, scale: [0.035, 0.013, 0.02] },
    mat(kind, color) {
      if (kind === 'emissive') return new THREE.MeshBasicMaterial({ color });
      if (kind === 'shard') return new THREE.MeshStandardMaterial({ color: '#f4fdff', emissive: '#557d88', transparent: true, opacity: 0.9, roughness: 0.1 });
      if (kind === 'glass') return new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.65, roughness: 0.15 });
      if (kind === 'puddle') return new THREE.MeshStandardMaterial({ color, transparent: true, opacity: 0.45, roughness: 0.1 });
      if (kind === 'shade') return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.4, roughness: 0.9, side: THREE.DoubleSide });
      if (kind === 'furbits' || kind === 'litterbits') return new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.9 });
      return new THREE.MeshStandardMaterial({ color, roughness: 0.78, metalness: 0 });
    },
    setup({ scene, renderer }) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.5;
      scene.background = new THREE.Color('#bfe0d6');
      scene.add(new THREE.AmbientLight('#fff4ea', 0.3));
      const sun = addSun(scene, '#fff1e0', 3.2, 1024);
      sun.shadow.radius = 5;
    },
  },

  realistic: {
    name: 'Grounded Realistic (PBR)',
    pal: {
      floor: '#9a6b43', wall: '#e4ded3', wall2: '#dcd5c8', ceiling: '#efebe4', trim: '#f5f2ec',
      couch: '#59656d', cushion: '#5f6c74', pillow: '#c9a26b', rug: '#9c4f3b', shelf: '#6b4a33', shelfBack: '#5a3d2a',
      curtain: '#d8cbb3', sky: '#dff1ff', mochi: '#d1904f', mochiAccent: '#f3e6d4', pixel: '#18161a', pixelAccent: '#242126',
      biscuit: '#77797f', biscuitAccent: '#efece6', litterBox: '#cfd8dc', litter: '#cfc6b4', poop: '#4e3423',
      glass: '#f2fbff', vase: '#e6f7f9', scoop: '#3b7dbf', rollerHandle: '#2f2f33', sleeve: '#3a4250',
      books: ['#7a3b32', '#2e4a62', '#4f5d3a', '#a0703a', '#4b3b5c', '#b8a77a', '#2c4f4b'],
    },
    seg: { sph: [32, 24], cyl: 32, cone: 20, cap: [8, 24], tube: [48, 16], lathe: 40 },
    round: 1,
    roundSeg: 4,
    tabby: true,
    fur: { type: 'strand', count: 650, scale: [1, 1, 1] },
    mat(kind, color) {
      const sheen = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.4);
      switch (kind) {
        case 'floor': return new THREE.MeshPhysicalMaterial({ map: T.wood(color), roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.35 });
        case 'wall': return new THREE.MeshStandardMaterial({ map: T.noise(color, 0.05), roughness: 0.95 });
        case 'fabric': return new THREE.MeshPhysicalMaterial({ map: T.fabric(color), bumpMap: T.fabric(color), bumpScale: 1.5, roughness: 0.95, sheen: 0.7, sheenColor: sheen, sheenRoughness: 0.6 });
        case 'wood': return new THREE.MeshStandardMaterial({ map: T.grain(color), roughness: 0.55 });
        case 'shard': return new THREE.MeshPhysicalMaterial({ color: '#eaf8ff', transmission: 0.5, roughness: 0.05, ior: 1.5, thickness: 0.01, clearcoat: 1, envMapIntensity: 3, specularIntensity: 1, side: THREE.DoubleSide });
        case 'glass': return new THREE.MeshPhysicalMaterial({ color, transmission: 1, roughness: 0.04, ior: 1.5, thickness: 0.02, metalness: 0, side: THREE.DoubleSide });
        case 'puddle': return new THREE.MeshPhysicalMaterial({ color, transparent: true, opacity: 0.22, roughness: 0.02, clearcoat: 1 });
        case 'catfur': return new THREE.MeshPhysicalMaterial({ map: T.noise(color, 0.12), roughness: 0.9, sheen: 1, sheenColor: sheen, sheenRoughness: 0.5 });
        case 'tabby': return new THREE.MeshPhysicalMaterial({ map: T.tabby(color), roughness: 0.9, sheen: 1, sheenColor: sheen, sheenRoughness: 0.5 });
        case 'plastic': return new THREE.MeshPhysicalMaterial({ color, roughness: 0.35, clearcoat: 0.4 });
        case 'litter': return new THREE.MeshStandardMaterial({ map: T.speckle(color), roughness: 1 });
        case 'poop': return new THREE.MeshStandardMaterial({ map: T.noise(color, 0.2), roughness: 0.55 });
        case 'eye': return new THREE.MeshPhysicalMaterial({ color, roughness: 0.1, clearcoat: 1 });
        case 'rug': return new THREE.MeshStandardMaterial({ map: T.rug(color), roughness: 1 });
        case 'shade': return new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.9, roughness: 1, side: THREE.DoubleSide });
        case 'emissive': return new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.4) });
        case 'furbits':
        case 'litterbits': return new THREE.MeshStandardMaterial({ color: '#fff', roughness: 1 });
        case 'metal': return new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 1 });
        default: return new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
      }
    },
    setup({ scene, renderer, lampPos }) {
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 0.95;
      const pm = new THREE.PMREMGenerator(renderer);
      scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.45;
      scene.background = new THREE.Color('#222');
      addSun(scene, '#fff0dc', 3.2, 4096);
      const lamp = new THREE.PointLight('#ffb36b', 5, 5, 1.6);
      lamp.position.copy(lampPos);
      scene.add(lamp);
    },
  },

  psx: {
    name: 'Retro 32-bit (PS1-style)',
    pal: {
      floor: '#8a7a62', wall: '#a59c7e', wall2: '#958c70', ceiling: '#7a7563', trim: '#c9c1a8',
      couch: '#7b4b3a', cushion: '#875443', pillow: '#b08d3c', rug: '#5d4a6b', shelf: '#6e4b33', shelfBack: '#5a3c28',
      curtain: '#7e2f3a', sky: '#a8c4dc', litterBox: '#4f7d8f', sleeve: '#4a5a3a',
    },
    seg: { sph: [8, 6], cyl: 8, cone: 5, cap: [2, 8], tube: [12, 5], lathe: 8 },
    round: 0,
    lowRes: 320,
    fur: { type: 'tuft', count: 110, scale: [0.03, 0.008, 0.014] },
    mat(kind, color) {
      if (kind === 'emissive') return new THREE.MeshBasicMaterial({ color });
      if (kind === 'shard') return new THREE.MeshLambertMaterial({ color: '#e8fbff', emissive: '#40606a' });
      if (kind === 'glass') return new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.55 });
      if (kind === 'puddle') return new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.35 });
      if (kind === 'furbits' || kind === 'litterbits') return new THREE.MeshLambertMaterial({ color: '#fff' });
      if (kind === 'shade') return new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.6, side: THREE.DoubleSide });
      const pxKind = kind === 'floor' ? 'floor' : kind === 'wall' ? 'wall' : kind === 'fabric' ? 'fabric' : 'solid';
      return new THREE.MeshLambertMaterial({ map: T.px(color, pxKind) });
    },
    decorate(m) {
      m.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
          { vec2 res = vec2(160.0, 90.0); gl_Position.xy = floor(gl_Position.xy / gl_Position.w * res + 0.5) / res * gl_Position.w; }`);
        sh.fragmentShader = sh.fragmentShader.replace('#include <dithering_fragment>', `#include <dithering_fragment>
          gl_FragColor.rgb = floor(gl_FragColor.rgb * 20.0 + 0.5) / 20.0;`);
      };
    },
    setup({ scene, renderer, lampPos }) {
      scene.background = new THREE.Color('#141218');
      scene.fog = new THREE.Fog('#141218', 4.5, 10);
      scene.add(new THREE.AmbientLight('#8a8aa0', 1.3));
      const d = new THREE.DirectionalLight('#ffe0b0', 2.0);
      d.position.set(-2.5, 4.5, 3);
      scene.add(d);
      const lamp = new THREE.PointLight('#ff9a40', 3, 4, 1.2);
      lamp.position.copy(lampPos);
      scene.add(lamp);
    },
  },
};

let _grad;
function toonGrad() {
  if (!_grad) {
    _grad = new THREE.DataTexture(new Uint8Array([80, 170, 255]), 3, 1, THREE.RedFormat);
    _grad.minFilter = _grad.magFilter = THREE.NearestFilter;
    _grad.needsUpdate = true;
  }
  return _grad;
}
function addSun(scene, color, intensity, mapSize) {
  const sun = new THREE.DirectionalLight(color, intensity);
  sun.position.set(-2.5, 4.5, 3);
  sun.target.position.set(0, 0, -1);
  sun.castShadow = true;
  const c = sun.shadow.camera;
  c.left = c.bottom = -4.5; c.right = c.top = 4.5; c.near = 0.5; c.far = 15;
  sun.shadow.mapSize.set(mapSize, mapSize);
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  return sun;
}

const S = STYLES[styleId] || STYLES.lowpoly;

// ---------- geometry helpers ----------
const matCache = new Map();
function C(k) { return S.pal[k] ?? BASE_PAL[k] ?? k; }
function M(kind, colorKey) {
  const color = C(colorKey);
  const key = kind + '|' + color;
  if (!matCache.has(key)) {
    const m = S.mat(kind, color);
    if (S.decorate) S.decorate(m);
    matCache.set(key, m);
  }
  return matCache.get(key);
}
function mesh(geo, kind, color, cast = true) {
  const m = new THREE.Mesh(geo, M(kind, color));
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
function at(obj, x, y, z, parent, rx = 0, ry = 0, rz = 0) {
  obj.position.set(x, y, z);
  obj.rotation.set(rx, ry, rz);
  parent.add(obj);
  return obj;
}
function box(w, h, d, kind, color, r = 0.03) {
  const rad = Math.min(r * S.round, Math.min(w, h, d) / 2 - 0.001);
  const geo = S.round > 0 && rad > 0.002 ? new RoundedBoxGeometry(w, h, d, S.roundSeg || 3, rad) : new THREE.BoxGeometry(w, h, d);
  return mesh(geo, kind, color);
}
const sph = (r, kind, color) => mesh(new THREE.SphereGeometry(r, ...S.seg.sph), kind, color);
const cyl = (rt, rb, h, kind, color, open = false) => mesh(new THREE.CylinderGeometry(rt, rb, h, S.seg.cyl, 1, open), kind, color);
const cone = (r, h, kind, color) => mesh(new THREE.ConeGeometry(r, h, S.seg.cone), kind, color);

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: !S.lowRes, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.03, 50);
const CLOSE = params.get('cam') === 'close';
camera.position.set(...(CLOSE ? [-0.45, 1.15, 1.2] : [0.3, 1.55, 3.6]));
const camTarget = CLOSE ? new THREE.Vector3(-1.05, 0.42, -0.8) : new THREE.Vector3(-0.1, 0.75, -1.0);
camera.lookAt(camTarget);
scene.add(camera);

function resize() {
  const w = innerWidth, h = innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  if (S.lowRes) {
    renderer.setPixelRatio(1);
    renderer.setSize(S.lowRes, Math.round(S.lowRes * h / w), false);
    Object.assign(renderer.domElement.style, { width: w + 'px', height: h + 'px', imageRendering: 'pixelated' });
  } else {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.setSize(w, h);
  }
}
resize();
addEventListener('resize', resize);

// ---------- build the apartment ----------
const lampPos = new THREE.Vector3(-2.3, 1.45, -2.0);

function buildRoom() {
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 8), M('floor', 'floor'));
  floor.rotation.x = -PI / 2; floor.position.set(0, 0, 1.5); floor.receiveShadow = true;
  scene.add(floor);
  const wall = (w, h, x, y, z, ry, color) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), M('wall', color));
    m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; scene.add(m);
  };
  wall(6.4, 2.8, 0, 1.4, -2.5, 0, 'wall');
  wall(8, 2.8, -3.2, 1.4, 1.5, PI / 2, 'wall2');
  wall(8, 2.8, 3.2, 1.4, 1.5, -PI / 2, 'wall2');
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 8), M('solid', 'ceiling'));
  ceil.rotation.x = PI / 2; ceil.position.set(0, 2.8, 1.5); scene.add(ceil);
  // baseboards
  at(box(6.4, 0.1, 0.02, 'solid', 'trim', 0.005), 0, 0.05, -2.49, scene);
  at(box(0.02, 0.1, 8, 'solid', 'trim', 0.005), -3.19, 0.05, 1.5, scene);
  at(box(0.02, 0.1, 8, 'solid', 'trim', 0.005), 3.19, 0.05, 1.5, scene);

  // window
  const wx = -0.6, wy = 1.7, wz = -2.48;
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.0), M('emissive', 'sky'));
  pane.position.set(wx, wy, wz); scene.add(pane);
  for (const [w, h, x, y] of [[1.42, 0.06, 0, 0.53], [1.42, 0.06, 0, -0.53], [0.06, 1.12, 0.68, 0], [0.06, 1.12, -0.68, 0], [0.03, 1.0, 0, 0], [1.3, 0.03, 0, 0]])
    at(box(w, h, 0.05, 'solid', 'trim', 0.01), wx + x, wy + y, wz + 0.02, scene);
  at(box(1.5, 0.04, 0.14, 'solid', 'trim', 0.01), wx, wy - 0.57, wz + 0.06, scene);
  for (const s of [-1, 1]) {
    const c = box(0.34, 1.6, 0.05, 'fabric', 'curtain', 0.04);
    at(c, wx + s * 0.88, 1.55, -2.42, scene);
  }
  // wall art
  at(box(0.52, 0.42, 0.03, 'solid', 'darkwood', 0.01), 1.0, 1.75, -2.48, scene);
  at(box(0.44, 0.34, 0.01, 'solid', 'art1', 0.003), 1.0, 1.75, -2.46, scene);
  at(sph(0.07, 'solid', 'art2'), 1.05, 1.73, -2.455, scene).scale.set(1, 1, 0.1);
  at(box(0.3, 0.3, 0.03, 'solid', 'darkwood', 0.01), 1.55, 1.95, -2.48, scene);
  at(box(0.24, 0.24, 0.01, 'solid', 'art2', 0.003), 1.55, 1.95, -2.46, scene);

  // floor lamp
  at(cyl(0.15, 0.16, 0.03, 'metal', 'metal'), -2.3, 0.015, -2.0, scene);
  at(cyl(0.012, 0.012, 1.4, 'metal', 'metal'), -2.3, 0.72, -2.0, scene);
  at(cyl(0.12, 0.22, 0.3, 'shade', 'lampshade', true), -2.3, 1.5, -2.0, scene).castShadow = false;

  // rug
  const rug = mesh(new THREE.CylinderGeometry(1, 1, 0.012, 48), 'rug', 'rug', false);
  rug.scale.set(1.55, 1, 0.85);
  at(rug, -0.5, 0.006, -0.75, scene);

  // plant
  const plant = new THREE.Group();
  at(cyl(0.16, 0.12, 0.3, 'solid', 'pot'), 0, 0.15, 0, plant);
  at(cyl(0.15, 0.15, 0.02, 'solid', 'soil'), 0, 0.29, 0, plant);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * PI * 2;
    const leaf = sph(0.1, 'solid', 'leaf');
    leaf.scale.set(0.35, 1.6, 0.12);
    const piv = new THREE.Group();
    at(leaf, 0, 0.16, 0, piv);
    at(piv, 0, 0.3, 0, plant, 0, a, 0);
    piv.rotation.set(0.5 + rr(0, 0.3), a, 0, 'YXZ');
  }
  at(plant, 2.85, 0, -2.15, scene);
}

function buildCouch() {
  const g = new THREE.Group();
  for (const x of [-1, 1]) for (const z of [-0.38, 0.38]) at(cyl(0.03, 0.02, 0.08, 'wood', 'darkwood'), x, 0.04, z, g);
  at(box(2.2, 0.26, 0.9, 'fabric', 'couch', 0.03), 0, 0.21, 0, g);
  for (const x of [-0.45, 0.45]) at(box(0.9, 0.16, 0.68, 'fabric', 'cushion', 0.06), x, 0.42, 0.08, g);
  at(box(2.2, 0.5, 0.22, 'fabric', 'couch', 0.05), 0, 0.59, -0.34, g);
  for (const x of [-0.45, 0.45]) at(box(0.88, 0.42, 0.16, 'fabric', 'cushion', 0.07), x, 0.7, -0.17, g, -0.12);
  for (const x of [-1, 1]) at(box(0.2, 0.6, 0.9, 'fabric', 'couch', 0.08), x, 0.38, 0, g);
  at(box(0.36, 0.34, 0.12, 'fabric', 'pillow', 0.1), -0.72, 0.64, -0.03, g, -0.25, 0.3, 0.15);
  at(g, -0.6, 0, -1.75, scene);

  // Mochi loafing on the right cushion
  at(makeCat({ base: 'mochi', accent: 'mochiAccent', eye: 'eyeBlue', pose: 'loaf', fluffy: true, tabby: true }), 0.42, 0.5, 0.06, g, 0, -0.55, 0);

  // fur everywhere
  const f = S.fur;
  const geo = f.type === 'strand'
    ? new THREE.CylinderGeometry(0.0013, 0.0013, 0.035, 3).rotateZ(PI / 2)
    : new THREE.SphereGeometry(1, 5, 3);
  const inst = new THREE.InstancedMesh(geo, M('furbits', '#ffffff'), f.count);
  const d = new THREE.Object3D();
  const cols = [C('mochi'), C('mochi'), C('mochiAccent'), C('pixel'), C('biscuit')];
  for (let i = 0; i < f.count; i++) {
    const r = rnd();
    if (r < 0.55) { // seat top
      d.position.set(rr(-0.88, 0.88), 0.502, rr(-0.24, 0.4));
      d.rotation.set(0, rr(0, PI * 2), 0);
    } else if (r < 0.8) { // back cushion face
      const dy = rr(-0.16, 0.18);
      d.position.set(rr(-0.86, 0.86), 0.7 + dy, -0.085 - dy * 0.12);
      d.rotation.set(PI / 2 - 0.12, 0, rr(0, PI * 2), 'XZY');
    } else { // spilled on the rug in front
      d.position.set(rr(-1.0, 1.0), -0.5 + 0.512 + 0.0, rr(0.55, 1.05));
      d.rotation.set(0, rr(0, PI * 2), 0);
    }
    const s = rr(0.7, 1.3);
    d.scale.set(f.scale[0] * s, f.scale[1] * s, f.scale[2] * s);
    d.updateMatrix();
    inst.setMatrixAt(i, d.matrix);
    inst.setColorAt(i, new THREE.Color(cols[Math.floor(rnd() * cols.length)]));
  }
  inst.receiveShadow = true;
  g.add(inst);
}

function buildShelf() {
  const g = new THREE.Group();
  const W = 0.9, H = 1.6, D = 0.34;
  for (const s of [-1, 1]) at(box(0.04, H, D, 'wood', 'shelf', 0.01), s * (W / 2 - 0.02), H / 2, 0, g);
  at(box(W, 0.04, D, 'wood', 'shelf', 0.01), 0, H - 0.02, 0, g);
  at(box(W, 0.04, D, 'wood', 'shelf', 0.01), 0, 0.02, 0, g);
  at(box(W, H, 0.02, 'wood', 'shelfBack', 0.005), 0, H / 2, -D / 2 + 0.01, g);
  const levels = [0.04, 0.415, 0.815, 1.215];
  for (const y of [0.4, 0.8, 1.2]) at(box(W - 0.08, 0.03, D - 0.02, 'wood', 'shelf', 0.008), 0, y, 0, g);
  const books = C('books');
  for (let L = 0; L < 3; L++) {
    let x = -W / 2 + 0.06;
    const stop = L === 1 ? 0.05 : W / 2 - 0.06;
    while (x < stop) {
      const w = rr(0.03, 0.07), h = rr(0.2, 0.32);
      if (x + w > stop) break;
      const b = box(w, h, rr(0.2, 0.26), 'solid', books[Math.floor(rnd() * books.length)], 0.006);
      at(b, x + w / 2, levels[L] + h / 2, 0.01, g);
      x += w + 0.004;
    }
  }
  at(sph(0.08, 'fabric', 'yarn'), 0.25, 0.495, 0.02, g);
  // the next victim: a glass vase near the edge
  const vase = mesh(new THREE.LatheGeometry([0, 0.06, 0.075, 0.07, 0.04, 0.035, 0.05].map((r, i) => new THREE.Vector2(r, [0, 0, 0.05, 0.12, 0.2, 0.24, 0.27][i])), S.seg.lathe), 'glass', 'vase');
  at(vase, 0.3, H, 0.04, g);
  at(cyl(0.004, 0.004, 0.22, 'solid', 'leaf'), 0.3, H + 0.33, 0.04, g, 0, 0, 0.1);
  at(sph(0.035, 'solid', 'yarn'), 0.29, H + 0.45, 0.04, g);
  // Pixel the gremlin, paw raised
  at(makeCat({ base: 'pixel', accent: 'pixelAccent', eye: 'eyeYellow', pose: 'swipe' }), -0.12, H, 0.02, g, 0, PI / 2, 0);
  at(g, 1.95, 0, -2.28, scene);

  // the aftermath: a shattered drinking glass + puddle
  const cx = 1.75, cz = -1.35;
  const pud = new THREE.Mesh(new THREE.CircleGeometry(0.28, 32), M('puddle', 'puddle'));
  pud.rotation.x = -PI / 2; pud.scale.set(1.3, 0.8, 1); pud.position.set(cx - 0.05, 0.003, cz + 0.05); scene.add(pud);
  const base = mesh(new THREE.CylinderGeometry(0.04, 0.035, 0.05, S.seg.cyl, 1, true, 0, PI * 1.25), 'glass', 'glass');
  at(base, cx + 0.05, 0.025, cz - 0.05, scene, 0, 0.6, 0.25);
  for (let i = 0; i < 26; i++) {
    const sh = mesh(new THREE.TetrahedronGeometry(1), 'shard', 'glass');
    const a = rnd() * PI * 2, r = Math.sqrt(rnd()) * 0.5;
    sh.scale.set(rr(0.03, 0.075), rr(0.006, 0.014), rr(0.02, 0.055));
    at(sh, cx + Math.cos(a) * r, 0.006, cz + Math.sin(a) * r * 0.8, scene, rr(-0.2, 0.2), rr(0, PI * 2), rr(-0.2, 0.2));
  }
  // dustpan + hand broom, waiting
  const dp = new THREE.Group();
  at(box(0.26, 0.012, 0.22, 'plastic', 'dustpan', 0.004), 0, 0.006, 0, dp);
  at(box(0.26, 0.08, 0.014, 'plastic', 'dustpan', 0.004), 0, 0.045, -0.105, dp);
  at(cyl(0.014, 0.014, 0.16, 'plastic', 'dustpan'), 0, 0.03, -0.18, dp, PI / 2 - 0.25);
  at(dp, 2.45, 0, -0.85, scene, 0, -0.5, 0);
  const br = new THREE.Group();
  at(box(0.2, 0.05, 0.06, 'plastic', 'dustpan', 0.01), 0, 0.03, 0, br);
  at(box(0.19, 0.03, 0.065, 'solid', 'bristle', 0.002), 0, 0.012, 0.0, br);
  at(cyl(0.012, 0.012, 0.2, 'plastic', 'dustpan'), 0.18, 0.03, 0, br, 0, 0, PI / 2);
  at(br, 2.25, 0, -0.55, scene, 0, 0.9, 0);
}

function buildLitter() {
  const g = new THREE.Group();
  at(box(0.62, 0.03, 0.46, 'plastic', 'litterBox', 0.01), 0, 0.015, 0, g);
  for (const z of [-0.215, 0.215]) at(box(0.62, 0.17, 0.03, 'plastic', 'litterBox', 0.012), 0, 0.1, z, g);
  for (const x of [-0.295, 0.295]) at(box(0.03, 0.17, 0.4, 'plastic', 'litterBox', 0.012), x, 0.1, 0, g);
  at(box(0.56, 0.1, 0.4, 'litter', 'litter', 0.005), 0, 0.08, 0, g);
  const bumps = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 4), M('litterbits', '#ffffff'), 50);
  const d = new THREE.Object3D();
  for (let i = 0; i < 50; i++) {
    d.position.set(rr(-0.26, 0.26), 0.13, rr(-0.18, 0.18));
    d.scale.set(rr(0.02, 0.05), rr(0.008, 0.02), rr(0.02, 0.05));
    d.updateMatrix(); bumps.setMatrixAt(i, d.matrix); bumps.setColorAt(i, new THREE.Color(C('litter')).multiplyScalar(rr(0.88, 1.05)));
  }
  g.add(bumps);
  const poopAt = (parent, x, y, z, n, ry) => {
    const p = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const c = mesh(new THREE.CapsuleGeometry(0.018, 0.045, ...S.seg.cap), 'poop', 'poop');
      at(c, i * 0.035 - 0.03, 0.015, (i % 2) * 0.02, p, 0, 0, PI / 2 + rr(-0.4, 0.4));
      c.rotation.y = rr(-0.6, 0.6);
    }
    at(p, x, y, z, parent, 0, ry, 0);
  };
  poopAt(g, -0.12, 0.12, -0.05, 3, 0.3);
  poopAt(g, 0.14, 0.12, 0.08, 2, -0.8);
  // the scoop
  const sc = new THREE.Group();
  at(box(0.13, 0.008, 0.15, 'plastic', 'scoop', 0.003), 0, 0.004, 0, sc);
  for (const x of [-0.065, 0.065]) at(box(0.008, 0.035, 0.15, 'plastic', 'scoop', 0.003), x, 0.018, 0, sc);
  at(box(0.03, 0.012, 0.16, 'plastic', 'scoop', 0.005), 0, 0.01, 0.15, sc);
  at(sc, 0.48, 0, 0.12, g, 0, 0.4, 0);
  at(g, -2.35, 0, 0.1, scene, 0, 0.25, 0);

  // kicked-out litter + the out-of-box incident
  const bits = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M('litterbits', '#ffffff'), 70);
  for (let i = 0; i < 70; i++) {
    const a = rnd() * PI * 2, r = rr(0.36, 0.7);
    d.position.set(-2.35 + Math.cos(a) * r, 0.005, 0.1 + Math.sin(a) * r * 0.8);
    d.rotation.set(0, rr(0, 3), 0);
    const s = rr(0.008, 0.016); d.scale.set(s, s * 0.8, s);
    d.updateMatrix(); bits.setMatrixAt(i, d.matrix); bits.setColorAt(i, new THREE.Color(C('litter')).multiplyScalar(rr(0.85, 1.05)));
  }
  scene.add(bits);
  poopAt(scene, -1.95, 0, 0.66, 3, 0.9);

  // Biscuit, sitting smugly, looking right at you
  at(makeCat({ base: 'biscuit', accent: 'biscuitAccent', eye: 'eyeGreen', pose: 'sit', tabby: true }), -1.72, 0, -0.3, scene, 0, 0.5, 0);
}

// ---------- cats ----------
function makeCat(o) {
  const g = new THREE.Group();
  const bodyKind = o.tabby && S.tabby ? 'tabby' : 'catfur';
  const capsule = (r, l) => mesh(new THREE.CapsuleGeometry(r, l, ...S.seg.cap), bodyKind, o.base);
  const tail = (pts) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
    g.add(mesh(new THREE.TubeGeometry(curve, S.seg.tube[0], 0.024, S.seg.tube[1], false), 'catfur', o.base));
    at(sph(0.024, 'catfur', o.base), ...pts[pts.length - 1], g);
  };
  const paw = (x, y, z) => at(sph(0.03, 'catfur', o.accent), x, y, z, g).scale.set(1, 0.6, 1.25);

  let headPos;
  if (o.pose === 'loaf') {
    const b = capsule(0.13, 0.2);
    b.scale.set(1.15, 1, 0.8);
    at(b, 0, 0.1, 0, g, PI / 2);
    headPos = [0, 0.2, 0.21];
    paw(-0.05, 0.025, 0.25); paw(0.05, 0.025, 0.25);
    tail([[0, 0.06, -0.22], [0.13, 0.04, -0.17], [0.17, 0.04, 0.0], [0.11, 0.04, 0.18]]);
  } else if (o.pose === 'sit') {
    at(capsule(0.11, 0.18), 0, 0.22, 0, g, PI / 2 - 1.0);
    for (const x of [-0.075, 0.075]) at(sph(0.09, bodyKind, o.base), x, 0.085, -0.04, g).scale.set(0.75, 0.95, 1.2);
    for (const x of [-0.045, 0.045]) at(cyl(0.024, 0.024, 0.22, 'catfur', o.base), x, 0.11, 0.12, g);
    paw(-0.045, 0.015, 0.145); paw(0.045, 0.015, 0.145);
    at(sph(0.07, 'catfur', o.accent), 0, 0.3, 0.12, g).scale.set(0.9, 1.2, 0.6);
    headPos = [0, 0.47, 0.13];
    tail([[0, 0.03, -0.13], [0.13, 0.02, -0.09], [0.18, 0.02, 0.05], [0.12, 0.02, 0.17]]);
  } else { // stand / swipe
    at(capsule(0.11, 0.24), 0, 0.27, 0, g, PI / 2);
    for (const [x, z] of [[-0.065, -0.13], [0.065, -0.13], [0.065, 0.13]]) {
      at(cyl(0.027, 0.024, 0.2, 'catfur', o.base), x, 0.1, z, g);
      paw(x, 0.015, z + 0.01);
    }
    // raised swiping paw (cat's right = -x)
    const piv = new THREE.Group();
    at(cyl(0.025, 0.023, 0.2, 'catfur', o.base), 0, -0.1, 0, piv);
    at(sph(0.03, 'catfur', o.accent), 0, -0.2, 0.005, piv).scale.set(1, 0.7, 1.2);
    at(piv, -0.065, 0.22, 0.14, g, -1.25, 0.25, 0);
    headPos = [0, 0.4, 0.22];
    tail([[0, 0.3, -0.22], [0, 0.42, -0.36], [0.02, 0.62, -0.4], [0.06, 0.72, -0.32]]);
  }

  const h = new THREE.Group();
  at(sph(0.1, bodyKind, o.base), 0, 0, 0, h).scale.set(1.12, 0.95, 1);
  for (const x of [-0.026, 0.026]) at(sph(0.042, 'catfur', o.accent), x, -0.035, 0.07, h);
  at(sph(0.012, 'solid', 'nose'), 0, -0.012, 0.102, h);
  for (const s of [-1, 1]) {
    at(sph(0.021, 'eye', o.eye), s * 0.043, 0.015, 0.08, h);
    at(sph(0.012, 'solid', 'pupil'), s * 0.045, 0.016, 0.097, h).scale.set(0.45, 1, 0.5);
    at(cone(0.042, 0.085, 'catfur', o.base), s * 0.058, 0.09, -0.01, h, 0, 0, -s * 0.35);
    at(cone(0.026, 0.055, 'solid', 'earInner'), s * 0.056, 0.085, 0.004, h, 0, 0, -s * 0.35);
  }
  if (o.fluffy) {
    for (const s of [-1, 1]) at(sph(0.045, 'catfur', o.base), s * 0.09, -0.03, 0.0, h).scale.set(0.8, 1, 1);
    at(sph(0.09, 'catfur', o.accent), 0, -0.1, 0.0, h).scale.set(1.1, 0.8, 0.9);
  }
  at(h, ...headPos, g, o.pose === 'sit' ? -0.1 : 0.05, o.pose === 'loaf' ? 0.4 : 0, 0);
  return g;
}

// ---------- first-person held lint roller ----------
function buildViewmodel() {
  const vm = new THREE.Group();
  const roller = new THREE.Group();
  at(cyl(0.05, 0.05, 0.13, 'solid', 'roller'), 0, 0, 0, roller, 0, 0, PI / 2);
  for (const x of [-0.068, 0.068]) at(cyl(0.035, 0.035, 0.006, 'plastic', 'rollerHandle'), x, 0, 0, roller, 0, 0, PI / 2);
  at(cyl(0.008, 0.008, 0.075, 'plastic', 'rollerHandle'), 0.071, 0.0, 0.03, roller, PI / 2);
  at(cyl(0.008, 0.008, 0.075, 'plastic', 'rollerHandle'), 0.035, 0.0, 0.068, roller, 0, 0, PI / 2);
  at(cyl(0.017, 0.02, 0.17, 'plastic', 'rollerHandle'), 0.0, 0.0, 0.15, roller, PI / 2);
  at(roller, 0, 0, 0, vm);
  // simple mitten hand + sleeve around the grip
  at(box(0.075, 0.06, 0.09, 'solid', 'hand', 0.025), 0, 0, 0.15, vm);
  at(cyl(0.045, 0.05, 0.25, 'fabric', 'sleeve'), 0, -0.01, 0.31, vm, PI / 2);
  vm.traverse((o) => { o.castShadow = false; });
  vm.scale.setScalar(0.75);
  at(vm, 0.27, -0.24, -0.62, camera, 0.45, 0.45, 0.2);
}

buildRoom();
buildCouch();
buildShelf();
buildLitter();
buildViewmodel();
S.setup({ scene, renderer, camera, lampPos });

// ---------- UI + loop ----------
if (!SHOT) {
  const ui = document.getElementById('ui');
  ui.innerHTML = `<b>${S.name}</b> &nbsp;·&nbsp; drag to orbit<br>` +
    Object.entries(STYLES).map(([id, s]) => `<a href="?style=${id}" class="${id === styleId ? 'on' : ''}">${s.name}</a>`).join('');
  ui.style.display = 'block';
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(camTarget);
  controls.enableDamping = true;
  controls.update();
  renderer.setAnimationLoop(() => {
    controls.update();
    S.render ? S.render(renderer, scene, camera) : renderer.render(scene, camera);
  });
} else {
  let frames = 0;
  renderer.setAnimationLoop(() => {
    S.render ? S.render(renderer, scene, camera) : renderer.render(scene, camera);
    if (++frames > 3) { renderer.setAnimationLoop(null); document.title = 'ready'; }
  });
}
