import { midiToHz } from './Compositions';

/**
 * Clean Web Audio acoustic/orchestral instrument synthesis.
 * Routes all voices through a warm filtered stereo hall-delay reverb and a gentle master
 * DynamicsCompressorNode — zero white-noise static hiss or harsh oscillator drones.
 */
export class MusicInstruments {
  private ctx: AudioContext;
  public readonly output: GainNode;
  private compressor: DynamicsCompressorNode;
  private reverbSend: GainNode;
  private delayL: DelayNode;
  private delayR: DelayNode;
  private reverbFilter: BiquadFilterNode;
  private fbL: GainNode;
  private fbR: GainNode;

  constructor(ctx: AudioContext, destination: AudioNode) {
    this.ctx = ctx;

    // Gentle transparent compressor so layered chords & timpani never clip
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 3.2;
    comp.attack.value = 0.015;
    comp.release.value = 0.22;
    comp.connect(destination);
    this.compressor = comp;

    const out = ctx.createGain();
    out.gain.value = 1.0;
    out.connect(comp);
    this.output = out;

    // Lush noise-free stereo hall delay network (gives piano & strings warm acoustic space)
    const revSend = ctx.createGain();
    revSend.gain.value = 0.28;
    this.reverbSend = revSend;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1750;
    lp.Q.value = 0.5;
    this.reverbFilter = lp;

    const dL = ctx.createDelay(1.0);
    dL.delayTime.value = 0.29;
    const dR = ctx.createDelay(1.0);
    dR.delayTime.value = 0.43;
    this.delayL = dL;
    this.delayR = dR;

    const fbL = ctx.createGain();
    fbL.gain.value = 0.36;
    const fbR = ctx.createGain();
    fbR.gain.value = 0.34;
    this.fbL = fbL;
    this.fbR = fbR;

    const revOut = ctx.createGain();
    revOut.gain.value = 0.52;

    const panL = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const panR = ctx.createStereoPanner ? ctx.createStereoPanner() : null;

    revSend.connect(lp);
    lp.connect(dL);
    lp.connect(dR);

    // Subtle cross-feedback for spacious orchestral tail
    dL.connect(fbL);
    fbL.connect(dR);
    dR.connect(fbR);
    fbR.connect(dL);

    if (panL && panR) {
      panL.pan.value = -0.55;
      panR.pan.value = 0.55;
      dL.connect(panL);
      dR.connect(panR);
      panL.connect(revOut);
      panR.connect(revOut);
    } else {
      dL.connect(revOut);
      dR.connect(revOut);
    }
    revOut.connect(comp);
  }

  /**
   * Warm minimalist concert piano (fundamental + softly damped harmonic partials + velocity filter).
   */
  public playPiano(midi: number, duration: number, velocity = 0.75): void {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freq = midiToHz(midi);
    const dur = Math.max(0.45, Math.min(4.2, duration));
    const peak = Math.max(0.002, 0.14 * Math.max(0, velocity));

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    const startCut = Math.max(260, Math.min(3400, freq * (2.6 + Math.max(0, velocity) * 2.2)));
    filter.frequency.setValueAtTime(startCut, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(240, freq * 1.4), now + dur * 0.85);
    filter.Q.value = 0.4;

    const voiceGain = ctx.createGain();
    voiceGain.gain.setValueAtTime(0.0001, now);
    voiceGain.gain.linearRampToValueAtTime(peak, now + 0.014);
    voiceGain.gain.exponentialRampToValueAtTime(Math.max(0.0005, peak * 0.42), now + Math.min(0.35, dur * 0.25));
    voiceGain.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    // Three gentle partials for rich acoustic piano body (zero buzz)
    const partials: Array<{ mult: number; gain: number; type: OscillatorType; decayMult: number }> = [
      { mult: 1.0, gain: 1.0, type: 'triangle', decayMult: 1.0 },
      { mult: 2.0, gain: 0.28, type: 'sine', decayMult: 0.65 },
      { mult: 3.0, gain: 0.08, type: 'sine', decayMult: 0.42 },
    ];

    filter.connect(voiceGain);
    voiceGain.connect(this.output);
    voiceGain.connect(this.reverbSend);

    for (const p of partials) {
      const osc = ctx.createOscillator();
      osc.type = p.type;
      osc.frequency.setValueAtTime(freq * p.mult, now);
      const pg = ctx.createGain();
      pg.gain.setValueAtTime(p.gain, now);
      pg.gain.exponentialRampToValueAtTime(0.001, now + dur * p.decayMult);
      osc.connect(pg);
      pg.connect(filter);
      osc.start(now);
      osc.stop(now + dur + 0.06);
    }
  }

