<script setup lang="ts">
import { DeclareType, FIXED_BET_OPTIONS, RoundPhase } from "@cunning-card/shared";
import { computed, ref } from "vue";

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
  canChallenge: boolean;
  canFold: boolean;
  availableRaiseOptions: number[];
  maxRaiseAmount: number;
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
  { label: "双高", value: DeclareType.DoubleHigh },
  { label: "混合", value: DeclareType.Mixed },
  { label: "双低", value: DeclareType.DoubleLow },
];

const isCustomRaiseOpen = ref(false);
const isFixedRaiseOpen = ref(false);
const fixedRaiseValue = ref("");
const customRaiseAmount = ref("");

const fixedRaiseOptions = computed(() => [
  ...FIXED_BET_OPTIONS.filter((amount) => props.availableRaiseOptions.includes(amount)).map(
    (amount) => ({
      label: `+${amount}`,
      value: String(amount),
    }),
  ),
  ...(props.maxRaiseAmount > 0
    ? [
        {
          label: `All-in +${props.maxRaiseAmount}`,
          value: "ALL_IN",
        },
      ]
    : []),
]);

const parsedCustomRaiseAmount = computed(() => Number(customRaiseAmount.value));
const isCustomRaiseValid = computed(
  () =>
    Number.isInteger(parsedCustomRaiseAmount.value) &&
    parsedCustomRaiseAmount.value > 1 &&
    parsedCustomRaiseAmount.value <= props.maxRaiseAmount,
);

function toggleCustomRaise() {
  isCustomRaiseOpen.value = !isCustomRaiseOpen.value;
  if (isCustomRaiseOpen.value) {
    isFixedRaiseOpen.value = false;
  }
}

function toggleFixedRaise() {
  if (props.maxRaiseAmount <= 0) {
    return;
  }

  isFixedRaiseOpen.value = !isFixedRaiseOpen.value;
  if (isFixedRaiseOpen.value) {
    isCustomRaiseOpen.value = false;
  }
}

function handleFixedRaiseChange(value: string) {
  fixedRaiseValue.value = value;
  const amount = value === "ALL_IN" ? props.maxRaiseAmount : Number(value);

  if (Number.isInteger(amount) && amount > 0 && amount <= props.maxRaiseAmount) {
    emit("raise", amount);
  }

  fixedRaiseValue.value = "";
  isFixedRaiseOpen.value = false;
}

function handleCustomRaise() {
  if (!isCustomRaiseValid.value) {
    return;
  }

  emit("raise", parsedCustomRaiseAmount.value);
  customRaiseAmount.value = "";
  isCustomRaiseOpen.value = false;
}
</script>

<template>
  <section class="game-action-panel">
    <template v-if="isAwaitingHandRebuild">
      <div class="game-action-panel__row game-action-panel__row--rebuild">
        <div class="game-action-panel__metric">
          <span>阶段</span>
          <strong>补牌</strong>
        </div>
        <div class="game-action-panel__metric">
          <span>已选</span>
          <strong>{{ rebuildSelectedCount }}</strong>
        </div>
        <div class="game-action-panel__metric">
          <span>需留</span>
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
          {{ option.label }}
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
              ? "已出牌，等待对手"
              : "单击手牌选中，点击右侧出牌；也可以双击手牌直接出牌"
          }}
        </strong>
      </div>
    </template>

    <template v-else-if="currentPhase === RoundPhase.Betting">
      <div class="game-action-panel__row game-action-panel__row--betting">
        <div class="game-action-panel__bet-actions">
          <AppButton label="过牌" :disabled="!canCheck" @click="emit('check')" />
          <AppButton label="跟注" :disabled="!canCall" @click="emit('call')" />
          <AppButton label="质疑" tone="ghost" :disabled="!canChallenge" @click="emit('challenge')" />
          <AppButton label="弃牌" tone="ghost" :disabled="!canFold" @click="emit('fold')" />
        </div>

        <div class="game-action-panel__bet-raises">
          <div class="game-action-panel__raise-control">
            <button
              class="game-action-panel__raise-trigger"
              :disabled="maxRaiseAmount <= 0"
              type="button"
              @click="toggleFixedRaise"
            >
              固定加注
            </button>

            <div v-if="isFixedRaiseOpen" class="game-action-panel__raise-menu">
              <button
                v-for="option in fixedRaiseOptions"
                :key="option.value"
                class="game-action-panel__raise-menu-item"
                type="button"
                @click="handleFixedRaiseChange(option.value)"
              >
                {{ option.label }}
              </button>
            </div>
          </div>

          <div class="game-action-panel__raise-control game-action-panel__raise-control--custom">
            <AppButton
              label="自定义加注"
              :disabled="maxRaiseAmount <= 1"
              :tone="maxRaiseAmount > 1 ? 'secondary' : 'ghost'"
              @click="toggleCustomRaise"
            />
            <template v-if="isCustomRaiseOpen">
              <input
                v-model="customRaiseAmount"
                class="game-action-panel__raise-input"
                inputmode="numeric"
                pattern="[0-9]*"
                :placeholder="`2-${maxRaiseAmount}`"
                @keydown.enter.prevent="handleCustomRaise"
              />
              <AppButton
                label="确定"
                :disabled="!isCustomRaiseValid"
                @click="handleCustomRaise"
              />
            </template>
          </div>
        </div>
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
  --action-panel-padding-block: clamp(4px, 0.75dvh, 8px);
  --action-panel-padding-inline: clamp(6px, 1vw, 10px);
  --action-gap: clamp(4px, 0.75dvh, 8px);
  --action-height: clamp(32px, 4.6dvh, 42px);
  --action-font-size: clamp(0.66rem, 1.45dvh, 0.82rem);
  --action-radius: clamp(8px, 1dvh, 10px);
  --action-metric-label-size: clamp(0.5rem, 1.05dvh, 0.62rem);
  --action-metric-value-size: clamp(0.72rem, 1.45dvh, 0.9rem);
  display: grid;
  align-content: center;
  min-height: 0;
  max-height: 100%;
  padding: var(--action-panel-padding-block) var(--action-panel-padding-inline);
  background: rgba(15, 25, 22, 0.95);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(211, 178, 91, 0.2);
  border-radius: 16px;
  width: min(100%, 760px);
  margin: 0 auto;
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

