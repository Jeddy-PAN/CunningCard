<template>
  <RouterView />
  <AudioSettingsModal />
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, watch } from "vue";
import { RouterView, useRoute } from "vue-router";

import AudioSettingsModal from "./components/audio/AudioSettingsModal.vue";
import { useAudioStore } from "./stores/audio";

const route = useRoute();
const audioStore = useAudioStore();

function handleFirstGesture() {
  audioStore.unlockAudio();
}

function handleVisibilityChange() {
  audioStore.setVisibilityHidden(document.hidden);
}

watch(
  () => route.name,
  (name) => {
    audioStore.setScene(name === "game" ? "game" : "lobby");
  },
  { immediate: true },
);

onMounted(() => {
  window.addEventListener("pointerdown", handleFirstGesture, { capture: true, passive: true });
  window.addEventListener("keydown", handleFirstGesture, { capture: true, passive: true });
  document.addEventListener("visibilitychange", handleVisibilityChange);
  handleVisibilityChange();
});

onBeforeUnmount(() => {
  window.removeEventListener("pointerdown", handleFirstGesture, { capture: true });
  window.removeEventListener("keydown", handleFirstGesture, { capture: true });
  document.removeEventListener("visibilitychange", handleVisibilityChange);
});
</script>
