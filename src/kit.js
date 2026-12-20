// Level-building kit shared by every map: shell (floor, walls, ceiling, windows, door), colliders, fur surfaces,
// nap spots, knock-off slots, and the furniture every home has (litter box, food bowl, trash cans, cat tree, cat bed,
// plants, rugs, interior walls). A level builder gets a kit K and fills in W (see world.js).
import * as THREE from 'three';
import { PAL, PI, mat, basic, mesh, at, box, sph, cyl, rand, shade, canvasTex } from './gfx.js';
import { wantsTouch } from './touch.js';

// wall sides: n = the minZ wall, s = maxZ, w = minX, e = maxX. Local frame for things on a wall: x along it, +z into the room.
const SIDES = {
  n: (B, a, off) => ({ x: a, z: B.minZ + off, ry: 0 }),
  s: (B, a, off) => ({ x: a, z: B.maxZ - off, ry: PI }),
  w: (B, a, off) => ({ x: B.minX + off, z: a, ry: PI / 2 }),
  e: (B, a, off) => ({ x: B.maxX - off, z: a, ry: -PI / 2 }),
};

export function makeKit(scene, W) {
  const B = W.bounds;
  const K = { scene, W, B, anims: [], rugs: [] };
  const col = (K.col = (minX, maxX, minZ, maxZ, h, o = {}) =>
    W.colliders.push({ minX, maxX, minZ, maxZ, h, player: o.player ?? true, nav: o.nav ?? true }));
  const colC = (K.colC = (cx, cz, w, d, h, o) => col(cx - w / 2, cx + w / 2, cz - d / 2, cz + d / 2, h, o));
  const tag = (K.tag = (o, kind, extra = {}) => { o.userData.kind = kind; Object.assign(o.userData, extra); return o; });
  K.anim = (fn) => K.anims.push(fn);
  K.onWall = (side, along, off = 0) => SIDES[side](B, along, off);
  K.place = (obj, side, along, y = 0, off = 0) => { const p = K.onWall(side, along, off); return at(obj, p.x, y, p.z, scene, 0, p.ry); };

  K.furSurface = (name, meshes, circle = null) => {
    const b = new THREE.Box3();
    meshes.forEach((m) => { m.updateWorldMatrix(true, false); b.expandByObject(m); });
    const s = { name, minX: b.min.x + 0.03, maxX: b.max.x - 0.03, minZ: b.min.z + 0.03, maxZ: b.max.z - 0.03, y: b.max.y, circle };
    meshes.forEach((m) => tag(m, 'fur', { surface: s }));
    W.furSurfaces.push(s);
    return s;
  };
  // `clear`: box the whole cat (nose to rump) must stay inside, so it never clips couch backs/arms
  K.napSpot = (surface, x, z, ax, az, clear = null, warm = false) => {
    const n = { surface, pos: new THREE.Vector3(x, surface.y, z), access: { x: ax, z: az }, clear, occupiedBy: null, warm };
    W.napSpots.push(n);
    return n;
  };
  // knock-off slot. plants: 'only' = always a potted plant, 'often' = plants mixed in more than usual.
  // kinds: optional list of item types this slot prefers (e.g. bathroom toiletries)
  K.slot = (where, item, stand, face, push, access, plants = null, kinds = null) => {
    const p = new THREE.Vector3(push[0], 0, push[1]).normalize();
    const s = {
      where, item: null, reservedBy: null, refillT: 0, plants, kinds,
      itemPos: new THREE.Vector3(...item), stand: new THREE.Vector3(...stand),
      faceYaw: Math.atan2(face[0], face[1]), push: p, access: { x: access[0], z: access[1] },
    };
    W.slots.push(s);
    return s;
  };

  // ---------------- shell ----------------
  K.planks = (color = PAL.floor, rx = B.maxX - B.minX, rz = B.maxZ - B.minZ) => canvasTex(512, (g, s) => {
    const rows = 8, rh = s / rows;
    for (let i = 0; i < rows; i++) {
      let x = -Math.random() * s * 0.5;
      while (x < s) {
        const len = s * (0.35 + Math.random() * 0.4);
        g.fillStyle = shade(color, 0.88 + Math.random() * 0.2);
        g.fillRect(x, i * rh, len, rh);
        g.fillStyle = 'rgba(70,35,10,0.35)';
        g.fillRect(x, i * rh, 2, rh);
        x += len;
      }
      g.fillStyle = 'rgba(70,35,10,0.35)';
      g.fillRect(0, i * rh, s, 2);
    }
  }, rx / 2, rz / 2);
  K.tiles = (c1, c2, grout, size = 1.6, w = 1, d = 1, n = 4) => canvasTex(256, (g, s) => {
    g.fillStyle = grout; g.fillRect(0, 0, s, s);
    const t = s / n;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      g.fillStyle = shade((x + y) % 2 ? c2 : c1, 0.96 + Math.random() * 0.07);
      g.fillRect(x * t + 2, y * t + 2, t - 4, t - 4);
    }
  }, w / size, d / size);
  // a floor patch (tile, lino...) laid over the main floor; returns its rect (for spotless zones)
  K.floorPatch = (x, z, w, d, tex, y = 0.002) => {
    const m = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), { cast: false });
    at(tag(m, 'floor'), x, y, z, scene, -PI / 2);
    return { minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: z + d / 2 };
  };
  // floor + four walls with baseboards + ceiling with flush lights
  K.shell = ({ floorTex, walls = [PAL.wall, PAL.wall, PAL.wall2, PAL.wall2], ceiling = PAL.ceiling, lamps = [] } = {}) => {
    const w = B.maxX - B.minX, d = B.maxZ - B.minZ, cx = (B.minX + B.maxX) / 2, cz = (B.minZ + B.maxZ) / 2;
    const floor = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: floorTex || K.planks(), roughness: 0.8 }), { cast: false });
    at(tag(floor, 'floor'), cx, 0, cz, scene, -PI / 2);
    K.walls = {};
    ['n', 's', 'w', 'e'].forEach((side, i) => {
      const len = side === 'n' || side === 's' ? w : d, along = side === 'n' || side === 's' ? cx : cz;
      const m = mesh(new THREE.PlaneGeometry(len, B.h), mat(walls[i], { flatShading: false }), { cast: false });
      K.place(m, side, along, B.h / 2);
      const bb = box(len, 0.1, 0.02, PAL.trim);
      bb.castShadow = false;
      at(bb, 0, -B.h / 2 + 0.05, 0.01, m);
      K.walls[side] = m;
    });
    at(mesh(new THREE.PlaneGeometry(w, d), mat(ceiling, { flatShading: false }), { cast: false }), cx, B.h, cz, scene, PI / 2);
    for (const [x, z] of lamps) {
      const l = cyl(0.25, 0.25, 0.04, basic('#fff8e8'));
      l.castShadow = false;
      at(l, x, B.h - 0.02, z, scene);
    }
  };
  // window on a wall: sky pane, white frame with a cross, sill, optional curtains
  K.window = (side, along, y, w, h, { curtains = false, curtain = PAL.curtain, sky = PAL.sky, map = null } = {}) => {
    const g = new THREE.Group();
    at(mesh(new THREE.PlaneGeometry(w, h), map ? new THREE.MeshBasicMaterial({ map }) : basic(sky), { cast: false }), 0, 0, 0.01, g);
    for (const [bw, bh, bx, by] of [[w + 0.12, 0.06, 0, h / 2 + 0.03], [w + 0.12, 0.06, 0, -h / 2 - 0.03], [0.06, h + 0.12, w / 2 + 0.03, 0], [0.06, h + 0.12, -w / 2 - 0.03, 0], [0.03, h, 0, 0], [w, 0.03, 0, 0]])
      at(box(bw, bh, 0.05, PAL.trim), bx, by, 0.03, g);
    at(box(w + 0.2, 0.04, 0.14, PAL.trim), 0, -h / 2 - 0.07, 0.07, g);
    if (curtains) for (const s of [-1, 1]) at(box(0.34, h + 0.6, 0.05, curtain), s * (w / 2 + 0.2), -0.1, 0.07, g);
    return K.place(g, side, along, y);
  };
  K.art = (side, along, y, w, h, color, frame = PAL.woodDark) => {
    const g = new THREE.Group();
    at(box(w, h, 0.03, frame), 0, 0, 0.015, g);
    at(box(w - 0.08, h - 0.08, 0.01, color), 0, 0, 0.035, g);
    return K.place(g, side, along, y);
  };
  // the front door (the guests come in through it at the end of a shift): hinged, a lit hallway behind it, a mat in front
  K.door = (side, along, { color = PAL.door, matColor = PAL.mat } = {}) => {
    const dg = K.place(new THREE.Group(), side, along, 0);
    const hall = canvasTex(128, (g, sz) => {
      const gr = g.createLinearGradient(0, 0, 0, sz);
      gr.addColorStop(0, '#fff1d2'); gr.addColorStop(0.75, '#d9bf92'); gr.addColorStop(0.76, '#8a6a48'); gr.addColorStop(1, '#6e5238');
      g.fillStyle = gr; g.fillRect(0, 0, sz, sz);
      g.fillStyle = '#f7ead2'; g.fillRect(0, sz * 0.72, sz, sz * 0.04);
      g.fillStyle = '#b5523b'; g.fillRect(sz * 0.3, sz * 0.25, sz * 0.4, sz * 0.25);
      g.fillStyle = '#ffe9a8'; g.fillRect(sz * 0.34, sz * 0.29, sz * 0.32, sz * 0.17);
    });
    hall.wrapS = hall.wrapT = THREE.ClampToEdgeWrapping;
    at(mesh(new THREE.PlaneGeometry(0.9, 2.08), basic('#ffffff', { map: hall }), { cast: false }), 0, 1.04, 0.004, dg);
    const pivot = at(new THREE.Group(), 0.475, 0, 0.03, dg); // rotation.y > 0 swings it into the room
    at(box(0.95, 2.1, 0.06, color), -0.475, 1.05, 0, pivot);
    at(box(0.7, 0.8, 0.01, shade(color, 0.9)), -0.475, 1.5, 0.034, pivot);
    at(box(0.7, 0.7, 0.01, shade(color, 0.9)), -0.475, 0.5, 0.034, pivot);
    at(sph(0.035, PAL.steel), -0.83, 1.0, 0.05, pivot);
    at(tag(box(1.0, 0.012, 0.6, matColor), 'floor'), 0, 0.006, 0.45, dg).castShadow = false;
    W.door = pivot;
    dg.updateMatrixWorld(true);
    const pt = (z) => dg.localToWorld(new THREE.Vector3(0, 0, z));
    W.guest = { ...(W.guest || {}), spawn: pt(0.05), enter: pt(0.7), yaw: dg.rotation.y };
    return dg;
  };
  // a round/oval rug: walkable, cleanable, and it lifts messes 12 mm
  K.rug = (x, z, rx, rz, color = PAL.rug, seg = 20) => {
    const r = mesh(new THREE.CylinderGeometry(1, 1, 0.012, seg), color, { cast: false });
    r.scale.set(rx, 1, rz);
    at(tag(r, 'floor'), x, 0.006, z, scene);
    K.rugs.push({ x, z, rx, rz });
    return r;
  };
  // interior wall from (x0,z0) to (x1,z1) (axis-aligned) with an open doorway between `gap` = [a, b] along it
  K.partition = (x0, z0, x1, z1, gap, color = PAL.wall, t = 0.1) => {
    const horiz = z0 === z1, a0 = horiz ? x0 : z0, a1 = horiz ? x1 : z1;
    const segs = gap ? [[a0, gap[0]], [gap[1], a1]] : [[a0, a1]];
    for (const [s0, s1] of segs) {
      if (s1 - s0 < 0.01) continue;
      const len = s1 - s0, mid = (s0 + s1) / 2;
      const m = box(horiz ? len : t, B.h, horiz ? t : len, mat(color, { flatShading: false }));
      at(m, horiz ? mid : x0, B.h / 2, horiz ? z0 : mid, scene);
      for (const sd of [-1, 1]) { // baseboards both sides
        const bb = box(horiz ? len : 0.02, 0.1, horiz ? 0.02 : len, PAL.trim);
        at(bb, horiz ? mid : x0 + sd * (t / 2 + 0.01), 0.05, horiz ? z0 + sd * (t / 2 + 0.01) : mid, scene);
      }
      if (horiz) col(s0, s1, z0 - t / 2, z0 + t / 2, B.h); else col(x0 - t / 2, x0 + t / 2, s0, s1, B.h);
    }
    if (gap) { // door frame trim
      const g0 = gap[0], g1 = gap[1];
      for (const a of [g0, g1]) at(box(horiz ? 0.06 : t + 0.04, 2.1, horiz ? t + 0.04 : 0.06, PAL.trim), horiz ? a : x0, 1.05, horiz ? z0 : a, scene);
      at(box(horiz ? g1 - g0 + 0.12 : t + 0.04, B.h - 2.1, horiz ? t + 0.04 : g1 - g0 + 0.12, mat(color, { flatShading: false })), horiz ? (g0 + g1) / 2 : x0, (B.h + 2.1) / 2, horiz ? z0 : (g0 + g1) / 2, scene);
    }
  };

  // ---------------- cat essentials ----------------
  K.litterBox = (x, z, access) => {
    const lb = new THREE.Group();
    at(box(0.62, 0.03, 0.46, PAL.litterBox), 0, 0.015, 0, lb);
    for (const zz of [-0.215, 0.215]) at(box(0.62, 0.17, 0.03, PAL.litterBox), 0, 0.1, zz, lb);
    for (const xx of [-0.295, 0.295]) at(box(0.03, 0.17, 0.4, PAL.litterBox), xx, 0.1, 0, lb);
    at(tag(box(0.56, 0.1, 0.4, PAL.litter), 'litter'), 0, 0.08, 0, lb);
    for (let i = 0; i < 30; i++) {
      const b = sph(1, PAL.litter);
      b.scale.set(rand(0.02, 0.05), rand(0.008, 0.02), rand(0.02, 0.05));
      at(tag(b, 'litter'), rand(-0.25, 0.25), 0.13, rand(-0.17, 0.17), lb);
    }
    at(lb, x, 0, z, scene);
    const out = Math.atan2(access.z - z, access.x - x); // cats that refuse the box go on the floor on the open side
    W.litter = {
      center: new THREE.Vector3(x, 0.13, z), halfX: 0.22, halfZ: 0.14, access,
      randomSpot() { return new THREE.Vector3(this.center.x + rand(-0.12, 0.12), 0.13, this.center.z + rand(-0.06, 0.06)); },
      outsideSpot() { const a = out + rand(-1.0, 1.0), r = rand(0.55, 0.8); return W.pushOut(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.1); },
    };
  };
  K.bowl = (x, z, access, faceYaw) => {
    const g = new THREE.Group();
    at(cyl(0.12, 0.09, 0.055, '#e2574c', 12), 0, 0.0275, 0, g);
    at(cyl(0.1, 0.1, 0.006, '#7a2f28', 12), 0, 0.053, 0, g);
    const kibble = new THREE.Group();
    for (let i = 0; i < 14; i++) {
      const a = rand(0, PI * 2), r = Math.sqrt(Math.random()) * 0.075;
      at(sph(0.014, i % 3 ? '#a8693a' : '#c98a4f'), Math.cos(a) * r, 0, Math.sin(a) * r, kibble);
    }
    at(kibble, 0, 0.05, 0, g);
    at(tag(g, 'bowl'), x, 0, z, scene);
    colC(x, z, 0.24, 0.24, 0.06, { nav: false });
    W.bowl = {
      x, z, access, faceYaw, level: 0, busyBy: null, kibble,
      setLevel(v) {
        this.level = Math.max(0, Math.min(1, v));
        kibble.visible = this.level > 0.01;
        kibble.position.y = 0.03 + this.level * 0.03;
        kibble.scale.set(0.6 + this.level * 0.4, 1, 0.6 + this.level * 0.4);
      },
    };
  };
  K.trashCan = (x, z, color = PAL.trash) => {
    const g = new THREE.Group();
    at(cyl(0.2, 0.17, 0.55, color), 0, 0.275, 0, g);
    at(cyl(0.215, 0.215, 0.04, shade(color, 0.75)), 0, 0.56, 0, g);
    at(cyl(0.05, 0.05, 0.02, PAL.steel), 0, 0.59, 0, g);
    at(tag(g, 'trash', { can: { x, z } }), x, 0, z, scene);
    colC(x, z, 0.42, 0.42, 0.6);
    W.trashCans.push({ x, z, group: g });
  };
  K.catTree = (x, z, access) => {
    const tree = new THREE.Group();
    at(box(0.55, 0.06, 0.55, PAL.bedIn), 0, 0.03, 0, tree);
    at(cyl(0.06, 0.06, 0.9, PAL.rope), 0, 0.48, 0, tree);
    at(cyl(0.27, 0.27, 0.05, PAL.woodLight, 10), 0, 0.925, 0, tree);
    const top = at(cyl(0.24, 0.24, 0.04, PAL.bed, 10), 0, 0.97, 0, tree);
    at(sph(0.04, '#e26d8a'), 0.18, 0.75, 0.0, tree);
    at(cyl(0.003, 0.003, 0.15, PAL.metal), 0.18, 0.85, 0, tree);
    at(tree, x, 0, z, scene);
    colC(x, z, 0.3, 0.3, 0.9);
    const s = K.furSurface('the cat tree', [top], { x, z, r: 0.2 });
    K.napSpot(s, x, z, access.x, access.z);
  };
  K.catBed = (x, z, access, color = PAL.bed) => {
    const bed = new THREE.Group();
    at(mesh(new THREE.TorusGeometry(0.25, 0.08, 5, 10), color), 0, 0.08, 0, bed, PI / 2);
    const bedIn = at(cyl(0.23, 0.23, 0.05, PAL.bedIn, 10), 0, 0.035, 0, bed);
    at(bed, x, 0, z, scene);
    const s = K.furSurface('the cat bed', [bedIn], { x, z, r: 0.15 }); // inside the rim (its tube overhangs to r≈0.17)
    K.napSpot(s, x, z, access.x, access.z);
  };
  K.plant = (x, z, s = 1, pot = PAL.pot) => {
    const p = new THREE.Group();
    at(cyl(0.16, 0.12, 0.3, pot), 0, 0.15, 0, p);
    at(cyl(0.145, 0.145, 0.016, PAL.soil), 0, 0.306, 0, p);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * PI * 2;
      const leaf = sph(0.1, PAL.leaf);
      leaf.scale.set(0.35, 1.6, 0.12);
      const piv = new THREE.Group();
      at(leaf, 0, 0.16, 0, piv);
      at(piv, 0, 0.3, 0, p);
      piv.rotation.set(0.5 + rand(0, 0.3), a, 0, 'YXZ');
    }
    p.scale.setScalar(s);
    at(p, x, 0, z, scene);
    colC(x, z, 0.34 * s, 0.34 * s, 0.6);
    return p;
  };
  // a simple four-legged table/stand top at height h; returns the top mesh
  K.table = (x, z, w, d, h, top = PAL.woodLight, legs = PAL.woodDark, ry = 0) => {
    const g = new THREE.Group();
    const t = at(box(w, 0.04, d, top), 0, h - 0.02, 0, g);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) at(box(0.04, h - 0.04, 0.04, legs), sx * (w / 2 - 0.04), (h - 0.04) / 2, sz * (d / 2 - 0.04), g);
    at(g, x, 0, z, scene, 0, ry);
    const rot = Math.abs(Math.sin(ry)) > 0.5;
    colC(x, z, rot ? d : w, rot ? w : d, h);
    return t;
  };

  // ---------------- lights ----------------
  K.lights = ({ hemi = ['#ffecd2', '#c99e78', 1.45], sun = ['#ffd6a0', 2.2, [-3, 6, 4]], points = [] } = {}) => {
    const hl = new THREE.HemisphereLight(...hemi);
    scene.add(hl);
    const sl = new THREE.DirectionalLight(sun[0], sun[1]);
    W.lights = { hemi: hl, sun: sl, hemiBase: hl.intensity, sunBase: sl.intensity };
    sl.position.set(...sun[2]);
    sl.target.position.set((B.minX + B.maxX) / 2, 0, (B.minZ + B.maxZ) / 2 - 0.5);
    sl.castShadow = true;
    const c = sl.shadow.camera;
    c.left = -7; c.right = 7; c.top = 6; c.bottom = -6; c.near = 0.5; c.far = 20;
    sl.shadow.mapSize.setScalar(wantsTouch() ? 1024 : 2048); // phones: a quarter of the shadow texels
    sl.shadow.bias = -0.0004;
    sl.shadow.normalBias = 0.02;
    scene.add(sl, sl.target);
    for (const [x, y, z, i, color = '#ffb35c'] of points) {
      const pl = new THREE.PointLight(color, i, 4.5, 1.5);
      pl.position.set(x, y, z);
      scene.add(pl);
    }
  };

  // ---------------- wrap up: collision helpers + per-frame animation ----------------
  K.finish = () => {
    if (!W.floorY) W.floorY = (x, z) => (K.rugs.some((r) => ((x - r.x) / r.rx) ** 2 + ((z - r.z) / r.rz) ** 2 < 0.97) ? 0.012 : 0);
    W.isInsideCollider = (x, z, margin = 0) =>
      W.colliders.some((k) => x > k.minX - margin && x < k.maxX + margin && z > k.minZ - margin && z < k.maxZ + margin);
    // nudge a floor point out of furniture footprints and inside the walls
    W.pushOut = (x, z, margin = 0.05) => {
      x = Math.min(B.maxX - 0.1, Math.max(B.minX + 0.1, x));
      z = Math.min(B.maxZ - 0.1, Math.max(B.minZ + 0.1, z));
      for (const k of W.colliders) {
        if (x > k.minX - margin && x < k.maxX + margin && z > k.minZ - margin && z < k.maxZ + margin) {
          const opts = [[k.minX - margin - x, 0], [k.maxX + margin - x, 0], [0, k.minZ - margin - z], [0, k.maxZ + margin - z]]
            .sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]));
          x += opts[0][0]; z += opts[0][1];
        }
      }
      return { x, z };
    };
    W.animate = (dt, game) => { for (const f of K.anims) f(dt, game); };
  };
  return K;
}
