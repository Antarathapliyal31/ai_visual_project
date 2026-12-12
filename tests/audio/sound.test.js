import { describe, it, expect } from 'vitest';
import { createPhysicsWorld } from '../../src/physics/world.js';
import { createNoise } from '../../src/noise/index.js';
import {
  createSound, createSynth, createRandom, createBudget, createOwnerSounds, flatListener, panFor, impactLevel, pitchOf,
  impactVoice, shatterVoice, swatVoice, stingVoice, STING_NAMES,
} from '../../src/audio/index.js';
import { tuning } from '../../src/core/tuning.js';
import { freshTuning } from '../helpers/tuning.js';
import { FakeAudioContext } from '../helpers/fakeAudio.js';

const cfg = tuning.sound;
const plan = (extra = {}) => ({ cfg, noise: tuning.noise, listener: null, random: createRandom(3), ...extra });

/** Real noise events: a prop dropped onto the floor (or onto something), heard from the bed. */
function dropped(kind, { at = [0.5, 0.6, 1.0], head = { x: -1.5, y: 0.9, z: -1.2 } } = {}) {
  const physics = createPhysicsWorld({ tuning: freshTuning() });
  for (let i = 0; i <= tuning.noise.settleSteps; i++) physics.step();
  const heard = [];
  createNoise(physics, { listener: () => head, onNoise: (n) => heard.push(n) });
  const prop = physics.spawn(kind, { position: at });
  for (let i = 0; i < 180; i++) physics.step();
  return { heard, prop, physics };
}
/** A noise event made up: `loudness` at the source, `near` of it heard. */
const event = (loudness, near, { matA = 'ceramic', matB = 'wood', at = { x: 0, y: 0, z: 0 } } = {}) => ({
  position: at, loudness, heardLoudness: loudness * near,
  impact: { bodyA: { id: 1, mass: 0.3, boundingRadius: 0.1 }, bodyB: { id: 0, mass: 0 }, matA, matB, impulse: 1, point: at },
});

describe('impacts', () => {
  it('a mug dropped on the floor plays as ceramic ringing over a knock of the floor', () => {
    const { heard } = dropped('mug');
    expect(heard.length).toBeGreaterThan(0);
    const v = impactVoice(heard[0], plan());
    expect(v.kind).toBe('impact');
    expect(v.amp).toBeGreaterThan(cfg.quietest);
    expect(v.layers.map((l) => l.mat).sort()).toEqual(['ceramic', 'wood']);
    const ceramic = v.layers.find((l) => l.mat === 'ceramic');
    expect(ceramic.weight).toBeGreaterThan(0.5); // the mug is most of the sound
    expect(v.layers.reduce((s, l) => s + l.weight, 0)).toBeCloseTo(1, 6);
  });

  it('louder events play louder, and the same crash plays louder near the owner', () => {
    const quiet = impactLevel(event(0.3, 0.2), cfg), loud = impactLevel(event(1.2, 0.2), cfg);
    expect(loud).toBeGreaterThan(quiet * 3);
    const far = impactLevel(event(1, 0.1), cfg), near = impactLevel(event(1, 0.95), cfg);
    expect(near / far).toBeGreaterThan(1.8);
    expect(near / far).toBeLessThan(3);
    expect(impactLevel(event(50, 1), cfg)).toBe(1);
  });

  it("the cat's own landings play a little louder than the noise model pads them", () => {
    const paw = impactVoice(event(0.2, 0.5, { matA: 'cat', matB: 'wood' }), plan());
    const prop = impactVoice(event(0.2, 0.5, { matA: 'plastic', matB: 'wood' }), plan());
    expect(paw.amp).toBeCloseTo(prop.amp * cfg.catBoost, 6);
  });

  it('too quiet to hear plays nothing', () => {
    expect(impactVoice(event(0.02, 0.5), plan())).toBeNull();
  });

  it('a soft thing deadens what it hits: a mug on the bed hardly rings', () => {
    const onWood = impactVoice(event(1, 0.5, { matA: 'ceramic', matB: 'wood' }), plan());
    const onBed = impactVoice(event(1, 0.5, { matA: 'ceramic', matB: 'fabric' }), plan());
    const ring = (v) => v.layers.find((l) => l.mat === 'ceramic').ring;
    expect(ring(onBed)).toBeLessThan(ring(onWood) * 0.4);
  });

  it('bigger props ring lower; the floor and furniture at the static pitch', () => {
    const { prop: plate } = dropped('plate');
    const { prop: mug } = dropped('mug');
    expect(pitchOf(plate.body, cfg)).toBeLessThan(pitchOf(mug.body, cfg));
    expect(pitchOf({ mass: 0 }, cfg)).toBe(cfg.staticPitch);
    expect(pitchOf(null, cfg)).toBe(cfg.staticPitch);
  });

  it('a plate breaking is a crack and shards, louder near the owner', () => {
    const near = shatterVoice({ x: 0, y: 0, z: 0 }, 'plate', { x: 0.3, y: 0.5, z: 0 }, plan());
    const far = shatterVoice({ x: 0, y: 0, z: 0 }, 'plate', { x: 6, y: 0.5, z: 0 }, plan());
    expect(near.kind).toBe('shatter');
    expect(near.pings).toHaveLength(cfg.shatter.pings);
    expect(near.amp).toBeGreaterThan(far.amp * 1.5);
    for (const p of near.pings) expect(p.at).toBeLessThanOrEqual(cfg.shatter.spread);
  });

  it('a swat is a whoosh, with a tap of what the paw hit', () => {
    const miss = swatVoice({ x: 0, y: 0.2, z: 0 }, [], plan());
    const hit = swatVoice({ x: 0, y: 0.2, z: 0 }, [{ body: { userData: { material: 'ceramic' } } }], plan());
    expect(miss.hit).toBeNull();
    expect(hit.hit).toBe('ceramic');
  });
});

