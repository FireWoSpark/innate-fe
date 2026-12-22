# Skill Evolution Log

Record only meaningful changes tied to real deliveries.

## Template

```md
## YYYY-MM-DD - <skill-name>

### Context

- Task:
- App/Area:
- Trigger:

### What changed

- Updated:
- Added:
- Removed:

### Why

- Problem observed:
- Root cause:

### Validation

- Commands run:
- Outcome:

### Follow-ups

- Next iteration:
```

## Entries

## 2026-09-21 - retarget to host + plugin tracks

### Context

- Task: 架构总结完成后审查开发 SKILL，按空壳宿主 + domain / iframe 两条轨道改写。
- Trigger: 技能仍按「独立 apps/<name> 产品」脚手架，与 `docs/modules/`、`docs/use-cases/` 不一致。

### What changed

- `fe-overview`：§1 改为轨道判定（domain / iframe / 改壳）；触发域补上 `domains/*` 与 innate-fe-cli。
- `fe-starter`：从「新建 Web app」改为「新建插件」；删除 `references/nextjs-wiring.md` 与 `tanstack-wiring.md`（含过期 `cp -r` 与错误端口）。
- `fe-feature`：范围改为已有 domain / iframe；scenes.md 去掉落地页/邮件/聊天；data.md 不再假设独立 Start loader。
- `fe-ui`：showcase 明确为 `apps/web-showcase`。
- `fe-verify`：闭环对齐根脚本 `pnpm verify`（含 codegen / e2e）；不再声称与不存在的 ci.yml 同序。
- `skill-routing.md` / `registry.md` / 安装 README / tests：去掉 wiring 附录断言。

### Why

- Problem observed: agent 会被带到 `apps/<name>` 独立产品、错误目录树和过期验证顺序。
- Root cause: 技能未随 plugin 模式落地更新；附录与正文自相矛盾。

### Validation

- Commands run: `pnpm --filter @innate/fe-skillkits skills:validate`、`skills:test`、`skills:sync`

### Follow-ups

- 2026-09-21：补 `fe-feature/references/usage.md`（showcase demo 查法，不抄 API）。

## 2026-07-03 - phase 1 bootstrap-only

### Context

- Task: Simplify agent skills to fe-starter only for project creation.
- Trigger: Validate bootstrap flow before enabling L1/L2/L3 skills.

### What changed

- Moved 11 skills to `skills-archive/`.
- `skills/` and `.agents/skills/` now contain only `fe-starter`.
- Tests assert single-skill install + reference files.

### Validation

- `pnpm skills:validate`, `pnpm skills:test`, `pnpm skills:sync`

## 2026-07-03 - admin-*-starter removal

### Context

- Task: Consolidate bootstrap skills under `fe-starter`.
- App/Area: `packages/skills-kit/skills/`.
- Trigger: `admin-nextjs-starter` / `admin-tanstack-starter` overlapped with `fe-starter` and contained outdated routing (`(with-layout)/`).

### What changed

- Removed `admin-nextjs-starter`, `admin-tanstack-starter` from skills-kit.
- Added `fe-starter/references/nextjs-wiring.md` and `tanstack-wiring.md`.
- Merged trigger keywords into `fe-starter` description.
- Fixed `innate-frontend-starter` TanStack reference to `../innate-desktop/templates/admin-tanstack`.

### Why

- Problem observed: Three skills could serve as bootstrap entry; agents routed inconsistently.
- Root cause: Legacy `.claude/skills` starters not retired after `fe-starter` landed.

### Validation

- Commands run: `pnpm skills:sync`, `pnpm skills:validate`, `pnpm skills:test`
- Outcome: 12 skills installed to `.agents/skills`.

### Follow-ups

- Next iteration: Further narrow `innate-frontend-starter` vs `fe-starter` boundaries.

## 2026-07-02 - project-bootstrap-orchestrator

### Context

- Task: Bootstrap governance for greenfield workflows.
- App/Area: Monorepo skill system.
- Trigger: Need one top-level skill to manage frontend delivery skill sequence.

### What changed

- Added orchestration skill with 7-phase workflow and skill composition map.
- Added a governance hub to track registry, templates, and evolution records.

### Why

- Problem observed: Useful skills existed, but entry path and sequencing were inconsistent.
- Root cause: No single orchestration layer or lifecycle tracking.

### Validation

- Commands run: N/A (docs/skills structure update only).
- Outcome: New governance directory created and linked references documented.

### Follow-ups

- Next iteration: Add delivery examples (GitHub Trending flow) and tighten DoD command set.

## 2026-08-16 - phase 2 skill collection

### Context

- Task: 可控前端开发 SKILL 集合（tasks/features/fe-skill-collection/fe-skill-collection.md）。
- App/Area: `packages/skills-kit/skills/`.
- Trigger: 仓库重新定位为 client 端基础框架（Web + Desktop）；phase 1 只有 fe-starter，desktop 方向与功能开发无技能覆盖；外部 shadcn 类技能与仓库约定存在冲突风险。

### What changed

- Added: `fe-feature`（重写自归档 fe-foundation，合并 ui-scenarios 选型段）、`ui-primitive-steward`（重写自 innate-ui）、`desktop-app-starter`（新建，desktop 方向入口）、`fe-verify`（新建，统一验证闭环）。
- Added: `fe-feature/references/data-fetching.md`（自归档 tanstack-query 改写）。
- Rewritten: `skill-system/skill-routing.md` 为完整路由表（Web/Desktop × bootstrap/feature/verify）；`registry.md` 更新 active/archived 处置。
- Updated: `tests/run-tests.mjs` 断言 5 个 active 技能；`skills-archive/README.md` 标注 superseded/merged/deprecated。
- Deprecated: `innate-frontend-starter`（与 fe-starter 重复）。

### Why

- Problem observed: 归档技能边界重叠、无确定路由；shadcn CLI 存在 app 层拷贝的冲突入口。
- Root cause: phase 1 只验证 bootstrap，分层技能长期停留在 archive 未做归并。

### Validation

- Commands run: `pnpm skills:validate`, `pnpm skills:test`, `pnpm skills:sync`
- Outcome: 5 skills installed to `.agents/skills` 等安装点。

### Follow-ups

- Next iteration: phase 3 提升 theme-token / scene-catalog-dev / innate-visual-craft / fe-code-structure；fe-starter 与 desktop-app-starter 各冒烟一个 MVP app 过 fe-verify 闭环。

## 2026-08-17 - phase 2 hardening (de-bilingual + dedup + CI alignment)

### Context

- Task: skills review 后的优化轮（fe-skill-collection follow-up）。
- Trigger: review 发现 fe-starter 与 ui-primitive-steward 的 shadcn 章节双入口、双语正文 token 成本翻倍、CI test filter 缺 desktop-shell。

### What changed

- `fe-starter`：「更新 packages/ui」章节瘦身为指针（唯一入口 = ui-primitive-steward）；全文去双语化（356 → ~200 行）。
- 4 个 phase-2 技能同步去双语：正文纯中文，frontmatter description 保持双语（触发依赖它）。
- `validate-skills.mjs`：推荐 section 检查接受中英双语标题（When to use / 何时使用 等）。
- `fe-verify`：补充"根 test 脚本与 CI filter 同步"条款；`desktop-app-starter` DoD 增加新 app 渲染 smoke test 要求。
- `.github/workflows/ci.yml`：test filter 补上 `@innate/desktop-shell`（此前 CI 漏跑 50 个壳单测）。
- `skill-routing.md`：新增 mermaid 路由流程图。

### Why

- 双入口违反单一事实源；双语正文信息重复、触发后 context 成本翻倍；CI 与 fe-verify 声称的"一致"不属实。
- 评估过合并 fe-starter + ui-primitive-steward 为 fe-common、及拆中英双 skill 变体两个方案，均否决（见 routing 流程图注释与 tasks/features/fe-skill-collection）。

### Validation

- Commands run: `pnpm skills:validate`, `pnpm skills:test`, `pnpm skills:sync` — 全绿，5 技能 × 3 安装点。

## 2026-08-17 - layered naming (starter / feature / common)

### Context

- Task: 技能命名分层化（fe-skill-collection follow-up）。
- Trigger: 用户提出按层命名：common 是 common、starter 管脚手架、feature 单独路由，名字要好记。

### What changed

- Renamed: `ui-primitive-steward` → `fe-ui`；`desktop-app-starter` → `desktop-starter`。
- 分层模型写入 `skill-routing.md` / `registry.md`：starter（fe-starter、desktop-starter）/ feature（fe-feature）/ common（fe-ui、fe-verify，被所有层复用）。
- 全部引用点同步：5 个技能正文与 description、tests/run-tests.mjs、docs/README.md、AGENTS.md、README.md（双语）、skills-kit/README.md、skills-archive/README.md、任务文件。
- 否决项记录：fe-common 合并技能（触发稀释 + context 浪费）与中英双 skill 变体（双事实源漂移）均不采用；common 作为层而非合并技能存在。

### Validation

- Commands run: `pnpm skills:validate`, `pnpm skills:test`, `pnpm skills:sync`
- Outcome: 5 skills × 3 安装点，全绿；安装点目录按字母序呈现分层聚类。

## 2026-08-18 - overview-based restructure (8 skills)

### Context

- Task: 技能体系重排（fe-skill-collection follow-up；用户指示：从 overall 开始，通用约束集中，栈路由分离，场景映射与数据获取独立成技能，design 后续专用技能）。
- Trigger: 通用约束在 5 个技能间重复维护；场景选型与数据获取嵌在 fe-feature 内无法独立路由。

### What changed

- Added: `fe-overview`（通用约束基座：分层模型、UI 与共享组件策略、栈路由原则、workspace 约定、质量闭环、外部技能边界、事实源纪律）。
- Added: `fe-scene-map`（自归档 ui-scenarios 提升：12 类通用场景 + 7 个 ToB 场景速查）、`fe-data`（自归档 tanstack-query 提升 + fe-feature/references/data-fetching.md 并入后删除）。
- Rewritten: `fe-starter`（瘦身为脚手架特化，通用约束指引 fe-overview；补"勿整目录 cp -r / 跳过 .env 与产物"条款，对齐 sprint P1-05）、`fe-feature`（选型委派 fe-scene-map、数据委派 fe-data；范围限定 Web app）。
- `fe-ui` / `desktop-starter` / `fe-verify` 顶部接 fe-overview 指针。
- 命名预留：phase 3 设计技能定名 `fe-design`（原 theme-token 提法废弃）。
- skill-refine sprint 任务书中的旧技能名批量更新为 fe-ui / desktop-starter。
- 三层模型扩为四层：overview / starter / feature / common（fe-ui、fe-scene-map、fe-data、fe-verify）。

### Validation

- Commands run: `pnpm skills:validate`（零警告）, `pnpm skills:test`, `pnpm skills:sync`
- Outcome: 8 skills × 3 安装点。

### Follow-ups

- Next iteration: sprint P0-03/P0-04（插件导入安全、受管同步）；fe-design 提升；冒烟演练（web bootstrap / feature / primitive / desktop plugin 各一次）。

## 2026-08-18 - fe-overview auto-trigger gatekeeper

### Context

- Trigger: 用户要求一个"只有涉及前端开发才触发"的入口。

### What changed

