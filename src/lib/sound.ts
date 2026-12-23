export type SoundName =
  | 'tap'
  | 'open'
  | 'close'
  | 'win'
  | 'pay'
  | 'buy'
  | 'login'
  | 'copy'
  | 'send'
  | 'lock'
  | 'theme';

let ctx: AudioContext | null = null;
let masterBus: GainNode | null = null;
let noiseBuffer: AudioBuffer | null = null;

function isSfxEnabled(): boolean {
  try {
    return localStorage.getItem('sm-sfx') !== '0';
  } catch {
    return true;
  }
}

export function setSfxEnabled(enabled: boolean): void {
  try {
    localStorage.setItem('sm-sfx', enabled ? '1' : '0');
  } catch {
    // ignore
  }
}

export function getSfxEnabled(): boolean {
  return isSfxEnabled();
}

function getEngine(): { ac: AudioContext; out: AudioNode } | null {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!ctx) {
      ctx = new AudioCtx();
      // Warm master chain: low-pass filter softens harsh highs + compressor prevents clipping
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 4600;
      filter.Q.value = 0.6;

      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.004;
      comp.release.value = 0.15;

      const master = ctx.createGain();
      master.gain.value = 0.82;

      master.connect(filter);
      filter.connect(comp);
      comp.connect(ctx.destination);
      masterBus = master;
    }

    if (ctx.state === 'suspended') {
      void ctx.resume();
    }

    return masterBus ? { ac: ctx, out: masterBus } : null;
  } catch {
    return null;
  }
}

/**
 * Acoustic kalimba / celesta bell note:
 * pure sine fundamental + gentle 2nd harmonic shimmer + warm exponential decay.
 */
function bellNote(
  ac: AudioContext,
  out: AudioNode,
  freq: number,
  delay: number,
  len: number,
  vol: number,
  overtoneMix = 0.22,
) {
  const t = ac.currentTime + delay;

  const osc1 = ac.createOscillator();
  const gain1 = ac.createGain();
  osc1.type = 'sine';
  osc1.frequency.setValueAtTime(freq, t);

  gain1.gain.setValueAtTime(0.0001, t);
  gain1.gain.linearRampToValueAtTime(vol, t + 0.008);
  gain1.gain.exponentialRampToValueAtTime(0.0001, t + len);

  osc1.connect(gain1).connect(out);
  osc1.start(t);
  osc1.stop(t + len + 0.03);

  if (overtoneMix > 0 && freq * 2 < 8500) {
    const osc2 = ac.createOscillator();
    const gain2 = ac.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(freq * 2, t);

    gain2.gain.setValueAtTime(0.0001, t);
    gain2.gain.linearRampToValueAtTime(vol * overtoneMix, t + 0.005);
    gain2.gain.exponentialRampToValueAtTime(0.0001, t + len * 0.55);

    osc2.connect(gain2).connect(out);
    osc2.start(t);
    osc2.stop(t + len * 0.6 + 0.02);
  }
}

/**
 * Silky pitch-glided tone for tactile transitions & pops.
 */
function glideTone(
  ac: AudioContext,
  out: AudioNode,
  fromFreq: number,
  toFreq: number,
  delay: number,
  len: number,
  vol: number,
  type: OscillatorType = 'sine',
) {
  const t = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(fromFreq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, toFreq), t + len);

  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(vol, t + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);

  osc.connect(gain).connect(out);
  osc.start(t);
  osc.stop(t + len + 0.03);
}

/**
 * Whisper-soft filtered air brush for organic UI motion.
 */
function airWhoosh(
  ac: AudioContext,
  out: AudioNode,
  fromCut: number,
  toCut: number,
  delay: number,
  len: number,
  vol: number,
) {
  if (!noiseBuffer) {
    const length = Math.floor(ac.sampleRate * 0.45);
    noiseBuffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
  }

  const t = ac.currentTime + delay;
  const src = ac.createBufferSource();
  src.buffer = noiseBuffer;

  const bp = ac.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(fromCut, t);
  bp.frequency.exponentialRampToValueAtTime(Math.max(120, toCut), t + len);

  const gain = ac.createGain();
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.linearRampToValueAtTime(vol, t + len * 0.25);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);

  src.connect(bp).connect(gain).connect(out);
  src.start(t);
  src.stop(t + len + 0.02);
}

