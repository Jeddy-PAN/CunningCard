<script setup lang="ts">
withDefaults(
  defineProps<{
    title: string;
    displayName: string;
    seat: string;
    statusLabel: string;
    chips: number | string;
    currentBet: number | string;
    challengeCount: number | string;
    declareTypeLabel: string;
    isSelf?: boolean;
    isCurrentTurn?: boolean;
    isDisconnected?: boolean;
  }>(),
  {
    isSelf: false,
    isCurrentTurn: false,
    isDisconnected: false,
  },
);
</script>

<template>
  <section
    class="player-seat-panel"
    :class="{
      'player-seat-panel--self': isSelf,
      'player-seat-panel--turn': isCurrentTurn,
      'player-seat-panel--disconnected': isDisconnected,
    }"
  >
    <div class="player-seat-panel__header">
      <div>
        <p class="player-seat-panel__eyebrow">{{ title }}</p>
        <h3>{{ displayName || "-" }}</h3>
      </div>
      <span class="player-seat-panel__seat">座位 {{ seat || "-" }}</span>
    </div>

    <div class="player-seat-panel__grid">
      <p><span>状态</span><strong>{{ statusLabel }}</strong></p>
      <p><span>筹码</span><strong>{{ chips }}</strong></p>
      <p><span>下注</span><strong>{{ currentBet }}</strong></p>
      <p><span>质疑</span><strong>{{ challengeCount }}</strong></p>
      <p class="player-seat-panel__declare"><span>宣称</span><strong>{{ declareTypeLabel }}</strong></p>
    </div>
  </section>
</template>

<style scoped>
.player-seat-panel {
  display: grid;
  gap: 14px;
  padding: 18px;
  border-radius: 22px;
  border: 1px solid rgba(242, 239, 232, 0.1);
  background: linear-gradient(180deg, rgba(16, 31, 27, 0.92), rgba(8, 19, 17, 0.82));
  box-shadow: 0 18px 36px rgba(0, 0, 0, 0.22);
}

.player-seat-panel--self {
  border-color: rgba(211, 178, 91, 0.26);
}

.player-seat-panel--turn {
  box-shadow:
    0 18px 36px rgba(0, 0, 0, 0.22),
    0 0 0 2px rgba(211, 178, 91, 0.18);
}

.player-seat-panel--disconnected {
  border-color: rgba(209, 97, 70, 0.32);
}

.player-seat-panel__header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
}

.player-seat-panel__eyebrow {
  margin: 0 0 4px;
  color: rgba(211, 178, 91, 0.92);
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

.player-seat-panel__header h3 {
  margin: 0;
  font-size: 1.05rem;
}

.player-seat-panel__seat {
  padding: 6px 10px;
  border-radius: 999px;
  background: rgba(242, 239, 232, 0.06);
  color: rgba(242, 239, 232, 0.72);
  font-size: 0.8rem;
}

.player-seat-panel__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 12px;
}

.player-seat-panel__grid p {
  display: grid;
  gap: 2px;
  margin: 0;
}

.player-seat-panel__grid span {
  color: rgba(242, 239, 232, 0.58);
  font-size: 0.8rem;
}

.player-seat-panel__grid strong {
  color: #f2efe8;
  font-size: 0.98rem;
}

.player-seat-panel__declare {
  grid-column: 1 / -1;
}
</style>