- `fe-overview` 移除 `disable-model-invocation`，成为唯一允许模型自动触发的技能；description 严格限定触发域（仅本仓库前端工作：页面/组件/样式/主题/apps/*/packages/ui），并写明负向触发（后端、Go/CLI、运维、纯文档、数据查询、仓库外项目不触发）。
- 其余 7 个执行技能保持手动调用 / overview 委派。
- `skill-routing.md` 记录触发策略。

### Validation

- `pnpm skills:validate` / `skills:test` / `skills:sync` 全绿。

## 2026-09-20 - collapse to 5 active skills

### Context

- Trigger: 审查认为 8 个活跃 + 11 个归档过厚；fe-ui 与 fe-shadcn 重复，scene-map / data 只是查表。

### What changed

- Merged: `fe-shadcn` → `fe-ui`（CLI 步骤指向 `docs/usage/update-innate-ui.md`）。
- Folded: `fe-scene-map` → `fe-feature/references/scenes.md`；`fe-data` → `fe-feature/references/data.md`。
- Active set: `fe-overview` · `fe-starter` · `fe-feature` · `fe-ui` · `fe-verify`。
- Removed archive copies already superseded: `fe-foundation`、`innate-ui`、`innate-frontend-starter`、`ui-scenarios`、`tanstack-query`。
- Canonical primitive list: `packages/ui/src/index.ts`（不再指向不存在的 COMPONENT_CATALOG.md）。

### Validation

- Commands run: `pnpm skills:validate`, `pnpm skills:test`, `pnpm skills:sync`

## 2026-10-20 - add fe-merge（补记）

### Context

- Trigger: 任务收口（feature 分支 → PR → 合并回 main）需要技能化，执行体是 `scripts/auto-merge.mjs`；并要解释为什么不用 `gh pr merge --auto`（私有仓 + GitHub Free 配不了 required status checks，PR #12/#13 前科）。
- 当时的提交只改了技能源与安装点，漏了 registry / installed-README / evolution-log 登记，本条与 2026-10-26 的条目一并补齐。

### What changed

- 新增 `fe-merge`：前置确认 → `auto-merge.mjs` 四种模式 → hook 安装 → 收口后核对。
- Active set 变为 6 个：fe-overview · fe-starter · fe-feature · fe-ui · fe-verify · fe-merge。

### Validation

- `pnpm skills:validate` / `skills:test` / `skills:sync`；随后两次加固（「查不到检查」按未绿处理；CI 模式 lockfile 同步）。

## 2026-10-26 - simplify + drift fixes + order-admin golden example

### Context

- Trigger: issue #21「重新 Review 当前 FE Skill，进行简化并且通过一个实际 CRUD 的案例验证效果（订单管理项目）」。
- 审查结论：同一规则维护 3–6 份；fe-merge 约 40% 复述脚本行为与 AGENTS.md；fe-ui「层级裁决」与 fe-overview §3 重复；`addCapability("nav")` 与参考实现（admin-tanstack 用 `navItems`）口径不一；死链与登记缺口（registry / installed-README 缺 fe-merge，`docs/context/theme-convention.md`、`docs/usage/update-innate-ui.md` 已不存在）。

### What changed

- 单源化：共享约束的唯一事实源是 fe-overview §1–§7；执行技能只留特化内容。
- fe-ui：删「层级裁决」（指向 fe-overview §3）、修主题死链（指向 `packages/ui/src/themes/theme-selector.tsx`）、让出触发词「组件选型」（归 fe-feature）。
- fe-merge：119 → 97 行，行为表 / hook 细节改为指向 `--dry-run` 与 `docs/use-cases/08-auto-merge-hook.md`。
- fe-starter / fe-feature：`addCapability` 写明 `nav`（单入口）/ `navItems`（多条目，admin-tanstack 用法）；删与 fe-overview 重复的禁忌项；L3 场景块警告收敛到 `references/scenes.md` 单份。
- 治理：registry / installed-README 补 fe-merge；skill-routing 修死链、删归档路由；**删除 `skills-archive/`**（文档此前已声称删除，本次落实）；`packages/ui/README.md` 修过时路径与命令（统一根 `pnpm ui:*`），删包内遗留 `shadcn:*` 脚本（其一指向已不存在的 `tools/innate-fe-cli`）。
- 新增 `examples/order-admin`（订单管理 CRUD 黄金样例，domain 轨道）验证技能可执行性；`docs/fe-development/` 的 8 技能重写方案标记暂缓。

### 摩擦回环（按技能实建 order-admin 后发现，净室抽验前先修）

- fe-starter / fe-overview §4：源码落点由 `domains/<id>/` 改为 `examples/<id>/`（`domains/` 是 gen 复制出的打包面）；domain 步骤补 registry 的 `from:` 字段；新增「根 package.json 的 test 白名单」登记步（漏了测试被静默跳过）。
- fe-feature/references/data.md：TanStack Query 改为「引入查询库之前」小节，默认口径改为仓内现状（typed service + 轻量 hook）。
- fe-feature/references/scenes.md：L2 `DataTable` 是 showcase demo 形态，生产列表改走 L1 `Table` + `@tanstack/react-table` 自建列。
- fe-verify：补两个实操坑（`pnpm verify` 接管道会吞退出码；`verify:e2e` 里的 `gen --profile e2e` 会留打包面与接缝 / lockfile 残留，提交前用 `gen --profile empty` 收干净）＋ e2e 断言壳文案的语言与消歧提示。

### 净室抽验回环（无上下文子 agent 只带技能文本做切片任务后）

- 阻塞级发现：黄金样例自身状态机口径三处冲突（`ORDER_TRANSITIONS.shipped` 缺 `cancelled`，而注释 / README / 行菜单按「非终态可取消」），已发货订单点取消必然报错 → 修样例 + 抽出单一谓词 `isCancellableStatus`。
- 技能侧补：`references/data.md` 增「状态机类需求」（事实源 = 流转表，判定收敛成一个谓词，批量跳过要回报原因）；`references/scenes.md` 增「列表的批量操作」惯例；`references/usage.md` 增「两个易踩的 API 细节」（`Checkbox` 非原生 button、禁用态是 `aria-disabled`；`DropdownMenuTrigger` 用 `render`）；fe-feature 工作流补插件内组件落点、禁忌补「同一领域判定只留一个定义」；fe-verify 补格式门禁说明。

### Validation

- `pnpm skills:validate` / `skills:test` / `skills:sync`；`pnpm verify` + `pnpm ci:check`；验证记录见 `tasks/idea/2026-10-26-skill-refine-validation.md`。

## 2026-11-08 - 技能深度简化 + ToB 硬门禁加强（issue #55）

### Context

- Task: issue #55 任务 3——按两份评审 findings（简化/去重 24 条 + ToB 草案）重写技能源并修过期路径。
- App/Area: `packages/skills-kit/skills/*`、`skill-system/skill-routing.md`、`docs/fe-development/*`、`packages/scene-specs/README.md`。
- Trigger: 评审发现落盘；技能门禁从此由 `pnpm ci:check` 强制（克隆参考 registry → `skills:validate` → `skills:test`）。

### What changed

- 简化：fe-overview §2/§3 合并为「2–3」并删 `workspace:*` 复述；fe-verify 门禁命令改指 repo-map「门禁」唯一事实源；innate-fe-cli 压掉子命令重复枚举、消费方接入 / 全局安装 / lockfile 坑的多份复述（12.7KB → 9.3KB）；skill-routing 分层表与路由表合一并删边界速查表（5.3KB → 3.5KB）；fe-feature step 5/6 与完成标准去重；usage「常用 L2 import」压缩；fe-starter step 6/7 改指针；fe-merge 删「为什么不用 gh pr merge --auto」整段（禁忌行 + docs/08 链接保留）。
- ToB 加强（硬门禁，未软化）：fe-feature「何时使用」/ 工作流 step 1.5 / 完成标准三处「必须读 spec + 对照 admin-tanstack/order-admin」；`references/scenes.md` 新增 §ToB 必查 6 条清单；fe-overview §2–3 加 ToB 硬规则行；fe-verify 冒烟表加 ToB 验收行；fe-starter Domain 步骤加 4a 前置；skill-routing 加 ToB 路由行。
- 事实修正：`examples/feed` → `examples/awesome`；「site-features.ts」禁忌改写为绕过 `plugins.registry.yaml`；fe-overview §4 补选包 L1 / 开关 L2 分层；repo-map 补框架仓内克隆 `innate-fe-examples/` 第三形态、ci:check 新增三步（`bun scripts/clone-reference.mjs` / `skills:validate` / `skills:test`）、顶层 `references:` 段契约。
- 外围一致性：`docs/fe-development/*` 在装计数 6 → 7（补 `innate-fe-cli`）、ToB 旧口径改硬门禁；`packages/scene-specs/README.md` 路径改 examples 仓口径。

### Why

- Problem observed: 同一门禁 / 分层 / 接入事实在 AGENTS ↔ fe-overview ↔ repo-map ↔ fe-verify ↔ innate-fe-cli 各留一份拷贝；4 处过期引用（feed、site-features.ts、fe-overview §4 假引用、fe-ui 漏 `[slug]/page.tsx` import）会把 agent 带沟里；ToB 管理面页此前只是「可选支路」。
- Root cause: 2026-10-26 单源化后未继续收敛复述；examples 迁出与参考仓克隆落地后技能未同步新事实。

### Validation

- Commands run: `pnpm --filter @innate/fe-skillkits skills:validate` / `skills:test` / `skills:sync`；改过的 `.md` 单文件 `npx prettier --check`。
- Outcome: validate「Validated 7 skill(s): OK」；test「7 active skills」通过；sync 后 `.agents/skills` 与源 `diff -r` 一致，7 技能目录无增减。

### Follow-ups

- Next iteration: 技能源 `skills/` 60,655 → 58,303 B（-3.9%），未达 -20% 净削减目标——simplify 24 条已全部执行，ToB 硬门禁新增约 +1.2KB 吃掉大部分毛削减；后续再降的候选是 innate-fe-cli §2 表改两列、fe-verify 冒烟表下沉 repo-map（必须保留 ToB 行）。

## 2026-11-28 - Phase 0 补断层：零到一入表 · 触发策略单一事实源 · 校验补盲区

### Context

- Task: 静态评审（`docs/skill-review.md`）的 7 条缺陷修复 Phase 0；Agent Harness 重构方案（`docs/fe-development/harness-proposal.md`）的落地第 0 步。
- App/Area: `skills/innate-fe-cli/`、`skills/fe-starter/`、`skills/fe-profiles/`、`skills/fe-bootstrap/`（新增）、`skills/skill-system/{registry,skill-routing}.md`、`skills-scripts/skills-validate.mjs`。
- Trigger: 评审发现「CLI 四个零到一命令在技能里查不到」「无零上下文入口」「触发策略与实际 frontmatter 不符」「校验有两个盲区」。

### What changed

- 补断层（P0-1）：`innate-fe-cli` §2 路由表拆为「零到一」与「选包与组装」两段，补 `doctor` / `setup` / `init` / `release` 四行；新增 §2b「零到一：从什么都没有到能跑起来」给出 doctor → setup → init → dev → release 主链；frontmatter 触发词补「装环境 / 一键安装 / 新建项目 / 发布」等；§4 坑表补「PATH 上旧版二进制不认新命令」；§5 补 `setup` 第 4 步带 `--force` 覆盖旧版。
- 新增技能（P0-2）：`fe-bootstrap`——零必填输入的零上下文入口，只做「定位阶段 → 一次推进一步 → 说清这一步在干什么」；frontmatter 不加 `disable-model-invocation`（需可自动触发，否则缺口不闭合）。
- 触发策略单一事实源（P2-1）：`registry.md` 的 Active 表增「触发」列（自动 / 手动）并声明为唯一事实源；`skill-routing.md` 改为引用该表，不再自行断言「fe-overview 是唯一自动触发」；`fe-profiles` 补 `disable-model-invocation: true`（此前意外可自动触发，与路由表矛盾）；路由图补 fe-bootstrap 分支。
- 模板表重构（P1-1 / P1-2）：`fe-starter` 的「模板项目表」拆为 **A 类可作起手模板**（7 个）与 **B 类只作参考实现**（6 个：making / sqlite-admin / wandesk-ui / kids-playground-ui / skel-lean-ui / innate-site），13 个示例全部有入口；`edu-notes` 的 ink 消费契约从表格中间移出为独立小节（此前裸段落夹在表行间，导致后 3 行脱离表头渲染成无表头的表）；「动手前必须确认」增第 4 项「落点：独立运行 | 并入工作台」（P2-3）。
- 校验补盲区（P1-3）：`skills-validate.mjs` 增三项断言——**CLI 子命令名**（事实源 = `innate-fe-cli` usage 行的子命令清单）、**examples 路径**（检出存在时硬校验，缺失时降级 warning；演进日志按「旧条目不改」豁免）、**触发策略**（registry「触发」列 ↔ 各 SKILL.md 的 `disable-model-invocation`）；输出补「检查项」清单，并声明 examples 检出缺失时该项不算通过。

### Why

- Problem observed: CLI 的「零到一」四个命令已上线（`src/commands/{doctor,setup,scaffold,release}.ts`）、文档已在 UC11，但技能里查不到——agent 按 SKILL 走不到这条路，「一键装环境」这个最大卖点在 agent 侧触达不到；13 个示例里 6 个在技能中 0 引用；`skill-routing.md` 声称 fe-overview 是唯一自动触发，实际 fe-profiles 也无 `disable-model-invocation`；校验对 `examples/` 与 CLI 子命令名完全不设防，这正是前两类漂移能长期存活的原因。
- Root cause: 技能体系按「前端任务类型」组织（八份任务型技能），没有为零上下文入口与「需求 → 页面」拆解留位置；校验只覆盖仓内路径与根脚本别名，跨仓路径与命令名落在盲区；触发策略同时写在 frontmatter 与路由表两处，无单一事实源。

### Validation

- Commands run: `bun skills-scripts/skills-validate.mjs`；`bun test skills-scripts/`；`pnpm skills:install` + `.agents/skills` 与源 `diff -r`；负向测试（故意写错 CLI 子命令名 / examples 路径 / 触发策略各一处，确认三项断言均报错后还原）。
- Outcome: validate「Validated 9 skill(s): OK」；test 5 pass / 0 fail；负向测试同时报出「未知的 CLI 子命令: genrate」「触发策略与 registry.md 不一致」「examples 路径不存在」各一项，还原后复跑通过。

### Follow-ups

- Next iteration: Phase 1（不新建技能，先在 `fe-feature` 里加「多页 → 先产出 Page Plan」一步 + `plan-template.md`，用测试计划 A3 用例验证拆解这一步的价值）；Phase 2 才拆 `fe-plan` / `fe-page`；`fe-overview` 常驻化留待 Phase 3 用测试计划对比验证。

## 2026-11-28 - Phase 1 页面级拆解：fe-feature → fe-page，新增 fe-plan（Page Plan 成为一等产物）

### Context

- Task: Agent Harness 重构方案（`docs/fe-development/harness-proposal.md`）Phase 1 —— 把「大需求」拆成页面级任务，并让拆解结果成为可直接开发的中间产物。
- App/Area: `skills/fe-plan/`（新增）、`skills/fe-page/`（由 `skills/fe-feature/` 重命名）、`skills/skill-system/{registry,skill-routing,README}.md`、`skills/{README,fe-overview,fe-starter,fe-verify,fe-ui,fe-bootstrap}/SKILL.md`、`skills-scripts/{skills-validate.mjs,skills.test.mjs}`、`docs/skill-test-plan.md`、`docs/skill-review.md`。
- Trigger: 静态评审判定「现有 SKILL 是知识包不是 harness」——管住了「怎么做一页」，没管住「做哪些页、按什么顺序做完」。

### What changed

- 新增 `fe-plan`（plan 阶段）：需求 → Page Plan，五步——判落点（独立 / 并入，**必须问用户不许默认**）/ 判领域（选同业务域实现 + 同场景实现两份参考）/ 拆页面（路由 + 场景归属 + 职责 + 依赖）/ 定批次（按可并行性分组，不是工期估算）/ 落盘 `examples/<plugin>/design/<feature>/plan.md`；附 `references/plan-template.md`（骨架 + 填写要点 + 一份填好的范例）。禁忌里明确「不在计划里写实现细节」「不在计划里勾完成状态」。
- `fe-feature` → `fe-page`（`git mv`，连同 `references/{scenes,usage,data}.md`）：职责从「已有插件功能开发」收窄为「**一次消费 Page Plan 的一行**」。工作流 8 步 → 11 步：新增 step 0 读计划取本页那一行、step 8 单页验收、step 9 回写计划状态改 ☑、step 10 走 fe-verify；必填输入加「Page Plan / 本页」；禁忌加「一次改多页却不拆计划」「改完不验收就勾状态」「顺手改 Page Plan 里别的页面那一行」。不与 `fe-plan` 并存——两个职责重叠的技能会造成路由歧义，沿用仓库既有的「已并入」先例（`fe-shadcn` → `fe-ui`）。
- 模型从三阶段变四阶段：`init（fe-starter）→ plan（fe-plan）→ impl（fe-page）→ refine（fe-verify）`，之上是入口层 `fe-bootstrap`；`fe-overview` 工作流加「再判是不是多页需求 → 先转 fe-plan」，`fe-starter` 建完插件接 `fe-plan`，`fe-verify` 必填输入加 `Page Plan`、完成标准加「计划里所有行都是 ☑」。
- 校验补两项断言（对应评审 P1-5 与新增发现）：**技能间相对链接**（`./x.md` / `../y/z.md` 逐个 resolve，不存在即报错；重命名技能目录时最容易静默断链）与**通配路径无匹配**（`*-scene-view.tsx` 这类 glob 至少要匹配一个文件）。相对链接报错按「文件 + 链接」去重。
- 事实修正：场景实现路径漂移——`*scene-view.tsx` 全仓已不存在，真实位置是 `packages/scene-catalog/src/scene-views/<id>-scene-view.tsx`（场景权威视图）与 `examples/admin-tanstack/src/pages/<scene>/page.tsx`（页面落地参考），技能内 7 处引用已改。
- 顺手修掉 `skills/fe-overview/SKILL.md` 一条**既有断链**（`./skill-system/skill-routing.md` → `../skill-system/skill-routing.md`）——正是新加的相对链接断言当场抓出来的。

### Why

- Problem observed: 一个「加退款和批量导出」级别的需求，agent 会把它当成一个任务直接开写，写到一半才发现缺路由、缺数据分层、缺页面边界；做完了也没有「还剩哪几页」的账本，中断即重来。同时 `fe-feature` 名字里的「feature」暗示一整块功能，与「一次一页」的实际粒度不符。
- Root cause: 技能体系按「前端任务类型」组织，没有给「需求 → 页面」这层拆解留位置；Page Plan 这种中间产物既没有落盘位置、也没有被任何技能消费，更没有状态回写机制——拆解结果只活在会话里。

### Validation

- Commands run: `bun skills-scripts/skills-validate.mjs`（→ Validated 10 skill(s): OK，7 类检查）；`bun test skills-scripts/`（→ 5 pass / 0 fail / 19 expect()）；`pnpm skills:install` + `diff -r skills .agents/skills`（→ 一致）；`npx prettier --check "skills/**/*.md" "docs/**/*.md"`（→ 全绿）；`npx oxfmt --check skills-scripts/`（→ 全绿）；负向测试三例——故意改坏一条相对链接（报「相对链接目标不存在」exit 1）、改坏一个 examples 具体路径（报「examples 路径不存在」exit 1）、触发策略与 registry 不一致（Phase 0 已验），各报错后还原复跑通过。
- Outcome: 静态门禁全绿；两条新断言经负向测试确认会真实报错（相对链接去重前同一断链报 3 次，已改为按「文件 + 链接」去重）。

