<script setup lang="ts">
const declareTypeRules = [
  "宣称只分 3 类：双高、混合、双低。",
  "2 到 7 视为低牌，8 到 A 视为高牌。",
  "双高表示两张手牌都是高牌；混合表示一高一低；双低表示两张手牌都是低牌。",
];

const roundFlow = [
  "每回合开始时，双方各自保持 2 张手牌；若牌堆不够，会先把弃牌堆洗回继续发牌，并自动从双方各收取 1 枚底注进入底池。",
  "双方需要在 15 秒内先同时完成手牌类型宣称，随后再在 15 秒内从手牌中暗选 1 张牌作为本回合比牌用牌。",
  "宣称和选牌提交后，对手只能看到你宣称的类型与已锁牌状态，不能看到你选了哪张牌。",
  "双方都锁定后进入轮流下注阶段。",
];

const bettingRules = [
  "第一回合先手随机决定；从第二回合起，由上一回合失利的一方先手。",
  "加注通过滑动条自由选择筹码数量（最低 1 筹码，上限受自己与对手双方剩余筹码共同限制，支持一键 All-in）。",
  "当双方当前下注额相同时，轮到你时可以过牌、加注、弃牌，或直接质疑。",
  "当你当前下注额落后于对手时，轮到你时可以跟注、加注或弃牌；若要质疑，必须先补齐到同额并同步发起质疑。",
  "若双方连续两次在同额状态下选择过牌，则直接进入开牌比大小。",
  "若你选择跟注，补齐下注后将直接进入开牌阶段。",
];

const challengeRules = [
  "每局初始有 2 次质疑机会。",
  "质疑检查的是：被质疑方两张手牌所对应的真实宣称类型，是否与其已提交的宣称一致。",
  "质疑成功时，质疑成功者拿走底池；被质疑方还要额外赔付一笔与质疑者当前下注额相同的筹码。",
  "质疑失败时，质疑者失去 1 次质疑机会，被质疑方拿走底池。",
  "质疑结束后，质疑者自己的手牌不会公开，只会弃掉自己本回合已选中的那张牌。",
  "被质疑方因为需要公开整手牌，所以两张手牌都会进入弃牌堆。",
  "若被质疑方宣称真实并成功扛住质疑，则下一回合会额外获得 4 张重组选牌，并从中保留 2 张进入新回合。",
];

const revealRules = [
  "正常开牌时，只公开双方本回合暗选的那 1 张牌。",
  "牌面大小按 2 < 3 < 4 < ... < K < A 处理，但只有在 2 与 A 直接比较时，2 大于 A。",
  "花色不参与大小比较。",
  "比牌获胜者拿走全部底池；若平局，双方各自收回自己本回合已经下注的筹码。",
  "正常开牌后，双方本回合已选中的牌进入弃牌堆，没有被选中的那张手牌继续保留。",
];

const timeoutRules = [
  "宣称阶段、选牌阶段、下注操作阶段、重组选牌阶段的操作时限均为 15 秒。",
  "宣称或选牌超时后，系统会自动为该玩家按概率/随机补全宣称与已选牌。",
  "下注阶段超时且双方当前下注相同，系统会自动执行过牌；若下注落后，则系统会自动弃牌。",
  "对局中断线后会进入 30 秒重连等待；超时未恢复则按失败结算。",
];

const faqItems = [
  {
    question: "“2”是不是全场最大的牌？",
    answer:
      "不是。2 只在与 A 直接比较时更大；面对 3 到 K 时，2 仍然更小。",
  },
  {
    question: "落后于对手下注时，能不能直接点质疑？",
    answer:
      "不能。你必须先把自己的下注补到与对手相同，然后才能在同一次操作中完成质疑。",
  },
  {
    question: "质疑成功后，质疑者也要亮出自己的牌吗？",
    answer:
      "不需要。质疑者自己的手牌不会公开，只会按规则弃掉自己本回合已选中的那张牌。",
  },
  {
    question: "牌堆发完了怎么办？",
    answer:
      "会把弃牌堆重新洗牌并继续使用，整局不会因为牌堆用尽而结束。",
  },
  {
    question: "整局什么时候结束？",
    answer:
      "当一方筹码耗尽时，整局结束并判负；在 V1.0 中，对局会持续推进到出现明确胜负结果。",
  },
];
</script>

