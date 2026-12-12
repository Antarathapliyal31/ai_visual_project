// The game's sound: plans (plan.js) played through Web Audio (synth.js).
//
// Browsers only start sound from a click or a key press, so the AudioContext is made by
// unlock(), which the page calls from those. Until then, and without Web Audio at all (the
// tests, an old browser), everything is still planned and handed to onVoice, and nothing is
// heard. onVoice is also how the demo video's soundtrack is recorded: every voice, at the
// moment it plays.

import { tuning as defaultTuning } from '../core/tuning.js';
import { createRandom, createBudget, createOwnerSounds, impactVoice, shatterVoice, swatVoice, stingVoice } from './plan.js';
import { createSynth } from './synth.js';

export { createSynth } from './synth.js';
export * from './plan.js';

/**
 * @param {object} [opts]
 * @param {object} [opts.tuning]
 * @param {boolean} [opts.muted]
 * @param {number} [opts.seed]
 * @param {() => number} [opts.clock]  s; performance.now() by default
 * @param {() => BaseAudioContext|null} [opts.makeContext]  an AudioContext by default
 */
export function createSound(opts = {}) {
  const tuning = opts.tuning ?? defaultTuning;
  const cfg = tuning.sound;
  const random = createRandom(opts.seed ?? 1);
  const budget = createBudget(cfg);
  const owner = createOwnerSounds(cfg, tuning.owner.thresholds, random);
  const clock = opts.clock ?? (() => performance.now() / 1000);
  const makeContext = opts.makeContext ?? (() => {
    const Context = globalThis.AudioContext ?? globalThis.webkitAudioContext;
    return Context ? new Context({ latencyHint: 'interactive' }) : null;
  });
  let ctx = null, synth = null, muted = !!opts.muted, paused = false, live = false, listener = null;
  const plan = () => ({ cfg, noise: tuning.noise, listener, random });

  /** Carry on playing (made only by unlock(), from a click or a key, or browsers complain). */
  function wake() {
    if (ctx?.state === 'suspended' && !paused) ctx.resume?.()?.catch?.(() => {});
  }
  function emit(v) {
    if (!v) return;
    api.onVoice?.(v);
    // The mix (ducking) always applies, muted or paused, so the buses are right when sound comes back.
    if (synth && (v.kind === 'mix' || (!muted && ctx.state === 'running'))) synth.play(v);
  }

  const api = {
    /** Every voice as it plays (or would, muted or before unlock): set to record them. */
    onVoice: null,
    get context() { return ctx; },
    get muted() { return muted; },
    /** Start sound if it hasn't started: call from a click or a key press. */
    unlock() {
      if (!ctx) {
        try { ctx = makeContext(); } catch { ctx = null; }
        if (!ctx) return;
        synth = createSynth(ctx, cfg);
        if (muted) synth.setMuted(true);
      }
      wake();
    },
    setMuted(on) {
      muted = !!on;
      synth?.setMuted(muted);
    },
    /** A noise event (src/noise): an impact, played at the end of the frame if it's one of the loudest. */
    impact(n) { if (live) budget.offer(impactVoice(n, plan())); },
    /** A prop broke (src/physics onBroken); head is the owner's. */
    broke(info, head) {
      if (!live) return;
      const p = info.parent?.position ?? info.impact?.point;
      if (p) emit(shatterVoice({ x: p.x, y: p.y, z: p.z }, info.kind, head, plan()));
    },
    /** The cat swatted (src/player/cat.js onSwat). */
    swat(paw, hits) { if (live) emit(swatVoice(paw, hits, plan())); },
    /** A jingle: caught, dawn, quiet, goal, mission. */
    sting(name) { emit(stingVoice(name, cfg)); },
    /**
     * Each frame, after the physics: this frame's impacts, and the owner's own sounds.
     * @param {number} dt  s
     * @param {object} s
     * @param {object} [s.listener]  plan.js flatListener: the camera
     * @param {object} [s.owner]  the owner's state
     * @param {number} [s.wake]  the wake meter
     * @param {boolean} s.live  a night is being played (the room makes no sound on the menus)
     */
    frame(dt, s) {
      listener = s.listener ?? listener;
      live = !!s.live;
      for (const v of budget.take(clock())) emit(v);
      if (live && s.owner) for (const v of owner.update(dt, s.owner, s.wake ?? 0, listener)) emit(v);
    },
    /** A night starts: the room's sound back up, the owner's breathing from the top. */
    start() {
      budget.clear();
      owner.reset();
      paused = false;
      wake();
      emit({ kind: 'mix', duck: false, amp: 0, length: 0 });
    },
    /** Paused: everything stops where it is (and goes on from there on resume). */
    pause() {
      paused = true;
      if (ctx?.state === 'running') ctx.suspend?.()?.catch?.(() => {});
    },
    resume() {
      paused = false;
      wake();
    },
    /** The night is over: the room ducks under its jingle (dawn or quiet; caught plays as it happens). */
    end(name) {
      live = false;
      emit({ kind: 'mix', duck: true, amp: 0, length: 0 });
      if (name) api.sting(name);
    },
    /** Back to the menu: quiet. */
    stop() {
      live = false;
      budget.clear();
      paused = false;
      emit({ kind: 'mix', duck: true, amp: 0, length: 0 });
      wake();
    },
  };
  return api;
}
