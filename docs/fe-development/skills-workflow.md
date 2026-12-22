# SKILL 工作流说明：10 个技能各自做什么、怎么串

> **事实源**：`skills/`（仓根，技能源）与 `skills/skill-system/registry.md`（触发策略唯一事实源）。
> `.agents/skills/` 只是安装副本。**本文是说明书，不维护规则** —— 规则改了以 `skills/` 为准。
>
> **与 `harness-proposal.md` 的分工**：那份回答「该怎么改」（方案与演进路径），
> 本文回答「现在是怎么跑的」（每个技能做什么、怎么串）。两者结论冲突时以 `skills/` 实际正文为准。
>
> 最后核对：2026-11-28（Phase 0/1/2/3 落地后）。

---

## 一、总览：10 个 SKILL 的骨架

体系是**四阶段 + 一个入口层 + 四个支撑技能**：

```text
入口层   fe-bootstrap      零上下文诉求（装环境 / 建项目 / 发布）
─────────────────────────────────────────────────────────────
基座     fe-overview       所有前端任务共享的约束（自动触发，每会话一次）
─────────────────────────────────────────────────────────────
init     fe-starter        新建插件 → 能被壳认到
plan     fe-plan           需求 → Page Plan（页面清单）
impl     fe-page           一次做一个页面 → 回写计划
refine   fe-verify         批次收尾的重量验证（仓级门禁 + 硬约束复核）
─────────────────────────────────────────────────────────────
支撑     fe-ui             @innate/ui primitive 治理
         innate-fe-cli     打包 / 选包 / 接缝 / 私有源
         fe-profiles       起壳、选 profile
         fe-merge          收口：feature 分支 → PR → main
```

**只有 2 个能自动触发**：`fe-overview`（约束基座）和 `fe-bootstrap`（零上下文入口）。
其余 8 个是**执行类**，保持手动调用或由 `fe-overview` 委派 —— 这是刻意的：
自动触发的技能必须是**入口**而不是执行，否则技能之间会互相抢任务
（2026-07 演进日志已记录过技能过多时的路由冲突）。

| 层       | 技能            | 一句话职责                                             |
| -------- | --------------- | ------------------------------------------------------ |
| entry    | `fe-bootstrap`  | 定位阶段，一次只推进一步                               |
| overview | `fe-overview`   | 通用约束基座：轨道判定 / UI / workspace / 质量闭环     |
| starter  | `fe-starter`    | 从零接入能被壳认到的插件                               |
| plan     | `fe-plan`       | 需求 → Page Plan（落点、领域、页面清单、批次）         |
| page     | `fe-page`       | 一次一页：场景 → 组件 → 数据 → 单页轻量验收 → 回写计划 |
| common   | `fe-ui`         | primitive 治理与主题采纳                               |
| common   | `fe-verify`     | 批次收尾的重量验证                                     |
| cli      | `innate-fe-cli` | 选包、接缝、静态产物、私有源                           |
| cli      | `fe-profiles`   | `pnpm profiles` 选择器：TUI / dev / gen / prepare      |
| merge    | `fe-merge`      | feature 分支 → PR → 合并回 main                        |

---

## 二、路由决策链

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
    BS -.要选包 / 接缝细节.-> I
