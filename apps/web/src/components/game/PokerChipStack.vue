<script setup lang="ts">
import { computed } from "vue";

type ChipDenom = {
  value: number;
  fill: string;
  rim: string;
  edge: string;
  text: string;
};

const DENOMS: ChipDenom[] = [
  { value: 100, fill: "#d4af37", rim: "#fff1c2", edge: "#8d6b18", text: "#1a1305" },
  { value: 50, fill: "#1b2320", rim: "#e5c670", edge: "#0c110f", text: "#f7df97" },
  { value: 10, fill: "#155b42", rim: "#e6c66e", edge: "#0a3223", text: "#f6ebd1" },
  { value: 5, fill: "#8e2424", rim: "#ecd087", edge: "#511111", text: "#f7ebd2" },
  { value: 1, fill: "#e7dcc4", rim: "#b58939", edge: "#9e8e6e", text: "#1f180b" },
];

const props = withDefaults(
  defineProps<{
    amount: number;
    size?: "sm" | "md";
    maxChips?: number;
  }>(),
  {
    size: "md",
    maxChips: 7,
  },
);

const chipStack = computed(() => {
  let remaining = Math.max(0, Math.trunc(props.amount));
  const chips: Array<ChipDenom & { key: string }> = [];

  if (remaining === 0) {
    return chips;
  }

  for (const denom of DENOMS) {
    while (remaining >= denom.value && chips.length < props.maxChips) {
      chips.push({
        ...denom,
        key: `${denom.value}-${chips.length}`,
      });
      remaining -= denom.value;
    }
  }

  if (chips.length === 0) {
    chips.push({ ...DENOMS[DENOMS.length - 1]!, key: "fallback-1" });
  }

  return chips;
});
</script>

<template>
  <div
    v-if="chipStack.length"
    class="poker-chip-stack"
    :class="`poker-chip-stack--${size}`"
    aria-hidden="true"
  >
    <div
      v-for="(chip, index) in chipStack"
      :key="chip.key"
      class="poker-chip-stack__chip"
      :style="{
        '--chip-index': index,
        '--chip-offset-x': `${((index % 3) - 1) * (size === 'sm' ? 1.5 : 2)}px`,
      }"
    >
      <svg viewBox="0 0 40 40" class="poker-chip-stack__svg">
        <ellipse cx="20" cy="23.5" rx="18" ry="15" :fill="chip.edge" />
        <ellipse cx="20" cy="20" rx="18" ry="15" :fill="chip.fill" :stroke="chip.rim" stroke-width="2" />
        <ellipse
          cx="20"
          cy="20"
          rx="14.2"
          ry="11.6"
          fill="none"
          :stroke="chip.rim"
          stroke-width="2.2"
          stroke-dasharray="4.2 3.2"
        />
        <ellipse cx="20" cy="20" rx="9.8" ry="8" fill="none" :stroke="chip.rim" stroke-width="1" opacity="0.7" />
        <text
          x="20"
          y="21.5"
          text-anchor="middle"
          dominant-baseline="middle"
          font-size="9.2"
          font-weight="800"
          :fill="chip.text"
        >
          {{ chip.value }}
        </text>
      </svg>
    </div>
  </div>
</template>

<style scoped>
.poker-chip-stack {
  position: relative;
  display: inline-block;
  flex: 0 0 auto;
}

.poker-chip-stack--md {
  width: clamp(32px, 4.4dvh, 42px);
  height: clamp(34px, 4.8dvh, 44px);
}

.poker-chip-stack--sm {
  width: clamp(22px, 3dvh, 28px);
  height: clamp(24px, 3.2dvh, 30px);
}

.poker-chip-stack__chip {
  position: absolute;
  left: 50%;
  bottom: 0;
  width: 100%;
  aspect-ratio: 1;
  transform: translateX(calc(-50% + var(--chip-offset-x, 0px)))
    translateY(calc(var(--chip-index, 0) * -2.6px));
  filter: drop-shadow(0 2px 3px rgba(0, 0, 0, 0.55));
}

.poker-chip-stack--sm .poker-chip-stack__chip {
  transform: translateX(calc(-50% + var(--chip-offset-x, 0px)))
    translateY(calc(var(--chip-index, 0) * -1.9px));
}

.poker-chip-stack__svg {
  display: block;
  width: 100%;
  height: 100%;
}
</style>