describe('where a sound sits between the speakers', () => {
  it('the whole-room view: by where it is in the picture', () => {
    const L = flatListener({ x: 0, z: 0 }, { x: 1, y: 0, z: 0 }, { x: 0, y: -0.6, z: -1 }, 4);
    expect(panFor({ x: 4, z: 0 }, L, cfg)).toBeCloseTo(cfg.pan, 6);
    expect(panFor({ x: -2, z: 3 }, L, cfg)).toBeCloseTo(-cfg.pan / 2, 6);
    expect(panFor({ x: 0, z: -5 }, L, cfg)).toBeCloseTo(0, 6);
    expect(panFor({ x: 10, z: 0 }, L, cfg)).toBeCloseTo(cfg.pan, 6); // off the edge: no further
  });

  it('the chase camera: by its bearing', () => {
    const L = flatListener({ x: 0, z: 0 }, { x: 0, y: 0, z: 1 }, { x: 1, y: 0, z: 0 }); // looking along +x
    expect(panFor({ x: 2, z: 2 }, L, cfg)).toBeCloseTo(cfg.pan * Math.SQRT1_2, 6);
    expect(panFor({ x: 0, z: -3 }, L, cfg)).toBeCloseTo(-cfg.pan, 6);
    expect(panFor({ x: 3, z: 0 }, L, cfg)).toBeCloseTo(0, 6);
    expect(panFor({ x: 0.01, z: 0.01 }, L, cfg)).toBeLessThan(0.05); // right at the camera: the middle
    expect(panFor({ x: 1, z: 1 }, null, cfg)).toBe(0);
  });
});

