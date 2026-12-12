// Sound, made: Web Audio nodes for the voices plan.js describes. There are no sound files; every
// sound is built from sine waves and noise when it plays:
//  - an impact is modal synthesis: each material's ringing modes (sines that die away, the
//    higher ones faster) struck by a short click of filtered noise, one layer per material;
//  - a shatter is a sharp crack, a fizz and a scatter of short high pings;
//  - the swat is noise swept up through a band-pass;
//  - a snore is a low sawtooth buzz (the soft palate fluttering) under breath noise shaken at
//    the same rate; a breath out is soft band-passed noise; the sheets are noise in crackles;
//  - a footstep is a falling low thump over a dull knock;
//  - a jingle is a few notes with soft overtones.
//
// The mix: three buses (sfx, owner, ui; tuning.sound.buses) into a master gain and a limiter,
// so a pile of crashes can't clip. Each voice gets its own gain (its level) and stereo panner.
//
// Works with an AudioContext (the game) or an OfflineAudioContext (the demo video's soundtrack),
// or anything with their methods (the tests' fake). No Three.js.

import { createRandom } from './plan.js';

const SILENT = 0.0001;   // exponential ramps can't reach 0
const MODE_LEVEL = 0.3;  // a struck mode's peak, per unit of its level
const CLICK_LEVEL = 1.4; // the click's peak, per unit of its level (filtered noise carries far less than a sine)

/**
 * @param {BaseAudioContext} ctx
 * @param {object} cfg  tuning.sound
 */
