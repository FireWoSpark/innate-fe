# Skill Routing (FE)

任何前端任务**有且只有一个首选技能**。技能按**四阶段模型**组织：`init（fe-starter）→ plan（fe-plan）→ impl（fe-page）→ refine（fe-verify）`，外加入口层 / 基座 / 复用 / 打包 / 收口支撑层。判定顺序自上而下，命中即停。通用约束基座是 `fe-overview`——所有技能共享的约定只维护在那里；仓库外的通用 webapp 原型走外部技能，不适用本表。跨仓路径 / 命令 / 门禁见 `fe-overview/references/repo-map.md`。

## 四阶段视图

| 阶段   | 技能         | 职责                                                                                                     |
| ------ | ------------ | -------------------------------------------------------------------------------------------------------- |
| init   | `fe-starter` | 新建插件：先确认技术栈（默认 TanStack，Next 参考 admin-nextjs）与模板项目，再脚手架 + 登记 profile       |
| plan   | `fe-plan`    | 需求 → 页面清单：判落点（独立 / 并入）、选领域参考、拆页面（路由 + 场景 + 依赖）、定批次、落盘 Page Plan |
| impl   | `fe-page`    | 一次做一个页面：读 spec、查映射、接数据、单页轻量验收、回写计划状态                                      |
| refine | `fe-verify`  | 批次收尾的重量验证：仓级门禁 + 硬约束复核 + 验证报告                                                     |

## 路由表

| 层                    | 场景                                                | 首选技能        | 一句职责                                                  |
| --------------------- | --------------------------------------------------- | --------------- | --------------------------------------------------------- |
| **entry**（入口）     | 零上下文诉求：装环境 / 体检 / 建项目 / 发布         | `fe-bootstrap`  | 定位阶段，一次只推进一步                                  |
| **overview**（基座）  | 不确定用哪个技能 / 审查约定符合性                   | `fe-overview`   | 通用约束：轨道判定、UI 策略、workspace、质量闭环          |
| **starter**（脚手架） | 新建 domain / iframe 插件、登记 profile             | `fe-starter`    | 从零接入能被壳认到的插件                                  |
| **plan**（拆解）      | 需求含多页 / 要先规划再动手                         | `fe-plan`       | 需求 → Page Plan（落点、领域、页面清单、批次）            |
| **page**（页面）      | 已有插件内做一页 / 选型 / 接数据                    | `fe-page`       | 一次一页：场景 → 组件 → 数据 → 单页轻量验收 → 回写计划    |
| **page**（页面）      | ToB 场景页 / catalog demo / 改 scene-specs          | `fe-page`       | 先读 scene-specs，清单见其 references/scenes.md §ToB 必查 |
| **common**（复用）    | 新增 / 更新 `@innate/ui`、shadcn CLI、主题 / preset | `fe-ui`         | primitive 治理与主题采纳                                  |
| **common**（复用）    | 批次收尾验证、提交前检查                            | `fe-verify`     | 批次收尾的重量验证：仓级门禁 + 硬约束复核                 |
| **cli**（打包编排）   | 跑打包 / 编排 CLI、选包接缝排查、私有源、全局安装   | `innate-fe-cli` | 选包、接缝、静态产物、私有源                              |
| **cli**（启动组合）   | 起壳跑某个组合、选 profile、还原空壳                | `fe-profiles`   | `pnpm profiles` 选择器：TUI / dev / gen / prepare         |
| **merge**（收口）     | 任务完成后的收口、开 PR、合并回 main                | `fe-merge`      | feature 分支 → PR → 合并回 main                           |

组合规则：plan / page / ui 以 `fe-verify` 收尾——但**按两级验证**：单页只做 `fe-page` 内的轻量验收，
**整批**（Page Plan 所有行都 ☑）才跑一次仓级门禁；功能开发中选型看 `fe-page/references/scenes.md`、
用法看 `references/usage.md`、数据看 `references/data.md`；选型**没命中速查表**时按 scenes.md 的
category 三步走——① 查 `packages/ui/src/components/ui/<kebab-case>.tsx` 在不在 → ② 按 showcase 的 `componentRoutes[].category`
找等价件 → ③ 确实没有等价件才委派 `fe-ui`（表里没列 ≠ 库里没有，别造重复件）；
验证全绿后需要合并回 main 时走 `fe-merge`。

触发策略（哪些技能可被模型自动触发）**不在本表维护**——事实源是
[`registry.md`](./registry.md) 的「触发」列，由 `pnpm skills:validate` 断言与各
`SKILL.md` 的 `disable-model-invocation` 一致。当前只有两个「自动」：
`fe-overview`（每条任务的约束基座）与 `fe-bootstrap`（零上下文入口）；
其余执行技能保持手动调用或由 `fe-overview` 委派。

## 路由流程图

```mermaid
flowchart TD
    A[FE 任务] --> B{在本 monorepo 内?}
    B -- 否 --> X[外部通用技能]
    B -- 是 --> Z{零上下文诉求?}
    Z -- 是（装环境 / 建项目 / 发布） --> BS[fe-bootstrap]
    Z -- 否 --> O[fe-overview]
    O --> C{任务类型}
    C -- 新建 domain / iframe 插件 --> D[fe-starter]
    C -- 需求含多页 / 要先规划 --> PL[fe-plan]
    C -- 已有插件加页 / ToB 场景 / 数据 --> F[fe-page]
    C -- 改 @innate/ui / 主题 --> G[fe-ui]
    C -- CLI 选包 / 打包 / 私有源 --> I[innate-fe-cli]
    C -- 起壳 / 选 profile --> P[fe-profiles]
    C -- 提交前验证 --> H[fe-verify]
    H -- 任务完成要合并 --> M[fe-merge]
    D --> H
    PL --> F
    F --> H
    G --> H
    F -.确实没有等价件.-> G
    F -.目标插件还不存在.-> D
    BS -.要选包 / 接缝细节.-> I
```

**多页需求的固定走法**：`fe-plan` 产出 Page Plan → 逐行交给 `fe-page` → 全部 ☑ 后走 `fe-verify`。
`fe-plan` 与 `fe-page` 的分工边界：**拆解**（有哪几页、谁依赖谁）归 `fe-plan`，
**实现**（这一页怎么写）归 `fe-page`。

新业务落点与轨道判定见 `fe-overview` §1 / §4；接线与步骤以 use-cases 和参考实现为准，不在 starter 内维护第二份目录树。

## Install

安装 / 同步与参数（`pnpm skills:install`）见 [`../README.md`](../README.md)。
