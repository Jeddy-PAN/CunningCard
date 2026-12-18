<script setup lang="ts">
import { computed, ref, watch } from "vue";

import AppButton from "../../../components/base/AppButton.vue";
import AppModal from "../../../components/base/AppModal.vue";
import AudioSettingsPanel from "../../../components/audio/AudioSettingsPanel.vue";
import GameCard from "../../../components/game/GameCard.vue";
import type { GameLogEntry } from "../../../stores/game";
import RulesModalContent from "../../rules/components/RulesModalContent.vue";

const props = defineProps<{
  isSettingsModalOpen: boolean;
  isMatchModalOpen: boolean;
  isRulesModalOpen: boolean;
  isLogModalOpen: boolean;
  isDiscardModalOpen: boolean;
  isQuitModalOpen: boolean;
  logEntries: GameLogEntry[];
  discardCount: number | string;
  discardCards: string[];
}>();

const emit = defineEmits<{
  closeSettings: [];
  closeMatch: [];
  closeRules: [];
  closeLog: [];
  closeDiscard: [];
  closeQuit: [];
  openRules: [];
  openLog: [];
  openDiscard: [];
  openQuit: [];
  backToGame: [];
  quitMatch: [];
}>();

const LOW_RANKS = new Set(["2", "3", "4", "5", "6", "7"]);
const TOTAL_HIGH_DECK_CARDS = 28;
const TOTAL_LOW_DECK_CARDS = 24;

type DiscardFilter = "all" | "high" | "low";
const discardFilter = ref<DiscardFilter>("all");

function isLowDiscardCard(card: string) {
  return LOW_RANKS.has(card.slice(1).toUpperCase());
}

const highDiscardCards = computed(() => props.discardCards.filter((card) => !isLowDiscardCard(card)));
const lowDiscardCards = computed(() => props.discardCards.filter((card) => isLowDiscardCard(card)));

const remainingHighCount = computed(() => Math.max(0, TOTAL_HIGH_DECK_CARDS - highDiscardCards.value.length));
const remainingLowCount = computed(() => Math.max(0, TOTAL_LOW_DECK_CARDS - lowDiscardCards.value.length));

const filteredDiscardCards = computed(() => {
  if (discardFilter.value === "high") {
    return highDiscardCards.value;
  }
  if (discardFilter.value === "low") {
    return lowDiscardCards.value;
  }
  return props.discardCards;
});

watch(
  () => props.isDiscardModalOpen,
  (isOpen) => {
    if (!isOpen) {
      discardFilter.value = "all";
    }
  },
);
</script>