```

**多页需求的固定走法**：`fe-plan` 产出 Page Plan → 逐行交给 `fe-page` → 全部 ☑ 后走 `fe-verify`。

`fe-plan` 与 `fe-page` 的分工边界：**拆解**（有哪几页、谁依赖谁）归 `fe-plan`，
**实现**（这一页怎么写）归 `fe-page`。

---

## 三、逐个 SKILL

### 1. `fe-bootstrap` —— 入口层 · 自动触发

**做什么**：用户连「插件 / 轨道 / profile」这些概念都没有时，接住第一句话，
**定位他卡在哪一步，一次只推进一步**。

**工作流三步**：

1. **先定位阶段**（不要一次把所有命令都倒给用户）

   | 用户在说                             | 阶段          | 下一步                             |
   | ------------------------------------ | ------------- | ---------------------------------- |
   | 「跑不起来」「装环境」「新电脑」     | 环境          | `doctor` → `setup`                 |
   | 「帮我建个项目」「从零开始」         | 建项目        | `init`                             |
   | 「能跑了，怎么发出去」               | 发布          | `release`                          |
   | 「我要做个东西，能单独用也能挂进去」 | 建项目 + 落点 | `init` 后**问落点**（独立 / 并入） |

2. **一次只推进一步**
   - 先 `doctor`：只读体检，输出「缺什么、怎么补」。**先给结论，再问要不要装。**
   - 再 `setup`：七步且幂等。先 `--dry-run` 让用户看它要做什么，确认后再 `--yes`。
   - 建项目：`init <dir> --name <name>`；装完依赖就能 build，也能直接被壳挂上。
   - 跑起来：`dev` 起壳。domain 是**复制**进打包面的 —— 改完源码要 `gen --refresh` 才生效。
   - 发布：`release` —— **不替用户推**。产物落在磁盘上，最后一步只说该发去哪。

3. **说话方式**
   - 用大白话讲这一步**在干什么、为什么需要它、失败了会怎样**。
   - 给**可复制的一行命令**，别让用户自己拼参数。
   - 每步做完给**明确的下一步选项**，而不是一次把整条流程倒出来。
   - 用户原话里出现技术名词时以他的说法为准，别硬换成仓库内部术语。

**不做**：已有插件加页（`fe-page`）、改组件库（`fe-ui`）、验证闭环（`fe-verify`）、选包与接缝细节（`innate-fe-cli`）。

**完成标准**：用户处在哪个阶段已判定且**只推进了一步** · 给了可复制的一行命令 + 白话解释 · 下一步的选择是明确的。

---

### 2. `fe-overview` —— 基座 · 自动触发

**做什么**：所有 Web 前端技能共享的约定**只维护在这里**，别的技能只写特化内容。每会话读一次。

**§1–§7 是说明，§8 是可判定的硬约束清单 H1–H12** —— 这是「基座常驻」的实质载体：
不是让 agent 记住约束，是给一份能逐条打勾的清单。

| 段                | 内容                                                                               |
| ----------------- | ---------------------------------------------------------------------------------- |
| §1 宿主与插件     | 轨道判定：domain（同 React 树 / 同路由器）vs iframe（Next / 自带打包器）vs 改壳    |
| §2–3 UI 分层      | D0 token → L1 primitives → L2 组合 → 插件页；**上层组合下层，不反向依赖**          |
| §4 Workspace      | 源码放 examples 仓、`domains/` 只是打包面；选包 L1 / 开关 L2 分层                  |
| §5 质量闭环       | 改动以 `fe-verify` 收尾，不用「应该没问题」代替实际运行                            |
| §6 外部技能边界   | 外部技能冲突时以本文件为准（典型冲突三条）                                         |
| §7 事实源纪律     | 只链接、不复制 canonical 内容                                                      |
| **§8 硬约束清单** | **H1–H12，每条带「怎么判定」**（例：H4「插件目录下无 `components/ui/` 拷贝目录」） |

**工作流**：通读 §1–§8 → **先判是不是零上下文诉求**（是就转 `fe-bootstrap`）→
**再判是不是多页需求**（是就转 `fe-plan`）→ 转交执行技能，收尾走 §5 + 按 §8 逐条复核。

---

### 3. `fe-starter` —— init 阶段

**做什么**：从零造一个**能被壳认到**的插件（domain 或 iframe），并登记到 profile。

**动手前必须确认（0/1/N，一次问完，不要替用户默认）**：
技术栈（默认 TanStack）· 模板项目 · 轨道 · 落点（独立 / 并入）。

**Domain 流程**（对照 A 类模板逐项创建，**禁止 `cp -r` 参考树** —— 会跳过 `.env`、数据库、`node_modules`、构建产物）：

```text
1. examples 仓 examples/<id>/：package.json（@innate/domain-<id>）、tsconfig、src/index.ts 导出 webDomain
2. 必装 workspace:*：@innate/web-domain、@innate/ui（版本从参考包读取，不写死）
3. createWebDomain(id).addRoute("app", …).addCapability("nav"|"navItems"|"homeTile").build()
        （nav 单入口 { label, path }；navItems 多条目数组，见 admin-tanstack）
