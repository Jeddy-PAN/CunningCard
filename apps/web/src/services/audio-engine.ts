export type BgmScene = "lobby" | "game";

export type SfxName =
  | "ui_click"
  | "card_select"
  | "card_deal"
  | "card_lock"
  | "card_reveal"
  | "declare"
  | "chip_bet"
  | "chip_raise"
  | "check"
  | "fold"
  | "challenge"
  | "countdown_tick"
  | "round_win"
  | "round_lose"
  | "round_draw"
  | "match_win"
  | "match_lose";

export type AudioConfig = {
  isMuted: boolean;
  bgmEnabled: boolean;
  sfxEnabled: boolean;
  bgmVolume: number;
  sfxVolume: number;
};

const bundledAudioModules = import.meta.glob<string>("../assets/audio/*.{mp3,ogg,wav}", {
  eager: true,
  import: "default",
});

type ChordStep = {
  bass: number;
  notes: number[];
};

const LOBBY_CHORDS: ChordStep[] = [
  { bass: 146.83, notes: [261.63, 329.63, 349.23, 440.0] }, // Dm9
  { bass: 98.0, notes: [246.94, 293.66, 329.63, 349.23] }, // G13
  { bass: 130.81, notes: [246.94, 293.66, 329.63, 392.0] }, // Cmaj9
  { bass: 110.0, notes: [220.0, 277.18, 349.23, 392.0] }, // A7b13
];

const GAME_CHORDS: ChordStep[] = [
  { bass: 146.83, notes: [261.63, 329.63, 349.23, 440.0] }, // Dm9
  { bass: 116.54, notes: [220.0, 261.63, 293.66, 349.23] }, // Bbmaj7
  { bass: 98.0, notes: [233.08, 293.66, 329.63, 440.0] }, // Gm9
  { bass: 110.0, notes: [220.0, 293.66, 329.63, 392.0] }, // A7sus4
];

function extractBaseKey(path: string) {
  const filename = path.split("/").pop() ?? "";
  return filename.replace(/\.(mp3|ogg|wav)$/i, "").toLowerCase();
}

function clampUnit(value: number) {
  return Math.max(0, Math.min(1, value));
}

class PokerAudioEngine {
  private readonly audioOverrides = new Map<string, string>();
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private bgmGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private config: AudioConfig = {
    isMuted: false,
    bgmEnabled: true,
    sfxEnabled: true,
    bgmVolume: 45,
    sfxVolume: 80,
  };

  private scene: BgmScene = "lobby";
  private isUnlocked = false;
  private isHidden = false;

  private bgmScheduler: ReturnType<typeof setInterval> | null = null;
  private bgmStep = 0;
  private activeFileBgm: { scene: BgmScene; element: HTMLAudioElement } | null = null;

  constructor() {
    for (const [path, url] of Object.entries(bundledAudioModules)) {
      const key = extractBaseKey(path);
      if (key && typeof url === "string") {
        this.audioOverrides.set(key, url);
      }
    }
  }

  registerAudioOverrides(overrides: Record<string, string>) {
    for (const [key, url] of Object.entries(overrides)) {
      if (url) {
        this.audioOverrides.set(key.toLowerCase(), url);
      }
    }
    this.syncPlaybackState();
  }

  getConfig(): AudioConfig {
    return { ...this.config };
  }

  updateConfig(nextConfig: Partial<AudioConfig>) {
    this.config = {
      ...this.config,
      ...nextConfig,
    };
    this.syncGains();
    this.syncPlaybackState();
  }

  setScene(nextScene: BgmScene) {
    if (this.scene === nextScene) {
      return;
    }
    this.scene = nextScene;
    this.bgmStep = 0;
    this.syncPlaybackState();
  }

  setVisibilityHidden(hidden: boolean) {
    if (this.isHidden === hidden) {
      return;
    }
    this.isHidden = hidden;
    this.syncGains();
    this.syncPlaybackState();
  }

