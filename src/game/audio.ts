/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const STORAGE_KEY = 'hungry_chicken_muted';

// Cheerful sunny C-major farm melody (MIDI note numbers; 0 = rest)
const BPM = 118;
const EIGHTH_SEC = 60 / BPM / 2;

const MELODY: number[] = [
  // Bar 1 (C)
  72, 0, 76, 79, 76, 0, 72, 74,
  // Bar 2 (G)
  71, 0, 74, 79, 74, 0, 67, 0,
  // Bar 3 (Am)
  69, 0, 72, 76, 72, 0, 74, 76,
  // Bar 4 (F)
  77, 0, 72, 69, 72, 0, 0, 0,
  // Bar 5 (C)
  76, 0, 79, 84, 79, 0, 76, 72,
  // Bar 6 (G)
  74, 0, 76, 79, 74, 0, 71, 0,
  // Bar 7 (F)
  72, 0, 77, 81, 77, 0, 74, 72,
  // Bar 8 (G -> C turnaround)
  71, 74, 79, 0, 76, 74, 72, 0,
];

// Root & fifth walking bass notes (1 chord per bar of 8 eighth-notes)
const BASS_BARS: [number, number][] = [
  [48, 55], // C
  [43, 50], // G
  [45, 52], // Am
  [41, 48], // F
  [48, 55], // C
  [43, 50], // G
  [41, 48], // F
  [43, 50], // G
];

