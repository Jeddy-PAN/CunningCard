<script setup lang="ts">
withDefaults(
  defineProps<{
    countdown?: number | string;
    progressOffset: number;
    progressColor: string;
    phaseLabel: string;
    notice: string;
    opponentBet: number | string;
    localBet: number | string;
    potAmount: number | string;
    potChips: Array<{ key: string; src: string }>;
  }>(),
  {
    countdown: "-",
  },
);
</script>

<template>
  <div class="game-table-center">
    <section class="game-table-center__layout">
      <div class="game-table-center__side-spacer" aria-hidden="true" />

      <div class="game-table-center__cluster">
        <div class="game-table-center__timer-module">
          <div class="game-table-center__timer-ring">
            <svg viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="48" class="timer-bg" />
              <circle
                cx="50"
                cy="50"
                r="48"
                class="timer-progress"
                :style="{
                  strokeDashoffset: progressOffset,
                  stroke: progressColor,
                }"
              />
            </svg>
          </div>
          <div class="game-table-center__countdown-stack">
            <span class="game-table-center__phase-label">{{ phaseLabel }}</span>
            <strong class="game-table-center__countdown-text">{{ countdown }}</strong>
          </div>
        </div>

        <p class="game-table-center__notice-text">{{ notice }}</p>
      </div>

      <aside class="game-table-center__info-rail">
        <article class="game-table-center__stat-card">
          <div class="game-table-center__stat-inline">
            <span class="game-table-center__stat-label">对方下注</span>
            <strong class="game-table-center__stat-value">{{ opponentBet }}</strong>
          </div>
        </article>

        <article class="game-table-center__stat-card game-table-center__stat-card--pot">
          <div class="game-table-center__pot-glow"></div>
          <div class="game-table-center__pot-chips-visual">
            <img
              v-for="chip in potChips"
              :key="chip.key"
              :src="chip.src"
              alt=""
              class="game-table-center__physical-chip"
            />
          </div>
          <span class="game-table-center__stat-label">奖池</span>
          <strong class="game-table-center__stat-value game-table-center__stat-value--pot">
            {{ potAmount }}
          </strong>
        </article>

        <article class="game-table-center__stat-card">
          <div class="game-table-center__stat-inline">
            <span class="game-table-center__stat-label">本方下注</span>
            <strong class="game-table-center__stat-value">{{ localBet }}</strong>
          </div>
        </article>
      </aside>
    </section>
  </div>
</template>

<style scoped>
.game-table-center {
  --table-side-width: clamp(94px, 13vw, 132px);
  --table-gap: clamp(10px, 1.6dvh, 18px);
  --table-timer-size: clamp(58px, 8.8dvh, 72px);
  --table-phase-size: clamp(0.48rem, 0.9dvh, 0.5rem);
  --table-countdown-size: clamp(1.08rem, 2.9dvh, 1.56rem);
  --table-notice-size: clamp(0.78rem, 1.7dvh, 0.96rem);
  --table-stat-padding-block: clamp(8px, 1dvh, 10px);
  --table-stat-padding-inline: clamp(10px, 1.4vw, 12px);
  --table-stat-label-size: clamp(0.5rem, 0.85dvh, 0.56rem);
  --table-stat-value-size: clamp(0.82rem, 1.45dvh, 1rem);
  --table-chip-size: clamp(12px, 1.8dvh, 14px);
  width: min(100%, 740px);
  height: 100%;
  max-height: 320px;
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  margin: 0;
  padding: 12px 0;
}

.game-table-center::before {
  content: none;
}

.game-table-center__layout {
  display: grid;
  grid-template-columns: var(--table-side-width) minmax(0, 1fr) var(--table-side-width);
  align-items: center;
  column-gap: var(--table-gap);
  width: 100%;
}

.game-table-center__side-spacer {
  min-width: var(--table-side-width);
}

.game-table-center__cluster {
  display: grid;
  justify-items: center;
  align-content: center;
  gap: clamp(4px, 0.8dvh, 6px);
  padding-top: clamp(8px, 1.4dvh, 14px);
}

.game-table-center__timer-module {
  position: relative;
  width: var(--table-timer-size);
  height: var(--table-timer-size);
  display: grid;
  place-items: center;
}

.game-table-center__timer-ring {
  position: absolute;
  inset: 0;
  transform: rotate(-90deg);
}

.game-table-center__timer-ring svg {
  width: 100%;
  height: 100%;
}

.timer-bg {
  fill: none;
  stroke: rgba(242, 239, 232, 0.05);
  stroke-width: 4;
}

.timer-progress {
  fill: none;
  stroke-width: 4;
  stroke-linecap: round;
  stroke-dasharray: 301.59;
  transition: stroke-dashoffset 0.5s linear, stroke 0.3s ease;
}

.game-table-center__countdown-stack {
  position: relative;
  z-index: 2;
  display: grid;
  justify-items: center;
}

.game-table-center__phase-label {
  font-size: var(--table-phase-size);
  color: rgba(242, 239, 232, 0.5);
  letter-spacing: 0.02em;
  text-transform: uppercase;
}

.game-table-center__countdown-text {
  color: #f3d88d;
  font-size: var(--table-countdown-size);
  line-height: 1;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 0 10px rgba(211, 178, 91, 0.3);
}

.game-table-center__notice-text {
  margin: 0;
  font-size: var(--table-notice-size);
  color: rgba(242, 239, 232, 0.9);
  font-weight: 800;
  text-align: center;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.45);
}