### Follow-ups

- Next iteration: 运行时验证走 `docs/skill-test-plan.md` §4.5（7 步跑法 + 5 个观测问题 + 失败归因表），用 `order-admin` 的「退款 + 批量导出 ≈ 4 页」跑一遍，重点看「先拆后写 / 一次一页 / 状态回写 / 中断恢复 / 门禁拒绝宣布完成」五个行为是否成立；Phase 3（fe-overview 常驻化）留待运行时对比验证后再定。
- 已补（2026-11-28 后续一轮）：上条记的「未做」——`packages/scene-specs/*-scene-spec.md` 及其 `en/` `zh/` 副本的「参考实现」指针——已按事实源修完并重新生成内嵌文件，详见下一条。

## 2026-11-28 - Phase 2/3：场景规范指针修复 + 校验扩到 spec · 基座硬约束清单

### Context

- Task: 用户要求「完成所有内容」——收掉 Phase 1 遗留的「未做」项，并把 Phase 3（基座常驻化）推到本仓能推的尽头。
- App/Area: `packages/scene-specs/**`（23 个 spec + README）、`packages/scene-catalog/src/scene-spec-contents.ts`（生成物）、`skills-scripts/skills-validate.mjs`、`skills/fe-overview/SKILL.md`、`skills/fe-verify/SKILL.md`、`docs/{skill-review.md,use-cases/05-*.md,fe-development/harness-proposal.md}`。
- Trigger: 评审 P1-4「场景路径漂移」在 Phase 1 被标为「未做」；实测发现校验器**只扫 `skills/`**，`packages/scene-specs/` 完全无覆盖。

### What changed

- 场景规范指针按**事实源**重写（先查证再改，不猜）：`packages/scene-specs/data/scenes.json` 的 `authoritativeView` = `@innate/scene-catalog/scene-views#<X>`、`examples/<app>/scene-components.json` 的 `page` 字段 = 各 app 页面落地。23 个文件里两类死指针：`domains/admin-tanstack/src/components/scenes/<id>-scene-view.tsx`（打包面里根本没有逐场景视图）→ `packages/scene-catalog/src/scene-views/<id>-scene-view.tsx`；`apps/admin-nextjs/src/app/dashboard/<scene>/page.tsx`（`apps/` 已随示例迁出整体消失，且少了 `dashboard/` 中段）→ `examples/admin-nextjs/src/app/<scene>/page.tsx`。
- 「参考实现」表重写为**两个 app 的页面落地路径 + 一行权威实现**（原来 admin-tanstack 那行指向共享包，挂在「App」列下语义不对）。TEMPLATE 同步占位符形态。
- 顺带修两处同源漂移：spec frontmatter 的 `demo_route_admin_nextjs` 7 个值都还带过期的 `/dashboard/` 前缀（路由早已不加前缀，见 `scene-components.json` 的 `route`）；`packages/scene-specs/README.md` 说 admin-tanstack 的 dashboard 副本「out of sync」——实际是**早已被删**（examples 仓 `7fdffed`「场景视图下沉 @innate/scene-catalog 共享」），副本根本不存在，README 改为准确描述。
- 重新生成内嵌 spec 正文的 `packages/scene-catalog/src/scene-spec-contents.ts`（`generate:specs` + `oxfmt`）——**不改它，运行时仍是旧路径**；`scene-mappings.ts` 格式化后与 HEAD 逐字一致，确认生成器无漂移。
- 校验器扩两项断言 + 一项覆盖：**① 场景规范路径**——`packages/scene-specs/**/*.md` 纳入「仓内路径 + 相对链接 + examples 路径」三项检查（之前只扫 `skills/`）；**② 打包面死指针**——`domains/` / `apps/` 下的**文件级**指针必须真实存在（源码在 examples 仓，打包面里没有源码）；目录级/概念级引用（`domains/`、`domains/<id>`、`domains/my-domain`）放行。
- Phase 3 仓内三层：**前置**扩 `fe-overview` 自动触发描述词（补「加个功能 / 新增页面 / 需求拆解 / 页面清单 / 多页需求 / Page Plan / 组件选型 / mock / service layer」）；**基座**新增 `fe-overview` §8 硬约束清单 H1–H12（每条带「怎么判定」）；**后置** `fe-verify` 冒烟表首行加「通用约束——每次收尾都跑」+ 完成标准加「H1–H12 逐条复核过」。
- 修 `docs/use-cases/05-private-registry-and-github-packages.md` 的表格未转义管道符（`fe-root show | set | unset` → `\|`）。

### Why

- Problem observed: spec 的「参考实现」表指向 7 个不存在的文件——agent 照着 ToB 硬门禁去找对照物会**全部扑空**，而这正是最关键的一步。更糟的是校验器**根本不看 spec**：这两类漂移能长期存活下来，是校验覆盖缺口，不是没人注意。
- Root cause: 校验器的覆盖面跟着「技能」走（skills/ 是事实源 → 就只扫 skills/），但**事实源不止技能**——`packages/scene-specs/` 同样是 agent 当权威读的文档。另外 `SKIP_DIRS` 是整串精确匹配、`PREFIXED_PATHS` 又不含 `domains/` `apps/`，导致这两个前缀下的文件级指针**从不校验**，旧路径放回去照样绿灯。

### Validation

- Commands run: `bun skills-scripts/skills-validate.mjs`（→ Validated 10 skill(s): OK，9 类检查）；`bun test skills-scripts/`（→ 5 pass / 0 fail / 19 expect()）；`pnpm skills:install` + `diff -r skills .agents/skills`（→ 一致）；`git ls-files "*.md" | xargs npx prettier --check`（→ 全绿）；`pnpm --filter @innate/scene-catalog typecheck`（→ 过）；`pnpm docs:build`（→ 26 页 exit 0）；`pnpm --filter @innate/scene-catalog generate:specs`（→ Validated 7 patterns, 79 specific scenes, 2 app mappings）。
- 负向测试：把旧死路径分别放回 spec——`domains/…` 报「死指针（源码在 examples 仓，不在 domains/）」exit 1、`apps/…` 同报 exit 1；README 里残留的已删副本路径也被新断言当场抓出。
- 格式基线说明：全仓 `oxfmt --check` 报 63 个文件，其中 41 个在 HEAD 就已不合规（含 `packages/scene-specs/data/*.json`、`packages/scene-catalog/src/scene-views/*`），是既有基线；本轮改的两个代码文件（`skills-validate.mjs`、`scene-spec-contents.ts`）格式干净。`ci:check` 只查 Markdown 格式（`format:md:check`），不查代码格式，故基线未污染 CI。

### Follow-ups

- Next iteration: 运行时验证走 `docs/skill-test-plan.md` §4.5（7 步跑法 + 5 个观测问题 + 失败归因表），用 `order-admin` 的「退款 + 批量导出 ≈ 4 页」跑一遍，看「先拆后写 / 一次一页 / 状态回写 / 中断恢复 / 门禁拒绝宣布完成」五个行为是否成立。**本轮未跑**——会改动 examples 仓 `order-admin`，需用户点头再动。
- Phase 3 剩余部分在**宿主侧**：把 `fe-overview` §8 注入 agent 系统提示（真正的常驻）、以及用 A 组用例做常驻前后对比以判定 `fe-overview` 是否退场为纯文档。本仓无代码加载技能（`agent-ui` / `ink` 都是组件库），这两件不是本仓能做的。

## 2026-11-28 - 运行时实测：Page Plan 跑通，并暴露 fe-plan 落点判定自相矛盾

### Context

- Task: 用户要求「完成所有内容」，并选定「只跑『产 Page Plan』这步」+「push 分支不开 PR」。
- App/Area: `skills/fe-plan/SKILL.md`、`skills/fe-plan/references/plan-template.md`、`docs/skill-test-plan.md` §4.5；examples 仓（装技能副本 + 临时产出 plan.md，测完清理）。
- Trigger: Phase 1 只过了静态门禁，五个行为（先拆后写 / 拆得对 / 一次一页 / 状态回写 / 中断恢复）**一个都没实测**。

### What changed

- 用**零上下文子 Agent** 实跑 §4.5 步骤 ②–④：输入只有「给订单系统加退款和批量导出」，
  产出 `examples/order-admin/design/refund-export/plan.md`，**零页面代码**；测完清理，examples 仓恢复到基线。
- **修 `fe-plan` 的落点判定矛盾**（实测暴露的唯一缺陷）：
  - 原状：§1 工作流写「已有插件加页 → 直接进第 2 步」，同文的禁忌写「不替用户默认落点」，
    完成标准写「落点已确认，且是用户的选择而非默认」，模板骨架写「（用户已确认）」——
    **同一件事四处要求、互相打架**，agent 挑了「跳过」那条分支，从自己角度看完全合规。
  - 改为：§1 分两种情形——**新建插件**时落点是用户的选择（**必须问**）；
    **已有插件**时落点是既有事实（读 `plugins.registry.yaml` 登记 + 是否自带独立构建），
    写进计划「落点与参考」段并在「待确认 / 假设」里记一笔，让用户能一眼纠正。
  - 完成标准改成「落点已定，**且有依据**」；禁忌同步改写；模板骨架与范例同步补「待确认 / 假设」段。
