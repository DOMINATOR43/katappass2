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

function tone(
  ac: AudioContext,
  fromFreq: number,
  toFreq: number,
  at: number,
  len: number,
  vol: number,
  type: OscillatorType = 'sine',
) {
  const t = ac.currentTime + at;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(fromFreq, t);
  osc.frequency.exponentialRampToValueAtTime(Math.max(20, toFreq), t + len);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + len);
  osc.connect(gain).connect(ac.destination);
  osc.start(t);
  osc.stop(t + len + 0.02);
}

function seq(
  ac: AudioContext,
  notes: number[],
  gap: number,
  len: number,
  vol: number,
  type: OscillatorType = 'sine',
) {
  notes.forEach((f, i) => tone(ac, f, f, i * gap, len, vol, type));
}

export function playSfx(name: SoundName): void {
  if (!isSfxEnabled()) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!ctx) ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume();
    }
    switch (name) {
      case 'tap':
        tone(ctx, 620, 420, 0, 0.06, 0.04);
        break;
      case 'open':
        tone(ctx, 420, 720, 0, 0.12, 0.045);
        break;
      case 'close':
        tone(ctx, 600, 240, 0, 0.12, 0.04);
        break;
      case 'win':
        seq(ctx, [523, 659, 784, 1047], 0.09, 0.22, 0.06);
        break;
      case 'pay':
        seq(ctx, [988, 1319], 0.07, 0.18, 0.055, 'triangle');
        tone(ctx, 2637, 2637, 0.14, 0.25, 0.02);
        break;
      case 'buy':
        seq(ctx, [659, 831, 988, 1319], 0.055, 0.16, 0.045, 'triangle');
        break;
      case 'login':
        seq(ctx, [392, 587, 784], 0.08, 0.2, 0.045);
        break;
      case 'copy':
        seq(ctx, [1200, 1600], 0.06, 0.06, 0.04);
        break;
      case 'send':
        tone(ctx, 300, 1400, 0, 0.22, 0.04, 'triangle');
        tone(ctx, 1568, 1568, 0.18, 0.16, 0.03);
        break;
      case 'lock':
        tone(ctx, 180, 140, 0, 0.07, 0.04, 'square');
        seq(ctx, [880, 1175, 1760], 0.07, 0.2, 0.03);
        break;
      case 'theme':
        tone(ctx, 300, 900, 0, 0.25, 0.035);
        break;
    }
  } catch {
    // ignore WebAudio restrictions
  }
}
