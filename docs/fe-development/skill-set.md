# 建议的技能集合

> **状态（2026-10-26）**：本方案**暂缓实施**。issue #21 决定先简化现有 7 技能并通过 CRUD 黄金样例验证（issue #21；原任务归档已随 `tasks/` 于 2026-11-04 删除）；本文保留为后续方向，落地前需按届时技能现状重估（`fe-merge`、`innate-fe-cli` 的加入已改变「实现阶段 5 个」的前提）。

## 为什么是 8 个而不是 1 个或 12 个

一个大技能 `fe-ux` 包住发现、屏幕和视觉，agent 仍会在同一次调用里写组件。2026-07 的日志已经记录过技能过多时路由互相抢任务。

设计阶段拆成 3 个，是因为产物不同、停的时机不同：

| 技能        | 停在                               | 明确不做                     |
| ----------- | ---------------------------------- | ---------------------------- |
| `fe-ux`     | 谁、要完成的任务、流程、状态       | 不画组件树，不选 L1          |
| `fe-screen` | 区块、主操作、组件意图             | 不改 `packages/ui`，不写页面 |
| `fe-visual` | 语气、密度、用哪套 token、动效预算 | 不 `pnpm ui:add`，不写业务页 |

实现阶段保留现有 7 个名字（`fe-overview`、`fe-starter`、`fe-feature`、`fe-ui`、`fe-verify`、`fe-merge`、`innate-fe-cli`），避免再一次 `fe-shadcn` / `innate-ui` 式改名。改的是前置条件和描述里的触发词。

## 流水线

```text
需求
  → fe-ux          design/<feature>/brief.md + flow.md
  → fe-screen      design/<feature>/screen.md（或 scene-specs 同形文档）
  → fe-visual      design/<feature>/visual.md
  → 规格要求改 token / 新增 primitive？  fe-ui
  → 规格要求新插件？                    fe-starter
  → fe-feature     按 screen.md 实现
  → fe-verify      pnpm verify + 规格验收
```

`fe-overview` 仍是动手前读一遍的约束基座（每会话一次），不占用「首选执行技能」名额。路由表继续保证**一个任务只有一个首选技能**。

### 可以跳过上游的情况

| 进入点       | 条件                                                                                     |
| ------------ | ---------------------------------------------------------------------------------------- |
| `fe-feature` | 目标屏幕已有接受过的 `screen.md` 或 `packages/scene-specs/*-scene-spec.md`，本次只修实现 |
| `fe-ui`      | 已有 `visual.md` 写明要改的 token 或缺失的 primitive 名称                                |
| `fe-starter` | `flow.md` 已写明新插件 id、轨道和入口，本次只脚手架                                      |
| `fe-verify`  | 只复跑检查                                                                               |

没有上游产物时，不允许从 `fe-feature` 开始「边写边设计」。

## 设计技能

三个设计技能都 `disable-model-invocation: true`，由 `fe-overview` 委派。正文用仓库技能模板：何时使用、必填输入、工作流、输出契约、禁忌、完成标准。SKILL.md 只写步骤，token 名单和组件 API 用链接。

设计文件放在被设计的插件旁，不放进技能目录：

```text
examples/<plugin>/design/<feature>/
  brief.md
  flow.md
  screen.md
  visual.md
```

catalog 的 7 个场景继续用 `packages/scene-specs/`。`fe-screen` 产出新场景时，章节与 `TEMPLATE-scene-spec.md` 对齐，而不是另写一种格式。插件实现在 examples 仓 `examples/<id>/`（框架仓 `apps/`、`domains/` 只是打包面 / 入口位，当前为空），同一套 `design/` 约定跟着插件走。

### `fe-ux`

**何时使用：** 新功能、新场景、改信息架构、用户说不清页面上有什么。触发词：UX、用户流程、信息架构、任务流、空态、权限。

**必填输入：** 目标用户角色、要完成的一件事、表面类型（`tob-admin` | `marketing` | `catalog-demo`）、已有插件 id 或「尚无插件」。

**工作流：**

1. 写用户、场景目标、成功标准、非目标（对应 scene spec 的「场景目标」）。
2. 列任务流：入口、主路径、放弃、失败后回到哪里。
3. 列状态矩阵：`loading`、`empty`、`error`，以及是否需要 `partial`、`audit`、`locked`、无权限。
4. 标出导航归属：壳一级入口（capability / `plugin.json`）还是插件内二级导航。不确定轨道时只记录问题，轨道判定仍以 `fe-overview` §1 为准。
5. 停。把 `screen` 需要的开放问题写成清单，不选组件。

