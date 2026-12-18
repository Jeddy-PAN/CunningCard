<script setup lang="ts">
import { computed } from "vue";

import { useAudioStore } from "../../stores/audio";

const audioStore = useAudioStore();

const isBgmAudible = computed(
  () => !audioStore.isMuted && audioStore.bgmEnabled && audioStore.bgmVolume > 0,
);
const isSfxAudible = computed(
  () => !audioStore.isMuted && audioStore.sfxEnabled && audioStore.sfxVolume > 0,
);

const bgmLabel = computed(() => (isBgmAudible.value ? `${audioStore.bgmVolume}%` : "静音"));
const sfxLabel = computed(() => (isSfxAudible.value ? `${audioStore.sfxVolume}%` : "静音"));

function readRangeValue(event: Event) {
  return Number((event.target as HTMLInputElement).value);
}

function handleBgmInput(event: Event) {
  audioStore.unlockAudio();
  audioStore.setBgmVolume(readRangeValue(event));
}

function handleSfxInput(event: Event) {
  audioStore.unlockAudio();
  audioStore.setSfxVolume(readRangeValue(event));
}

function handleSfxChange() {
  audioStore.playSfx("chip_bet");
}

function handleToggleMuted() {
  audioStore.unlockAudio();
  audioStore.toggleMuted();
}

function handleToggleBgm() {
  audioStore.unlockAudio();
  audioStore.toggleBgm();
}

function handleToggleSfx() {
  audioStore.unlockAudio();
  audioStore.toggleSfx();
}

function handlePreview() {
  audioStore.unlockAudio();
  audioStore.previewSfx();
}
</script>

<template>
  <section class="audio-settings-panel">
    <header class="audio-settings-panel__head">
      <p class="audio-settings-panel__title">声音设置</p>
      <button
        class="audio-settings-panel__master"
        :class="{ 'audio-settings-panel__master--muted': audioStore.isMuted }"
        type="button"
        :aria-pressed="audioStore.isMuted"
        @click="handleToggleMuted"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor" />
          <path
            v-if="!audioStore.isMuted"
            d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
          />
          <path
            v-else
            d="M16.5 9.5l5 5M21.5 9.5l-5 5"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
          />
        </svg>
        <span>{{ audioStore.isMuted ? "全部静音" : "声音已开启" }}</span>
      </button>
    </header>

    <div class="audio-settings-panel__row">
      <button
        class="audio-settings-panel__channel"
        :class="{ 'audio-settings-panel__channel--off': !isBgmAudible }"
        type="button"
        :title="audioStore.bgmEnabled ? '关闭背景音乐' : '开启背景音乐'"
        @click="handleToggleBgm"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path
            d="M9 18V6l10-2v12"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linejoin="round"
          />
          <circle cx="6.5" cy="18" r="2.5" fill="currentColor" />
          <circle cx="16.5" cy="16" r="2.5" fill="currentColor" />
        </svg>
      </button>
      <div class="audio-settings-panel__control">
        <span class="audio-settings-panel__label">背景音乐</span>
        <input
          class="audio-settings-panel__slider"
          type="range"
          min="0"
          max="100"
          step="1"
          :value="audioStore.bgmVolume"
          :disabled="audioStore.isMuted"
          :style="{ '--slider-progress': `${audioStore.bgmVolume}%` }"
          aria-label="背景音乐音量"
          @input="handleBgmInput"
        />
      </div>
      <span class="audio-settings-panel__value">{{ bgmLabel }}</span>
    </div>

    <div class="audio-settings-panel__row">
      <button
        class="audio-settings-panel__channel"
        :class="{ 'audio-settings-panel__channel--off': !isSfxAudible }"
        type="button"
        :title="audioStore.sfxEnabled ? '关闭游戏音效' : '开启游戏音效'"
        @click="handleToggleSfx"
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <ellipse cx="12" cy="8" rx="7" ry="3" fill="none" stroke="currentColor" stroke-width="1.8" />
          <path
            d="M5 8v4c0 1.66 3.13 3 7 3s7-1.34 7-3V8M5 12v4c0 1.66 3.13 3 7 3s7-1.34 7-3v-4"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
          />
        </svg>
      </button>
      <div class="audio-settings-panel__control">
        <span class="audio-settings-panel__label">游戏音效</span>
        <input
          class="audio-settings-panel__slider"
          type="range"
          min="0"
          max="100"
          step="1"
          :value="audioStore.sfxVolume"
          :disabled="audioStore.isMuted"
          :style="{ '--slider-progress': `${audioStore.sfxVolume}%` }"
          aria-label="游戏音效音量"
          @input="handleSfxInput"
          @change="handleSfxChange"
        />
      </div>
      <span class="audio-settings-panel__value">{{ sfxLabel }}</span>
    </div>

    <footer class="audio-settings-panel__footer">
      <button class="audio-settings-panel__ghost" type="button" @click="handlePreview">
        试听音效
      </button>
      <button class="audio-settings-panel__ghost" type="button" @click="audioStore.resetDefaults()">
        恢复默认
      </button>
    </footer>
  </section>