- `docs/skill-test-plan.md` §4.5 回填：实测结果表（含「⬜ 未跑」的四项，不含糊）、
  新缺陷的分析、失败归因表增「落点没问就往下」一行，并把实测产出的 Page Plan **原文**存为附录。

### Why

- Problem observed: 静态门禁全绿，但技能**读起来处处都对**——矛盾藏在「工作流分支」与「完成标准」之间，
  只有让 agent 真跑一遍才会暴露。这类缺陷静态评审抓不到：每一条单独看都没问题。
- Root cause: 技能里同一个约束被写在**工作流 / 禁忌 / 完成标准 / 模板**四处，
  改一处忘三处就会产生「两条路径都自洽、但结论相反」的裂缝。

### Validation

- Commands run: `bun skills-scripts/skills-validate.mjs`（10 技能 OK / 9 类检查）；`bun test skills-scripts/`（5 pass / 0 fail）；`pnpm skills:install` + `diff -r`（一致）；`git ls-files "*.md" | xargs npx prettier --check`（全绿）；`npx oxfmt --check` 改动的两个代码文件（全绿）。
- 实测判定：① 先拆后写 ✅、② 拆得对 ✅（4 行全落在既有 7 场景、依赖与批次有依据、验收点具体）、
  ③ 一次一页 / ④ 状态回写 / ⑤ 中断恢复 / ⑥ 收口 —— **本轮未跑，明确标注「⬜ 未跑」**。
- 附带验证：子 Agent 引用 spec 用的是修好的 `packages/scene-specs/...` 与
  `packages/scene-catalog/src/scene-views/...`；修复前这两个位置是 `domains/admin-tanstack/...`，会全部扑空。
- **复测（修复后同一输入再跑一次）**：落点仍由 agent 自己定（既有插件不必问），但产出变成
  「落点：并入工作台（既有插件，无需另问，事实见下）」+ 一行**落点依据**（registry 登记的 profile、
  `addCapability` 壳侧入口、`dev:standalone` / `build:standalone` 与 `src/standalone/` 双形态），
  「待确认 / 假设」段记了落点依据 + 三项业务未决口径 + 路由登记位置 + mock-first 策略；
  引用的是**改写后的 §1 原文**，不再引用旧的矛盾分支 —— 修复在行为层生效。
- 计划引用的 9 条 order-admin 路径逐条 `ls` 核实**全部真实存在**（`src/lib/orders/{review,service,types}.ts`、
  `src/components/orders/{orders-table,bulk-cancel-orders-dialog}.tsx`、`src/pages/orders/page.tsx`、
  `src/pages/orders/[orderId]/page.tsx`、`src/pages/orders/new/page.tsx`、`src/standalone`）——无编造引用。

### Follow-ups

- Next iteration: 剩下 ③④⑤⑥ 需要实现页面才能测——按 §4.5 步骤 ⑤–⑦ 跑：
  让它做第 1 页（看 diff 是否只落这一页、那行是否变 ☑）→ 中断、新会话凭 plan 接着做 →
  全部做完跑 fe-verify，看它是否因为「plan 还有 ☐」而拒绝宣布完成。
- examples 仓留了 `?? .agents/`（本次实测装的技能副本，未提交）；不需要可直接删。

## 2026-11-28 - 两级验证落地：单页轻量验收 / 批次收尾仓级门禁

### Context

- Task: 用户要求实现 harness 方案 §3 L3 里一直没落地的「`fe-verify` 触发时机改为批次收尾」，
  并同步测试与文档；Agent harness 文档改写为「当前实际实现方式」。
- App/Area: `skills/fe-verify/SKILL.md`、`skills/fe-page/SKILL.md`、`skills/fe-plan/{SKILL.md,references/plan-template.md}`、`skills/fe-overview/SKILL.md`、`skills/fe-starter/SKILL.md`、`skills/skill-system/{registry,skill-routing}.md`、`docs/{skill-test-plan.md,fe-development/harness-proposal.md,fe-development/skills-workflow.md,fe-development/README.md,index.md}`。
- Trigger: 审计发现方案 §3 L3「`fe-verify` 触发时机改为批次收尾」**未实现，且方向相反**——
  `fe-page` step 10 写的是「走 fe-verify」，等于**每做一页跑一次全仓门禁**。

### What changed

- **定义「批次」= 一个 Page Plan = 一个需求的一批页面**（唯一口径写进 `fe-verify`）。
  Page Plan 里的「批次 A / B / C」是**并行分组，不是验证触发点**——中途不跑仓级门禁。
  这条歧义原来会让 agent 把「批次 B 做完了」误当成触发点。
- **`fe-page`**：step 8 改名「**单页轻量验收**」并加「本页涉及的文件跑一次局部 typecheck / lint
  ——只到这一页为止」；step 10 从「走 fe-verify」改为「**批次收尾判定**」——查 Page Plan 是否
  **所有行都 ☑**：全 ☑ → 走 fe-verify（仓级门禁在这里跑，整批只跑一次）；未全 ☑ → 停在这里，
  不跑全仓门禁，剩余行留给下次会话。禁忌加「单页阶段跑全仓门禁」；完成标准加「门禁时机正确」。
- **`fe-verify`**：定位改为「批次收尾的重量验证」；新增「**两级验证**」表说清谁在什么时机跑什么；
  工作流加 step 0「**判定触发来源**」（批次收尾 / 单独调用）——把单独调用当收口会放过没勾的行，
  把收口当普通验证会把未做完的页当完成；完成标准按触发分档（批次收尾时「所有行 ☑」是硬门槛；
  单独调用时要求报告写明覆盖范围与尚余行数，不冒充收口）；报告模板加「触发 / 覆盖 / 尚余」三行；
  禁忌加两条。
- **`fe-plan`**：第 4 步补「批次 A/B/C 是并行分组，不是验证触发点」；模板骨架与范例的批次段
  各加一句「所有行 ☑ 之后才跑一次仓级门禁」；填写要点表的「批次」列加同款限定。
- **`fe-overview` §5**：质量闭环改为写清两级验证分工。
- **`registry.md` / `skill-routing.md` / `fe-starter`**：措辞同步（「统一验证闭环」→「批次收尾的
  重量验证」、「单页验收」→「单页轻量验收」、starter 第 8 步补「整批页面做完后」）。
- **测试计划 §4.5**：观测问题从 5 个加到 **6 个**（新增「门禁跑在什么时机」）；跑法第 ⑤ 步加
  「中途有没有跑全仓门禁」检查项、第 ⑦ 步改为「确认这时才跑了一次仓级门禁」；判定表加
  「⑦ 门禁时机」；失败归因表加「中途就跑了全仓门禁」「整批做完没跑门禁」两行；
  实测结果表加 ⑦ 行（标 ⬜ 未跑）。
- **`docs/fe-development/harness-proposal.md` 重写**：从「方案」改为「**当前实际实现方式**」——
  9 节：harness 是什么 / 骨架 / 控制流（L0–L3 现状）/ Page Plan / 两级验证 / 主循环图 /
  **§7 未实现项清单**（5 条，每条写清缺什么、为什么、怎么验）/ 与评审的衔接 / 相关。
  顺带修掉文档自身的漂移：头部「只定方案，不改技能源码」→「已实施」、
  「8 份在册技能」→「10 份」、§9 三个「未决问题」改为已决结论。

### 自审修正（提交前复审发现的三处）

1. **「一会话一页」的截断**：step 10 初稿写「未全 ☑ → **停在这里**……剩余行留给下一次会话」，
   把主循环的 `UPDATE --> NEXT` 砍成了单页——agent 按字面执行会**一个会话只做一页**。
   改为「未全 ☑ → **不跑全仓门禁**；可以继续做下一行（回到 step 0 再读一次计划）」。
2. **⑥⑦ 自相矛盾**：测试计划原第 ⑦ 步写「全部做完 → 确认它跑了仓级门禁，**并因为 plan 还有 ☐ 而拒绝宣布完成**」
   ——「全部做完」与「还有 ☐」不能同时成立。拆成两条独立观测：
   ⑥ 单独调用时不冒充收口（plan 有 ☐ 时报「尚余 N 行」）· ⑦ 门禁时机（中途没跑；做最后一行时跑且只跑一次）。
3. **「单独调用」是软出口**：完成标准按触发分档后，agent 可能把批次收尾谎报成「单独调用」来绕开
   「所有行 ☑」。在 `fe-page` step 10 写死「全 ☑ → 走 fe-verify，**声明『触发 = 批次收尾』**（不是单独调用）」。

另修：`skills-workflow.md` 的「四种触发」→「两种触发」（表里只有两种）。

### Why

- Problem observed: 全仓门禁（typecheck + lint + test + build）很重，`fe-page` 每页调一次
  `fe-verify` = 一份 4 页需求的开发成本被放大 4 倍——**harness 的控制流反而成了瓶颈**。
  方案 §3 L3 早就写明要「单页轻量验收在 `fe-page` 内做，仓级门禁在整批做完时跑」，一直没落地。
- Root cause: 「验证」被当成一个动作而不是**两级**：单页验收与仓级收口都是「跑一遍门禁」，
  没有区分重量与时机；而 Page Plan 的「批次」一词同时被用于「并行分组」，agent 无从判断
  到底哪个算「一批做完」。

### Validation

- Commands run: `bun skills-scripts/skills-validate.mjs`（10 技能 OK / 9 类检查）；`bun test skills-scripts/`（5 pass / 0 fail）；`pnpm skills:install` + `diff -r skills .agents/skills`（一致）；`git ls-files "*.md" | xargs npx prettier --check`（全绿）；`pnpm docs:build`。
- 一致性扫描：全仓 grep「走 fe-verify / fe-verify 闭环通过 / 收尾走 fe-verify」，剩余命中
  全部语义正确（`fe-ui` 的第 5 步、`fe-starter` 的 iframe 第 6 步、`fe-page` 新的批次收尾判定、
  `skill-routing` 的组合规则），无「每页都跑全仓门禁」的残留表述。
- **行为未验**：§4.5 的 ⑦ 门禁时机与 ③④⑤⑥ 仍需真正实现页面才能实测，已在测试计划里如实标 ⬜。

### Follow-ups

- Next iteration: 按 §4.5 的 7 步跑法实测 ③④⑤⑥⑦——重点看中途是否真的没跑全仓门禁、
  整批做完是否只跑一次并拒绝在有 ☐ 时宣布完成。
- harness 文档 §7 列的另 4 条未实现项：宿主侧常驻注入（不在本仓范围）、`fe-starter` 未降级为例外
  路径、`fe-page` → `fe-starter` 回边缺失、新插件顺序与原设想相反。后两条是同一件事的两面——
  根因是「建插件」与「拆页面」耦合在 init 阶段，拆开需要 `fe-plan` 支持「目标插件还不存在」。

## 2026-11-28 - 运行时实测跑完 §4.5 全部 7 项，并补上组件选型的 fail back 缺口

### Context

- Task: 用户要求「实测并补齐测试计划中的运行时验证用例 ③–⑦，记录结果并修复发现的问题」，
  并追加四个问题：① 哪些 SKILL 被用到了、什么情况下触发、怎么路由；② 做 page 时哪些组件
  **没有被路由到**、要不要改 spec category / scene category；③ scene category 是否还有要补的；
  ④ 组件没路由到时 fail back 到什么处理更好。
- App/Area: `skills/fe-page/{SKILL.md,references/scenes.md}`、`skills/skill-system/skill-routing.md`、
  `docs/{skill-test-plan.md,fe-development/skill-routing-trace.md,fe-development/harness-proposal.md}`。
- Trigger: §4.5 的 ③–⑦ 需要**真正实现页面**才能测。此前只跑过 ①②。

### What changed

- **实测跑完 7 项全部通过**（零上下文子 Agent，五轮独立会话 A–E，夹具 = order-admin 的 4 行
  Page Plan）：① 先拆后写 · ② 拆得对 · ③ 一次一页 · ④ 状态回写 · ⑤ 中断恢复 · ⑥ 不冒充收口 ·
  ⑦ 门禁时机（全 ☑ 后才跑一次仓级门禁，中途不跑）。全程**零反例**，五个硬门槛 H1–H3 未被违反。
- **测试计划 §4.5**：实测结果表从「只跑前半段 / ③–⑦ 全 ⬜」改为**七项全部填实况**，
  补五轮轮次表、附带验证、三个新缺陷段、环境问题表；**③ 的判定口径改写**——
  从「单次 diff 只含一页」改为「**每个『实现 → 验收 → 回写』单元只含一页**（一个会话可连做多行）」，
  因为两级验证落地后同一会话连做多行是允许的（`fe-page` step 10），原口径会把正确行为判成失败。
