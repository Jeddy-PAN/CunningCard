<script setup lang="ts">
import cardBackPrimary from "../../../assets/game/cards/card_back_primary.png";
import GameCard from "../../../components/game/GameCard.vue";

defineProps<{
  topDiscardCard: string | null;
  discardCount: number;
}>();

const emit = defineEmits<{
  openDiscard: [];
}>();
</script>

<template>
  <aside class="game-deck-dock">
    <div class="game-deck-dock__stack" title="发牌牌库">
      <img :src="cardBackPrimary" alt="" class="game-deck-dock__layer game-deck-dock__layer--3" />
      <img :src="cardBackPrimary" alt="" class="game-deck-dock__layer game-deck-dock__layer--2" />
      <img :src="cardBackPrimary" alt="" class="game-deck-dock__layer game-deck-dock__layer--1" />
      <span class="game-deck-dock__tag">牌库</span>
    </div>

    <button
      class="game-deck-dock__discard-button"
      type="button"
      title="查看公开弃牌堆"
      @click="emit('openDiscard')"
    >
      <GameCard v-if="topDiscardCard" :card="topDiscardCard" />
      <div v-else class="game-deck-dock__discard-empty">空</div>
      <span class="game-deck-dock__discard-count">{{ discardCount }}</span>
      <span class="game-deck-dock__tag">弃牌</span>
    </button>
  </aside>
</template>

<style scoped>
.game-deck-dock {
  position: absolute;
  left: clamp(16px, 2.6vw, 34px);
  top: 50%;
  transform: translateY(-50%);
  z-index: 6;
  display: grid;
  gap: clamp(18px, 2.8dvh, 26px);
  justify-items: center;
}

.game-deck-dock__stack,
.game-deck-dock__discard-button {
  position: relative;
  width: clamp(40px, 5.6dvh, 54px);
  aspect-ratio: 63 / 88;
}

.game-deck-dock__layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 6px;
  filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.52));
}

.game-deck-dock__layer--3 {
  transform: translate(-3px, -3px);
  opacity: 0.7;
}

.game-deck-dock__layer--2 {
  transform: translate(-1.5px, -1.5px);
  opacity: 0.85;
}

.game-deck-dock__discard-button {
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  transition: transform 150ms ease;
}

.game-deck-dock__discard-button:hover {
  transform: translateY(-2px);
}

.game-deck-dock__discard-button :deep(.game-card) {
  width: 100%;
  pointer-events: none;
}

.game-deck-dock__discard-empty {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  border-radius: 8px;
  border: 1px dashed rgba(211, 178, 91, 0.3);
  background: rgba(6, 17, 13, 0.55);
  color: rgba(244, 239, 226, 0.48);
  font-size: 0.62rem;
}

.game-deck-dock__discard-count {
  position: absolute;
  top: -6px;
  right: -7px;
  min-width: 19px;
  height: 19px;
  padding: 0 5px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: linear-gradient(180deg, #fae39c, #c59835);
  border: 1px solid #fff3ca;
  color: #161108;
  font-size: 0.62rem;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
}

.game-deck-dock__tag {
  position: absolute;
  left: 50%;
  bottom: -14px;
  transform: translateX(-50%);
  color: rgba(250, 227, 156, 0.72);
  font-size: 0.54rem;
  font-weight: 700;
  white-space: nowrap;
}

@media (max-width: 767px) {
  .game-deck-dock {
    left: 10px;
    gap: 22px;
  }

  .game-deck-dock__stack,
  .game-deck-dock__discard-button {
    width: clamp(30px, 4.3dvh, 38px);
  }
}
</style>
