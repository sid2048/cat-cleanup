// Exercise every cleaning loop through the debug API. Run via: python3 tools/cdp.py eval "$(cat tools/test_tools.js)"
(() => {
  const g = game, d = g.debug, out = [];
  const log = (k, v) => out.push(k + ': ' + JSON.stringify(v));
  d.start(); d.pause();   // freeze cats so the setup is deterministic
  g.state = 'playing';
  const cats = g.cats; cats.forEach(c => c.update = () => {});   // cats frozen for this test
  // 1. lint roller: sweep across the couch
  const f0 = g.messes.furCount;
  for (let x = -3.3; x <= -1.7; x += 0.1) { d.lookAt(-2.5, -2.6, x, 0.5, -3.3); d.useTool(0, 0.1); }
  log('lint fur', [f0, g.messes.furCount, g.tools.list[0].status()]);
  // 2. scoop poop in the litter box, dump in trash
  const L = g.world.litter, poop = g.messes.poops[0];
  log('scoop aim', d.lookAt(-3.6, 2.6, poop.pos.x, poop.pos.y, poop.pos.z));
  d.useTool(1, 0.7);
  log('scoop carried', g.tools.list[1].carried);
  log('trash aim', d.lookAt(-3.0, 2.9, -3.3, 0.5, 3.7));
  const s0 = g.score; d.useTool(1, 0.7);
  log('after dump', [g.tools.list[1].carried, g.score - s0, g.messes.poops.length]);
  // 3. broom the kitchen shards into a pile, 4. dustpan them, dump
  for (let i = 0; i < 40; i++) g.messes.update(1 / 30);   // let shards skitter apart
  const sh0 = g.messes.shards.length;
  const spread0 = g.messes.shardsNear({ x: 3.0, z: -2.3 }, 0.22);
  log('broom aim', d.lookAt(3.0, -1.2, 3.0, 0, -2.3));
  d.useTool(2, 2.5);
  log('shards in pile before/after sweep', [spread0, g.messes.shardsNear({ x: 3.0, z: -2.3 }, 0.22), sh0]);
  d.useTool(3, 0.7);
  log('dustpan carried', [g.tools.list[3].carried, g.messes.shards.length]);
  d.lookAt(4.0, 1.75, 4.62, 0.5, 1.75); d.useTool(3, 0.7);
  log('dustpan after dump', g.tools.list[3].carried);
  // 5. spray the puddle
  const sp0 = g.messes.decals.length;
  log('spray aim', d.lookAt(3.0, -1.2, 3.0, 0, -2.3));
  d.useTool(4, 2.0);
  log('spills', [sp0, g.messes.decals.length]);
  // 6. pet a cat: put Mochi in front of us, sitting
  const m = d.cat('Mochi'); m.update = m.constructor.prototype.update; m.queue = []; m.step = m.sWait(30, 'sit');
  m.pos.set(0, 0, 0.8); m.yaw = 0.5; m.poseName = 'sit'; for (let i = 0; i < 20; i++) m.animate(0.05);
  log('pet aim', [d.lookAt(0, 2.0, 0, 0.25, 0.8), g.aim.cat && g.aim.cat.name, g.promptFor(g.aim).replace(/<[^>]+>/g, '')]);
  g.cats.filter(c => c !== m).forEach(c => c.pos.set(4, 0, 3));
  log('pet', d.pet(2.0));
  log('stats', g.stats);
  log('score', g.score);
  return out.join('\n');
})()