<template>
  <AppModal
    :open="isSettingsModalOpen"
    content-align="center"
    :show-close-button="false"
    @close="emit('closeSettings')"
  >
    <div class="game-utility-modals__hub-card">
      <button class="game-utility-modals__close" type="button" @click="emit('closeSettings')">
        关闭
      </button>
      <h2>设置</h2>
      <AudioSettingsPanel />
      <div class="game-utility-modals__hub-actions">
        <AppButton label="规则" tone="secondary" @click="emit('openRules')" />
        <AppButton label="退出比赛" @click="emit('openQuit')" />
      </div>
    </div>
  </AppModal>

  <AppModal
    :open="isMatchModalOpen"
    content-align="center"
    :show-close-button="false"
    @close="emit('closeMatch')"
  >
    <div class="game-utility-modals__hub-card">
      <button class="game-utility-modals__close" type="button" @click="emit('closeMatch')">
        关闭
      </button>
      <h2>对局</h2>
      <div class="game-utility-modals__hub-actions">
        <AppButton label="对局记录" tone="secondary" @click="emit('openLog')" />
        <AppButton label="弃牌堆" tone="secondary" @click="emit('openDiscard')" />
      </div>
    </div>
  </AppModal>

  <AppModal
    :open="isRulesModalOpen"
    content-align="center"
    :show-close-button="false"
    @close="emit('closeRules')"
  >
    <div class="game-utility-modals__content-card game-utility-modals__content-card--rules">
      <button class="game-utility-modals__close" type="button" @click="emit('closeRules')">
        关闭
      </button>
      <h2>规则</h2>
      <div class="game-utility-modals__rules-panel">
        <RulesModalContent />
      </div>
    </div>
  </AppModal>

  <AppModal
    :open="isLogModalOpen"
    content-align="center"
    :show-close-button="false"
    @close="emit('closeLog')"
  >
    <div class="game-utility-modals__content-card">
      <button class="game-utility-modals__close" type="button" @click="emit('closeLog')">
        关闭
      </button>
      <h2>对局记录</h2>
      <div class="game-utility-modals__list">
        <p v-if="!logEntries.length" class="game-utility-modals__item">暂无记录</p>
        <p v-for="entry in logEntries" :key="entry.id" class="game-utility-modals__item">
          {{ entry.text }}
        </p>
      </div>
    </div>
  </AppModal>

  <AppModal
    :open="isDiscardModalOpen"
    content-align="center"
    :show-close-button="false"
    @close="emit('closeDiscard')"
  >
    <div class="game-utility-modals__content-card game-utility-modals__content-card--discard">
      <button class="game-utility-modals__close" type="button" @click="emit('closeDiscard')">
        关闭
      </button>
      <h2>弃牌堆</h2>
      <p>当前累计弃牌数量（洗回牌库后清空）</p>
      <strong class="game-utility-modals__discard-count">{{ discardCount }}</strong>
      <div class="game-utility-modals__discard-summary">
        <article class="game-utility-modals__summary-card">
          <span>上等牌 8-A</span>
          <strong>已弃 {{ highDiscardCards.length }} / 剩 {{ remainingHighCount }}</strong>
        </article>
        <article class="game-utility-modals__summary-card">
          <span>下等牌 2-7</span>
          <strong>已弃 {{ lowDiscardCards.length }} / 剩 {{ remainingLowCount }}</strong>
        </article>
      </div>
      <div v-if="discardCards.length" class="game-utility-modals__discard-filters">
        <button
          class="game-utility-modals__filter-pill"
          :class="{ 'is-active': discardFilter === 'all' }"
          type="button"
          @click="discardFilter = 'all'"
        >
          全部 ({{ discardCards.length }})
        </button>
        <button
          class="game-utility-modals__filter-pill"
          :class="{ 'is-active': discardFilter === 'high' }"
          type="button"
          @click="discardFilter = 'high'"
        >
          上等 8-A ({{ highDiscardCards.length }})
        </button>
        <button
          class="game-utility-modals__filter-pill"
          :class="{ 'is-active': discardFilter === 'low' }"
          type="button"
          @click="discardFilter = 'low'"
        >
          下等 2-7 ({{ lowDiscardCards.length }})
        </button>
      </div>
      <div v-if="filteredDiscardCards.length" class="game-utility-modals__discard-grid">
        <GameCard
          v-for="(card, index) in filteredDiscardCards"
          :key="`discard-${card}-${index}`"
          :card="card"
        />
      </div>
      <p v-else class="game-utility-modals__discard-empty">
        {{ discardCards.length ? "该分类暂无弃牌" : "当前暂无弃牌" }}
      </p>
    </div>
  </AppModal>

  <AppModal
    :open="isQuitModalOpen"
    content-align="center"
    :show-close-button="false"
    @close="emit('closeQuit')"
  >
    <div class="game-utility-modals__content-card game-utility-modals__content-card--quit">
      <button class="game-utility-modals__close" type="button" @click="emit('closeQuit')">
        关闭
      </button>
      <h2>确认退出比赛？</h2>
      <div class="game-utility-modals__actions">
        <AppButton label="继续对局" tone="secondary" @click="emit('backToGame')" />
        <AppButton label="退出比赛" @click="emit('quitMatch')" />
      </div>
    </div>
  </AppModal>
</template>

<style scoped>
.game-utility-modals__hub-card,
.game-utility-modals__content-card {
  position: relative;
  padding: 20px 20px 20px;
  border-radius: 20px;
  background: rgba(10, 21, 18, 0.97);
  border: 1px solid rgba(211, 178, 91, 0.18);
  box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35);
}

.game-utility-modals__hub-card,
.game-utility-modals__content-card {
  display: grid;
  gap: 14px;
}

.game-utility-modals__hub-card {
  width: min(100%, 440px);
}

.game-utility-modals__content-card {
  width: min(100%, 680px);
}

.game-utility-modals__content-card--rules {
  max-height: min(82dvh, 760px);
}

.game-utility-modals__content-card--discard,
.game-utility-modals__content-card--quit {
  width: min(100%, 480px);
}