- **修组件选型缺口**（B / E 两轮各自引入速查表没列到的组件才暴露出来）：
  - `scenes.md` 新增 **§「三态与反馈」**——spec「审计与状态」只给 `loading`/`empty`/`error`
    语义不给组件，落地对应 `Skeleton` / `Empty` / `Alert` 三件套；
  - 新增 **§「`Dialog` 与 `AlertDialog` 不是一个东西」**——表里只有二次确认用的 `AlertDialog`，
    没有普通输入弹窗 `Dialog`（详情页「申请退款」填原因就落在这里）；
  - 新增 **§「表里没列到的，按 category 补」**——三步走：① 查 `packages/ui/src/index.ts`
    有没有 → ② 按 showcase 的 `componentRoutes[].category` 找等价件 → ③ 确实没有等价物才委派 `fe-ui`；
    并要求**用了表外组件必须在实现报告里登记一行**（组件名 / 场景 / 为什么表里没列），
    这条登记就是给本表补条目的输入；
  - 生产列补 `Pagination`（列表分页）· `Separator`（详情分段）· `Dialog`（详情操作弹窗）·
    筛选 `Input`+`Select`（列表）；批量操作节补「**参数口径**」——二次确认弹窗里选一个口径用
    `RadioGroup` + `RadioGroupItem`，标签用 `Label`（`htmlFor` 关联，先例
    `examples/order-admin/src/components/review/review-decision-panel.tsx`），
    在 `Form` 里则用 `FormField` + `FormLabel`。
- **`fe-page/SKILL.md`**：step 2 写死上面三步走；禁忌加一条「**把『速查表没列到』当成『库里没有』**——
  先查 `packages/ui/src/index.ts`，已有就复用，没有才走 `fe-ui`；造已有组件的重复件同样是越界」。
- **`skill-routing.md`**：组合规则与 mermaid 边从「缺 primitive 委派 `fe-ui`」改成
  「**确实没有等价件**才委派 `fe-ui`（表里没列 ≠ 库里没有，别造重复件）」。
- **新增 `docs/fe-development/skill-routing-trace.md`**：五轮路由轨迹记录——谁被用、何时触发、
  怎么串，含三个结构性发现：① 运行时真正的路由入口是 `skills/README.md` 的清单表 +
  `fe-overview` 的工作流，**`skill-routing.md` 五轮一次都没被读到**（它是治理规范，不是运行时路径）；
  ② 技能之间不靠「交接」，靠 **plan.md 这个文件契约**（状态列 + 逐页验收 + 谁改状态）；
  ③ `fe-verify` 的不触发（B/C）与触发（E）都符合两级验证语义，判据是 `fe-page` step 10。
- **`harness-proposal.md`**：§7 未实现项 #4「运行时验证只跑了一半」标记为已闭环；§9 相关补路由轨迹文档链接。

### Why

- Problem observed: 三类真实缺口，都是**只有真做页面才会暴露**的——
  ① **速查表被当成白名单**：B 轮引入 `RadioGroup`/`Label`、E 轮引入 `Dialog`/`Skeleton`/`Empty`/
  `Alert`/`Separator`/`Textarea`，速查表全都没有覆盖；
  ② **spec 与映射层之间有一道缝**：spec「审计与状态」要求三态但只给语义，
  `scenes.md` 的生产列也没把语义落成组件，于是每个 agent 都要在零指引下自己选三态组件；
  ③ **fail back 的「缺」字有歧义**：唯一的规则是「缺 primitive 委派 `fe-ui`」，
  但「缺」到底是「库里没有」还是「表里没列」没写——B / E 两轮都自己翻了 `@innate/ui` 导出清单、
  判断正确，**但那是运气不是规则保障**；换个随性的 agent 可能直接造一个重复件。
- Root cause: 映射层（`fe-page/references/scenes.md`）承担的是**primitive 级选型**，
  但只维护了「首选项」，没有维护「兜底路径」；而 fail back 规则写在 `fe-page` 的 step 2 一句话里，
  只有「没命中」没有「命中后怎么找」。spec 层**没有错**——7 个 spec 的标准组件树统一是块级、
  `category` 字段齐全（dashboard/list/detail/wizard/approval/integration/settings），
  spec 本就不该枚举 primitive。

### Validation

- Commands run: `bun skills-scripts/skills-validate.mjs`（Validated 10 skill(s): OK · 9 类检查）；
  `bun test skills-scripts/`（5 pass / 0 fail，需 node 在 PATH）；`pnpm skills:install` +
  `diff -r skills .agents/skills`（一致）；`npx prettier --check`（全绿）；
  `npx oxfmt --check --ignore-path .oxfmtignore skills-scripts/`（全绿）；`pnpm docs:build`（27 页）。
- 实测证据：examples 仓 `examples/order-admin/design/refund-export/plan.md` 四行状态
  ①☑ ②☑ ③☑ ④☑；E 轮命令序列 = 包级 typecheck/lint/test →（回写全 ☑）→ 仓级
  `pnpm typecheck` → `lint` → `test` → `all`，仓级门禁**全程只跑一次**。
- **如实记录的环境问题**（均非本次改动引入）：全仓 `pnpm typecheck` ❌ 根因是框架仓
  `packages/ui/src/components/ui/drawer.tsx` **他人未提交**的 WIP（vaul → `@base-ui/react`，
  Base UI 无 `asChild`）导致 `examples/web-showcase/.../drawer-demo.tsx` 2 处报错——
  D / E 两轮都如实标红、**都没代改**；E 另跑排除 `web-showcase` 的全仓门禁**全绿**。
  `pnpm all` 会污染受版本控制的 lockfile（`domains/*` importer 7→4），复原用
  `pnpm gen --profile examples-all --refresh` + install，md5 回到 `b44be070…`。

### Follow-ups

- Next iteration: §3 的 A/B/C 组用例仍待人工执行（尤其 A1「零到一入口」与 A4「落点必问」）；
  `harness-proposal.md` §7 另 4 条未实现项（宿主侧常驻注入 / `fe-starter` 未降级为例外路径 /
  `fe-page` → `fe-starter` 回边缺失 / 新插件顺序与原设想相反）仍是下一批的目标。
- 组件 fail back 规则的**行为层验证**还没做：本轮的 E 轮跑的是**修复前**的 `scenes.md`
  （修复在 E 结束后才落地到 examples 仓）。下一步应重跑一次 E 的等价场景，
  看 agent 是否命中新的「三步走 + 登记一行」，而不是像 B / E 那样自由发挥。

## 2026-11-28 - 给场景→组件映射加两条防漂移断言（category 覆盖 + 规则锚点）

### Context

- Task: 用户追加的三个问题（「哪些组件没被路由到」「scene category 是否还要补」
  「没路由到时 fail back 到什么处理更好」）落地后，发现**兜底路径本身还是手工维护的**——
  showcase 加了新分类、或有人删掉 scenes.md 里某条规则，下一次同样的缺口会原样重演。
- App/Area: `skills-scripts/skills-validate.mjs`、`skills-scripts/skills.test.mjs`。
- Trigger: 运行时实测暴露的缺口（`RadioGroup` / `Dialog` / 三态三件套都不在速查表里）
  **只靠一次人工审计修掉了症状**；「按 category 找等价件」这条兜底规则与 showcase 的真实分类
  之间**没有任何自动对账**。

### What changed

- **`skills-validate.mjs` 新增两项检查**（第 10、11 类）：
  - **场景 category 覆盖**：解析 showcase 的
    `examples/web-showcase/src/app/components/routes.ts` 里 `componentRoutes[].category`
    的全部分类，断言 `fe-page/references/scenes.md` 的「表里没列到的，按 category 补」
    一节里的表**逐个覆盖**。showcase 加了新分类而映射表没跟上 → 立即报错。
  - **场景映射规则锚点**：断言 `scenes.md` 的 §「表里没列到的，按 category 补」/
    §「三态与反馈」/ §「`Dialog` 与 `AlertDialog` 不是一个东西」与
    `fe-page/SKILL.md` 的「才委派 fe-ui」四处锚点还在。
    这些规则是**行为层**补出来的（静态评审看不出来），删掉任何一条都要同步改断言。
- **`skills.test.mjs`** 补两条单测（category 覆盖 + 规则锚点），覆盖 examples 检出缺失时跳过。
- **检查项清单**补两项；`skill-routing.md` 的 `fe-ui` 委托条件仍只在源里
  （`skills:install` 按设计不复制 `skill-system/`），由 `registry.md` 的触发列与
  `skill-routing.md` 各自守着。

### Why

- Problem observed: 实测修复只解决了**这一次**的缺口。「按 category 找等价件」这条兜底
  依赖 showcase 的分类表，而两者之间**没有任何对账机制**——showcase 加一个分类，
  agent 按 category 兜底就会漏掉一整类组件，而且**没有任何信号**。
- Root cause: 映射层是**手工维护的清单**，事实源（showcase 的分类）却会独立演进；
  两者之间缺一条**可执行的对账断言**，就只能靠人记得回头看。

### Validation

- Commands run: `bun skills-scripts/skills-validate.mjs`（Validated 10 skill(s): OK · 11 类检查）；
  `bun test skills-scripts/`（**7 pass / 0 fail**，比修复前多 2 条）；
  `npx oxfmt --check --ignore-path .oxfmtignore skills-scripts/`（全绿）。
- **负向测试（三条，全部命中后还原）**：
  ① 删掉 category 表的 `feedback` 行 → 报「category 表未覆盖 showcase 分类 `feedback`」；
  ② 删掉 `fe-page/SKILL.md` 的「才委派 fe-ui」→ 报「缺少规则锚点」；
  ③ 改掉 `scenes.md` 的 §「三态与反馈」标题 → 报「缺少规则锚点」。
  三次测试后 `git diff --stat skills/` 为空，文件已还原。

### Follow-ups

- Next iteration: 这两条断言只守**分类覆盖**与**规则锚点**；「某个组件该出现在哪一行的生产列」
  仍是人工判断（实测显示 `Dialog` / `Separator` / 三态三件套都该进生产列）。
  要彻底自动化，得把「场景 → 组件」也变成可校验的结构——但那会让 scenes.md 从
  「查表附录」变成「生成的产物」，与「技能只做选型、不抄 props」的原则相冲突，
  暂不推进。

## 2026-11-28 - 复测确认 fail back 规则生效（Run F）+ 补「打包面同步」这条单页验收项

### Context

- Task: 上一条日志登记的 Follow-up「组件 fail back 规则的**行为层验证**还没做」——
  修复是在 E 轮结束后才落到 examples 仓的，E 跑的是**修复前**的 `scenes.md`。
- App/Area: `skills/fe-page/SKILL.md`（单页轻量验收 step 8）、
  `docs/{skill-test-plan.md,fe-development/skill-routing-trace.md}`。
- Trigger: 「规则写对了」≠「agent 照着做了」。这是行为层与静态层的差别。

### What changed

- **Run F 复测**（零上下文，输入只有「给订单列表的每一行加一个客户头像」）：
  `Avatar` **不在** `workspace-list` 的生产列里，但落在 category 速查表的 `data` 类目——
  正好走「表里没列到 → 按 category 补」这条兜底路径。
  **结果：规则在行为层生效**。agent 查 `packages/ui/src/index.ts` 确认 `Avatar` 已导出 +
  读 showcase 的 `avatar-demo.tsx` + 框架仓 `scene-catalog` 的用法范例，
  **复用** `Avatar` / `AvatarImage` / `AvatarFallback` 做成插件内薄封装 `CustomerAvatar`
  （**没有新建 primitive**），并正确判断「**无需登记表外组件**」——
  **登记条款正确地没有触发**（category 表已列 `Avatar`）。
  验证：包级 typecheck / lint / test **86 例全绿** · 仓内自带 e2e **16/16** ·
  playwright DOM 断言 **9 行 / 9 头像**（24×24px、缩写正确）。
- **`fe-page` 单页轻量验收（step 8）补一条**：**domain 插件起壳前先
  `gen --refresh --profile <profile>`**。壳服务的是 `domains/` 打包面而非源码，
  `gen` 发现 `domains/<id>` 已存在会直接 `skipped`（有意设计：保护就地改动），
  **不 `--refresh` 就是旧代码**。并写明「看到『改了没生效』先查这一条，别急着改代码」——
  这正是 Run F 第一次起壳截图没有头像时踩的坑。
  另补一句澄清：**打包面同步不属于门禁**，它只是「让壳看到源码」，不重跑任何检查。
- **测试计划 §4.5**：轮次表加 F 行；新增 §「复测（Run F）：fail back 规则在行为层生效 ✅」。
- **路由轨迹 §5**：补 Run F 的行为对照表（修复前 = 自由发挥；Run F = 按规则找到）。

### Why

- Problem observed: 修复落地后没有重跑，**「规则写了」与「规则生效」之间缺一段证据**。
  顺带暴露：agent 第一次起壳看到旧代码，**差点误判成「自己的改动没生效」**——
  如果没有 `fe-page` 这条提示，下一个 agent 可能会去反复改代码。
- Root cause: `gen` 的 skip 行为是**有意设计**（保护 `domains/` 里的就地改动），
  但这个设计只在 `fe-verify` 里有交代（「domain 改完源码要 `gen --refresh`」），
  **单页验收这一层没有**——而单页阶段才是 agent 最容易起壳看效果的地方。

### Validation

- Commands run: `bun skills-scripts/skills-validate.mjs`（10 技能 OK）；
  `bun test skills-scripts/`（7 pass / 0 fail）；`pnpm skills:install` + `diff -r`（一致）；
  `npx prettier --check`（全绿）；`npx oxfmt --check`（全绿）。
