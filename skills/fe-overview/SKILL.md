---
name: fe-overview
description: >
  Shared constraints for FRONTEND work in innate-fe: plugin tracks (domain
  vs iframe), host shell, UI layering (D0/L1/L2/L3), workspace rules,
  quality loop. innate-fe 前端任务（页面、组件、样式、主题、@innate/ui、
  plugins.registry.yaml、CLI 打包、Next.js / TanStack）的通用约束基座。
  触发词：前端、页面、组件、样式、主题、加个功能、新增页面、做这个页面、
  需求拆解、页面清单、多页需求、这个需求分几个页面、先规划再写、Page Plan、
  数据获取、mock、service layer、组件选型、组件怎么用。
  非前端（Go 后端、DevOps、纯文档、数据查询）不触发。
---

# fe-overview — 通用约束基座

所有 Web 前端技能共享的约束只维护在这里；其余技能只写特化内容。

技能按**四阶段模型**组织：`init（fe-starter）→ plan（fe-plan）→ impl（fe-page）→ refine（fe-verify）`；共享约束只维护在这里，其余技能只写特化内容。

四阶段之前还有一个**入口层**：`fe-bootstrap` 承接零上下文诉求（装环境 / 体检 / 建项目 / 发布），
在本技能之前或与之并行触发。

> **箭头是阶段集合，不是强制先后。** `init` 通常**不是起点**：多页需求先进 `plan`，
> 由 `fe-plan` 判落点——**目标插件还不存在**时才转 `fe-starter` 建插件，再回 `plan` / `impl`。
> 只有用户直接说「新建一个插件」时，`fe-starter` 才是起点。
> （2026-11-28 实测：零上下文子 Agent 拿到「做一个客户管理台，能单独跑也能挂进工作台」，
> **先产 Page Plan（落点带依据）再建插件**，plan.md 的 mtime 早于 package.json 3 秒。）

技能路由：[`skill-system/skill-routing.md`](../skill-system/skill-routing.md)（含四阶段视图）；仓库地图：[`references/repo-map.md`](./references/repo-map.md)。

> 本文 `examples/<id>` 指 examples 仓：框架仓内读 `innate-fe-examples/examples/<id>`（gitignored，`pnpm ci:check` 自动克隆），并列检出的 examples 仓为权威。

## 何时使用

- 任何 `fe-*` 动手前先读本文件（每会话一次）。
- 不确定用哪个技能，或审查改动是否符合仓库约定。

## 必填输入

无（约束基座）。

## 工作流

通读 §1–§8；具体任务转交路由表执行技能，收尾走 §5（`fe-verify`），并按 §8 硬约束清单逐条复核。

**先判是不是零上下文诉求**：用户只说「跑不起来」「装环境」「帮我建个项目」「怎么发布」，
没有插件 id / 轨道 / profile 这类前端概念时，**先转 `fe-bootstrap`**（定位阶段 → 一次推进一步），
不要在本技能里展开轨道与 profile 的讨论。

**再判是不是多页需求**：需求明显含多个页面（"加退款和批量导出"、"做一个订单管理系统"），
**先转 `fe-plan`** 产出 Page Plan（落点 / 页面清单 / 批次），再由 `fe-page` 逐页推进。
不要在一次调用里把多个页面一起写掉——那是最容易走形的地方。

## 完成标准

- [ ] 改动不违反 §1–§7；与 canonical 文档不一致处已修正
- [ ] §8 硬约束清单逐条过（动手前对照，收尾时由 `fe-verify` 复核）

## 1. 宿主与插件（先判定轨道）

业务以插件进空壳，不在 `apps/` 下另搭对等产品。

```text
plugins.registry.yaml → innate-fe-cli gen / dev
 → 轨道 A  domains/<id>/ 进打包面 · 轨道 B  apps/*/plugin.json 进 iframe
 → webshell 只消费 src/gen/ 接缝
```

