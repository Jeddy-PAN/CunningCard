<script setup lang="ts">
import { DeclareType, MIN_RAISE_AMOUNT, RoundPhase } from "@cunning-card/shared";
import { computed, ref, watch } from "vue";

import AppButton from "../../../components/base/AppButton.vue";

const props = defineProps<{
  currentPhase: RoundPhase | null;
  isAwaitingHandRebuild: boolean;
  rebuildSelectedCount: number;
  rebuildKeepCount: number;
  canSubmitRebuild: boolean;
  submittedDeclareType: DeclareType | null;
  draftDeclareType: DeclareType | null;
  selectedCardIndex: number | null;
  isConnectionLocked: boolean;
  canPickDeclare: boolean;
  canSubmitDeclare: boolean;
  canCheck: boolean;
  canCall: boolean;
  canRaise: boolean;
  canChallenge: boolean;
  canFold: boolean;
  betDiff: number;
  localBet: number;
  localChallengeCount: number;
  potAmount: number;
  maxRaiseAmount: number;
  opponentDeclaredLabel?: string;
  centerNotice: string;
}>();

const emit = defineEmits<{
  pickDeclareType: [declareType: DeclareType];
  submitDeclare: [];
  submitRebuild: [];
  check: [];
  call: [];
  challenge: [];
  fold: [];
  raise: [amount: number];
}>();

const declareOptions = [
  { label: "双高", hint: "8 - A", value: DeclareType.DoubleHigh },
  { label: "混合", hint: "一高一低", value: DeclareType.Mixed },
  { label: "双低", hint: "2 - 7", value: DeclareType.DoubleLow },
];

const isRaisePopoverOpen = ref(false);
const isChallengePopoverOpen = ref(false);
const sliderRaiseAmount = ref(MIN_RAISE_AMOUNT);

const safeMaxRaise = computed(() => Math.max(MIN_RAISE_AMOUNT, props.maxRaiseAmount));

const clampedRaiseAmount = computed(() =>
  Math.min(
    Math.max(MIN_RAISE_AMOUNT, Math.trunc(sliderRaiseAmount.value || MIN_RAISE_AMOUNT)),
    safeMaxRaise.value,
  ),
);

const sliderProgressPercent = computed(() => {
  if (safeMaxRaise.value <= MIN_RAISE_AMOUNT) {
    return 100;
  }

  return (
    ((clampedRaiseAmount.value - MIN_RAISE_AMOUNT) / (safeMaxRaise.value - MIN_RAISE_AMOUNT)) * 100
  );
});

const halfPotRaise = computed(() => {
  if (props.maxRaiseAmount < 2) {
    return 0;
  }

  const target = Math.max(MIN_RAISE_AMOUNT, Math.floor(Math.max(2, props.potAmount) / 2));
  return Math.min(target, props.maxRaiseAmount);
});

const isAllInRaise = computed(
  () => props.maxRaiseAmount >= MIN_RAISE_AMOUNT && clampedRaiseAmount.value === props.maxRaiseAmount,
);

const callButtonLabel = computed(() => (props.betDiff > 0 ? `跟注 ${props.betDiff}` : "跟注"));

const raisePreviewText = computed(() => {
  const totalCommit = props.betDiff + clampedRaiseAmount.value;
  if (props.betDiff > 0) {
    return `含跟注 ${props.betDiff} · 共投入 ${totalCommit}`;
  }

  return `加注后底池 ${props.potAmount + clampedRaiseAmount.value}`;
});

function clampRaiseValue(nextValue: number) {
  return Math.min(Math.max(MIN_RAISE_AMOUNT, Math.trunc(nextValue)), safeMaxRaise.value);
}

function toggleRaisePopover() {
  if (!props.canRaise || props.maxRaiseAmount < MIN_RAISE_AMOUNT) {
    return;
  }

  isChallengePopoverOpen.value = false;
  if (!isRaisePopoverOpen.value) {
    sliderRaiseAmount.value = MIN_RAISE_AMOUNT;
  }

  isRaisePopoverOpen.value = !isRaisePopoverOpen.value;
}

function toggleChallengePopover() {
  if (!props.canChallenge) {
    return;
  }

  isRaisePopoverOpen.value = false;
  isChallengePopoverOpen.value = !isChallengePopoverOpen.value;
}

function closeChallengePopover() {
  isChallengePopoverOpen.value = false;
}

