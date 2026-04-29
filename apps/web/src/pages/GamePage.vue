<script setup lang="ts">
import { RoundPhase } from "@cunning-card/shared";
import { computed, ref } from "vue";
import { useRoute, useRouter } from "vue-router";

import tableBgMain from "../assets/game/table/table_bg_main.webp";
import GameCard from "../components/game/GameCard.vue";
import GameActionPanel from "../features/game/components/GameActionPanel.vue";
import GameHandRow from "../features/game/components/GameHandRow.vue";
import GameRoundResultModal from "../features/game/components/GameRoundResultModal.vue";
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
import { useGameStore } from "../stores/game";
import { useRoomStore } from "../stores/room";

const route = useRoute();
const router = useRouter();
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
  backgroundImage: `linear-gradient(180deg, rgba(5, 13, 10, 0.18), rgba(5, 13, 10, 0.8)), url(${tableBgMain})`,
}));

const {
  availableRaiseOptions,
  canCall,
  canChallenge,
  canCheck,
  canFold,
  canPickDeclare,
  canSubmitDeclare,
  canPlaySelectedCard,
  canSubmitRebuild,
  centerNotice,
  connectionStatusText,
  countdownDisplay,
  countdownProgressColor,
  countdownProgressOffset,
  discardCount,
  isAwaitingHandRebuild,
  isConnectionLocked,
  isLocalPreviewFaceDown,
  isMatchFinished,
  isOpponentPreviewFaceDown,
  localBet,
  localGamePlayer,
  localHandCards,
  localPreviewCard,
  localRematchRequested,
  localRevealedPreviewCard,
  maxRaiseAmount,
  opponentDeclaredType,
  opponentGamePlayer,
  opponentHasLockedCard,
  opponentPreviewCard,
  opponentRevealedPreviewCard,
  rebuildCards,
  rebuildKeepCount,
  settlementHint,
  settlementTitle,
  shouldRenderOpponentPreview,
  localDeclaredType,
  phaseLabel,
  potChips,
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

</script>

<template>
  <main class="game-page" :style="pageStyle">
    <section class="game-page__shell">
      <aside class="game-page__side game-page__side--left" aria-hidden="true" />

      <section class="game-page__main-column">
        <GameTopBar
          :room-code="roomStore.roomCode"
          @open-settings="isSettingsModalOpen = true"
          @open-match="isMatchModalOpen = true"
        />

        <div v-if="connectionStatusText" class="game-page__status-toast">
          {{ connectionStatusText }}
        </div>

        <section class="game-page__opponent-zone">
          <section class="game-page__opponent-block">
            <div
              class="game-page__seat-info game-page__seat-info--opponent"
              :class="{
                'game-page__seat-info--turn':
                  gameStore.currentTurnSeat === opponentGamePlayer?.seat,
                'game-page__seat-info--offline': roomStore.opponentPlayer?.isConnected === false,
              }"
            >
              <div class="game-page__seat-avatar">
                {{ getAvatarText(roomStore.opponentPlayer?.displayName) }}
              </div>
              <div class="game-page__seat-copy">
                <strong>{{ roomStore.opponentPlayer?.displayName || "对手" }}</strong>
                <span>{{
                  roomStore.opponentPlayer?.isConnected === false ? "已断线" : "桌对面"
                }}</span>
              </div>
              <div class="game-page__seat-chip">
                <span>筹码</span>
                <strong>{{ opponentGamePlayer?.chips ?? "-" }}</strong>
              </div>
            </div>

            <div class="game-page__preview-row game-page__preview-row--opponent">
              <div class="game-page__preview-side-spacer" aria-hidden="true" />

              <div class="game-page__preview-card-shell game-page__preview-card-shell--opponent">
                <GameCard
                  v-if="shouldRenderOpponentPreview"
                  :card="opponentPreviewCard"
                  :face-down="
                    isOpponentPreviewFaceDown || gameStore.currentPhase === RoundPhase.Select
                  "
                  :locked="opponentHasLockedCard && !opponentRevealedPreviewCard"
                />
                <div v-else class="game-page__preview-card-placeholder">待出牌</div>
              </div>

              <div class="game-page__declare-slot game-page__declare-slot--right">
                <div class="game-page__declare-badge">
                  {{ formatDeclareTypeLabel(opponentDeclaredType) || "未宣称" }}
                </div>
              </div>
            </div>
          </section>
        </section>

        <section class="game-page__table-zone">
          <Transition name="game-action-notice">
            <div v-if="gameStore.gameActionNoticeMessage" class="game-page__action-notice">
              {{ gameStore.gameActionNoticeMessage }}
            </div>
          </Transition>

          <div class="game-page__zone-anchor game-page__zone-anchor--table">
            <GameTableCenter
              :countdown="countdownDisplay"
              :progress-offset="countdownProgressOffset"
              :progress-color="countdownProgressColor"
              :phase-label="phaseLabel"
              :notice="centerNotice"
              :opponent-bet="opponentGamePlayer?.currentBet ?? 0"
              :local-bet="localBet"
              :pot-amount="gameStore.pot"
              :pot-chips="potChips"
            />
          </div>
        </section>

        <section class="game-page__self-zone">
          <section class="game-page__self-stage">
            <div class="game-page__self-preview-row">
              <div class="game-page__preview-side-spacer" aria-hidden="true" />

              <div class="game-page__preview-card-shell game-page__preview-card-shell--self">
                <GameCard
                  v-if="localPreviewCard"
                  :card="localPreviewCard"
                  :face-down="isLocalPreviewFaceDown"
                  :selected="gameStore.draftSelectedCardIndex !== null && !localRevealedPreviewCard"
                  :locked="
                    gameStore.privateState?.selectedCardIndex !== null && !localRevealedPreviewCard
                  "
                />
                <div v-else class="game-page__preview-card-placeholder">待出牌</div>
              </div>

              <div class="game-page__declare-slot game-page__declare-slot--right">
                <div class="game-page__declare-badge game-page__declare-badge--self">
                  {{ formatDeclareTypeLabel(localDeclaredType) || "待宣称" }}
                </div>
              </div>
            </div>

            <div class="game-page__self-hand-band">
              <GameHandRow
                class="game-page__self-hand-row"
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

            <div class="game-page__self-info-row">
              <div
                class="game-page__seat-info game-page__seat-info--self"
                :class="{
                  'game-page__seat-info--turn': gameStore.currentTurnSeat === roomStore.localSeat,
                  'game-page__seat-info--offline': roomStore.localPlayer?.isConnected === false,
                }"
              >
                <div class="game-page__seat-avatar game-page__seat-avatar--self">
                  {{ getAvatarText(roomStore.localPlayer?.displayName) }}
                </div>
                <div class="game-page__seat-copy game-page__seat-copy--self">
                  <strong>{{ roomStore.localPlayer?.displayName || "我方" }}</strong>
                  <span>{{
                    roomStore.localPlayer?.isConnected === false ? "连接异常" : "自己"
                  }}</span>
                </div>
                <div class="game-page__seat-chip">
                  <span>筹码</span>
                  <strong>{{ localGamePlayer?.chips ?? "-" }}</strong>
                </div>
              </div>
            </div>
          </section>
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
            :can-challenge="canChallenge"
            :can-fold="canFold"
            :available-raise-options="availableRaiseOptions"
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

      <aside class="game-page__side game-page__side--right" aria-hidden="true" />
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
      @request-rematch="handleRequestRematch"
      @cancel-rematch="handleCancelRematch"
      @back-to-landing="handleBackToLanding"
    />

    <GameRoundResultModal
      :open="!!gameStore.roundResultNotice"
      :title="gameStore.roundResultNotice?.title ?? ''"
      :chip-delta="gameStore.roundResultNotice?.chipDelta ?? 0"
      :local-chips="gameStore.roundResultNotice?.localChips ?? '-'"
      :summary="gameStore.roundResultNotice?.summary ?? ''"
    />
  </main>
