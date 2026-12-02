// The frame-rate watchdog: reads the frame rate twice a second and says when this machine
// can't hold the look it has, so play.html can step down (fewer pixels first, then the plain
// render). No DOM, no Three.js: the page hands in each frame's time.
//
// What doesn't count:
//   - the first moments after a load, a new night or a resume (`warm`), while shaders compile
//     and the night's meshes are made;
//   - a stall: a gap longer than `stall` seconds is the page coming back from another tab or a
//     hidden window, not a slow machine. Counted, it read as "0 fps" and, after a long enough
//     time away, made the game give up its full look the moment the player came back.

/**
 * @param {object} [opts]
 * @param {number[]} [opts.floors]  FPS below which each step down is taken, in order
 * @param {number} [opts.holdFor]   s of readings below the floor before a step is taken
 * @param {number} [opts.every]     s per reading
 * @param {number} [opts.stall]     s: a longer gap between frames is a stall, not a slow frame
 */
export function createFrameWatch({ floors = [55, 40], holdFor = 3, every = 0.5, stall = 0.25 } = {}) {
  let step = 0, frames = 0, time = 0, slowFor = 0, warmUntil = -Infinity, fps = null;
  return {
    /** Steps down taken so far. */
    get step() { return step; },
    /** The last reading (frames per second), or null before the first. */
    get fps() { return fps; },
    /** Is it still warming up at `now` (ms)? */
    warming(now) { return now < warmUntil; },
    /** Count nothing until `until` (ms, the page's clock), and start the readings afresh. */
    warm(until) {
      warmUntil = Math.max(warmUntil, until);
      frames = time = slowFor = 0;
    },
    /**
     * A frame `elapsed` s after the last, at `now` (ms). Returns 'lower' when the page should take
     * its next step down, 'read' when a new reading is ready, null otherwise.
     * @param {{visible?: boolean}} [o]  a hidden page's readings never count as slow
     */
    frame(elapsed, now, { visible = true } = {}) {
      if (now < warmUntil) return null;
      if (elapsed > stall) { frames = time = slowFor = 0; return null; }
      frames++;
      time += elapsed;
      if (time < every) return null;
      fps = frames / time;
      slowFor = step < floors.length && fps < floors[step] && visible ? slowFor + time : 0;
      frames = time = 0;
      if (slowFor >= holdFor && step < floors.length) {
        step++;
        slowFor = 0;
        return 'lower';
      }
      return 'read';
    },
  };
}
