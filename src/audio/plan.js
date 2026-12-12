// Sound, planned: what to play for each thing that happens in a night, how loud, and from where.
//
// Every sound comes from something the game already works out:
//  - Impacts are the noise model's events (src/noise), the very ones the owner hears. Each plays
//    as the two materials that met (a mug's ring and the floor's knock), as loud as the noise
//    model says it was, and louder the nearer it was to his head: what the player hears is what
//    wakes him. The cat's own landings and bumps, which the noise model pads so they barely
//    wake him, are lifted a little (catBoost): the player should hear their own jumps.
//  - A plate or mug breaking: a crack and a scatter of shards. The pieces then clink on their
//    own, as impacts.
//  - The cat's swat: a whoosh, and a tap if the paw meets something.
//  - The owner: snoring while he sleeps (softer as the wake meter climbs towards stirring), a
//    breath now and then while he stirs, the sheets as he stirs more, gets up or lies back down,
//    and footsteps while he walks.
//  - Jingles: caught, dawn, a quiet night, the chaos goal, a mission done.
//
// A plan is plain data, a "voice": {kind, amp (0..1), pan (-1..1), length (s), ...}. synth.js
// turns it into Web Audio nodes. Nothing here touches Web Audio, so it runs headless like the
// rest of src/, and the demo video's soundtrack can be rendered later from a log of voices.

import { falloff } from '../noise/noise.js';

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