.game-table-center__info-rail {
  display: grid;
  gap: clamp(1px, 0.25dvh, 3px);
  justify-items: center;
}

.game-table-center__stat-card {
  display: grid;
  gap: 3px;
  align-content: center;
  justify-items: center;
  min-height: clamp(36px, 5.2dvh, 46px);
  padding: 0;
}

.game-table-center__stat-card--pot {
  justify-items: center;
  text-align: center;
}

.game-table-center__stat-inline {
  display: inline-flex;
  align-items: baseline;
  justify-content: center;
  gap: 4px;
  white-space: nowrap;
}

.game-table-center__pot-glow {
  position: absolute;
  inset: -16px;
  background: radial-gradient(circle, rgba(211, 178, 91, 0.1) 0%, transparent 70%);
  animation: pot-glow-pulse 4s infinite ease-in-out;
}

@keyframes pot-glow-pulse {
  0%, 100% { opacity: 0.3; }
  50% { opacity: 0.7; }
}

.game-table-center__pot-chips-visual {
  position: relative;
  z-index: 2;
  height: clamp(18px, 2.8dvh, 20px);
  width: clamp(28px, 4.6dvh, 32px);
  margin-bottom: 2px;
}

.game-table-center__physical-chip {
  position: absolute;
  bottom: 0;
  left: 50%;
  width: var(--table-chip-size);
  height: var(--table-chip-size);
  object-fit: contain;
  filter: drop-shadow(0 1px 2px rgba(0,0,0,0.5));
  transform: translateX(calc(-50% + (var(--chip-offset) * 0.7px))) translateY(calc(var(--chip-stack) * -1.2px));
}

.game-table-center__physical-chip:nth-child(1) { --chip-offset: -6; --chip-stack: 0; }
.game-table-center__physical-chip:nth-child(2) { --chip-offset: 6; --chip-stack: 0; }
.game-table-center__physical-chip:nth-child(3) { --chip-offset: 0; --chip-stack: 1; }
.game-table-center__physical-chip:nth-child(4) { --chip-offset: -5; --chip-stack: 2; }
.game-table-center__physical-chip:nth-child(5) { --chip-offset: 5; --chip-stack: 2; }
.game-table-center__physical-chip:nth-child(6) { --chip-offset: 0; --chip-stack: 3; }
.game-table-center__physical-chip:nth-child(7) { --chip-offset: -3; --chip-stack: 4; }
.game-table-center__physical-chip:nth-child(8) { --chip-offset: 3; --chip-stack: 5; }

.game-table-center__stat-label {
  position: relative;
  z-index: 3;
  font-size: var(--table-stat-label-size);
  color: rgba(243, 216, 141, 0.74);
  font-weight: 900;
  letter-spacing: 0.05em;
  text-transform: uppercase;
}

.game-table-center__stat-value {
  position: relative;
  z-index: 3;
  font-size: var(--table-stat-value-size);
  color: #f2efe8;
  line-height: 1;
  text-shadow: 0 0 6px rgba(255,255,255,0.2), 0 1px 2px rgba(0,0,0,0.8);
}

.game-table-center__stat-value--pot {
  color: #f3d88d;
}

@media (max-width: 767px) {
  .game-table-center {
    --table-side-width: clamp(82px, 23vw, 96px);
    --table-gap: clamp(8px, 1.1dvh, 10px);
    --table-timer-size: clamp(50px, 7dvh, 58px);
    --table-countdown-size: clamp(0.98rem, 2.2dvh, 1.08rem);
    --table-notice-size: clamp(0.66rem, 1.25dvh, 0.78rem);
    --table-stat-padding-block: clamp(6px, 0.8dvh, 8px);
    --table-stat-padding-inline: clamp(8px, 1vw, 10px);
    --table-stat-label-size: clamp(0.46rem, 0.74dvh, 0.5rem);
    --table-stat-value-size: clamp(0.72rem, 1.1dvh, 0.8rem);
    --table-chip-size: clamp(10px, 1.5dvh, 12px);
    max-height: 220px;
    padding: 8px 0;
  }

  .game-table-center__stat-card {
    min-height: clamp(34px, 4.8dvh, 40px);
  }

  .game-table-center__stat-inline {
    gap: 3px;
  }
}

@media (max-height: 760px) {
  .game-table-center {
    --table-side-width: clamp(82px, 12vw, 108px);
    --table-gap: clamp(8px, 1dvh, 12px);
    --table-timer-size: clamp(52px, 6.8dvh, 62px);
    --table-countdown-size: clamp(1rem, 2.3dvh, 1.26rem);
    --table-notice-size: clamp(0.68rem, 1.18dvh, 0.82rem);
    --table-stat-padding-block: clamp(6px, 0.75dvh, 8px);
    --table-stat-label-size: clamp(0.46rem, 0.7dvh, 0.52rem);
    --table-stat-value-size: clamp(0.74rem, 1.15dvh, 0.88rem);
  }
}

@media (max-height: 600px) {
  .game-table-center {
    --table-side-width: 84px;
    --table-gap: 8px;
    --table-timer-size: 50px;
    --table-countdown-size: 1rem;
    --table-notice-size: 0.66rem;
    --table-stat-padding-block: 6px;
    --table-stat-padding-inline: 8px;
    --table-stat-label-size: 0.46rem;
    --table-stat-value-size: 0.72rem;
    --table-chip-size: 10px;
    max-height: 168px;
  }

  .game-table-center__stat-card {
    min-height: 36px;
  }
}
</style>
