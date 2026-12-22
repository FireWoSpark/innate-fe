# shadcn-ui 生态 · UI/UX Design Skills 调研（Top 10 开源）

> 对应 issue #58 第 2 项。调研时间 2026-11（stars 为 GitHub API 核实数据，二手来源数字标注「未核实」）。
> 目的：为 innate-fe 的 agent 技能（现居仓根 `skills/`，写作时在 `packages/skills-kit`）构建 UI/UX 设计能力找可借鉴的开源「skill」。
> 「Skill」取广义：Agent Skill（SKILL.md）、prompt 规则集、MCP、设计到代码工具，优先真正的 agent skills。

## Top 10 清单（按分类）

### A. 设计规范类（Design rules / taste）

**1. UI/UX Pro Max** — <https://github.com/nextlevelbuilder/ui-ux-pro-max-skill>
Stars 约 147k（设计类 skill 最高；skills.sh 累计安装 43.6 万+，来自 openskills.app，未核实）。
给 coding agent 一份「设计智能」知识库：79 种风格、192 套产品配色、74 组字体搭配、119 条 UX 准则、25 种图表范式（数量未核实），按技术栈给规则。
**可借鉴**：把设计知识做成结构化、可检索的数据表（风格 → 调色板 → 字体 → 图表范式映射矩阵），而不是散文 prompt；`fe-ui` / scene-specs 可做成类似的「token/风格矩阵」。

**2. Taste Skill** — <https://github.com/Leonxlnx/taste-skill>（[tasteskill.dev](https://tasteskill.dev)）
Stars 约 112k，MIT。「Anti-Slop Frontend Framework for AI Agents」。brief 推断把行业/受众/情绪映射到 Material、Carbon、Polaris、Radix、shadcn、Tailwind；`draw.mjs` 组合库（48 种 hero 构图、172 种 section 构图、44 套字阶、56 套配色）+ `lint.mjs` 用真实浏览器在 1440/768/390 三档实渲并按 slop 特征清单打回。
**可借鉴**：**规则 + 可执行 lint 双层结构**——设计品味配浏览器实渲检查脚本让门禁变红，与 `pnpm ci:check` 思路同构，可做一个 `ui-lint` 检查接缝。

