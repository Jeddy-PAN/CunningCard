<script setup lang="ts">
import { MAX_CHALLENGE_COUNT, RoundPhase } from "@cunning-card/shared";
import { computed, ref, watch } from "vue";
import { useRoute, useRouter } from "vue-router";

import cardBackPrimary from "../assets/game/cards/card_back_primary.png";
import loungeBgGold from "../assets/game/table/lounge_bg_gold.png";
import GameCard from "../components/game/GameCard.vue";
import GameActionPanel from "../features/game/components/GameActionPanel.vue";
import GameHandRow from "../features/game/components/GameHandRow.vue";
import GameRoundResultModal from "../features/game/components/GameRoundResultModal.vue";
import GameSeatBadge from "../features/game/components/GameSeatBadge.vue";
import GameSettlementModal from "../features/game/components/GameSettlementModal.vue";
import GameTableCenter from "../features/game/components/GameTableCenter.vue";
import GameTopBar from "../features/game/components/GameTopBar.vue";
import GameUtilityModals from "../features/game/components/GameUtilityModals.vue";
import { useGamePageActions } from "../features/game/composables/useGamePageActions";
import { useGamePageSession } from "../features/game/composables/useGamePageSession";
import {
  formatDeclareTypeLabel,
  getAvatarText,
  useGamePageViewModel,
} from "../features/game/composables/useGamePageViewModel";
import { useAudioStore } from "../stores/audio";
import { useGameStore } from "../stores/game";
import { useRoomStore } from "../stores/room";

const route = useRoute();
const router = useRouter();
const audioStore = useAudioStore();
const gameStore = useGameStore();
const roomStore = useRoomStore();

const isSettingsModalOpen = ref(false);
const isMatchModalOpen = ref(false);
const isRulesModalOpen = ref(false);
const isLogModalOpen = ref(false);
const isDiscardModalOpen = ref(false);
const isQuitModalOpen = ref(false);

useGamePageSession(route, router);

const pageStyle = computed(() => ({
  backgroundImage: `radial-gradient(circle at top, rgba(211, 178, 91, 0.14), transparent 46%), linear-gradient(180deg, rgba(4, 10, 8, 0.34), rgba(3, 8, 6, 0.84)), url(${loungeBgGold})`,
}));

const {
  betDiff,
  canCall,
  canChallenge,
  canCheck,
  canFold,
  canPickDeclare,
  canRaise,
  canSubmitDeclare,
  canPlaySelectedCard,
  canSubmitRebuild,
  centerNotice,
  connectionStatusText,
  countdownDisplay,
  discardCards,
  discardCount,
  isAwaitingHandRebuild,
  isConnectionLocked,
  isLocalCountdownActive,
  isLocalFirstHand,
  isLocalPreviewFaceDown,
  isLocalTurn,
  isMatchFinished,
  isOpponentCountdownActive,
  isOpponentFirstHand,
  isOpponentPreviewFaceDown,
  localBet,
  localChallengeCount,
  localDeclaredType,
  localGamePlayer,
  localHandCards,
  localPreviewCard,
  localRematchRequested,
  localRevealedPreviewCard,
  maxRaiseAmount,
  opponentBet,
  opponentChallengeCount,
  opponentDeclaredType,
  opponentGamePlayer,
  opponentHasLockedCard,
  opponentPreviewCard,
  opponentRemainingHandCount,
  opponentRevealedPreviewCard,
  phaseLabel,
  rawCountdown,
  rebuildCards,
  rebuildKeepCount,
  revealedChallengeHand,
  roundNumber,
  settlementHint,
  settlementTitle,
  shouldRenderOpponentPreview,
  topDiscardCard,
} = useGamePageViewModel();

const {
  handleBackToLanding,
  handleCall,
  handleCancelRematch,
  handleChallenge,
  handleCheck,
  handleFold,
  handlePickDeclareType,
  handlePlayCard,
  handlePlaySelectedCard,
  handleRaise,
  handleRequestRematch,
  handleSelectRebuildCard,
  handleSubmitDeclare,
  handleSubmitRebuildHand,
  selectCard,
} = useGamePageActions({
  router,
  canSubmitDeclare,
  canPlaySelectedCard,
  canSubmitRebuild,
  isConnectionLocked,
});