**输出：** `brief.md`、`flow.md`。

### `fe-screen`

**何时使用：** `brief.md` 与 `flow.md` 已存在，需要定一个或多个屏幕。触发词：页面结构、线框、场景规格、区块、组件树。

**必填输入：** 上一步两个文件的路径、屏幕 id、类别（与 scene spec 的 `category` 一致：`dashboard` | `list` | `detail` | `wizard` | `approval` | `integration` | `settings`，营销另记 `marketing`）。

**工作流：**

1. 读 `flow.md` 的主路径，每个屏幕只服务一个主任务。
2. 写组件树和区块表，字段与 `TEMPLATE-scene-spec.md` 的「标准组件树」「页面结构」相同。树里写区域角色（Header、筛选、主区、决策栏），不写 import。
3. 为每个区块写组件**意图**（「可排序的记录表」），并注明候选层：已有 L2、L1，或「库中没有」。不打开 showcase demo，不写 JSX。
4. 把状态矩阵落成每个屏幕上可见的内容：空态文案意图、错误后的主动作、只读时哪些操作消失。
5. 对照 `fe-feature/references/scenes.md` 做差距注释：现有 ToB 行能覆盖则写 scene id；覆盖不了则在规格里标明，留给 `fe-feature` 组合，而不是在这里发明新 primitive。

**输出：** `screen.md`。catalog 新场景同时落一份 `packages/scene-specs/<id>-scene-spec.md`。

### `fe-visual`

**何时使用：** 屏幕结构已定，要决定看起来如何，或要改主题。触发词：视觉、密度、主题、token、动效、营销气质。

**必填输入：** `screen.md`、表面类型、是否允许改 `packages/ui/src/globals.css` 或 `themes/`。

**工作流：**

1. 表面为 `tob-admin` 或 `catalog-demo`：沿用现有语义 token，写密度（紧凑表 / 默认卡片）和间距节奏。禁止新的展示用色。
2. 表面为 `marketing`：写一个语气词（只选一个）、一个记忆点（版式、字体配对或一处动效）、品牌色落点（`:root` / `data-theme`，不是组件 class）。
3. 动效只列预算：无、或一处（进入 / 状态切换）。不写动画实现。
4. 列出必须改仓库主题文件或缺失 primitive 的项。没有这类项则写「不进入 `fe-ui`」。
5. 检查硬编码风险：规格中的颜色全部是语义 token 名（`bg-primary`、`text-muted-foreground`）。色值只允许出现在「建议写入 `globals.css` / `themes/<name>.css`」的小节，并指向现有主题文件，不把色板抄进技能。

**输出：** `visual.md`。需要改库时，把操作交给 `fe-ui`（`select` | `add` | `theme`）。

## 实现技能要改的契约

名字和大致职责保留。重写技能时改描述、前置条件和过期路径。

### `fe-overview`

- 路由节增加设计三技能，并写明跳过条件。
- §3 选型顺序改为：先有 `screen.md` 的组件意图 → `index.ts` → 已有 L2 → 插件 wrapper → `fe-ui`。
- 继续禁止 app / domain 层 `components/ui/` 拷贝、硬编码色、domain import 壳。
- 链接改为当前树里存在的文件；`docs/use-cases` 等尚未入库的文档不要当作步骤。

### `fe-ui`

- 触发收窄为：`visual.md` 点名的 token / 主题文件变更，或 `screen.md` 标明「库中没有」且确认是仓库级 primitive。
- 「层级裁决」从本技能挪走，改由 `fe-screen` 写意图、`fe-feature` 按意图落地。本技能只执行 add / update / diff / theme。
- CLI 仍只走根脚本 `pnpm ui:add` / `ui:update` / `ui:diff`。showcase 登记路径改为 `examples/web-showcase`。

### `fe-starter`

- 必填输入改为来自 `flow.md`：插件 id、轨道、profile、入口路径。
- 删除「先想 3–5 个 MVP 路由」——路由来自 `fe-screen`。
- 参考实现改为 `examples/admin-tanstack`、`examples/web-showcase`、`examples/wandesk-ui`（examples 仓），新插件落点同样是 examples 仓 `examples/<id>/`；框架仓 `domains/` 只是 `gen` 的打包面、`apps/` 当前为空。
- 不在技能正文维护第二份目录树。

### `fe-feature`

- 必填输入增加 `screen.md`（或 scene spec）路径。
- 工作流第 2 步改为：按规格里的组件意图查 `scenes.md` 和 `usage.md`，对得上才写页面；对不上先回到 `fe-screen`，不在页面里现选布局。
- 数据接线仍用 `references/data.md`。页面保持薄，三态以规格矩阵为准。
- L3 场景块（SceneIntro 等）仍只用于 catalog 演示页。

