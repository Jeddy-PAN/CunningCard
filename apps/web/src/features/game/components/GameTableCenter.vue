<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from "vue";

import PokerChipStack from "../../../components/game/PokerChipStack.vue";

const props = withDefaults(
  defineProps<{
    countdown?: number | string;
    rawCountdown?: number;
    phaseLabel: string;
    notice: string;
    opponentBet: number;
    localBet: number;
    potAmount: number;
  }>(),
  {
    countdown: "-",
    rawCountdown: 0,
  },
);

const isPotPulsing = ref(false);
let potPulseTimer: ReturnType<typeof setTimeout> | null = null;

watch(
  () => props.potAmount,
  (nextPot, prevPot) => {
    if (prevPot !== undefined && nextPot > prevPot) {
      if (potPulseTimer) {
        clearTimeout(potPulseTimer);
      }
      isPotPulsing.value = true;
      potPulseTimer = setTimeout(() => {
        isPotPulsing.value = false;
        potPulseTimer = null;
      }, 420);
    }
  },
);

onBeforeUnmount(() => {
  if (potPulseTimer) {
    clearTimeout(potPulseTimer);
    potPulseTimer = null;
  }
});
</script>

<template>
  <div class="game-table-center">
    <div class="game-table-center__bet-lane game-table-center__bet-lane--opponent">
      <Transition name="bet-chip-opponent">
        <div v-if="opponentBet > 0" class="game-table-center__bet-pill">
          <PokerChipStack :amount="opponentBet" size="sm" :max-chips="5" />
          <div class="game-table-center__bet-copy">
            <span>对手下注</span>
            <strong>{{ opponentBet }}</strong>
          </div>
        </div>
      </Transition>
    </div>

    <div class="game-table-center__pot-stage">
      <div
        class="game-table-center__pot-tray"
        :class="{ 'game-table-center__pot-tray--pulse': isPotPulsing }"
      >
        <PokerChipStack :amount="potAmount" size="md" :max-chips="7" />
        <div class="game-table-center__pot-meta">
          <span class="game-table-center__pot-label">底池 POT</span>
          <strong class="game-table-center__pot-value">{{ potAmount }}</strong>
        </div>
      </div>

      <div class="game-table-center__status-capsule">
        <span class="game-table-center__phase-tag">{{ phaseLabel }}</span>
        <span class="game-table-center__notice">{{ notice }}</span>
        <strong
          v-if="rawCountdown > 0"
          class="game-table-center__timer-badge"
          :class="{ 'game-table-center__timer-badge--urgent': rawCountdown <= 5 }"
        >
          {{ countdown }}s
        </strong>
      </div>
    </div>

    <div class="game-table-center__bet-lane game-table-center__bet-lane--local">
      <Transition name="bet-chip-local">
        <div v-if="localBet > 0" class="game-table-center__bet-pill">
          <PokerChipStack :amount="localBet" size="sm" :max-chips="5" />
          <div class="game-table-center__bet-copy">
            <span>我方下注</span>
            <strong>{{ localBet }}</strong>
          </div>
        </div>
      </Transition>
    </div>
  </div>
</template>

<style scoped>
.game-table-center {
  width: 100%;
  height: 100%;
  display: grid;
  grid-template-rows: minmax(28px, 1fr) auto minmax(28px, 1fr);
  align-items: center;
  justify-items: center;
  gap: clamp(4px, 0.7dvh, 8px);
}

.game-table-center__bet-lane {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: clamp(26px, 3.6dvh, 34px);
}

.game-table-center__bet-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 3px 12px 3px 8px;
  border-radius: 999px;
  background: rgba(5, 14, 10, 0.62);
  border: 1px solid rgba(211, 178, 91, 0.24);
  box-shadow: 0 6px 14px rgba(0, 0, 0, 0.28);
}

.game-table-center__bet-copy {
  display: inline-flex;
  align-items: baseline;
  gap: 5px;
  white-space: nowrap;
}

.game-table-center__bet-copy span {
  color: rgba(244, 239, 226, 0.64);
  font-size: clamp(0.56rem, 0.95dvh, 0.64rem);
  font-weight: 600;
}

