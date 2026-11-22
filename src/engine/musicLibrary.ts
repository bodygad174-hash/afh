import type { MusicTrackId, ProjectState } from '../types/studio';

export interface MusicTrackOption {
  id: MusicTrackId;
  name: string;
  mood: string;
  bpm: number;
  accentHex: string;
}

export const MUSIC_LIBRARY: MusicTrackOption[] = [
  {
    id: 'none',
    name: 'بدون موسيقى خلفية',
    mood: 'تعليق صوتي صافي أو صامت',
    bpm: 0,
    accentHex: '#64748B',
  },
  {
    id: 'calm-edu',
    name: 'هدوء تعليمي (بيانو ناعم)',
    mood: 'مثالي للدروس والشرح الأكاديمي',
    bpm: 84,
    accentHex: '#2A3890',
  },
  {
    id: 'inspiring-corporate',
    name: 'ملهم وواثق (موشن أعمال)',
    mood: 'مناسب للمقدمات وعروض الشركات',
    bpm: 108,
    accentHex: '#FF6F61',
  },
  {
    id: 'upbeat-reels',
    name: 'حماسي سريع (ريلز وتيك توك)',
    mood: 'إيقاع حيوي للفيديوهات القصيرة',
    bpm: 122,
    accentHex: '#10B981',
  },
  {
    id: 'cinematic-ambient',
    name: 'سينمائي فخم (برومو)',
    mood: 'طبقات صوتية عميقة للإعلانات',
    bpm: 72,
    accentHex: '#2A3890',
  },
  {
    id: 'lofi-focus',
    name: 'لوفاي للتركيز والدراسة',
    mood: 'دافئ ومريح للخاتمات والقصص',
    bpm: 78,
    accentHex: '#2D3748',
  },
  {
    id: 'acoustic-warm',
    name: 'نغمة دافئة وتوعوية',
    mood: 'هارموني ناعم للمحتوى التربوي',
    bpm: 92,
    accentHex: '#10B981',
  },
];

interface SynthTrackRecipe {
  durationSec: number;
  chords: number[][];
  arpPattern: number[];
  waveform: OscillatorType;
  bassLevel: number;
  pulseRate: number; // notes per chord
  brightness: number;
}

const RECIPES: Record<Exclude<MusicTrackId, 'none' | 'custom'>, SynthTrackRecipe> = {
  'calm-edu': {
    durationSec: 8,
    // Cmaj7 -> Am7 -> Fmaj7 -> G6
    chords: [
      [261.63, 329.63, 392.0, 493.88],
      [220.0, 261.63, 329.63, 392.0],
      [174.61, 220.0, 261.63, 329.63],
      [196.0, 246.94, 293.66, 329.63],
    ],
    arpPattern: [0, 1, 2, 3, 2, 1],
    waveform: 'triangle',
    bassLevel: 0.16,
    pulseRate: 4,
    brightness: 0.45,
  },
  'inspiring-corporate': {
    durationSec: 8,
    // Dmaj7 -> Bm7 -> Gmaj7 -> Aadd9
    chords: [
      [293.66, 369.99, 440.0, 554.37],
      [246.94, 293.66, 369.99, 440.0],
      [196.0, 246.94, 293.66, 369.99],
      [220.0, 277.18, 329.63, 493.88],
    ],
    arpPattern: [0, 2, 1, 3, 0, 2, 3, 1],
    waveform: 'sine',
    bassLevel: 0.22,
    pulseRate: 8,
    brightness: 0.72,
  },
  'upbeat-reels': {
    durationSec: 8,
    // Em7 -> Cmaj7 -> G -> D
    chords: [
      [329.63, 392.0, 493.88, 587.33],
      [261.63, 329.63, 392.0, 493.88],
      [196.0, 246.94, 293.66, 392.0],
      [293.66, 369.99, 440.0, 587.33],
    ],
    arpPattern: [0, 1, 2, 3, 1, 2, 3, 2],
    waveform: 'triangle',
    bassLevel: 0.28,
    pulseRate: 8,
    brightness: 0.85,
  },
  'cinematic-ambient': {
    durationSec: 12,
    // Dm9 -> Bbmaj7 -> Fmaj7 -> Csus2
    chords: [
      [146.83, 220.0, 261.63, 329.63],
      [116.54, 174.61, 220.0, 293.66],
      [174.61, 220.0, 261.63, 329.63],
      [130.81, 196.0, 261.63, 293.66],
    ],
    arpPattern: [0, 2, 3, 1],
    waveform: 'sine',
    bassLevel: 0.3,
    pulseRate: 2,
    brightness: 0.35,
  },
  'lofi-focus': {
    durationSec: 8,
    // Fmaj7 -> Em7 -> Dm7 -> Cmaj7
    chords: [
      [174.61, 220.0, 261.63, 329.63],
      [164.81, 196.0, 246.94, 293.66],
      [146.83, 174.61, 220.0, 261.63],
      [130.81, 164.81, 196.0, 246.94],
    ],
    arpPattern: [0, 1, 2, 3],
    waveform: 'sine',
    bassLevel: 0.22,
    pulseRate: 4,
    brightness: 0.38,
  },
  'acoustic-warm': {
    durationSec: 8,
    // G -> D/F# -> Em7 -> C
    chords: [
      [196.0, 246.94, 293.66, 392.0],
      [185.0, 220.0, 293.66, 369.99],
      [164.81, 246.94, 293.66, 392.0],
      [130.81, 196.0, 261.63, 329.63],
    ],
    arpPattern: [0, 1, 2, 3, 2, 1],
    waveform: 'triangle',
    bassLevel: 0.18,
    pulseRate: 6,
    brightness: 0.58,
  },
};

