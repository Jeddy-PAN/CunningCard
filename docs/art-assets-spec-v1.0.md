# CunningCard V1.0 美术资源规范

## 1. 文档目的

本文档用于统一 CunningCard V1.0 的美术资源准备方式，目的是：

1. 让功能开发与美术准备并行推进。
2. 避免因为命名、尺寸、格式不统一导致返工。
3. 让当前偏文字化的 H5 前端，逐步替换为更像游戏的视觉表达。

---

## 2. 总体原则

### 2.1 文件格式

默认使用以下格式：

1. `svg`
   用于图标、花色符号、点数字形、轻量徽章、倒计时环等。
2. `png`
   用于卡牌、筹码、遮罩、发光层、精灵图、UI 边框等。
3. `webp`
   用于大背景、大横幅、房间页和主页氛围图。

### 2.2 命名规范

所有资源文件名统一要求：

1. 全小写
2. 单词之间使用下划线 `_`
3. 不允许空格
4. 不允许中文文件名
5. 非必要不在文件名里加入版本号

示例：

- `card_back_primary.png`
- `icon_challenge.svg`
- `table_bg_main.webp`
- `banner_round_win.webp`

说明：

1. 以上是规范推荐写法
2. 当前仓库中的卡牌点数字形资源，`A / J / Q / K` 暂保留为大写文件名
3. 若后续统一改回全小写，需同步更新前端资源引用

### 2.3 安全区要求

对所有界面资源统一要求：

1. 重要内容不要贴边，至少离边缘 `6%`
2. 默认按移动端缩小后依然要能看清
3. 不要把关键信息做成很小的图片内文字

### 2.4 视觉方向建议

V1.0 推荐视觉方向：

1. 深绿牌桌
2. 金色强调色
3. 象牙白文字
4. 偏写实或半写实桌游质感
5. 第一批不要走夸张卡通路线
6. 图标需要在小尺寸下依然清晰

---

## 3. 资源目录模板

推荐资源目录：

```text
apps/web/src/assets/game/
  table/
  cards/
  chips/
  icons/
  effects/
  banners/
  avatars/
  ui/
```

推荐目录细分如下：

```text
apps/web/src/assets/game/
  table/
    lounge_bg_gold.png
    table_bg_main.webp
    table_edge_frame.webp
    table_center_glow.webp
    landing_bg.webp
    room_bg.webp
  cards/
    card_back_primary.png
    card_back_alt.png
    card_frame_front.png
    card_frame_front_selected.png
    card_frame_front_locked.png
    card_shadow.png
    suit_spade.svg
    suit_heart.svg
    suit_diamond.svg
    suit_club.svg
    rank_a.svg
    rank_2.svg
    rank_3.svg
    rank_4.svg
    rank_5.svg
    rank_6.svg
    rank_7.svg
    rank_8.svg
    rank_9.svg
    rank_10.svg
    rank_j.svg
    rank_q.svg
    rank_k.svg
  chips/
    chip_1.png
    chip_5.png
    chip_10.png
    chip_50.png
    chip_allin.png
    chip_stack_shadow.png
  icons/
    icon_check.svg
    icon_call.svg
    icon_raise.svg
    icon_fold.svg
    icon_challenge.svg
    icon_ready.svg
    icon_cancel_ready.svg
    icon_leave.svg
    icon_matchmaking.svg
    icon_connected.svg
    icon_disconnected.svg
    icon_waiting.svg
    icon_playing.svg
    icon_locked.svg
    icon_turn.svg
    icon_pot.svg
    icon_discard.svg
    icon_log.svg
    declare_double_high.svg
    declare_mixed.svg
    declare_double_low.svg
  effects/
    challenge_burst.webp
    reveal_flash.webp
    card_reveal_glow.webp
    countdown_ring.svg
    countdown_warning.svg
  banners/
    banner_round_win.webp
    banner_round_lose.webp
    banner_round_draw.webp
    reconnect_banner_bg.webp
  avatars/
    avatar_default_01.webp
    avatar_default_02.webp
    avatar_default_03.webp
    avatar_default_04.webp
  ui/
    modal_frame.webp
    panel_frame.webp
    badge_success.svg
    badge_fail.svg
    pot_plate.png
    discard_stack.png
```