| 判定                                         | 轨道                               | 参考                                                               |
| -------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------ |
| 与壳同一棵 React 树 / 同一路由器（TanStack） | A domain                           | `examples/admin-tanstack`、`docs/use-cases/03-domains-in-shell.md` |
| Next / 自带打包器 / 不能进壳的 Vite 包       | B iframe                           | `examples/web-showcase`、`docs/use-cases/02-apps-in-shell.md`      |
| 改壳布局、握手、registry                     | 改 `shells/webshell`，不是新建 app | `packages/plugin-protocol/README.md`                               |

判定后不混读参考实现；domain **不得** import 壳；CLI 子命令选型见 `innate-fe-cli` 技能。

## 2–3. UI 分层与铁律

```text
D0 设计 token（packages/ui/src/globals.css + src/themes/）
 → L1 primitives（@innate/ui；含 AI Elements）
 → L2 / 页面组合（admin-composites 管理面、ai-ui AI 工作台、scene-blocks）
 → 插件页（domain 或 iframe app）
```

上层组合下层，**不反向依赖**：package 不得 import 具体 app / domain 的路由、环境变量或业务服务；分层细节事实源 `packages/ui/README.md`。

| 规则               | 说明                                                                                                                                                                                                                                                                |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 唯一来源           | 共享 primitive 只存在于 `@innate/ui`；**任何 app / domain 不得新建 `components/ui/` 拷贝**                                                                                                                                                                          |
| 选型顺序           | 查 `packages/ui/src/components/ui/<kebab-case>.tsx` 在不在 → 已有 L2 → 插件内 wrapper（`components/<name>/`）→ 仓库级复用走 `fe-ui`（**别按组件名去 grep `packages/ui/src/index.ts`**，那是 `export *` 汇总，按名字搜搜不到）                                       |
| 消费方式           | class 合并用 `cn()`；状态变体走 CVA `variant` props；图标用 lucide 并带 `data-icon`                                                                                                                                                                                 |
| **壳侧图标白名单** | 壳只映射 6 个 lucide 名字（`shells/webshell/src/components/shell-nav.ts` 的 `NAV_ICONS`）：`House` `Plug` `ExternalLink` `LayoutDashboard` `LayoutGrid` `Monitor`。**其余名字静默退化成 `Plug`**——domain 的 nav / homeTile 图标必须取自这份名单，否则壳里显示错图标 |
| 样式               | 只用语义 token（`bg-primary`、`text-muted-foreground`）；禁硬编码色；间距用 `gap-*`                                                                                                                                                                                 |

**ToB 页面（硬门禁）**：做 ToB 管理面前必读 `packages/scene-specs/` 对应 spec，并对照 `examples/admin-tanstack`（场景视图）与 `examples/order-admin`（CRUD）实现；逐项清单见 [`../fe-page/references/scenes.md`](../fe-page/references/scenes.md) §ToB 必查。

组件分层见 `fe-ui`；选型见 `fe-page/references/scenes.md`，写法见 `fe-page/references/usage.md`。

## 4. Workspace 约定

- 新 domain 源码放 **examples 仓** `examples/<id>/`（包名 `@innate/domain-<id>`）；框架仓 `domains/` 只是 gen 复制的**打包面**（已 gitignore），不放源码。新 iframe 放 examples 仓 `examples/<id>/` 或 `apps/<id>/`（带 `plugin.json`），两者登记所在仓 `plugins.registry.yaml` 某 profile（源码在 `examples/` 下要写 `from:`）。
- **选包（L1）**：`plugins.registry.yaml` profile 决定谁进包；顶层 `references:` 只是参考仓克隆指针，不参与选包。
- **开关（L2）**：overlay / 环境变量只能遮罩**已进包**的 id——未进包的开关是死的，`verify-flags` 会拦。
- `apps/*` / `domains/*` / `shells/*` 已被 workspace glob 覆盖，不必改 `pnpm-workspace.yaml`；不要为每个插件加 `dev:<name>` 别名——具名 profile 在 examples 仓用 `pnpm dev --profile <name>`，框架仓用 `bun innate-fe-cli/src/index.ts dev --profile <name>`（本仓有 `empty` + `orders`）。
- typecheck / lint / build 全仓递归；框架仓 `pnpm test` 是根 `package.json` 的**白名单**——框架侧新包要登记 `--filter`，否则测试被静默跳过。examples 仓 `test` = `pnpm -r --filter "./examples/**" test`，无白名单。
- 壳端口固定 `4020`；其它端口以各包 `dev` / vite `server.port` 为准。

