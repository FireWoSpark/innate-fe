# 现状与缺口

> **状态（2026-10-26）**：本文为 2026-10-20 的分析快照，设计技能缺口的结论保留；在装名单已更新到 8 个（新增 `fe-merge`、`innate-fe-cli`、`fe-profiles`）。8 技能重写方案**暂缓**（issue #21），本次先简化现有技能并以 `examples/order-admin` 黄金样例验证。**计数与口径以 `skills/skill-system/registry.md` 为准**；下文 2026-11-08 已同步在装计数与 ToB 读 spec 口径，其余分析结论仍是当时快照。2026-11-11 起技能事实源从 `packages/skills-kit/skills/` 迁到仓根 `skills/`（包拆除，下文旧路径按新位置读）。

## 在装技能实际覆盖的阶段

路由事实源：`skills/skill-system/skill-routing.md`。测试 `skills-scripts/skills.test.mjs` 把在装名单锁死为下面 8 个。`fe-overview` 是唯一允许模型自动触发的技能，其余 `disable-model-invocation: true`，由 overview 委派。

| 技能            | 进入条件（现在）                    | 产出                            | 设计上缺什么                                                      |
| --------------- | ----------------------------------- | ------------------------------- | ----------------------------------------------------------------- |
| `fe-overview`   | 任何前端任务                        | 轨道判定、分层、token 铁律      | 约束清单，没有用户、任务或屏幕                                    |
| `fe-starter`    | 新建 domain / iframe                | 插件骨架 + registry profile     | 默认「先有插件再想页面」；MVP 路由是输入，不是设计结果            |
| `fe-feature`    | 已有插件里加页                      | 薄页面 + `lib/<domain>/` + 三态 | `references/scenes.md` 是组件查表，默认功能页直接套「通用页」组合 |
| `fe-ui`         | 加 primitive、跑 shadcn CLI、贴主题 | `packages/ui` 导出与 theme CSS  | 主题采纳是把 create 页色板写进 CSS，不先做视觉决策                |
| `fe-verify`     | 改动之后                            | `pnpm verify` 报告 + 冒烟       | 冒烟看渲染和键盘，不对照一份屏幕规格                              |
| `fe-merge`      | 任务完成后的收口                    | PR 合并回 main                  | 实现期收口，不涉及设计                                            |
| `innate-fe-cli` | 打包 / 编排 CLI 任务                | 选包、接缝、静态产物            | 命令编排视角，不产生设计产物                                      |

合并记录（`skill-system/registry.md`）说明设计信息被收进了实现技能的附录，而不是单独的上游技能：

- `fe-shadcn` → `fe-ui`
- `fe-scene-map` / `ui-scenarios` → `fe-feature/references/scenes.md`
- `fe-data` / `tanstack-query` → `fe-feature/references/data.md`
- `innate-design-system` 明确「不提升」，主题约定收进 `fe-ui`「主题 / preset 采纳」与 `packages/ui/src/themes/`

这条收敛解决了「三个脚手架技能抢同一任务」的路由问题（见 `evolution-log.md` 2026-07-03）。代价是设计阶段没有技能可停。

## 任务现在会怎样走

```text
FE 任务
  → fe-overview（轨道 + 禁止 app 层 components/ui）
  → 插件不存在？fe-starter
  → 否则 fe-feature：查 scenes.md，打开 showcase demo，写页面
  → 缺 primitive 才 fe-ui
  → fe-verify
```

`scenes.md` 把 7 个 ToB 场景（dashboard、workspace-list、record-detail、reporting-wizard、approval-review、integration-health、policy-settings）直接映射到 L1/L2 组件。规格正文在 `packages/scene-specs/`，模板已经包含目标、组件树、区块、状态和验收清单（`TEMPLATE-scene-spec.md`）。技能不负责写出这份规格；现行口径是 ToB 管理面页动手前**必读**对应 spec 并对照 `examples/admin-tanstack` / `examples/order-admin` 的既有实现（`fe-feature` 硬门禁，清单在其 `references/scenes.md` 的 ToB 必查一节）。