</template>

<style scoped>
.audio-settings-panel {
  display: grid;
  gap: 12px;
  padding: 14px;
  border-radius: 16px;
  border: 1px solid rgba(211, 178, 91, 0.2);
  background:
    radial-gradient(circle at top, rgba(211, 178, 91, 0.08), transparent 60%),
    rgba(6, 15, 12, 0.72);
}

.audio-settings-panel__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.audio-settings-panel__title {
  margin: 0;
  color: #f3d88d;
  font-size: 0.9rem;
  font-weight: 800;
  letter-spacing: 0.04em;
}

.audio-settings-panel__master {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  min-height: 30px;
  padding: 0 12px;
  border: 1px solid rgba(250, 227, 156, 0.46);
  border-radius: 999px;
  background: rgba(211, 178, 91, 0.14);
  color: #fae39c;
  font: inherit;
  font-size: 0.74rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}

.audio-settings-panel__master--muted {
  border-color: rgba(209, 97, 70, 0.5);
  background: rgba(117, 36, 22, 0.32);
  color: #ffd4c7;
}

.audio-settings-panel__master svg,
.audio-settings-panel__channel svg {
  width: 16px;
  height: 16px;
  flex: 0 0 auto;
}

.audio-settings-panel__row {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) 44px;
  align-items: center;
  gap: 10px;
}

.audio-settings-panel__channel {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(211, 178, 91, 0.32);
  border-radius: 10px;
  background: rgba(244, 239, 226, 0.06);
  color: #fae39c;
  cursor: pointer;
}

.audio-settings-panel__channel--off {
  color: rgba(244, 239, 226, 0.38);
  border-color: rgba(244, 239, 226, 0.14);
}

.audio-settings-panel__control {
  display: grid;
  gap: 6px;
  min-width: 0;
}

.audio-settings-panel__label {
  color: rgba(244, 239, 226, 0.78);
  font-size: 0.74rem;
  font-weight: 700;
}

.audio-settings-panel__value {
  color: #f2efe8;
  font-size: 0.74rem;
  font-weight: 700;
  text-align: right;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.audio-settings-panel__slider {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 6px;
  margin: 0;
  border-radius: 999px;
  background: linear-gradient(
    90deg,
    #c89c3b 0%,
    #fae39c var(--slider-progress, 0%),
    rgba(244, 239, 226, 0.16) var(--slider-progress, 0%),
    rgba(244, 239, 226, 0.16) 100%
  );
  outline: none;
  cursor: pointer;
}

.audio-settings-panel__slider:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.audio-settings-panel__slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: radial-gradient(circle at 35% 35%, #fff3ca, #cfa03c);
  border: 2px solid #0b1914;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
  cursor: pointer;
}

.audio-settings-panel__slider::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: radial-gradient(circle at 35% 35%, #fff3ca, #cfa03c);
  border: 2px solid #0b1914;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.5);
  cursor: pointer;
}

.audio-settings-panel__footer {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}

.audio-settings-panel__ghost {
  min-height: 32px;
  padding: 0 10px;
  border: 1px solid rgba(211, 178, 91, 0.28);
  border-radius: 10px;
  background: rgba(18, 42, 33, 0.86);
  color: #fae39c;
  font: inherit;
  font-size: 0.74rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}

.audio-settings-panel__ghost:hover,
.audio-settings-panel__channel:hover,
.audio-settings-panel__master:hover {
  filter: brightness(1.08);
}
</style>
