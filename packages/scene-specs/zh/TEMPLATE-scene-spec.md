---
id: <scene-id>
last_updated: YYYY-MM-DD
personas: [<role1>, <role2>]
depends_on_patterns:
  - pattern-<name>
category: <dashboard|list|detail|wizard|approval|integration|settings>
intent: <monitor|act|decide|govern|integrate|configure>
demo_route_admin_tanstack: </route>
demo_route_admin_nextjs: </dashboard/...>
---

# <场景名称> 场景规范

## 场景目标

- **解决什么问题：**
- **成功标准：**（可观测、可验收）
- **Use when：**
- **Avoid when：**

## 标准组件树

```tsx
<ScenePage>
  <SceneIntro />
  {/* 可选区块 */}
  <SceneMain />
  <SceneAside />
  <SceneFooter />
</ScenePage>
```

## 页面结构

| 区块         | 必需 | 说明                           |
| ------------ | ---- | ------------------------------ |
| `SceneIntro` | 推荐 | 场景标题、说明与 pattern chips |
| …            |      |                                |

## 推荐组合（基准 Demo）

- 首屏主叙事：
- 次要信息：
- 下钻 / 详情：

## 审计与状态

- 权限 / 只读 / 锁定策略（如适用）
- 必须覆盖：`loading`、`empty`、`error`；按需 `partial`、`audit`、`locked`
- `loading` 必须用骨架屏且**骨架映射真实布局**（header / 卡片网格 / 表格行各自成块，
  不允许单一 `bg-muted` 灰块）；数据数字使用 `tabular-nums` 防抖动

## 动效与交互（Motion & Interaction）

- **进场**：内容首屏统一 `animate-fade-in-up`；卡片组按序错峰（`animation-delay` 60ms 步进）；
  不做整页淡入超过 `--duration-slow`
- **过渡**：状态切换（Tab、筛选、时间范围）用 `duration-base ease-out-soft` 的
  `transition-*`；悬浮抬升统一 `hover:shadow-sm`（elevation token），不缩放卡片
- **微交互**：表格行 `hover:bg-muted/50`（由 `TableRow` 默认提供）；数字变化优先补间
  （count-up），次选直接切换 + 高亮闪一次
- **时序**：hover ≤ `--duration-fast`；开合 ≤ `--duration-base`；进场 ≤ `--duration-slow`
- **可达性**：所有动效必须被 `prefers-reduced-motion` 关停（tokens.css 已全局兜底，
  组件不得再自设固定时长绕过 token）

## 关键约束

- （禁止项、层级规则、勿重复展示同一数据）

## 验收清单

- [ ] 位于统一页面壳内（`SpecPageShell` / `PageContainer` / `dashboard/layout`）
- [ ] 间距：`gap-*`，不用 `space-x-*` / `space-y-*`
- [ ] 遵守 `--content-max-width`、`--spacing-section` 等 token
- [ ] 首屏结构可映射到组件树
- [ ] 主操作有明确反馈（toast / 状态变化）
- [ ] 加载态骨架映射真实布局，不是单一灰块
- [ ] 内容进场有 `animate-fade-in-up`，动效时长全部走 `--duration-*` token
- [ ] 悬浮/过渡走 `duration-base ease-out-soft`；elevation 用 `shadow-*` token

## 参考实现

| App            | 页面落地                                             |
| -------------- | ---------------------------------------------------- |
| admin-tanstack | `examples/admin-tanstack/src/pages/<scene>/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/<scene>/page.tsx`     |

权威实现（两个 app 共用）：`packages/scene-catalog/src/scene-views/<name>-scene-view.tsx`
