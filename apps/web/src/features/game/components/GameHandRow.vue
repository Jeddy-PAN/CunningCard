<script setup lang="ts">
import GameCard from "../../../components/game/GameCard.vue";

defineProps<{
  isAwaitingHandRebuild: boolean;
  rebuildCards: string[];
  rebuildSelectedIndexes: number[];
  localHandCards: string[];
  draftSelectedCardIndex: number | null;
  lockedSelectedCardIndex: number | null;
  isConnectionLocked: boolean;
}>();

const emit = defineEmits<{
  selectRebuildCard: [index: number];
  selectCard: [index: 0 | 1];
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
      <GameCard
        v-for="(card, index) in localHandCards"
        :key="`${card}-${index}`"
        :card="card"
        :selected="draftSelectedCardIndex === index"
        :locked="lockedSelectedCardIndex === index"
        :interactive="true"
        :disabled="lockedSelectedCardIndex !== null || isConnectionLocked"
        @click="emit('selectCard', index as 0 | 1)"
      />
    </template>
  </div>
</template>

<style scoped>
.game-hand-row {
  grid-area: hand;
  display: flex;
  justify-content: center;
  align-items: center;
  gap: clamp(4px, 0.7dvh, 8px);
  width: 100%;
  height: 100%;
  min-height: clamp(76px, 11.4dvh, 122px);
  padding: 1px 0;
}

.game-hand-row :deep(.game-card) {
  width: clamp(62px, 10.4dvh, 96px);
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

  .game-hand-row :deep(.game-card) {
    width: clamp(58px, 9.6dvh, 82px);
  }
}
</style>