</template>

<style scoped>
.game-page {
  --seat-block-width: clamp(320px, 48vw, 420px);
  --seat-info-gap: clamp(8px, 1dvh, 10px);
  --seat-info-padding-block: clamp(7px, 0.9dvh, 8px);
  --seat-info-padding-inline: clamp(10px, 1.4vw, 12px);
  --seat-avatar-size: clamp(30px, 4.2dvh, 34px);
  --seat-avatar-size-self: clamp(34px, 4.8dvh, 38px);
  --seat-avatar-font-size: clamp(0.76rem, 1.35dvh, 0.86rem);
  --seat-name-size: clamp(0.76rem, 1.25dvh, 0.84rem);
  --seat-copy-size: clamp(0.54rem, 0.95dvh, 0.64rem);
  --seat-chip-label-size: clamp(0.5rem, 0.85dvh, 0.58rem);
  --seat-chip-value-size: clamp(0.78rem, 1.35dvh, 0.92rem);
  --preview-side-width: clamp(72px, 10vw, 88px);
  --preview-gap: clamp(12px, 1.8dvh, 18px);
  --preview-row-width: clamp(300px, 46vw, 420px);
  --preview-card-min-width: clamp(64px, 8.6vw, 78px);
  --preview-card-min-height: clamp(92px, 13dvh, 112px);
  --preview-card-width: clamp(60px, 7.8dvh, 80px);
  --preview-card-width-self: clamp(64px, 8.2dvh, 84px);
  --preview-placeholder-width: clamp(54px, 7.4dvh, 62px);
  --preview-placeholder-height: clamp(78px, 11.2dvh, 92px);
  --preview-placeholder-font-size: clamp(0.6rem, 1dvh, 0.68rem);
  --declare-badge-width: clamp(60px, 8.6dvh, 74px);
  --declare-badge-padding-block: clamp(7px, 0.8dvh, 8px);
  --declare-badge-padding-inline: clamp(8px, 1vw, 10px);
  --declare-badge-font-size: clamp(0.64rem, 1.05dvh, 0.72rem);
  --self-stage-gap: clamp(10px, 1.8dvh, 20px);
  --self-stage-width: clamp(320px, 58vw, 520px);
  height: 100dvh;
  padding:
    0
    max(10px, env(safe-area-inset-right))
    max(10px, env(safe-area-inset-bottom))
    max(10px, env(safe-area-inset-left));
  overflow: hidden;
  background-position: center;
  background-size: cover;
}

