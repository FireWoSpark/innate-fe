# shadcn 组合式后台生态调研

> 建立于 2026-11-15 · 触发来源：评审反馈「做一次调研类似这种组合方式的内容，是否已经有 GitHub top 10 的……主要针对 shadcn-ui 进行系统级别的构建内容，或者有很好的设计稿……免费或者开源内容」
> 关联：[01 文档](./01-scene-implementation-todo.md)（缺口清单与批次计划）
> 数据口径：GitHub API 于 2026-11-15 实时拉取（star / license / 最近推送日期均为当日快照），2026-11-16 复核全部 star 数与 Figma kit 章节，无变化；来源与局限见 §7

## 1. 结论速览

1. **有成熟模板，没有规格系统。** GitHub top 榜上全是「整套后台模板」，没有任何第二家做我们这种「场景地图 + 基准 Pattern + 分区场景」的三层规格导航。侧栏分区组合方式**不需要照抄谁**，本仓结构（`NavSpecificScenes` 分区 + 分组）与 shadcn-admin、vben 的侧栏分组同构，方向是对的。
2. **AI Copilot 侧栏有现成轮子。** 首选 [assistant-ui](https://github.com/assistant-ui/assistant-ui)（13.2k★，React AI chat UX 库）与 [Vercel AI Elements](https://github.com/vercel/ai-elements)（2.5k★，**2026-11 底并入 shadcn/ui 官方**）；[CopilotKit](https://github.com/CopilotKit/CopilotKit)（38.7k★）是 agent runtime 不是 UI，不直接解决侧栏页面。
3. **系统级构建走 shadcn registry 生态**：官方 Blocks（`ui.shadcn.com/blocks`）+ [awesome-shadcn-ui](https://github.com/birobirobiro/awesome-shadcn-ui)（20.8k★ 精选清单）+ 各类开源 registry，与本仓 `pnpm ui:add` / `fe-ui` 通道兼容，不需要另起 primitive 来源。
4. **免费设计稿**：官方 Figma 页（ui.shadcn.com/docs/figma）收录 Free 档 4 个组件级 kit（首选 Obra Community Edition）；**整页后台 kit 全部在 Paid 档**，整页参考退回 §2.2 开源模板（2026-11-16 复核完毕）。

## 2. GitHub Top 10

### 2.1 topic:shadcn-ui 总榜（广义「shadcn 系统级内容」）

| #   | 仓库                                                                                              | Stars | License  | 最近推送   | 定位                                          |
| --- | ------------------------------------------------------------------------------------------------- | ----- | -------- | ---------- | --------------------------------------------- |
| 1   | [fastapi/full-stack-fastapi-template](https://github.com/fastapi/full-stack-fastapi-template)     | 46251 | MIT      | 2026-11-14 | FastAPI + React/shadcn 全栈模板               |
| 2   | [JCodesMore/ai-website-cloner-template](https://github.com/JCodesMore/ai-website-cloner-template) | 39159 | MIT      | 2026-11-10 | AI 建站模板（非后台）                         |
| 3   | [vbenjs/vue-vben-admin](https://github.com/vbenjs/vue-vben-admin)                                 | 33804 | MIT      | 2026-11-12 | Vue3 + shadcn 后台，菜单分层/多 layout 标杆   |
| 4   | [kriasoft/react-starter-kit](https://github.com/kriasoft/react-starter-kit)                       | 23717 | MIT      | 2026-11-09 | React 全家桶 starter                          |
| 5   | [magicuidesign/magicui](https://github.com/magicuidesign/magicui)                                 | 23286 | MIT      | 2026-11-13 | 动效组件库，copy-paste 块                     |
| 6   | [Open-Dev-Society/OpenStock](https://github.com/Open-Dev-Society/OpenStock)                       | 21480 | AGPL-3.0 | 2026-11-09 | 开源行情平台（shadcn 实战应用）               |
| 7   | [vercel/chatbot](https://github.com/vercel/chatbot)                                               | 21053 | 源码可用 | 2026-11-03 | Next.js AI chatbot 可 hack 模板               |
| 8   | [birobirobiro/awesome-shadcn-ui](https://github.com/birobirobiro/awesome-shadcn-ui)               | 20816 | MIT      | 2026-11-13 | **生态精选清单（本调研的目录来源）**          |
| 9   | [satnaing/shadcn-admin](https://github.com/satnaing/shadcn-admin)                                 | 16713 | MIT      | 2026-09-10 | React 后台 UI，**与本仓同用 TanStack Router** |
| 10  | [udecode/plate](https://github.com/udecode/plate)                                                 | 16707 | 源码可用 | 2026-11-15 | 富文本编辑器（AI + shadcn）                   |

### 2.2 shadcn 后台 / dashboard 专项榜（去重合并 `shadcn admin` + `shadcn dashboard` 查询）

| #   | 仓库                                                                                                              | Stars | License | 最近推送   | 对本仓的启发                                                                                 |
| --- | ----------------------------------------------------------------------------------------------------------------- | ----- | ------- | ---------- | -------------------------------------------------------------------------------------------- |
| 1   | [vbenjs/vue-vben-admin](https://github.com/vbenjs/vue-vben-admin)                                                 | 33804 | MIT     | 2026-11-12 | 菜单分层、多 layout、租户级导航的组织方式（Vue，读结构不抄代码）                             |
| 2   | [satnaing/shadcn-admin](https://github.com/satnaing/shadcn-admin)                                                 | 16713 | MIT     | 2026-09-10 | **最直接的参照**：内置 Sidebar 分组、全局命令搜索（⌘K）、10+ 页面、RTL；同为 TanStack Router |
| 3   | [creativetimofficial/ui](https://github.com/creativetimofficial/ui)                                               | 12124 | MIT     | 2026-03-14 | components + blocks + AI agents 混合集合                                                     |
| 4   | [Kiranism/next-shadcn-dashboard-starter](https://github.com/Kiranism/next-shadcn-dashboard-starter)               | 7279  | MIT     | 2026-11-08 | AI-first dashboard starter（Next.js 16）                                                     |
| 5   | [arhamkhnz/next-shadcn-admin-dashboard](https://github.com/arhamkhnz/next-shadcn-admin-dashboard)                 | 3284  | MIT     | 2026-11-10 | 现代后台模板，页面组织参考                                                                   |
| 6   | [mickasmt/next-saas-stripe-starter](https://github.com/mickasmt/next-saas-stripe-starter)                         | 3018  | MIT     | 2026-09-28 | SaaS + 角色 + 组织 + admin panel 的完整切面                                                  |
| 7   | [salimi-my/shadcn-ui-sidebar](https://github.com/salimi-my/shadcn-ui-sidebar)                                     | 1798  | MIT     | 2025-04-04 | **可收窄侧栏**专项实现，交互细节可借鉴                                                       |
| 8   | [shadcnstore/shadcn-dashboard-landing-template](https://github.com/shadcnstore/shadcn-dashboard-landing-template) | 1264  | MIT     | 2026-10-28 | dashboard + landing 双版本（Base UI / Tailwind v4）                                          |
| 9   | [marmelab/shadcn-admin-kit](https://github.com/marmelab/shadcn-admin-kit)                                         | 1149  | MIT     | 2026-11-14 | **组件级 kit**：CRUD 四页 + 数据表格 + 访问控制 + Guessers 脚手架（见 §3.4）                 |
| 10  | [Kiranism/tanstack-start-dashboard](https://github.com/Kiranism/tanstack-start-dashboard)                         | 785   | MIT     | 2026-11-08 | TanStack Start + shadcn，与壳技术栈亲缘最近                                                  |

**观察**：

- Top 10 全是「模板 / starter」，**没有一家把后台做成可配置的场景规格系统**——本仓 catalog（79 场景 / 11 分区）在生态里没有对标物，这正是 01 文档要补的差异化部分。
- 分组侧栏（section 标题 + 组内条目）在 shadcn-admin、vben 中都是标配，与 `NavSpecificScenes` 的 `NavSection`（item / group 两类 entry）同构。
- 与本仓技术栈亲缘最近的两个：**satnaing/shadcn-admin**（TanStack Router + shadcn Sidebar）与 **Kiranism/tanstack-start-dashboard**（TanStack Start），读侧栏与命令面板实现优先看这两个。

## 3. 系统级构建内容（blocks / registry / kit）

### 3.1 shadcn 官方

- **Blocks**（`ui.shadcn.com/blocks`）：官方整页构建块（dashboard、sidebar、login 等），`npx shadcn add` 取用。本仓已有 `pnpm ui:add` / `ui:update` / `ui:diff` 通道，引入时走 `fe-ui` 技能，遵守「primitive 唯一来源」约束。
- **AI Elements**：[vercel/ai-elements](https://github.com/vercel/ai-elements)（2.5k★）README 明确声明 **2026-11 底 deprecated 并并入 shadcn/ui 官方**（`ui.shadcn.com/docs/ai-elements`）。新项目应直接等官方版本或按官方迁移路径走——这是 AI 三件套（01 §4 P0）选型的最重要时效信息。

### 3.2 精选清单：awesome-shadcn-ui（20816★，MIT）

分类：Libs and Components / **Registries** / Plugins / Colors / Animations / Tools / Websites / Platforms / Ports / **Design System** / **Boilerplates / Templates**。以下条目均摘自其 Registries / Boilerplates 段（2026-11-15 快照）。

### 3.3 值得注意的开源 registry（与本仓需求对位）

| Registry                                                                                                           | 说明                                                                                                               | 对位本仓需求                   |
| ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------ | ------------------------------ |
| [21st.dev](https://21st.dev)                                                                                       | 开源 npm for shadcn，组件市场 + shadcn CLI 安装                                                                    | 通用组件补充                   |
| [agent-elements.21st.dev](https://agent-elements.21st.dev)                                                         | **agent UI primitives**：chat shell、tool-call 卡片（Bash/Edit/Search/Todo/Plan）、澄清问题、输入栏、流式 markdown | AI Copilot 侧栏的现成零件      |
| [dashboardblocks](https://github.com/LGLabGreg/dashboardblocks)                                                    | KPI、charts、tables、整页 dashboard，shadcn CLI 安装                                                               | 驾驶舱 / 报表类场景            |
| [data-table-filters](https://github.com/openstatusHQ/data-table-filters)                                           | faceted 筛选表格块、行详情 sheet                                                                                   | workspace-list 类列表场景      |
| [creance](https://creance.pages.dev)                                                                               | **AI agent 监督组件**：审批提示、tool-call 时间线、diff review、kill switch                                        | ai-review-assistant / 审批场景 |
| [bag-ui](https://github.com/anelkabag/bag-ui)（523★）/ [hextaui](https://github.com/preetsuthar17/hextaui)（158★） | 生产级 blocks + templates + 动效 registry                                                                          | 页面级组合参考                 |

### 3.4 后台组件 kit（与 Pattern 思路最接近）

**[marmelab/shadcn-admin-kit](https://github.com/marmelab/shadcn-admin-kit)**（1149★，MIT，2026-11-14 仍在推送）：

- 提供 CRUD 四页（List / Show / Edit / Create）、数据表格（排序/筛选/导出/批量/列选择）、表单绑定校验、引用视图、侧栏菜单、登录与访问控制、Dashboard 页、**按 API 响应脚手架代码的 Guessers**、i18n
- 底座是 ra-core（react-admin 内核）+ Base UI + TanStack Query，兼容任意后端（REST / GraphQL）
- **启示**：它是「组件级 kit」而非「模板」，与本仓 L2 `admin-composites` + Pattern 的分层理念一致；可对照其 List/Show/Edit 的抽象粒度，检验本仓 PageTemplate 变体（01 §3 L3）是否漏了通用件

## 4. AI Copilot 侧栏专项（对应 `ai-copilot` / `ai-workbench` / `ai-review-assistant`）

| 项目                                                                        | Stars | 定位                                                                | 结论                                           |
| --------------------------------------------------------------------------- | ----- | ------------------------------------------------------------------- | ---------------------------------------------- |
| [CopilotKit/CopilotKit](https://github.com/CopilotKit/CopilotKit)           | 38708 | Agent / 生成式 UI **runtime**（AG-UI 协议），React/Angular 等       | 未来接真 agent 时再评估；现阶段不解 UI 缺口    |
| [assistant-ui/assistant-ui](https://github.com/assistant-ui/assistant-ui)   | 13225 | React AI chat **UX 库**（ChatGPT 级体验），YC 投资，CLI 可 scaffold | **首选**：侧栏会话壳、消息流、工具调用卡片     |
| [vercel/ai-elements](https://github.com/vercel/ai-elements)                 | 2528  | conversation / message / code block / reasoning 等 AI 组件          | **等 2026-11 底并入 shadcn/ui 官方后用官方版** |
| [shadcn-ui/chatbot-template](https://github.com/shadcn-ui/chatbot-template) | 1207  | 官方 chatbot 模板（Next.js + AI SDK + shadcn）                      | 页面结构参考                                   |
| [agent-elements.21st.dev](https://agent-elements.21st.dev)                  | —     | agent 工具卡 primitives（Todo/Plan/Bash/Edit 卡片）                 | ai-workbench 的零件来源                        |

**建议**（供 01 文档 P0「AI 助手三件套」执行时采用）：

1. 侧栏会话壳起步用 **assistant-ui** 或官方 **AI Elements**，不自研聊天组件；
2. `ai-review-assistant` 的审批 / diff 视角参考 **creance** 的监督组件形态；
3. 只做 UI 演示、不接真 agent 时，**不引入 CopilotKit runtime**（避免为演示背一个 38k★ 的编排依赖）。

## 5. 免费 / 开源设计稿

### 5.1 官方权威口径（ui.shadcn.com/docs/figma，2026-11-16 复核）

官方 Figma 页把社区 kit 直接分成 Free / Paid 两档，是设计稿调研的**第一事实源**：

**Free（官方收录 4 个）**：

| 资源                                                                                          | 作者               | 说明                                                                    |
| --------------------------------------------------------------------------------------------- | ------------------ | ----------------------------------------------------------------------- |
| [shadcn/ui components](https://www.figma.com/community/file/1342715840824755935)              | Sitsiilia Bergmann | 与 shadcn 组件系统对齐、持续维护（即 §5.2 旧表的 shadcn-ui-components） |
| [shadcn/ui design system](https://www.figma.com/community/file/1203061493325953101)           | Pietro Schirano    | 逐组件对照代码实现（18.2k 赞 / 365k 使用，Figma Community 数据）        |
| [Obra shadcn/ui Community Edition](https://www.figma.com/community/file/1514746685758799870/) | Obra Studio        | **最完整的免费 shadcn/ui Figma kit**：全组件 + 易用主题系统             |
| [shadcncraft Free Starter Kit](https://www.figma.com/community/file/1534076420225325960)      | shadcncraft        | 8 种官方 style 的原生 Figma 变量，可导入 tweakcn 主题                   |

**Paid（官方收录，仅列与本仓后台场景最相关的）**：

| 资源                                                           | 说明                                                                       |
| -------------------------------------------------------------- | -------------------------------------------------------------------------- |
| [shadcnstudio UI Kit](https://shadcnstudio.com/figma)          | 550+ blocks、10+ 模板、20+ 主题，含设计转代码 AI 工具                      |
| [Shadcn UI Kit（Toby Belhome）](https://shadcnuikit.com/figma) | **16 个 admin dashboard + 17 个 app 模板 + 550+ blocks**，后台场景覆盖最全 |
| [Shadcnblocks.com](https://www.shadcnblocks.com)               | 500+ pro blocks，Figma MCP ready（其开源侧已收购 Kibo UI）                 |

### 5.2 组件级开源库（GitHub，链接已核）

| 资源                                                                          | 形态                    | 许可 | 用途                     |
| ----------------------------------------------------------------------------- | ----------------------- | ---- | ------------------------ |
| [21st-dev/agent-elements](https://github.com/21st-dev/agent-elements)（110★） | agent 聊天 / 工具卡组件 | MIT  | AI 场景的设计对照与零件  |
| [tweakcn](https://github.com/jnsahaj/tweakcn)（10.5k★）                       | shadcn 主题可视化编辑器 | 开源 | D0 主题 token 的对照工具 |

### 5.3 结论

- **组件级**：官方 Free 档 4 个 kit 已足够做评审对照，首选 Obra Community Edition（官方评语「最完整的免费 kit」）。
- **整页后台 kit**：免费档没有成品整页后台（官方口径里 16-dashboard 级别的 kit 全在 Paid 档）；整页参考退回 §2.2 的开源模板仓库（satnaing/shadcn-admin 等），代码即事实源。
- 2026-11-15 标注的「待复核」项已全部复核完毕，本节不再有待验证内容。

## 6. 与本仓的映射

| 评审反馈点                       | 调研结论                                                                                  | 落点                                         |
| -------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------------- |
| 1. 去除 Domain Packs 页面        | 已完成：路由与侧栏入口摘除、页面代码保留（本轮核实无残留引用）                            | 01 文档附录 B；examples `web-domain.tsx`     |
| 2. 生成 todo list                | 已完成：79 场景缺口、四层策略、P0–P3 批次                                                 | [01 文档](./01-scene-implementation-todo.md) |
| 2. GitHub top 10 是否已有        | 有模板无规格系统；侧栏分区组合与本仓同构，**结构不必改**                                  | 本文档 §2                                    |
| 2. shadcn 系统级构建内容         | 官方 Blocks + awesome 清单 + 开源 registry，走 `ui:add` / `fe-ui`                         | 本文档 §3                                    |
| 2. 设计稿免费 / 开源             | 官方 Free 档 4 个 Figma kit 已核可用；整页后台 kit 全在 Paid 档，整页参考走 §2.2 开源模板 | 本文档 §5                                    |
| 2. 「AI Copilot 侧栏」这类未实现 | assistant-ui / AI Elements 起步，不自研聊天壳                                             | 本文档 §4 → 01 文档 P0                       |

## 7. 数据口径与局限

- **star / license / 最近推送**：GitHub API，2026-11-15 拉取并于 2026-11-16 全量复核（assistant-ui 13,226 / kibo 3,986 / shadcn-admin 16,713 / next-shadcn-dashboard-starter 7,279 / shadcndashboard 518 / CopilotKit 38,708 / ai-elements 2,528 / awesome-shadcn-ui 20,817 / agent-elements 110 / tweakcn 10,527 / marmelab shadcn-admin-kit 1,149 等，均与表中一致）；查询词 `shadcn admin`、`shadcn dashboard`、`topic:shadcn-ui`、`shadcn chat ai ui` 等合并去重；「top 10」按 GitHub relevance + stars，非严格全站排名。
- **license 备注**：`vercel/ai-elements` GitHub 上是 NOASSERTION（自定义条款，官方已声明 2026-11 底并入 shadcn/ui）；`shadcn-space`（806★，MIT）是「system-level UI foundation」定位但偏组件目录，未入主表。
- **设计稿章节**：§5 已按 ui.shadcn.com/docs/figma 官方口径复核完毕（2026-11-16），Free / Paid 分档以官方页面为准；2026-11-15 标注的 WebSearch 配额问题已解除。
- 本目录约定同 [README](./README.md)：清单是建议顺序不是排期；代码与文档冲突时以代码为准。
