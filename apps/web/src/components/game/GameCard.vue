<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from "vue";

import cardBackPrimary from "../../assets/game/cards/card_back_primary.png";
import cardFrameFrontLocked from "../../assets/game/cards/card_frame_front_locked.png";
import cardFrameFrontSelected from "../../assets/game/cards/card_frame_front_selected.png";
import cardFrameFront from "../../assets/game/cards/card_frame_front.png";
import rank10 from "../../assets/game/cards/rank_10.svg";
import rank2 from "../../assets/game/cards/rank_2.svg";
import rank3 from "../../assets/game/cards/rank_3.svg";
import rank4 from "../../assets/game/cards/rank_4.svg";
import rank5 from "../../assets/game/cards/rank_5.svg";
import rank6 from "../../assets/game/cards/rank_6.svg";
import rank7 from "../../assets/game/cards/rank_7.svg";
import rank8 from "../../assets/game/cards/rank_8.svg";
import rank9 from "../../assets/game/cards/rank_9.svg";
import rankA from "../../assets/game/cards/rank_A.svg";
import rankJ from "../../assets/game/cards/rank_J.svg";
import rankK from "../../assets/game/cards/rank_K.svg";
import rankQ from "../../assets/game/cards/rank_Q.svg";
import suitClub from "../../assets/game/cards/suit_club.svg";
import suitDiamond from "../../assets/game/cards/suit_diamond.svg";
import suitHeart from "../../assets/game/cards/suit_heart.svg";
import suitSpade from "../../assets/game/cards/suit_spade.svg";

const RANK_ASSET_MAP: Record<string, string> = {
  A: rankA,
  K: rankK,
  Q: rankQ,
  J: rankJ,
  "10": rank10,
  "9": rank9,
  "8": rank8,
  "7": rank7,
  "6": rank6,
  "5": rank5,
  "4": rank4,
  "3": rank3,
  "2": rank2,
};

const SUIT_ASSET_MAP: Record<string, string> = {
  S: suitSpade,
  H: suitHeart,
  D: suitDiamond,
  C: suitClub,
};

const props = withDefaults(
  defineProps<{
    card?: string | null;
    faceDown?: boolean;
    selected?: boolean;
    locked?: boolean;
    disabled?: boolean;
    interactive?: boolean;
    caption?: string;
  }>(),
  {
    card: null,
    faceDown: false,
    selected: false,
    locked: false,
    disabled: false,
    interactive: false,
    caption: "",
  },
);

const emit = defineEmits<{
  click: [];
  dblclick: [];
}>();

const cardRank = computed(() => {
  if (!props.card || props.faceDown) {
    return "";
  }

  return props.card.slice(1).toUpperCase();
});

const cardSuit = computed(() => {
  if (!props.card || props.faceDown) {
    return "";
  }

  return props.card[0] ?? "";
});

const suitSymbol = computed(() => {
  switch (cardSuit.value) {
    case "S":
      return "\u2660";
    case "H":
      return "\u2665";
    case "D":
      return "\u2666";
    case "C":
      return "\u2663";
    default:
      return "";
  }
});

const suitClass = computed(() => {
  switch (cardSuit.value) {
    case "H":
    case "D":
      return "game-card__face--red";
    case "S":
    case "C":
      return "game-card__face--black";
    default:
      return "";
  }
});

const rankAssetSrc = computed(() => {
  return RANK_ASSET_MAP[cardRank.value] ?? "";
});

const suitAssetSrc = computed(() => {
  return SUIT_ASSET_MAP[cardSuit.value] ?? "";
});

const cardText = computed(() => {
  if (!props.card) {
    return "?";
  }

  return props.card.slice(1) || props.card;
});

const frameSrc = computed(() => {
  if (props.locked) {
    return cardFrameFrontLocked;
  }

  if (props.selected) {
    return cardFrameFrontSelected;
  }

  return cardFrameFront;
});

const isFlipping = ref(false);
let flipTimer: ReturnType<typeof setTimeout> | null = null;

function triggerFlipReveal() {
  if (flipTimer) {
    clearTimeout(flipTimer);
  }
  isFlipping.value = true;
  flipTimer = setTimeout(() => {
    isFlipping.value = false;
    flipTimer = null;
  }, 420);
}

watch(
  () => [props.faceDown, props.card] as const,
  ([nextFaceDown, nextCard], prev) => {
    const prevFaceDown = prev?.[0];
    if (prevFaceDown === true && nextFaceDown === false && nextCard) {
      triggerFlipReveal();
    }
  },
);

onBeforeUnmount(() => {
  if (flipTimer) {
    clearTimeout(flipTimer);
    flipTimer = null;
  }
});

function handleClick() {
  if (props.disabled || !props.interactive) {
    return;
  }

  emit("click");
}

function handleDoubleClick() {
  if (props.disabled || !props.interactive) {
    return;
  }

  emit("dblclick");
}
</script>

