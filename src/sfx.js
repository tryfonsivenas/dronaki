// Small sound effects made with the Web Audio API (no sound files needed).
export class Sfx {
  constructor() { this.on = false; this.ctx = null; }

  enable(on) {
    this.on = on;
    if (on && !this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
        o.type = 'sawtooth'; o.frequency.value = 120; f.type = 'lowpass'; f.frequency.value = 900; g.gain.value = 0;
        o.connect(f).connect(g).connect(this.ctx.destination); o.start();
        this.hum = { o, g };
      } catch { this.ctx = null; }
    }
    if (this.ctx) { if (on) this.ctx.resume(); else this.hum.g.gain.value = 0; }
  }

  // propeller hum: pitch follows the mean rotor speed, volume the number of flying drones
  motors(meanRpm, flying) {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.hum.o.frequency.setTargetAtTime(60 + meanRpm / 90, t, 0.1);
    this.hum.g.gain.setTargetAtTime(flying ? Math.min(0.06, 0.025 * Math.sqrt(flying)) : 0, t, 0.15);
  }

  tone(freq, dur, type = 'sine', vol = 0.15, when = 0) {
    if (!this.on || !this.ctx) return;
    const t = this.ctx.currentTime + when;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur);
  }

  noise(dur, vol, cutoff) {
    if (!this.on || !this.ctx) return;
    const n = Math.floor(this.ctx.sampleRate * dur), buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2);
    const s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = buf; f.type = 'lowpass'; f.frequency.value = cutoff; g.gain.value = vol;
    s.connect(f).connect(g).connect(this.ctx.destination); s.start();
  }

  ring() { this.tone(880, 0.15, 'triangle'); this.tone(1320, 0.25, 'triangle', 0.15, 0.12); }
  win() { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.15, i * 0.13)); }
  crash() { this.noise(0.5, 0.5, 600); this.tone(90, 0.4, 'square', 0.12); }
  warn() { this.tone(440, 0.15, 'square', 0.08); this.tone(330, 0.2, 'square', 0.08, 0.18); }
  thunder() { this.noise(2.2, 0.6, 250); }
}