watch(rawCountdown, (next, prev) => {
  if (next >= 1 && next <= 5 && prev !== undefined && next < prev) {
    audioStore.playSfx("countdown_tick");
  }
});

const settlementChallengeReveal = computed(() => {
  const rev = revealedChallengeHand.value;
  if (!rev) {
    return null;
  }

  return {
    targetLabel: rev.targetSeat === roomStore.localSeat ? "我" : "对方",
    declaredType: rev.declaredType,
    actualDeclareType: rev.actualDeclareType,
    handCards: [...rev.handCards],
    isSuccess: rev.isSuccess,
  };
});
</script>

<template>
  <main class="game-page" :style="pageStyle">
    <section class="game-page__shell">
      <GameTopBar
        class="game-page__topbar"
        :room-code="roomStore.roomCode"
        :round-number="roundNumber"
        @open-settings="isSettingsModalOpen = true"
        @open-match="isMatchModalOpen = true"
      />

      <div v-if="connectionStatusText" class="game-page__status-toast">
        {{ connectionStatusText }}
      </div>

      <section class="game-page__arena">
        <div class="poker-table">
          <div class="poker-table__rail">
            <div class="poker-table__felt">
              <div class="poker-table__bet-ring" aria-hidden="true" />
              <div class="poker-table__watermark" aria-hidden="true">CUNNING CARD</div>

              <!-- 左侧实体牌库与可点击公开弃牌堆 -->
              <aside class="poker-table__deck-dock">
                <div class="poker-table__deck-stack" title="发牌牌库">
                  <img :src="cardBackPrimary" alt="" class="poker-table__deck-layer poker-table__deck-layer--3" />
                  <img :src="cardBackPrimary" alt="" class="poker-table__deck-layer poker-table__deck-layer--2" />
                  <img :src="cardBackPrimary" alt="" class="poker-table__deck-layer poker-table__deck-layer--1" />
                  <span class="poker-table__pile-tag">牌库</span>
                </div>

                <button
                  class="poker-table__discard-button"
                  type="button"
                  title="查看公开弃牌堆"
                  @click="isDiscardModalOpen = true"
                >
                  <GameCard v-if="topDiscardCard" :card="topDiscardCard" />
                  <div v-else class="poker-table__discard-empty">空</div>
                  <span class="poker-table__discard-count">{{ discardCount }}</span>
                  <span class="poker-table__pile-tag">弃牌</span>
                </button>
              </aside>

              <Transition name="game-action-notice">
                <div v-if="gameStore.gameActionNoticeMessage" class="poker-table__action-toast">
                  {{ gameStore.gameActionNoticeMessage }}
                </div>
              </Transition>

              <!-- 桌顶：对手暗手牌 + 铭牌 + 对手出牌预览 -->
              <section class="poker-table__seat-zone poker-table__seat-zone--opponent">
                <div class="poker-table__opponent-top-row">
                  <div v-if="opponentRemainingHandCount > 0" class="poker-table__opponent-hand" aria-hidden="true">
                    <img
                      v-for="idx in opponentRemainingHandCount"
                      :key="`opp-hand-${idx}`"
                      :src="cardBackPrimary"
                      alt=""
                      class="poker-table__opponent-back-card"
                      :class="`poker-table__opponent-back-card--${idx}`"
                    />
                  </div>

                  <GameSeatBadge
                    :name="roomStore.opponentPlayer?.displayName || '对手'"
                    :avatar-text="getAvatarText(roomStore.opponentPlayer?.displayName)"
                    :chips="opponentGamePlayer?.chips ?? '-'"
                    :challenge-count-left="opponentChallengeCount"
                    :max-challenge-count="MAX_CHALLENGE_COUNT"
                    :is-current-turn="gameStore.currentTurnSeat === opponentGamePlayer?.seat"
                    :is-first-hand="isOpponentFirstHand"
                    :is-disconnected="roomStore.opponentPlayer?.isConnected === false"
                    :countdown="rawCountdown"
                    :show-countdown-ring="isOpponentCountdownActive"
                  />
                </div>

                <div class="poker-table__preview-row">
                  <div class="poker-table__preview-spacer" aria-hidden="true" />
                  <div class="poker-table__preview-slot">
                    <GameCard
                      v-if="shouldRenderOpponentPreview"
                      :card="opponentPreviewCard"
                      :face-down="isOpponentPreviewFaceDown"
                      :locked="opponentHasLockedCard && !opponentRevealedPreviewCard"
                    />
                    <div v-else class="poker-table__card-slot-placeholder">
                      <span>对手出牌位</span>
                    </div>
                  </div>
                  <div class="poker-table__declare-slot">
                    <span
                      class="poker-table__declare-pill"
                      :class="{ 'poker-table__declare-pill--active': !!opponentDeclaredType }"
                    >
                      {{ formatDeclareTypeLabel(opponentDeclaredType) || "未宣称" }}
                    </span>
                  </div>
                </div>
              </section>

              <!-- 桌心：底池 + 双方下注筹码 + 阶段提醒 -->
              <section class="poker-table__center-zone">
                <GameTableCenter
                  :countdown="countdownDisplay"
                  :raw-countdown="rawCountdown"
                  :phase-label="phaseLabel"
                  :notice="centerNotice"
                  :opponent-bet="opponentBet"
                  :local-bet="localBet"
                  :pot-amount="gameStore.pot"
                />
              </section>

              <!-- 桌底：己方出牌预览 + 己方手牌 + 己方铭牌 -->
              <section class="poker-table__seat-zone poker-table__seat-zone--self">
                <div class="poker-table__preview-row">
                  <div class="poker-table__preview-spacer" aria-hidden="true" />
                  <div class="poker-table__preview-slot poker-table__preview-slot--self">
                    <GameCard
                      v-if="localPreviewCard"
                      :card="localPreviewCard"
                      :face-down="isLocalPreviewFaceDown"
                      :selected="gameStore.draftSelectedCardIndex !== null && !localRevealedPreviewCard"
                      :locked="
                        gameStore.privateState?.selectedCardIndex !== null && !localRevealedPreviewCard
                      "
                    />
                    <div v-else class="poker-table__card-slot-placeholder">
                      <span>我方出牌位</span>
                    </div>
                  </div>
                  <div class="poker-table__declare-slot">
                    <span
                      class="poker-table__declare-pill poker-table__declare-pill--self"
                      :class="{ 'poker-table__declare-pill--active': !!localDeclaredType }"
                    >
                      {{ formatDeclareTypeLabel(localDeclaredType) || "待宣称" }}
                    </span>
                  </div>
                </div>

                <div class="poker-table__self-hand-wrap">
                  <GameHandRow
                    :is-awaiting-hand-rebuild="isAwaitingHandRebuild"
                    :rebuild-cards="rebuildCards"
                    :rebuild-selected-indexes="gameStore.draftRebuildSelectedIndexes"
                    :local-hand-cards="localHandCards"
                    :draft-selected-card-index="gameStore.draftSelectedCardIndex"
                    :locked-selected-card-index="gameStore.privateState?.selectedCardIndex ?? null"
                    :is-connection-locked="isConnectionLocked"
                    :is-card-selection-phase="gameStore.currentPhase === RoundPhase.Select"
                    :can-play-selected-card="canPlaySelectedCard"
                    @select-rebuild-card="handleSelectRebuildCard"
                    @select-card="selectCard"
                    @play-card="handlePlayCard"
                    @play-selected-card="handlePlaySelectedCard"
                  />
                </div>

                <div class="poker-table__self-badge-row">
                  <GameSeatBadge
                    :name="roomStore.localPlayer?.displayName || '我方'"
                    :avatar-text="getAvatarText(roomStore.localPlayer?.displayName)"
                    :chips="localGamePlayer?.chips ?? '-'"
                    :challenge-count-left="localChallengeCount"
                    :max-challenge-count="MAX_CHALLENGE_COUNT"
                    :is-self="true"
                    :is-current-turn="isLocalTurn"
                    :is-first-hand="isLocalFirstHand"
                    :is-disconnected="roomStore.localPlayer?.isConnected === false"
                    :countdown="rawCountdown"
                    :show-countdown-ring="isLocalCountdownActive"
                  />
                </div>
              </section>
            </div>
          </div>
        </div>
      </section>

      <section class="game-page__actions-zone">
        <GameActionPanel
          :current-phase="gameStore.currentPhase"
          :is-awaiting-hand-rebuild="isAwaitingHandRebuild"
          :rebuild-selected-count="gameStore.draftRebuildSelectedIndexes.length"
          :rebuild-keep-count="rebuildKeepCount"
          :can-submit-rebuild="canSubmitRebuild"
          :submitted-declare-type="gameStore.privateState?.submittedDeclareType ?? null"
          :draft-declare-type="gameStore.draftDeclareType"
          :selected-card-index="gameStore.privateState?.selectedCardIndex ?? null"
          :is-connection-locked="isConnectionLocked"
          :can-pick-declare="canPickDeclare"
          :can-submit-declare="canSubmitDeclare"
          :can-check="canCheck"
          :can-call="canCall"
          :can-raise="canRaise"
          :can-challenge="canChallenge"
          :can-fold="canFold"
          :bet-diff="betDiff"
          :local-challenge-count="localChallengeCount"
          :pot-amount="gameStore.pot"
          :max-raise-amount="maxRaiseAmount"
          :center-notice="centerNotice"
          @pick-declare-type="handlePickDeclareType"
          @submit-declare="handleSubmitDeclare"
          @submit-rebuild="handleSubmitRebuildHand"
          @check="handleCheck"
          @call="handleCall"
          @challenge="handleChallenge"
          @fold="handleFold"
          @raise="handleRaise"
        />
      </section>
    </section>

    <GameUtilityModals
      :is-settings-modal-open="isSettingsModalOpen"
      :is-match-modal-open="isMatchModalOpen"
      :is-rules-modal-open="isRulesModalOpen"
      :is-log-modal-open="isLogModalOpen"
      :is-discard-modal-open="isDiscardModalOpen"
      :is-quit-modal-open="isQuitModalOpen"
      :log-entries="gameStore.latestLogEntries"
      :discard-count="discardCount"
      :discard-cards="discardCards"
      @close-settings="isSettingsModalOpen = false"
      @close-match="isMatchModalOpen = false"
      @close-rules="isRulesModalOpen = false"
      @close-log="isLogModalOpen = false"
      @close-discard="isDiscardModalOpen = false"
      @close-quit="isQuitModalOpen = false"
      @open-rules="(isSettingsModalOpen = false), (isRulesModalOpen = true)"
      @open-log="(isMatchModalOpen = false), (isLogModalOpen = true)"
      @open-discard="(isMatchModalOpen = false), (isDiscardModalOpen = true)"
      @open-quit="(isSettingsModalOpen = false), (isQuitModalOpen = true)"
      @back-to-game="isQuitModalOpen = false"
      @quit-match="handleBackToLanding"
    />

    <GameSettlementModal
      :open="isMatchFinished"
      :settlement-title="settlementTitle"
      :settlement-hint="settlementHint"
      :local-chips="localGamePlayer?.chips ?? '-'"
      :opponent-chips="opponentGamePlayer?.chips ?? '-'"
      :local-rematch-requested="localRematchRequested"
      :is-bot-match="Boolean(roomStore.opponentPlayer?.isBot)"
      :challenge-reveal="settlementChallengeReveal"
      @request-rematch="handleRequestRematch"
      @cancel-rematch="handleCancelRematch"
      @back-to-landing="handleBackToLanding"
    />

    <GameRoundResultModal
      :open="!!gameStore.roundResultNotice && !isMatchFinished"
      :title="gameStore.roundResultNotice?.title ?? ''"
      :chip-delta="gameStore.roundResultNotice?.chipDelta ?? 0"
      :local-chips="gameStore.roundResultNotice?.localChips ?? '-'"
      :summary="gameStore.roundResultNotice?.summary ?? ''"
      :challenge-reveal="gameStore.roundResultNotice?.challengeReveal ?? null"
    />
  </main>
