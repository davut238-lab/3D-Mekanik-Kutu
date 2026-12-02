/**
 * Procedural Web Audio API synthesizer for Kinetic Vault.
 * Synthesizes heavy metallic clunks, mechanical gear whirring, wooden latches,
 * glass melting/shattering, magnetic hums, and unfolding harmonic chords.
 */
export class VaultAudio {
  private ctx: AudioContext | null = null;
  private noiseBuf: AudioBuffer | null = null;
  public muted = false;

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.ctx && !this.noiseBuf) {
      const len = Math.floor(this.ctx.sampleRate * 1.4);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    return this.ctx;
  }

  /** Crisp brass latch click when selecting a plate */
  public playSelect(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(680, now);
    osc.frequency.exponentialRampToValueAtTime(1120, now + 0.045);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.1, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  /** Heavy metallic brass plate clunk + socket lock snap when swapping two plates */
  public playPlateSwap(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Metallic slide scrape
    if (this.noiseBuf) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(1850, now);
      bp.frequency.exponentialRampToValueAtTime(720, now + 0.16);
      bp.Q.value = 4.2;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.12, now + 0.03);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      n.connect(bp).connect(ng).connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.2);
    }

    // Heavy brass lock clunk
    const clunk = ctx.createOscillator();
    const cg = ctx.createGain();
    clunk.type = 'sine';
    clunk.frequency.setValueAtTime(195, now + 0.14);
    clunk.frequency.exponentialRampToValueAtTime(62, now + 0.28);
    cg.gain.setValueAtTime(0.001, now + 0.14);
    cg.gain.linearRampToValueAtTime(0.24, now + 0.155);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
    clunk.connect(cg).connect(ctx.destination);
    clunk.start(now + 0.14);
    clunk.stop(now + 0.33);

    // High brass ring ping
    const ping = ctx.createOscillator();
    const pg = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(1318.5, now + 0.155);
    pg.gain.setValueAtTime(0.001, now + 0.155);
    pg.gain.linearRampToValueAtTime(0.06, now + 0.165);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    ping.connect(pg).connect(ctx.destination);
    ping.start(now + 0.155);
    ping.stop(now + 0.44);
  }

  /** Mahogany panel slide + latch release on the Back Face */
  public playWoodSlide(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Initial brass latch snap
    const click = ctx.createOscillator();
    const cg = ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(420, now);
    click.frequency.exponentialRampToValueAtTime(180, now + 0.04);
    cg.gain.setValueAtTime(0.001, now);
    cg.gain.linearRampToValueAtTime(0.07, now + 0.005);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    click.connect(cg).connect(ctx.destination);
    click.start(now);
    click.stop(now + 0.05);

    // Wood-on-wood friction glide
    if (this.noiseBuf) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now + 0.03);
      bp.frequency.linearRampToValueAtTime(280, now + 0.38);
      bp.Q.value = 2.0;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now + 0.03);
      ng.gain.linearRampToValueAtTime(0.16, now + 0.09);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      n.connect(bp).connect(ng).connect(ctx.destination);
      n.start(now + 0.03);
      n.stop(now + 0.44);
    }
  }

  /** Glass dome liquefying into shimmering droplets */
  public playGlassMelt(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const drops = [980, 740, 1180, 620, 890, 520];
    drops.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.065;
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.55, t + 0.19);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.065, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  /** Shadow bridge crystallizing into solid matter */
  public playShadowSolidify(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const notes = [146.83, 220, 293.66, 440];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.05;
      osc.frequency.setValueAtTime(freq * 0.9, t);
      osc.frequency.exponentialRampToValueAtTime(freq, t + 0.24);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.075, t + 0.06);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.68);
    });
  }

  /** Mechanical gear whirring + rhythmic brass ratchet clicks */
  public playGearWhir(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Electric-magnetic hum ramp
    const hum = ctx.createOscillator();
    const hg = ctx.createGain();
    hum.type = 'sawtooth';
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(320, now);
    lp.frequency.linearRampToValueAtTime(680, now + 0.9);
    hum.frequency.setValueAtTime(88, now);
    hum.frequency.linearRampToValueAtTime(142, now + 0.9);
    hg.gain.setValueAtTime(0.001, now);
    hg.gain.linearRampToValueAtTime(0.09, now + 0.15);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    hum.connect(lp).connect(hg).connect(ctx.destination);
    hum.start(now);
    hum.stop(now + 1.3);

    // Rapid toothed gear clicks
    for (let i = 0; i < 12; i++) {
      const t = now + i * 0.085;
      const tick = ctx.createOscillator();
      const tg = ctx.createGain();
      tick.type = 'triangle';
      tick.frequency.setValueAtTime(760 + (i % 2) * 140, t);
      tick.frequency.exponentialRampToValueAtTime(240, t + 0.03);
      tg.gain.setValueAtTime(0.001, t);
      tg.gain.linearRampToValueAtTime(0.065, t + 0.005);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      tick.connect(tg).connect(ctx.destination);
      tick.start(t);
      tick.stop(t + 0.045);
    }
  }

  /** Heavy compartment unlock mechanism (bolts sliding + mechanical rumble) */
  public playCompartmentOpen(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Deep brass bolt thud
    const bolt = ctx.createOscillator();
    const bg = ctx.createGain();
    bolt.type = 'sine';
    bolt.frequency.setValueAtTime(140, now);
    bolt.frequency.exponentialRampToValueAtTime(42, now + 0.34);
    bg.gain.setValueAtTime(0.001, now);
    bg.gain.linearRampToValueAtTime(0.26, now + 0.02);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    bolt.connect(bg).connect(ctx.destination);
    bolt.start(now);
    bolt.stop(now + 0.4);

    // Mechanical gear slide noise
    if (this.noiseBuf) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(580, now + 0.08);
      bp.frequency.exponentialRampToValueAtTime(210, now + 0.72);
      bp.Q.value = 1.8;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now + 0.08);
      ng.gain.linearRampToValueAtTime(0.18, now + 0.2);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
      n.connect(bp).connect(ng).connect(ctx.destination);
      n.start(now + 0.08);
      n.stop(now + 0.78);
    }

    // Cyan rune harmonic confirmation
    [440, 659.25].forEach((f, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      const t = now + 0.26 + idx * 0.09;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.55);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.58);
    });
  }

  /** Heavy Steel Block shattering the Cracked Glass Floor */
  public playGlassShatter(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Steel impact boom
    const boom = ctx.createOscillator();
    const bg = ctx.createGain();
    boom.type = 'sawtooth';
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 280;
    boom.frequency.setValueAtTime(110, now);
    boom.frequency.exponentialRampToValueAtTime(32, now + 0.42);
    bg.gain.setValueAtTime(0.001, now);
    bg.gain.linearRampToValueAtTime(0.28, now + 0.015);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.46);
    boom.connect(lp).connect(bg).connect(ctx.destination);
    boom.start(now);
    boom.stop(now + 0.48);

    // High crystalline glass shards burst
    if (this.noiseBuf) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2200;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.22, now + 0.015);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      n.connect(hp).connect(ng).connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.45);
    }

    const shards = [2450, 3120, 1890, 2760, 3580];
    shards.forEach((f, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      const t = now + idx * 0.032;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.05, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.16);
    });
  }

  /** Magnetic levitation + grand mechanical vault unfolding chord */
  public playVaultComplete(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Ascending magnetic levitation shimmer
    const sweep = ctx.createOscillator();
    const sg = ctx.createGain();
    sweep.type = 'sine';
    sweep.frequency.setValueAtTime(220, now);
    sweep.frequency.exponentialRampToValueAtTime(880, now + 0.65);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.09, now + 0.12);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    sweep.connect(sg).connect(ctx.destination);
    sweep.start(now);
    sweep.stop(now + 0.75);

    // Grand unfolding resonant brass & crystal chord (C#m9 / E Maj9 mystery resolve)
    const notes = [261.63, 329.63, 392.0, 493.88, 587.33, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g = ctx.createGain();
      o1.type = 'sine';
      o2.type = 'triangle';
      const t = now + 0.42 + i * 0.085;
      o1.frequency.setValueAtTime(freq, t);
      o2.frequency.setValueAtTime(freq * 1.5, t);

      const g2 = ctx.createGain();
      g2.gain.value = 0.16;

      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.085, t + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, t + 2.1);

      o1.connect(g);
      o2.connect(g2).connect(g);
      g.connect(ctx.destination);
      o1.start(t);
      o2.start(t);
      o1.stop(t + 2.15);
      o2.stop(t + 2.15);
    });
  }
}