function handleConfirmChallenge() {
  if (!props.canChallenge) {
    return;
  }

  isChallengePopoverOpen.value = false;
  emit("challenge");
}

function closeRaisePopover() {
  isRaisePopoverOpen.value = false;
}

function stepRaiseAmount(delta: number) {
  sliderRaiseAmount.value = clampRaiseValue(clampedRaiseAmount.value + delta);
}

function setRaisePreset(amount: number) {
  if (amount < MIN_RAISE_AMOUNT) {
    return;
  }

  sliderRaiseAmount.value = clampRaiseValue(amount);
}

function handleConfirmRaise() {
  if (!props.canRaise) {
    return;
  }

  const amount = clampRaiseValue(clampedRaiseAmount.value);
  if (amount < MIN_RAISE_AMOUNT || amount > props.maxRaiseAmount) {
    return;
  }

  emit("raise", amount);
  isRaisePopoverOpen.value = false;
}

watch(
  () => [props.canRaise, props.maxRaiseAmount, props.canChallenge, props.currentPhase] as const,
  ([canRaise, maxRaise, canChallenge, phase]) => {
    if (!canChallenge || phase !== RoundPhase.Betting) {
      isChallengePopoverOpen.value = false;
    }

    if (!canRaise || maxRaise < MIN_RAISE_AMOUNT || phase !== RoundPhase.Betting) {
      isRaisePopoverOpen.value = false;
      sliderRaiseAmount.value = MIN_RAISE_AMOUNT;
      return;
    }

    sliderRaiseAmount.value = clampRaiseValue(sliderRaiseAmount.value);
  },
);
</script>