</template>

<style scoped>
.game-page {
  --preview-card-w: clamp(54px, 7.6dvh, 76px);
  --preview-side-w: clamp(66px, 9vw, 96px);
  position: relative;
  height: 100dvh;
  padding:
    env(safe-area-inset-top)
    max(10px, env(safe-area-inset-right))
    max(8px, env(safe-area-inset-bottom))
    max(10px, env(safe-area-inset-left));
  overflow: hidden;
  background-position: center;
  background-size: cover;
}

.game-page__shell {
  position: relative;
  width: min(100%, 1180px);
  height: 100%;
  margin: 0 auto;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: clamp(6px, 0.9dvh, 10px);
}

.game-page__status-toast {
  position: absolute;
  top: clamp(40px, 6dvh, 52px);
  left: 50%;
  transform: translateX(-50%);
  z-index: 30;
  max-width: min(88vw, 420px);
  padding: 5px 14px;
  border-radius: 999px;
  border: 1px solid rgba(209, 97, 70, 0.45);
  background: rgba(68, 22, 16, 0.88);
  color: #ffd5cd;
  font-size: 0.7rem;
  font-weight: 700;
  text-align: center;
  backdrop-filter: blur(8px);
}

.game-page__arena {
  min-height: 0;
  display: flex;
  align-items: stretch;
  justify-content: center;
  padding: 2px clamp(4px, 1vw, 18px);
}