/** A small seeded random generator (mulberry32): the same seed, the same sounds. */
export function createRandom(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const seedOf = (random) => Math.floor(random() * 2 ** 31);

/**
 * The listener, flat on the floor: the camera's place (for the whole-room view, the middle of
 * what it shows), its right and its forward. With halfWidth (the orthographic whole-room view:
 * half the width it shows, in m) a sound at the edge of the picture plays fully to that side;
 * without (the chase camera) the sound's bearing decides.
 */
export function flatListener(at, right, forward, halfWidth = null) {
  const r = Math.hypot(right.x, right.z) || 1, f = Math.hypot(forward.x, forward.z) || 1;
  return { x: at.x, z: at.z, right: { x: right.x / r, z: right.z / r }, forward: { x: forward.x / f, z: forward.z / f }, halfWidth };
}

/** Where a sound at p sits between the speakers: -cfg.pan (left) to cfg.pan (right); 0 with no listener. */
export function panFor(p, listener, cfg) {
  if (!listener || !p) return 0;
  const dx = p.x - listener.x, dz = p.z - listener.z;
  const side = dx * listener.right.x + dz * listener.right.z;
  let s;
  if (listener.halfWidth) s = side / listener.halfWidth;
  else s = side / Math.max(0.5, Math.hypot(side, dx * listener.forward.x + dz * listener.forward.z));
  return clamp(s, -1, 1) * cfg.pan;
}

/**
 * How loud to play a noise event, 0..1: its loudness, nearOwner of it following his hearing
 * (heardLoudness has the noise model's falloff from his head), over the loudness played at full.
 */
export function impactLevel(n, cfg) {
  const level = (1 - cfg.nearOwner) * n.loudness + cfg.nearOwner * n.heardLoudness;
  return clamp(level / cfg.full, 0, 1);
}

/** Bigger things ring lower: from a prop's size. The floor, walls and furniture: cfg.staticPitch. */
export function pitchOf(body, cfg) {
  if (!body || !(body.mass > 0)) return cfg.staticPitch;
  const r = body.boundingRadius > 0 ? body.boundingRadius : 0.1;
  return clamp(Math.sqrt(0.1 / r), 0.55, 1.5);
}

const known = (mat, cfg) => (cfg.materials[mat] ? mat : 'wood');

/**
 * An impact: the two materials that met, each a layer (its share by weight, its pitch from its
 * size; the other one's softness deadens its ring, and its click).
 * @param {{position: object, loudness: number, heardLoudness: number, impact: object}} n  a noise event
 * @returns {object|null}  null if too quiet to play
 */
export function impactVoice(n, { cfg, listener, random }) {
  const e = n.impact;
  const byCat = e.matA === 'cat' || e.matB === 'cat';
  const amp = Math.min(1, impactLevel(n, cfg) * (byCat ? cfg.catBoost : 1));
  if (amp < cfg.quietest) return null;
  const mA = known(e.matA, cfg), mB = known(e.matB, cfg);
  const A = cfg.materials[mA], B = cfg.materials[mB];
  const share = A.weight / (A.weight + B.weight);
  const layer = (mat, M, other, weight, body) => ({
    mat,
    weight,
    pitch: pitchOf(body, cfg) * (1 + (random() * 2 - 1) * cfg.detune),
    ring: M.ring * (1 - 0.85 * other.soft),
    modes: 1 - 0.6 * other.soft,
    click: 1 - 0.5 * other.soft,
  });
  const layers = [layer(mA, A, B, share, e.bodyA), layer(mB, B, A, 1 - share, e.bodyB)];
  const length = Math.max(...layers.map((l) => Math.max(l.ring, cfg.materials[l.mat].click[3]))) + 0.03;
  const ids = [e.bodyA?.id ?? 0, e.bodyB?.id ?? 0].sort((a, b) => a - b);
  return { kind: 'impact', key: `${ids[0]}:${ids[1]}`, amp, pan: panFor(n.position, listener, cfg), layers, length, seed: seedOf(random) };
}

/**
 * A plate or mug breaking: a crack, a fizz of fine pieces, and shards pinging over the first
 * moments, as loud as a crash there would be (louder near him).
 * @param {{x: number, y: number, z: number}} at  where it broke
 * @param {string} kind  'plate' or 'mug'
 * @param {{x: number, y: number, z: number}} head  the owner's head
 */
export function shatterVoice(at, kind, head, { cfg, noise, listener, random }) {
  const d = head ? Math.hypot(at.x - head.x, at.y - head.y, at.z - head.z) : 0;
  const amp = clamp(cfg.shatter.level * ((1 - cfg.nearOwner) + cfg.nearOwner * falloff(d, noise)), 0, 1);
  const pitch = kind === 'plate' ? 0.9 : 1.1;
  const { pings: count, spread } = cfg.shatter;
  const pings = [];
  for (let i = 0; i < count; i++) {
    pings.push({
      at: spread * random() ** 1.6,                       // most of them early
      freq: (2600 + 4800 * random()) * pitch,
      amp: (0.3 + 0.7 * random()) * (1 - (0.6 * i) / count),
      ring: 0.04 + 0.1 * random(),
    });
  }
  return { kind: 'shatter', amp, pan: panFor(at, listener, cfg), pitch, pings, length: spread + 0.32, seed: seedOf(random) };
}

/** The cat's swat: a whoosh where the paw goes, and a tap of what it hit (the first thing). */
export function swatVoice(paw, hits, { cfg, listener, random }) {
  const hit = hits?.find((h) => h.body?.userData?.material)?.body.userData.material ?? null;
  return { kind: 'swat', amp: cfg.swat, pan: panFor(paw, listener, cfg), hit: hit && cfg.materials[hit] ? hit : null, length: 0.2, seed: seedOf(random) };
}

// Jingles: [Hz, s after the start] per note, how long each rings, and the wave.
const STINGS = {
  goal: { notes: [[784, 0], [1047, 0.09]], ring: 0.5, wave: 'sine', level: 0.8 },
  mission: { notes: [[659, 0], [880, 0.08]], ring: 0.45, wave: 'sine', level: 0.7 },
  caught: { notes: [[392, 0], [311, 0.18]], ring: 0.6, wave: 'triangle', level: 1 },
  dawn: { notes: [[523, 0], [659, 0.1], [784, 0.2], [1047, 0.3]], ring: 0.9, wave: 'sine', level: 1 },
  quiet: { notes: [[587, 0], [440, 0.16]], ring: 0.7, wave: 'sine', level: 0.7 },
};
export const STING_NAMES = Object.keys(STINGS);

/** A jingle by name (STING_NAMES), or null. */
export function stingVoice(name, cfg) {
  const s = STINGS[name];
  if (!s) return null;
  return { kind: 'sting', name, amp: cfg.stings * s.level, pan: 0, notes: s.notes, ring: s.ring, wave: s.wave, length: s.notes.at(-1)[1] + s.ring + 0.02 };
}

/**
 * At most cfg.perFrame new impact sounds a frame and cfg.maxVoices at once, the loudest kept: a
 * shelf coming down is a crash, not a hundred clicks. One a frame per pair of bodies.
 */
export function createBudget(cfg) {
  let pending = [], ends = [];
  return {
    offer(v) { if (v) pending.push(v); },
    /** This frame's sounds, at time now (s); the rest are dropped. */
    take(now) {
      ends = ends.filter((t) => t > now);
      const room = Math.min(cfg.perFrame, Math.max(0, cfg.maxVoices - ends.length));
      pending.sort((a, b) => b.amp - a.amp);
      const chosen = [], keys = new Set();
      for (const v of pending) {
        if (chosen.length >= room) break;
        if (v.key && keys.has(v.key)) continue;
        if (v.key) keys.add(v.key);
        chosen.push(v);
        ends.push(now + v.length);
      }
      pending = [];
      return chosen;
    },
    get playing() { return ends.length; },
    clear() { pending = []; ends = []; },
  };
}

const RANK = { asleep: 0, stirring: 1, sittingUp: 2, standing: 3, awake: 4 };

/**
 * The owner's own sounds, from his state each frame (src/ai/owner.js state): snoring in and
 * breathing out while he sleeps, softer as the wake meter nears stirring; only the breath out
 * while he stirs; the sheets when he stirs more, gets up or lies back down; a footstep each
 * stride while he walks.
 * @param {object} cfg  tuning.sound
 * @param {{stirring: number}} thresholds  tuning.owner.thresholds
 */
export function createOwnerSounds(cfg, thresholds, random) {
  let next = 0, inhale = true, walked = 0, last = null, foot = 1;
  const reset = () => { next = 0.6 + random() * 0.8; inhale = true; walked = cfg.steps.stride * 0.6; last = null; };
  reset();
  const rustle = (amp, pan) => {
    const dur = 0.45 + 0.4 * random();
    const crackles = [];
    for (let at = 0.02 + 0.05 * random(); at < dur - 0.05;) {
      const gap = 0.03 + 0.08 * random(); // each crinkle dies away before the next
      crackles.push({ at, amp: 0.3 + 0.7 * random(), len: Math.min(0.015 + 0.02 * random(), gap * 0.8) });
      at += gap;
    }
    return { kind: 'rustle', amp, pan, dur, crackles, length: dur + 0.05, seed: seedOf(random) };
  };
  return {
    reset,
    /**
     * @param {number} dt  s
     * @param {object} s  the owner's state: motor, stage, x, z
     * @param {number} wake  the wake meter, 0..1
     * @returns {object[]} voices to play now
     */
    update(dt, s, wake, listener) {
      const out = [];
      const pan = panFor({ x: s.x, z: s.z }, listener, cfg);
      if (last) {
        if (s.motor === 'inBed' && last.motor === 'inBed' && RANK[s.stage] > RANK[last.stage]) out.push(rustle(0.18 + 0.12 * RANK[s.stage], pan));
        if (s.motor !== last.motor && (s.motor === 'gettingUp' || s.motor === 'lyingDown')) out.push(rustle(0.55, pan));
      }
      const asleep = s.motor === 'inBed' && s.stage === 'asleep';
      const stirring = s.motor === 'inBed' && s.stage === 'stirring';
      if (asleep || stirring) {
        next -= dt;
        if (next <= 0) {
          const period = cfg.snore.period * (0.9 + 0.2 * random());
          if (asleep && inhale) {
            const dur = 1.15 + 0.3 * random();
            const soft = 1 - 0.6 * clamp(wake / thresholds.stirring, 0, 1);
            out.push({ kind: 'snore', amp: cfg.snore.level * soft, pan, dur, flutter: 26 + 10 * random(), length: dur + 0.1, seed: seedOf(random) });
            next = dur + 0.2 + 0.15 * random();
            inhale = false;
          } else {
            const dur = 1.3 + 0.4 * random();
            out.push({ kind: 'breath', amp: cfg.snore.level * (stirring ? 0.55 : 0.45), pan, dur, length: dur + 0.1, seed: seedOf(random) });
            next = Math.max(dur + 0.4, period - (asleep ? 1.6 : 0));
            inhale = true;
          }
        }
      } else {
        next = 0.8 + 0.8 * random(); // settled again: a breath before long
        inhale = true;
      }
      const walking = (m) => m === 'walking' || m === 'chasing';
      if (last && walking(s.motor)) {
        // Only ground covered on foot: not the move from lying in bed to standing beside it.
        if (walking(last.motor)) walked += Math.min(Math.hypot(s.x - last.x, s.z - last.z), 3 * dt);
        const stride = cfg.steps.stride * (s.motor === 'chasing' ? 1.15 : 1);
        if (walked >= stride) {
          walked = Math.min(walked - stride, stride);
          foot = -foot;
          const amp = cfg.steps.level * (s.motor === 'chasing' ? 1.25 : 1) * (0.9 + 0.2 * random());
          out.push({ kind: 'step', amp: Math.min(1, amp), pan, pitch: (foot > 0 ? 1.03 : 0.97) * (1 + (random() * 2 - 1) * cfg.detune), length: 0.2, seed: seedOf(random) });
        }
      } else walked = cfg.steps.stride * 0.6; // the first step comes soon after he sets off
      last = { x: s.x, z: s.z, motor: s.motor, stage: s.stage };
      return out;
    },
  };
}
