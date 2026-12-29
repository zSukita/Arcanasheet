/**
 * Lightweight Web Audio API sound effects for the virtual tabletop.
 * Zero external audio assets required; respects user mute preference.
 */

const SFX_STORAGE_KEY = 'arcanasheet_sfx_muted';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      sharedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function isSfxMuted(): boolean {
  try {
    return window.localStorage.getItem(SFX_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSfxMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(SFX_STORAGE_KEY, muted ? '1' : '0');
    window.dispatchEvent(new CustomEvent('arcanasheet:sfx-mute', { detail: muted }));
  } catch {
    // Ignore storage errors (private browsing, etc.)
  }
}

/** Short crisp wooden dice rattle (~180ms). */
export function playDiceRollSound(): void {
  if (isSfxMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  const clicks = [0, 0.045, 0.095, 0.14];
  clicks.forEach((offset, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(220 + idx * 45 + Math.random() * 60, now + offset);
    osc.frequency.exponentialRampToValueAtTime(90, now + offset + 0.04);

    gain.gain.setValueAtTime(0.08, now + offset);
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + offset);
    osc.stop(now + offset + 0.05);
  });
}

/** Celebratory golden chord for Nat 20 or ominous low tone for Nat 1. */
export function playCriticalSound(kind: 'nat20' | 'nat1'): void {
  if (isSfxMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  if (kind === 'nat20') {
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.065);
      gain.gain.setValueAtTime(0.001, now + i * 0.065);
      gain.gain.linearRampToValueAtTime(0.09, now + i * 0.065 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.58);
    });
  } else {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(146.83, now); // D3
    osc.frequency.exponentialRampToValueAtTime(73.42, now + 0.45);
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.52);
  }
}

/** Gentle two-note chime when it becomes the player's turn (or timer hits 0). */
export function playTurnAlertSound(): void {
  if (isSfxMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const now = ctx.currentTime;
  [587.33, 880.0].forEach((freq, i) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + i * 0.12);
    gain.gain.setValueAtTime(0.001, now + i * 0.12);
    gain.gain.linearRampToValueAtTime(0.08, now + i * 0.12 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.4);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + i * 0.12);
    osc.stop(now + i * 0.12 + 0.42);
  });
}

// ============================================
// GM Soundboard (12 synthesized Web Audio SFX)
// ============================================

export type SoundboardEffectId =
  | 'door_creak'
  | 'thunder'
  | 'sword_clash'
  | 'heartbeat'
  | 'fire_crackle'
  | 'glass_break'
  | 'footsteps'
  | 'dark_bell'
  | 'tavern_cheer'
  | 'distant_scream'
  | 'arcane_spell'
  | 'gold_coins';

export interface SoundboardEffectMeta {
  id: SoundboardEffectId;
  label: string;
  category: 'Terror' | 'Combate' | 'Ambiente';
}

export const SOUNDBOARD_EFFECTS: readonly SoundboardEffectMeta[] = [
  { id: 'thunder', label: 'Trovão', category: 'Ambiente' },
  { id: 'door_creak', label: 'Porta Rangendo', category: 'Terror' },
  { id: 'dark_bell', label: 'Sino Sombrio', category: 'Terror' },
  { id: 'heartbeat', label: 'Coração Batendo', category: 'Terror' },
  { id: 'distant_scream', label: 'Grito Distante', category: 'Terror' },
  { id: 'footsteps', label: 'Passos', category: 'Terror' },
  { id: 'sword_clash', label: 'Espadas', category: 'Combate' },
  { id: 'arcane_spell', label: 'Magia Arcana', category: 'Combate' },
  { id: 'glass_break', label: 'Vidro Quebrando', category: 'Combate' },
  { id: 'fire_crackle', label: 'Chama / Fogo', category: 'Ambiente' },
  { id: 'tavern_cheer', label: 'Taverna', category: 'Ambiente' },
  { id: 'gold_coins', label: 'Moedas de Ouro', category: 'Ambiente' },
] as const;

function createNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const length = Math.max(1, Math.floor(ctx.sampleRate * durationSec));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

export function playSoundboardEffect(id: SoundboardEffectId): void {
  if (isSfxMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  switch (id) {
    case 'thunder': {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 1.4);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, now);
      filter.frequency.exponentialRampToValueAtTime(60, now + 1.3);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.22, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);
      src.stop(now + 1.45);
      break;
    }
    case 'door_creak': {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(420, now);
      filter.Q.setValueAtTime(6, now);
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.linearRampToValueAtTime(235, now + 0.35);
      osc.frequency.linearRampToValueAtTime(140, now + 0.8);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.09, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.85);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.9);
      break;
    }
    case 'dark_bell': {
      [220, 261.63, 415.3].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.1 / (i + 1), now);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.8 - i * 0.2);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.9);
      });
      break;
    }
    case 'heartbeat': {
      [0, 0.22, 0.72, 0.94].forEach((offset, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(idx % 2 === 0 ? 78 : 64, now + offset);
        osc.frequency.exponentialRampToValueAtTime(34, now + offset + 0.16);
        gain.gain.setValueAtTime(0.18, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.2);
      });
      break;
    }
    case 'distant_scream': {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, now);
      osc.frequency.setValueAtTime(920, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.75);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);
      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.85);
      break;
    }
    case 'footsteps': {
      [0, 0.34, 0.68, 1.02].forEach((offset) => {
        const src = ctx.createBufferSource();
        src.buffer = createNoiseBuffer(ctx, 0.08);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(340, now + offset);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.14, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
        src.connect(filter).connect(gain).connect(ctx.destination);
        src.start(now + offset);
        src.stop(now + offset + 0.09);
      });
      break;
    }
    case 'sword_clash': {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 0.28);
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2200, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.13, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.3);

      const ring = ctx.createOscillator();
      const ringGain = ctx.createGain();
      ring.type = 'triangle';
      ring.frequency.setValueAtTime(1680, now);
      ring.frequency.exponentialRampToValueAtTime(1120, now + 0.35);
      ringGain.gain.setValueAtTime(0.09, now);
      ringGain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
      ring.connect(ringGain).connect(ctx.destination);
      ring.start(now);
      ring.stop(now + 0.38);
      break;
    }
    case 'arcane_spell': {
      [392, 523.25, 659.25, 987.77, 1318.5].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.05);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.15, now + i * 0.05 + 0.35);
        gain.gain.setValueAtTime(0.001, now + i * 0.05);
        gain.gain.linearRampToValueAtTime(0.06, now + i * 0.05 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.05 + 0.45);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.05);
        osc.stop(now + i * 0.05 + 0.48);
      });
      break;
    }
    case 'glass_break': {
      [0, 0.03, 0.08, 0.14].forEach((offset, i) => {
        const src = ctx.createBufferSource();
        src.buffer = createNoiseBuffer(ctx, 0.18);
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.setValueAtTime(3000 + i * 600, now + offset);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.11, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.16);
        src.connect(filter).connect(gain).connect(ctx.destination);
        src.start(now + offset);
        src.stop(now + offset + 0.18);
      });
      break;
    }
    case 'fire_crackle': {
      const src = ctx.createBufferSource();
      src.buffer = createNoiseBuffer(ctx, 0.7);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(750, now);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.1, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.7);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);
      src.stop(now + 0.72);
      break;
    }
    case 'tavern_cheer': {
      [330, 392, 493.88].forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + i * 0.06);
        gain.gain.setValueAtTime(0.001, now + i * 0.06);
        gain.gain.linearRampToValueAtTime(0.07, now + i * 0.06 + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.5);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + i * 0.06);
        osc.stop(now + i * 0.06 + 0.52);
      });
      break;
    }
    case 'gold_coins': {
      [0, 0.055, 0.11, 0.17].forEach((offset, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(2400 + i * 280, now + offset);
        gain.gain.setValueAtTime(0.06, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.14);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.15);
      });
      break;
    }
  }
}