4a. ToB domain：先读 packages/scene-specs/ 对应场景 spec 定页面结构，
    对照 examples/admin-tanstack（布局 / 场景视图）与 examples/order-admin（CRUD / service 分层）
4. 页面放 src/pages/；路由工厂保持薄；样式 @import "@innate/ui/globals.css"
5. 所在仓 plugins.registry.yaml 写入某 profile 的 domains（源码在 examples/ 下要加 from: examples/<id>）
6. 框架侧新包登记根 package.json 的 test 白名单（fe-overview §4）
7. init 起壳验证：examples 仓 pnpm dev --profile <name>
8. 壳 :4020 能看到 nav / tile → 进 impl（fe-page）；整批做完后走 fe-verify
```

**Iframe 流程**：

```text
1. examples 仓 examples/<id>/ 或 apps/<id>/ 已能独立跑（或新建最小 Next/Vite app）
2. 根放 plugin.json（id / iframeSrc / origins / ui.nav）
3. 所在仓 yaml 某 profile 的 iframes 点名该 id；在 examples/ 下的要加 from 字段
4. examples 仓 pnpm dev --profile <name>（框架仓用 CLI 直跑）
5. 壳 /plugins/<id> 能嵌到页面；不改 shells/webshell/src（除 gen/）
6. 走 fe-verify
```

**模板分两类**：**A 类可作起手模板**（7 个）/ **B 类只作参考实现**（6 个）—— 13 个示例全覆盖，
详见 `skills/fe-starter/SKILL.md`「模板与参考实现」。

**完成标准**：技术栈 / 模板 / 轨道 / 落点四项已确认（或用户明确授权默认）· 轨道与落点正确 ·
yaml profile 已登记且壳侧栏能看到入口 · domain 只依赖契约 + UI · 主题基于 `@innate/ui` token · `fe-verify` 通过。

---

### 4. `fe-plan` —— plan 阶段

**做什么**：把一句需求变成一份**可逐页推进、可中断可恢复**的页面清单（Page Plan）。

**五步工作流**：

1. **判落点** —— 分两种情形，别混：
   - **需要新插件** → 落点是**用户的选择**，**必须问用户**（同领域与「并入」可以并存：并入的插件也能单独部署）→ 走 `fe-starter`，建完回来补这份计划。
   - **已有插件加页** → 落点是**既有事实**，不用再问：读 `plugins.registry.yaml` 的登记 profile + 该插件有没有自带独立构建，把结论写进计划的「落点与参考」段，并在「待确认 / 假设」里**记一笔** —— 让用户能一眼纠正，而不是默默假设。
   - 无论哪种，计划里都要写明落点**依据是什么**。没有依据的落点 = 默认，不合格。
2. **判领域** → 选**两份**参考：同业务域实现（管目录与数据分层）+ 同场景实现（管组件组合）。
3. **拆页面** —— 每页一行，问三个问题：**路由是什么、属于哪类页面、依赖谁**。
   场景归属必须落到 7 个 ToB 场景之一；落不进就标「通用页」；确实需要新场景先补 scene-spec。
4. **定批次** —— 无依赖的同批（可并行、可分给不同会话），有依赖的排后面。
   **批次不是工期估算，是「能不能并行」的声明。**
5. **落盘** → `examples/<plugin>/design/<feature>/plan.md`（模板见 `references/plan-template.md`）。

**产出契约**：一份 Page Plan，含四段 —— 落点与参考 · 页面清单 · 批次 · 逐页验收。
页面清单每行必须有：**路由 / 场景 / 职责 / 依赖 / 状态**。

**禁忌**：不替用户默认落点 · 不用「一个大页面」糊弄 · 不写实现细节 · 不跳过依赖声明 ·
**不在计划里勾完成状态**（状态由 `fe-page` 验收后回写）。

**完成标准**：落点已定**且有依据** · 每个页面一行、场景归属已定 · 依赖与批次已标 ·
逐页验收点已写（不是「功能正常」这种空话）· 计划已落盘、路径明确。

---

### 5. `fe-page` —— impl 阶段

**做什么**：**一次消费 Page Plan 的一行** —— 做完一页、验收一页、把那一行勾掉。
不判断「这次该做哪几页」（那是 `fe-plan` 的事）。

**11 步工作流**：

```text
0. 读 Page Plan，取本页那一行（路由 / 场景 / 职责 / 依赖 / 验收点）；确认依赖页已完成
1. 判定轨道（fe-overview §1），只读对应参考实现
1.5 ToB 管理面页：读 scene-specs 对应 spec 的「标准组件树 / 审计与状态 / 验收清单」三节
    + 对照 admin-tanstack 同场景页面 + order-admin 对应页面（必查清单见 references/scenes.md §ToB 必查）
