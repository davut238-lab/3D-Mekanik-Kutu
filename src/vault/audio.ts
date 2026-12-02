/**
 * Procedural Web Audio API synthesizer for all 3 Kinetic Vault chapters.
 * Zero external files — synthesizes brass clunks, gears, wood latches,
 * glass melts/shatters, ice steam hiss, reverse-time rewinds, freeze snaps,
 * mirror ratchets, neon-violet laser hums, and grand unfolding chords.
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
      const len = Math.floor(this.ctx.sampleRate * 1.5);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.noiseBuf = buf;
    }
    return this.ctx;
  }

  public playSelect(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(1080, now + 0.045);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.095, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.085);
  }

  /** Soft crystalline brass-lens chime when Hint Lens highlights the next target */
  public playHintLens(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880, 1174.66].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.055, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.45);
    });
  }

  public playPlateSwap(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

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
      ng.gain.linearRampToValueAtTime(0.11, now + 0.03);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      n.connect(bp).connect(ng).connect(ctx.destination);
      n.start(now);
      n.stop(now + 0.2);
    }

    const clunk = ctx.createOscillator();
    const cg = ctx.createGain();
    clunk.type = 'sine';
    clunk.frequency.setValueAtTime(195, now + 0.14);
    clunk.frequency.exponentialRampToValueAtTime(60, now + 0.28);
    cg.gain.setValueAtTime(0.001, now + 0.14);
    cg.gain.linearRampToValueAtTime(0.24, now + 0.155);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.31);
    clunk.connect(cg).connect(ctx.destination);
    clunk.start(now + 0.14);
    clunk.stop(now + 0.33);

    const ping = ctx.createOscillator();
    const pg = ctx.createGain();
    ping.type = 'sine';
    ping.frequency.setValueAtTime(1318.5, now + 0.155);
    pg.gain.setValueAtTime(0.001, now + 0.155);
    pg.gain.linearRampToValueAtTime(0.055, now + 0.165);
    pg.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    ping.connect(pg).connect(ctx.destination);
    ping.start(now + 0.155);
    ping.stop(now + 0.44);
  }

  public playWoodSlide(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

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

    if (this.noiseBuf) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(420, now + 0.03);
      bp.frequency.linearRampToValueAtTime(270, now + 0.38);
      bp.Q.value = 2.0;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now + 0.03);
      ng.gain.linearRampToValueAtTime(0.15, now + 0.09);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      n.connect(bp).connect(ng).connect(ctx.destination);
      n.start(now + 0.03);
      n.stop(now + 0.44);
    }
  }

  public playGlassMelt(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [980, 740, 1180, 620, 890, 520].forEach((f, idx) => {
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

  /** Vault 2: Torch melting solid ice block (steam hiss + cracking ice) */
  public playIceMeltHiss(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (this.noiseBuf) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'bandpass';
      hp.frequency.setValueAtTime(3400, now);
      hp.frequency.exponentialRampToValueAtTime(1600, now + 0.95);
      hp.Q.value = 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.18, now + 0.08);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 1.0);
      n.connect(hp).connect(ng).connect(ctx.destination);
      n.start(now);
      n.stop(now + 1.05);
    }

    [1920, 2480, 1450].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      const t = now + i * 0.14;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.12);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.06, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.16);
    });
  }

  /** Vault 2: Reverse-time rewind swirl + wooden gear snapping back together */
  public playTimeRewind(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const sweep = ctx.createOscillator();
    const sg = ctx.createGain();
    sweep.type = 'triangle';
    sweep.frequency.setValueAtTime(180, now);
    sweep.frequency.exponentialRampToValueAtTime(920, now + 0.85);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.12, now + 0.7);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
    sweep.connect(sg).connect(ctx.destination);
    sweep.start(now);
    sweep.stop(now + 0.95);

    for (let i = 0; i < 8; i++) {
      const t = now + i * 0.09;
      const tick = ctx.createOscillator();
      const tg = ctx.createGain();
      tick.type = 'sine';
      tick.frequency.setValueAtTime(340 + i * 85, t);
      tg.gain.setValueAtTime(0.001, t);
      tg.gain.linearRampToValueAtTime(0.065, t + 0.01);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
      tick.connect(tg).connect(ctx.destination);
      tick.start(t);
      tick.stop(t + 0.07);
    }
  }

  /** Vault 2: Freezing inner lock pin snapping cleanly */
  public playFreezeSnap(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    [1760, 2349.3, 3136].forEach((f, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      const t = now + idx * 0.055;
      o.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.07, t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.28);
    });

    const snap = ctx.createOscillator();
    const sg = ctx.createGain();
    snap.type = 'sawtooth';
    snap.frequency.setValueAtTime(520, now + 0.22);
    snap.frequency.exponentialRampToValueAtTime(95, now + 0.34);
    sg.gain.setValueAtTime(0.001, now + 0.22);
    sg.gain.linearRampToValueAtTime(0.18, now + 0.23);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    snap.connect(sg).connect(ctx.destination);
    snap.start(now + 0.22);
    snap.stop(now + 0.38);
  }

  /** Vault 3: Precision optical mirror ratchet click */
  public playMirrorClick(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [880, 1320].forEach((f, idx) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      const t = now + idx * 0.035;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 0.72, t + 0.05);
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.1, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 0.08);
    });
  }

  /** Vault 3: Neon-violet laser beam lock & solid-light hum */
  public playLaserHum(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    [220, 440, 659.25].forEach((f, i) => {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = i === 0 ? 'sawtooth' : 'sine';
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(900, now);
      lp.frequency.exponentialRampToValueAtTime(2400, now + 0.35);
      o.frequency.setValueAtTime(f * 0.92, now);
      o.frequency.exponentialRampToValueAtTime(f, now + 0.22);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.05 : 0.07, now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
      o.connect(lp).connect(g).connect(ctx.destination);
      o.start(now);
      o.stop(now + 0.78);
    });
  }

  public playShadowSolidify(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    [146.83, 220, 293.66, 440].forEach((freq, i) => {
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

  public playGearWhir(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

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
    hg.gain.linearRampToValueAtTime(0.085, now + 0.15);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 1.25);
    hum.connect(lp).connect(hg).connect(ctx.destination);
    hum.start(now);
    hum.stop(now + 1.3);

    for (let i = 0; i < 12; i++) {
      const t = now + i * 0.085;
      const tick = ctx.createOscillator();
      const tg = ctx.createGain();
      tick.type = 'triangle';
      tick.frequency.setValueAtTime(760 + (i % 2) * 140, t);
      tick.frequency.exponentialRampToValueAtTime(240, t + 0.03);
      tg.gain.setValueAtTime(0.001, t);
      tg.gain.linearRampToValueAtTime(0.06, t + 0.005);
      tg.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
      tick.connect(tg).connect(ctx.destination);
      tick.start(t);
      tick.stop(t + 0.045);
    }
  }

  public playCompartmentOpen(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const bolt = ctx.createOscillator();
    const bg = ctx.createGain();
    bolt.type = 'sine';
    bolt.frequency.setValueAtTime(140, now);
    bolt.frequency.exponentialRampToValueAtTime(42, now + 0.34);
    bg.gain.setValueAtTime(0.001, now);
    bg.gain.linearRampToValueAtTime(0.25, now + 0.02);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.38);
    bolt.connect(bg).connect(ctx.destination);
    bolt.start(now);
    bolt.stop(now + 0.4);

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
      ng.gain.linearRampToValueAtTime(0.17, now + 0.2);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.76);
      n.connect(bp).connect(ng).connect(ctx.destination);
      n.start(now + 0.08);
      n.stop(now + 0.78);
    }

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

  public playGlassShatter(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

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

    [2450, 3120, 1890, 2760, 3580].forEach((f, idx) => {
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

  public playVaultComplete(): void {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;

    const sweep = ctx.createOscillator();
    const sg = ctx.createGain();
    sweep.type = 'sine';
    sweep.frequency.setValueAtTime(220, now);
    sweep.frequency.exponentialRampToValueAtTime(880, now + 0.65);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.085, now + 0.12);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    sweep.connect(sg).connect(ctx.destination);
    sweep.start(now);
    sweep.stop(now + 0.75);

    [261.63, 329.63, 392.0, 493.88, 587.33, 783.99, 1046.5].forEach((freq, i) => {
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