新页面因此常在实现时才决定：谁在用、主任务是什么、空态和权限怎么表现、密度和语气跟哪套 token。这些决定落在 TSX 里，后面的技能无法退回重做。

## 已删除的归档技能

`packages/skills-kit/skills-archive/` 已于 2026-10-26 删除（2026-10-20 的文档先行声称删除，本次落实）。下面是删除前的缺口记录，避免以后按同名技能把过期路径装回来。

| 已删除技能             | 当时想覆盖的层                | 删除原因                                                                      |
| ---------------------- | ----------------------------- | ----------------------------------------------------------------------------- |
| `innate-design-system` | D0 token、节奏、a11y、三态    | 正文复述 token；主题路径指向 `innate-desktop/templates/admin-nextjs`          |
| `innate-visual-craft`  | 营销页的语气和差异点          | 只服务 landing；落地公式和外部 `frontend-design` 安装命令与本仓轨道无关       |
| `innate-composites`    | L2 页壳、表格                 | 规范位置写成 `apps/admin-ui/...`，与现在的 `packages/admin-composites` 不一致 |
| `scene-catalog-dev`    | 按 L3 spec 做场景页           | 实现步骤与 `fe-feature` 重叠，参考 app 已过时                                 |
| `shadcn-ui-blocks`     | Landing / Auth / Dashboard 块 | 技能自己注明 `packages/ui/src/block/` 并不存在；描述宽到会抢 `fe-starter`     |
| `fe-code-structure`    | 已有目录重组                  | 有用，但是实现期治理，不是 UX 起点                                            |

值得留下的只有判断：

- 分层单向：D0 token → L1 `@innate/ui` → L2 composites → L3 / 插件页。
- ToB 管理面克制、token 驱动；营销面可以有独立语气，但品牌仍进主题 CSS，不进组件里的色值。
- 每个异步界面覆盖 `loading` / `empty` / `error`，按需再加 `partial`、`audit`、`locked`。
- 场景规格的段落结构已经在 `packages/scene-specs/TEMPLATE-scene-spec.md`，新技能应产出同形文档，而不是另起一种规格格式。

## 与当前检出的路径漂移（2026-10-26 已清理）

技能正文的主要过期路径（`domains/admin-tanstack`、`apps/web-showcase`、`tools/innate-fe-cli` 等）已于 2026-10-20 前后修正；2026-10-26 复核后又清掉了剩余死链（`docs/context/theme-convention.md`、`docs/usage/update-innate-ui.md`）并修正 `addCapability` 口径（`nav` 单入口 / `navItems` 多条目）。这条教训保留：**重写时若只加设计技能、不改链接，agent 会再次按死路径脚手架**。设计技能的参考物应指向仓库里真实存在的资产：

| 资产             | 路径                                                     |
| ---------------- | -------------------------------------------------------- |
| D0 token 与主题  | `packages/ui/src/globals.css`、`packages/ui/src/themes/` |
| L1 导出清单      | `packages/ui/src/index.ts`                               |
| L2               | `packages/admin-composites`                              |
| L3 规格与模板    | `packages/scene-specs/`（含 `TEMPLATE-scene-spec.md`）   |
| 场景导航与 mock  | `packages/scene-catalog`、`packages/scene-mocks`         |
| 可运行的参考插件 | `examples/admin-tanstack`、`examples/web-showcase`       |

## 缺口归纳

1. **没有设计停点。** 路由从表单「新建插件 / 加页 / 改 UI」开始，没有「先写规格再写代码」的命中项。
2. **组件选型被当成设计。** `scenes.md` 回答「用哪些组件」，不回答「这个屏幕要完成什么任务」。
3. **视觉决策和组件库改动绑在 `fe-ui`。** 改一个 token 和 `pnpm ui:add` 是不同风险，现在共用一个技能。
4. **验收只证明能编译和能点。** `fe-verify` 不要求对照规格检查主任务、状态和层级。
5. **旧设计技能的失败模式要避开。** 技能里不复制 token 表、不维护第二份目录树、不指向已删除的 app。