<template>
  <section class="game-action-panel">
    <template v-if="isAwaitingHandRebuild">
      <div class="game-action-panel__row game-action-panel__row--rebuild">
        <div class="game-action-panel__metric">
          <span>重组阶段</span>
          <strong>4 选 2</strong>
        </div>
        <div class="game-action-panel__metric">
          <span>已选</span>
          <strong>{{ rebuildSelectedCount }}</strong>
        </div>
        <div class="game-action-panel__metric">
          <span>需保留</span>
          <strong>{{ rebuildKeepCount }}</strong>
        </div>
        <AppButton label="确认保留" :disabled="!canSubmitRebuild" @click="emit('submitRebuild')" />
      </div>
    </template>

    <template v-else-if="currentPhase === RoundPhase.Declare">
      <div class="game-action-panel__row game-action-panel__row--declare">
        <button
          v-for="option in declareOptions"
          :key="option.value"
          class="game-action-panel__declare-button"
          :class="{
            'game-action-panel__declare-button--active':
              (submittedDeclareType ?? draftDeclareType) === option.value,
          }"
          :disabled="!canPickDeclare"
          type="button"
          @click="emit('pickDeclareType', option.value)"
        >
          <strong>{{ option.label }}</strong>
          <span>{{ option.hint }}</span>
        </button>

        <AppButton
          :label="submittedDeclareType !== null ? '已宣称' : '确认宣称'"
          :disabled="!canSubmitDeclare"
          @click="emit('submitDeclare')"
        />
      </div>
    </template>

    <template v-else-if="currentPhase === RoundPhase.Select">
      <div class="game-action-panel__row game-action-panel__row--waiting">
        <strong>
          {{
            selectedCardIndex !== null
              ? "已暗选锁牌 · 等待对手出牌"
              : "点击上方手牌选择，再点「确认出牌」或双击直接出牌"
          }}
        </strong>
      </div>
    </template>

    <template v-else-if="currentPhase === RoundPhase.Betting">
      <Transition name="raise-popover">
        <div v-if="isRaisePopoverOpen && canRaise" class="game-action-panel__raise-popover">
          <div class="game-action-panel__raise-head">
            <div class="game-action-panel__raise-amount-group">
              <span class="game-action-panel__raise-label">加注金额</span>
              <strong class="game-action-panel__raise-value">+{{ clampedRaiseAmount }}</strong>
              <span v-if="isAllInRaise" class="game-action-panel__allin-badge">All-in</span>
            </div>
            <span class="game-action-panel__raise-preview">{{ raisePreviewText }}</span>
          </div>

          <div class="game-action-panel__slider-row">
            <button
              class="game-action-panel__step-button"
              :disabled="clampedRaiseAmount <= MIN_RAISE_AMOUNT"
              type="button"
              aria-label="减少加注金额"
              @click="stepRaiseAmount(-1)"
            >
              -
            </button>

            <input
              v-model.number="sliderRaiseAmount"
              class="game-action-panel__slider"
              type="range"
              :min="MIN_RAISE_AMOUNT"
              :max="safeMaxRaise"
              :step="1"
              :style="{ '--slider-progress': `${sliderProgressPercent}%` }"
              aria-label="选择加注筹码"
            />

            <button
              class="game-action-panel__step-button"
              :disabled="clampedRaiseAmount >= safeMaxRaise"
              type="button"
              aria-label="增加加注金额"
              @click="stepRaiseAmount(1)"
            >
              +
            </button>
          </div>

          <div class="game-action-panel__raise-footer">
            <div class="game-action-panel__preset-group">
              <button
                v-if="halfPotRaise > 0"
                class="game-action-panel__preset-button"
                type="button"
                @click="setRaisePreset(halfPotRaise)"
              >
                1/2 底池 ({{ halfPotRaise }})
              </button>
              <button
                class="game-action-panel__preset-button game-action-panel__preset-button--allin"
                :disabled="isAllInRaise"
                type="button"
                @click="setRaisePreset(safeMaxRaise)"
              >
                All-in ({{ maxRaiseAmount }})
              </button>
            </div>

            <div class="game-action-panel__raise-confirm-group">
              <AppButton label="取消" tone="ghost" @click="closeRaisePopover" />
              <AppButton
                :label="`确认 +${clampedRaiseAmount}`"
                tone="primary"
                @click="handleConfirmRaise"
              />
            </div>
          </div>
        </div>
      </Transition>

      <Transition name="raise-popover">
        <div
          v-if="isChallengePopoverOpen && canChallenge"
          class="game-action-panel__raise-popover game-action-panel__challenge-popover"
        >
          <div class="game-action-panel__raise-head">
            <div class="game-action-panel__raise-amount-group">
              <span class="game-action-panel__challenge-title">确认发起质疑</span>
              <span class="game-action-panel__challenge-target">
                对手宣称：{{ opponentDeclaredLabel || "未知" }}
              </span>
            </div>
            <span v-if="betDiff > 0" class="game-action-panel__raise-preview">
              需先补齐 {{ betDiff }} 跟注
            </span>
          </div>

          <div class="game-action-panel__challenge-risks">
            <p class="game-action-panel__risk-win">
              成功：赢取底池并额外获赔 +{{ localBet + betDiff }}
            </p>
            <p class="game-action-panel__risk-loss">
              失败：失去底池，消耗 1 次质疑且对方下轮 4 选 2
            </p>
          </div>

          <div class="game-action-panel__raise-footer">
            <span class="game-action-panel__raise-preview">
              当前剩余质疑 {{ localChallengeCount }} 次
            </span>
            <div class="game-action-panel__raise-confirm-group">
              <AppButton label="取消" tone="ghost" @click="closeChallengePopover" />
              <AppButton label="确认质疑" tone="primary" @click="handleConfirmChallenge" />
            </div>
          </div>
        </div>
      </Transition>

      <div class="game-action-panel__row game-action-panel__row--betting">
        <button
          class="game-action-panel__bet-btn game-action-panel__bet-btn--fold"
          :disabled="!canFold"
          type="button"
          @click="emit('fold')"
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M5 5l10 10M15 5L5 15" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
          <span>弃牌</span>
        </button>

        <button
          class="game-action-panel__bet-btn game-action-panel__bet-btn--check"
          :disabled="!canCheck"
          type="button"
          @click="emit('check')"
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M4.5 10.5l3.5 3.5 7.5-8"
              stroke="currentColor"
              stroke-width="1.8"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          <span>过牌</span>
        </button>

        <button
          class="game-action-panel__bet-btn game-action-panel__bet-btn--call"
          :disabled="!canCall"
          type="button"
          @click="emit('call')"
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <circle cx="10" cy="10" r="6.5" stroke="currentColor" stroke-width="1.7" />
            <circle cx="10" cy="10" r="2.5" fill="currentColor" />
          </svg>
          <span>{{ callButtonLabel }}</span>
        </button>

        <button
          class="game-action-panel__bet-btn game-action-panel__bet-btn--raise"
          :class="{ 'game-action-panel__bet-btn--active': isRaisePopoverOpen }"
          :disabled="!canRaise"
          type="button"
          @click="toggleRaisePopover"
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M10 15V5M6 9l4-4 4 4"
              stroke="currentColor"
              stroke-width="1.9"
              stroke-linecap="round"
              stroke-linejoin="round"
            />
          </svg>
          <span>{{ isRaisePopoverOpen ? "收起" : "加注" }}</span>
        </button>

        <button
          class="game-action-panel__bet-btn game-action-panel__bet-btn--challenge"
          :class="{ 'game-action-panel__bet-btn--active': isChallengePopoverOpen }"
          :disabled="!canChallenge"
          type="button"
          @click="toggleChallengePopover"
        >
          <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path
              d="M10 3.5v7.2M10 14.2v1.3"
              stroke="currentColor"
              stroke-width="2"
              stroke-linecap="round"
            />
            <circle cx="10" cy="10" r="7.2" stroke="currentColor" stroke-width="1.5" />
          </svg>
          <span>质疑({{ localChallengeCount }})</span>
        </button>
      </div>
    </template>

    <template v-else>
      <div class="game-action-panel__row game-action-panel__row--waiting">
        <strong>{{ centerNotice }}</strong>
      </div>
    </template>
  </section>