function chimeSeq(
  ac: AudioContext,
  out: AudioNode,
  notes: number[],
  gap: number,
  len: number,
  vol: number,
  overtone = 0.22,
) {
  notes.forEach((f, i) => bellNote(ac, out, f, i * gap, len, vol, overtone));
}

export function playSfx(name: SoundName): void {
  if (!isSfxEnabled()) return;
  const engine = getEngine();
  if (!engine) return;
  const { ac, out } = engine;

  try {
    switch (name) {
      case 'tap':
        // Soft woody kalimba bubble tap
        glideTone(ac, out, 780, 520, 0, 0.055, 0.048, 'sine');
        bellNote(ac, out, 1046.5, 0, 0.045, 0.018, 0);
        break;

      case 'open':
        // Crystal ascending two-note bloom + whisper air
        airWhoosh(ac, out, 700, 2200, 0, 0.14, 0.012);
        bellNote(ac, out, 659.25, 0, 0.14, 0.036, 0.18);
        bellNote(ac, out, 987.77, 0.045, 0.2, 0.04, 0.22);
        break;

      case 'close':
        // Velvety downward marimba settle
        glideTone(ac, out, 659.25, 392.0, 0, 0.11, 0.038, 'sine');
        bellNote(ac, out, 392.0, 0.035, 0.13, 0.025, 0.1);
        break;

      case 'win':
        // Lush Cmaj9 studio chime (C5 - E5 - G5 - B5 - E6)
        chimeSeq(ac, out, [523.25, 659.25, 783.99, 987.77, 1318.51], 0.072, 0.36, 0.046, 0.24);
        break;

      case 'pay':
        // Premium Apple-Pay style crisp bell resonance (B5 -> E6 + octave halo)
        bellNote(ac, out, 987.77, 0, 0.22, 0.052, 0.2);
        bellNote(ac, out, 1318.51, 0.085, 0.36, 0.058, 0.25);
        bellNote(ac, out, 1975.53, 0.12, 0.3, 0.016, 0);
        break;

      case 'buy':
        // Bright Emaj9 celebratory sparkle
        chimeSeq(ac, out, [659.25, 830.61, 987.77, 1318.51], 0.06, 0.28, 0.045, 0.25);
        break;

      case 'login':
        // Warm welcoming Gmaj9 triad swell
        chimeSeq(ac, out, [392.0, 587.33, 739.99, 987.77], 0.075, 0.32, 0.042, 0.2);
        break;

      case 'copy':
        // Crisp glass water-drop double tick (C6 -> G6)
        bellNote(ac, out, 1046.5, 0, 0.08, 0.038, 0.15);
        bellNote(ac, out, 1567.98, 0.055, 0.12, 0.04, 0.12);
        break;

      case 'send':
        // Smooth upward swoosh + gentle confirmation ding
        airWhoosh(ac, out, 500, 2600, 0, 0.16, 0.015);
        glideTone(ac, out, 440, 1174.66, 0, 0.16, 0.036, 'sine');
        bellNote(ac, out, 1567.98, 0.13, 0.22, 0.032, 0.16);
        break;

      case 'lock':
        // Polite muted wooden marimba double-knock (E4 -> B3), never harsh
        bellNote(ac, out, 329.63, 0, 0.1, 0.042, 0.08);
        bellNote(ac, out, 246.94, 0.085, 0.16, 0.045, 0.06);
        break;

      case 'theme':
        // Ethereal celestial shimmer sweep (D5 - A5 - D6)
        airWhoosh(ac, out, 450, 1900, 0, 0.22, 0.012);
        bellNote(ac, out, 587.33, 0, 0.22, 0.032, 0.15);
        bellNote(ac, out, 880.0, 0.065, 0.28, 0.034, 0.18);
        bellNote(ac, out, 1174.66, 0.13, 0.34, 0.024, 0.1);
        break;
    }
  } catch {
    // ignore WebAudio restrictions
  }
}