.game-page__shell {
  position: relative;
  width: min(100%, 1380px);
  height: 100%;
  margin: 0 auto;
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  padding-top: env(safe-area-inset-top);
}

.game-page__side {
  display: none;
}

.game-page__main-column {
  position: relative;
  min-height: 0;
  display: grid;
  grid-template-rows:
    minmax(62px, 7fr)
    minmax(78px, 15fr)
    minmax(156px, 29fr)
    minmax(168px, 30fr)
    minmax(64px, 11fr);
  gap: clamp(6px, 0.9dvh, 12px);
  overflow: hidden;
  padding-bottom: 8px;
}

.game-page__opponent-zone,
.game-page__table-zone,
.game-page__self-zone,
.game-page__actions-zone {
  min-height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.game-page__table-zone {
  position: relative;
}

.game-page__self-zone {
  align-items: flex-end;
}

.game-page__status-toast {
  position: absolute;
  top: clamp(44px, 7.6dvh, 62px);
  left: 50%;
  z-index: 6;
  transform: translateX(-50%);
  max-width: min(88%, 420px);
  padding: 6px 12px;
  background: rgba(194, 59, 34, 0.2);
  border: 1px solid rgba(194, 59, 34, 0.36);
  border-radius: 999px;
  color: #ffcfc7;
  font-size: 0.68rem;
  text-align: center;
  backdrop-filter: blur(8px);
  box-shadow: 0 8px 18px rgba(0, 0, 0, 0.18);
}

.game-page__action-notice {
  position: absolute;
  top: clamp(4px, 1.4dvh, 14px);
  left: 50%;
  z-index: 8;
  transform: translateX(-50%);
  max-width: min(calc(100vw - 32px), 420px);
  padding: 10px 16px;
  border-radius: 999px;
  border: 1px solid rgba(211, 178, 91, 0.42);
  color: #f7eed3;
  background:
    linear-gradient(180deg, rgba(47, 38, 18, 0.96), rgba(12, 24, 20, 0.96)),
    rgba(12, 24, 20, 0.92);
  box-shadow: 0 18px 36px rgba(0, 0, 0, 0.32);
  font-size: clamp(0.86rem, 2.2vw, 1rem);
  font-weight: 800;
  text-align: center;
  pointer-events: none;
}

.game-action-notice-enter-active,
.game-action-notice-leave-active {
  transition:
    opacity 180ms ease,
    transform 180ms ease;
}

.game-action-notice-enter-from,
.game-action-notice-leave-to {
  opacity: 0;
  transform: translate(-50%, -10px);
}

.game-page__zone-anchor {
  width: 100%;
  display: flex;
  justify-content: center;
}

.game-page__zone-anchor--table {
  align-items: center;
  height: 100%;
}

.game-page__opponent-block {
  width: min(100%, var(--seat-block-width));
  display: grid;
  gap: clamp(8px, 1.2dvh, 10px);
  justify-items: center;
}

.game-page__seat-info {
  display: inline-grid;
  grid-auto-flow: column;
  grid-auto-columns: max-content;
  align-items: center;
  gap: var(--seat-info-gap);
  padding: var(--seat-info-padding-block) var(--seat-info-padding-inline);
  border-radius: 999px;
  background: rgba(9, 20, 17, 0.72);
  border: 1px solid rgba(211, 178, 91, 0.16);
  box-shadow: 0 10px 22px rgba(0, 0, 0, 0.16);
}

.game-page__seat-info--turn {
  border-color: rgba(211, 178, 91, 0.34);
}

.game-page__seat-info--offline {
  border-color: rgba(194, 59, 34, 0.3);
}

.game-page__seat-avatar {
  width: var(--seat-avatar-size);
  height: var(--seat-avatar-size);
  border-radius: 999px;
  display: grid;
  place-items: center;
  background: radial-gradient(circle at 30% 30%, #1f4334, #091310);
  border: 1px solid rgba(211, 178, 91, 0.56);
  color: #f3d88d;
  font-size: var(--seat-avatar-font-size);
  font-weight: 800;
  line-height: 1;
}

.game-page__seat-avatar--self {
  width: var(--seat-avatar-size-self);
  height: var(--seat-avatar-size-self);
}

.game-page__seat-copy {
  display: grid;
  gap: 2px;
  min-width: 0;
}

.game-page__seat-copy strong {
  color: #f2efe8;
  font-size: var(--seat-name-size);
  line-height: 1.05;
}

.game-page__seat-copy span {
  color: rgba(242, 239, 232, 0.64);
  font-size: var(--seat-copy-size);
}

.game-page__seat-copy--self {
  justify-items: start;
}

.game-page__seat-chip {
  display: grid;
  justify-items: center;
  gap: 2px;
  min-width: 66px;
}

.game-page__seat-chip span {
  color: rgba(242, 239, 232, 0.6);
  font-size: var(--seat-chip-label-size);
  letter-spacing: 0.06em;
  text-transform: uppercase;
}

.game-page__seat-chip strong {
  color: #f2efe8;
  font-size: var(--seat-chip-value-size);
  line-height: 1;
}

.game-page__preview-row,
.game-page__self-preview-row {
  display: grid;
  grid-template-columns: var(--preview-side-width) auto var(--preview-side-width);
  align-items: center;
  justify-content: center;
  justify-self: center;
  column-gap: var(--preview-gap);
  width: min(100%, var(--preview-row-width));
}

.game-page__preview-card-shell {
  min-width: var(--preview-card-min-width);
  min-height: var(--preview-card-min-height);
  display: grid;
  place-items: center;
}

.game-page__preview-card-shell :deep(.game-card) {
  width: var(--preview-card-width);
}

.game-page__preview-card-shell--self :deep(.game-card) {
  width: var(--preview-card-width-self);
}

.game-page__preview-card-placeholder {
  min-width: var(--preview-placeholder-width);
  min-height: var(--preview-placeholder-height);
  display: grid;
  place-items: center;
  border-radius: 16px;
  border: 1px dashed rgba(211, 178, 91, 0.24);
  background: rgba(10, 21, 18, 0.48);
  color: rgba(242, 239, 232, 0.48);
  font-size: var(--preview-placeholder-font-size);
}

.game-page__preview-side-spacer,
.game-page__declare-slot {
  min-width: var(--preview-side-width);
}

.game-page__declare-slot {
  display: flex;
  justify-content: flex-start;
}

.game-page__declare-badge {
  min-width: var(--declare-badge-width);
  padding: var(--declare-badge-padding-block) var(--declare-badge-padding-inline);
  border-radius: 999px;
  background: rgba(211, 178, 91, 0.12);
  border: 1px solid rgba(211, 178, 91, 0.22);
  color: #f3d88d;
  font-size: var(--declare-badge-font-size);
  font-weight: 700;
  text-align: center;
}

.game-page__declare-badge--self {
  background: rgba(211, 178, 91, 0.16);
}

.game-page__self-stage {
  display: grid;
  grid-template-rows: auto minmax(0, 1fr) auto;
  gap: var(--self-stage-gap);
  width: min(100%, var(--self-stage-width));
  align-content: end;
  align-self: end;
  padding-bottom: 0;
}

.game-page__self-hand-band {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: clamp(72px, 11dvh, 112px);
  width: 100%;
}

.game-page__self-hand-row {
  width: max-content;
  max-width: 100%;
  justify-self: center;
}

.game-page__self-info-row {
  display: flex;
  justify-content: center;
}

.game-page__seat-info--self {
  justify-self: center;
}

:deep(.game-table-center) {
  align-self: center;
  width: min(100%, 760px);
  height: 100%;
}

:deep(.game-action-panel) {
  align-self: end;
  justify-self: center;
}

@media (max-width: 900px) {
  .game-page {
    --seat-block-width: clamp(300px, 60vw, 380px);
    --preview-row-width: clamp(280px, 54vw, 360px);
    --self-stage-width: clamp(300px, 62vw, 420px);
  }
}

@media (max-width: 767px) {
  .game-page {
    --seat-block-width: clamp(280px, 92vw, 360px);
    --seat-info-gap: clamp(6px, 0.7dvh, 8px);
    --seat-info-padding-block: clamp(6px, 0.7dvh, 7px);
    --seat-info-padding-inline: clamp(8px, 1vw, 10px);
    --seat-avatar-size: clamp(28px, 3.4dvh, 30px);
    --seat-avatar-size-self: clamp(30px, 3.8dvh, 34px);
    --seat-avatar-font-size: clamp(0.72rem, 1.1dvh, 0.76rem);
    --seat-name-size: clamp(0.72rem, 1.05dvh, 0.76rem);
    --seat-copy-size: clamp(0.5rem, 0.8dvh, 0.54rem);
    --seat-chip-label-size: clamp(0.48rem, 0.8dvh, 0.54rem);
    --seat-chip-value-size: clamp(0.74rem, 1.1dvh, 0.82rem);
    --preview-side-width: clamp(64px, 18vw, 72px);
    --preview-gap: clamp(10px, 1.1dvh, 12px);
    --preview-row-width: clamp(260px, 86vw, 320px);
    --preview-card-min-width: clamp(58px, 16vw, 64px);
    --preview-card-min-height: clamp(86px, 10.8dvh, 94px);
    --preview-card-width: clamp(56px, 7dvh, 62px);
    --preview-card-width-self: clamp(58px, 7.4dvh, 66px);
    --preview-placeholder-width: clamp(50px, 13vw, 54px);
    --preview-placeholder-height: clamp(74px, 9dvh, 78px);
    --preview-placeholder-font-size: clamp(0.56rem, 0.85dvh, 0.6rem);
    --declare-badge-width: clamp(56px, 14vw, 60px);
    --declare-badge-padding-block: clamp(6px, 0.6dvh, 7px);
    --declare-badge-padding-inline: clamp(7px, 0.8vw, 8px);
    --declare-badge-font-size: clamp(0.6rem, 0.9dvh, 0.64rem);
    --self-stage-gap: clamp(8px, 1.2dvh, 10px);
    --self-stage-width: clamp(280px, 92vw, 360px);
    padding: 0 max(4px, env(safe-area-inset-left)) max(4px, env(safe-area-inset-bottom));
  }

  .game-page__shell {
    width: 100%;
  }

  .game-page__main-column {
    grid-template-rows:
      minmax(52px, 7fr)
      minmax(74px, 15fr)
      minmax(146px, 29fr)
      minmax(152px, 30fr)
      minmax(62px, 11fr);
    gap: 4px;
    padding-bottom: 6px;
  }

  .game-page__status-toast {
    top: 42px;
    max-width: calc(100% - 20px);
    font-size: 0.62rem;
    padding: 5px 10px;
  }

  .game-page__opponent-block {
    width: min(100%, var(--seat-block-width));
  }

  .game-page__self-stage {
    width: min(100%, var(--self-stage-width));
  }
}

@media (orientation: landscape) and (min-width: 960px) {
  .game-page__shell {
    grid-template-columns: minmax(120px, 14%) minmax(0, 72%) minmax(120px, 14%);
    column-gap: clamp(10px, 1.6vw, 20px);
  }

  .game-page__side {
    display: block;
    min-height: 0;
  }

  .game-page__main-column {
    grid-template-rows:
      minmax(64px, 7fr)
      minmax(82px, 15fr)
      minmax(176px, 29fr)
      minmax(176px, 30fr)
      minmax(66px, 11fr);
  }
}

@media (max-height: 760px) {
  .game-page {
    --seat-block-width: clamp(300px, 46vw, 390px);
    --seat-info-gap: clamp(6px, 0.75dvh, 8px);
    --seat-info-padding-block: clamp(6px, 0.65dvh, 7px);
    --seat-avatar-size: clamp(28px, 3.7dvh, 32px);
    --seat-avatar-size-self: clamp(30px, 4.1dvh, 35px);
    --seat-avatar-font-size: clamp(0.72rem, 1.08dvh, 0.8rem);
    --seat-name-size: clamp(0.72rem, 1.02dvh, 0.78rem);
    --seat-copy-size: clamp(0.5rem, 0.78dvh, 0.58rem);
    --seat-chip-label-size: clamp(0.48rem, 0.74dvh, 0.54rem);
    --seat-chip-value-size: clamp(0.74rem, 1.1dvh, 0.84rem);
    --preview-gap: clamp(10px, 1.15dvh, 14px);
    --preview-card-min-height: clamp(86px, 11.8dvh, 102px);
    --preview-card-width: clamp(56px, 6.8dvh, 70px);
    --preview-card-width-self: clamp(58px, 7.1dvh, 72px);
    --declare-badge-width: clamp(58px, 7.2dvh, 68px);
    --declare-badge-font-size: clamp(0.62rem, 0.92dvh, 0.68rem);
    --self-stage-gap: clamp(8px, 1.2dvh, 14px);
    --self-stage-width: clamp(300px, 54vw, 460px);
  }
}

@media (max-height: 600px) {
  .game-page__main-column {
    grid-template-rows:
      minmax(48px, 7fr)
      minmax(64px, 15fr)
      minmax(126px, 29fr)
      minmax(130px, 30fr)
      minmax(58px, 11fr);
  }

  .game-page {
    --seat-block-width: clamp(280px, 44vw, 360px);
    --seat-info-gap: 6px;
    --seat-info-padding-block: 5px;
    --seat-info-padding-inline: 8px;
    --seat-avatar-size: 28px;
    --seat-avatar-size-self: 30px;
    --seat-avatar-font-size: 0.72rem;
    --seat-name-size: 0.72rem;
    --seat-copy-size: 0.5rem;
    --seat-chip-label-size: 0.48rem;
    --seat-chip-value-size: 0.74rem;
    --preview-side-width: 66px;
    --preview-gap: 10px;
    --preview-row-width: clamp(260px, 42vw, 320px);
    --preview-card-min-width: 58px;
    --preview-card-min-height: 84px;
    --preview-card-width: 56px;
    --preview-card-width-self: 58px;
    --preview-placeholder-width: 50px;
    --preview-placeholder-height: 72px;
    --preview-placeholder-font-size: 0.56rem;
    --declare-badge-width: 58px;
    --declare-badge-padding-block: 6px;
    --declare-badge-padding-inline: 7px;
    --declare-badge-font-size: 0.6rem;
    --self-stage-gap: 8px;
    --self-stage-width: clamp(280px, 48vw, 400px);
  }

  .game-page__status-toast {
    padding-block: 4px;
  }
}
</style>
