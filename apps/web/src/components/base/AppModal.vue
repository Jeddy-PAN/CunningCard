<script setup lang="ts">
defineProps<{
  open: boolean;
  size?: "wide" | "fit";
  contentAlign?: "stretch" | "center";
  showCloseButton?: boolean;
}>();

const emit = defineEmits<{
  close: [];
}>();
</script>

<template>
  <teleport to="body">
    <transition name="fade">
      <div v-if="open" class="app-modal">
        <div class="app-modal__backdrop" @click="emit('close')" />
        <div
          class="app-modal__content"
          :class="[
            size === 'fit' ? 'app-modal__content--fit' : '',
            contentAlign === 'center' ? 'app-modal__content--center' : '',
          ]"
        >
          <button
            v-if="showCloseButton !== false"
            class="app-modal__close"
            type="button"
            @click="emit('close')"
          >
            关闭
          </button>
          <slot />
        </div>
      </div>
    </transition>
  </teleport>
</template>

<style scoped>
.app-modal {
  position: fixed;
  inset: 0;
  z-index: 100;
  display: grid;
  place-items: center;
  padding: 16px;
}

.app-modal__backdrop {
  position: absolute;
  inset: 0;
  background: rgba(4, 9, 8, 0.78);
  backdrop-filter: blur(10px);
}

.app-modal__content {
  position: relative;
  z-index: 1;
  width: min(100%, 760px);
  max-height: min(86vh, 920px);
  overflow: auto;
}

.app-modal__content--center {
  display: grid;
  justify-items: center;
}

.app-modal__content--fit {
  display: grid;
  justify-items: center;
  width: max-content;
  max-width: min(100%, 760px);
  overflow: visible;
}

.app-modal__close {
  position: absolute;
  top: 14px;
  right: 14px;
  z-index: 2;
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

.fade-enter-active,
.fade-leave-active {
  transition: opacity 180ms ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
</style>