</template>

<style scoped>
.game-action-panel {
  position: relative;
  z-index: 15;
  --action-panel-padding-block: clamp(5px, 0.8dvh, 8px);
  --action-panel-padding-inline: clamp(7px, 1.1vw, 11px);
  --action-gap: clamp(5px, 0.75dvh, 8px);
  --action-height: clamp(36px, 5dvh, 46px);
  --action-font-size: clamp(0.66rem, 1.35dvh, 0.8rem);
  --action-radius: clamp(10px, 1.2dvh, 12px);
  display: grid;
  align-content: center;
  width: min(100%, 760px);
  margin: 0 auto;
  padding: var(--action-panel-padding-block) var(--action-panel-padding-inline);
  border-radius: 16px;
  border: 1px solid rgba(211, 178, 91, 0.34);
  background:
    linear-gradient(180deg, rgba(16, 33, 27, 0.94), rgba(7, 16, 13, 0.97));
  box-shadow:
    inset 0 1px 0 rgba(250, 227, 156, 0.16),
    0 14px 32px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(12px);
  overflow: visible;
}

.game-action-panel :deep(.app-button) {
  --app-button-height: var(--action-height);
  --app-button-padding: 0 8px;
  --app-button-font-size: var(--action-font-size);
  border-radius: var(--action-radius);
}

.game-action-panel__row {
  width: 100%;
  min-width: 0;
}

.game-action-panel__row--rebuild,
.game-action-panel__row--declare {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--action-gap);
  align-items: stretch;
}

.game-action-panel__declare-button {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: 1px;
  min-height: var(--action-height);
  padding: 2px 4px;
  border: 1px solid rgba(211, 178, 91, 0.32);
  border-radius: var(--action-radius);
  background: linear-gradient(180deg, rgba(15, 34, 27, 0.9), rgba(8, 19, 15, 0.95));
  color: #fae39c;
  cursor: pointer;
  transition:
    transform 160ms ease,
    border-color 160ms ease,
    background 160ms ease;
}

.game-action-panel__declare-button strong {
  font-size: var(--action-font-size);
  font-weight: 800;
  line-height: 1.05;
}

.game-action-panel__declare-button span {
  font-size: clamp(0.5rem, 0.85dvh, 0.58rem);
  opacity: 0.72;
  line-height: 1;
}

.game-action-panel__declare-button--active {
  background: linear-gradient(180deg, #eed58d 0%, #c99f3f 100%);
  border-color: #fff0c2;
  color: #161108;
}

.game-action-panel__declare-button--active span {
  opacity: 0.84;
}

.game-action-panel__declare-button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.game-action-panel__metric {
  display: grid;
  align-content: center;
  justify-items: center;
  min-height: var(--action-height);
  padding: 0 8px;
  border-radius: var(--action-radius);
  background: rgba(9, 21, 17, 0.72);
  border: 1px solid rgba(211, 178, 91, 0.18);
  color: #f4efe2;
}

.game-action-panel__metric span {
  font-size: clamp(0.5rem, 0.9dvh, 0.58rem);
  color: rgba(244, 239, 226, 0.64);
}

.game-action-panel__metric strong {
  font-size: clamp(0.72rem, 1.35dvh, 0.86rem);
  color: #fae39c;
  font-variant-numeric: tabular-nums;
}

.game-action-panel__row--betting {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: var(--action-gap);
  align-items: stretch;
}

.game-action-panel__bet-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  min-height: var(--action-height);
  padding: 0 4px;
  border-radius: var(--action-radius);
  border: 1px solid rgba(211, 178, 91, 0.24);
  font-size: var(--action-font-size);
  font-weight: 800;
  white-space: nowrap;
  cursor: pointer;
  transition:
    transform 150ms cubic-bezier(0.22, 1, 0.36, 1),
    filter 150ms ease,
    opacity 150ms ease;
}