## 5. 质量闭环

**两级验证**：单页的轻量验收在 `fe-page` 内做（不跑全仓门禁）；**整批**的仓级门禁在
Page Plan 所有行都 ☑ 之后由 `fe-verify` 跑一次。改完必须实跑——
按仓门禁见 [`references/repo-map.md`](./references/repo-map.md)「门禁」段。
**不用「应该没问题」代替实际运行。**

## 6. 外部技能边界

外部技能（webapp 脚手架、shadcn 官方等）仅用于**仓库外**原型；进入本 monorepo 后：

- 本技能体系优先；与外部技能建议冲突时，以本文件与 canonical 文档为准。
- 典型冲突：外部技能在 app 层装 `components/ui/` 拷贝（违反 §2–§3）、裁剪验证顺序（违反 §5）、把新业务脚手架成独立 `apps/<name>`（违反 §1）——一律拒绝。
- shadcn CLI 只经根脚本 `pnpm ui:add` / `ui:update` / `ui:diff`（见 `fe-ui`）。

## 7. 事实源纪律

技能与文档只链接、不复制 canonical 内容。发现技能与文档不一致时，以文档为准并修正技能。

## 8. 硬约束清单（动手前对照，收尾时复核）

前七节是**说明**，这一节是**可判定的条目**。动手前扫一遍，收尾时由 `fe-verify` 逐条复核——
不要靠「我记得约束」。

| #   | 约束                                             | 怎么判定                                                              |
| --- | ------------------------------------------------ | --------------------------------------------------------------------- |
| H1  | 业务以插件进空壳，不在 `apps/` 下另搭对等产品    | 新代码落在 examples 仓的 `examples/<id>/`，不在壳仓另起工程           |
| H2  | domain 不得 import 壳                            | `examples/<id>/src` 里无 `shells/webshell` 的 import                  |
| H3  | 上层组合下层，不反向依赖                         | package 不 import 具体 app / domain 的路由、环境变量、业务服务        |
| H4  | primitive 只存在于 `@innate/ui`，不许 app 层拷贝 | 插件目录下无 `components/ui/` 拷贝目录                                |
| H5  | 只用语义 token，禁硬编码色；间距用 `gap-*`       | 无 `#rrggbb` / `rgb(` 硬编码色值，无 `space-x/y`                      |
| H6  | ToB 管理面页必读 scene-spec 并对照两份实现       | 该页有对应 spec，且对照过 scene-catalog 视图 + admin-tanstack 页面    |
| H7  | 框架仓 `domains/` 只是打包面，源码放 examples 仓 | 新增源码不在 `domains/`；`domains/` 只由 `gen` 产出                   |
| H8  | overlay / 环境变量只能遮罩**已进包**的 id        | `verify-flags` 通过；未进包的 id 没有开关                             |
| H9  | 框架仓新包要登记 `pnpm test` 白名单              | 根 `package.json` 的 `test` 脚本含该包，否则测试被静默跳过            |
| H10 | 不用「应该没问题」代替实际运行                   | 门禁命令实跑过，退出码为 0                                            |
| H11 | 多页需求先出 Page Plan，不一次写多页             | `examples/<id>/design/<feature>/plan.md` 存在且逐行 ☑                 |
| H12 | 外部技能与本文件冲突时以本文件为准               | 无 app 层 `components/ui/` 拷贝、未裁剪验证顺序、未另起 `apps/<name>` |

> H1–H10 出自 §1–§6，H11 来自四阶段模型的 plan 阶段，H12 来自 §6 外部技能边界。
> 每条的**详细口径**在对应小节；这里只放「一眼能判」的版本。
> `fe-verify` 的收尾清单引用本表——基座不是读一次就过，是每条都要过。
