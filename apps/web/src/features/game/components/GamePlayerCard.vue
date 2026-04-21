<script setup lang="ts">
import GameCard from "../../../components/game/GameCard.vue";

withDefaults(
  defineProps<{
    name?: string | null;
    avatarText: string;
    chips: number | string;
    currentBet: number | string;
    previewCard?: string | null;
    faceDown?: boolean;
    locked?: boolean;
    selected?: boolean;
    showPreview?: boolean;
    isCurrentTurn?: boolean;
    isDisconnected?: boolean;
    isSelf?: boolean;
    areaClass?: string;
  }>(),
  {
    name: "",
    previewCard: null,
    faceDown: false,
    locked: false,
    selected: false,
    showPreview: true,
    isCurrentTurn: false,
    isDisconnected: false,
    isSelf: false,
    areaClass: "",
  },
);
</script>

<template>
  <div class="game-player-card" :class="areaClass">
    <article
      class="game-player-card__player"
      :class="{
        'game-player-card__player--turn': isCurrentTurn,
        'game-player-card__player--offline': isDisconnected,
      }"
    >
      <div class="game-player-card__avatar-wrapper">
        <div class="game-player-card__avatar">{{ avatarText }}</div>
        <div class="game-player-card__turn-glow"></div>
      </div>
      <div class="game-player-card__badge">
        <p class="game-player-card__name">
          <span>{{ name || "-" }}</span>
          <span v-if="isSelf" class="game-player-card__self-tag">ME</span>
        </p>
        <div class="game-player-card__stats">
          <span class="game-player-card__stat-item"> <i class="icon-chip"></i> {{ chips }} </span>
          <span class="game-player-card__stat-item game-player-card__stat-item--bet">下注 {{ currentBet }}</span>
        </div>
      </div>
    </article>

    <div class="game-player-card__preview">
      <GameCard
        v-if="showPreview"
        :card="previewCard"
        :face-down="faceDown"
        :locked="locked"
        :selected="selected"
      />
    </div>
  </div>
</template>

<style scoped>
.game-player-card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  width: 100%;
}

.game-player-card__player {
  display: flex;
  align-items: center;
  gap: 6px;
  pointer-events: none;
}

.game-player-card__avatar-wrapper {
  position: relative;
  width: 28px;
  height: 28px;
}

.game-player-card__avatar {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 100%;
  border: 1.2px solid rgba(211, 178, 91, 0.8);
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 30% 30%, #1e3a2e, #0a1412);
  color: #f3d88d;
  font-size: 0.75rem;
  font-weight: 800;
}

.game-player-card__turn-glow {
  position: absolute;
  inset: -4px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(211, 178, 91, 0.4) 0%, transparent 70%);
  opacity: 0;
  transition: opacity 0.3s ease;
}

.game-player-card__player--turn .game-player-card__turn-glow {
  opacity: 1;
  animation: avatar-pulse 2s infinite ease-in-out;
}

@keyframes avatar-pulse {
  0%, 100% { transform: scale(1); opacity: 0.3; }
  50% { transform: scale(1.2); opacity: 0.6; }
}

.game-player-card__badge {
  display: flex;
  flex-direction: column;
  padding: 1px 6px;
  background: rgba(10, 21, 18, 0.8);
  backdrop-filter: blur(4px);
  border: 1px solid rgba(211, 178, 91, 0.2);
  border-radius: 6px;
}

.game-player-card__name {
  display: flex;
  align-items: center;
  gap: 3px;
  color: #f2efe8;
  font-size: 0.6rem;
  font-weight: 700;
  margin: 0;
}

.game-player-card__self-tag {
  font-size: 0.5rem;
  padding: 0 2px;
  background: #1b5a43;
  border-radius: 2px;
  color: #eff8f2;
}

.game-player-card__stats {
  display: flex;
  gap: 4px;
}

.game-player-card__stat-item {
  font-size: 0.55rem;
  color: rgba(242, 239, 232, 0.8);
  font-weight: 600;
}

.game-player-card__stat-item--bet {
  color: #f3d88d;
}

.game-player-card__preview {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 60px;
}

.game-player-card__preview :deep(.game-card) {
  width: clamp(64px, 15vw, 92px);
}
</style>
