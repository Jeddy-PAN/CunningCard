<script setup lang="ts">
defineProps<{
  roomCode?: string | null;
  roundNumber?: number;
}>();

const emit = defineEmits<{
  openSettings: [];
  openMatch: [];
}>();
</script>

<template>
  <header class="game-top-bar">
    <div class="game-top-bar__room-badge">
      <span class="game-top-bar__room-label">房间</span>
      <strong class="game-top-bar__room-code">{{ roomCode || "-" }}</strong>
      <span v-if="roundNumber && roundNumber > 0" class="game-top-bar__round-pill">
        R{{ roundNumber }}
      </span>
    </div>

    <div class="game-top-bar__toolbar">
      <button class="game-top-bar__toolbar-button" type="button" @click="emit('openMatch')">
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <path
            d="M4 5.5h12M4 10h12M4 14.5h7"
            stroke="currentColor"
            stroke-width="1.75"
            stroke-linecap="round"
          />
        </svg>
        <span>对局</span>
      </button>

      <button class="game-top-bar__toolbar-button" type="button" @click="emit('openSettings')">
        <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
          <circle cx="10" cy="10" r="2.75" stroke="currentColor" stroke-width="1.7" />
          <path
            d="M10 3.2v1.6M10 15.2v1.6M3.2 10h1.6M15.2 10h1.6M5.2 5.2l1.1 1.1M13.7 13.7l1.1 1.1M14.8 5.2l-1.1 1.1M6.3 13.7l-1.1 1.1"
            stroke="currentColor"
            stroke-width="1.6"
            stroke-linecap="round"
          />
        </svg>
        <span>设置</span>
      </button>
    </div>
  </header>
</template>

<style scoped>
.game-top-bar {
  position: relative;
  z-index: 12;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  height: 100%;
  padding: clamp(6px, 0.9dvh, 10px) clamp(8px, 1.4vw, 14px) 0;
}

.game-top-bar__room-badge {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  min-height: clamp(28px, 3.8dvh, 34px);
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid rgba(211, 178, 91, 0.28);
  background: rgba(8, 18, 14, 0.78);
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.28);
  backdrop-filter: blur(8px);
}

.game-top-bar__room-label {
  color: rgba(244, 239, 226, 0.6);
  font-size: clamp(0.6rem, 1dvh, 0.68rem);
}

.game-top-bar__room-code {
  color: #fae39c;
  font-size: clamp(0.76rem, 1.3dvh, 0.88rem);
  font-weight: 800;
  letter-spacing: 0.08em;
}

.game-top-bar__round-pill {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(211, 178, 91, 0.16);
  border: 1px solid rgba(211, 178, 91, 0.26);
  color: #f4efe2;
  font-size: clamp(0.58rem, 0.95dvh, 0.64rem);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.game-top-bar__toolbar {
  display: inline-flex;
  align-items: center;
  gap: clamp(6px, 0.9vw, 8px);
}

.game-top-bar__toolbar-button {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: clamp(28px, 3.8dvh, 34px);
  padding: 0 clamp(10px, 1.3vw, 13px);
  border: 1px solid rgba(211, 178, 91, 0.28);
  border-radius: 999px;
  background: rgba(8, 18, 14, 0.78);
  color: #ead391;
  font-size: clamp(0.64rem, 1.1dvh, 0.72rem);
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
  backdrop-filter: blur(8px);
  transition:
    border-color 160ms ease,
    background-color 160ms ease,
    transform 160ms ease;
}

.game-top-bar__toolbar-button:hover {
  border-color: rgba(250, 227, 156, 0.56);
  background: rgba(18, 38, 30, 0.9);
  transform: translateY(-1px);
}

.game-top-bar__toolbar-button svg {
  width: clamp(13px, 1.8dvh, 15px);
  height: clamp(13px, 1.8dvh, 15px);
}

@media (max-width: 767px) {
  .game-top-bar {
    padding: 4px 6px 0;
  }

  .game-top-bar__room-badge {
    padding: 0 9px;
    gap: 5px;
  }

  .game-top-bar__toolbar-button {
    padding: 0 9px;
    gap: 4px;
  }
}
</style>
