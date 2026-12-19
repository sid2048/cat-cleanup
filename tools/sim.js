// Simulate N seconds of play with nobody cleaning; report meter over time and events.
(secs) => {
  game.debug.start(); game.state = 'playing';
  const log = [], curve = [];
  const orig = game.notify.bind(game);
  game.notify = (t) => { log.push(game.elapsed.toFixed(0) + 's ' + t.replace(/<[^>]+>/g, '')); orig(t); };
  for (let i = 0; i < secs * 30 && game.state === 'playing'; i++) {
    game.update(1 / 30);
    if (i % 900 === 0) curve.push(`${(i / 30).toFixed(0)}s:${game.meter.toFixed(0)}%`);
  }
  return JSON.stringify({ final: game.summary(), curve: curve.join('  '), events: log }, null, 1);
}
