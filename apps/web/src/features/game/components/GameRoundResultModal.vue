<script setup lang="ts">
import GameCard from "../../../components/game/GameCard.vue";
import type { ChallengeRevealNotice } from "../../../stores/game";
import { formatDeclareTypeLabel } from "../composables/useGamePageViewModel";

defineProps<{
  open: boolean;
  title: string;
  chipDelta: number;
  localChips: number | string;
  summary: string;
  challengeReveal?: ChallengeRevealNotice | null;
}>();

const emit = defineEmits<{
  dismiss: [];
}>();
</script>

<template>
  <section v-if="open" class="game-round-result__backdrop" @click="emit('dismiss')">
    <div class="game-round-result" @click.stop>
      <p class="game-round-result__eyebrow">本轮结算</p>
      <h2 class="game-round-result__title">{{ title }}</h2>

      <div class="game-round-result__stats">
        <article>
          <span>本轮筹码</span>
          <strong :class="{ 'is-positive': chipDelta > 0, 'is-negative': chipDelta < 0 }">
            {{ chipDelta > 0 ? `+${chipDelta}` : chipDelta }}
          </strong>
        </article>
        <article>
          <span>当前总筹码</span>
          <strong>{{ localChips }}</strong>
        </article>
      </div>

      <div v-if="challengeReveal && challengeReveal.handCards.length" class="game-round-result__challenge">
        <p class="game-round-result__challenge-meta">
          {{ challengeReveal.targetLabel }}强制亮牌 · 宣称
          <strong>{{ formatDeclareTypeLabel(challengeReveal.declaredType) }}</strong>
          / 实际
          <strong>{{ formatDeclareTypeLabel(challengeReveal.actualDeclareType) }}</strong>
        </p>
        <div class="game-round-result__challenge-cards">
          <GameCard
            v-for="(card, index) in challengeReveal.handCards"
            :key="`challenge-${card}-${index}`"
            :card="card"
          />
        </div>
      </div>

      <p class="game-round-result__summary">{{ summary }}</p>
      <button class="game-round-result__continue" type="button" @click="emit('dismiss')">
        点击继续 · 自动进入下一轮
      </button>
    </div>
  </section>
</template>

<style scoped>
.game-round-result__backdrop {
  position: fixed;
  inset: 0;
  z-index: 112;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(4, 9, 8, 0.48);
  backdrop-filter: blur(6px);
}

.game-round-result {
  width: min(100%, 420px);
  padding: 22px 20px 18px;
  border: 1px solid rgba(211, 178, 91, 0.28);
  border-radius: 24px;
  background:
    radial-gradient(circle at top, rgba(211, 178, 91, 0.14), transparent 58%),
    linear-gradient(180deg, rgba(18, 35, 28, 0.98), rgba(8, 18, 15, 0.98));
  box-shadow: 0 20px 52px rgba(0, 0, 0, 0.4);
  text-align: center;
  animation: roundResultPop 260ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes roundResultPop {
  0% {
    opacity: 0;
    transform: translateY(10px) scale(0.95);
  }
  100% {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

.game-round-result__eyebrow {
  margin: 0;
  color: rgba(243, 216, 141, 0.8);
  font-size: 0.74rem;
  font-weight: 900;
  letter-spacing: 0.12em;
}

.game-round-result__title {
  margin: 6px 0 0;
  color: #f3d88d;
  font-size: clamp(1.45rem, 4vw, 2rem);
  line-height: 1.1;
}

.game-round-result__stats {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin: 18px 0 14px;
}

.game-round-result__stats article {
  display: grid;
  gap: 6px;
  padding: 12px;
  border-radius: 16px;
  background: rgba(242, 239, 232, 0.06);
}

.game-round-result__stats span {
  color: rgba(242, 239, 232, 0.66);
  font-size: 0.72rem;
}

.game-round-result__stats strong {
  color: #f2efe8;
  font-size: clamp(1.18rem, 3.8vw, 1.55rem);
}

.game-round-result__stats strong.is-positive {
  color: #8ee0a1;
}

.game-round-result__stats strong.is-negative {
  color: #ff9c8e;
}

.game-round-result__summary {
  margin: 0;
  color: rgba(242, 239, 232, 0.84);
  font-size: 0.88rem;
  line-height: 1.45;
}

.game-round-result__challenge {
  display: grid;
  gap: 10px;
  margin-bottom: 12px;
  padding: 12px;
  border-radius: 16px;
  background: rgba(242, 239, 232, 0.05);
  border: 1px solid rgba(211, 178, 91, 0.18);
}

.game-round-result__challenge-meta {
  margin: 0;
  color: rgba(242, 239, 232, 0.78);
  font-size: 0.78rem;
}

.game-round-result__challenge-meta strong {
  color: #f3d88d;
}

.game-round-result__challenge-cards {
  display: flex;
  justify-content: center;
  gap: 10px;
}

.game-round-result__challenge-cards :deep(.game-card) {
  width: 64px;
}

.game-round-result__continue {
  margin-top: 14px;
  padding: 7px 16px;
  border-radius: 999px;
  border: 1px solid rgba(211, 178, 91, 0.34);
  background: rgba(211, 178, 91, 0.12);
  color: rgba(250, 227, 156, 0.92);
  font: inherit;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
  transition: background-color 150ms ease, border-color 150ms ease;
}

.game-round-result__continue:hover {
  border-color: rgba(250, 227, 156, 0.62);
  background: rgba(211, 178, 91, 0.22);
}
</style>