2. 按 references/scenes.md 选 L1/L2，usage.md 开 demo 对照抄；组件不在速查表里 → 按
   references/scenes.md §表里没列到的，按 category 补 三步走（查 index.ts 有没有 →
   按 showcase 的 category 找等价件 → 确实没有才委派 fe-ui）；用了表外组件要在报告里登记一行
3. 有数据时建 lib/<domain>/（types + mock + service）
4. 页面文件保持薄：组装 L1/L2 不写重业务逻辑；复用件放 components/<feature>/
5. 异步视图接三态（口径见 references/data.md）
6. 登记入口：domain → webDomain.addRoute + addCapability（nav/navItems/homeTile）；
   iframe → 插件自己的路由器；二级导航自管，不改壳 JSX 菜单
7. 不改 shells/webshell/src（除自动生成的 gen/）
8. 单页轻量验收（见下）—— 只验这一页，**不跑全仓门禁**
9. 回写 Page Plan：把本页那一行的状态改成 ☑
10. 批次收尾判定：查 Page Plan——**所有行都 ☑ 了吗？**
        - 全 ☑ → 走 fe-verify，**声明「触发 = 批次收尾」**（不是单独调用）
                  → 仓级门禁在这里跑，整批只跑一次 + 硬约束复核 → 收口
        - 未全 ☑ → **不跑全仓门禁**（中途不跑）；可以继续做下一行（回到 step 0 再读一次计划），
                    直到没有可做的行或用户叫停