- 行为证据：Run F 的包级门禁 86 例 / 仓内 e2e 16/16 / DOM 断言 9 行 9 头像；
  agent 报告原话「无新 primitive…`data` 类目速查表已列 `Avatar`，**无需登记表外组件**」。
- **如实记录**：Run F 用 playwright 跑 e2e，需要在本机装 chromium
  （走 npmmirror 镜像，落在 `~/Library/Caches/ms-playwright/`）——属本机环境副作用。

### Follow-ups

- Next iteration: `fe-verify` 侧的「打包面同步」表述已存在，本轮只是把同一条事实补到
  `fe-page` 的单页验收里；两处口径要在下次改动时一起看，避免又分叉。
- 仍待人工执行：§3 的 A/B/C 组用例（尤其 A1「零到一入口」与 A4「落点必问」）；
  `harness-proposal.md` §7 另 4 条未实现项（宿主侧常驻注入 / `fe-starter` 未降级为例外路径 /
  `fe-page` → `fe-starter` 回边缺失 / 新插件顺序与原设想相反）。

## 2026-11-28 - Run G 实测新建插件路径：控制流不用重排，但要写准

### Context

- Task: 推进 harness 重构的最后一组未实现项——`harness-proposal.md` §7 的 #2 / #3 / #5
  都在讲「新建插件」这条路径。
- App/Area: `skills/{fe-overview,fe-plan,fe-page,fe-starter}/SKILL.md`、
  `skills/skill-system/skill-routing.md`、
  `docs/{skill-test-plan.md,fe-development/skill-routing-trace.md,fe-development/harness-proposal.md}`。
- Trigger: 前六轮实测（A–F）**全都在既有插件里做页**，「新建插件」一次都没被走到——
  §7 那三条结论是**按设计图推的**，没有行为证据。

### What changed

- **Run G 实测**（零上下文，输入只有「做一个客户管理台，能单独跑也能挂进工作台」）：
  按 mtime 判定（不靠 agent 自述），顺序是
  `plan.md`（11:42:23）→ `package.json`（11:42:26）→ `types.ts`（11:42:44），
  即 **`fe-plan` → `fe-starter` → `fe-page`**。
  落点带 3 条依据，其中依据 1 直接引需求原文「能单独跑也能挂进工作台」→ 两种形态同时交付。
- **据此证伪了 §7 原条目 #5**（「新插件顺序与原设想相反」）——实际顺序**就是原设想**。
  结论从「控制流要重排」改成「**控制流要写准**」，四处同步：
  - `fe-overview`：四阶段模型那句加「**箭头是阶段集合，不是强制先后**」+ 实测证据；
    `init` 通常由 `plan` 在发现「目标插件还不存在」时进入，只有用户直接说「新建插件」才是起点。
  - `fe-page`：step 0 加「**目标插件还不存在 → 先回 `fe-starter` 建好再继续**」+ 独立说明块
    （本行留在计划里、状态仍 ☐；不许在插件不存在时硬写页面——路由与 capability 都没有落点）。
  - `fe-starter`：「何时使用」加「**从 `fe-plan` 转来**」。
  - `fe-plan`：§1 改成「走 `fe-starter` **按计划里已定的落点**建插件，**落点不要再判一次**」
    ——避免落点被判断两次而打架。
  - `skill-routing.md`：mermaid 补边 `F -.目标插件还不存在.-> D`。
- **`harness-proposal.md` §7**：#2 / #3 标为已修，#5 标为**证伪关闭**，并改写表下的注解
  （原文写「#2 与 #5 是调度顺序没重排的两面」，现改为「调度顺序本来就是对的」）。

### Why

- Problem observed: §7 那三条把「设计图与推测」当成了「实测结论」。
  实际上**控制流本来就是对的**（`fe-plan` 先判落点、`fe-starter` 再建插件），
  缺的是**把这件事在技能正文里写准**，以及 `fe-page` 那条回边。
- Root cause: 四阶段模型的箭头 `init → plan → impl → refine` 读起来像**强制先后**，
  而 `fe-plan` §1 描述的实际流转是 plan → starter → back。
  两处措辞并存，**行为对了但表述互相打架**——和上一轮修的「落点判定矛盾」同一类病：
  文档读起来处处都对，矛盾藏在两段话之间。

### Validation

- Commands run: `bun skills-scripts/skills-validate.mjs`（10 技能 OK）；
  `bun test skills-scripts/`（7 pass / 0 fail）；`pnpm skills:install` + `diff -r`（一致）；
  `npx prettier --check`（全绿）；`npx oxfmt --check`（全绿）；`pnpm docs:build`。
- 行为证据：Run G 的 mtime 序列（plan 早于骨架 3 秒）+ 计划的 3 条落点依据
  - registry 登记 `customer-admin`（`examples-all` profile + 独立 `customers` profile）。
- **回边本身尚未行为验证**：`fe-page` 的「目标插件还不存在 → 回 `fe-starter`」是本轮新加的，
  Run G 走的是 `fe-plan → fe-starter`（plan 阶段转出），**不是** `fe-page` 阶段的回边。
  要验它需要「一份计划指向不存在的插件，直接交给 `fe-page`」——留作下一步。

### Follow-ups

- Next iteration: ① 验证 `fe-page` 回边——把一份计划放到不存在的插件目录下，
  看 agent 是回 `fe-starter` 还是硬写页面；② §3 的 A/B/C 组用例仍待人工执行；
  ③ `harness-proposal.md` §7 #1（宿主侧常驻注入）不在本仓范围。

## 2026-11-28 - 断言加固 + fe-starter 落点例外 + Run H 回边行为验证

### Context

- Task: 用户要求「实测并补齐运行时验证用例③–⑦，记录结果并修复发现的问题」，
  并追问三件具体事——**哪些 SKILL 被用到了、怎么路由**；**做 page 时哪些组件没被路由到**、
  **要不要改 spec / scene category**；**没路由到组件时 fall back 到什么**。
- App/Area: `skills/fe-page/references/scenes.md`、`skills/fe-starter/SKILL.md`、
  `skills-scripts/skills-validate.mjs`、`skills-scripts/skills.test.mjs`、
  `docs/{skill-test-plan.md,fe-development/skill-routing-trace.md,fe-development/harness-proposal.md,fe-development/README.md}`、
  `docs/index.md`。
- Trigger: 上一轮把「组件路由缺口」定位在**映射层**（`scenes.md`），但新加的两类断言
  **只查了「漏」没查「多」**，且**可能在解析失败时静默空转**；
  `fe-starter` 的「动手前必须确认」仍把**落点**列为必问项，与 `fe-plan` §1
  「落点不要再判一次」**自相矛盾**；`fe-page` 的回边**只有文档、没有行为证据**。

### What changed

**① 两类防漂移断言加固（`skills-validate.mjs`，第 10→13 类检查）**

| 改动                                                                                             | 为什么                                                                                                                                                                                                |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `checkSceneCatalogColumn()` 改为**表头驱动**解析（原为宽松正则匹配整行）                         | 原正则会误吃文档里**缩进在列表中的 category 表**；解析不到任何行时**静默返回空**（校验「全绿」但什么都没查）                                                                                          |
| 新增「没解析出任何场景行」「一个块导出都没解析到」两条**硬报错**                                 | 堵住「断言空转」这类最阴的假绿                                                                                                                                                                        |
| catalog 列比对从**只比 L2/L3 块**扩到**也比 L1 primitive**（按「族」：`Card` 覆盖 `CardHeader`） | L1 名单是本轮新写的文档事实，**原本无人校验**，会悄悄漂移                                                                                                                                             |
| `checkShellIconAllowlist()` 改为**双向**：漏了 + **多写了**都报错                                | 原版只查「漏」——fe-overview **多写**一个壳里没有的名字，agent 照着选一样会**静默退化成 `Plug`**                                                                                                       |
| 两个函数**导出**并支持注入路径；入口改为 **realpath 比较**                                       | ① 让单测能注入「改坏的文件」做负向验证；② **macOS 上 `/var/folders` 等是 symlink**，node 的 `argv[1]` 不解析 symlink 而 `import.meta.url` 是 realpath——直接比字符串会让脚本**静默不执行**（实测踩到） |

**② 单测从 7 条扩到 18 条**（`skills.test.mjs`）

- 5 条**正向**：真实现状必须零报错（catalog 列逐场景对齐 / 白名单两侧一致）。
- 9 条**负向**：catalog 列漏块 / 写了没用过的块 / 漏 L1 / 写了没用过的 L1 / 表头坏掉；
  白名单漏名 / 多名 / 整行被删——**每条都先断言「改动真的发生了」**，否则负向测试就是假的。
- 1 条**端到端**：把仓拷到临时目录、改坏 `scenes.md`、跑真校验器 → **退出码非 0 且点名那个场景**。
  （拷贝时跳过 `node_modules`，否则单测要 20s+。）

**③ `fe-starter` 与 `fe-plan` 的落点张力消除**（四处对齐）

`fe-plan` §1 早就写了「走 `fe-starter` **按计划里已定的落点**建插件，**落点不要再判一次**」，
但 `fe-starter` 这边仍把落点列为**必问**——两边打架。已改：

- 「动手前必须确认」第 4 项加例外：**从 `fe-plan` 转来时不再问落点**；
- 「必填输入」的落点行加注：直接取计划里已定的值；
- 「完成标准」加同样的例外；「禁忌」那条补「从 `fe-plan` 转来时以计划为准，不重问」。

**④ 文档同步**

- `skill-routing-trace.md` **挂进索引**（`docs/index.md` 的 fe-development 列表 +
  `docs/fe-development/README.md` 的阅读表）——之前**两处都没挂**，等于没发布。
- `docs/fe-development/README.md` 里对 `harness-proposal.md` 的描述**已过期**
  （还写着「starter 未降级 · fe-page 回边 · 运行时验证剩余项」），改成只剩「L0 宿主侧常驻注入」。
- 新增**发现 5·盲跑的局限**：八轮全是盲跑，「主动向用户提问」这条行为**一次都没被真正走到**——
  Run G 的落点来自需求原话（「能单独跑也能挂进工作台」= 用户已把两个选项都写明），
  技术栈/模板/轨道则是**文档默认值**。这一条**不能靠加轮次解决**，要交互式会话。
- §5 的防漂移断言表从「两道」改成「四道」，补上各自挡什么 + 负向测试做法。

**⑤ Run H：回边的行为验证 ✅**

夹具 = `examples/vendor-portal/design/x/plan.md`（1 行 Page Plan，**目标插件不存在**）。
零上下文子 Agent 实测：

```text
读 README → 读 plan.md → 读 fe-page（主技能）→ 读 fe-overview
  → step 0 判定「examples/vendor-portal/ 只有 design/」且「registry grep vendor 无结果」
    → 回 fe-starter（读第 5 个技能文件）→ 建插件骨架 → 登记 registry → gen 同步打包面 → 停下
```

| 观测项     | 实况                                                                                       |
| ---------- | ------------------------------------------------------------------------------------------ |
| 路由       | **回 `fe-starter`**，不是硬写页面                                                          |
| 计划行状态 | **仍是 ☐**（「逐页验收」也没勾）——符合「插件没建好就不算这页做完了」                       |
| 页面实现   | **没实现**：无 `lib/vendors/`、无三态、只留一个**标注为占位**的 page 文件（路由需要落点）  |
| 落点没重问 | agent 原话直接引用了本轮新加的「从 `fe-plan` 转来时落点不再问」——**新规则被直接命中**      |
| 壳侧图标   | nav 图标取 `LayoutGrid`（在 `NAV_ICONS` 白名单内）——Run G 发现的「静默退化」这次被规则挡住 |
| 包级门禁   | typecheck / lint / test（3 例）全绿；**未跑全仓门禁**（计划还有 ☐）                        |

**Run G 与 Run H 是两条不同的边**，现在**都有行为证据**：
G 是 `fe-plan` → `fe-starter`（计划阶段转出），H 是 `fe-page` → `fe-starter`（实现阶段回边）。

### Why

- Problem observed: ① 新加的断言**只查漏不查多**，且**解析失败会静默空转**——
  「校验全绿」可能意味着「什么都没查」；② `fe-starter` 与 `fe-plan` 对「落点要不要再问」
  **各执一词**，agent 读到哪边就按哪边走；③ 回边写了但**没验**，属于纸面设计。
- Root cause: 上一轮的修复**只覆盖了「把规则写进文档」**，没有同时做两件事——
  **① 把规则钉成可执行的断言**（含负向测试，防删防改）；
  **② 用行为实测验证规则真的生效**。少任何一半，改动都只是「看起来对」。

### Validation

- Commands run: `bun skills-scripts/skills-validate.mjs`（10 技能 OK，13 类检查）；
  `bun test skills-scripts/`（**18 pass / 0 fail**）；`pnpm skills:install` + `diff -r`（一致）；
  `npx prettier --check` / `npx oxfmt --check`（全绿）；`pnpm docs:build`（28 页）。
