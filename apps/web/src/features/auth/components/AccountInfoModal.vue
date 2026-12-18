<script setup lang="ts">
import AppModal from "../../../components/base/AppModal.vue";

defineProps<{
  open: boolean;
  accountName: string;
  nickname: string;
  totalMatches: number | string;
  wins: number | string;
  errorMessage: string;
  isSubmitting: boolean;
}>();

const emit = defineEmits<{
  close: [];
  changePassword: [];
  logout: [];
}>();
</script>

<template>
  <AppModal
    :open="open"
    :show-close-button="false"
    content-align="center"
    @close="emit('close')"
  >
    <div class="account-info-modal">
      <div class="account-info-modal__head">
        <p class="account-info-modal__eyebrow">CunningCard</p>
        <div class="account-info-modal__title-row">
          <p class="account-info-modal__title">账号信息</p>
          <button class="account-info-modal__close" type="button" @click="emit('close')">
            关闭
          </button>
        </div>
        <p class="account-info-modal__subtitle">当前正式账号资料与对局统计</p>
      </div>

      <div class="account-info-modal__grid">
        <article class="account-info-modal__stat">
          <span>账号名</span>
          <strong>{{ accountName }}</strong>
        </article>
        <article class="account-info-modal__stat">
          <span>昵称</span>
          <strong>{{ nickname }}</strong>
        </article>
        <article class="account-info-modal__stat">
          <span>对局数</span>
          <strong>{{ totalMatches }}</strong>
        </article>
        <article class="account-info-modal__stat">
          <span>胜局数</span>
          <strong>{{ wins }}</strong>
        </article>
      </div>

      <p v-if="errorMessage" class="account-info-modal__feedback">
        {{ errorMessage }}
      </p>

      <div class="account-info-modal__actions">
        <button
          class="account-info-modal__link"
          type="button"
          :disabled="isSubmitting"
          @click="emit('changePassword')"
        >
          修改密码
        </button>
        <button
          class="account-info-modal__link account-info-modal__link--danger"
          type="button"
          :disabled="isSubmitting"
          @click="emit('logout')"
        >
          {{ isSubmitting ? "退出中..." : "退出登录" }}
        </button>
      </div>
    </div>
  </AppModal>
</template>

<style scoped>
.account-info-modal {
  width: min(100%, 440px);
  display: grid;
  gap: 16px;
  padding: 22px 20px 18px;
  border-radius: 20px;
  background: rgba(10, 21, 18, 0.97);
  border: 1px solid rgba(211, 178, 91, 0.2);
  box-shadow: 0 18px 44px rgba(0, 0, 0, 0.34);
}

.account-info-modal__head {
  display: grid;
  gap: 6px;
}

.account-info-modal__title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.account-info-modal__eyebrow,
.account-info-modal__title,
.account-info-modal__subtitle {
  margin: 0;
}

.account-info-modal__eyebrow {
  color: #d3b25b;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  font-size: 0.78rem;
}

.account-info-modal__title {
  color: #f2efe8;
  font-size: 1.4rem;
  font-weight: 700;
}

.account-info-modal__close {
  flex: 0 0 auto;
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

.account-info-modal__subtitle {
  color: rgba(242, 239, 232, 0.68);
  font-size: 0.8rem;
}

.account-info-modal__grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.account-info-modal__stat {
  display: grid;
  gap: 6px;
  padding: 12px;
  border-radius: 14px;
  background: rgba(242, 239, 232, 0.04);
  border: 1px solid rgba(211, 178, 91, 0.08);
}

.account-info-modal__stat span {
  color: rgba(242, 239, 232, 0.66);
  font-size: 0.72rem;
}

.account-info-modal__stat strong {
  color: #f3d88d;
  font-size: 1rem;
  line-height: 1.2;
  word-break: break-word;
}

.account-info-modal__feedback {
  margin: 0;
  padding: 12px 14px;
  border: 1px solid rgba(209, 97, 70, 0.36);
  border-radius: 14px;
  color: #ffd4c7;
  background: rgba(117, 36, 22, 0.32);
}

.account-info-modal__actions {
  display: flex;
  justify-content: flex-end;
  gap: 14px;
}

.account-info-modal__link {
  padding: 0;
  border: 0;
  background: transparent;
  color: #f3d88d;
  font-size: 0.86rem;
  font-weight: 600;
  cursor: pointer;
}

.account-info-modal__link--danger {
  color: #f3d88d;
}

.account-info-modal__link:disabled {
  opacity: 0.56;
  cursor: not-allowed;
}

@media (max-width: 767px) {
  .account-info-modal {
    padding: 18px 16px 16px;
    border-radius: 16px;
  }

  .account-info-modal__grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .account-info-modal__actions {
    justify-content: space-between;
  }

  .account-info-modal__title-row {
    align-items: flex-start;
  }

  .account-info-modal__close {
    min-height: 30px;
    padding-inline: 10px;
    font-size: 0.72rem;
  }
}
</style>
