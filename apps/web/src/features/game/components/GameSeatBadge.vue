<script setup lang="ts">
import { computed } from "vue";

const props = withDefaults(
  defineProps<{
    name?: string | null;
    avatarText: string;
    chips: number | string;
    challengeCountLeft: number;
    maxChallengeCount: number;
    isSelf?: boolean;
    isCurrentTurn?: boolean;
    isFirstHand?: boolean;
    isDisconnected?: boolean;
    countdown?: number;
    maxCountdown?: number;
    showCountdownRing?: boolean;
  }>(),
  {
    name: "",
    isSelf: false,
    isCurrentTurn: false,
    isFirstHand: false,
    isDisconnected: false,
    countdown: 0,
    maxCountdown: 15,
    showCountdownRing: false,
  },
);

const ringCircumference = 125.66; // 2 * PI * 20

const ringOffset = computed(() => {
  if (!props.showCountdownRing || props.countdown <= 0 || props.maxCountdown <= 0) {
    return ringCircumference;
  }

  const ratio = Math.min(1, Math.max(0, props.countdown / props.maxCountdown));
  return (1 - ratio) * ringCircumference;
});

const ringStrokeColor = computed(() => {
  if (!props.showCountdownRing || props.countdown <= 0) {
    return "transparent";
  }

  return props.countdown <= 5 ? "#ff6859" : "#fae39c";
});

const challengeGems = computed(() =>
  Array.from({ length: Math.max(0, props.maxChallengeCount) }, (_, idx) => ({
    index: idx,
    active: idx < props.challengeCountLeft,
  })),
);
</script>

<template>
  <article
    class="game-seat-badge"
    :class="{
      'game-seat-badge--self': isSelf,
      'game-seat-badge--turn': isCurrentTurn,
      'game-seat-badge--offline': isDisconnected,
    }"
  >
    <div class="game-seat-badge__avatar-wrap">
      <svg class="game-seat-badge__ring" viewBox="0 0 46 46" aria-hidden="true">
        <circle cx="23" cy="23" r="20" class="game-seat-badge__ring-track" />
        <circle
          cx="23"
          cy="23"
          r="20"
          class="game-seat-badge__ring-progress"
          :style="{
            strokeDasharray: ringCircumference,
            strokeDashoffset: ringOffset,
            stroke: ringStrokeColor,
          }"
        />
      </svg>
      <div class="game-seat-badge__avatar">{{ avatarText }}</div>
      <span
        v-if="isFirstHand"
        class="game-seat-badge__dealer-puck"
        title="本回合先手"
      >
        先
      </span>
    </div>

    <div class="game-seat-badge__identity">
      <div class="game-seat-badge__name-row">
        <strong class="game-seat-badge__name">{{ name || (isSelf ? "我方" : "对手") }}</strong>
        <span v-if="isDisconnected" class="game-seat-badge__offline-tag">断线</span>
      </div>

      <div class="game-seat-badge__chips-row">
        <span class="game-seat-badge__coin" aria-hidden="true" />
        <strong class="game-seat-badge__chips">{{ chips }}</strong>
      </div>
    </div>

    <div class="game-seat-badge__challenge" :title="`剩余质疑机会 ${challengeCountLeft}/${maxChallengeCount}`">
      <span class="game-seat-badge__challenge-label">质疑</span>
      <div class="game-seat-badge__gems">
        <span
          v-for="gem in challengeGems"
          :key="gem.index"
          class="game-seat-badge__gem"
          :class="{ 'game-seat-badge__gem--active': gem.active }"
        />
      </div>
    </div>
  </article>
</template>

<style scoped>
.game-seat-badge {
  position: relative;
  display: inline-grid;
  grid-auto-flow: column;
  grid-auto-columns: max-content;
  align-items: center;
  gap: clamp(8px, 1vw, 11px);
  padding: clamp(5px, 0.7dvh, 7px) clamp(11px, 1.3vw, 14px) clamp(5px, 0.7dvh, 7px)
    clamp(6px, 0.8vw, 8px);
  border-radius: 999px;
  border: 1px solid rgba(211, 178, 91, 0.28);
  background: linear-gradient(180deg, rgba(16, 34, 27, 0.92), rgba(7, 17, 13, 0.96));
  box-shadow:
    inset 0 1px 0 rgba(250, 227, 156, 0.14),
    0 10px 24px rgba(0, 0, 0, 0.34);
  transition:
    border-color 220ms ease,
    box-shadow 220ms ease;
}

.game-seat-badge--self {
  border-color: rgba(211, 178, 91, 0.42);
}

