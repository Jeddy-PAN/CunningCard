<script setup lang="ts">
import AppButton from "../../../components/base/AppButton.vue";
import GameCard from "../../../components/game/GameCard.vue";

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

const rebuildFanAngles = [-7, -2.4, 2.4, 7];
</script>

<template>
  <div class="game-hand-row" :class="{ 'game-hand-row--rebuild': isAwaitingHandRebuild }">
    <template v-if="isAwaitingHandRebuild">
      <div class="game-hand-row__rebuild-fan">
        <div
          v-for="(card, index) in rebuildCards"
          :key="`rebuild-${card}-${index}`"
          class="game-hand-row__rebuild-slot"
          :class="{ 'game-hand-row__rebuild-slot--selected': rebuildSelectedIndexes.includes(index) }"
          :style="{ '--fan-angle': `${rebuildFanAngles[index] ?? 0}deg` }"
        >
          <span v-if="rebuildSelectedIndexes.includes(index)" class="game-hand-row__keep-pill">
            保留
          </span>
          <GameCard
            :card="card"
            :selected="rebuildSelectedIndexes.includes(index)"
            :interactive="true"
            :disabled="isConnectionLocked"
            @click="emit('selectRebuildCard', index)"
          />
        </div>
      </div>
    </template>

    <template v-else>
      <div class="game-hand-row__stage">
        <Transition name="play-pill">
          <div
            v-if="isCardSelectionPhase && canPlaySelectedCard"
            class="game-hand-row__play-floating"
          >
            <AppButton
              class="game-hand-row__play-button"
              label="确认出牌"
              tone="primary"
              @click="emit('playSelectedCard')"
            />
          </div>
        </Transition>

        <div class="game-hand-row__cards">
          <div
            v-for="(card, index) in localHandCards"
            :key="`${card}-${index}`"
            class="game-hand-row__card-slot"
            :class="{
              'game-hand-row__card-slot--left': index === 0,
              'game-hand-row__card-slot--right': index === 1,
              'game-hand-row__card-slot--selected': draftSelectedCardIndex === index,
              'game-hand-row__card-slot--locked': lockedSelectedCardIndex === index,
            }"
          >
            <GameCard
              :card="card"
              :selected="draftSelectedCardIndex === index"
              :locked="lockedSelectedCardIndex === index"
              :interactive="isCardSelectionPhase"
              :disabled="!isCardSelectionPhase || lockedSelectedCardIndex !== null || isConnectionLocked"
              @click="emit('selectCard', index as 0 | 1)"
              @dblclick="emit('playCard', index as 0 | 1)"
            />
          </div>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.game-hand-row {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
  height: 100%;
  min-height: clamp(78px, 11.8dvh, 126px);
}

.game-hand-row__stage {
  position: relative;
  display: flex;
  justify-content: center;
  align-items: center;
}

.game-hand-row__play-floating {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 10;
}

.game-hand-row__play-button {
  width: auto;
  min-width: clamp(92px, 14vw, 116px);
  --app-button-height: clamp(30px, 4dvh, 34px);
  --app-button-padding: 0 14px;
  --app-button-font-size: clamp(0.68rem, 1.15dvh, 0.76rem);
  border-radius: 999px;
  box-shadow: 0 10px 22px rgba(0, 0, 0, 0.48);
}

.game-hand-row__cards {
  display: flex;
  justify-content: center;
  align-items: center;
}

.game-hand-row__card-slot {
  animation: handCardDealIn 320ms cubic-bezier(0.22, 1, 0.36, 1) both;
  transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.game-hand-row__card-slot--left {
  animation-delay: 0ms;
  transform: rotate(-4.5deg) translateY(2px);
  margin-right: clamp(-8px, -0.6vw, -4px);
}

.game-hand-row__card-slot--right {
  animation-delay: 90ms;
  transform: rotate(4.5deg) translateY(2px);
  margin-left: clamp(-8px, -0.6vw, -4px);
}

@keyframes handCardDealIn {
  0% {
    opacity: 0;
    transform: translate(-36px, -18px) scale(0.86);
  }
  100% {
    opacity: 1;
  }
}

.game-hand-row__card-slot--selected {
  z-index: 4;
  transform: rotate(0deg) translateY(-13px) scale(1.06);
}

.game-hand-row__card-slot--locked {
  opacity: 0.88;
}

.game-hand-row__cards :deep(.game-card) {
  width: clamp(64px, 10.6dvh, 98px);
}

.game-hand-row__rebuild-fan {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: clamp(2px, 0.4vw, 6px);
  padding: 6px 12px;
  border-radius: 16px;
  background: rgba(6, 16, 12, 0.62);
  border: 1px solid rgba(211, 178, 91, 0.24);
}

.game-hand-row__rebuild-slot {
  position: relative;
  transform: rotate(var(--fan-angle, 0deg));
  transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1);
}

.game-hand-row__rebuild-slot--selected {
  z-index: 3;
  transform: rotate(0deg) translateY(-10px) scale(1.05);
}

.game-hand-row__rebuild-slot :deep(.game-card) {
  width: clamp(54px, 8.6dvh, 80px);
}

.game-hand-row__keep-pill {
  position: absolute;
  top: -8px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 4;
  padding: 2px 7px;
  border-radius: 999px;
  background: linear-gradient(180deg, #fae39c, #c99f3f);
  color: #161108;
  font-size: 0.54rem;
  font-weight: 800;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.4);
  pointer-events: none;
}

.play-pill-enter-active,
.play-pill-leave-active {
  transition: opacity 150ms ease, transform 150ms ease;
}

.play-pill-enter-from,
.play-pill-leave-to {
  opacity: 0;
  transform: translate(-50%, 6px);
}

@media (max-width: 767px) {
  .game-hand-row {
    min-height: clamp(70px, 10.6dvh, 92px);
    padding-top: 6px;
  }

  .game-hand-row__card-slot--selected {
    transform: rotate(0deg) translateY(-7px) scale(1.03);
  }

  .game-hand-row__cards :deep(.game-card) {
    width: clamp(56px, 9.2dvh, 78px);
  }

  .game-hand-row__rebuild-slot :deep(.game-card) {
    width: clamp(48px, 7.6dvh, 66px);
  }
}
</style>
