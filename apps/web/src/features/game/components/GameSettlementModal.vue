<script setup lang="ts">
import AppButton from "../../../components/base/AppButton.vue";
import GameCard from "../../../components/game/GameCard.vue";
import type { ChallengeRevealNotice } from "../../../stores/game";
import { formatDeclareTypeLabel } from "../composables/useGamePageViewModel";

defineProps<{
  open: boolean;
  settlementTitle: string;
  settlementHint: string;
  localChips: number | string;
  opponentChips: number | string;
  localRematchRequested: boolean;
  isBotMatch?: boolean;
  challengeReveal?: ChallengeRevealNotice | null;
}>();

const emit = defineEmits<{
  requestRematch: [];
  cancelRematch: [];
  backToLanding: [];
}>();
</script>

<template>
  <section v-if="open" class="game-settlement-modal__backdrop">
    <div class="game-settlement-modal">
      <p class="game-settlement-modal__title">{{ settlementTitle }}</p>
      <p class="game-settlement-modal__hint">{{ settlementHint }}</p>
      <p v-if="isBotMatch" class="game-settlement-modal__bot-note">人机陪练局 · 不计入正式战绩</p>

      <div class="game-settlement-modal__grid">
        <article>
          <span>我的筹码</span>
          <strong>{{ localChips }}</strong>
        </article>
        <article>
          <span>对手筹码</span>
          <strong>{{ opponentChips }}</strong>
        </article>
      </div>

      <div v-if="challengeReveal && challengeReveal.handCards.length" class="game-settlement-modal__challenge">
        <p class="game-settlement-modal__challenge-meta">
          {{ challengeReveal.targetLabel }}强制亮牌 · 宣称
          <strong>{{ formatDeclareTypeLabel(challengeReveal.declaredType) }}</strong>
          / 实际
          <strong>{{ formatDeclareTypeLabel(challengeReveal.actualDeclareType) }}</strong>
        </p>
        <div class="game-settlement-modal__challenge-cards">
          <GameCard
            v-for="(card, index) in challengeReveal.handCards"
            :key="`settlement-challenge-${card}-${index}`"
            :card="card"
          />
        </div>
      </div>

      <div class="game-settlement-modal__actions">
        <AppButton
          :label="localRematchRequested ? '取消再来一局' : '再来一局'"
          :tone="localRematchRequested ? 'ghost' : 'primary'"
          @click="localRematchRequested ? emit('cancelRematch') : emit('requestRematch')"
        />
        <AppButton label="返回首页" tone="secondary" @click="emit('backToLanding')" />
      </div>
    </div>
  </section>
</template>

<style scoped>
.game-settlement-modal__backdrop {
  position: fixed;
  inset: 0;
  z-index: 110;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgba(4, 9, 8, 0.72);
  backdrop-filter: blur(10px);
}

.game-settlement-modal {
  width: min(100%, 420px);
  padding: 24px 20px 20px;
  border-radius: 24px;
  background: linear-gradient(180deg, rgba(18, 35, 28, 0.98), rgba(10, 21, 18, 0.98));
  border: 1px solid rgba(211, 178, 91, 0.2);
  box-shadow: 0 20px 50px rgba(0, 0, 0, 0.35);
  text-align: center;
}

.game-settlement-modal__title {
  margin: 0;
  color: #f3d88d;
  font-size: clamp(1.4rem, 5vw, 2rem);
  font-weight: 800;
}

.game-settlement-modal__hint {
  margin: 8px 0 0;
  color: rgba(242, 239, 232, 0.78);
  font-size: 0.9rem;
}

.game-settlement-modal__bot-note {
  display: inline-block;
  margin: 10px auto 0;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid rgba(211, 178, 91, 0.24);
  background: rgba(211, 178, 91, 0.08);
  color: rgba(243, 216, 141, 0.86);
  font-size: 0.74rem;
  font-weight: 700;
}

.game-settlement-modal__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  margin: 20px 0;
}

.game-settlement-modal__grid article {
  display: grid;
  gap: 6px;
  padding: 12px;
  border-radius: 16px;
  background: rgba(242, 239, 232, 0.04);
}

.game-settlement-modal__grid span {
  color: rgba(242, 239, 232, 0.7);
  font-size: 0.75rem;
}

.game-settlement-modal__grid strong {
  color: #f2efe8;
  font-size: clamp(1.2rem, 4vw, 1.6rem);
}

.game-settlement-modal__challenge {
  display: grid;
  gap: 8px;
  margin: 0 0 16px;
  padding: 12px;
  border-radius: 16px;
  background: rgba(242, 239, 232, 0.05);
  border: 1px solid rgba(211, 178, 91, 0.18);
}

.game-settlement-modal__challenge-meta {
  margin: 0;
  color: rgba(242, 239, 232, 0.78);
  font-size: 0.78rem;
}

.game-settlement-modal__challenge-meta strong {
  color: #f3d88d;
}

.game-settlement-modal__challenge-cards {
  display: flex;
  justify-content: center;
  gap: 10px;
}

.game-settlement-modal__challenge-cards :deep(.game-card) {
  width: 62px;
}

.game-settlement-modal__actions {
  display: flex;
  gap: 10px;
}

@media (max-width: 767px) {
  .game-settlement-modal {
    padding: 20px 16px 16px;
    border-radius: 20px;
  }

  .game-settlement-modal__grid {
    gap: 8px;
  }

  .game-settlement-modal__actions {
    flex-direction: column;
  }
}
</style>
