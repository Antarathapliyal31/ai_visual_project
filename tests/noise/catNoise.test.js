import { describe, it, expect } from 'vitest';
import { createPhysicsWorld } from '../../src/physics/world.js';
import { createCat } from '../../src/player/cat.js';
import { createNoise, createWakeMeter } from '../../src/noise/index.js';
import { createOwner } from '../../src/ai/index.js';
import { tuning } from '../../src/core/tuning.js';
import { freshTuning } from '../helpers/tuning.js';

// Rushi, Dec 2: "the cat just jumped close to the bed without knocking anything and the owner
// woke up". One jump beside the bed took the wake meter to 0.42, three got him out of bed.

describe('the wake meter with a cap', () => {
  it('takes a capped sound no higher than the cap, and never lowers the level', () => {
    const m = createWakeMeter(tuning.noise);
    m.hear(2, 0.2);
    expect(m.level).toBeCloseTo(0.2, 9);
    m.hear(2, 0.2);
    expect(m.level).toBeCloseTo(0.2, 9);
    m.hear(1); // a crash: no cap
    expect(m.level).toBeGreaterThan(0.6);
    const before = m.level;
    m.hear(2, 0.2);
    expect(m.level).toBe(before);
  });
});

describe("the cat's own jumps", () => {
  /** The cat jumps on the spot `jumps` times at (x, z) of the original room, the owner asleep in bed. */
  function jumpsBy(x, z, jumps) {
    const t = freshTuning();
    const physics = createPhysicsWorld({ tuning: t });
    const cat = createCat(physics, { position: [x, t.cat.radius + 0.01, z], heading: 0 });
    let owner;
    const heard = [];
    const noise = createNoise(physics, { listener: () => owner.head(), onNoise: (n) => { heard.push(n); owner.hear(n); } });
    owner = createOwner(physics, { cat, wake: noise.meter });
    const idle = { forward: 0, turn: 0, move: null, jump: false, swat: false };
    for (let i = 0; i < 120; i++) physics.step();
    let peak = 0;
    for (let j = 0; j < jumps; j++) {
      cat.setInput({ ...idle, jump: true });
      physics.step(); physics.step();
      cat.setInput(idle);
      for (let i = 0; i < 150; i++) { physics.step(); peak = Math.max(peak, noise.wake); }
    }
    return { peak, heard, owner };
  }

  it('beside his head, five jumps make him stir at most: he stays in bed', () => {
    const { peak, heard, owner } = jumpsBy(-2.7, 0.75, 5);
    expect(heard.length).toBeGreaterThan(0); // he does hear them
    expect(peak).toBeLessThanOrEqual(tuning.noise.catWakeCap + 1e-9);
    expect(peak).toBeLessThan(tuning.owner.thresholds.sittingUp);
    expect(owner.state.motor).toBe('inBed');
  });

  it('one jump beside the bed leaves him asleep', () => {
    const { peak } = jumpsBy(-2.7, 0.75, 1);
    expect(peak).toBeLessThan(tuning.owner.thresholds.stirring);
  });

  it('across the room he hardly hears them', () => {
    const { peak } = jumpsBy(2.5, 1.5, 3);
    expect(peak).toBeLessThan(0.1);
  });
});