describe('the budget', () => {
  const voice = (amp, key = null, length = 0.3) => ({ kind: 'impact', amp, key, length });

  it('plays the loudest few of a pile-up, one per pair of bodies', () => {
    const b = createBudget(cfg);
    for (let i = 0; i < 30; i++) b.offer(voice(i / 30, `p${i}`));
    b.offer(voice(0.99, 'p29')); // the same pair again, louder
    const chosen = b.take(0);
    expect(chosen).toHaveLength(cfg.perFrame);
    expect(chosen[0].amp).toBe(0.99);
    expect(chosen.filter((v) => v.key === 'p29')).toHaveLength(1);
    expect(chosen.every((v) => v.amp >= 25 / 30)).toBe(true);
  });

  it('never more than maxVoices at once, and room again as they finish', () => {
    const b = createBudget(cfg);
    let total = 0;
    for (let frame = 0; frame < 10; frame++) {
      for (let i = 0; i < 10; i++) b.offer(voice(0.5, `${frame}:${i}`, 1));
      total += b.take(frame / 60).length;
      expect(b.playing).toBeLessThanOrEqual(cfg.maxVoices);
    }
    expect(total).toBe(cfg.maxVoices);
    expect(b.take(2)).toHaveLength(0);
    b.offer(voice(0.5));
    expect(b.take(2)).toHaveLength(1);
  });
});

describe("the owner's sounds", () => {
  const s = (motor, stage, x = -1.5, z = -1.2) => ({ motor, stage, x, z });
  function run(seconds, state, wake = 0, sounds = createOwnerSounds(cfg, tuning.owner.thresholds, createRandom(5))) {
    const out = [];
    for (let t = 0; t < seconds; t += 1 / 60) out.push(...sounds.update(1 / 60, typeof state === 'function' ? state(t) : state, wake, null));
    return out;
  }

  it('asleep: a snore in and a breath out, about every period', () => {
    const out = run(30, s('inBed', 'asleep'));
    const snores = out.filter((v) => v.kind === 'snore'), breaths = out.filter((v) => v.kind === 'breath');
    expect(snores.length).toBeGreaterThanOrEqual(Math.floor(30 / cfg.snore.period) - 1);
    expect(snores.length).toBeLessThanOrEqual(Math.ceil(30 / cfg.snore.period) + 1);
    expect(Math.abs(snores.length - breaths.length)).toBeLessThanOrEqual(1);
  });

  it('snores softer as the wake meter nears stirring', () => {
    const calm = run(10, s('inBed', 'asleep'), 0).find((v) => v.kind === 'snore');
    const restless = run(10, s('inBed', 'asleep'), tuning.owner.thresholds.stirring * 0.9).find((v) => v.kind === 'snore');
    expect(restless.amp).toBeLessThan(calm.amp * 0.6);
  });

  it('stirring: no snoring, a breath now and then', () => {
    const out = run(20, s('inBed', 'stirring'));
    expect(out.some((v) => v.kind === 'snore')).toBe(false);
    expect(out.filter((v) => v.kind === 'breath').length).toBeGreaterThanOrEqual(3);
  });

  it('the sheets as he stirs more and as he gets up', () => {
    const out = run(3, (t) => (t < 1 ? s('inBed', 'asleep') : t < 2 ? s('inBed', 'sittingUp') : s('gettingUp', 'standing')));
    expect(out.filter((v) => v.kind === 'rustle')).toHaveLength(2);
  });

  it('a footstep each stride while he walks, louder when he chases', () => {
    const walk = run(4, (t) => s('walking', 'awake', 0.9 * t, 0));
    const steps = walk.filter((v) => v.kind === 'step');
    const strides = (0.9 * 4) / cfg.steps.stride;
    expect(steps.length).toBeGreaterThanOrEqual(Math.floor(strides));
    expect(steps.length).toBeLessThanOrEqual(Math.ceil(strides) + 1);
    const chase = run(4, (t) => s('chasing', 'awake', 1.3 * t, 0)).filter((v) => v.kind === 'step');
    const mean = (list) => list.reduce((a, v) => a + v.amp, 0) / list.length;
    expect(mean(chase)).toBeGreaterThan(mean(steps));
  });

  it('getting out of bed is not a walk: no burst of steps as he appears beside it', () => {
    // In bed at the pillow, then walking from the bedside 1.5 m away (where getting up leaves him).
    const out = run(1, (t) => (t < 0.5 ? s('gettingUp', 'standing', -1.5, -1.2) : s('walking', 'awake', 0 + 0.9 * (t - 0.5), -1.2)));
    const steps = out.filter((v) => v.kind === 'step');
    expect(steps.length).toBeLessThanOrEqual(1);
  });

  it('nothing while he stands still or has caught the cat', () => {
    expect(run(10, s('scanning', 'awake'))).toHaveLength(0);
    expect(run(10, s('caught', 'awake'))).toHaveLength(0);
  });
});

