import { describe, it, expect } from 'vitest';
import { createFrameWatch } from '../../src/core/frameWatch.js';

/** Feed `seconds` of frames at `fps`, from `start` ms; returns the results and the clock after. */
function run(watch, fps, seconds, start = 0) {
  const out = [];
  let now = start;
  for (let i = 0; i < Math.round(fps * seconds); i++) {
    now += 1000 / fps;
    const r = watch.frame(1 / fps, now);
    if (r) out.push(r);
  }
  return { out, now };
}

describe('the frame-rate watchdog', () => {
  it('reads twice a second and leaves a fast machine alone', () => {
    const w = createFrameWatch();
    const { out } = run(w, 60, 10);
    expect(out.filter((r) => r === 'read').length).toBeGreaterThanOrEqual(19);
    expect(out).not.toContain('lower');
    expect(w.fps).toBeCloseTo(60, 0);
  });

  it('steps down after 3 s under the floor, then again under the next floor', () => {
    const w = createFrameWatch({ floors: [55, 40] });
    let { out, now } = run(w, 45, 2.9);
    expect(out).not.toContain('lower');
    ({ out, now } = run(w, 45, 0.6, now));
    expect(out).toContain('lower');
    expect(w.step).toBe(1);
    ({ out, now } = run(w, 45, 5, now)); // 45 is above the second floor
    expect(w.step).toBe(1);
    run(w, 30, 4, now);
    expect(w.step).toBe(2);
  });

  it("doesn't count a stall: a page back from another tab keeps its look", () => {
    const w = createFrameWatch();
    let { now } = run(w, 60, 5);
    // A minute in another tab: one frame 60 s after the last, then smooth again.
    now += 60000;
    expect(w.frame(60, now)).toBeNull();
    ({ now } = run(w, 60, 5, now));
    expect(w.step).toBe(0);
    expect(w.fps).toBeCloseTo(60, 0);
    // Many short hitches (a 0.4 s pause each second) don't add up to a step either.
    for (let k = 0; k < 10; k++) {
      now += 400;
      w.frame(0.4, now);
      ({ now } = run(w, 60, 0.6, now));
    }
    expect(w.step).toBe(0);
  });

  it('ignores the warm-up, and starts its readings afresh after one', () => {
    const w = createFrameWatch();
    w.warm(4000);
    let { out, now } = run(w, 10, 3.9); // loading, 10 fps, all inside the warm-up
    expect(out).toEqual([]);
    expect(w.warming(now)).toBe(true);
    ({ out } = run(w, 60, 2, now));
    expect(out).toContain('read');
    expect(w.step).toBe(0);
  });

  it('a hidden page never counts as slow', () => {
    const w = createFrameWatch();
    let now = 0;
    for (let i = 0; i < 100; i++) { now += 100; w.frame(0.1, now, { visible: false }); }
    expect(w.step).toBe(0);
  });
});
