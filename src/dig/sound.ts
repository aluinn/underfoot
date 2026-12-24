/** A low hum that sinks as you do. Built from noise, nothing to download. */
export class Hum {
  private ctx: AudioContext; private out: GainNode; private filter: BiquadFilterNode; private low: OscillatorNode; private lowGain: GainNode; private noiseGain: GainNode;
  constructor() {
    const c = this.ctx = new AudioContext(), len = c.sampleRate * 4, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
    let last = 0; for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.2; }
    for (let i = 0; i < 4000; i++) { const k = i / 4000; d[i] = d[i] * k + d[len - 4000 + i] * (1 - k); }
    const n = c.createBufferSource(); n.buffer = buf; n.loop = true;
    this.filter = c.createBiquadFilter(); this.filter.type = 'lowpass'; this.filter.frequency.value = 900;
    this.noiseGain = c.createGain(); this.noiseGain.gain.value = 0.5; this.lowGain = c.createGain(); this.lowGain.gain.value = 0;
    this.low = c.createOscillator(); this.low.type = 'sine'; this.low.frequency.value = 72;
    this.out = c.createGain(); this.out.gain.value = 0; n.connect(this.filter).connect(this.noiseGain).connect(this.out); this.low.connect(this.lowGain).connect(this.out); this.out.connect(c.destination);
    n.start(); this.low.start(); this.out.gain.linearRampToValueAtTime(0.7, c.currentTime + 1.5);
  }
  /** down: 0 at the surface, 1 at the centre. Missing time is silent. */
  set(down: number, silent: boolean) {
    const t = this.ctx.currentTime;
    this.filter.frequency.setTargetAtTime(1100 * Math.pow(0.07, down) + 60, t, 0.4); this.low.frequency.setTargetAtTime(74 - 40 * down, t, 0.6);
    this.lowGain.gain.setTargetAtTime(silent ? 0 : 0.12 + 0.3 * down, t, silent ? 0.5 : 0.8); this.noiseGain.gain.setTargetAtTime(silent ? 0 : 0.5, t, silent ? 0.5 : 0.8);
  }
  stop() { this.out.gain.setTargetAtTime(0, this.ctx.currentTime, 0.2); setTimeout(() => this.ctx.close(), 900); }
}

/** Two soft notes for crossing onto new ground. */
export function chime() {
  const c = new AudioContext(), t = c.currentTime;
  [196, 147].forEach((f, i) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0, t + i * 0.22); g.gain.linearRampToValueAtTime(0.16, t + i * 0.22 + 0.03); g.gain.exponentialRampToValueAtTime(0.0008, t + i * 0.22 + 1.1); o.connect(g).connect(c.destination); o.start(t + i * 0.22); o.stop(t + i * 0.22 + 1.2); });
  setTimeout(() => c.close(), 1800);
}