// Soft ukulele-style offbeat chord triads
const CHORD_BARS: number[][] = [
  [60, 64, 67], // C
  [55, 59, 62], // G
  [57, 60, 64], // Am
  [53, 57, 60], // F
  [60, 64, 67], // C
  [55, 59, 62], // G
  [53, 57, 60], // F
  [55, 59, 62], // G
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

class FarmAudioManager {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private muted = false;
  private isPlaying = false;
  private stepIndex = 0;
  private nextNoteTime = 0;
  private schedulerId: number | null = null;
  private lastBoostTime = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean) {
    this.muted = muted;
    try {
      localStorage.setItem(STORAGE_KEY, muted ? '1' : '0');
    } catch {
      // Ignore storage errors in restricted iframes.
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
    if (!muted) {
      this.unlockAndStart();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.24;
      this.musicGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.45;
      this.sfxGain.connect(this.masterGain);

      // Soft noise buffer for shaker brush rhythm & wing flutter
      const len = Math.floor(this.ctx.sampleRate * 0.2);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  public unlockAndStart() {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    if (!this.isPlaying) {
      this.isPlaying = true;
      this.stepIndex = 0;
      this.nextNoteTime = ctx.currentTime + 0.08;
      this.schedulerId = window.setInterval(() => this.scheduler(), 35);
    }
  }

  public pauseForHidden(hidden: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const target = hidden || this.muted ? 0 : 0.72;
    this.masterGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  }

  private scheduler() {
    if (!this.ctx || this.ctx.state !== 'running') return;
    const lookAhead = 0.14;
    while (this.nextNoteTime < this.ctx.currentTime + lookAhead) {
      this.scheduleStep(this.stepIndex, this.nextNoteTime);
      this.nextNoteTime += EIGHTH_SEC;
      this.stepIndex = (this.stepIndex + 1) % MELODY.length;
    }
  }

  private scheduleStep(step: number, time: number) {
    if (!this.ctx || !this.musicGain) return;

    const bar = Math.floor(step / 8);
    const beatInBar = step % 8;

    // Plucked sunny melody note
    const note = MELODY[step];
    if (note > 0) {
      this.playPluck(midiToFreq(note), time, EIGHTH_SEC * 1.35, 0.22, 'triangle');
      // Subtle soft sparkle octave hint on strong downbeats
      if (beatInBar === 0 || beatInBar === 4) {
        this.playPluck(midiToFreq(note + 12), time, EIGHTH_SEC * 0.7, 0.045, 'sine');
      }
    }

    // Bouncy root-fifth bass
    if (beatInBar === 0 || beatInBar === 4) {
      const bassNote = BASS_BARS[bar][beatInBar === 0 ? 0 : 1];
      this.playPluck(midiToFreq(bassNote), time, EIGHTH_SEC * 2.2, 0.28, 'sine');
    }

    // Light ukulele strum chords on offbeats
    if (beatInBar === 2 || beatInBar === 6) {
      const chord = CHORD_BARS[bar];
      chord.forEach((n, idx) => {
        this.playPluck(midiToFreq(n), time + idx * 0.012, EIGHTH_SEC * 1.25, 0.065, 'triangle');
      });
    }

    // Gentle shaker brush on odd eighth notes
    if (beatInBar % 2 === 1 && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 5200;
      filter.Q.value = 1.6;

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(0.032, time + 0.008);
      gain.gain.exponentialRampToValueAtTime(0.001, time + 0.055);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.musicGain);
      src.start(time);
      src.stop(time + 0.06);
    }
  }

  private playPluck(
    freq: number,
    time: number,
    duration: number,
    volume: number,
    type: OscillatorType
  ) {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(type === 'triangle' ? 2400 : 1200, time);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  /**
   * Cute crisp beak peck ("tốc!") + tiny seed crunch burst
   */
  private triggerPeckCrunch(time: number, intensity = 1) {
    if (!this.ctx || !this.sfxGain) return;

    // Sharp little beak tap
    const tapOsc = this.ctx.createOscillator();
    tapOsc.type = 'triangle';
    tapOsc.frequency.setValueAtTime(1650 + Math.random() * 250, time);
    tapOsc.frequency.exponentialRampToValueAtTime(340, time + 0.045);

    const tapGain = this.ctx.createGain();
    tapGain.gain.setValueAtTime(0.001, time);
    tapGain.gain.linearRampToValueAtTime(0.32 * intensity, time + 0.004);
    tapGain.gain.exponentialRampToValueAtTime(0.001, time + 0.055);

    tapOsc.connect(tapGain);
    tapGain.connect(this.sfxGain);
    tapOsc.start(time);
    tapOsc.stop(time + 0.06);

    // Subtle crispy crunch noise burst
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200 + Math.random() * 700, time);
      filter.Q.value = 1.4;

      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, time);
      g.gain.linearRampToValueAtTime(0.18 * intensity, time + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, time + 0.055);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxGain);
      src.start(time);
      src.stop(time + 0.065);
    }
  }

  /**
   * Playful chicken chirp / "chíp-cục" cluck using formant-filtered pitch bend
   */
  private triggerChickenCluck(
    time: number,
    baseFreq: number,
    peakFreq: number,
    endFreq: number,
    duration: number,
    volume: number
  ) {
    if (!this.ctx || !this.sfxGain) return;

    const osc = this.ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(baseFreq, time);
    osc.frequency.exponentialRampToValueAtTime(peakFreq, time + duration * 0.35);
    osc.frequency.exponentialRampToValueAtTime(endFreq, time + duration);

    const formant = this.ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.setValueAtTime(baseFreq * 2.1, time);
    formant.frequency.exponentialRampToValueAtTime(peakFreq * 1.9, time + duration * 0.4);
    formant.Q.value = 3.2;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, time);
    gain.gain.linearRampToValueAtTime(volume, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(formant);
    formant.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(time);
    osc.stop(time + duration + 0.02);
  }

  public playEat(value: number) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const pitchJitter = 0.94 + Math.random() * 0.14;

    // 1. Always play the crisp chicken pecking & crunching sound!
    this.triggerPeckCrunch(now, value >= 2 ? 1.15 : 0.95);

    if (value >= 5) {
      // Golden Egg: joyous double peck + happy cluck + sparkling chime
      this.triggerPeckCrunch(now + 0.075, 1.0);
      this.triggerChickenCluck(now + 0.06, 560, 1080, 740, 0.12, 0.32);
      this.triggerChickenCluck(now + 0.18, 680, 1280, 880, 0.13, 0.3);
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
        const start = now + 0.08 + i * 0.055;
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, start);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, start);
        gain.gain.linearRampToValueAtTime(0.28, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);
        osc.connect(gain);
        gain.connect(this.sfxGain!);
        osc.start(start);
        osc.stop(start + 0.2);
      });
    } else if (value >= 3) {
      // Worm: double munch + happy "chóp-chíp-bawk!"
      this.triggerPeckCrunch(now + 0.065, 0.9);
      this.triggerChickenCluck(now + 0.04, 520 * pitchJitter, 980 * pitchJitter, 680 * pitchJitter, 0.1, 0.28);
      this.triggerChickenCluck(now + 0.13, 660 * pitchJitter, 1180 * pitchJitter, 840 * pitchJitter, 0.11, 0.26);
    } else if (value >= 2) {
      // Strawberry: juicy crunch + cheerful "măm-chíp!"
      this.triggerPeckCrunch(now + 0.055, 0.85);
      this.triggerChickenCluck(now + 0.045, 580 * pitchJitter, 1040 * pitchJitter, 760 * pitchJitter, 0.1, 0.26);
    } else {
      // Corn / Seed: snappy "tốc-chíp!"
      this.triggerChickenCluck(now + 0.032, 620 * pitchJitter, 980 * pitchJitter, 780 * pitchJitter, 0.075, 0.22);
    }
  }

  public playStart() {
    this.unlockAndStart();
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    // Playful chicken "cục-tác!" start cheer
    this.triggerChickenCluck(now, 480, 760, 580, 0.09, 0.28);
    this.triggerChickenCluck(now + 0.11, 620, 1080, 820, 0.12, 0.3);

    const seq = [523.25, 659.25, 783.99];
    seq.forEach((freq, i) => {
      const start = now + 0.18 + i * 0.065;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, start);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.24, start + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.18);

      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(start);
      osc.stop(start + 0.2);
    });
  }

  public playGameOver() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    // Funny gentle descending chicken squawk
    this.triggerChickenCluck(now, 740, 860, 340, 0.22, 0.32);
    this.triggerChickenCluck(now + 0.18, 460, 520, 220, 0.26, 0.28);
  }

  public playBoostFlutter() {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || !this.noiseBuffer || ctx.state !== 'running') return;
    const nowMs = Date.now();
    if (nowMs - this.lastBoostTime < 260) return;
    this.lastBoostTime = nowMs;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx!.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(900, now);
    filter.frequency.exponentialRampToValueAtTime(1900, now + 0.11);
    filter.Q.value = 2.0;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now);
    src.stop(now + 0.15);
  }
}

export const farmAudio = new FarmAudioManager();