.game-action-panel__row--rebuild {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--action-gap);
  align-items: stretch;
}

.game-action-panel__row--declare {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--action-gap);
  align-items: stretch;
}

.game-action-panel__declare-button {
  min-height: var(--action-height);
  border: 1px solid rgba(211, 178, 91, 0.3);
  border-radius: var(--action-radius);
  background: rgba(10, 21, 18, 0.6);
  color: #f3d88d;
  font-size: var(--action-font-size);
  font-weight: 700;
  line-height: 1;
  padding-inline: 4px;
}

.game-action-panel__declare-button--active {
  background: #d3b25b;
  color: #111714;
}

.game-action-panel__declare-button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.game-action-panel__metric {
  display: grid;
  align-content: center;
  justify-items: center;
  min-height: var(--action-height);
  padding: 0 8px;
  border-radius: var(--action-radius);
  background: rgba(10, 21, 18, 0.62);
  border: 1px solid rgba(211, 178, 91, 0.14);
  color: #f2efe8;
}

.game-action-panel__metric span {
  font-size: var(--action-metric-label-size);
  color: rgba(242, 239, 232, 0.66);
  letter-spacing: 0.04em;
  text-transform: uppercase;
}

.game-action-panel__metric strong {
  font-size: var(--action-metric-value-size);
  color: #f2efe8;
}

.game-action-panel__row--betting {
  position: relative;
  z-index: 2;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
  gap: calc(var(--action-gap) + 2px);
  align-items: stretch;
}

.game-action-panel__bet-actions {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: var(--action-gap);
  min-width: 0;
}

.game-action-panel__bet-raises {
  display: grid;
  grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.35fr);
  gap: var(--action-gap);
  min-width: 0;
}

.game-action-panel__raise-control {
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: var(--action-gap);
  min-width: 0;
}

.game-action-panel__raise-control--custom {
  grid-template-columns: minmax(0, 1fr) minmax(58px, 0.8fr) minmax(48px, 0.62fr);
}

.game-action-panel__raise-select,
.game-action-panel__raise-input {
  width: 100%;
  min-width: 0;
  min-height: var(--action-height);
  padding: 0 8px;
  border: 1px solid rgba(211, 178, 91, 0.22);
  border-radius: var(--action-radius);
  background: rgba(7, 19, 16, 0.74);
  color: #f2efe8;
  font-size: var(--action-font-size);
  outline: none;
}

.game-action-panel__raise-trigger {
  position: relative;
  width: 100%;
  min-height: var(--action-height);
  padding: 0 24px 0 8px;
  border: 1px solid rgba(242, 239, 232, 0.14);
  border-radius: var(--action-radius);
  background: rgba(242, 239, 232, 0.08);
  color: #f2efe8;
  font-size: var(--action-font-size);
  font-weight: 700;
  cursor: pointer;
}