---

## 4. 尺寸规范

### 4.1 大背景资源

1. `landing_bg.webp`
   最低尺寸：`1920 x 1080`
2. `room_bg.webp`
   最低尺寸：`1920 x 1080`
3. `table_bg_main.webp`
   建议尺寸：`1920 x 1080`
4. `table_edge_frame.webp`
   建议尺寸：`1920 x 1080`

### 4.2 卡牌资源

扑克牌比例建议维持在 `63 : 88` 附近。

推荐源尺寸：

1. `card_back_primary.png`
   `1024 x 1434`
2. `card_back_alt.png`
   `1024 x 1434`
3. `card_frame_front.png`
   `1024 x 1434`
4. `card_frame_front_selected.png`
   `1024 x 1434`
5. `card_frame_front_locked.png`
   `1024 x 1434`
6. `card_shadow.png`
   `1024 x 1434`

### 4.3 花色与点数字形

1. 花色图标
   `128 x 128`
2. 点数字形
   `128 x 128` 或直接输出矢量

### 4.4 筹码资源

1. 每个筹码面
   `256 x 256`
2. 筹码阴影
   `256 x 256`

### 4.5 图标资源

1. 标准动作图标
   `64 x 64`
2. 小型徽章图标
   `48 x 48`
3. 推荐优先输出矢量

### 4.6 横幅与覆盖层

1. 结算横幅
   `1280 x 720`
2. 重连横幅
   `1280 x 320`
3. 爆发、闪光特效
   至少 `1024 x 1024`

---

## 5. 卡牌资源策略

### 5.1 当前推荐方案

现阶段不建议直接制作 `52` 张完整牌面大图。

推荐先准备：

1. `1` 张牌面卡框
2. `1-2` 张卡背
3. `4` 个花色图标
4. `13` 个点数字形

然后由前端动态拼装成完整牌面。

这样做的好处是：

1. 美术成本更低
2. 后续风格修改更快
3. 未来做换皮或主题切换更方便

### 5.2 可选的完整牌面方案

如果后续仍想做整套牌面，可按以下命名：

- `card_sa.png`
- `card_s2.png`
- `card_ha.png`
- `card_dk.png`
- `card_c10.png`

但这不是当前阶段的必需项。

---

## 6. 分批准备建议

### 6.1 第一批：现在就该准备

这批资源是后续功能开发最容易立刻接入的。

1. `table_bg_main.webp`
2. `landing_bg.webp`
3. `room_bg.webp`
4. `card_back_primary.png`
5. `card_frame_front.png`
6. `card_frame_front_selected.png`
7. `card_frame_front_locked.png`
8. `suit_spade.svg`
9. `suit_heart.svg`
10. `suit_diamond.svg`
11. `suit_club.svg`
12. `rank_a.svg`
13. `rank_2.svg`
14. `rank_3.svg`
15. `rank_4.svg`
16. `rank_5.svg`
17. `rank_6.svg`
18. `rank_7.svg`
19. `rank_8.svg`
20. `rank_9.svg`
21. `rank_10.svg`
22. `rank_j.svg`
23. `rank_q.svg`
24. `rank_k.svg`
25. `chip_1.png`
26. `chip_5.png`
27. `chip_10.png`
28. `chip_50.png`
29. `icon_check.svg`
30. `icon_call.svg`
31. `icon_raise.svg`
32. `icon_fold.svg`
33. `icon_challenge.svg`
34. `icon_ready.svg`
35. `icon_cancel_ready.svg`
36. `icon_leave.svg`
37. `icon_matchmaking.svg`
38. `icon_pot.svg`
39. `icon_discard.svg`
40. `declare_double_high.svg`
41. `declare_mixed.svg`
42. `declare_double_low.svg`

