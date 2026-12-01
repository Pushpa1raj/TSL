'use client';

type SoundKind = 'bid' | 'outbid' | 'sold' | 'unsold' | 'completed';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) audioCtx = new Ctx();
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq: number, duration: number, type: OscillatorType = 'sine', delay = 0, gainVal = 0.09) {
  const ctx = getCtx();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainVal, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

export function playAuctionSound(kind: SoundKind, muted: boolean) {
  if (muted || typeof window === 'undefined') return;
  try {
    switch (kind) {
      case 'bid':
        playTone(587.33, 0.11, 'triangle', 0, 0.08);
        playTone(880, 0.14, 'sine', 0.06, 0.07);
        break;
      case 'outbid':
        playTone(440, 0.12, 'sawtooth', 0, 0.06);
        playTone(349.23, 0.18, 'triangle', 0.09, 0.07);
        break;
      case 'sold':
        playTone(523.25, 0.14, 'triangle', 0, 0.1);
        playTone(659.25, 0.14, 'triangle', 0.1, 0.1);
        playTone(783.99, 0.28, 'sine', 0.2, 0.11);
        break;
      case 'unsold':
        playTone(311.13, 0.16, 'sine', 0, 0.08);
        playTone(261.63, 0.24, 'sine', 0.12, 0.08);
        break;
      case 'completed':
        playTone(523.25, 0.16, 'sine', 0, 0.09);
        playTone(659.25, 0.16, 'sine', 0.12, 0.09);
        playTone(783.99, 0.16, 'sine', 0.24, 0.09);
        playTone(1046.5, 0.35, 'triangle', 0.36, 0.11);
        break;
    }
  } catch {
    // Ignore autoplay errors before first user gesture
  }
}

export function getSavedMuteState(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem('tsl_auction_muted') === 'true';
}

export function saveMuteState(muted: boolean) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem('tsl_auction_muted', muted ? 'true' : 'false');
  window.dispatchEvent(new Event('tsl-mute-change'));
}

export function subscribeMuteState(onStoreChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener('tsl-mute-change', onStoreChange);
  window.addEventListener('storage', onStoreChange);
  return () => {
    window.removeEventListener('tsl-mute-change', onStoreChange);
    window.removeEventListener('storage', onStoreChange);
  };
}