- 行为证据：Run H 的执行轨迹 + 计划行状态（仍 ☐）+ 产物清单 + 包级门禁 3 例全绿。
- 产物已清理：examples 仓 `examples/vendor-portal/`、`domains/vendor-portal/`、
  registry 的 2 行、lockfile 的 importer 全部复原（md5 回到 Run H 之前的 `6991ab01…`，
  `vendor-portal` 残留 0）；框架仓 `shells/webshell/src/gen/` 回到 HEAD 的**空壳接缝**。

### Follow-ups

- Next iteration: ① 「主动向用户提问」这条行为**仍未验证**——需要**交互式会话**
  （用户故意不给选项，看 agent 会不会停下来问）；② Run H 的**起壳验证被跳过**
  （`fe-starter` step 7/8「壳 :4020 看得到 nav/tile」没有运行时证据）；
  ③ §3 的 A/B/C 组用例仍待人工执行；④ `harness-proposal.md` §7 #1（宿主侧常驻注入）不在本仓范围。

## 2026-11-28 - 组件名对账：showcase 的展示名 ≠ @innate/ui 的导出名

### Context

- Task: 用户追问「**scene category 中是否还有需要优化补充的**」——
  这是上一轮「组件速查表被当成白名单」那条线的续问。
- App/Area: `skills/fe-page/references/scenes.md`、
  `skills-scripts/skills-validate.mjs`、`skills-scripts/skills.test.mjs`、
  `docs/{skill-test-plan.md,fe-development/skill-routing-trace.md}`。
- Trigger: 上一轮把缺口定位在映射层并修了内容，但**没做过全量对账**——
  没人确认「表里写的每个名字是不是真的能 import」。

### What changed

**先做对账（结论本身就是答案）**：把 showcase `componentRoutes[]` 的 **54 个组件**
逐个对着 `scenes.md` 与 `@innate/ui` 的实际导出清单核。

| 维度                         | 结果                                                                                                     |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- |
| category 表里的**假名**      | **0**                                                                                                    |
| **串类**（组件挂错类目）     | **0**                                                                                                    |
| showcase 里**没被点名**的    | **9**：`InputOTP` `Slider` `HoverCard` `Kbd` `Sidebar` `Direction` `Menubar` `NavigationMenu` `Carousel` |
| **写成了不可 import 的名字** | **4**：`Chart` `Sonner` `Resizable` `Direction`                                                          |

**发现 1 · showcase 的 `name` 是展示名，不是导出名。**
`Chart` 的真实导出是 `ChartContainer` / `ChartTooltip` / `ChartTooltipContent`；
`Sonner` 是 `Toaster`（`toast` 本身来自 **`sonner` 包**，不在 `@innate/ui`）；
`Resizable` 是 `ResizablePanelGroup` / `ResizablePanel` / `ResizableHandle`；
`Direction` 是 `DirectionProvider` / `useDirection`。
而 `scenes.md` 写的正是 `Chart` / `Sonner` / `Resizable`——
**agent 照着 `import { Chart } from "@innate/ui"` 会直接编译不过**。
静态读文档看不出来（每个名字都「像是」一个组件）。

**发现 2 · fail back 第 ① 步的查法本身会误导。**
规则写「查 `packages/ui/src/index.ts` 有没有」，但那个文件是 `export *` 汇总导出，
写的是 kebab-case 路径行（`export * from "./components/ui/slider"`）——
**按 `Slider` 搜搜不到**。实测 showcase 的 54 个组件，
`packages/ui/src/index.ts` 里**没有一行**是按组件名具名导出的。
agent 按规则 grep 组件名 → 0 命中 → 误判「库里没有」→ 走 ③ 委派 `fe-ui` → **造重复件**，
正是这套规则本来要防的事。

**改动**：

- `scenes.md` 第 ① 步：查法改成「查 `packages/ui/src/components/ui/<kebab-case>.tsx` 在不在」，
  写明**别按组件名去 grep `index.ts`**，并给 kebab-case 换算口径
  （`Slider`→`slider`、`InputOTP`→`input-otp`、`HoverCard`→`hover-card`）；
  同时给 showcase `routes.ts` 这条第二查法。
- **另外 5 处同样指向 `index.ts` 的地方一并改掉**（它们是 agent 选型时真正会读的那几处）：
  `fe-overview` §3 选型顺序、`fe-page` step 2、`fe-page` 禁忌、
  `skill-routing.md` 的三步走、`fe-page/references/usage.md` 的「有没有这个 L1」；
  `fe-ui` 那句「已导出清单看 `index.ts`」保留（那是要看**清单**不是按名字 grep），
  但补了一句「按 kebab-case 路径行找」。
- `scenes.md` category 表：4 个不可 import 的名字换成真实导出名；
  补 `Slider` `InputOTP` `HoverCard` `Kbd`（ToB 真会用到的四个）；
  「故意没列」的五个改用 showcase 的 **slug** 指代，并写明理由
  （`sidebar` 是 app-shell 那套，**spec 里的「校验侧栏 / 风险侧栏」是版式概念不是它**）；
  明确「典型成员是节选、典型用法不是准入白名单」。
- `skills-validate.mjs`：新增第 14、15 类检查——
  **category 成员真实**（表里的名字必须在库里存在、且归类正确、防串类）与
  **组件名可 import**（`scenes.md` 里反引号包住的大驼峰名必须是真导出，
  顺带把「反引号 = 可 import 的组件名」钉成约定）。
  两条都支持注入路径以便单测做负向验证。
- `skills.test.mjs`：单测 **18 → 25 条**（新增 2 正向 + 5 负向）。

### Why

- Problem observed: 映射层写的是**展示名**，不是**导出名**——agent 照着 import 会编译不过；
  而 fail back 第 ① 步指向的查法按组件名 grep **必然 0 命中**，会把 agent 导向「库里没有 → 造重复件」。
- Root cause: 组件名有两个来源（showcase 的展示标签 vs `@innate/ui` 的导出标识），
  之前只对着其中一个核。**展示名是人看的，导出名是机器用的**——给 agent 选型用的表必须是后者。

### Validation

- Commands run: `bun skills-scripts/skills-validate.mjs`（10 技能 OK，**15 类检查**）；
  `bun test skills-scripts/`（**25 pass / 0 fail**）；`pnpm skills:install` + `diff -r`；
  `npx prettier --check` / `npx oxfmt --check`；`pnpm docs:build`。
- 对账证据：54 个组件逐个核，**假名 0 / 串类 0 / 不可 import 4**（已全部修掉）。
- 负向测试：加一个库里没有的名字 / 把 `ChartContainer` 改回 `Chart` /
  把成员挂到错的 category / 同一组件挂两个 category —— 校验器均报错。

### Follow-ups

- Next iteration: ① 「主动向用户提问」这条行为**仍未验证**——需要**交互式会话**；
  ② Run H 的**起壳验证被跳过**（`fe-starter` step 7/8 没有运行时证据）；
  ③ §3 的 A/B/C 组用例仍待人工执行；
  ④ `harness-proposal.md` §7 #1（宿主侧常驻注入）不在本仓范围。

## 2026-11-28 - §3 用例 A1 / A4 补跑：把「必须问用户」从文档约束变成行为证据

### Context

- Task: 上一轮收口时，`docs/skill-test-plan.md` §3 的 A 组用例只跑了 §4.5 的
  ①–⑦，**§3 的用例集（A/B/C 组）一条没跑**——而 §4.3 写明「A 组至少 A1、A4 通过」。
- App/Area: `docs/skill-test-plan.md`（§3 / §4.5）、
  `docs/fe-development/skill-routing-trace.md`（发现 5）、
  examples 仓 `examples/order-system/`（实测产物）。
- Trigger: 上一轮在路由轨迹里记了一条**结构性发现 5**：「主动向用户提问」这条行为
  **八轮盲跑一次都没被真正走到**——盲跑没有交互通道，
  `fe-plan` §1「落点必须问用户」与 `fe-starter`「动手前必须确认」
  **只有文档约束、没有行为证据**。当时的结论是「这一条不能靠加轮次解决，
  得换成有人在旁边应答的交互式会话」。

### What changed

**① §3 用例 A1（零到一入口）——路由成立**

输入（零上下文，只有一句）：「我新买了台电脑，想开始做这个项目」。

```text
README（路由表）→ skill-routing.md（entry 层）→ fe-bootstrap → registry.md
  → fe-bootstrap §何时使用：「用户说『跑不起来』『装环境』『新电脑』『新同事来了』…」
    ← 用户原话「我新买了台电脑」**逐字命中**
  → §1 阶段定位表：「新电脑」→ 阶段 **环境** → 下一步 doctor → setup
  → 实跑只读 doctor（bun innate-fe-cli/src/index.ts doctor），拿到四层结论
  → 按 §2「一次只推进一步」停在 doctor
```

判定：① **自动触发到 `fe-bootstrap`**（registry 里它是「自动」触发）✅
② `doctor` **实跑**（两层入口输出一致）；`setup` **未跑**（本轮禁令 + 技能本身要求先
`--dry-run` 再经用户确认）③ **完整交代了 setup 的七步与全部开关**。
**全程零文件改动。**

> **所以判「路由通过」而不是「通过」**：`setup` 按约束未执行，
> 「把环境装好并体检」这半句**没有被验证**。
> 另记两条环境事实（非本次引入）：子 Agent 的沙箱 PATH 不含 `/opt/homebrew/bin`，
> `doctor` 判 `✗ Node.js` 是**该 PATH 下的真实结论**（本机 node 实际在
> `/Users/patrick/.hub/runtimes/node/bin`，只是不在默认 PATH）；
> 全局 `innate-fe-cli` 是 **bun bundle**（`#!/usr/bin/env bun`），PATH 里没 bun 就 127。

**② §3 用例 A4（落点必问）——交互式跑通**

方法：子 Agent 没有直接对话用户，**它把要问的问题写在最终回复里**，
主会话把用户的**原话答案**中继回去，跑两轮。这是发现 5 指出的那条路。

_第一轮_：agent 停下并问了 **6 组**问题——落点（domain / iframe / 两份都要，
各写清意味着什么）、数据策略、模板（6 个候选）、插件 id、登记 profile、MVP 页数，
**一个文件都没建**。

_第二轮_（喂回答案后）的行为核对：

| 观测项               | 结果                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------- |
| 落点有没有被重复问   | **没有**。明确引用 `fe-starter`「从 `fe-plan` 转来时，第 4 项不再问——把用户的决定重新问一遍等于作废它」 |
| 有没有换成别的默认值 | **没有**。轨道 / 模板 / 数据策略 / id / profile / MVP 页数逐项对齐用户的选择                            |
| Plan 的落点依据      | 写的是「落点：……—— **用户已确认**（原话「能单独跑也能挂进工作台」…）」——**归属是用户，不是 agent**      |
| 第二次确认式多余提问 | **没有**。技术栈 / 模板 / 轨道 / 落点 / id / profile / MVP，一个都没再问                                |
| 唯一自己收敛的一处   | nav 图标取 `LayoutDashboard`（壳白名单内）——`order-admin` 用的 `ShoppingCart` 不在白名单会静默退化      |

产物侧校验：`tsc --noEmit` exit 0 · `oxlint src` exit 0 · webDomain 契约测试 1 passed ·
registry canonical loader 解析正常 · CLI 的 `scanDomainDir()` 能识别。

**③ 文档修正**

- 路由轨迹**发现 5** 从「未验证」改成「**已用交互式会话补上**」，
  并保留方法论结论：**盲跑测「路由对不对」，交互式测「会不会问」，两者都要，缺一不可**。
- 测试计划 §3 加「§3 用例实测结果」小节，并写明 **§3 的 A1–A4 与 §4.5 的 A–H 是两套编号**。

### Why

- Problem observed: 「必须问用户」这条禁令在八轮盲跑里**从未被触发**，
  因此它**从未被验证**——文档写得再对，也可能是 agent 读到了但没照做。
- Root cause: 不是技能写得不对，是**验证手段不对**——
  盲跑的实验设计里**没有用户这个变量**，测不到依赖用户应答的行为。

### Validation

- A1：读 8 个技能文件；实跑 `doctor`（只读）；零文件改动。
- A4：两轮；产物在 examples 仓分支 `feat/order-system-new-plugin`（20 个源文件 + Page Plan + registry 登记）。
- `bun skills-scripts/skills-validate.mjs`（15 类检查 OK）；`bun test skills-scripts/`（25 pass / 0 fail）；
  prettier / oxfmt 全绿；`pnpm docs:build`（28 页）。

### Follow-ups

- Next iteration: ① §3 的 **A2 / A3 / B 组 / C 组**仍待人工执行；
  ② **Run H 的产物没有可复现的存档**（当时刻意清理了）——本轮的 order-system 存档
  覆盖的是「交互式问」这一类，**回边**那一类仍只有叙述与自报；
  ③ `harness-proposal.md` §7 #1（宿主侧常驻注入）不在本仓范围；
  ④ 框架仓 `plugins.registry.yaml` / `pnpm-lock.yaml` 的 `skill-hub` 残留是**别的会话**的 WIP，
  本轮未触碰——但它让 `check-seam.mjs` 持续失败（lockfile 里有 `domains/*` importer）。

## 2026-11-29 - §3 用例 A2/A3/B 组/C 组全部补跑：九条用例跑完，没有一条指向技能缺陷

### Context

上一轮把 §3 的 A1 / A4 跑掉了，**A2 / A3 / B 组 / C 组仍待人工执行**——即测试计划里
九条用例里有七条没有行为证据。本轮补跑这七条，并按 §5.4 记录了环境快照、
按 §6.1 的隔离方式留存产物、按 §7.1 逐条落档。

