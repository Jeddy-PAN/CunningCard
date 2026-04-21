<template>
  <section class="hero-section">
    <p class="hero-section__eyebrow">双人实时博弈 H5 棋牌</p>
    <h1>诡牌</h1>
    <p class="hero-section__summary">
      围绕“宣称与质疑”展开的一局局心理博弈。V1.0 先聚焦 H5
      双人联机闭环，让玩家能快速进入、快速开局、完整打完一局。
    </p>
  </section>
</template>

<style scoped>
.hero-section {
  display: grid;
  gap: 12px;
  padding: 24px 20px 8px;
}

.hero-section__eyebrow {
  margin: 0;
  color: #d3b25b;
  font-size: 0.82rem;
  letter-spacing: 0.14em;
  text-transform: uppercase;
}

h1 {
  margin: 0;
  font-size: clamp(3rem, 9vw, 5.2rem);
  line-height: 0.95;
}

.hero-section__summary {
  max-width: 56ch;
  margin: 0;
  color: rgba(242, 239, 232, 0.78);
}
</style>
