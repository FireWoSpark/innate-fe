# Skill Registry

**Active** skills live in `skills/`.

## Status legend

- `active`: installed via `pnpm skills:install`
- `removed`: deleted; see evolution log

## Active

**「触发」列是触发策略的唯一事实源**——它必须与各 `SKILL.md` frontmatter 的
`disable-model-invocation` 一致，由 `pnpm skills:validate` 断言。路由表只引用本表，不复制。

| Skill           | Layer    | Purpose                                                                | 触发 | Status |
| --------------- | -------- | ---------------------------------------------------------------------- | ---- | ------ |
| `fe-overview`   | overview | 通用约束基座（插件轨道 + UI）                                          | 自动 | active |
| `fe-bootstrap`  | entry    | 零上下文入口：体检 / 装环境 / 建项目 / 发布                            | 自动 | active |
| `fe-starter`    | starter  | 从零新建 domain / iframe 插件                                          | 手动 | active |
| `fe-plan`       | plan     | 需求 → 页面清单（Page Plan）：落点 / 领域 / 页面 / 批次                | 手动 | active |
| `fe-page`       | page     | 一次做一个页面：spec / 选型 / 数据 / 单页轻量验收 / 回写计划           | 手动 | active |
| `fe-ui`         | common   | `@innate/ui` 治理、shadcn CLI、主题 / preset 采纳                      | 手动 | active |
| `fe-verify`     | common   | 批次收尾的重量验证（框架仓 `ci:check` / examples 仓四项 + 硬约束复核） | 手动 | active |
| `innate-fe-cli` | cli      | 打包 / 编排 CLI：选包、接缝、静态产物、私有源、全局安装                | 手动 | active |
| `fe-merge`      | merge    | 任务收口：feature 分支 → PR → 合并回 main                              | 手动 | active |
| `fe-profiles`   | cli      | 启动组合：`pnpm profiles` 选择器（TUI / dev / gen / prepare）          | 手动 | active |

**为什么只有两个「自动」**：自动触发的技能必须是**入口**而不是**执行**——
`fe-overview` 提供每条任务都要遵守的约束，`fe-bootstrap` 承接零上下文请求。
执行类技能保持手动（由 `fe-overview` 委派），避免技能之间互相抢任务
（2026-07 日志已记录过技能过多时的路由冲突）。

已并入（不再单独安装）：`fe-shadcn` → `fe-ui`；`fe-scene-map` / `fe-data` → `fe-page/references/`；
**`fe-feature` → `fe-page`**（2026-11-28，Page Plan 化：原「已有插件功能开发」收窄为「一次一页」，
并在前面插入 `fe-plan` 承担需求拆解）。`references/{scenes,usage,data}.md` 一并迁到 `fe-page/references/`。

## Removed（2026-09-20）

| Skill                     | Replaced by                                |
| ------------------------- | ------------------------------------------ |
| `fe-shadcn`               | `fe-ui`                                    |
| `fe-scene-map`            | `fe-page/references/scenes.md`             |
| `fe-data`                 | `fe-page/references/data.md`               |
| `fe-foundation`           | `fe-page`                                  |
| `innate-ui`               | `fe-ui`                                    |
| `innate-frontend-starter` | `fe-starter`                               |
| `ui-scenarios`            | `fe-page/references/scenes.md`             |
| `tanstack-query`          | `fe-page/references/data.md`               |
| `fe-feature`              | `fe-page`（2026-11-28 Page Plan 化重命名） |

## Archived（2026-10-26 删除目录）

`skills/skills-archive/`（历史目录）已删除。归档技能（`fe-code-structure`、`innate-design-system`、`innate-composites`、`scene-catalog-dev`、`innate-visual-craft`、`shadcn-ui-blocks`）的删除原因见 `docs/fe-development/current-skills.md`「已删除的归档技能」；需要参考时从 git 历史找回，不要按同名技能装回。

Commands run from the repo root: `pnpm skills:validate` / `pnpm skills:install`. `skills-scripts/skills.test.mjs` asserts the exact active skill list.