.poker-table {
  position: relative;
  width: min(100%, 960px);
  height: 100%;
  min-height: 0;
  display: flex;
}

.poker-table__rail {
  position: relative;
  flex: 1;
  min-height: 0;
  padding: clamp(8px, 1.15dvh, 14px);
  border-radius: clamp(44px, 14dvh, 140px);
  background: linear-gradient(180deg, #251e18 0%, #100d0a 52%, #1d1712 100%);
  border: 2px solid rgba(211, 178, 91, 0.36);
  box-shadow:
    inset 0 2px 4px rgba(255, 232, 175, 0.16),
    inset 0 -6px 14px rgba(0, 0, 0, 0.72),
    0 24px 60px rgba(0, 0, 0, 0.65);
  display: flex;
}

.poker-table__rail::before {
  content: "";
  position: absolute;
  inset: clamp(4px, 0.55dvh, 7px);
  border-radius: clamp(40px, 13.4dvh, 134px);
  border: 1px dashed rgba(211, 178, 91, 0.2);
  pointer-events: none;
}

.poker-table__felt {
  position: relative;
  flex: 1;
  min-height: 0;
  padding: clamp(8px, 1.2dvh, 16px) clamp(14px, 2.4vw, 32px);
  border-radius: clamp(36px, 13dvh, 128px);
  background:
    radial-gradient(ellipse at 50% 44%, rgba(28, 108, 78, 0.68) 0%, rgba(12, 53, 38, 0.92) 56%, rgba(6, 28, 20, 0.98) 100%);
  border: 2px solid rgba(211, 178, 91, 0.42);
  box-shadow:
    inset 0 0 42px rgba(0, 0, 0, 0.62),
    inset 0 1px 0 rgba(250, 227, 156, 0.22);
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: clamp(4px, 0.8dvh, 10px);
  overflow: hidden;
}

.poker-table__bet-ring {
  position: absolute;
  inset: clamp(16px, 2.6dvh, 28px) clamp(26px, 4.4vw, 56px);
  border-radius: clamp(28px, 11dvh, 108px);
  border: 1px solid rgba(211, 178, 91, 0.22);
  box-shadow: inset 0 0 0 1px rgba(250, 227, 156, 0.06);
  pointer-events: none;
}

.poker-table__watermark {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-family: var(--cc-font-display);
  font-size: clamp(1.1rem, 3.2vw, 2rem);
  font-weight: 700;
  letter-spacing: 0.28em;
  color: rgba(211, 178, 91, 0.07);
  white-space: nowrap;
  pointer-events: none;
  user-select: none;
}

.poker-table__deck-dock {
  position: absolute;
  left: clamp(16px, 2.6vw, 34px);
  top: 50%;
  transform: translateY(-50%);
  z-index: 6;
  display: grid;
  gap: clamp(18px, 2.8dvh, 26px);
  justify-items: center;
}

.poker-table__deck-stack,
.poker-table__discard-button {
  position: relative;
  width: clamp(40px, 5.6dvh, 54px);
  aspect-ratio: 63 / 88;
}

.poker-table__deck-layer {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 6px;
  filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.52));
}