```

**单页轻量验收（step 8）**：spec「验收清单」逐条自勾 · 三态齐（loading / empty / error）·
导航归属正确 · 数据层归位（页面不直连 fetch，谓词收敛在 `lib/<domain>/types.ts` 且 UI 与 service 共用）·
语义 token、primitive 从 `@innate/ui` 导入、无 app 层拷贝 · **本页涉及的文件跑一次局部 typecheck / lint** ·
**domain 插件起壳前先 `gen --refresh --profile <profile>`**（壳服务的是 `domains/` 打包面，
`gen` 见 `domains/<id>` 已存在会跳过 → 不 `--refresh` 就是旧代码；这是同步不是门禁）。

> 全仓门禁是 `fe-verify` 在**批次收尾**时跑的事（整批只跑一次）。
> 单页阶段跑全仓 = 把一份需求的开发成本放大 N 倍。

**禁忌**：page/route 文件里直接 fetch 或写列定义 · 绕过 `plugins.registry.yaml` 手写插件清单 ·
引入已有等价方案的新库 · 同一领域判定写多处 · **一次改多页却不拆计划** ·
**改完页面不验收就勾计划状态** · **单页阶段跑全仓门禁** · **顺手改 Page Plan 里别的页面那一行** ·
**把「速查表没列到」当成「库里没有」**（先查 `packages/ui/src/index.ts`，已有就复用，
没有才走 `fe-ui`；造已有组件的重复件同样是越界）。

**完成标准**：本页实现符合该行声明的场景与职责 · 三态与导航归属符合 step 5/6 ·
ToB 页已按 §ToB 必查逐项过 · page 文件薄、无 app 层拷贝 ·
**Page Plan 中本页那一行已改为 ☑** · **门禁时机正确**（中途没跑全仓门禁；整批做完后跑了一次 `fe-verify`）。

---

### 6. `fe-ui` —— 支撑（common）

**做什么**：`@innate/ui` primitive 治理与主题采纳。

```text
1. 框架仓根：pnpm ui:add -- <name>   （批量覆盖 → pnpm ui:update；预览 → pnpm ui:diff）
2. 修 alias：包内相对路径，不要 @/ 或 from "@innate/ui"
3. src/index.ts 加 export
4. 新增 demo 登记到 examples 仓 examples/web-showcase：
   *-demo.tsx + routes.ts（componentRoutes / COMPONENT_CATEGORIES）
   + [slug]/page.tsx 静态 import（少 import 一处 demo 页就 404 / 空白）
