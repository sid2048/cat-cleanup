// Grid-based A* for cats walking on the floor. Elevated spots are reached by scripted jumps.
export class NavGrid {
  constructor(b, cell = 0.15) {
    this.minX = b.minX; this.minZ = b.minZ; this.cell = cell;
    this.w = Math.ceil((b.maxX - b.minX) / cell);
    this.h = Math.ceil((b.maxZ - b.minZ) / cell);
    this.blocked = new Uint8Array(this.w * this.h);
  }
  idx(i, j) { return j * this.w + i; }
  toCell(x, z) { return [Math.floor((x - this.minX) / this.cell), Math.floor((z - this.minZ) / this.cell)]; }
  center(i, j) { return { x: this.minX + (i + 0.5) * this.cell, z: this.minZ + (j + 0.5) * this.cell }; }
  inside(i, j) { return i >= 0 && j >= 0 && i < this.w && j < this.h; }
  free(i, j) { return this.inside(i, j) && !this.blocked[this.idx(i, j)]; }
  freeAt(x, z) { const [i, j] = this.toCell(x, z); return this.free(i, j); }

  blockRect(minX, maxX, minZ, maxZ) {
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const c = this.center(i, j);
      if (c.x > minX && c.x < maxX && c.z > minZ && c.z < maxZ) this.blocked[this.idx(i, j)] = 1;
    }
  }
  blockBorder(margin) {
    for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) {
      const c = this.center(i, j);
      if (c.x - this.minX < margin || c.z - this.minZ < margin ||
          this.minX + this.w * this.cell - c.x < margin || this.minZ + this.h * this.cell - c.z < margin) this.blocked[this.idx(i, j)] = 1;
    }
  }

  nearestFree(x, z) {
    const [ci, cj] = this.toCell(x, z);
    if (this.free(ci, cj)) return [ci, cj];
    for (let r = 1; r < 25; r++) {
      let best = null, bd = Infinity;
      for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        if (this.free(ci + di, cj + dj)) {
          const d = di * di + dj * dj;
          if (d < bd) { bd = d; best = [ci + di, cj + dj]; }
        }
      }
      if (best) return best;
    }
    return [ci, cj];
  }

  lineFree(a, b) {
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    const n = Math.ceil(d / (this.cell * 0.4));
    for (let k = 0; k <= n; k++) {
      const t = n ? k / n : 0;
      if (!this.freeAt(a.x + (b.x - a.x) * t, a.z + (b.z - a.z) * t)) return false;
    }
    return true;
  }

  randomFree(near = null, maxDist = Infinity, minDist = 0, avoid = null, avoidDist = 0) {
    for (let t = 0; t < 200; t++) {
      const i = Math.floor(Math.random() * this.w), j = Math.floor(Math.random() * this.h);
      if (!this.free(i, j)) continue;
      const c = this.center(i, j);
      if (near) {
        const d = Math.hypot(c.x - near.x, c.z - near.z);
        if (d > maxDist || d < minDist) continue;
      }
      if (avoid && Math.hypot(c.x - avoid.x, c.z - avoid.z) < avoidDist) continue;
      return c;
    }
    const [i, j] = this.nearestFree(near ? near.x : 0, near ? near.z : 0);
    return this.center(i, j);
  }

  findPath(from, to) {
    const [si, sj] = this.nearestFree(from.x, from.z);
    const [gi, gj] = this.nearestFree(to.x, to.z);
    const N = this.w * this.h, start = this.idx(si, sj), goal = this.idx(gi, gj);
    const g = new Float32Array(N).fill(Infinity), came = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
    const heap = [];
    const push = (n, f) => {
      heap.push([f, n]);
      let k = heap.length - 1;
      while (k > 0) { const p = (k - 1) >> 1; if (heap[p][0] <= heap[k][0]) break; [heap[p], heap[k]] = [heap[k], heap[p]]; k = p; }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length) {
        heap[0] = last;
        let k = 0;
        for (;;) {
          const l = 2 * k + 1, r = l + 1;
          let m = k;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === k) break;
          [heap[m], heap[k]] = [heap[k], heap[m]]; k = m;
        }
      }
      return top[1];
    };
    const hfn = (i, j) => Math.hypot(i - gi, j - gj);
    g[start] = 0;
    push(start, hfn(si, sj));
    let found = false;
    while (heap.length) {
      const n = pop();
      if (closed[n]) continue;
      closed[n] = 1;
      if (n === goal) { found = true; break; }
      const i = n % this.w, j = (n / this.w) | 0;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = i + di, nj = j + dj;
        if (!this.free(ni, nj)) continue;
        if (di && dj && (!this.free(i + di, j) || !this.free(i, j + dj))) continue; // no corner cutting
        const m = this.idx(ni, nj);
        const ng = g[n] + (di && dj ? 1.4142 : 1);
        if (ng < g[m]) { g[m] = ng; came[m] = n; push(m, ng + hfn(ni, nj)); }
      }
    }
    if (!found) return null;
    const cells = [];
    for (let n = goal; n !== -1; n = came[n]) cells.push(this.center(n % this.w, (n / this.w) | 0));
    cells.reverse();
    // string-pull smoothing
    const out = [];
    let a = { x: from.x, z: from.z };
    let k = 0;
    while (k < cells.length) {
      let far = k;
      for (let m = cells.length - 1; m > k; m--) if (this.lineFree(a, cells[m])) { far = m; break; }
      out.push(cells[far]);
      a = cells[far];
      k = far + 1;
    }
    out.push({ x: to.x, z: to.z });
    return out;
  }
}