  unlock(): boolean {
    if (typeof window === "undefined") {
      return false;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

    if (AudioCtx && !this.ctx) {
      try {
        const ctx = new AudioCtx();
        const compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -16;
        compressor.ratio.value = 3;

        const masterGain = ctx.createGain();
        const bgmGain = ctx.createGain();
        const sfxGain = ctx.createGain();

        bgmGain.connect(masterGain);
        sfxGain.connect(masterGain);
        masterGain.connect(compressor);
        compressor.connect(ctx.destination);

        this.ctx = ctx;
        this.masterGain = masterGain;
        this.bgmGain = bgmGain;
        this.sfxGain = sfxGain;
        this.noiseBuffer = this.createNoiseBuffer(ctx);
      } catch {
        return false;
      }
    }

    if (this.ctx?.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }

    this.isUnlocked = true;
    this.syncGains();
    this.syncPlaybackState();
    return true;
  }

  playSfx(name: SfxName) {
    const effectiveSfx = this.getEffectiveSfxGain();
    if (effectiveSfx <= 0 || this.isHidden) {
      return;
    }

    const fileUrl = this.audioOverrides.get(`sfx_${name}`);
    if (fileUrl && typeof Audio !== "undefined") {
      try {
        const audio = new Audio(fileUrl);
        audio.volume = clampUnit(effectiveSfx);
        void audio.play().catch(() => {});
        return;
      } catch {
        // Fall through to synthesized SFX
      }
    }

    if (!this.ctx || !this.sfxGain) {
      return;
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }

    this.synthesizeSfx(name, this.ctx, this.sfxGain);
  }

  private getEffectiveBgmGain() {
    if (this.config.isMuted || !this.config.bgmEnabled || this.isHidden) {
      return 0;
    }
    return clampUnit(this.config.bgmVolume / 100);
  }

  private getEffectiveSfxGain() {
    if (this.config.isMuted || !this.config.sfxEnabled || this.isHidden) {
      return 0;
    }
    return clampUnit(this.config.sfxVolume / 100);
  }

  private syncGains() {
    if (!this.ctx || !this.masterGain || !this.bgmGain || !this.sfxGain) {
      return;
    }

    const now = this.ctx.currentTime;
    const masterTarget = this.config.isMuted || this.isHidden ? 0 : 1;
    this.masterGain.gain.setTargetAtTime(masterTarget, now, 0.025);
    this.bgmGain.gain.setTargetAtTime(this.getEffectiveBgmGain() * 0.42, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.getEffectiveSfxGain() * 0.85, now, 0.02);
  }

  private syncPlaybackState() {
    const bgmGain = this.getEffectiveBgmGain();
    const shouldPlayBgm = this.isUnlocked && !this.isHidden && bgmGain > 0;
    const fileKey = `bgm_${this.scene}`;
    const fileUrl = this.audioOverrides.get(fileKey);

    if (!shouldPlayBgm) {
      this.stopFileBgm();
      this.stopSynthBgm();
      return;
    }

    if (fileUrl && typeof Audio !== "undefined") {
      this.stopSynthBgm();
      if (!this.activeFileBgm || this.activeFileBgm.scene !== this.scene) {
        this.stopFileBgm();
        const element = new Audio(fileUrl);
        element.loop = true;
        element.volume = clampUnit(bgmGain * 0.72);
        this.activeFileBgm = { scene: this.scene, element };
        void element.play().catch(() => {});
      } else {
        this.activeFileBgm.element.volume = clampUnit(bgmGain * 0.72);
        if (this.activeFileBgm.element.paused) {
          void this.activeFileBgm.element.play().catch(() => {});
        }
      }
      return;
    }

    this.stopFileBgm();
    this.startSynthBgm();
  }

  private stopFileBgm() {
    if (!this.activeFileBgm) {
      return;
    }
    try {
      this.activeFileBgm.element.pause();
      this.activeFileBgm.element.currentTime = 0;
    } catch {
      // Ignore HTMLAudio cleanup error
    }
    this.activeFileBgm = null;
  }

  private startSynthBgm() {
    if (this.bgmScheduler || !this.ctx || !this.bgmGain) {
      return;
    }

    this.scheduleNextLoungeStep();
    this.bgmScheduler = setInterval(() => {
      this.scheduleNextLoungeStep();
    }, 440);
  }

  private stopSynthBgm() {
    if (!this.bgmScheduler) {
      return;
    }
    clearInterval(this.bgmScheduler);
    this.bgmScheduler = null;
  }

  private scheduleNextLoungeStep() {
    if (!this.ctx || !this.bgmGain || this.getEffectiveBgmGain() <= 0 || this.isHidden) {
      return;
    }

    const ctx = this.ctx;
    const output = this.bgmGain;
    const now = ctx.currentTime + 0.02;
    const chords = this.scene === "game" ? GAME_CHORDS : LOBBY_CHORDS;
    const stepInBar = this.bgmStep % 4;
    const chordIndex = Math.floor(this.bgmStep / 4) % chords.length;
    const chord = chords[chordIndex]!;

    if (stepInBar === 0) {
      this.playTone(ctx, output, {
        freq: chord.bass,
        type: "triangle",
        startTime: now,
        duration: 1.55,
        attack: 0.03,
        gain: 0.22,
        cutoff: 360,
      });

      chord.notes.forEach((freq, idx) => {
        this.playTone(ctx, output, {
          freq,
          type: "sine",
          startTime: now + idx * 0.055,
          duration: 1.45,
          attack: 0.04,
          gain: 0.095,
          cutoff: 1200,
        });
      });
    } else if (stepInBar === 2) {
      const accentFreq = chord.notes[chord.notes.length - 1] ?? 392;
      this.playTone(ctx, output, {
        freq: accentFreq,
        type: "sine",
        startTime: now,
        duration: 0.72,
        attack: 0.03,
        gain: 0.065,
        cutoff: 1100,
      });
    }

    if (this.scene === "game" && (stepInBar === 1 || stepInBar === 3)) {
      this.playNoise(ctx, output, {
        startTime: now,
        duration: 0.045,
        gain: 0.035,
        filterType: "bandpass",
        frequency: 4200,
        q: 2.2,
      });
    }

    this.bgmStep = (this.bgmStep + 1) % (chords.length * 4);
  }

  private createNoiseBuffer(ctx: AudioContext) {
    const length = ctx.sampleRate;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let index = 0; index < length; index += 1) {
      data[index] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  private playTone(
    ctx: AudioContext,
    destination: AudioNode,
    options: {
      freq: number;
      endFreq?: number;
      type?: OscillatorType;
      startTime: number;
      duration: number;
      attack?: number;
      gain: number;
      cutoff?: number;
    },
  ) {
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = options.type ?? "sine";
    osc.frequency.setValueAtTime(options.freq, options.startTime);
    if (options.endFreq && options.endFreq > 0) {
      osc.frequency.exponentialRampToValueAtTime(
        options.endFreq,
        options.startTime + options.duration,
      );
    }

    const attack = options.attack ?? 0.008;
    env.gain.setValueAtTime(0.0001, options.startTime);
    env.gain.linearRampToValueAtTime(options.gain, options.startTime + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, options.startTime + options.duration);

    if (options.cutoff) {
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(options.cutoff, options.startTime);
      osc.connect(filter);
      filter.connect(env);
    } else {
      osc.connect(env);
    }

    env.connect(destination);
    osc.start(options.startTime);
    osc.stop(options.startTime + options.duration + 0.02);
  }

  private playNoise(
    ctx: AudioContext,
    destination: AudioNode,
    options: {
      startTime: number;
      duration: number;
      gain: number;
      filterType: BiquadFilterType;
      frequency: number;
      endFrequency?: number;
      q?: number;
    },
  ) {
    if (!this.noiseBuffer) {
      return;
    }

    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = options.filterType;
    filter.frequency.setValueAtTime(options.frequency, options.startTime);
    if (options.endFrequency) {
      filter.frequency.exponentialRampToValueAtTime(
        options.endFrequency,
        options.startTime + options.duration,
      );
    }
    filter.Q.value = options.q ?? 1;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, options.startTime);
    env.gain.linearRampToValueAtTime(options.gain, options.startTime + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, options.startTime + options.duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(destination);
    src.start(options.startTime);
    src.stop(options.startTime + options.duration + 0.02);
  }

  private synthesizeSfx(name: SfxName, ctx: AudioContext, output: AudioNode) {
    const now = ctx.currentTime;

    switch (name) {
      case "ui_click":
        this.playTone(ctx, output, {
          freq: 760,
          endFreq: 480,
          type: "sine",
          startTime: now,
          duration: 0.048,
          attack: 0.003,
          gain: 0.14,
        });
        return;

      case "card_select":
        this.playNoise(ctx, output, {
          startTime: now,
          duration: 0.075,
          gain: 0.22,
          filterType: "bandpass",
          frequency: 2200,
          endFrequency: 3800,
          q: 1.5,
        });
        this.playTone(ctx, output, {
          freq: 420,
          endFreq: 610,
          type: "triangle",
          startTime: now,
          duration: 0.055,
          gain: 0.08,
        });
        return;

      case "card_deal":
        [0, 0.11].forEach((offset) => {
          this.playNoise(ctx, output, {
            startTime: now + offset,
            duration: 0.085,
            gain: 0.24,
            filterType: "bandpass",
            frequency: 1700,
            endFrequency: 3400,
            q: 1.3,
          });
        });
        return;

      case "card_lock":
        this.playTone(ctx, output, {
          freq: 190,
          endFreq: 86,
          type: "triangle",
          startTime: now,
          duration: 0.11,
          gain: 0.22,
          cutoff: 520,
        });
        this.playTone(ctx, output, {
          freq: 880,
          type: "sine",
          startTime: now + 0.015,
          duration: 0.12,
          gain: 0.09,
        });
        return;

      case "card_reveal":
        this.playNoise(ctx, output, {
          startTime: now,
          duration: 0.16,
          gain: 0.24,
          filterType: "bandpass",
          frequency: 1200,
          endFrequency: 4600,
          q: 1.2,
        });
        this.playTone(ctx, output, {
          freq: 523.25,
          endFreq: 783.99,
          type: "sine",
          startTime: now + 0.03,
          duration: 0.22,
          gain: 0.12,
        });
        return;

      case "declare":
        this.playTone(ctx, output, {
          freq: 587.33,
          type: "triangle",
          startTime: now,
          duration: 0.12,
          gain: 0.14,
          cutoff: 1800,
        });
        this.playTone(ctx, output, {
          freq: 783.99,
          type: "sine",
          startTime: now + 0.075,
          duration: 0.18,
          gain: 0.15,
        });
        return;

      case "chip_bet":
        this.playChipClink(ctx, output, now, 0.2);
        this.playChipClink(ctx, output, now + 0.055, 0.15);
        return;

      case "chip_raise":
        this.playChipClink(ctx, output, now, 0.18);
        this.playChipClink(ctx, output, now + 0.05, 0.19);
        this.playChipClink(ctx, output, now + 0.105, 0.22);
        return;

      case "check":
        [0, 0.095].forEach((offset) => {
          this.playTone(ctx, output, {
            freq: 175,
            endFreq: 68,
            type: "triangle",
            startTime: now + offset,
            duration: 0.07,
            attack: 0.002,
            gain: 0.26,
            cutoff: 440,
          });
        });
        return;

      case "fold":
        this.playNoise(ctx, output, {
          startTime: now,
          duration: 0.16,
          gain: 0.2,
          filterType: "bandpass",
          frequency: 2400,
          endFrequency: 520,
          q: 1.1,
        });
        this.playTone(ctx, output, {
          freq: 293.66,
          endFreq: 164.81,
          type: "sine",
          startTime: now + 0.02,
          duration: 0.18,
          gain: 0.12,
        });
        return;

      case "challenge":
        this.playTone(ctx, output, {
          freq: 440,
          type: "sawtooth",
          startTime: now,
          duration: 0.16,
          gain: 0.14,
          cutoff: 1600,
        });
        this.playTone(ctx, output, {
          freq: 622.25,
          type: "sawtooth",
          startTime: now + 0.09,
          duration: 0.28,
          gain: 0.16,
          cutoff: 2000,
        });
        return;

      case "countdown_tick":
        this.playTone(ctx, output, {
          freq: 1120,
          endFreq: 860,
          type: "sine",
          startTime: now,
          duration: 0.04,
          attack: 0.002,
          gain: 0.11,
        });
        return;

      case "round_win":
        [523.25, 659.25, 783.99].forEach((freq, idx) => {
          this.playTone(ctx, output, {
            freq,
            type: "triangle",
            startTime: now + idx * 0.08,
            duration: 0.26,
            gain: 0.16,
            cutoff: 2400,
          });
        });
        return;

      case "round_lose":
        [392.0, 329.63, 261.63].forEach((freq, idx) => {
          this.playTone(ctx, output, {
            freq,
            type: "sine",
            startTime: now + idx * 0.095,
            duration: 0.24,
            gain: 0.14,
          });
        });
        return;

      case "round_draw":
        [440.0, 440.0].forEach((freq, idx) => {
          this.playTone(ctx, output, {
            freq,
            type: "sine",
            startTime: now + idx * 0.11,
            duration: 0.16,
            gain: 0.12,
          });
        });
        return;

      case "match_win":
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          this.playTone(ctx, output, {
            freq,
            type: "triangle",
            startTime: now + idx * 0.085,
            duration: 0.36,
            gain: 0.18,
            cutoff: 2800,
          });
        });
        return;

      case "match_lose":
        [392.0, 349.23, 293.66, 220.0].forEach((freq, idx) => {
          this.playTone(ctx, output, {
            freq,
            type: "sine",
            startTime: now + idx * 0.11,
            duration: 0.34,
            gain: 0.15,
          });
        });
    }
  }

  private playChipClink(ctx: AudioContext, output: AudioNode, startTime: number, gain: number) {
    this.playTone(ctx, output, {
      freq: 2950,
      endFreq: 2550,
      type: "sine",
      startTime,
      duration: 0.045,
      attack: 0.002,
      gain,
    });
    this.playTone(ctx, output, {
      freq: 4680,
      endFreq: 4100,
      type: "sine",
      startTime,
      duration: 0.035,
      attack: 0.002,
      gain: gain * 0.65,
    });
  }
}

export const audioEngine = new PokerAudioEngine();