<template>
  <article class="rules-content">
    <section class="rules-section">
      <p class="rules-lead">
        诡牌是一款围绕“宣称、下注、质疑”展开的双人心理博弈游戏。V1.0
        每位玩家初始拥有 1000 枚筹码，目标是通过多回合对抗拿走对手的筹码。
      </p>
    </section>

    <section class="rules-section">
      <h3>1. 游戏目标</h3>
      <ul>
        <li>通过开牌获胜、迫使对手弃牌，或成功质疑来赢得底池。</li>
        <li>当一方筹码耗尽时，整局结束。</li>
      </ul>
    </section>

    <section class="rules-section">
      <h3>2. 宣称类型</h3>
      <ul>
        <li v-for="item in declareTypeRules" :key="item">{{ item }}</li>
      </ul>
    </section>

    <section class="rules-section">
      <h3>3. 每回合怎么进行</h3>
      <ol>
        <li v-for="item in roundFlow" :key="item">{{ item }}</li>
      </ol>
    </section>

    <section class="rules-section">
      <h3>4. 下注规则</h3>
      <ul>
        <li v-for="item in bettingRules" :key="item">{{ item }}</li>
      </ul>
    </section>

    <section class="rules-section rules-section--accent">
      <h3>5. 质疑规则</h3>
      <ul>
        <li v-for="item in challengeRules" :key="item">{{ item }}</li>
      </ul>

      <p class="rules-example">
        例：若双方本回合都已经下注 10，你质疑成功后会先拿走底池 20，对方还要再额外赔付 10。
        也就是说，被质疑方本回合总损失为 20。
      </p>
    </section>

    <section class="rules-section">
      <h3>6. 开牌与弃牌</h3>
      <ul>
        <li v-for="item in revealRules" :key="item">{{ item }}</li>
      </ul>
    </section>

    <section class="rules-section">
      <h3>7. 超时与掉线</h3>
      <ul>
        <li v-for="item in timeoutRules" :key="item">{{ item }}</li>
      </ul>
    </section>

    <section class="rules-section">
      <h3>8. 常见问题</h3>

      <div v-for="item in faqItems" :key="item.question" class="rules-faq">
        <h4>{{ item.question }}</h4>
        <p>{{ item.answer }}</p>
      </div>
    </section>
  </article>
</template>

<style scoped>
.rules-content {
  display: grid;
  gap: 16px;
}

.rules-section {
  display: grid;
  gap: 12px;
  padding: 16px;
  border: 1px solid rgba(242, 239, 232, 0.1);
  border-radius: 20px;
  background: rgba(7, 19, 16, 0.56);
}

.rules-section--accent {
  border-color: rgba(211, 178, 91, 0.26);
  background:
    linear-gradient(180deg, rgba(211, 178, 91, 0.08), transparent),
    rgba(7, 19, 16, 0.72);
}

.rules-lead,
.rules-section h3,
.rules-section h4,
.rules-section p,
.rules-section ul,
.rules-section ol {
  margin: 0;
}

.rules-section h3 {
  font-size: 1.04rem;
  color: #f2efe8;
}

.rules-section h4 {
  font-size: 0.96rem;
  color: #d3b25b;
}

.rules-lead,
.rules-section li,
.rules-section p {
  color: rgba(242, 239, 232, 0.78);
  line-height: 1.65;
}

.rules-section ul,
.rules-section ol {
  display: grid;
  gap: 8px;
  padding-left: 18px;
}

.rules-example {
  padding: 12px 14px;
  border-radius: 14px;
  background: rgba(211, 178, 91, 0.1);
  border: 1px solid rgba(211, 178, 91, 0.18);
}

.rules-faq {
  display: grid;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 16px;
  background: rgba(242, 239, 232, 0.04);
}
</style>