.game-seat-badge--turn {
  border-color: rgba(250, 227, 156, 0.78);
  box-shadow:
    inset 0 1px 0 rgba(250, 227, 156, 0.24),
    0 0 18px rgba(211, 178, 91, 0.24),
    0 10px 24px rgba(0, 0, 0, 0.36);
}

.game-seat-badge--offline {
  border-color: rgba(209, 97, 70, 0.56);
}

.game-seat-badge__avatar-wrap {
  position: relative;
  width: clamp(34px, 4.4dvh, 42px);
  height: clamp(34px, 4.4dvh, 42px);
  display: grid;
  place-items: center;
}

.game-seat-badge__ring {
  position: absolute;
  inset: -2px;
  width: calc(100% + 4px);
  height: calc(100% + 4px);
  transform: rotate(-90deg);
  pointer-events: none;
}

.game-seat-badge__ring-track {
  fill: none;
  stroke: rgba(211, 178, 91, 0.14);
  stroke-width: 2.5;
}

.game-seat-badge__ring-progress {
  fill: none;
  stroke-width: 2.8;
  stroke-linecap: round;
  transition: stroke-dashoffset 0.5s linear, stroke 0.25s ease;
}

.game-seat-badge__avatar {
  width: 84%;
  height: 84%;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 30% 30%, #244f3d, #0a1612);
  border: 1px solid rgba(211, 178, 91, 0.58);
  color: #fae39c;
  font-size: clamp(0.76rem, 1.3dvh, 0.88rem);
  font-weight: 800;
  line-height: 1;
}

.game-seat-badge__dealer-puck {
  position: absolute;
  right: -4px;
  bottom: -3px;
  width: clamp(16px, 2dvh, 19px);
  height: clamp(16px, 2dvh, 19px);
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: linear-gradient(180deg, #fae39c 0%, #c59835 100%);
  border: 1px solid #fff3ca;
  color: #191206;
  font-size: 0.54rem;
  font-weight: 900;
  line-height: 1;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.55);
}

.game-seat-badge__identity {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.game-seat-badge__name-row {
  display: flex;
  align-items: center;
  gap: 5px;
}

.game-seat-badge__name {
  max-width: clamp(74px, 14vw, 128px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: #f4efe2;
  font-size: clamp(0.72rem, 1.2dvh, 0.84rem);
  font-weight: 700;
  line-height: 1.1;
}

.game-seat-badge__offline-tag {
  padding: 1px 5px;
  border-radius: 999px;
  background: rgba(179, 56, 44, 0.28);
  border: 1px solid rgba(255, 134, 118, 0.4);
  color: #ffcfc7;
  font-size: 0.54rem;
  font-weight: 700;
  line-height: 1.1;
}

.game-seat-badge__chips-row {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.game-seat-badge__coin {
  width: clamp(10px, 1.35dvh, 12px);
  height: clamp(10px, 1.35dvh, 12px);
  border-radius: 999px;
  background: radial-gradient(circle at 35% 35%, #fff2c6, #c69632);
  border: 1px solid #fae39c;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.4);
}

.game-seat-badge__chips {
  color: #fae39c;
  font-size: clamp(0.78rem, 1.35dvh, 0.94rem);
  font-weight: 800;
  font-variant-numeric: tabular-nums;
  line-height: 1;
}

.game-seat-badge__challenge {
  display: grid;
  justify-items: center;
  gap: 3px;
  padding-left: clamp(8px, 1vw, 10px);
  border-left: 1px solid rgba(211, 178, 91, 0.2);
}

.game-seat-badge__challenge-label {
  color: rgba(244, 239, 226, 0.58);
  font-size: 0.52rem;
  font-weight: 700;
  line-height: 1;
}

.game-seat-badge__gems {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.game-seat-badge__gem {
  width: 8px;
  height: 8px;
  border-radius: 999px;
  border: 1px solid rgba(211, 178, 91, 0.42);
  background: rgba(211, 178, 91, 0.08);
  transition: all 200ms ease;
}

.game-seat-badge__gem--active {
  border-color: #fff0be;
  background: radial-gradient(circle at 35% 35%, #fff4cf, #d3a33f);
  box-shadow: 0 0 8px rgba(250, 227, 156, 0.55);
}

@media (max-width: 767px) {
  .game-seat-badge {
    gap: 7px;
    padding: 4px 10px 4px 5px;
  }

  .game-seat-badge__avatar-wrap {
    width: 32px;
    height: 32px;
  }

  .game-seat-badge__gem {
    width: 7px;
    height: 7px;
  }
}
</style>