**3. frontend-design + web-artifacts-builder** — [anthropics/skills](https://github.com/anthropics/skills)
仓库约 190k（Anthropic 官方技能库），Apache-2.0。frontend-design 用约 400 token 规则产出有审美主张的界面（反 Arial/Inter 默认、反紫渐变）；web-artifacts-builder 用 React + Tailwind + shadcn/ui（预装 40+ 组件）+ Parcel 打包单文件 artifact。配套 [Frontend Aesthetics Cookbook](https://github.com/anthropics/claude-cookbooks/blob/main/coding/prompting_for_frontend_aesthetics.ipynb)。
**可借鉴**：「短规则 + 确定性构建脚本」分工——审美约束放 SKILL.md（便宜、常驻），构建/校验走脚本；反模式清单（anti-AI-slop）比正面要求更有效。

**4. Hallmark** — <https://github.com/Nutlope/hallmark>
Stars 约 51k，MIT。核心主张「Visual Variety ≠ Structural Variety」——换色不算变，换骨架才算；强制先选 21 种命名 macrostructure 之一再画页面。三种模式：`audit`（按 AI tell 清单打分、不改代码）、`study`（从截图/URL 提炼设计 DNA 但拒绝克隆）、`redesign`（默认非破坏性重排）。
**可借鉴**：给布局骨架起名字并做成封闭清单（对 L2 页壳/场景规范尤其合适：先选 page skeleton，再填组件）。

### B. 设计到代码类

**5. screenshot-to-code** — <https://github.com/abi/screenshot-to-code>
Stars 约 81k，MIT。截图/设计稿/Figma 导出/URL → 干净代码（6 种栈），带「截图自检」（headless Chromium 渲染结果与原图对比迭代）。
**可借鉴**：视觉回归闭环——生成 → 实渲 → 比对 → 再修；可用 `ui_diff_check` / `ui_to_artifact` 复刻。

**6. 花叔 huashu-design** — <https://github.com/alchaincyf/huashu-design>
Stars 约 29k，MIT（2026-05 前为限制商用的个人许可，商用前需复查 LICENSE）。中文生态最流行的 agent 设计 skill：一句话产出网页/APP 原型、可编辑 PPTX、动画、信息图与五维评分专家评审。
**可借鉴**：「100% 先出三个方向初稿供选择，选定再执行」的流程硬约束；艺术指导知识库（5 流派 × 20 设计哲学）的组织方式；中文触发词设计。

### C. 组件生成类

**7. shadcn/ui 官方 Skill** — <https://ui.shadcn.com/docs/skills>（源码 [shadcn-ui/ui](https://github.com/shadcn-ui/ui) `skills/shadcn/`）
主仓库约 128k，MIT。**本调研的锚点**：检测 `components.json` 自动激活；每次交互跑 `shadcn info --json` 动态注入环境事实（框架、Tailwind 版本、别名、base 库、已装组件）；覆盖 CLI 全参考、主题（CSS 变量/OKLCH/暗色/Tailwind v4）、registry 编写、MCP；强制组合规则（表单用 `FieldGroup`、选项集用 `ToggleGroup`、语义色），生成前必须先 `shadcn docs/search` 发现组件。
**可借鉴**：技能激活靠「事实源文件存在」而非关键词（components.json ↔ 我们的 `plugins.registry.yaml` / `src/gen` 接缝）；每次交互动态注入环境事实而非写死进 prompt；「组合规则 > 单组件 API」正对 L1→L2 单向分层。

**8. shadcn-ui-mcp-server** — <https://github.com/Jpisnice/shadcn-ui-mcp-server>
Stars 约 3.1k，MIT（社区项目）。把 shadcn 组件源码/用法/安装方式作为 MCP 上下文喂给 LLM；多框架（React / svelte / vue / react-native），提供 TS 源码、demo、blocks（dashboard/日历/表单）与缓存。
**可借鉴**：registry 的「检索型」消费——组件发现/预览走工具（MCP 或 CLI），skill 文本只留决策规则；可把 `packages/ui/src/index.ts` 清单做成可查询接缝。

### D. 审查与可访问性类

**9. Impeccable** — <https://github.com/pbakaus/impeccable>
Stars 约 106k，Apache-2.0。一个 skill 打包「设计、批评、审计、重构、动画、精修」全流程的 design vocabulary（UX review、视觉层级、信息架构、认知负荷、可访问性、响应式、主题、排版/间距/色彩/动效、错误态/空态、i18n、token 复用）。产出三个持久产物：`PRODUCT.md`（产品语境）、`DESIGN.md`（从现有代码反向提炼）、`extract`（把复用 token/组件抽成设计系统）；四种页面模式（Persuade/Operate/Read/Experience）+ 20 余条命令。
**可借鉴**：「从代码反向提炼 DESIGN.md」+「token 抽取」正对应 D0 语义 token 的收敛流程；评审做成带模式与命令面的技能，输出可持久、可 diff 的规范产物。

**10. web-design-guidelines** — [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills)（同仓含 react-best-practices 等）
仓库约 34k。按 100+ 条规则审计 UI 代码，输出 `file:line` 格式发现清单；规则覆盖语义 HTML/aria/键盘、Focus、表单、动效、排版、性能、导航与状态、暗色与主题、触控、i18n；运行时从 [web-interface-guidelines](https://github.com/vercel-labs/web-interface-guidelines) 拉取最新规则。
**可借鉴**：规则即数据（单一事实源仓库）+ 评审输出机器可读格式；可把「UI 分层单向依赖 / 禁硬编码色 / 禁 `components/ui/` 拷贝」等硬约束做成规则清单供审查技能消费。

## 未入榜但可关注

- **Superdesign** — <https://github.com/superdesigndev/superdesign-skill>（约 965★）：无限画布并行探索多方向，读取既有设计系统后交回设计 prompt 或 React+Tailwind 代码。
- **Onlook** — <https://github.com/onlook-dev/onlook>（约 27k★）：React/Next.js + Tailwind 的可视化设计到代码编辑器（工具而非 skill）。
- anti-ui-slop（awesome-copilot 内，宣称基于 80 万+真实界面样本，未核实）、Debbl/shadcn-hooks、inference-sh/skills 的 agent-ui/chat-ui、awesome 榜单 [BehiSecc/awesome-claude-skills](https://github.com/BehiSecc/awesome-claude-skills) / [ComposioHQ/awesome-claude-skills](https://github.com/ComposioHQ/awesome-claude-skills) / 中文榜 [helloianneo/awesome-claude-code-skills](https://github.com/helloianneo/awesome-claude-code-skills)。
- 非开源：shadcndesign 付费 Agent Skills 合集；Cursor 的 `.cursor/rules/*.mdc` 与 [cursor.directory](https://cursor.directory) 模板。

## 结论：构建 shadcn 相关 UI/UX skill 最值得抄的 3 个做法

1. **项目感知 + 动态事实注入**（抄 shadcn 官方 skill）：技能激活靠事实源文件存在；易变信息（Tailwind 版本、已装组件、别名）每次交互动态取，正文只留稳定组合规则，并强制「先发现组件再生成」。与「CLI 是唯一组装入口、不手改生成物」的纪律天然对齐。
2. **把设计品味变成可执行 lint**（抄 taste-skill / hallmark）：给布局骨架建封闭命名清单（page skeleton 表），配浏览器实渲检查脚本（1440/768/390 三档 + slop 特征清单打回），接进 `pnpm ci:check` 门禁；audit 模式只打分不改码，评审输出 `file:line`。
3. **持久规范产物 + 分层收敛**（抄 impeccable / Vercel guidelines）：技能产出可 diff 的 `DESIGN.md` / token 清单，支持从代码反向提炼与 `extract` 收敛；规则清单独立成数据、skill 运行时拉取——落到 D0 token → L1 `@innate/ui` → L2 composites 分层上，让「设计规范」成为仓库资产。