export function createSynth(ctx, cfg) {
  const out = ctx.createGain();
  out.gain.value = cfg.master;
  // A limiter more than a compressor: only a pile-up of crashes reaches it.
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -3;
  limiter.knee.value = 3;
  limiter.ratio.value = 12;
  limiter.attack.value = 0.002;
  limiter.release.value = 0.2;
  out.connect(limiter);
  limiter.connect(ctx.destination);
  const buses = {};
  for (const [name, level] of Object.entries(cfg.buses)) {
    const g = ctx.createGain();
    g.gain.value = level;
    g.connect(out);
    buses[name] = g;
  }
  const noise = noiseBuffer(ctx, 4, 7);
  /** Where in the noise a source of `d` s can start and still have noise to the end. */
  const offset = (random, d) => random() * Math.max(0, noise.duration - d - 0.1);
  const top = ctx.sampleRate * 0.45; // filters and oscillators stay under Nyquist

  /** A voice's own level and place, into a bus; it lets go of its nodes once its last source ends. */
  function begin(v, bus) {
    const gain = ctx.createGain();
    gain.gain.value = Math.max(0, v.amp);
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (pan) {
      pan.pan.value = Math.max(-1, Math.min(1, v.pan ?? 0));
      gain.connect(pan);
      pan.connect(bus);
    } else gain.connect(bus);
    let last = null, lastAt = -Infinity;
    return {
      input: gain,
      /** A source started; it stops at `at`. */
      stops(src, at) {
        src.stop(at);
        if (at >= lastAt) { last = src; lastAt = at; }
      },
      finish() {
        if (last) last.onended = () => { try { gain.disconnect(); pan?.disconnect(); } catch { /* gone already */ } };
      },
    };
  }

  /** Rise to peak in `attack` s, then die away to silence over `decay` s. */
  function strike(param, t, peak, attack, decay) {
    param.setValueAtTime(0, t);
    param.linearRampToValueAtTime(Math.max(peak, SILENT * 2), t + attack);
    param.exponentialRampToValueAtTime(SILENT, t + attack + decay);
  }
  /** In and out like a breath: up to peak over the first third, easing off, gone at d. */
  function swell(param, t, peak, d) {
    param.setValueAtTime(0, t);
    param.linearRampToValueAtTime(peak, t + d * 0.35);
    param.linearRampToValueAtTime(peak * 0.8, t + d * 0.7);
    param.linearRampToValueAtTime(0, t + d);
  }
  function sine(o, t, freq, peak, attack, decay, type = 'sine') {
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.value = Math.min(freq, top);
    const g = ctx.createGain();
    strike(g.gain, t, peak, attack, decay);
    osc.connect(g);
    g.connect(o.input);
    osc.start(t);
    o.stops(osc, t + attack + decay + 0.01);
    return osc;
  }
  /** A burst of filtered noise from a random place in the noise buffer. */
  function burst(o, t, type, freq, q, peak, attack, decay, random) {
    const src = ctx.createBufferSource();
    src.buffer = noise;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = Math.min(freq, top);
    f.Q.value = q;
    const g = ctx.createGain();
    strike(g.gain, t, peak, attack, decay);
    src.connect(f);
    f.connect(g);
    g.connect(o.input);
    src.start(t, offset(random, attack + decay));
    o.stops(src, t + attack + decay + 0.01);
    return { src, filter: f, gain: g };
  }

  /** One material's part of an impact: its modes, struck by its click. */
  function layer(o, t, L, hard, random) {
    const M = cfg.materials[L.mat] ?? cfg.materials.wood;
    M.modes.forEach(([f, a], i) => {
      const peak = L.weight * a * L.modes * hard ** i * MODE_LEVEL;
      if (peak < 1e-3) return;
      sine(o, t, f * L.pitch, peak, 0.0015, L.ring / (1 + 0.6 * i));
    });
    const [type, freq, q, len, level] = M.click;
    burst(o, t, type, freq * L.click * hard * Math.sqrt(L.pitch), q, L.weight * level * CLICK_LEVEL, 0.001, len, random);
  }

  const play = {
    impact(v, t) {
      const o = begin(v, buses.sfx);
      const random = createRandom(v.seed);
      const hard = 0.6 + 0.4 * v.amp; // a hard hit is brighter
      for (const L of v.layers) layer(o, t, L, hard, random);
      o.finish();
    },
    shatter(v, t) {
      const o = begin(v, buses.sfx);
      const random = createRandom(v.seed);
      burst(o, t, 'highpass', 1800 * v.pitch, 0.7, 0.7, 0.0008, 0.07, random);        // the crack
      burst(o, t, 'bandpass', 1600 * v.pitch, 0.8, 0.6, 0.002, 0.12, random);         // its crunch
      burst(o, t + 0.01, 'bandpass', 4200 * v.pitch, 0.8, 0.2, 0.004, 0.28, random);  // fine pieces
      for (const p of v.pings) sine(o, t + p.at, p.freq, 0.35 * p.amp, 0.001, p.ring); // shards
      o.finish();
    },
    swat(v, t) {
      const o = begin(v, buses.sfx);
      const random = createRandom(v.seed);
      const { filter } = burst(o, t, 'bandpass', 450, 1.6, 1, 0.045, 0.12, random);
      filter.frequency.setValueAtTime(450, t);
      filter.frequency.exponentialRampToValueAtTime(2400, t + 0.11);
      if (v.hit) layer(o, t + 0.04, { mat: v.hit, weight: 0.5, pitch: 1, ring: (cfg.materials[v.hit]?.ring ?? 0.1) * 0.6, modes: 0.6, click: 0.8 }, 0.7, random);
      o.finish();
    },
    snore(v, t) {
      const o = begin(v, buses.owner);
      const random = createRandom(v.seed);
      const d = v.dur, end = t + d + 0.05;
      // The soft palate fluttering: a low buzz, through the throat...
      const buzz = ctx.createOscillator();
      buzz.type = 'sawtooth';
      buzz.frequency.setValueAtTime(v.flutter * 0.92, t);
      buzz.frequency.linearRampToValueAtTime(v.flutter * 1.06, t + d * 0.6);
      buzz.frequency.linearRampToValueAtTime(v.flutter, t + d);
      // (Its 30 Hz itself is cut: no small speaker plays it. What carries is the harmonics, round a
      // throat resonance near 500 Hz.)
      const chest = ctx.createBiquadFilter();
      chest.type = 'highpass';
      chest.frequency.value = 90;
      const throat = ctx.createBiquadFilter();
      throat.type = 'peaking';
      throat.frequency.value = 500;
      throat.Q.value = 1.4;
      throat.gain.value = 9;
      const mouth = ctx.createBiquadFilter();
      mouth.type = 'lowpass';
      mouth.frequency.value = 1300;
      mouth.Q.value = 0.9;
      const bg = ctx.createGain();
      swell(bg.gain, t, 0.5, d);
      buzz.connect(chest);
      chest.connect(throat);
      throat.connect(mouth);
      mouth.connect(bg);
      bg.connect(o.input);
      // ...and the air through it, shaken at the same rate.
      const air = ctx.createBufferSource();
      air.buffer = noise;
      const af = ctx.createBiquadFilter();
      af.type = 'bandpass';
      af.frequency.value = 800;
      af.Q.value = 0.9;
      const shake = ctx.createGain();
      shake.gain.value = 0.5;
      const lfo = ctx.createOscillator();
      lfo.frequency.value = v.flutter;
      const depth = ctx.createGain();
      depth.gain.value = 0.5;
      lfo.connect(depth);
      depth.connect(shake.gain);
      const ag = ctx.createGain();
      swell(ag.gain, t, 0.9, d);
      air.connect(af);
      af.connect(shake);
      shake.connect(ag);
      ag.connect(o.input);
      for (const src of [buzz, lfo]) src.start(t);
      air.start(t, offset(random, d));
      for (const src of [buzz, lfo, air]) o.stops(src, end);
      o.finish();
    },
    breath(v, t) {
      const o = begin(v, buses.owner);
      const random = createRandom(v.seed);
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1200;
      f.Q.value = 0.6;
      const soften = ctx.createBiquadFilter();
      soften.type = 'lowpass';
      soften.frequency.value = 3000;
      const g = ctx.createGain();
      swell(g.gain, t, 0.5, v.dur);
      src.connect(f);
      f.connect(soften);
      soften.connect(g);
      g.connect(o.input);
      src.start(t, offset(random, v.dur));
      o.stops(src, t + v.dur + 0.05);
      o.finish();
    },
    rustle(v, t) {
      const o = begin(v, buses.owner);
      const random = createRandom(v.seed);
      const src = ctx.createBufferSource();
      src.buffer = noise;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 2800;
      f.Q.value = 0.7;
      const base = ctx.createGain(); // the cloth's soft swish...
      swell(base.gain, t, 0.45, v.dur);
      const crackle = ctx.createGain(); // ...and its crinkles, one after another
      crackle.gain.setValueAtTime(0.2, t);
      for (const c of v.crackles) {
        crackle.gain.setValueAtTime(0.2 + 1.5 * c.amp, t + c.at);
        crackle.gain.exponentialRampToValueAtTime(0.2, t + c.at + c.len);
      }
      src.connect(f);
      f.connect(crackle);
      crackle.connect(base);
      base.connect(o.input);
      src.start(t, offset(random, v.dur));
      o.stops(src, t + v.dur + 0.05);
      o.finish();
    },
    step(v, t) {
      const o = begin(v, buses.owner);
      const random = createRandom(v.seed);
      // The heel: a low thump, falling...
      const heel = sine(o, t, 88 * v.pitch, 0.7, 0.004, 0.13);
      heel.frequency.setValueAtTime(88 * v.pitch, t);
      heel.frequency.exponentialRampToValueAtTime(52 * v.pitch, t + 0.09);
      burst(o, t, 'lowpass', 260, 0.9, 0.6, 0.002, 0.08, random);           // ...the floor under it...
      sine(o, t, 410 * v.pitch, 0.45, 0.002, 0.07);                         // ...its boards' knock (what a laptop plays)...
      burst(o, t, 'bandpass', 750 * v.pitch, 1.0, 1.0, 0.002, 0.05, random);
      burst(o, t + 0.01, 'bandpass', 1800, 0.8, 0.25, 0.01, 0.05, random);  // ...and a faint scuff
      o.finish();
    },
    sting(v, t) {
      const o = begin(v, buses.ui);
      for (const [f, at] of v.notes) {
        for (const [mult, level] of [[1, 0.5], [2, 0.09], [3, 0.03]]) sine(o, t + at, f * mult, level, 0.008, v.ring, mult === 1 ? v.wave : 'sine');
      }
      o.finish();
    },
    /** The mix: the end of a night ducks the room (sfx and owner) under its jingle; a new night brings it back. */
    mix(v, t) {
      for (const name of ['sfx', 'owner']) {
        const g = buses[name].gain;
        g.cancelScheduledValues(t);
        g.setTargetAtTime(cfg.buses[name] * (v.duck ? 0.25 : 1), t, v.duck ? 0.15 : 0.05);
      }
    },
  };

  return {
    buses,
    output: out,
    /** Play a voice at `when` (s, on ctx's clock; now if left out). */
    play(v, when = ctx.currentTime + 0.005) {
      play[v.kind]?.(v, Math.max(when, ctx.currentTime));
    },
    /** All sound off (or back on), quickly but without a click. */
    setMuted(on) {
      out.gain.cancelScheduledValues(ctx.currentTime);
      out.gain.setTargetAtTime(on ? 0 : cfg.master, ctx.currentTime, 0.02);
    },
  };
}

/** Seconds of white noise, the same every time for a seed. */
function noiseBuffer(ctx, seconds, seed) {
  const n = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(1, n, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  const random = createRandom(seed);
  for (let i = 0; i < n; i++) data[i] = random() * 2 - 1;
  return buffer;
}