.poker-table__deck-layer--3 {
  transform: translate(-3px, -3px);
  opacity: 0.7;
}

.poker-table__deck-layer--2 {
  transform: translate(-1.5px, -1.5px);
  opacity: 0.85;
}

.poker-table__discard-button {
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  transition: transform 150ms ease;
}

.poker-table__discard-button:hover {
  transform: translateY(-2px);
}

.poker-table__discard-button :deep(.game-card) {
  width: 100%;
}

.poker-table__discard-empty {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  border-radius: 8px;
  border: 1px dashed rgba(211, 178, 91, 0.3);
  background: rgba(6, 17, 13, 0.55);
  color: rgba(244, 239, 226, 0.48);
  font-size: 0.62rem;
}

.poker-table__discard-count {
  position: absolute;
  top: -6px;
  right: -7px;
  min-width: 19px;
  height: 19px;
  padding: 0 5px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: linear-gradient(180deg, #fae39c, #c59835);
  border: 1px solid #fff3ca;
  color: #161108;
  font-size: 0.62rem;
  font-weight: 900;
  font-variant-numeric: tabular-nums;
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.5);
}

.poker-table__pile-tag {
  position: absolute;
  left: 50%;
  bottom: -14px;
  transform: translateX(-50%);
  color: rgba(250, 227, 156, 0.72);
  font-size: 0.54rem;
  font-weight: 700;
  white-space: nowrap;
}

