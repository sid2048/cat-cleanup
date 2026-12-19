// The levels, in campaign order. Each one is its own map (built by `build(K)` with the shared kit) with its own
// cat lineup, shift length, random events and mess types. Winning a level (any grade) unlocks the next.
import { buildApartment } from './apartment.js';
import { buildBedroom } from './bedroom.js';
import { buildOffice } from './office.js';
import { buildSunroom } from './sunroom.js';

export const LEVELS = [
  {
    id: 'apartment', n: 1, name: 'The Studio', icon: '🛋️', build: buildApartment,
    blurb: 'Your 80s studio: couch, CRT corner and a kitchen full of breakables.',
    bounds: { minX: -5, maxX: 5, minZ: -4, maxZ: 4, h: 2.8 },
    cats: ['Mochi', 'Pixel', 'Biscuit'], shift: 300, difficulty: 1,
    events: ['phone', 'storm'],
  },
  {
    id: 'bedroom', n: 2, name: 'Bed & Bath', icon: '🛁', build: buildBedroom,
    blurb: 'A cozy bedroom and a tiled bathroom. Watch the toilet roll, and the old lady sheds.',
    bounds: { minX: -5, maxX: 5, minZ: -4, maxZ: 4, h: 2.7 },
    cats: ['Duchess', 'Noodle', 'Biscuit'], shift: 300, difficulty: 1.1,
    events: ['tp', 'storm'],
  },
  {
    id: 'office', n: 3, name: 'The Home Office', icon: '🖥️', build: buildOffice,
    blurb: 'Deadlines, a dot-matrix printer and a cat who thinks the keyboard is a bed.',
    bounds: { minX: -4.5, maxX: 4.5, minZ: -3.5, maxZ: 3.5, h: 2.7 },
    cats: ['Pixel', 'Opal', 'Tank'], shift: 300, difficulty: 1.2,
    events: ['printer', 'storm'],
  },
  {
    id: 'sunroom', n: 4, name: 'The Sunroom', icon: '🌿', build: buildSunroom,
    blurb: 'Glass walls, a garden full of birds, a fish tank and more plants than sense.',
    bounds: { minX: -5, maxX: 5, minZ: -4, maxZ: 4, h: 3.0 },
    cats: ['Mochi', 'Scout', 'Noodle'], shift: 300, difficulty: 1.3,
    events: ['bird', 'fishing', 'storm'],
  },
];

export const levelById = (id) => LEVELS.find((l) => l.id === id) || LEVELS[0];