5. 走 fe-verify（框架仓 + examples 仓各自门禁）
```

**主题**：默认用默认主题（`packages/ui/src/globals.css` 的 `:root` / `.dark`）——
用户没点名要新主题时不新建主题文件；要新增可切换 variant 走
`packages/ui/src/themes/<name>.css` + `ThemeVariant` + `THEME_SELECTOR_OPTIONS`。

**硬规定**：本 monorepo 内**禁止**在 app 里跑 `npx shadcn add` 或包内 `ui:add`；
提交前必须 review `git diff packages/ui/src`。

**完成标准**：`git diff packages/ui/src` 已 review、所有 CLI 经根 `pnpm ui:*` ·
`fe-verify` 通过 · 新增导出时 `src/index.ts` 与 `examples/web-showcase` 已登记。

---

### 7. `fe-verify` —— refine 阶段

**做什么**：**批次收尾的重量验证** —— 整批（Page Plan 所有行都 ☑）跑一次仓级门禁 + 硬约束复核。

**两级验证的分工**：

| 级别                 | 谁做        | 跑什么                                                              | 何时                                  |
| -------------------- | ----------- | ------------------------------------------------------------------- | ------------------------------------- |
| **单页轻量验收**     | `fe-page`   | spec 清单 + 三态 + 数据层归位 + 本页局部 typecheck/lint             | 每页做完；**不跑**全仓门禁            |
| **批次收尾（重量）** | `fe-verify` | 仓级门禁（typecheck / lint / test / build）+ H1–H12 复核 + 收口判定 | Page Plan **所有行都 ☑** 后，整批一次 |

**「批次」= 一个 Page Plan = 一个需求的一批页面。** Page Plan 里的「批次 A / B / C」是并行分组，
**不是验证触发点**。

**两种触发**（先判定再跑）：

| 触发         | 意味着                                           | Page Plan 的门槛                             |
| ------------ | ------------------------------------------------ | -------------------------------------------- |
| **批次收尾** | Page Plan 全部行已 ☑，这是这个需求的最后一次验证 | **所有行都是 ☑** —— 还有 ☐ 就不算收口        |
| **单独调用** | 用户 / 其他技能临时要一次验证                    | 只要求「本次涉及的行」已 ☑；报告写明尚余几行 |

**四步**：

0. **判定触发来源** —— 把单独调用当收口会放过没勾的行；把收口当普通验证会把未做完的页当完成。
1. **命令闭环** —— 门禁命令**唯一事实源** = `fe-overview/references/repo-map.md`「门禁」节
   （框架仓 `pnpm ci:check` / examples 四项），按仓选、顺序固定、不跳步。
2. **按改动类型追加冒烟** —— 冒烟表首行是**通用约束**（每次收尾都跑）：
   `fe-overview` §8 的 H1–H12 逐条复核，每条给「过 / 不过 / 不适用」；
   另有 `ui` / `packing` / `domain 改动后` / `deps` / `docs` / `skills` / `ToB 页面` / `e2e` / `merge 后` 各一行。
3. **输出验证报告** —— 触发 + 覆盖范围 + 步骤 × 命令 × 结果 × 备注，结论明确。

**完成标准**：

- 对应仓门禁全绿，或失败项已列入报告
- **基座硬约束 H1–H12 逐条复核过**
- **触发 = 批次收尾：Page Plan 清单里所有行都是 ☑** —— 没做完的页不能靠「门禁全绿」蒙混过去
- **触发 = 单独调用：报告写明「本次覆盖哪些行 / plan 尚剩几行未完成」**，不冒充收口
- 改动类型对应的冒烟清单逐项过一遍；验证报告已输出、结论明确

**禁忌**：跳步或乱序（typecheck 不过就直接 build）· ❌ 项不写进报告就当完成 ·
为通过验证放宽规则（关 lint、skip 测试）· 采信外部技能的「简化验证」建议 ·
**在单页阶段跑全仓门禁** · **批次收尾时放过还有 ☐ 的 Page Plan**。

---

### 8. `innate-fe-cli` —— 支撑（cli）

**做什么**：打包 / 编排 CLI 的唯一说明 —— 选包、接缝、静态产物、私有源、全局安装。

**§2 路由表**拆两段：

- **零到一**：`doctor` / `setup` / `init` / `release`
- **选包与组装**：`scan` / `gen` / `dev` / `prepare` / `verify-flags` / `verify-store` /
  `build` / `preview` / `import` / `assemble` / `all` / `pages` / `shadcn` /
  `registry` / `install` / `fe-root`

**§2b 零到一主链**：`doctor` → `setup` → `init` → `dev` → `release`。

**§5 坑表**记的都是真踩过的：PATH 上旧版二进制不认新命令 · `cli import` 写到
`shells/webshell` 而不是 profile 的 `shell:` 指向处 · 安装依赖会改 lockfile 等。

**不做**：建新插件（`fe-starter`）· 动 `@innate/ui` primitive（`fe-ui`）· 验证闭环（`fe-verify`）。

---

### 9. `fe-profiles` —— 支撑（cli）

**做什么**：起壳、选 profile、还原空壳树。

```bash
# 1. 看有哪些组合
pnpm profiles --list        # ⚠ 表示 junction / 参考克隆不在，先跑 pnpm clone:reference

# 2. 启动
pnpm profiles                       # TUI：方向键选 profile → 选动作 → 跑
pnpm profiles examples-domains      # 直接 dev：gen + 起壳 :4020
pnpm profiles examples-all --dry-run

# 3. 还原空壳（跑完具名 profile 后、提交前必做）
pnpm profiles --reset               # = gen --profile empty
git checkout -- pnpm-lock.yaml      # gen 的安装副作用可能改了 lockfile
```

动作语义（脚本只做参数转发，执行体是 innate-fe-cli）：

| 动作        | 等价命令                             | 用途                     |
| ----------- | ------------------------------------ | ------------------------ |
| dev（缺省） | `innate-fe-cli dev --profile <name>` | gen + 起壳 :4020         |
| dry-run     | `dev --profile <name> --dry-run`     | 只打印计划               |
| gen         | `gen --profile <name>`               | 只写接缝与打包面         |
| prepare     | `prepare --profile <name>`           | 构建同源静态 iframe 产物 |

**完成标准**：选中的 profile `--list` 无 ⚠ 源缺失警告 · `localhost:4020` 可访问且侧栏出现入口 ·
收尾 `--reset` + lockfile 还原后工作树干净。

---

### 10. `fe-merge` —— 收口（merge）

**做什么**：feature 分支 → PR → 合并回 main。**手动执行**（原 post-commit hook 已于 2026-11-15 移除）。

```bash
# 1. 确认前置：工作树干净 · 非 main · 已全部推送（auto-merge.mjs 自检，不满足直接拒）

