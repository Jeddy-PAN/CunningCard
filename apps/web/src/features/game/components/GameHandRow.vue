<script setup lang="ts">
import GameCard from "../../../components/game/GameCard.vue";
import AppButton from "../../../components/base/AppButton.vue";

defineProps<{
  isAwaitingHandRebuild: boolean;
  rebuildCards: string[];
  rebuildSelectedIndexes: number[];
  localHandCards: string[];
  draftSelectedCardIndex: number | null;
  lockedSelectedCardIndex: number | null;
  isConnectionLocked: boolean;
  isCardSelectionPhase: boolean;
  canPlaySelectedCard: boolean;
}>();

const emit = defineEmits<{
  selectRebuildCard: [index: number];
  selectCard: [index: 0 | 1];
  playCard: [index: 0 | 1];
  playSelectedCard: [];
}>();
</script>

<template>
  <div class="game-hand-row" :class="{ 'game-hand-row--rebuild': isAwaitingHandRebuild }">
    <template v-if="isAwaitingHandRebuild">
      <GameCard
        v-for="(card, index) in rebuildCards"
        :key="`rebuild-${card}-${index}`"
        :card="card"
        :selected="rebuildSelectedIndexes.includes(index)"
        :interactive="true"
        :disabled="isConnectionLocked"
        @click="emit('selectRebuildCard', index)"
      />
    </template>

    <template v-else>
      <div class="game-hand-row__cards">
        <GameCard
          v-for="(card, index) in localHandCards"
          :key="`${card}-${index}`"
          :card="card"
          :selected="draftSelectedCardIndex === index"
          :locked="lockedSelectedCardIndex === index"
          :interactive="isCardSelectionPhase"
          :disabled="!isCardSelectionPhase || lockedSelectedCardIndex !== null || isConnectionLocked"
          @click="emit('selectCard', index as 0 | 1)"
          @dblclick="emit('playCard', index as 0 | 1)"
        />
      </div>

      <AppButton
        v-if="isCardSelectionPhase"
        class="game-hand-row__play-button"
        label="出牌"
        :disabled="!canPlaySelectedCard"
        @click="emit('playSelectedCard')"
      />
    </template>
  </div>
</template>

<style scoped>
.game-hand-row {
  grid-area: hand;
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: clamp(4px, 0.7dvh, 8px);
  width: 100%;
  height: 100%;
  min-height: clamp(76px, 11.4dvh, 122px);
  padding: 1px 0;
}

.game-hand-row__cards {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: clamp(4px, 0.7dvh, 8px);
}

.game-hand-row__cards :deep(.game-card),
.game-hand-row > :deep(.game-card) {
  width: clamp(62px, 10.4dvh, 96px);
}

.game-hand-row :deep(.game-card--selected) {
  transform: translateY(-7px) scale(1.04);
  filter:
    drop-shadow(0 14px 22px rgba(211, 178, 91, 0.38))
    drop-shadow(0 0 14px rgba(243, 216, 141, 0.28));
}

.game-hand-row__play-button {
  position: absolute;
  left: calc(50% + clamp(62px, 10.4dvh, 96px) + clamp(24px, 3.4dvh, 36px));
  top: 50%;
  width: clamp(54px, 8.6dvh, 72px);
  transform: translateY(-50%);
  --app-button-height: clamp(28px, 4dvh, 34px);
  --app-button-padding: 0 clamp(8px, 1vw, 10px);
  --app-button-font-size: clamp(0.62rem, 1.05dvh, 0.72rem);
}

.game-hand-row--rebuild {
  background: rgba(211, 178, 91, 0.05);
  border-radius: 8px;
  padding: 8px;
}

@media (max-width: 767px) {
  .game-hand-row {
    min-height: clamp(68px, 10.2dvh, 88px);
    gap: clamp(3px, 0.5dvh, 6px);
  }

  .game-hand-row__cards :deep(.game-card),
  .game-hand-row > :deep(.game-card) {
    width: clamp(58px, 9.6dvh, 82px);
  }

  .game-hand-row__play-button {
    left: calc(50% + clamp(58px, 9.6dvh, 82px) + clamp(18px, 4.8vw, 28px));
    width: clamp(50px, 13vw, 60px);
  }
}
</style>