  /**
   * Warm plucked acoustic harp / lute note.
   */
  public playHarp(midi: number, duration: number, velocity = 0.65): void {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freq = midiToHz(midi);
    const dur = Math.max(0.38, Math.min(2.6, duration));
    const peak = Math.max(0.002, 0.095 * Math.max(0, velocity));

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(240, Math.min(2800, freq * 3.8)), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(220, freq * 1.1), now + dur);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    const osc1 = ctx.createOscillator();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);

    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, now);
    const g2 = ctx.createGain();
    g2.gain.value = 0.18;

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(g);
    g.connect(this.output);
    g.connect(this.reverbSend);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + dur + 0.05);
    osc2.stop(now + dur + 0.05);
  }

  /**
   * Delicate expressive woodwind / flute melody with subtle delayed vibrato.
   */
  public playFlute(midi: number, duration: number, velocity = 0.72): void {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freq = midiToHz(midi);
    const dur = Math.max(0.42, Math.min(3.0, duration));
    const peak = Math.max(0.002, 0.105 * Math.max(0, velocity));

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = Math.max(240, Math.min(2400, freq * 3.2));

    const g = ctx.createGain();
    const attack = Math.min(0.16, dur * 0.28);
    const release = Math.min(0.32, dur * 0.35);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + attack);
    g.gain.setValueAtTime(Math.max(0.001, peak * 0.88), Math.max(now + attack, now + dur - release));
    g.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);

    // Subtle harmonic warmth (quiet triangle octave below-level)
    const harm = ctx.createOscillator();
    harm.type = 'triangle';
    harm.frequency.setValueAtTime(freq, now);
    const hg = ctx.createGain();
    hg.gain.value = 0.18;

    // Gentle delayed vibrato
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 5.1;
    const lfoGain = ctx.createGain();
    lfoGain.gain.setValueAtTime(0.0, now);
    lfoGain.gain.linearRampToValueAtTime(freq * 0.0065, now + Math.min(0.35, dur * 0.45));
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfoGain.connect(harm.frequency);

    osc.connect(filter);
    harm.connect(hg);
    hg.connect(filter);
    filter.connect(g);
    g.connect(this.output);
    g.connect(this.reverbSend);

    osc.start(now);
    harm.start(now);
    lfo.start(now);
    osc.stop(now + dur + 0.06);
    harm.stop(now + dur + 0.06);
    lfo.stop(now + dur + 0.06);
  }

  /**
   * Warm bowed cello / bass voice for grounded harmony & rhythmic ostinatos.
   */
  public playCello(midi: number, duration: number, velocity = 0.72): void {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freq = midiToHz(midi);
    const dur = Math.max(0.28, Math.min(3.6, duration));
    const peak = Math.max(0.002, 0.12 * Math.max(0, velocity));

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(160, Math.min(540, freq * 3.8)), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(120, freq * 1.9), now + dur);
    filter.Q.value = 0.7;

    const g = ctx.createGain();
    const attack = Math.min(0.11, dur * 0.25);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    const oscA = ctx.createOscillator();
    oscA.type = 'sawtooth';
    oscA.frequency.setValueAtTime(freq, now);

    const oscB = ctx.createOscillator();
    oscB.type = 'triangle';
    oscB.frequency.setValueAtTime(freq * 1.0025, now);

    const gA = ctx.createGain();
    gA.gain.value = 0.34;
    const gB = ctx.createGain();
    gB.gain.value = 0.85;

    oscA.connect(gA);
    oscB.connect(gB);
    gA.connect(filter);
    gB.connect(filter);
    filter.connect(g);
    g.connect(this.output);
    g.connect(this.reverbSend);

    oscA.start(now);
    oscB.start(now);
    oscA.stop(now + dur + 0.06);
    oscB.stop(now + dur + 0.06);
  }

  /**
   * Lush bowed orchestral string chord — swells warmly and releases cleanly (NOT an endless drone).
   */
  public playStringsChord(midis: number[], duration: number, velocity = 0.65, cutoff = 720): void {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = Math.max(0.9, Math.min(6.0, duration));
    const perNotePeak = Math.max(0.002, (0.072 * Math.max(0, velocity)) / Math.max(1, Math.sqrt(midis.length)));

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.max(160, cutoff * 0.72), now);
    filter.frequency.linearRampToValueAtTime(Math.max(180, cutoff), now + dur * 0.4);
    filter.frequency.linearRampToValueAtTime(Math.max(140, cutoff * 0.65), now + dur);
    filter.Q.value = 0.45;

    const g = ctx.createGain();
    const attack = Math.min(0.65, dur * 0.3);
    const release = Math.min(1.1, dur * 0.4);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(perNotePeak, now + attack);
    g.gain.setValueAtTime(Math.max(0.001, perNotePeak * 0.82), Math.max(now + attack, now + dur - release));
    g.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    filter.connect(g);
    g.connect(this.output);
    g.connect(this.reverbSend);

    for (let i = 0; i < midis.length; i++) {
      const f = midiToHz(midis[i]);
      // Softly detuned pair creates authentic chorus warmth without harshness
      const o1 = ctx.createOscillator();
      o1.type = 'sawtooth';
      o1.frequency.setValueAtTime(f * (1 - 0.0022), now);
      const o2 = ctx.createOscillator();
      o2.type = 'triangle';
      o2.frequency.setValueAtTime(f * (1 + 0.0026), now);

      const mix1 = ctx.createGain();
      mix1.gain.value = 0.24;
      const mix2 = ctx.createGain();
      mix2.gain.value = 0.72;

      o1.connect(mix1);
      o2.connect(mix2);
      mix1.connect(filter);
      mix2.connect(filter);

      o1.start(now);
      o2.start(now);
      o1.stop(now + dur + 0.08);
      o2.stop(now + dur + 0.08);
    }
  }

  /**
   * Tuned orchestral timpani / kettledrum hit (warm membrane pitch drop, zero static burst).
   */
  public playTimpani(midi: number, velocity = 0.75): void {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freq = midiToHz(midi);
    const dur = 0.92;
    const peak = Math.max(0.002, 0.22 * Math.max(0, velocity));

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq * 1.48, now);
    osc.frequency.exponentialRampToValueAtTime(freq, now + 0.11);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.94, now + dur);

    const body = ctx.createOscillator();
    body.type = 'triangle';
    body.frequency.setValueAtTime(freq * 1.5, now);
    const bodyG = ctx.createGain();
    bodyG.gain.setValueAtTime(0.18, now);
    bodyG.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = Math.max(180, freq * 3.4);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    osc.connect(lp);
    body.connect(bodyG);
    bodyG.connect(lp);
    lp.connect(g);
    g.connect(this.output);
    g.connect(this.reverbSend);

    osc.start(now);
    body.start(now);
    osc.stop(now + dur + 0.05);
    body.stop(now + 0.28);
  }

  /**
   * Subtle acoustic frame drum / bodhran pulse (soft warm low-mid thud).
   */
  public playFrameDrum(intensity = 0.5): void {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = 0.22;
    const peak = 0.14 * Math.max(0.1, Math.min(1, intensity));

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.09);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0002, now + dur);

    osc.connect(g);
    g.connect(this.output);
    osc.start(now);
    osc.stop(now + dur + 0.03);
  }

  public destroy(): void {
    try {
      this.reverbSend.disconnect();
      this.reverbFilter.disconnect();
      this.delayL.disconnect();
      this.delayR.disconnect();
      this.fbL.disconnect();
      this.fbR.disconnect();
      this.output.disconnect();
      this.compressor.disconnect();
    } catch {
      // ignore disconnect errors
    }
  }
}
