// Freeze the game and line the 3 cats up in chosen poses in front of the camera.
(poses) => {
  const g = game;
  if (g.state !== 'playing') g.debug.start();
  g.state = 'paused';
  g.messes.reset();
  g.hud.overlay('');
  document.getElementById('hud').style.visibility = 'hidden';
  g.tools.current.vm.visible = false;
  g.cats.forEach((c, i) => {
    c.step = { update: () => false, look: false };
    c.queue = [];
    c.pos.set(-0.75 + i * 0.75, 0, 0.6);
    c.yaw = window.__poseYaw ?? 0.75;
    c.poseName = poses[i];
    c.speedNow = poses[i] === 'walk' ? 0.7 : 0;
    c.phase = 1.2;
    for (let k = 0; k < 30; k++) { c.speedNow = poses[i] === 'walk' ? 0.7 : 0; c.phase = 1.2; c.time = 0; c.animate(0.1); }
  });
  g.debug.lookAt(0.15, 2.0, 0.1, 0.18, 0.6);
  g.camera.fov = 40; g.camera.updateProjectionMatrix();
  return 'ok';
}
