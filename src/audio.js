// Call shapes for vocal(): contours are [time 0..1, value]; f0 is relative to the cat's base pitch,
// F1/F2 are formant frequencies in Hz (mouth shape: ee ~ 350/2300, ah ~ 850/1500, oo ~ 450/900).
const SHAPES = {
  meow:    { dur: [0.45, 0.75], pitch: 1, vol: 1, rasp: 0, vib: 0.2,
             f0: [[0, 0.82], [0.32, 1.3], [1, 0.8]], F1: [[0, 350], [0.35, 850], [1, 450]], F2: [[0, 2300], [0.35, 1500], [1, 900]] },
  mew:     { dur: [0.16, 0.3], pitch: 1.35, vol: 1.3, rasp: 0, vib: 0,
             f0: [[0, 1.1], [0.4, 1.25], [1, 1.05]], F1: [[0, 400], [0.4, 750], [1, 550]], F2: [[0, 2500], [0.4, 2000], [1, 1700]] },
  mrrp:    { dur: [0.3, 0.42], pitch: 1.05, vol: 2.6, rasp: 0, vib: 0, trill: 0.6,
             f0: [[0, 0.95], [0.6, 1.0], [0.85, 1.3], [1, 1.2]], F1: [[0, 300], [0.6, 380], [1, 650]], F2: [[0, 1100], [0.6, 1300], [1, 1900]] },
  ek:      { dur: [0.04, 0.06], pitch: 1.6, vol: 2.2, rasp: 0.15, vib: 0,
             f0: [[0, 1.1], [1, 0.9]], F1: [[0, 600], [1, 500]], F2: [[0, 2600], [1, 2300]] },
  demand:  { dur: [0.8, 1.05], pitch: 0.95, vol: 1.2, rasp: 0.05, vib: 0.6,
             f0: [[0, 0.85], [0.3, 0.95], [0.62, 1.45], [1, 0.95]], F1: [[0, 380], [0.3, 420], [0.62, 900], [1, 420]], F2: [[0, 1000], [0.3, 1100], [0.62, 1600], [1, 850]] },
  yowl:    { dur: [1.0, 1.35], pitch: 0.72, vol: 1.25, rasp: 0.35, vib: 2.5,
             f0: [[0, 0.8], [0.35, 1.12], [0.7, 0.98], [1, 0.7]], F1: [[0, 420], [0.35, 700], [0.7, 820], [1, 400]], F2: [[0, 900], [0.35, 1150], [0.7, 1400], [1, 800]] },
  grumble: { dur: [0.45, 0.6], pitch: 0.78, vol: 1.5, rasp: 0.3, vib: 0.4, trill: 0.45,
             f0: [[0, 0.9], [0.45, 1.05], [1, 0.72]], F1: [[0, 320], [0.45, 700], [1, 420]], F2: [[0, 1000], [0.45, 1300], [1, 850]] },
  // people (the guests use a much lower vox.pitch): a bright "hey!" and a party "wooo!"
  hey:     { dur: [0.3, 0.4], pitch: 1, vol: 1.3, rasp: 0, vib: 0,
             f0: [[0, 1.0], [0.3, 1.3], [1, 0.95]], F1: [[0, 500], [0.3, 680], [1, 380]], F2: [[0, 1800], [0.3, 2050], [1, 2350]] },
  woo:     { dur: [0.7, 0.95], pitch: 1, vol: 1.4, rasp: 0.05, vib: 1.2,
             f0: [[0, 0.85], [0.35, 1.45], [1, 1.25]], F1: [[0, 320], [0.35, 360], [1, 330]], F2: [[0, 750], [0.35, 850], [1, 800]] },
};

// Procedural WebAudio sound effects (no asset files). Positional sounds fade with distance to the player.
export class Sfx {
  constructor(game) { this.game = game; this.ctx = null; this.loops = {}; this.muted = false; }