# 2. 跑收口
pnpm task:merge                          # 同款入口（= 下面的完整模式）
bun scripts/auto-merge.mjs               # 完整：ci:check → PR → 等 CI → 合并 → 同步 main
bun scripts/auto-merge.mjs --dry-run     # 只看将要做什么
bun scripts/auto-merge.mjs --skip-check  # 跳过本地门禁（交给 PR 的 CI）
bun scripts/auto-merge.mjs --now         # 不等 CI：检查已绿就合，没绿就不动

# 3. 收口后核对
git log --oneline origin/main -3
git status --short
gh pr list --state merged --limit 3
```

流程：**门禁 → 建 / 复用 PR → 自己轮询等 CI 全绿 → `gh pr merge --squash` →
快进本地 `main` → 删本地分支**。各步失败即停并报原因。

脚本还兜住三种「看起来会失败」的情况：已有合并 PR 后又有新提交、squash 后历史分叉、
`main` 被另一 worktree 占用。

---

## 四、三条典型链路

| 你想做的事                        | 走法                                                                                                                                                                    |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **新电脑，从零跑起来**            | `fe-bootstrap`（doctor → setup）→ `fe-starter`（init 建插件）→ `fe-plan`（多页则拆）→ `fe-page`（逐页）→ `fe-verify` → `fe-merge`                                       |
| **给订单系统加退款和批量导出**    | `fe-overview` 判定「多页」→ `fe-plan` 出 Page Plan → `fe-page` 逐行消费（**每页只做轻量验收**）并回写 ☑ → **整批所有行 ☑ 后**才跑一次 `fe-verify`（含「所有行都是 ☑」） |
| **加一个 `@innate/ui` primitive** | `fe-ui`（ui:add → export → demo 登记）→ `fe-verify`（框架仓 + examples 仓各自门禁）                                                                                     |
| **起壳看某个组合的效果**          | `fe-profiles`（`--list` → 选 profile → dev → 收尾 `--reset`）                                                                                                           |

---

## 五、两条使用约定

### 改完 `skills/` 必须跑的四步

```bash
bun skills-scripts/skills-validate.mjs   # 校验（9 类检查）
bun test skills-scripts/                  # 单测
pnpm skills:install                       # 同步安装副本
diff -r skills .agents/skills --exclude="skill-system"   # 确认副本与源一致
```

`skills/` 是唯一事实源，`.agents/skills/` 是安装副本 —— 不同步就会漂移。

### 触发策略只有一个事实源

`skills/skill-system/registry.md` 的**「触发」列**是唯一事实源，校验器会断言它与各
`SKILL.md` 的 `disable-model-invocation` 一致 —— 改 frontmatter 忘了改 registry，门禁当场报错。

当前只有两个「自动」：`fe-overview`（每条任务的约束基座）与 `fe-bootstrap`（零上下文入口）；
其余执行技能保持手动调用或由 `fe-overview` 委派。

---

## 六、相关

- [`harness-proposal.md`](./harness-proposal.md) —— Agent Harness 视角的重构方案（Phase 0–3 落地路径）
- [`../../skills/skill-system/registry.md`](../../skills/skill-system/registry.md) —— 技能清单与触发策略（事实源）
- [`../../skills/skill-system/skill-routing.md`](../../skills/skill-system/skill-routing.md) —— 路由表与流程图（事实源）
- [`../skill-review.md`](../skill-review.md) —— SKILL 静态评审
- [`../skill-test-plan.md`](../skill-test-plan.md) —— SKILL 运行时测试计划（§4.5 是 Page Plan 专项）