describe('jingles', () => {
  it('each name is a few notes; an unknown name is nothing', () => {
    for (const name of STING_NAMES) {
      const v = stingVoice(name, cfg);
      expect(v.notes.length).toBeGreaterThanOrEqual(2);
      expect(v.length).toBeGreaterThan(v.ring);
    }
    expect(stingVoice('fanfare', cfg)).toBeNull();
  });
});

describe('the synth', () => {
  /** One of every kind of voice. */
  function everyVoice() {
    const { heard } = dropped('mug');
    const owner = createOwnerSounds(cfg, tuning.owner.thresholds, createRandom(2));
    const fromOwner = [];
    for (let t = 0; t < 8; t += 1 / 60) {
      const state = t < 5 ? { motor: 'inBed', stage: 'asleep', x: 0, z: 0 } : t < 6 ? { motor: 'gettingUp', stage: 'standing', x: 0, z: 0 } : { motor: 'walking', stage: 'awake', x: t - 6, z: 0 };
      fromOwner.push(...owner.update(1 / 60, state, 0, null));
    }
    return [
      impactVoice(heard[0], plan()),
      shatterVoice({ x: 0, y: 0, z: 0 }, 'mug', { x: 1, y: 1, z: 0 }, plan()),
      swatVoice({ x: 0, y: 0, z: 0 }, [{ body: { userData: { material: 'plastic' } } }], plan()),
      ...['snore', 'breath', 'rustle', 'step'].map((k) => fromOwner.find((v) => v.kind === k)),
      ...STING_NAMES.map((n) => stingVoice(n, cfg)),
    ];
  }

  it('builds every kind of voice, all of it reaching the speakers, every source stopped when the voice ends', () => {
    const ctx = new FakeAudioContext();
    const synth = createSynth(ctx, cfg);
    for (const v of everyVoice()) {
      expect(v, 'a voice of each kind').toBeTruthy();
      const from = ctx.nodes.length;
      const t = 1;
      synth.play(v, t);
      const sources = ctx.sources(from);
      expect(sources.length, v.kind).toBeGreaterThan(0);
      for (const src of sources) {
        expect(ctx.reaches(src), `${v.kind} ${src.type} reaches the speakers`).toBe(true);
        expect(src.startAt).toBeGreaterThanOrEqual(t);
        expect(src.stopAt, `${v.kind} stops`).not.toBeNull();
        expect(src.stopAt, `${v.kind} ends with its voice`).toBeLessThanOrEqual(t + v.length + 0.05);
        if (src.type === 'buffer') expect(src.offset + (src.stopAt - src.startAt)).toBeLessThanOrEqual(src.buffer.duration);
      }
      // Its nodes are let go when it ends.
      expect(sources.some((s) => typeof s.onended === 'function'), `${v.kind} cleans up`).toBe(true);
    }
  });

  it('a limiter and the three buses between the voices and the speakers', () => {
    const ctx = new FakeAudioContext();
    const synth = createSynth(ctx, cfg);
    const limiter = ctx.nodes.find((n) => n.type === 'compressor');
    expect(limiter.outputs).toEqual([ctx.destination]);
    expect(Object.keys(synth.buses).sort()).toEqual(['owner', 'sfx', 'ui']);
    for (const bus of Object.values(synth.buses)) expect(ctx.reaches(bus)).toBe(true);
  });

  it('the end of a night ducks the room, and a new one brings it back', () => {
    const ctx = new FakeAudioContext();
    const synth = createSynth(ctx, cfg);
    synth.play({ kind: 'mix', duck: true }, 1);
    const target = (bus) => synth.buses[bus].gain.events.filter((e) => e.kind === 'target').at(-1).value;
    expect(target('sfx')).toBeCloseTo(cfg.buses.sfx * 0.25, 6);
    expect(synth.buses.ui.gain.events).toHaveLength(0); // the jingle stays up
    synth.play({ kind: 'mix', duck: false }, 2);
    expect(target('owner')).toBeCloseTo(cfg.buses.owner, 6);
  });
});

