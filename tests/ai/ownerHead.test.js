import { describe, it, expect } from 'vitest';
import { createPhysicsWorld } from '../../src/physics/world.js';
import { createCat } from '../../src/player/cat.js';
import { createNoise } from '../../src/noise/index.js';
import { createOwner } from '../../src/ai/index.js';
import { tuning } from '../../src/core/tuning.js';
import { freshTuning } from '../helpers/tuning.js';

// A playtester (Nov 24) saw the owner's head spin while he sat up in bed: a noise or the cat
// just behind his head swung it from one shoulder to the other as it moved a little.
function sittingUp(noiseAt, seconds = 8) {
  const physics = createPhysicsWorld({ tuning: freshTuning() });
  const cat = createCat(physics, { position: [-2.4, tuning.cat.radius + 0.001, -0.1], heading: 0 }); // under the bed
  let owner;
  const noise = createNoise(physics, { listener: () => owner.head(), onNoise: (n) => owner.hear(n) });
  owner = createOwner(physics, { cat, wake: noise.meter });
  const looks = [];
  for (let i = 0; i < seconds * 120; i++) {
    noise.meter.raise(0.55); // sitting up, not getting out of bed
    if (i % 30 === 0) owner.hear({ position: noiseAt(i / 30), heardLoudness: 0.05, loudness: 0.05 });
    physics.step();
    looks.push(owner.state.look);
  }
  return { owner, looks };
}
const flipsOf = (looks) => {
  let flips = 0, side = 0;
  for (const l of looks) {
    const s = Math.abs(l) > 0.3 ? Math.sign(l) : 0;
    if (s && side && s !== side) flips++;
    if (s) side = s;
  }
  return flips;
};
const fastest = (looks) => Math.max(...looks.slice(1).map((l, i) => Math.abs(l - looks[i]) * 120));

describe("the owner's head, sitting up in bed", () => {
  it('turns towards a noise in front of him, over one shoulder at most', () => {
    const { owner, looks } = sittingUp(() => ({ x: 0, y: 0.5, z: 2.5 })); // ahead and to his right (+z)
    expect(owner.state.motor).toBe('inBed');
    const last = looks.at(-1);
    expect(last).toBeLessThan(-0.5); // turned (his facing is +x; +z is clockwise, a negative turn)
    expect(Math.abs(last)).toBeLessThanOrEqual(1.2 + 1e-9);
  });

  it("doesn't swing from shoulder to shoulder for noises just behind him", () => {
    // Behind his head, alternating sides every quarter of a second (the cat on the pillow, the nightstand).
    const { looks } = sittingUp((k) => ({ x: -3.4, y: 0.6, z: -0.15 + (k % 2 ? 0.3 : -0.3) }));
    expect(flipsOf(looks)).toBe(0); // was 31 in these 8 s
    expect(fastest(looks)).toBeLessThanOrEqual(1.6 + 1e-6); // was 5.5 rad/s
  });

  it("keeps looking where he was when the noise is right by his head", () => {
    const { looks } = sittingUp((k) => ({ x: -2.85 + (k % 2 ? 0.2 : -0.2), y: 0.8, z: -0.15 + (k % 3) * 0.15 }));
    expect(Math.max(...looks.map(Math.abs))).toBeLessThan(0.05);
  });
});
