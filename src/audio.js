const NAMES = ['hit0','hit1','hit2','heavy0','heavy1','heavy2','block0','block1','whoosh0','whoosh1','whoosh2','grunt0','grunt1','grunt2','cheer0','cheer1','fall','bell','heart','crowdloop','humloop'];
export class Sound {
  constructor() { this.b = {}; this.vol = 0.8; }
  async load() {
    this.ctx = new AudioContext(); const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = this.vol; const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = 0.002; this.master.connect(lim).connect(c.destination);
    this.muffle = c.createBiquadFilter(); this.muffle.type = 'lowpass'; this.muffle.frequency.value = 20000; this.muffle.connect(this.master);
    const ir = c.createBuffer(2, c.sampleRate * 1.5, c.sampleRate);                    // small concrete room
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < d.length; i++) { const t = i / c.sampleRate; y += ((Math.random() * 2 - 1) - y) * (0.75 - t * 0.35); d[i] = y * Math.exp(-t / 0.26); } }
    this.rev = c.createConvolver(); this.rev.buffer = ir; const rg = c.createGain(); rg.gain.value = 0.5; this.rev.connect(rg).connect(this.muffle);
    this.amb = c.createGain(); this.amb.gain.value = 0; this.amb.connect(this.muffle);
    await Promise.all(NAMES.map(async n => { this.b[n] = await c.decodeAudioData(await (await fetch(`/sfx/${n}.m4a`)).arrayBuffer()); }));
  }
  async start() { await this.ctx.resume(); if (this.on) return; this.on = true; this.loop('humloop', 0.18); this.crowd = this.loop('crowdloop', 0.5); this.amb.gain.linearRampToValueAtTime(1, this.ctx.currentTime + 2); }
  loop(n, g) { const s = this.ctx.createBufferSource(), G = this.ctx.createGain(); s.buffer = this.b[n]; s.loop = true; s.loopStart = 0.06; s.loopEnd = s.buffer.duration - 0.06; G.gain.value = g; s.connect(G).connect(this.amb); s.start(); return G; }
  play(n, { gain = 1, pan = 0, rate = 1, wet = 0.35, vary = 0.07 } = {}) {
    if (!this.on) return; const k = { hit: 3, heavy: 3, block: 2, whoosh: 3, grunt: 3, cheer: 2 }[n]; if (k) { let i = Math.random() * k | 0; if (i === this['_' + n]) i = (i + 1) % k; this['_' + n] = i; n += i; }
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), w = c.createGain(); s.buffer = this.b[n]; s.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * vary); g.gain.value = gain; p.pan.value = pan; w.gain.value = wet;
    s.connect(g).connect(p); p.connect(this.muffle); p.connect(w).connect(this.rev); s.start();
  }
  excite(x) { if (this.crowd) { const t = this.ctx.currentTime; this.crowd.gain.cancelScheduledValues(t); this.crowd.gain.setTargetAtTime(0.5 + x * 0.7, t, 0.08); this.crowd.gain.setTargetAtTime(0.5, t + 0.9, 1.1); } }
  daze(x) { if (this.ctx) this.muffle.frequency.setTargetAtTime(20000 * Math.pow(0.02, x), this.ctx.currentTime, 0.05); }
  volume(v) { this.vol = v; if (this.master) this.master.gain.value = v; }
}
