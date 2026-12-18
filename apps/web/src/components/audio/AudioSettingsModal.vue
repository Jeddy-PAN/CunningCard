<script setup lang="ts">
import AppModal from "../base/AppModal.vue";
import { useAppStore } from "../../stores/app";
import AudioSettingsPanel from "./AudioSettingsPanel.vue";

const appStore = useAppStore();

function close() {
  appStore.isAudioSettingsModalOpen = false;
}
</script>

<template>
  <AppModal
    :open="appStore.isAudioSettingsModalOpen"
    content-align="center"
    :show-close-button="false"
    @close="close"
  >
    <div class="audio-settings-modal">
      <button class="audio-settings-modal__close" type="button" @click="close">关闭</button>
      <h2>音效与音乐</h2>
      <AudioSettingsPanel />
    </div>
  </AppModal>
</template>

<style scoped>
.audio-settings-modal {
  position: relative;
  width: min(100%, 420px);
  display: grid;
  gap: 14px;
  padding: 20px;
  border-radius: 20px;
  background: rgba(10, 21, 18, 0.97);
  border: 1px solid rgba(211, 178, 91, 0.18);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35);
}

.audio-settings-modal h2 {
  margin: 0;
  padding-right: 88px;
  color: #f2efe8;
  font-size: 1rem;
  line-height: 1.2;
}

.audio-settings-modal__close {
  position: absolute;
  top: 14px;
  right: 14px;
  min-height: 32px;
  padding: 0 12px;
  border: 1px solid rgba(211, 178, 91, 0.24);
  border-radius: 999px;
  background: rgba(10, 21, 18, 0.88);
  color: rgba(242, 239, 232, 0.9);
  font-size: 0.78rem;
  line-height: 1;
  cursor: pointer;
}

@media (max-width: 767px) {
  .audio-settings-modal {
    padding: 18px 16px 16px;
    border-radius: 16px;
  }

  .audio-settings-modal__close {
    top: 12px;
    right: 12px;
    min-height: 30px;
    font-size: 0.72rem;
  }
}
</style>