.poker-table__seat-zone {
  position: relative;
  z-index: 4;
  display: grid;
  justify-items: center;
  gap: clamp(4px, 0.8dvh, 9px);
}

.poker-table__opponent-top-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: clamp(8px, 1.4vw, 14px);
}

.poker-table__opponent-hand {
  position: relative;
  display: flex;
  align-items: center;
  height: clamp(34px, 4.4dvh, 44px);
  padding-right: 2px;
}

.poker-table__opponent-back-card {
  width: clamp(24px, 3.2dvh, 32px);
  aspect-ratio: 63 / 88;
  object-fit: contain;
  border-radius: 4px;
  filter: drop-shadow(0 4px 8px rgba(0, 0, 0, 0.5));
}

.poker-table__opponent-back-card--1 {
  transform: rotate(-8deg);
}

.poker-table__opponent-back-card--2 {
  margin-left: -10px;
  transform: rotate(8deg);
}

.poker-table__preview-row {
  display: grid;
  grid-template-columns: var(--preview-side-w) auto var(--preview-side-w);
  align-items: center;
  justify-content: center;
  column-gap: clamp(8px, 1.4vw, 16px);
}

.poker-table__preview-spacer {
  min-width: var(--preview-side-w);
}

.poker-table__preview-slot {
  min-width: var(--preview-card-w);
  min-height: calc(var(--preview-card-w) * 1.4);
  display: grid;
  place-items: center;
}

.poker-table__preview-slot :deep(.game-card) {
  width: var(--preview-card-w);
}

.poker-table__card-slot-placeholder {
  width: clamp(50px, 6.8dvh, 66px);
  aspect-ratio: 63 / 88;
  display: grid;
  place-items: center;
  padding: 4px;
  border-radius: 10px;
  border: 1px dashed rgba(211, 178, 91, 0.28);
  background: rgba(5, 14, 11, 0.42);
  color: rgba(244, 239, 226, 0.42);
  font-size: clamp(0.5rem, 0.85dvh, 0.58rem);
  text-align: center;
  line-height: 1.2;
}