  init() {
    if (this.ctx) { this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = (this.ctx = new AC());
    this.master = ctx.createGain();
    this.master.gain.value = 0.6;
    this.master.connect(ctx.destination);
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const mk = (type, freq, q) => {
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(f).connect(g).connect(this.master); src.start();
      return g;
    };
    this.loops = { roll: mk('lowpass', 240, 0.8), sweep: mk('bandpass', 2600, 0.8), spray: mk('highpass', 4500, 0.7), rain: mk('bandpass', 2200, 0.4) };
    // purr: low rumble chopped into sharp ~25 Hz pulses (each cat sets its own rate and tone, see purr())
    {
      const src = ctx.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 180; f.Q.value = 1.8;
      const am = ctx.createGain(); am.gain.value = 0.08;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 26;
      const shaper = ctx.createWaveShaper(); // sine -> narrow pulses: sounds like a rattle, not a wobble
      const curve = new Float32Array(256);
      for (let i = 0; i < 256; i++) { const x = i / 127.5 - 1; curve[i] = Math.pow(Math.max(0, x), 2.5) * 1.6; }
      shaper.curve = curve;
      lfo.connect(shaper).connect(am.gain);
      const body = ctx.createOscillator(); body.type = 'triangle'; body.frequency.value = 52; // chesty hum under the rattle
      const bodyG = ctx.createGain(); bodyG.gain.value = 0.25;
      body.connect(bodyG).connect(am);
      const g = ctx.createGain(); g.gain.value = 0;
      src.connect(f).connect(am).connect(g).connect(this.master);
      src.start(); lfo.start(); body.start();
      this.loops.purr = g;
      this.purrNodes = { f, lfo, body, bodyG };
      this.purrPhase = 0; this.purrK = 0; this.purrCat = null;
    }
    // lint roller: short crackle grains (sticky tape peeling) through a shared filter
    this.clicks = [0, 1, 2, 3].map((k) => {
      const n = Math.floor(ctx.sampleRate * (0.004 + k * 0.002)), b = ctx.createBuffer(1, n, ctx.sampleRate), c = b.getChannelData(0);
      let lp = 0;
      for (let i = 0; i < n; i++) { lp += (Math.random() * 2 - 1 - lp) * 0.5; c[i] = lp * Math.pow(1 - i / n, 2); }
      return b;
    });
    const cf = ctx.createBiquadFilter(); cf.type = 'bandpass'; cf.frequency.value = 1500; cf.Q.value = 0.6;
    this.crackleBus = ctx.createGain(); this.crackleBus.gain.value = 1;
    cf.connect(this.crackleBus).connect(this.master);
    this.crackleIn = cf; this.crackleAcc = 0;
    // fly buzz: a thin sawtooth whine, wobbling in pitch like wings changing beat
    {
      const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 210;
      const wob = ctx.createOscillator(); wob.frequency.value = 7;
      const wobG = ctx.createGain(); wobG.gain.value = 14;
      wob.connect(wobG).connect(o.frequency);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 650; f.Q.value = 1.2;
      const g = ctx.createGain(); g.gain.value = 0;
      o.connect(f).connect(g).connect(this.master);
      o.start(); wob.start();
      this.loops.buzz = g;
      this.buzzNodes = { o, wob };
    }
    this.loopVol = { roll: 0.5, sweep: 0.22, spray: 0.18, purr: 0.9, buzz: 0.16, rain: 0.16 };
  }

  vol(pos) {
    if (!pos) return 1;
    const p = this.game.player.pos;
    const d = Math.hypot(pos.x - p.x, pos.z - p.z);
    return Math.max(0.08, 1 - d / 11);
  }
  get ok() { return this.ctx && !this.muted; }

  noise(t, dur, type, freq, q, v) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random()); src.stop(t + dur + 0.05);
    return f;
  }
  tone(t, dur, type, f0, f1, v) {
    const ctx = this.ctx;
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }

  // ---------------- cat voices ----------------
  // vox: per-cat voice { pitch, rasp, nasal, vib }. kind: meow | mew | mrrp | chatter | demand | yowl | grumble
  // Source (sawtooth + breathy noise) runs through two moving formant filters, so the mouth shape
  // changes over the call ("mi-a-ow"). Every call jitters its contour so no two sound the same.
  vocal(pos, vox, kind = 'meow') {
    if (!this.ok) return;
    if (kind === 'chatter') { // excited hunting chatter at the laser dot: "ek-ek-ek-ek"
      const n = 3 + ((Math.random() * 3) | 0);
      for (let i = 0; i < n; i++) this.vocal1(pos, vox, 'ek', i * (0.075 + Math.random() * 0.03));
      return;
    }
    this.vocal1(pos, vox, kind, 0);
  }
  vocal1(pos, vox, kind, delay) {
    const ctx = this.ctx, t = ctx.currentTime + delay, J = (k = 0.08) => 1 + (Math.random() * 2 - 1) * k;
    const P = SHAPES[kind] || SHAPES.meow;
    const L = P.dur[0] + Math.random() * (P.dur[1] - P.dur[0]);
    const f0 = 520 * vox.pitch * P.pitch * J(0.07);
    const v = this.vol(pos) * 0.32 * P.vol;
    const ramp = (param, pts, scale, jit) => {
      pts.forEach(([at, val], i) => {
        const x = val * scale * (i ? J(jit) : 1);
        if (i === 0) param.setValueAtTime(x, t); else param.linearRampToValueAtTime(x, t + at * L);
      });
    };
    // source
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    ramp(o.frequency, P.f0, f0, 0.07);
    const vib = ctx.createOscillator(); vib.frequency.value = 5 + Math.random() * 2;
    const vibD = ctx.createGain(); vibD.gain.value = f0 * 0.012 * (vox.vib + P.vib);
    vib.connect(vibD).connect(o.frequency);
    const src = ctx.createGain(); src.gain.value = 1;
    o.connect(src);
    const n = ctx.createBufferSource(); n.buffer = this.noiseBuf;
    const nf = ctx.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = f0 * 3; nf.Q.value = 0.8;
    const ng = ctx.createGain(); ng.gain.value = (vox.rasp + P.rasp) * 2.2;
    n.connect(nf).connect(ng).connect(src);
    // mouth
    const F1 = ctx.createBiquadFilter(); F1.type = 'bandpass'; F1.Q.value = 4;
    const F2 = ctx.createBiquadFilter(); F2.type = 'bandpass'; F2.Q.value = 6 + vox.nasal * 10;
    ramp(F1.frequency, P.F1, 1, 0.1);
    ramp(F2.frequency, P.F2, 1 + vox.nasal * 0.25, 0.1);
    const g2 = ctx.createGain(); g2.gain.value = 0.7 + vox.nasal * 0.8;
    const env = ctx.createGain();
    src.connect(F1).connect(env);
    src.connect(F2).connect(g2).connect(env);
    // amplitude envelope, with an optional rolled-R tremolo at the start (trills, grumbles)
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(v, t + Math.min(0.05, L * 0.2));
    env.gain.setValueAtTime(v, t + L * 0.7);
    env.gain.exponentialRampToValueAtTime(0.0005, t + L);
    let out = env;
    const stops = [o, vib, n];
    if (P.trill) {
      const am = ctx.createGain(); am.gain.value = 0.55;
      const tl = ctx.createOscillator(); tl.frequency.value = 24 + Math.random() * 8;
      const td = ctx.createGain();
      td.gain.setValueAtTime(0.45, t); td.gain.setValueAtTime(0.45, t + L * P.trill * 0.8); td.gain.linearRampToValueAtTime(0, t + L * P.trill);
      tl.connect(td).connect(am.gain);
      env.connect(am); out = am; stops.push(tl);
    }
    out.connect(this.master);
    for (const x of stops) { x.start(t, x === n ? Math.random() : undefined); x.stop(t + L + 0.05); }
  }
  // legacy entry point: a plain meow at a pitch multiplier
  meow(pos, pitch = 1) { this.vocal(pos, { pitch, rasp: 0.1, nasal: 0.3, vib: 0.3 }, 'meow'); }

  // purr, called every frame. who = { vox, k } (k = loudness 0..1) or null.
  // Real purrs alternate: a strong exhale, a tiny gap, a softer slightly faster inhale.
  purr(who, dt) {
    if (!this.ctx) return;
    const N = this.purrNodes, now = this.ctx.currentTime;
    const goal = who && !this.muted ? who.k : 0;
    this.purrK += (goal - this.purrK) * (1 - Math.exp(-(goal > this.purrK ? 2.5 : 6) * dt));
    if (who) this.purrCat = who.vox;
    const pv = (this.purrCat || {}).purr || { rate: 25, tone: 180, cycle: 2.3 };
    this.purrPhase = (this.purrPhase + dt / pv.cycle) % 1;
    const ph = this.purrPhase;
    const exhale = ph < 0.55, gap = (ph > 0.53 && ph < 0.6) || ph > 0.96;
    const level = gap ? 0.12 : exhale ? 1 : 0.62;
    const target = this.loopVol.purr * this.purrK * level;
    const g = this.loops.purr;
    g._target = target;
    g.gain.setTargetAtTime(target, now, 0.03);
    N.lfo.frequency.setTargetAtTime(pv.rate * (exhale ? 1 : 1.1), now, 0.05);
    N.f.frequency.setTargetAtTime(pv.tone * (exhale ? 1 : 1.18), now, 0.05);
    N.body.frequency.setTargetAtTime(pv.rate * 2, now, 0.05);
  }

  // flies, called every frame: k = closeness of the nearest flying fly (0..1), speed in m/s bends the pitch
  buzz(k, speed, dt) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime, target = this.muted ? 0 : this.loopVol.buzz * k;
    const g = this.loops.buzz;
    if (Math.abs((g._target ?? -1) - target) > 0.003) { g._target = target; g.gain.setTargetAtTime(target, now, 0.08); }
    if (k > 0) this.buzzNodes.o.frequency.setTargetAtTime(190 + Math.min(80, speed * 60), now, 0.1);
  }

  // ---------------- boombox: a little 80s synth-pop loop (120 BPM, Am–F–C–G) ----------------
  // Notes are scheduled ~0.15 s ahead from musicTick() (called every frame while the party runs).
  music(on) {
    if (!this.ctx) return;
    const ctx = this.ctx, now = ctx.currentTime;
    if (on && !this.mus) {
      const bus = ctx.createGain(); bus.gain.value = 0;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 70; // little boombox speakers
      const mid = ctx.createBiquadFilter(); mid.type = 'peaking'; mid.frequency.value = 1400; mid.gain.value = 3; mid.Q.value = 0.7;
      bus.connect(hp).connect(mid).connect(this.master);
      this.clunk();
      this.mus = { bus, t0: now + 0.3, next: 0 };
    } else if (!on && this.mus) {
      const m = this.mus;
      m.bus.gain.setTargetAtTime(0, now, 0.18);
      setTimeout(() => m.bus.disconnect(), 1500);
      this.mus = null;
      this.clunk();
    }
  }
  musicTick(pos) {
    const m = this.mus;
    if (!m) return;
    const ctx = this.ctx, now = ctx.currentTime, STEP = 60 / 120 / 4;
    const target = this.muted ? 0 : 0.5 * Math.max(0.4, 1 - this.distTo(pos) / 10);
    if (Math.abs((m._g ?? -1) - target) > 0.01) { m._g = target; m.bus.gain.setTargetAtTime(target, now, 0.1); }
    while (m.t0 + m.next * STEP < now + 0.15) {
      const t = m.t0 + m.next * STEP;
      if (t > now - 0.03) this.musStep(m.next, t, m.bus); // skip steps we slept through (e.g. paused)
      m.next++;
    }
  }
  distTo(pos) { if (!pos) return 0; const p = this.game.player.pos; return Math.hypot(pos.x - p.x, pos.z - p.z); }
  syn(t, dur, type, f, v, dest, cutoff = 0, attack = 0.005) {
    const ctx = this.ctx, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let n = o;
    if (cutoff) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cutoff; lp.Q.value = 2; n = o.connect(lp); }
    n.connect(g).connect(dest);
    o.start(t); o.stop(t + dur + 0.02);
  }
  hit(t, dur, type, freq, q, v, dest) {
    const ctx = this.ctx, src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    src.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(dest);
    src.start(t, Math.random()); src.stop(t + dur + 0.02);
  }
  musStep(i, t, out) {
    const ctx = this.ctx, st = i % 16, bar = Math.floor(i / 16) % 4;
    const ROOT = [110, 87.31, 130.81, 98][bar];
    const CHORD = [[220, 261.63, 329.63], [174.61, 220, 261.63], [261.63, 329.63, 392], [196, 246.94, 293.66]][bar];
    // drums: four-on-the-floor kick, snare + clap on 2 and 4, off-beat hats
    if (st % 4 === 0) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      g.gain.setValueAtTime(0.9, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
      o.connect(g).connect(out); o.start(t); o.stop(t + 0.2);
    }
    if (st === 4 || st === 12) {
      this.hit(t, 0.16, 'bandpass', 1900, 0.8, 0.45, out);
      this.syn(t, 0.08, 'triangle', 190, 0.25, out);
      this.hit(t + 0.012, 0.05, 'bandpass', 1200, 1.5, 0.3, out);
    }
    if (st % 4 === 2) this.hit(t, 0.04, 'highpass', 7500, 0.6, 0.18, out);
    else if (st % 2 === 1) this.hit(t, 0.02, 'highpass', 9000, 0.6, 0.06, out);
    // octave-jumping bass on the 8ths
    if (st % 2 === 0) this.syn(t, 0.12, 'sawtooth', ROOT * (st % 4 === 2 ? 2 : 1), 0.32, out, 700);
    // chord stabs on the off-beats
    if (st % 4 === 2) for (const f of CHORD) this.syn(t, 0.1, 'square', f, 0.05, out, 2400);
    // the hook (A minor pentatonic), answered differently in bars 3–4
    const SCALE = [440, 523.25, 587.33, 659.26, 783.99, 880];
    const HOOK = bar < 2 ? [5, -1, 3, -1, 4, 3, -1, 1, -1, 2, 3, -1, 1, -1, 0, -1] : [5, -1, 3, -1, 4, -1, 5, -1, 4, 3, -1, 1, 2, -1, -1, -1];
    const n = HOOK[st];
    if (n >= 0) {
      this.syn(t, 0.14, 'square', SCALE[n], 0.07, out, 3200);
      this.syn(t, 0.16, 'triangle', SCALE[n] / 2, 0.08, out);
    }
  }
  // a drip from the kitchen tap landing in the sink
  plink(pos) {
    if (!this.ok) return;
    const v = this.vol(pos);
    if (v < 0.5) return; // only audible when you're in the kitchen
    const t = this.ctx.currentTime, f = 1400 + Math.random() * 500;
    this.tone(t, 0.09, 'sine', f, f * 1.8, 0.05 * v);
  }
  // camera shutter: click-clack
  shutter() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.03, 'highpass', 3000, 0.7, 0.3);
    this.noise(t + 0.07, 0.04, 'bandpass', 1800, 1.2, 0.22);
  }
  // a cat coughing up a hairball: hk… hk… HKK
  hack(pos) {
    if (!this.ok) return;
    const t = this.ctx.currentTime, v = this.vol(pos);
    this.noise(t, 0.12, 'bandpass', 700 + Math.random() * 300, 1.4, v * 0.35);
    this.tone(t, 0.1, 'sawtooth', 170, 120, v * 0.05);
  }
  // an old bell telephone: two short trills
  ring(pos) {
    if (!this.ok) return;
    const ctx = this.ctx, v = this.vol(pos) * 0.12;
    for (const t0 of [0, 0.5]) {
      const t = ctx.currentTime + t0;
      const am = ctx.createOscillator(); am.type = 'square'; am.frequency.value = 22;
      const amG = ctx.createGain(); amG.gain.value = 0.5;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.02); g.gain.setValueAtTime(v, t + 0.38); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.42);
      am.connect(amG).connect(g.gain);
      for (const f of [1046, 1318]) { const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.value = f; o.connect(g); o.start(t); o.stop(t + 0.45); }
      g.connect(this.master);
      am.start(t); am.stop(t + 0.45);
    }
  }
  // thunder: a crack, then a long rolling rumble
  thunder() {
    if (!this.ok) return;
    const ctx = this.ctx, t = ctx.currentTime + 0.15;
    this.noise(t, 0.25, 'highpass', 1500, 0.5, 0.25);
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160; f.Q.value = 1;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.9, t + 0.2);
    for (let i = 1; i < 6; i++) g.gain.exponentialRampToValueAtTime(0.25 + Math.random() * 0.6, t + 0.2 + i * 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 3.5);
    src.connect(f).connect(g).connect(this.master);
    src.start(t, Math.random()); src.stop(t + 3.6);
  }
  // dot-matrix printer: a burst of rapid clicks with a whiny carriage
  printer(pos) {
    if (!this.ok) return;
    const t = this.ctx.currentTime, v = this.vol(pos);
    for (let i = 0; i < 22; i++) this.noise(t + i * 0.022, 0.012, 'bandpass', 2800 + (i % 3) * 400, 3, v * 0.09);
    this.tone(t, 0.5, 'sawtooth', 620, 680, v * 0.012);
  }
  // a little bird on the sill
  tweet(pos) {
    if (!this.ok) return;
    const t = this.ctx.currentTime, v = this.vol(pos) * 0.07;
    for (let i = 0; i < 3; i++) { const f = 3200 + Math.random() * 1200; this.tone(t + i * 0.13, 0.08, 'sine', f, f * 1.4, v); }
  }
  // the front doorbell: ding... dong
  doorbell() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    for (const [dt, f] of [[0, 659.26], [0.55, 523.25]]) {
      this.tone(t + dt, 1.4, 'sine', f, f * 0.995, 0.22);
      this.tone(t + dt, 0.9, 'sine', f * 2.76, f * 2.74, 0.05); // bell partial
      this.tone(t + dt, 1.1, 'triangle', f / 2, f / 2, 0.06);
    }
  }
  // the front door swinging open: a creaky hinge
  creak() {
    if (!this.ok) return;
    const ctx = this.ctx, t = ctx.currentTime;
    const o = ctx.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(90, t); o.frequency.linearRampToValueAtTime(140, t + 0.35); o.frequency.linearRampToValueAtTime(70, t + 0.8);
    const am = ctx.createOscillator(); am.frequency.value = 23;
    const amG = ctx.createGain(); amG.gain.value = 0.5;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14, t + 0.08); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    am.connect(amG).connect(g.gain);
    o.connect(f).connect(g).connect(this.master);
    o.start(t); am.start(t); o.stop(t + 0.9); am.stop(t + 0.9);
  }
  // the cassette deck's play/stop key
  clunk() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.05, 'bandpass', 900, 1.2, 0.35);
    this.tone(t, 0.06, 'square', 140, 70, 0.06);
    this.noise(t + 0.07, 0.03, 'highpass', 3000, 0.7, 0.12);
  }

  hiss(pos) { if (this.ok) this.noise(this.ctx.currentTime, 0.45, 'highpass', 3500, 0.5, this.vol(pos) * 0.25); }
  swipe(pos) { if (this.ok) this.noise(this.ctx.currentTime, 0.12, 'bandpass', 1800, 1, this.vol(pos) * 0.2); }
  crash(pos) {
    if (!this.ok) return;
    const t = this.ctx.currentTime, v = this.vol(pos);
    this.tone(t, 0.12, 'sine', 160, 60, v * 0.4);
    for (let i = 0; i < 7; i++) this.noise(t + Math.random() * 0.2, 0.06 + Math.random() * 0.12, 'highpass', 2500 + Math.random() * 3000, 1, v * 0.35);
    for (let i = 0; i < 6; i++) this.tone(t + 0.02 + Math.random() * 0.35, 0.25, 'sine', 2500 + Math.random() * 3500, 2400 + Math.random() * 3000, v * 0.06);
  }
  // a flower pot hitting the floor: dull thud, a couple of clay clunks, a hiss of scattering soil
  potCrash(pos) {
    if (!this.ok) return;
    const t = this.ctx.currentTime, v = this.vol(pos);
    this.tone(t, 0.16, 'sine', 120, 50, v * 0.5);
    this.noise(t, 0.12, 'lowpass', 500, 1, v * 0.5);
    for (let i = 0; i < 4; i++) this.noise(t + 0.01 + Math.random() * 0.12, 0.05 + Math.random() * 0.05, 'bandpass', 900 + Math.random() * 900, 4, v * 0.3);
    for (let i = 0; i < 18; i++) this.noise(t + 0.03 + Math.random() * 0.35, 0.02, 'bandpass', 2500 + Math.random() * 3000, 2, v * 0.05 * Math.random());
  }
  // hard plastic hitting the floor: a clatter of little ticks (n = how many pieces)
  clack(pos, n = 6) {
    if (!this.ok) return;
    const t = this.ctx.currentTime, v = this.vol(pos);
    this.noise(t, 0.05, 'bandpass', 1800, 2, v * 0.35);
    for (let i = 0; i < n; i++) this.noise(t + 0.02 + Math.pow(Math.random(), 1.5) * 0.45, 0.015 + Math.random() * 0.02, 'bandpass', 2500 + Math.random() * 2500, 5, v * (0.08 + Math.random() * 0.14));
  }
  splash(pos) {
    if (!this.ok) return;
    const t = this.ctx.currentTime, v = this.vol(pos);
    this.noise(t + 0.02, 0.35, 'lowpass', 1400, 0.8, v * 0.3);
    for (let i = 0; i < 6; i++) this.tone(t + 0.04 + Math.random() * 0.25, 0.05, 'sine', 900 + Math.random() * 900, 1800 + Math.random() * 900, v * 0.03);
  }
  // cat clock: soft alternating tick / tock
  tick(tock) { if (this.ok) this.noise(this.ctx.currentTime, 0.025, 'bandpass', tock ? 2300 : 3100, 6, 0.06); }
  clap() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    this.noise(t, 0.09, 'bandpass', 1400, 0.8, 0.7);
    this.noise(t + 0.01, 0.15, 'highpass', 2500, 0.5, 0.3);
  }
  scoop() { if (this.ok) { const t = this.ctx.currentTime; this.noise(t, 0.15, 'bandpass', 900, 1.5, 0.3); this.tone(t, 0.08, 'triangle', 300, 500, 0.08); } }
  dump() { if (this.ok) { const t = this.ctx.currentTime; this.tone(t, 0.18, 'square', 180, 90, 0.08); this.noise(t + 0.03, 0.25, 'lowpass', 900, 0.7, 0.35); } }
  tear() { if (this.ok) { const t = this.ctx.currentTime; for (let i = 0; i < 5; i++) this.noise(t + i * 0.035, 0.05, 'bandpass', 2000 + i * 500, 2, 0.3); } }
  hop(pos) { if (this.ok) this.noise(this.ctx.currentTime, 0.08, 'lowpass', 400, 1, this.vol(pos) * 0.15); }
  ouch() { if (this.ok) this.tone(this.ctx.currentTime, 0.2, 'triangle', 500, 250, 0.15); }
  pop() { if (this.ok) this.tone(this.ctx.currentTime, 0.06, 'sine', 600, 900, 0.08); }
  // happy little fanfare: rising arpeggio plus a sparkly shimmer
  tada() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    [784, 988, 1175, 1568].forEach((f, i) => this.tone(t + i * 0.075, 0.35 + i * 0.08, 'triangle', f, f * 1.002, 0.09));
    this.tone(t + 0.3, 0.6, 'sine', 2093, 2090, 0.05);
    for (let i = 0; i < 8; i++) this.tone(t + 0.3 + i * 0.04 + Math.random() * 0.03, 0.18, 'sine', 3000 + Math.random() * 2500, 2800 + Math.random() * 2000, 0.025);
  }
  ding() { if (this.ok) { const t = this.ctx.currentTime; this.tone(t, 0.25, 'sine', 1320, 1300, 0.1); this.tone(t + 0.08, 0.3, 'sine', 1760, 1750, 0.08); } }
  alarm() { if (this.ok) { const t = this.ctx.currentTime; for (let i = 0; i < 3; i++) this.tone(t + i * 0.18, 0.12, 'square', 880, 860, 0.06); } }

  // lint roller, called every frame: rumble + crackle scale with rolling speed (m/s)
  roll(speed, dt) {
    if (!this.ctx) return;
    const k = this.muted ? 0 : Math.min(1, speed / 0.9);
    const g = this.loops.roll, target = this.loopVol.roll * k * k;
    if (Math.abs((g._target ?? -1) - target) > 0.01) { g._target = target; g.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05); }
    if (!k) return;
    this.crackleAcc += dt * 70 * k;
    const t0 = this.ctx.currentTime;
    while (this.crackleAcc >= 1) {
      this.crackleAcc -= Math.random() * 2; // irregular spacing
      const src = this.ctx.createBufferSource();
      src.buffer = this.clicks[(Math.random() * 4) | 0];
      src.playbackRate.value = 0.7 + Math.random() * 0.8;
      const gn = this.ctx.createGain(); gn.gain.value = 0.25 * k * Math.pow(Math.random(), 2.5);
      src.connect(gn).connect(this.crackleIn);
      src.start(t0 + Math.random() * dt);
    }
  }
  // kibble poured into the bowl: a rattle of little ticks
  kibble() {
    if (!this.ok) return;
    const t = this.ctx.currentTime;
    for (let i = 0; i < 26; i++) this.noise(t + Math.random() * 0.7 * Math.sqrt(i / 26), 0.025, 'bandpass', 2200 + Math.random() * 2500, 3, 0.05 + Math.random() * 0.12);
    this.tone(t, 0.08, 'triangle', 420, 380, 0.05);
  }
  crunch(pos) { if (this.ok) { const t = this.ctx.currentTime, v = this.vol(pos); for (let i = 0; i < 3; i++) this.noise(t + i * 0.04, 0.04, 'bandpass', 1300 + Math.random() * 900, 1.5, v * 0.08); } }
  pluck() { if (this.ok) { const t = this.ctx.currentTime; this.noise(t, 0.03, 'bandpass', 2600, 2, 0.12); this.tone(t, 0.04, 'sine', 900, 600, 0.03); } }

  loop(name, on) {
    const g = this.loops[name];
    if (!g) return;
    const target = on && !this.muted ? this.loopVol[name] : 0;
    if (g._target === target) return;
    g._target = target;
    g.gain.setTargetAtTime(target, this.ctx.currentTime, 0.04);
  }
  silenceLoops() { for (const k in this.loops) this.loop(k, false); }
}