describe('the game sound', () => {
  const noiseEvent = () => event(1.2, 0.6);

  it('plans everything before sound is allowed to start, and plays nothing', () => {
    const sound = createSound({ makeContext: () => new FakeAudioContext(), clock: () => 0 });
    const voices = [];
    sound.onVoice = (v) => voices.push(v);
    sound.frame(1 / 60, { live: true });
    sound.impact(noiseEvent());
    sound.frame(1 / 60, { live: true });
    expect(sound.context).toBeNull();
    expect(voices.map((v) => v.kind)).toEqual(['impact']);
  });

  it('after a click: impacts play through Web Audio; muted, nothing is built', () => {
    const ctx = new FakeAudioContext();
    const sound = createSound({ makeContext: () => ctx, clock: () => 0 });
    sound.unlock();
    sound.frame(1 / 60, { live: true });
    let before = ctx.nodes.length;
    sound.impact(noiseEvent());
    sound.frame(1 / 60, { live: true });
    expect(ctx.sources(before).length).toBeGreaterThan(0);
    sound.setMuted(true);
    before = ctx.nodes.length;
    sound.impact(noiseEvent());
    sound.frame(1 / 60, { live: true });
    expect(ctx.nodes.length).toBe(before);
  });

  it('the room is silent on the menus: impacts outside a night are dropped', () => {
    const sound = createSound({ makeContext: () => new FakeAudioContext(), clock: () => 0 });
    const voices = [];
    sound.onVoice = (v) => voices.push(v);
    sound.frame(1 / 60, { live: false });
    sound.impact(noiseEvent());
    sound.broke({ kind: 'plate', parent: { position: { x: 0, y: 0, z: 0 } } }, { x: 1, y: 1, z: 1 });
    sound.frame(1 / 60, { live: false });
    expect(voices).toHaveLength(0);
  });

  it('pause holds the sound where it is; resume carries on', () => {
    const ctx = new FakeAudioContext();
    const sound = createSound({ makeContext: () => ctx, clock: () => 0 });
    sound.unlock();
    sound.pause();
    expect(ctx.state).toBe('suspended');
    sound.unlock(); // a click on the pause screen doesn't start it again...
    expect(ctx.state).toBe('suspended');
    sound.resume(); // ...Resume does
    expect(ctx.state).toBe('running');
  });

  it('the end of a night: the room ducks and the jingle plays', () => {
    const sound = createSound({ makeContext: () => new FakeAudioContext(), clock: () => 0 });
    const voices = [];
    sound.onVoice = (v) => voices.push(v);
    sound.end('dawn');
    expect(voices.map((v) => [v.kind, v.duck ?? v.name])).toEqual([['mix', true], ['sting', 'dawn']]);
  });

  it('the same night sounds the same: voices depend only on the seed and what happens', () => {
    const night = () => {
      const sound = createSound({ seed: 9, clock: () => 0 });
      const voices = [];
      sound.onVoice = (v) => voices.push(v);
      for (let f = 0; f < 600; f++) {
        if (f % 50 === 0) sound.impact(event(0.4 + (f % 7) / 10, 0.5));
        sound.frame(1 / 60, { live: true, owner: { motor: 'inBed', stage: 'asleep', x: 0, z: 0 }, wake: 0 });
      }
      return voices;
    };
    expect(night()).toEqual(night());
  });
});
