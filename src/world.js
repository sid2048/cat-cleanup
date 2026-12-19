// Builds the current level's map: W = { colliders, furSurfaces, napSpots, slots, trashCans, litter, bowl, door, ... }.
// Each level lives in src/levels/ and uses the shared kit (src/kit.js).
import { makeKit } from './kit.js';
import { levelById } from './levels/index.js';

export function buildWorld(scene, levelId) {
  const L = levelById(levelId);
  const W = {
    colliders: [], furSurfaces: [], napSpots: [], slots: [], trashCans: [], litter: null,
    bounds: { ...L.bounds }, playerStart: { x: 0, z: 0, yaw: 0 }, level: L, zones: [],
  };
  const K = makeKit(scene, W);
  L.build(K);
  K.finish();
  return W;
}
