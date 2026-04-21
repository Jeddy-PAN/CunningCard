<script setup lang="ts">
import AppButton from "../../../components/base/AppButton.vue";

defineProps<{
  open: boolean;
  settlementTitle: string;
  settlementHint: string;
  localChips: number | string;
  opponentChips: number | string;
  localRematchRequested: boolean;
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