<template>
  <component
    :is="interactive ? 'button' : 'div'"
    class="game-card"
    :class="{
      'game-card--interactive': interactive,
      'game-card--selected': selected,
      'game-card--locked': locked,
      'game-card--disabled': disabled,
      'game-card--flipping': isFlipping,
    }"
    :disabled="interactive ? disabled : undefined"
    :type="interactive ? 'button' : undefined"
    @click="handleClick"
    @dblclick="handleDoubleClick"
  >
    <img
      v-if="faceDown"
      :src="cardBackPrimary"
      alt=""
      class="game-card__back"
    />
    <template v-else>
      <img :src="frameSrc" alt="" class="game-card__frame" />
      <div v-if="rankAssetSrc && suitAssetSrc" class="game-card__face">
        <div class="game-card__corner game-card__corner--top">
          <img :src="rankAssetSrc" alt="" class="game-card__rank-art" />
          <img :src="suitAssetSrc" alt="" class="game-card__corner-suit-art" />
        </div>
        <img :src="suitAssetSrc" alt="" class="game-card__center-suit-art" />
        <div class="game-card__corner game-card__corner--bottom">
          <img :src="rankAssetSrc" alt="" class="game-card__rank-art" />
          <img :src="suitAssetSrc" alt="" class="game-card__corner-suit-art" />
        </div>
      </div>
      <div v-else-if="cardRank && suitSymbol" class="game-card__face" :class="suitClass">
        <div class="game-card__corner game-card__corner--top">
          <span class="game-card__rank">{{ cardRank }}</span>
          <span class="game-card__corner-suit">{{ suitSymbol }}</span>
        </div>
        <span class="game-card__center-suit">{{ suitSymbol }}</span>
        <div class="game-card__corner game-card__corner--bottom">
          <span class="game-card__rank">{{ cardRank }}</span>
          <span class="game-card__corner-suit">{{ suitSymbol }}</span>
        </div>
      </div>
      <div v-else class="game-card__placeholder">
        <span>{{ cardText }}</span>
      </div>
    </template>
    <span v-if="caption" class="game-card__caption">{{ caption }}</span>
  </component>
</template>

<style scoped>
.game-card {
  position: relative;
  display: block;
  width: min(100%, var(--game-card-max-width, 118px));
  aspect-ratio: 63 / 88;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: default;
  filter: drop-shadow(0 10px 18px rgba(0, 0, 0, 0.48));
  transition:
    transform 220ms cubic-bezier(0.22, 1, 0.36, 1),
    filter 220ms ease,
    opacity 180ms ease;
}

.game-card--interactive {
  cursor: pointer;
}

.game-card--interactive:hover {
  transform: translateY(-4px);
}

.game-card--selected {
  filter:
    drop-shadow(0 14px 24px rgba(211, 178, 91, 0.36))
    drop-shadow(0 0 12px rgba(250, 227, 156, 0.32));
}

.game-card--locked {
  filter:
    drop-shadow(0 10px 18px rgba(0, 0, 0, 0.48))
    drop-shadow(0 0 10px rgba(88, 175, 118, 0.28));
}

.game-card--disabled {
  opacity: 0.72;
}

.game-card--flipping {
  animation: gameCardFlipReveal 420ms cubic-bezier(0.22, 1, 0.36, 1) both;
}

@keyframes gameCardFlipReveal {
  0% {
    transform: perspective(720px) rotateY(90deg) scale(0.92);
  }
  60% {
    transform: perspective(720px) rotateY(-8deg) scale(1.04);
  }
  100% {
    transform: perspective(720px) rotateY(0deg) scale(1);
  }
}

.game-card__frame,
.game-card__back {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
}

.game-card__face,
.game-card__placeholder {
  position: absolute;
  inset: 10.5% 13.5% 11.5%;
}

.game-card__face {
  color: #1c1c1c;
}

.game-card__face--red {
  color: #b23b34;
}

.game-card__face--black {
  color: #1f2425;
}

.game-card__corner {
  position: absolute;
  display: grid;
  justify-items: center;
  gap: clamp(1px, 0.22vw, 2px);
  width: 26%;
  line-height: 1;
}

.game-card__corner--top {
  top: 0;
  left: 0;
}

.game-card__corner--bottom {
  right: 0;
  bottom: 0;
  transform: rotate(180deg);
}

.game-card__rank {
  font-size: clamp(0.7rem, 1.2vw, 1.1rem);
  font-weight: 800;
  letter-spacing: -0.04em;
}

.game-card__corner-suit {
  font-size: clamp(0.55rem, 1vw, 0.86rem);
  font-weight: 700;
}

.game-card__center-suit {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  font-size: clamp(1.4rem, 2.8vw, 2.4rem);
  line-height: 1;
}

.game-card__rank-art,
.game-card__corner-suit-art,
.game-card__center-suit-art {
  display: block;
  object-fit: contain;
}

.game-card__rank-art {
  width: 172%;
  max-width: none;
  height: auto;
  margin-top: -22%;
  margin-bottom: -22%;
}

.game-card__corner-suit-art {
  width: 92%;
  max-width: none;
  height: auto;
  margin-top: -8%;
}

.game-card__center-suit-art {
  position: absolute;
  top: 50%;
  left: 50%;
  width: 48%;
  max-width: none;
  transform: translate(-50%, -50%);
}

.game-card__placeholder {
  display: grid;
  place-items: center;
  color: rgba(242, 239, 232, 0.9);
  font-weight: 700;
  font-size: clamp(0.7rem, 1.2vw, 1rem);
}

.game-card__caption {
  position: absolute;
  bottom: -20px;
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  font-size: 0.65rem;
  color: rgba(242, 239, 232, 0.72);
}

@media (max-width: 767px) {
  .game-card__face,
  .game-card__placeholder {
    inset: 10% 13% 11%;
  }

  .game-card__corner {
    width: 25%;
  }

  .game-card__center-suit-art {
    width: 45%;
  }
}
</style>