.game-action-panel__bet-btn svg {
  width: clamp(12px, 1.6dvh, 14px);
  height: clamp(12px, 1.6dvh, 14px);
  flex: 0 0 auto;
}

.game-action-panel__bet-btn:hover:not(:disabled) {
  transform: translateY(-1px);
  filter: brightness(1.06);
}

.game-action-panel__bet-btn:active:not(:disabled) {
  transform: scale(0.98);
}

.game-action-panel__bet-btn:disabled {
  opacity: 0.38;
  cursor: not-allowed;
}

.game-action-panel__bet-btn--fold {
  color: #e4b5af;
  background: rgba(54, 21, 19, 0.72);
  border-color: rgba(179, 56, 44, 0.34);
}

.game-action-panel__bet-btn--check,
.game-action-panel__bet-btn--call {
  color: #f4efe2;
  background: linear-gradient(180deg, rgba(22, 54, 42, 0.92), rgba(10, 29, 22, 0.96));
  border-color: rgba(211, 178, 91, 0.32);
}

.game-action-panel__bet-btn--call:not(:disabled) {
  color: #fae39c;
  border-color: rgba(250, 227, 156, 0.56);
}

.game-action-panel__bet-btn--raise {
  color: #161108;
  background: linear-gradient(180deg, #eed58d 0%, #c99f3f 100%);
  border-color: rgba(255, 240, 194, 0.7);
  box-shadow: inset 0 1px 0 rgba(255, 250, 228, 0.65);
}

.game-action-panel__bet-btn--active {
  box-shadow: 0 0 0 2px rgba(250, 227, 156, 0.45);
}

.game-action-panel__bet-btn--challenge {
  color: #ffdfba;
  background: linear-gradient(180deg, rgba(122, 42, 29, 0.92), rgba(74, 23, 16, 0.96));
  border-color: rgba(235, 160, 86, 0.48);
}

.game-action-panel__raise-popover {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(100% + 10px);
  z-index: 25;
  display: grid;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid rgba(211, 178, 91, 0.42);
  border-radius: 16px;
  background:
    radial-gradient(circle at top, rgba(211, 178, 91, 0.14), transparent 65%),
    rgba(8, 19, 15, 0.97);
  box-shadow: 0 18px 42px rgba(0, 0, 0, 0.52);
  backdrop-filter: blur(14px);
}

.game-action-panel__challenge-popover {
  border-color: rgba(235, 160, 86, 0.52);
  background:
    radial-gradient(circle at top, rgba(168, 60, 38, 0.22), transparent 65%),
    rgba(10, 18, 15, 0.97);
}

.game-action-panel__challenge-title {
  color: #ffdfb8;
  font-size: 0.86rem;
  font-weight: 800;
}

.game-action-panel__challenge-target {
  padding: 2px 8px;
  border-radius: 999px;
  border: 1px solid rgba(250, 227, 156, 0.34);
  background: rgba(211, 178, 91, 0.14);
  color: #fae39c;
  font-size: 0.68rem;
  font-weight: 700;
}

.game-action-panel__challenge-risks {
  display: grid;
  gap: 4px;
}

.game-action-panel__challenge-risks p {
  margin: 0;
  font-size: 0.72rem;
  line-height: 1.35;
}

.game-action-panel__risk-win {
  color: #9ae8ae;
}

.game-action-panel__risk-loss {
  color: #ffb8a8;
}

.game-action-panel__raise-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.game-action-panel__raise-amount-group {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.game-action-panel__raise-label {
  color: rgba(244, 239, 226, 0.72);
  font-size: 0.74rem;
  font-weight: 600;
}

.game-action-panel__raise-value {
  color: #fae39c;
  font-size: 1.08rem;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
}

.game-action-panel__allin-badge {
  padding: 2px 7px;
  border-radius: 999px;
  background: rgba(211, 178, 91, 0.22);
  border: 1px solid rgba(211, 178, 91, 0.45);
  color: #ffe9aa;
  font-size: 0.62rem;
  font-weight: 800;
}

.game-action-panel__raise-preview {
  color: rgba(244, 239, 226, 0.78);
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
}

.game-action-panel__slider-row {
  display: grid;
  grid-template-columns: 34px minmax(0, 1fr) 34px;
  align-items: center;
  gap: 10px;
}

.game-action-panel__step-button {
  width: 34px;
  height: 34px;
  border: 1px solid rgba(211, 178, 91, 0.32);
  border-radius: 10px;
  background: rgba(244, 239, 226, 0.06);
  color: #fae39c;
  font-size: 1.05rem;
  font-weight: 700;
  line-height: 1;
  cursor: pointer;
}

.game-action-panel__step-button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.game-action-panel__slider {
  -webkit-appearance: none;
  appearance: none;
  width: 100%;
  height: 8px;
  border-radius: 999px;
  background: linear-gradient(
    90deg,
    #c89c3b 0%,
    #fae39c var(--slider-progress, 0%),
    rgba(244, 239, 226, 0.16) var(--slider-progress, 0%),
    rgba(244, 239, 226, 0.16) 100%
  );
  outline: none;
  cursor: pointer;
}

.game-action-panel__slider::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 22px;
  height: 22px;
  border-radius: 999px;
  background: radial-gradient(circle at 35% 35%, #fff3ca, #cfa03c);
  border: 2px solid #0b1914;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.52);
  cursor: pointer;
}

.game-action-panel__slider::-moz-range-thumb {
  width: 22px;
  height: 22px;
  border-radius: 999px;
  background: radial-gradient(circle at 35% 35%, #fff3ca, #cfa03c);
  border: 2px solid #0b1914;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.52);
  cursor: pointer;
}

.game-action-panel__raise-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  flex-wrap: wrap;
}

.game-action-panel__preset-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.game-action-panel__preset-button {
  min-height: 32px;
  padding: 0 10px;
  border: 1px solid rgba(211, 178, 91, 0.28);
  border-radius: 10px;
  background: rgba(18, 42, 33, 0.86);
  color: #fae39c;
  font-size: 0.68rem;
  font-weight: 700;
  white-space: nowrap;
  cursor: pointer;
}

.game-action-panel__preset-button--allin {
  background: rgba(211, 178, 91, 0.16);
  border-color: rgba(211, 178, 91, 0.42);
}

.game-action-panel__preset-button:disabled {
  opacity: 0.44;
  cursor: not-allowed;
}

.game-action-panel__raise-confirm-group {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-left: auto;
}

.game-action-panel__raise-confirm-group :deep(.app-button) {
  width: auto;
  flex: 0 0 auto;
  white-space: nowrap;
  --app-button-height: 32px;
  --app-button-padding: 0 12px;
  --app-button-font-size: 0.72rem;
}

.game-action-panel__row--waiting {
  display: grid;
  place-items: center;
  min-height: var(--action-height);
  padding: 0 10px;
  border-radius: var(--action-radius);
  background: rgba(8, 19, 15, 0.68);
  border: 1px solid rgba(211, 178, 91, 0.18);
}

.game-action-panel__row--waiting strong {
  color: rgba(244, 239, 226, 0.9);
  font-size: clamp(0.68rem, 1.35dvh, 0.82rem);
  text-align: center;
  line-height: 1.2;
}

.raise-popover-enter-active,
.raise-popover-leave-active {
  transition:
    opacity 160ms ease,
    transform 160ms ease;
}

.raise-popover-enter-from,
.raise-popover-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

@media (max-width: 767px) {
  .game-action-panel {
    --action-panel-padding-block: 5px;
    --action-panel-padding-inline: 5px;
    --action-gap: 4px;
    --action-height: clamp(34px, 4.4dvh, 40px);
    --action-font-size: clamp(0.6rem, 1.15dvh, 0.7rem);
    width: 100%;
    border-radius: 14px;
  }

  .game-action-panel__bet-btn {
    flex-direction: column;
    gap: 2px;
    padding: 3px 2px;
    font-size: clamp(0.58rem, 1.05dvh, 0.66rem);
  }

  .game-action-panel__bet-btn svg {
    width: 12px;
    height: 12px;
  }

  .game-action-panel__raise-popover {
    padding: 8px 10px;
    gap: 7px;
  }

  .game-action-panel__raise-confirm-group :deep(.app-button) {
    --app-button-height: 30px;
    --app-button-padding: 0 10px;
  }
}
</style>
