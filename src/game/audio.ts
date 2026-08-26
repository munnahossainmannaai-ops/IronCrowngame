// ---------- Ironcrown: procedural WebAudio SFX ----------

type OscType = OscillatorType;

class Sfx {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  muted = false;

  /** Must be called from a user gesture. */
  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.26;
        this.master.connect(this.ctx.destination);
        const len = this.ctx.sampleRate * 1;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === "suspended") void this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.26;
  }

  private tone(freq: number, dur: number, type: OscType, vol: number, slideTo?: number, delay = 0) {
    if (!this.ctx || !this.master || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  private noise(dur: number, vol: number, filterFreq: number, q = 1, delay = 0, type: BiquadFilterType = "bandpass") {
    if (!this.ctx || !this.master || !this.noiseBuf || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = filterFreq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f).connect(g).connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.05);
  }

  click() { this.tone(660, 0.06, "square", 0.12, 880); }
  error() { this.tone(140, 0.16, "sawtooth", 0.16, 90); }
  select() { this.tone(520, 0.05, "triangle", 0.1, 700); }
  chop() { this.noise(0.09, 0.5, 1400, 2); this.tone(170, 0.08, "triangle", 0.2, 90); }
  mine() { this.noise(0.06, 0.4, 3200, 3); this.tone(900, 0.09, "square", 0.08, 500); }
  farmTick() { this.noise(0.05, 0.12, 900, 1); }
  hammer() { this.tone(220, 0.07, "square", 0.14, 160); this.noise(0.05, 0.2, 2000, 2, 0.02); }
  place() { this.tone(120, 0.18, "sine", 0.3, 70); this.noise(0.12, 0.25, 500, 1); }
  train() { this.tone(196, 0.12, "square", 0.14); this.tone(294, 0.12, "square", 0.12, undefined, 0.1); }
  unitDone() { this.tone(392, 0.1, "triangle", 0.16); this.tone(523, 0.14, "triangle", 0.14, undefined, 0.08); }
  arrow() { this.noise(0.12, 0.22, 4200, 1.5, 0, "highpass"); }
  hit() { this.noise(0.07, 0.35, 700, 1.5); this.tone(140, 0.07, "triangle", 0.18, 80); }
  death() { this.tone(180, 0.25, "sawtooth", 0.14, 55); this.noise(0.2, 0.2, 400, 1); }
  cleave() { this.tone(340, 0.2, "sawtooth", 0.26, 70); this.tone(90, 0.16, "square", 0.2, 50, 0.02); this.noise(0.18, 0.3, 900, 1); }
  heal() { this.tone(520, 0.22, "sine", 0.14, 780); this.tone(660, 0.2, "sine", 0.11, 990, 0.09); }
  forge() { this.tone(240, 0.14, "square", 0.14, 180); this.noise(0.1, 0.22, 2600, 2, 0.03); }
  ageUp() { this.tone(300, 0.4, "triangle", 0.18, 600); this.tone(450, 0.4, "triangle", 0.15, 900, 0.14); this.tone(600, 0.55, "triangle", 0.14, 1200, 0.28); this.noise(0.5, 0.08, 3000, 0.6, 0, "highpass"); }
  coin() { this.tone(1180, 0.07, "square", 0.09); this.tone(1560, 0.09, "square", 0.07, undefined, 0.05); }
  deposit() { this.tone(880, 0.06, "square", 0.08); this.tone(1174, 0.08, "square", 0.07, undefined, 0.05); }
  horn() {
    this.tone(146, 0.7, "sawtooth", 0.22, 130);
    this.tone(220, 0.7, "sawtooth", 0.16, 196);
    this.tone(146, 0.9, "sawtooth", 0.22, 110, 0.55);
  }
  hornGood() {
    this.tone(220, 0.3, "sawtooth", 0.16);
    this.tone(277, 0.3, "sawtooth", 0.14, undefined, 0.16);
    this.tone(330, 0.5, "sawtooth", 0.16, undefined, 0.32);
  }
  cry() {
    this.tone(196, 0.5, "sawtooth", 0.2, 392);
    this.tone(294, 0.5, "sawtooth", 0.16, 587, 0.05);
    this.noise(0.5, 0.12, 1200, 0.7, 0, "highpass");
  }
  levelUp() {
    const notes = [392, 494, 587, 784];
    notes.forEach((n, i) => this.tone(n, 0.16, "triangle", 0.18, undefined, i * 0.09));
    this.tone(784, 0.4, "triangle", 0.14, undefined, 0.4);
  }
  victory() {
    const notes = [262, 330, 392, 523, 659, 784];
    notes.forEach((n, i) => this.tone(n, 0.28, "triangle", 0.18, undefined, i * 0.14));
    this.tone(1046, 0.7, "triangle", 0.15, undefined, 0.85);
  }
  defeat() {
    const notes = [330, 262, 208, 156, 110];
    notes.forEach((n, i) => this.tone(n, 0.4, "sawtooth", 0.14, n * 0.92, i * 0.22));
  }

  // ---------- ambient soundtrack ----------
  private droneNodes: OscillatorNode[] = [];
  private musicTimer: number | null = null;
  private mStep = 0;

  startMusic() {
    this.ensure();
    if (!this.ctx || !this.master || this.musicTimer !== null) return;
    const lp = this.ctx.createBiquadFilter();
    lp.type = "lowpass"; lp.frequency.value = 250;
    const dg = this.ctx.createGain(); dg.gain.value = 0.17;
    lp.connect(dg); dg.connect(this.master);
    const layers: [number, number][] = [[55, -5], [82.41, 4], [110, -2]];
    for (const [f, det] of layers) {
      const o = this.ctx.createOscillator();
      o.type = "sawtooth"; o.frequency.value = f; o.detune.value = det;
      o.connect(lp); o.start();
      this.droneNodes.push(o);
    }
    this.mStep = 0;
    this.musicTimer = window.setInterval(() => this.musicTick(), 400);
  }

  private musicTick() {
    if (!this.ctx || !this.master) return;
    this.mStep++;
    const scale = [220, 261.6, 293.7, 329.6, 392, 440];
    if (this.mStep % 4 === 0) {
      const n = scale[Math.floor(Math.random() * scale.length)] * (Math.random() < 0.28 ? 2 : 1);
      this.tone(n, 1.5, "triangle", 0.05, n * 0.994);
    }
    if (this.mStep % 12 === 0) this.tone(164.8, 1.1, "triangle", 0.035, 164.2);
    if (this.mStep % 40 === 0) this.tone(146.8, 2.2, "sawtooth", 0.028, 131);
  }

  stopMusic() {
    if (this.musicTimer !== null) { clearInterval(this.musicTimer); this.musicTimer = null; }
    for (const o of this.droneNodes) { try { o.stop(); } catch { /* noop */ } }
    this.droneNodes = [];
  }
}

export const sfx = new Sfx();