.game-utility-modals__close {
  position: absolute;
  top: 14px;
  right: 14px;
  min-height: 32px;
  padding: 0 12px;
  border: 1px solid rgba(211, 178, 91, 0.24);
  border-radius: 999px;
  background: rgba(10, 21, 18, 0.88);
  color: rgba(242, 239, 232, 0.9);
  font-size: 0.78rem;
  line-height: 1;
  backdrop-filter: blur(8px);
  cursor: pointer;
}

.game-utility-modals__hub-card h2,
.game-utility-modals__content-card h2,
.game-utility-modals__content-card p {
  margin: 0;
}

.game-utility-modals__hub-card h2,
.game-utility-modals__content-card h2 {
  color: #f2efe8;
  font-size: 1rem;
  padding-right: 88px;
  line-height: 1.2;
}

.game-utility-modals__content-card p {
  color: rgba(242, 239, 232, 0.76);
  font-size: 0.8rem;
  line-height: 1.45;
}

.game-utility-modals__hub-actions,
.game-utility-modals__actions {
  display: flex;
  gap: 10px;
}

.game-utility-modals__hub-actions {
  flex-direction: column;
}

.game-utility-modals__rules-panel {
  max-height: min(56dvh, 520px);
  overflow: auto;
  padding-right: 4px;
}

.game-utility-modals__list {
  display: flex;
  flex-direction: column;
  gap: 8px;
  max-height: min(48dvh, 360px);
  overflow: auto;
}

.game-utility-modals__item {
  margin: 0;
  padding: 8px 10px;
  border-radius: 10px;
  background: rgba(242, 239, 232, 0.04);
  color: rgba(242, 239, 232, 0.88);
  font-size: 0.85rem;
  line-height: 1.4;
}

.game-utility-modals__content-card--discard {
  justify-items: center;
  text-align: center;
}

.game-utility-modals__discard-count {
  display: inline-block;
  min-width: 104px;
  padding: 12px 20px;
  border-radius: 999px;
  background: rgba(211, 178, 91, 0.12);
  color: #f3d88d;
  font-size: clamp(1.6rem, 5vw, 2.4rem);
}

.game-utility-modals__discard-summary {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
  width: 100%;
}

.game-utility-modals__summary-card {
  display: grid;
  gap: 4px;
  padding: 9px 10px;
  border-radius: 12px;
  background: rgba(242, 239, 232, 0.05);
  border: 1px solid rgba(211, 178, 91, 0.16);
}

.game-utility-modals__summary-card span {
  color: rgba(242, 239, 232, 0.68);
  font-size: 0.72rem;
}

.game-utility-modals__summary-card strong {
  color: #fae39c;
  font-size: 0.84rem;
  font-variant-numeric: tabular-nums;
}

.game-utility-modals__discard-filters {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
}

.game-utility-modals__filter-pill {
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid rgba(211, 178, 91, 0.24);
  background: rgba(242, 239, 232, 0.04);
  color: rgba(242, 239, 232, 0.76);
  font: inherit;
  font-size: 0.74rem;
  font-weight: 700;
  cursor: pointer;
}

.game-utility-modals__filter-pill.is-active {
  border-color: rgba(250, 227, 156, 0.58);
  background: rgba(211, 178, 91, 0.2);
  color: #fae39c;
}

.game-utility-modals__discard-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(58px, 1fr));
  gap: 8px;
  width: 100%;
  max-height: min(44dvh, 320px);
  overflow: auto;
  padding: 4px;
}

.game-utility-modals__discard-grid :deep(.game-card) {
  width: 100%;
}

.game-utility-modals__discard-empty {
  color: rgba(242, 239, 232, 0.62);
}

.game-utility-modals__actions {
  justify-content: flex-end;
}

@media (max-width: 767px) {
  .game-utility-modals__hub-card,
  .game-utility-modals__content-card {
    padding: 18px 16px 16px;
    border-radius: 16px;
  }

  .game-utility-modals__close {
    top: 12px;
    right: 12px;
    min-height: 30px;
    font-size: 0.72rem;
  }

  .game-utility-modals__hub-card h2,
  .game-utility-modals__content-card h2 {
    padding-right: 76px;
  }

  .game-utility-modals__actions {
    flex-direction: column;
  }
}
</style>