.game-action-panel__raise-trigger::after {
  content: "";
  position: absolute;
  right: 10px;
  top: 50%;
  width: 7px;
  height: 7px;
  border-right: 2px solid rgba(243, 216, 141, 0.9);
  border-bottom: 2px solid rgba(243, 216, 141, 0.9);
  transform: translateY(-65%) rotate(45deg);
}

.game-action-panel__raise-trigger:disabled {
  opacity: 0.56;
  cursor: not-allowed;
}

.game-action-panel__raise-menu {
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(100% + 6px);
  z-index: 10;
  display: grid;
  gap: 4px;
  padding: 6px;
  border: 1px solid rgba(211, 178, 91, 0.28);
  border-radius: 12px;
  background: rgba(7, 19, 16, 0.96);
  box-shadow: 0 14px 30px rgba(0, 0, 0, 0.34);
  backdrop-filter: blur(12px);
}

.game-action-panel__raise-menu-item {
  min-height: 30px;
  border: 1px solid transparent;
  border-radius: 9px;
  background: rgba(242, 239, 232, 0.06);
  color: #f3d88d;
  font-size: var(--action-font-size);
  font-weight: 700;
  cursor: pointer;
}

.game-action-panel__raise-menu-item:hover {
  border-color: rgba(211, 178, 91, 0.38);
  background: rgba(211, 178, 91, 0.18);
  color: #fff6d6;
}

.game-action-panel__raise-select:focus,
.game-action-panel__raise-input:focus {
  border-color: rgba(211, 178, 91, 0.52);
  box-shadow: 0 0 0 2px rgba(211, 178, 91, 0.12);
}

.game-action-panel__row--waiting {
  display: grid;
  place-items: center;
  min-height: var(--action-height);
  border-radius: var(--action-radius);
  background: rgba(10, 21, 18, 0.62);
  border: 1px solid rgba(211, 178, 91, 0.14);
}

.game-action-panel__row--waiting strong {
  color: #f2efe8;
  font-size: clamp(0.7rem, 1.45dvh, 0.85rem);
  line-height: 1.1;
}

@media (max-width: 767px) {
  .game-action-panel {
    --action-panel-padding-block: clamp(4px, 0.6dvh, 6px);
    --action-panel-padding-inline: clamp(4px, 1vw, 6px);
    --action-gap: clamp(3px, 0.55dvh, 4px);
    --action-height: clamp(32px, 4.1dvh, 38px);
    --action-font-size: clamp(0.66rem, 1.25dvh, 0.72rem);
    --action-radius: clamp(8px, 0.9dvh, 10px);
    --action-metric-label-size: clamp(0.48rem, 0.95dvh, 0.52rem);
    --action-metric-value-size: clamp(0.68rem, 1.2dvh, 0.74rem);
    width: 100%;
    border-radius: 12px;
  }

  .game-action-panel :deep(.app-button) {
    --app-button-padding: 0 4px;
  }

  .game-action-panel__row--declare,
  .game-action-panel__row--rebuild,
  .game-action-panel__row--betting,
  .game-action-panel__bet-actions,
  .game-action-panel__bet-raises {
    gap: var(--action-gap);
  }

  .game-action-panel__declare-button {
    padding-inline: 4px;
  }

  .game-action-panel__row--betting {
    gap: calc(var(--action-gap) + 1px);
  }
}

@media (max-width: 640px) {
  .game-action-panel__row--betting {
    grid-template-columns: minmax(0, 1fr);
    gap: calc(var(--action-gap) + 2px);
  }
}

@media (max-height: 760px) {
  .game-action-panel {
    --action-height: clamp(32px, 4.2dvh, 38px);
    --action-font-size: clamp(0.66rem, 1.25dvh, 0.76rem);
    --action-gap: clamp(3px, 0.55dvh, 5px);
    --action-panel-padding-block: clamp(3px, 0.5dvh, 5px);
  }
}

@media (max-height: 680px) {
  .game-action-panel {
    --action-height: clamp(32px, 3.8dvh, 36px);
    --action-font-size: clamp(0.64rem, 1.1dvh, 0.72rem);
    --action-gap: 3px;
    --action-panel-padding-block: 3px;
    --action-metric-label-size: clamp(0.46rem, 0.85dvh, 0.5rem);
    --action-metric-value-size: clamp(0.66rem, 1.05dvh, 0.72rem);
  }
}
</style>