### 6.2 第二批：很快会用到

这批会在下注、质疑、揭示、结算推进时快速接入。

1. `table_edge_frame.webp`
2. `table_center_glow.webp`
3. `card_back_alt.png`
4. `chip_allin.png`
5. `chip_stack_shadow.png`
6. `icon_connected.svg`
7. `icon_disconnected.svg`
8. `icon_waiting.svg`
9. `icon_playing.svg`
10. `icon_locked.svg`
11. `icon_turn.svg`
12. `icon_log.svg`
13. `challenge_burst.webp`
14. `reveal_flash.webp`
15. `card_reveal_glow.webp`
16. `countdown_ring.svg`
17. `countdown_warning.svg`
18. `banner_round_win.webp`
19. `banner_round_lose.webp`
20. `banner_round_draw.webp`
21. `badge_success.svg`
22. `badge_fail.svg`
23. `discard_stack.png`
24. `pot_plate.png`
25. `reconnect_banner_bg.webp`

### 6.3 第三批：以后再补

这批不会阻塞近期开发，但会明显提升整体游戏感。

1. 默认头像
2. 游戏 logo / wordmark
3. 粒子特效精灵图
4. 教程插图
5. 规则插图
6. 装饰性边框与纹样
7. 替换主题牌桌

---

## 7. 与当前页面的对应关系

### 7.1 首页

当前直接使用黑金休闲厅氛围底图 `lounge_bg_gold.png` 搭配 CSS 渐变与玻璃拟态卡片（历史规划中的 `landing_bg.webp` 可按需继续扩展）。

### 7.2 房间页

当前同样复用黑金休闲厅氛围底图 `lounge_bg_gold.png` 与双席位铭牌风格（后续也可替换为专属 `room_bg.webp`）。

### 7.3 对局页

当前实际使用与可继续补充的资源：

1. 背景与牌桌：`lounge_bg_gold.png` 作为黑金休闲厅外围背景（替代早期偏紫的 `table_bg_main.webp`），牌桌绒面与皮革金边由 CSS 响应式椭圆牌桌绘制
2. 卡牌资源：`card_back_primary.png`、`card_frame_front*.png`、4 张花色 SVG 与 13 张点数字形 SVG 现已接入
3. 筹码表现：当前由 3D 矢量 SVG 组件 `PokerChipStack.vue` 动态渲染，后续若替换手绘位图可接入 `chips/` 目录资源
4. 宣称与动作图标、奖池 / 弃牌堆图标、结算横幅可按第二批清单逐步替换 SVG/PNG 细节

---

## 8. 给美术同学的交付要求

1. 不要把动作文字直接做进图标里
2. 需要透明背景的资源请保留透明通道
3. 如条件允许，请同时保留源文件
4. 移动端小尺寸下不要使用过细描边
5. 保持深绿牌桌 + 金色强调的统一方向

如果某个资源不确定，优先同时交付：

1. 矢量源文件
2. 最终运行时资源

---

## 9. 最小起步包

如果当前美术时间紧张，可以先只做下面这组：

1. `table_bg_main.webp`
2. `card_back_primary.png`
3. `card_frame_front.png`
4. `card_frame_front_selected.png`
5. `card_frame_front_locked.png`
6. `suit_spade.svg`
7. `suit_heart.svg`
8. `suit_diamond.svg`
9. `suit_club.svg`
10. `rank_a.svg`
11. `rank_k.svg`
12. `rank_q.svg`
13. `rank_j.svg`
14. `rank_10.svg`
15. `icon_check.svg`
16. `icon_raise.svg`
17. `icon_fold.svg`
18. `icon_challenge.svg`
19. `icon_ready.svg`
20. `icon_matchmaking.svg`

这组资源已经足够支撑下一阶段最直观的视觉替换。
