// A stand-in for Web Audio in Node: it records every node, connection, start, stop and automation
// call, and throws where a browser would (a negative start offset, an exponential ramp to zero,
// a time that isn't a finite number >= 0).

class FakeParam {
  constructor(value = 0) { this.value = value; this.events = []; }
  #at(kind, value, time, extra) {
    if (!Number.isFinite(time) || time < 0) throw new RangeError(`${kind}: bad time ${time}`);
    if (!Number.isFinite(value)) throw new RangeError(`${kind}: bad value ${value}`);
    this.events.push({ kind, value, time, ...extra });
    return this;
  }
  setValueAtTime(v, t) { return this.#at('set', v, t); }
  linearRampToValueAtTime(v, t) { return this.#at('linear', v, t); }
  exponentialRampToValueAtTime(v, t) {
    if (v <= 0) throw new RangeError(`exponential ramp to ${v}`);
    return this.#at('exponential', v, t);
  }
  setTargetAtTime(v, t, tc) {
    if (!(tc > 0)) throw new RangeError(`time constant ${tc}`);
    return this.#at('target', v, t, { tc });
  }
  cancelScheduledValues(t) { if (!Number.isFinite(t) || t < 0) throw new RangeError(`cancel at ${t}`); this.events.push({ kind: 'cancel', time: t }); return this; }
}

class FakeNode {
  constructor(ctx, type) { this.ctx = ctx; this.type = type; this.outputs = []; ctx.nodes.push(this); }
  connect(dest) {
    if (!dest) throw new TypeError('connect to nothing');
    this.outputs.push(dest);
    return dest;
  }
  disconnect() { this.outputs = []; }
}

class FakeSource extends FakeNode {
  constructor(ctx, type) { super(ctx, type); this.startAt = null; this.stopAt = null; this.offset = 0; this.onended = null; }
  start(when = 0, offset = 0) {
    if (this.startAt !== null) throw new Error('started twice');
    if (!(when >= 0) || !(offset >= 0)) throw new RangeError(`start(${when}, ${offset})`);
    this.startAt = when;
    this.offset = offset;
  }
  stop(when = 0) {
    if (this.startAt === null) throw new Error('stopped before started');
    if (!(when >= 0)) throw new RangeError(`stop(${when})`);
    this.stopAt = when;
  }
}

/** Each of the node's params knows its node (an LFO connected to a param plays through that node). */
const adopt = (node) => {
  for (const v of Object.values(node)) if (v instanceof FakeParam) v.owner = node;
  return node;
};

export class FakeAudioContext {
  constructor({ sampleRate = 48000 } = {}) {
    this.sampleRate = sampleRate;
    this.currentTime = 0;
    this.state = 'running';
    this.nodes = [];
    this.destination = new FakeNode(this, 'destination');
    this.calls = [];
  }
  createGain() { const n = new FakeNode(this, 'gain'); n.gain = new FakeParam(1); return adopt(n); }
  createStereoPanner() { const n = new FakeNode(this, 'panner'); n.pan = new FakeParam(0); return adopt(n); }
  createBiquadFilter() {
    const n = new FakeNode(this, 'filter');
    n.frequency = new FakeParam(350); n.Q = new FakeParam(1); n.gain = new FakeParam(0);
    return adopt(n);
  }
  createDynamicsCompressor() {
    const n = new FakeNode(this, 'compressor');
    for (const k of ['threshold', 'knee', 'ratio', 'attack', 'release']) n[k] = new FakeParam(0);
    return adopt(n);
  }
  createOscillator() { const n = new FakeSource(this, 'oscillator'); n.frequency = new FakeParam(440); n.detune = new FakeParam(0); return adopt(n); }
  createBufferSource() { const n = new FakeSource(this, 'buffer'); n.buffer = null; n.playbackRate = new FakeParam(1); return adopt(n); }
  createBuffer(channels, length, sampleRate) {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { numberOfChannels: channels, length, sampleRate, duration: length / sampleRate, getChannelData: (c) => data[c] };
  }
  resume() { this.calls.push('resume'); this.state = 'running'; return Promise.resolve(); }
  suspend() { this.calls.push('suspend'); this.state = 'suspended'; return Promise.resolve(); }
  /** Sources (oscillators and buffer players) made since `from` nodes. */
  sources(from = 0) { return this.nodes.slice(from).filter((n) => n instanceof FakeSource); }
  /** Whether sound from this node reaches the speakers. */
  reaches(node, seen = new Set()) {
    if (node === this.destination) return true;
    if (seen.has(node)) return false;
    seen.add(node);
    // A node feeding an AudioParam (an LFO into a gain) counts as reaching where that param's node goes.
    return node.outputs.some((o) => this.reaches(o.owner ?? o, seen));
  }
}