/**
 * Generates a seamless, royalty-free stereo AudioBuffer loop for any built-in track.
 */
export function synthesizeTrackAudioBuffer(
  ctx: BaseAudioContext,
  trackId: Exclude<MusicTrackId, 'none' | 'custom'>
): AudioBuffer {
  const recipe = RECIPES[trackId];
  const sampleRate = ctx.sampleRate || 44100;
  const totalSamples = Math.floor(recipe.durationSec * sampleRate);
  const buffer = ctx.createBuffer(2, totalSamples, sampleRate);
  const left = buffer.getChannelData(0);
  const right = buffer.getChannelData(1);

  const chordDur = recipe.durationSec / recipe.chords.length;

  for (let i = 0; i < totalSamples; i++) {
    const t = i / sampleRate;
    const chordIdx = Math.min(
      recipe.chords.length - 1,
      Math.floor(t / chordDur)
    );
    const localChordT = t - chordIdx * chordDur;
    const chord = recipe.chords[chordIdx];

    // Smooth chord envelope (prevents clicks at chord boundaries & loop seam)
    const fadeIn = Math.min(1, localChordT / 0.12);
    const fadeOut = Math.min(1, (chordDur - localChordT) / 0.14);
    const chordEnv = fadeIn * fadeOut;

    // Warm pad sum
    let pad = 0;
    for (let n = 0; n < chord.length; n++) {
      const freq = chord[n];
      pad += Math.sin(2 * Math.PI * freq * t) * 0.16;
      pad += Math.sin(2 * Math.PI * (freq * 1.003) * t) * 0.06 * recipe.brightness;
    }

    // Bass root note (one octave lower)
    const bassFreq = chord[0] * 0.5;
    const bass = Math.sin(2 * Math.PI * bassFreq * t) * recipe.bassLevel;

    // Plucked arpeggio note
    const stepDur = chordDur / recipe.pulseRate;
    const stepIdx = Math.floor(localChordT / stepDur);
    const localStepT = localChordT - stepIdx * stepDur;
    const noteIdx = recipe.arpPattern[stepIdx % recipe.arpPattern.length] % chord.length;
    const arpFreq = chord[noteIdx] * 2;
    const pluckEnv = Math.exp(-localStepT * (4.5 + recipe.brightness * 3));
    const pluckAttack = Math.min(1, localStepT / 0.012);
    const arpWave =
      recipe.waveform === 'triangle'
        ? (2 / Math.PI) * Math.asin(Math.sin(2 * Math.PI * arpFreq * t))
        : Math.sin(2 * Math.PI * arpFreq * t);
    const arp = arpWave * pluckEnv * pluckAttack * (0.12 + 0.08 * recipe.brightness);

    // Subtle soft pulse percussion for upbeat/corporate tracks
    let pulse = 0;
    if (trackId === 'upbeat-reels' || trackId === 'inspiring-corporate') {
      const beatDur = stepDur * 2;
      const beatT = localChordT % beatDur;
      const kickEnv = Math.exp(-beatT * 28);
      const kickFreq = 58 + 75 * Math.exp(-beatT * 42);
      pulse = Math.sin(2 * Math.PI * kickFreq * beatT) * kickEnv * 0.16;
    }

    // Global seamless loop seam fade (15ms at start & end of buffer)
    const loopFade =
      Math.min(1, t / 0.02) * Math.min(1, (recipe.durationSec - t) / 0.02);

    const sampleL = (pad * chordEnv + bass * chordEnv + arp * 0.9 + pulse) * loopFade * 0.72;
    const sampleR = (pad * chordEnv + bass * chordEnv + arp * 1.05 + pulse) * loopFade * 0.72;

    left[i] = Math.max(-0.95, Math.min(0.95, sampleL));
    right[i] = Math.max(-0.95, Math.min(0.95, sampleR));
  }

  return buffer;
}

export async function resolveProjectMusicBuffer(
  ctx: AudioContext,
  project: ProjectState
): Promise<AudioBuffer | null> {
  const trackId = project.musicTrackId || 'none';
  if (trackId === 'none') return null;

  if (trackId === 'custom' && project.customMusicDataUrl) {
    try {
      const res = await fetch(project.customMusicDataUrl);
      const arr = await res.arrayBuffer();
      return await ctx.decodeAudioData(arr);
    } catch {
      return null;
    }
  }

  if (trackId !== 'custom') {
    return synthesizeTrackAudioBuffer(ctx, trackId);
  }
  return null;
}