.game-table-center__bet-copy strong {
  color: #fae39c;
  font-size: clamp(0.76rem, 1.35dvh, 0.9rem);
  font-weight: 800;
  font-variant-numeric: tabular-nums;
}

.game-table-center__pot-stage {
  display: grid;
  justify-items: center;
  gap: clamp(6px, 1dvh, 9px);
}

.game-table-center__pot-tray {
  display: inline-flex;
  align-items: center;
  gap: clamp(10px, 1.4vw, 14px);
  padding: clamp(7px, 1dvh, 10px) clamp(16px, 2.4vw, 24px);
  border-radius: 999px;
  border: 1px solid rgba(211, 178, 91, 0.42);
  background:
    radial-gradient(circle at top, rgba(250, 227, 156, 0.14), transparent 60%),
    linear-gradient(180deg, rgba(10, 28, 21, 0.88), rgba(5, 14, 10, 0.92));
  box-shadow:
    inset 0 1px 0 rgba(250, 227, 156, 0.18),
    0 12px 26px rgba(0, 0, 0, 0.36);
  transition: transform 220ms ease, box-shadow 220ms ease;
}

.game-table-center__pot-tray--pulse {
  animation: potTrayPulse 420ms cubic-bezier(0.22, 1, 0.36, 1);
}

@keyframes potTrayPulse {
  0% {
    transform: scale(1);
  }
  45% {
    transform: scale(1.07);
    box-shadow:
      inset 0 1px 0 rgba(255, 240, 194, 0.42),
      0 0 26px rgba(250, 227, 156, 0.45);
  }
  100% {
    transform: scale(1);
  }
}

.bet-chip-opponent-enter-active,
.bet-chip-opponent-leave-active,
.bet-chip-local-enter-active,
.bet-chip-local-leave-active {
  transition: opacity 220ms ease, transform 240ms cubic-bezier(0.22, 1, 0.36, 1);
}

.bet-chip-opponent-enter-from,
.bet-chip-opponent-leave-to {
  opacity: 0;
  transform: translateY(-14px) scale(0.92);
}

.bet-chip-local-enter-from,
.bet-chip-local-leave-to {
  opacity: 0;
  transform: translateY(14px) scale(0.92);
}

.game-table-center__pot-meta {
  display: grid;
  gap: 1px;
  justify-items: start;
}

.game-table-center__pot-label {
  color: rgba(250, 227, 156, 0.72);
  font-size: clamp(0.52rem, 0.88dvh, 0.6rem);
  font-weight: 800;
  letter-spacing: 0.12em;
}

.game-table-center__pot-value {
  color: #fae39c;
  font-size: clamp(1.15rem, 2.6dvh, 1.65rem);
  font-weight: 900;
  line-height: 1;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 2px 10px rgba(211, 178, 91, 0.32);
}

.game-table-center__status-capsule {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  max-width: min(86vw, 440px);
  padding: 4px 12px;
  border-radius: 999px;
  background: rgba(5, 14, 11, 0.68);
  border: 1px solid rgba(211, 178, 91, 0.2);
}

.game-table-center__phase-tag {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(211, 178, 91, 0.16);
  color: #fae39c;
  font-size: clamp(0.56rem, 0.92dvh, 0.64rem);
  font-weight: 800;
  white-space: nowrap;
}

.game-table-center__notice {
  color: rgba(244, 239, 226, 0.92);
  font-size: clamp(0.64rem, 1.15dvh, 0.76rem);
  font-weight: 700;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.game-table-center__timer-badge {
  color: #fae39c;
  font-size: clamp(0.68rem, 1.2dvh, 0.8rem);
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.game-table-center__timer-badge--urgent {
  color: #ff7a6b;
  text-shadow: 0 0 8px rgba(255, 92, 92, 0.45);
}

@media (max-width: 767px) {
  .game-table-center__pot-tray {
    padding: 6px 14px;
    gap: 9px;
  }

  .game-table-center__status-capsule {
    padding: 3px 10px;
    gap: 5px;
  }
}
</style>
