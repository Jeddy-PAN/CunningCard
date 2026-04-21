<script setup lang="ts">
defineProps<{
  roomCode?: string | null;
}>();

const emit = defineEmits<{
  openSettings: [];
  openMatch: [];
}>();
</script>

<template>
  <header class="game-top-bar">
    <div class="game-top-bar__room-code">
      <span>房间号</span>
      <strong>{{ roomCode || "-" }}</strong>
    </div>

    <div class="game-top-bar__toolbar">
      <button class="game-top-bar__toolbar-button" type="button" @click="emit('openSettings')">
        设置
      </button>
      <button class="game-top-bar__toolbar-button" type="button" @click="emit('openMatch')">
        对局
      </button>
    </div>
  </header>
</template>

<style scoped>
.game-top-bar {
  --topbar-height: clamp(46px, 7dvh, 56px);
  --toolbar-top: clamp(4px, 0.9dvh, 8px);
  --toolbar-gap: clamp(4px, 0.5dvh, 6px);
  --toolbar-button-height: clamp(22px, 3.2dvh, 26px);
  --toolbar-button-font-size: clamp(0.6rem, 1.1dvh, 0.68rem);
  --room-code-padding-inline: clamp(10px, 1.4vw, 14px);
  --room-code-padding-block: clamp(3px, 0.55dvh, 4px);
  position: relative;
  z-index: 5;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  min-height: var(--topbar-height);
  height: 100%;
  padding: 0 10px;
}

.game-top-bar__room-code {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 6px;
  padding: var(--room-code-padding-block) var(--room-code-padding-inline);
  border: 1px solid rgba(211, 178, 91, 0.34);
  border-top: 0;
  border-radius: 0 0 14px 14px;
  background: rgba(10, 20, 17, 0.68);
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.22);
}

.game-top-bar__room-code span {
  font-size: 0.68rem;
  opacity: 0.78;
}

.game-top-bar__room-code strong {
  font-size: 0.92rem;
  letter-spacing: 0.04em;
}

.game-top-bar__toolbar {
  position: absolute;
  top: var(--toolbar-top);
  right: 10px;
  display: grid;
  gap: var(--toolbar-gap);
}

.game-top-bar__toolbar-button {
  min-width: 54px;
  height: var(--toolbar-button-height);
  padding: 0 10px;
  border: 1px solid rgba(211, 178, 91, 0.26);
  border-radius: 999px;
  background: rgba(10, 21, 18, 0.54);
  color: #d3b25b;
  font-size: var(--toolbar-button-font-size);
  font-weight: 700;
  line-height: 1;
}

@media (max-width: 767px) {
  .game-top-bar {
    --topbar-height: clamp(40px, 6.3dvh, 46px);
    --toolbar-top: clamp(3px, 0.6dvh, 5px);
    --toolbar-gap: 4px;
    --toolbar-button-height: clamp(22px, 2.9dvh, 24px);
    --toolbar-button-font-size: clamp(0.58rem, 0.95dvh, 0.62rem);
    --room-code-padding-inline: clamp(8px, 1vw, 10px);
    --room-code-padding-block: clamp(2px, 0.45dvh, 3px);
    padding-inline: 6px;
  }

  .game-top-bar__toolbar {
    right: 6px;
    display: flex;
  }

  .game-top-bar__toolbar-button {
    min-width: 44px;
    padding: 0 8px;
  }
}

@media (max-height: 680px) {
  .game-top-bar {
    --topbar-height: clamp(40px, 6.2dvh, 50px);
    --toolbar-top: clamp(3px, 0.5dvh, 4px);
    --toolbar-gap: 4px;
    --toolbar-button-height: clamp(22px, 2.7dvh, 24px);
    --toolbar-button-font-size: clamp(0.58rem, 0.9dvh, 0.62rem);
    --room-code-padding-block: clamp(2px, 0.4dvh, 3px);
  }

  .game-top-bar__toolbar {
    display: flex;
  }
}
</style>