.poker-table__declare-slot {
  min-width: var(--preview-side-w);
  display: flex;
  justify-content: flex-start;
}

.poker-table__declare-pill {
  padding: clamp(4px, 0.6dvh, 6px) clamp(8px, 1.1vw, 11px);
  border-radius: 999px;
  border: 1px solid rgba(211, 178, 91, 0.22);
  background: rgba(5, 14, 11, 0.66);
  color: rgba(244, 239, 226, 0.62);
  font-size: clamp(0.58rem, 1dvh, 0.68rem);
  font-weight: 700;
  white-space: nowrap;
}

.poker-table__declare-pill--active {
  border-color: rgba(250, 227, 156, 0.54);
  background: rgba(211, 178, 91, 0.16);
  color: #fae39c;
}

.poker-table__center-zone {
  position: relative;
  z-index: 5;
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.poker-table__action-toast {
  position: absolute;
  top: 50%;
  right: clamp(12px, 2.4vw, 30px);
  left: auto;
  transform: translateY(-50%);
  z-index: 12;
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid rgba(250, 227, 156, 0.52);
  background: linear-gradient(180deg, rgba(48, 37, 15, 0.96), rgba(13, 25, 20, 0.96));
  color: #fff2c6;
  font-size: clamp(0.74rem, 1.35dvh, 0.88rem);
  font-weight: 800;
  white-space: nowrap;
  box-shadow: 0 12px 28px rgba(0, 0, 0, 0.44);
  pointer-events: none;
}

.game-action-notice-enter-active,
.game-action-notice-leave-active {
  transition: opacity 180ms ease, transform 180ms ease;
}

.game-action-notice-enter-from,
.game-action-notice-leave-to {
  opacity: 0;
  transform: translate(8px, -50%);
}

.poker-table__self-hand-wrap {
  display: flex;
  justify-content: center;
  align-items: center;
  width: 100%;
}

.poker-table__self-badge-row {
  display: flex;
  justify-content: center;
}

.game-page__actions-zone {
  position: relative;
  z-index: 20;
  overflow: visible;
  padding-bottom: 2px;
}

@media (max-width: 767px) {
  .game-page {
    --preview-card-w: clamp(46px, 6.4dvh, 58px);
    --preview-side-w: clamp(54px, 15vw, 66px);
    padding:
      env(safe-area-inset-top)
      max(4px, env(safe-area-inset-right))
      max(6px, env(safe-area-inset-bottom))
      max(4px, env(safe-area-inset-left));
  }

  .game-page__arena {
    padding: 0;
  }

  .poker-table__rail {
    padding: 6px;
    border-radius: 36px;
  }

  .poker-table__rail::before {
    inset: 3px;
    border-radius: 33px;
  }

  .poker-table__felt {
    padding: 8px 8px;
    border-radius: 30px;
  }

  .poker-table__bet-ring {
    inset: 14px 12px;
    border-radius: 22px;
  }

  .poker-table__deck-dock {
    left: 10px;
    gap: 22px;
  }

  .poker-table__action-toast {
    right: 10px;
    max-width: 104px;
    padding: 5px 10px;
    border-radius: 14px;
    font-size: 0.68rem;
    line-height: 1.25;
    text-align: center;
    white-space: normal;
  }

  .poker-table__deck-stack,
  .poker-table__discard-button {
    width: clamp(30px, 4.3dvh, 38px);
  }

  .poker-table__opponent-back-card {
    width: 22px;
  }

  .poker-table__opponent-back-card--2 {
    margin-left: -8px;
  }

  .poker-table__preview-row {
    column-gap: 8px;
  }

  .poker-table__card-slot-placeholder {
    width: clamp(42px, 5.8dvh, 50px);
  }
}

@media (max-height: 700px) {
  .game-page {
    --preview-card-w: clamp(44px, 6dvh, 58px);
  }

  .poker-table__rail {
    padding: 6px;
  }

  .poker-table__felt {
    padding: 6px 12px;
    gap: 3px;
  }
}
</style>