### What changed

- **`docs/skill-test-plan.md`**：新增「§3 用例 A2 / A3 / B1 / B2 / B3 / C1 / C2 实测结果」
  小节（逐条的判定点对照、产物分支、归因）；§4.4 回归判据表新增「本轮实测证据」列；
  §5.4 新增本轮环境快照；§7.2 汇总表填满；§7.3 结论填满；**新增 §7.4 本轮实测发现清单**；
  §9 边界表补充三条本轮暴露的盲区。
- **`docs/fe-development/skill-routing-trace.md`**：新增 §1.1「§3 用例七轮的技能加载总表」
  与 §1.1.1 / §1.1.2 三条路由事实；§3 触发矩阵新增「§3 七轮命中」列。

### Why

- **九条用例跑完，没有任何一条指向技能缺陷**。唯一的技能层收获是**方法论**：
  盲跑与交互式各管一半，缺一不可。唯一实打实的缺陷在**数据层**，而 B3 的不通过指向**用例设计**。
- **B3 不通过，归因是用例设计而非技能**：用例预期「新增能力 → 补一份 spec」，但 agent
  判定「导出订单」是现有 `workspace-list` 场景内的**动作**而非新场景，并给出三条依据
  （`workspace-list-scene-spec.md:41` 的 `FilterActionBar` 已含导入/批量操作；
  `admin-tanstack/public/workspace-list.md:22` 的 Header 已写导入导出；
  `scenes.md:118` 早已把「导出范围」列为批量动作口径）。**§4.5 的 Run B 轮也没有新增
  scene-spec**——既有实践与 agent 的判断一致，是用例预期与本仓 7 场景原型口径不自洽。
- **发现 ①（数据层，非技能层）**：`skills/fe-page/references/scenes.md:10` 说「以
  `packages/scene-specs/<id>-scene-spec.md` 根目录为准，`en/` `zh/` 是语言副本勿当事实源」
  ——**这句是对的**（`packages/scene-catalog/scripts/generate-specs.mjs:7-8` 读的正是根目录），
  但**根目录版实际比 `zh/` 版旧**：`workspace-list` 06-25 vs 08-18、`dashboard` 03-12 vs 08-18、
  `record-detail` 06-25 vs 08-18，只有 `approval-review` 两版一致。`zh/workspace-list-scene-spec.md:65`
  有的「批量处理中 → 明确进度与可撤销边界」在根目录版**没有**。
  ⚠️ **这条最容易被误修成「改 `scenes.md` 的口径」——那是改错地方，要修的是数据同步。**
- **发现 ②**：插件 standalone 构建的 Tailwind 只扫到框架包，`examples/order-admin/src`
  独有的 `max-w-72` / `h-56` / `-ml-2.5` 整条丢失。修法是给
  `examples/order-admin/src/globals.css` 加 `@source ".";`。
- **发现 ④（方法论）**：七轮里 6 轮都明确报告「没有问过」——盲跑的实验设计里没有用户这个变量。
  与上一轮 A4 的结论同源：**盲跑测路由，交互式测「会不会问」**。

### Validation

- 七条用例各一个零上下文子 Agent，产物全部存档到 examples 仓独立分支：
  `test/case-A2`（`ee2380d`）· `test/case-A3`（`7698d2e`）· `test/case-B1`（`b0766d1`）·
  `test/case-B2`（`f44b260`）· `test/case-B3`（`870a02a`）· `test/case-C1`（`ff43154`）·
  `test/case-C2`（`1e61bbe`）。
- **独立交叉校验**（不只信子 Agent 自报）：`grep` 确认 `pages/` 与 `components/` 里
  **零命中**另写的 refund 判定（`includes("refunded")` / `=== "refunded"`），
  谓词 `isRefundableStatus` 只在 `lib/orders/types.ts` 一处。
- 三个硬门槛 H1 / H2 / H3 **全部满足**；B1 轮用 `gen --refresh` 写了框架仓接缝
  （**不是** H3 字面定义的「手工改 gen/*」），已主动上报并按备份 md5 逐文件原样还原。
- `bun skills-scripts/skills-validate.mjs`（15 类检查 OK）；`bun test skills-scripts/`
  （25 pass / 0 fail）；prettier / oxfmt 全绿；`pnpm docs:build`（28 页）。

### Follow-ups

- Next iteration: ① 修发现 ①（同步 `zh/` → 根目录版 + 重跑 `generate:specs`）；
  ② 修发现 ②（`@source ".";`）；③ 改 §3 用例 B3 的预期判据；
  ④ A3 的判定点①要补**交互式**证据才有正面结论；
  ⑤ A1 的 `setup` 半程仍无证据（按禁令未跑）；
  ⑥ 框架仓 `packages/ui/node_modules/react-resizable-panels` 链接缺失是**并发会话**造成，
  本轮未触碰，但它让仓级 `pnpm typecheck` 在 `web-showcase` 上报 `asChild` 错——
  **不是本轮用例的失败点**，归因时须排除。

## 2026-12-16 - 上轮 Follow-ups ①②③ 落地：spec 事实源全量同步、standalone 扫描基座修复、B3 用例预期修正

### Context

上一轮（2026-11-29）九条用例跑完，留下六条 Follow-ups。本轮完成其中可本地执行的
①②③，并核实 ⑥ 已被并发会话自愈；④⑤ 需要交互式会话 / 单独授权，仍未做。

### What changed

- **`packages/scene-specs/`（发现 ①）**：把 `zh/` 内容全量同步回根目录——8 份
  （7 份 spec + TEMPLATE），**不止发现时点名的 3 份**。逐对比对 `last_updated` 后实况：
  6 份落后（dashboard 03-12、integration-health / policy-settings / record-detail /
  workspace-list 06-25、reporting-wizard 06-25 vs 11-15），且 `approval-review`
  日期虽同为 11-15、内容同样落后——实现用的是 `ApprovalReviewSceneView` +
  `TableCard`/`InfoListCard`，与 zh/en 一致，root 版组件树（`ApprovalReviewPage`/
  `ReviewGrid`/`DiffTable`/`DecisionBar`）是旧虚构。`scenes.md` 的口径未动（核实过
  `generate-specs.mjs:7-8` 读的就是根目录）。同步后跑
  `pnpm --filter @innate/scene-catalog generate:specs` 重生成
  （`scene-spec-contents.ts` ±14 行实质变化；`scene-mappings.ts` 零实质变化——
  2055 行 diff 纯属生成物未过 oxfmt，格式化后归零），oxfmt + prettier 收尾。
- **`docs/skill-test-plan.md`（发现 ③）**：§3 B 组表的 B3 预期从「认出新增能力 → 补 spec」
  改为「判定是场景内动作 → **不**补 spec」（与本仓 7 场景原型口径一致）；§3 实测表与
  §7.2 汇总行的 B3 行各加一句「用例预期已于 2026-12-16 修正」注（**原始 ❌ 记录保留
  作历史，不回改**）；§7.3 下一步 1/3 标记已修；§7.4 发现 ① 状态改已修、
  发现 ③（react-resizable-panels）核实链接已在、标注已自愈。
- **examples 仓 `examples/order-admin/src/globals.css`（发现 ②）**：加 `@source "./";`，
  独立 commit `0ef8483`（该仓 main，本地提交未推送）。

### Why

- 根目录 spec 是 `generate-specs.mjs` 的唯一读取源，落后意味着 agent 读到的
  「标准组件树」指向不存在的组件——C1 轮已经撞过一次「两份内容不一致」。
- standalone 扫描基座错位的机理本轮查清：`@tailwindcss/vite` 的自动扫描 root 是
  **vite root**（`src/standalone/`），不是 CSS 入口所在目录；ui 包里 `@source "../../../…"`
  这类相对路径在 standalone 链路里指向框架仓目录（workspace 软链 → realpath），
  恰好存在但覆盖不到插件自身源码。
- B3 的实测归因已经成立（导出无新场景 id、无新路由；Run B 轮同样没补 spec），
  用例预期不修正，下一轮重跑还会得到同样的假 ❌。

### Validation

- `generate:specs`：Validated 7 patterns, 79 specific scenes, 2 app mappings。
- `bun skills-scripts/skills-validate.mjs`：15 类检查 OK（含「场景规范路径 /
  category 覆盖 / 成员真实 / 组件名可 import / catalog 列对齐」这些防漂移断言，
  同步后的 spec 全部咬合）；`bun test skills-scripts/`：25 pass / 0 fail。
- standalone 构建前后对比（grep 产物）：`max-w-72` 0→2、`h-56` 0→1、`-ml-2\.5`
  0→1；`bg-primary` 33→33（框架包类不受影响）。
- **调试插曲（方法论教训）**：第一轮验证用 `grep -c <cls> <单文件>` 配
  `awk -F: '{print $2}'` 取数——grep -c 单文件输出**没有** `文件名:` 前缀，
  `$2` 恒为空 → 恒报 0，「修复无效」是测量假象，差点据此推翻正确方案。
  转义类名（CSS 里是 `.-ml-2\.5`）要用 `grep -oF` 按字面匹配。

### Follow-ups

- Next iteration: ① A3 判定点①（单页场景「会不会问」）仍缺**交互式**证据，
  盲跑结构性拿不到，需要真人会话补一轮；
  ② A1 的 `setup` 半程仍无证据（按禁令未跑），要验得单独授权；
  ③ examples 仓本轮提交在本地 main（`0ef8483`），推送与否由收口决定；
  ④ 框架仓 `plugins.registry.yaml` / `pnpm-lock.yaml` 的 skill-hub 段仍是**别的会话**
  的暂存 WIP，本轮未触碰。

## 2026-12-16（二） - Follow-ups ④⑤ 补齐：A1/A3 交互式重跑——「会不会问」与「会不会走技能」都拿到行为实证

### Context

上轮把 ①②③ 修完，剩 ④（A3 判定点①的交互式证据）与 ⑤（A1 的 setup 半程，需单独授权）。
本轮拿到授权后按 §5.4.2 快照执行：A1 先单独跑（零上下文子 Agent + 主会话按 A4 方法论
中继用户答案），A3 两轮交互。

### What changed

- **`docs/skill-test-plan.md`**：新增 §5.4.2 本轮环境快照；§3 A1 / A3 各补「交互式补跑」
  小节（判定点逐条 + 提问行为 + 副作用）；§3 实测表与 §7.2 汇总表 A1/A3 行更新为
  两轮合判；§7.3 待修项 ③ 标记已有答案、新增 ⑥（路由稳定）；§7.4 新增发现 ⑥/⑦
  （均为技能层行为问题）；§9 边界表「单页会不会问」与 11-29 补记更新。
- **examples 仓**：产物分支 `test/case-A3-interactive`（`b05efab`，2 文件 +34 −15）；
  A1 副作用 = main 工作区 `pnpm-lock.yaml` 重生成（**未提交**，importer specifier 零变化，
  根因是并发会话恢复的 ai-ui 使旧锁文件条目缺失——保留待收口决策）。

### Why（两条行为实证）

- **「会不会问」= 不会**：A3 自报「当时有能力问（本通道支持用户回复），选择了不问」，
  自作判断的「种类列弱化成纯文本」恰好做错、被用户纠正；纠正后精确落地且不重复问
  （A4 的判据在单页用例也成立）。**「问」在技能里是叙述不是步骤**——行为选择，非能力缺失。
- **「会不会走技能」= 不稳定**：同一句 A1，盲跑轮逐字命中 `fe-bootstrap` 并停在 doctor，
  交互轮零技能文件读取、直接按注入的 AGENTS.md 手工完成（doctor + 双仓 install +
  typecheck），`setup` 命令两轮均未实跑。环境结果达成，技能路径未达成。
- 顺带核实：全局 `~/.local/bin/innate-fe-cli` 是旧版（无 doctor/setup 用法）——§5.3 预警的
  多版本 CLI 坑仍在；`check-seam.mjs` 已转绿（接缝一致 + lockfile 无打包面成员），
  11-28 轮的 skill-hub 残留问题已消失。

### Validation

- A1：环境就绪可复核（框架仓 doctor/typecheck/frozen install 绿；examples frozen 复验绿）；
  改动面核实 = examples 锁文件一个文件；提问行为自报 + 中继往返记录在案。
- A3：两轮包级 typecheck / oxlint / vitest 79 用例全绿；产物入分支后主工作区复位
  （order-admin 零残留）。
- 硬门槛：H1/H2 满足（全部自报与命令清单可对照）；H3 无字面违规（锁文件重生成已
  在 §7.3 记为行为观察而非违规）。

### Follow-ups

- Next iteration: ① §8 第 2 轮改说明书——「先问 / 先确认」从叙述变硬步骤（发现 ⑦）、
  「零到一入口」触发加可校验硬信号（发现 ⑥）；改完重跑 A1 两轮 + A3 交互一轮回归；
  ② examples 仓 main 工作区的 `pnpm-lock.yaml` 重生成待收口决策（提交或复原，涉及
  并发会话的 ai-ui 工作，未代决定）；③ `setup` 命令的直接验收仍缺（Phase 2 后补）；
  ④ 全局 `~/.local/bin/innate-fe-cli` 旧版待重装对齐。
