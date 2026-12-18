import { defineStore } from "pinia";
import { ref } from "vue";

import { audioEngine, type AudioConfig, type BgmScene, type SfxName } from "../services/audio-engine";

const AUDIO_SETTINGS_STORAGE_KEY = "cunning-card:audio-settings:v1";

const DEFAULT_AUDIO_CONFIG: AudioConfig = {
  isMuted: false,
  bgmEnabled: true,
  sfxEnabled: true,
  bgmVolume: 45,
  sfxVolume: 80,
};

function clampVolume(value: unknown, fallback: number) {
  const num = Number(value);
  if (!Number.isFinite(num)) {
    return fallback;
  }
  return Math.max(0, Math.min(100, Math.round(num)));
}

function loadStoredConfig(): AudioConfig {
  if (typeof window === "undefined") {
    return { ...DEFAULT_AUDIO_CONFIG };
  }

  try {
    const raw = window.localStorage.getItem(AUDIO_SETTINGS_STORAGE_KEY);
    if (!raw) {
      return { ...DEFAULT_AUDIO_CONFIG };
    }

    const parsed = JSON.parse(raw) as Partial<AudioConfig>;
    return {
      isMuted: typeof parsed.isMuted === "boolean" ? parsed.isMuted : DEFAULT_AUDIO_CONFIG.isMuted,
      bgmEnabled:
        typeof parsed.bgmEnabled === "boolean"
          ? parsed.bgmEnabled
          : DEFAULT_AUDIO_CONFIG.bgmEnabled,
      sfxEnabled:
        typeof parsed.sfxEnabled === "boolean"
          ? parsed.sfxEnabled
          : DEFAULT_AUDIO_CONFIG.sfxEnabled,
      bgmVolume: clampVolume(parsed.bgmVolume, DEFAULT_AUDIO_CONFIG.bgmVolume),
      sfxVolume: clampVolume(parsed.sfxVolume, DEFAULT_AUDIO_CONFIG.sfxVolume),
    };
  } catch {
    return { ...DEFAULT_AUDIO_CONFIG };
  }
}

function persistConfig(config: AudioConfig) {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.setItem(AUDIO_SETTINGS_STORAGE_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

export const useAudioStore = defineStore("audio", () => {
  const initialConfig = loadStoredConfig();

  const isMuted = ref(initialConfig.isMuted);
  const bgmEnabled = ref(initialConfig.bgmEnabled);
  const sfxEnabled = ref(initialConfig.sfxEnabled);
  const bgmVolume = ref(initialConfig.bgmVolume);
  const sfxVolume = ref(initialConfig.sfxVolume);
  const currentScene = ref<BgmScene>("lobby");
  const isUnlocked = ref(false);

  function syncAudioConfig() {
    const nextConfig: AudioConfig = {
      isMuted: isMuted.value,
      bgmEnabled: bgmEnabled.value,
      sfxEnabled: sfxEnabled.value,
      bgmVolume: bgmVolume.value,
      sfxVolume: sfxVolume.value,
    };
    audioEngine.updateConfig(nextConfig);
    persistConfig(nextConfig);
  }

  audioEngine.updateConfig(initialConfig);

  function unlockAudio() {
    if (audioEngine.unlock()) {
      isUnlocked.value = true;
    }
  }

  function setMuted(value: boolean) {
    isMuted.value = value;
    syncAudioConfig();
  }

  function toggleMuted() {
    setMuted(!isMuted.value);
  }

  function toggleBgm() {
    bgmEnabled.value = !bgmEnabled.value;
    if (bgmEnabled.value && isMuted.value) {
      isMuted.value = false;
    }
    syncAudioConfig();
  }

  function toggleSfx() {
    sfxEnabled.value = !sfxEnabled.value;
    if (sfxEnabled.value && isMuted.value) {
      isMuted.value = false;
    }
    syncAudioConfig();
  }

  function setBgmVolume(volume: number) {
    const clamped = clampVolume(volume, bgmVolume.value);
    bgmVolume.value = clamped;
    if (clamped > 0 && !bgmEnabled.value) {
      bgmEnabled.value = true;
    }
    syncAudioConfig();
  }

  function setSfxVolume(volume: number) {
    const clamped = clampVolume(volume, sfxVolume.value);
    sfxVolume.value = clamped;
    if (clamped > 0 && !sfxEnabled.value) {
      sfxEnabled.value = true;
    }
    syncAudioConfig();
  }

  function setScene(scene: BgmScene) {
    currentScene.value = scene;
    audioEngine.setScene(scene);
  }

  function setVisibilityHidden(hidden: boolean) {
    audioEngine.setVisibilityHidden(hidden);
  }

  function playSfx(name: SfxName) {
    audioEngine.playSfx(name);
  }

  function previewSfx() {
    unlockAudio();
    audioEngine.playSfx("chip_bet");
  }

  function resetDefaults() {
    isMuted.value = DEFAULT_AUDIO_CONFIG.isMuted;
    bgmEnabled.value = DEFAULT_AUDIO_CONFIG.bgmEnabled;
    sfxEnabled.value = DEFAULT_AUDIO_CONFIG.sfxEnabled;
    bgmVolume.value = DEFAULT_AUDIO_CONFIG.bgmVolume;
    sfxVolume.value = DEFAULT_AUDIO_CONFIG.sfxVolume;
    syncAudioConfig();
  }

  return {
    bgmEnabled,
    bgmVolume,
    currentScene,
    isMuted,
    isUnlocked,
    playSfx,
    previewSfx,
    resetDefaults,
    setBgmVolume,
    setMuted,
    setScene,
    setSfxVolume,
    setVisibilityHidden,
    sfxEnabled,
    sfxVolume,
    toggleBgm,
    toggleMuted,
    toggleSfx,
    unlockAudio,
  };
});