### `fe-verify`

- 输入增加「设计产物路径」（修缺陷且规格未变时可空）。
- 命令顺序不变：`pnpm verify` = typecheck → lint → test → verify:codegen → build → verify:e2e。
- 冒烟增加设计验收：主任务在首屏可见、规格里的状态有对应 UI、无新硬编码色、壳一级导航仍来自 capability / `plugin.json`。
- `docs` / `skills` 类改动维持现有附加检查。当前检出缺少 CLI 时，codegen 与 e2e 在报告里记为阻塞原因，不改顺序、不假装通过。

## 路由表（重写后的 `skill-routing.md`）

自上而下，命中即停。

| 顺序 | 条件                                            | 技能         |
| ---- | ----------------------------------------------- | ------------ |
| 1    | 还没有用户、任务流、状态矩阵                    | `fe-ux`      |
| 2    | 有流程，还没有屏幕规格                          | `fe-screen`  |
| 3    | 有屏幕规格，视觉 / token 未决                   | `fe-visual`  |
| 4    | 规格要求改 `@innate/ui` 或主题文件              | `fe-ui`      |
| 5    | 规格要求新的 domain 或 iframe，插件目录还不存在 | `fe-starter` |
| 6    | 按已接受规格实现或修改页面                      | `fe-feature` |
| 7    | 实现已完成，或只跑检查                          | `fe-verify`  |

组合：`fe-ui`、`fe-starter`、`fe-feature` 的完成标准仍指向 `fe-verify`。缺 primitive 的委派只发生在 `visual.md` 已记录该项之后。

```mermaid
flowchart TD
    A[FE 任务] --> O[fe-overview 约束]
    O --> U{已有 brief 与 flow?}
    U -- 否 --> UX[fe-ux]
    U -- 是 --> S{已有 screen 规格?}
    S -- 否 --> SC[fe-screen]
    S -- 是 --> V{视觉与 token 已决?}
    V -- 否 --> VI[fe-visual]
    V -- 是 --> L{要改组件库或主题文件?}
    L -- 是 --> UI[fe-ui]
    L -- 否 --> P{需要新插件?}
    P -- 是 --> ST[fe-starter]
    P -- 否 --> F[fe-feature]
    UI --> VY[fe-verify]
    ST --> VY
    F --> VY
```

## 已删除技能的去向

源码已不在仓库里。重写时按下面继承，不要恢复 `skills-archive/`。

| 技能                   | 重写时                                                                       |
| ---------------------- | ---------------------------------------------------------------------------- |
| `innate-design-system` | 判断进入 `fe-visual` 的 ToB 分支；token 表留在 `packages/ui/src/globals.css` |
| `innate-visual-craft`  | 判断进入 `fe-visual` 的 marketing 分支                                       |
| `innate-composites`    | L2 选择写在 `fe-screen` 的意图里，实现时 `fe-feature` 查现有 package         |
| `scene-catalog-dev`    | 读 spec、写 `*-scene-view.tsx` 仍是 `fe-feature`                             |
| `shadcn-ui-blocks`     | 不恢复。营销区块若需要，在 `fe-screen` 里写区块意图                          |
| `fe-code-structure`    | 不恢复。目录重组不是这套 UX 流水线的一步                                     |

## 落地顺序

改动只发生在 `skills/`（2026-11-11 起的事实源；本文写作时在 `packages/skills-kit/`，已拆除），然后 `pnpm skills:install`。不要直接改 `.agents/skills/`。

1. 按本文件写 `fe-ux`、`fe-screen`、`fe-visual` 三个 `SKILL.md`（无参考资料堆在技能里；需要时一级链接到 scene spec 模板和 `globals.css`）。
2. 改 `fe-overview`、`fe-ui`、`fe-starter`、`fe-feature`、`fe-verify` 的描述、输入和过期路径。
3. 更新 `skill-system/skill-routing.md`、`registry.md`、`skills/README.md`、`skills-scripts/skills.test.mjs` 的 `EXPECTED_SKILLS`。
4. 在 `evolution-log.md` 记一笔：为何设计技能重新独立、为何不提升归档技能。
5. 跑 `pnpm skills:validate` → `bun test skills-scripts/` → `pnpm skills:install`，确认安装副本与源无 diff。

完成前不要把设计技能装进 `.agents/skills/` 试跑业务功能。验证脚本会按名单检查安装结果。
