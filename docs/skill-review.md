# SKILL 评审：模板项目 + SKILL + 基础仓，能否同时喂饱小白与开发者

> 评审对象：框架仓 `innate-fe`（基础仓）· 示例仓 `innate-fe-examples`（模板项目）· `skills/`（8 份 SKILL）
> 评审日期：2026-11-28　　评审方式：逐份读 SKILL.md + grep 实测引用面 + 跑 `skills:validate` + 对照两个受众目标
> 本文只做评估与建议，**不含修改**。配套的验证方案见 [`skill-test-plan.md`](./skill-test-plan.md)。

---

## 0. 结论

**能喂饱开发者，喂不饱小白；机制方向对，但当前 SKILL 体系与 CLI 已经脱节。**

| 受众                               | 判定                   | 依据                                                                                                                                                                                   |
| ---------------------------------- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 开发者（懂前端、要长期维护）       | **达标（8/10）**       | 场景 spec + catalog demo + 参考实现三层把「页面怎么写」固化成了契约；13 个示例各自回答一个具体问题；事实源纪律让文档不会腐烂                                                           |
| 小白（不熟前端、只想把东西做出来） | **不达标（4/10）**     | 8 份技能的必填输入全是前端概念（轨道 / profile / 模板 id）；**没有任何一份技能对应「装环境 / 体检 / 建项目」**；CLI 已经补上的 `doctor / setup / init / release` 在 SKILL 侧完全没登记 |
| 长期可维护                         | **有条件达标（6/10）** | 事实源纪律、装副本、自动校验、演进日志四件套方向正确；但校验存在两个盲区，且有 3 处已发生的漂移                                                                                        |

**最该先修的三件事**（按性价比排序）：

1. **把 CLI 的「零到一」四命令写进 SKILL** —— 能力已经有了，SKILL 没跟上，是纯粹的断层（30 分钟工作量）。
2. **补一份「零上下文入口」技能** —— 让「我只想装好环境 / 建个项目」这类零上下文请求能被自动触发（1～2 小时）。
3. **把校验盲区补上** —— `examples/` 路径与 CLI 子命令名目前完全不校验，这正是下面 §4 里三条已发生漂移能长期存活的原因（半天）。

---

## 1. 被评审的对象

### 1.1 三层各自的职责

| 层       | 位置                        | 职责                                                | 状态                        |
| -------- | --------------------------- | --------------------------------------------------- | --------------------------- |
| 基础仓   | 框架仓 `innate-fe`          | 壳（导航/路由/主题）、10 个 `@innate/*` 共享包、CLI | 成熟                        |
| 模板项目 | 示例仓 `innate-fe-examples` | 13 个示例源码 + `plugins.registry.yaml`             | 成熟（7 domain + 6 iframe） |
| SKILL    | 框架仓 `skills/`（8 份）    | 写给 agent 的施工说明书                             | **落后于前两层**            |

### 1.2 八份 SKILL 的分工

| 技能            | 层       | 回答什么                   | 自动触发 |
| --------------- | -------- | -------------------------- | -------- |
| `fe-overview`   | overview | 所有前端任务的通用约束基座 | ✅       |
| `fe-starter`    | starter  | 从零接入一个插件           | ❌       |
| `fe-feature`    | feature  | 在已有插件里做功能         | ❌       |
| `fe-ui`         | common   | `@innate/ui` 原语治理      | ❌       |
| `fe-verify`     | common   | 统一验证闭环               | ❌       |
| `fe-merge`      | merge    | 收口：分支 → PR → 合并     | ❌       |
| `innate-fe-cli` | cli      | 选包 / 接缝 / 私有源       | ❌       |
| `fe-profiles`   | cli      | 启动组合                   | ✅       |

三阶段模型：`init(fe-starter) → impl(fe-feature) → refine(fe-verify)`，共享约束集中在 `fe-overview`。

### 1.3 值得肯定的三处设计

这三处是「长期可维护」的真正来源，建议保留并推广：

1. **事实源纪律**（`fe-overview` §7）：技能只链接、不复制 canonical 内容。避免了「文档抄一份，抄的那份必然腐烂」这个最常见的失败模式。
2. **装副本是生成物**：`skills/` 是唯一事实源，`.agents/skills/` 由 `pnpm skills:install` 生成。改错安装副本，下次安装就被覆盖——把「两份真相」的经典事故消掉了。
3. **场景 spec 作为契约**：`packages/scene-specs/` 的「标准组件树 / 审计与状态 / 验收清单」三节结构，让「不同的人做同一类页面」产出结构一致。这是本仓最值钱的一块资产。

---

## 2. 对两个受众目标的达标判定

### 2.1 小白（不熟前端）

| 目标                            | 现状                                                                                | 判定              |
| ------------------------------- | ----------------------------------------------------------------------------------- | ----------------- |
| 一键装好前端开发环境            | CLI 有 `doctor / setup`（幂等七步），文档在 UC11 —— 但 **SKILL 里查不到这四个命令** | ❌ 断层           |
| 按模板开发                      | `fe-starter` 有模板项目表（7 个），但表本身 Markdown 破损，且只覆盖 7/13 个示例     | ⚠️ 部分           |
| 完全按 SKILL 开发新项目         | `fe-starter` 的三阶段流程存在且相当完整                                             | ✅                |
| 单独做一个系统 / 与别的系统合并 | 四条路写在 UC6，**但 SKILL 侧没有对应入口**                                         | ⚠️ 文档有、技能无 |

**判定：不达标。** 核心问题不是「不会做」，而是**「做对的入口没写进说明书」**：

- 小白的第一句话通常是「帮我把这台机器弄好」或「帮我新建个项目」——**这类请求零前端上下文**。
- 现有 8 份技能里，`fe-overview` 的必填输入写的是「无（约束基座）」，其余 7 份的必填输入全是前端概念：轨道、profile、模板 id、页面路由。
- 结果：agent 按现有 SKILL **没有一条自然路径**会走到 `doctor` / `setup` / `init`。
- 更糟的是，`doctor / setup / init / release` 是**本轮刚加进 CLI 的四个命令**（框架仓 `src/commands/`），能力已上线、文档已写（UC11）、但**技能完全没跟上**。这是典型的「后端先行、前台断层」。

### 2.2 开发者（懂前端、要长期维护）

| 目标                       | 现状                                                                                                                                | 判定                    |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| 按领域（场景）划分页面开发 | `packages/scene-specs/` 7 个 ToB 场景 spec + `scenes.md` 映射表 + `admin-tanstack` catalog demo + `order-admin` CRUD 链路，四层齐备 | ✅ 达标                 |
| 大量可参考的例子           | 架构文档有 13 个（每个标注「回答的问题」）；**但 SKILL 只引用了 7 个，6 个 0 引用**                                                 | ⚠️ 文档达标、技能有缺口 |
| 用 SKILL 直接开发          | 三阶段模型 + 路由表 + 完成标准，可执行性良好                                                                                        | ✅ 达标                 |

**判定：达标。** 「按领域划分」这件事在本仓不是口号，有四层实物支撑：

```text
场景 spec（packages/scene-specs/，7 个 ToB 场景）
  → 标准组件树 / 审计与状态 / 验收清单
catalog demo（examples/admin-tanstack/src/components/scenes/）
  → 每个场景一份能跑的组合演示
参考实现（examples/order-admin/）
  → 列表→new→详情→edit 四页链路 + service 分层 + 批量三段惯例
查表（skills/fe-feature/references/scenes.md）
  → 场景 → 组件类别映射
```

这套东西对开发者是**可直接消费**的：判断「这是哪类页面」降级成查表问题，页面结构不再靠个人发挥。

---

## 3. 长期可维护性评估

### 3.1 会撑住的（机制正确）

| 机制                            | 为什么能撑住                                   |
| ------------------------------- | ---------------------------------------------- |
| 事实源纪律（只链接不复制）      | 事实源变了技能不会过期，从根上消灭「文档腐烂」 |
| 装副本 = 生成物                 | 杜绝两份真相                                   |
| `skills:validate` 进 `ci:check` | 漂移有门禁拦，不是靠自觉                       |
| 演进日志（历史条目不改）        | 能追溯「为什么变成这样」，避免反复推翻         |
| 场景 spec 三节结构              | 把「页面质量」从个人水平变成仓库契约           |

### 3.2 会在两年内出问题的（机制缺口）

| 风险                      | 触发条件                                   | 后果                                                                         |
| ------------------------- | ------------------------------------------ | ---------------------------------------------------------------------------- |
| **CLI 能力与 SKILL 脱节** | CLI 加了新命令但没同步技能                 | agent 不知道新能力存在——**已经发生**（§4 P0-1）                              |
| **校验盲区**              | 技能里写错 `examples/` 路径或 CLI 子命令名 | 漂移长期存活，agent 照着错路径执行——**已经发生**（§4 P1-1、P1-3）            |
| **受众缺口**              | 非前端用户开始用这套工具                   | 「一键装环境」这个最大卖点，在 agent 侧根本触达不到——**已经发生**（§4 P0-2） |
| 模板表与示例仓脱节        | 新增示例但没进模板表                       | 新示例对 agent 不可见——**已经发生**（§4 P1-1）                               |

**共同点：这四条不是「将来可能」，而是「现在就已经在发生」。** 这本身是最重要的结论：
**机制设计是对的，但机制没有覆盖到最新的能力增量和小白入口这两个真实增长点。**

---

## 4. 发现的问题（按严重度）

每条都附可复现的证据。

### P0-1 · CLI 的四个新命令在任何 SKILL 里都查不到

**现象**：`doctor / setup / init / release` 已实现（框架仓 `src/commands/doctor.ts`、`setup.ts`、`scaffold.ts`、`release.ts`），文档在 `docs/use-cases/11-one-command-setup.md`，但 SKILL 的命令路由表里没有它们。

**证据**：

```bash
$ grep -rn "doctor\|setup\|release\|innate-fe-cli init" skills/
skills/innate-fe-cli/SKILL.md:59:| 私有源（本地 Verdaccio）  | `registry setup/start/stop/status/publish/migrate/init` |
```

唯一命中的 `setup` 是 `registry setup`（私有源子命令），与 `setup`（一键装环境）无关。`skills/innate-fe-cli/SKILL.md` §2 路由表共 15 行，**没有 `doctor` / `setup` / `init` / `release` 任何一行**。`skills/fe-starter/SKILL.md` step 7 也只写「scan / gen / dev / prepare」。

**影响**：**这是本次评审最严重的缺口。**「一键装好前端开发环境」是用户明确要求的核心卖点，但 agent 按 SKILL 走不到这条路。能力有了、说明书没有，等于没有。

**建议**：在 `innate-fe-cli/SKILL.md` §2 路由表顶部补四行，并新增一节「零到一：体检 → 装环境 → 建项目 → 发布」；`fe-overview` §4 补一句指向。

---

### P0-2 · 没有任何一份技能服务「零上下文」请求

**现象**：8 份技能全部面向「已经在做前端任务」的 agent。技能触发词是「新建 domain」「新增页面」「提交前检查」——**没有一个覆盖「装环境」「体检」「新建项目」「发布」**。

**证据**：逐份读 `skills/*/SKILL.md` 的 frontmatter 与「必填输入」段落，无一例外。

**影响**：小白的第一句请求（「帮我把这台电脑弄好」「帮我新建个项目」）在现有体系里**没有任何技能接得住**。这直接决定「同时满足小白」这个目标能否成立。

**建议**（二选一）：

- **方案 A（推荐）**：新增 `fe-bootstrap` 技能，零必填输入，只做一件事——识别用户处于「零到一」阶段时，引导走 `doctor → setup → init → dev → release`，并说明每步在做什么、失败了怎么办。体量小、边界清晰。
- **方案 B**：在 `fe-overview` 增加一节「零到一路径」，把四个命令纳入路由表，并在 frontmatter 的 description 里补上「装环境 / 体检 / 新建项目 / 发布」等触发词。

A 的边界更干净（不污染通用基座），B 的改动更小。**建议 A + 在 fe-overview 的路由表里指一行。**

---

### P1-1 · 6 个示例在全部 SKILL 中被引用 0 次

**现象**：示例仓有 13 个示例，SKILL 只引用了 7 个。

**证据**：

```bash
$ for id in <13 个 id>; do grep -ro "$id" skills/ | wc -l; done
0  innate-site        0  kids-playground-ui   0  making
0  skel-lean-ui       0  sqlite-admin         0  wandesk-ui
1  project-management  3  awesome   4  edu-notes
8  admin-nextjs      13  web-showcase   20  order-admin   22  admin-tanstack
```

**影响**：

- `making`（3.1k 行，多视图业务密度）与 `sqlite-admin`（domain 自带后端）都是**高质量 domain 参考实现**，但 agent 按 SKILL 找不到它们。
- 架构文档里 13 个示例都有「回答的问题」，但那份文档不在 agent 的执行路径上——**SKILL 与文档各说各的**。
- 「有很多例子可以参考」这个目标，目前只在文档层成立，在 SKILL 层打了折。

**建议**：把 `fe-starter` 的「模板项目表」升级为「模板与参考实现表」——分成「可作起手模板」（7 个）与「可作参考实现」（其余 6 个），每条注明「回答什么问题」，与架构文档的卡片文案保持同源。

---

### P1-2 · `fe-starter` 的模板项目表 Markdown 结构破损

**现象**：表格中间夹了一段裸段落，导致后 3 行脱离表头。

**证据**（`skills/fe-starter/SKILL.md`）：

```text
45: | `edu-notes`      | 纸感手绘模板（@innate/ink + edu 主题） | 教育 / 手账质感类 |
46: |                  |                                        |                   |
47: `edu-notes` 额外注意（ink 消费契约）：……      ← 裸段落，表格在此断开
48: | `project-management` | 项目管理模板（project/issue/user 三实体 + 关系） | 多实体关联、成员权限类 |
49: | `awesome` | 最小 domain 骨架 | 最简接入、从零搭 |
50: | `web-showcase` | 组件目录 + iframe 静态站 | 组件展示，非业务模板 |
```

第 47 行不是表格行，Markdown 会在此结束第一个表；48–50 行变成一个**无表头的表**，列含义丢失。

**影响**：引用这三行时容易误读列对应关系；`edu-notes` 的 ink 消费契约（Tailwind 入口、`@source` 扫描、`decor` prop）是一条**硬约束**，埋在破损表格中间更容易被略过。

**建议**：把第 47 行移到表格下方作为独立小节（如「### `edu-notes` 额外注意」），表格补齐对齐。

---

### P1-3 · 校验存在两个盲区，正好是上面几条漂移能存活的原因

**现象**：`skills-validate.mjs` 查路径、查 `pnpm run` 别名、查索引文件是否提到全部技能——但**不查 `examples/` 路径，也不查 CLI 子命令名**。

**证据**（`skills-scripts/skills-validate.mjs`）：

```js
// examples/ 是另一个仓，只标记不检查（CI 里没有该检出）。
if (value === "examples" || value.startsWith("examples/")) {
  return { value, external: true } // ← checkPathReferences 直接 continue
}

// COMMAND_PREFIXES 里没有 innate-fe-cli
const COMMAND_PREFIXES = [
  "pnpm",
  "bun",
  "npm",
  "npx",
  "bunx",
  "node",
  "git",
  "gh",
  "bash",
  "sh",
  "powershell",
  "cd",
  "set",
  "test",
  "curl",
  "oxfmt",
  "oxlint",
  "prettier",
  "tsc",
  "vite",
  "next",
  "vitest",
]
// ↑ `innate-fe-cli gen` 不匹配任何前缀 → toRepoPath 返回 null → 不检查
```

**影响**：

- 技能里写错的 `examples/<id>` 路径**不会被拦下** → P1-1 的 6 个 0 引用示例因此长期无人察觉。
- 技能里写错的 **CLI 子命令名**（如 `innate-fe-cli genrate`）**不会被拦下** → P0-1 的命令缺失因此长期无人察觉。
- 当前 `bun skills-scripts/skills-validate.mjs` 输出 `Validated 8 skill(s): OK`，**但上面 4 个问题全部存在**——绿灯并不代表没漂移。

**建议**：

1. CLI 子命令名校验：把 `innate-fe-cli` 的子命令集从 `innate-fe-cli/README.md` 的「子命令」表抽成机器可读清单，校验技能里出现的每个 `innate-fe-cli <sub>` 是否在表内。
2. `examples/` 路径校验：在 CI 有 examples 检出时启用（现在 `pnpm ci:check` 会自动克隆 examples 仓，条件是具备的）；检不出时降级为 warning。
3. `skills:validate` 的输出语义要更严格——目前 `OK` 容易被读成「一切正常」。

---

### P2-1 · 路由表与技能 frontmatter 不一致

**现象**：`skill-routing.md` 写「**`fe-overview` 是唯一允许模型自动触发的技能**（无 `disable-model-invocation`）」，但 `fe-profiles` 同样没有该字段。

**证据**：

```bash
$ for f in skills/*/SKILL.md; do echo "$f $(grep -c 'disable-model-invocation: true' $f)"; done
fe-overview/SKILL.md   0     fe-profiles/SKILL.md   0
fe-starter/SKILL.md    1     其余 5 份             1
```

**影响**：要么是 `fe-profiles` 漏加字段（那路由表的「唯一」是对的、技能是错的），要么是路由表过时。两种解释都指向**同一个治理动作缺失**：触发策略没有单一事实源。

**建议**：把「哪些技能可自动触发」做成 `skills/skill-system/` 下的一张小表，`skills:validate` 断言 frontmatter 与该表一致；路由表只链接该表，不复制。

---

### P2-2 · 文档索引缺 UC10 / UC11

**现象**：`docs/use-cases/` 实际有 11 篇，`docs/index.md` 只登记到 UC9。

**影响**：UC11 正是「一条龙：体检 → 装环境 → 建项目 → 启动 → 发布」——**本次两个受众版本介绍的核心引用源**，在索引里查不到。

**建议**：`docs/index.md` 补 UC10 / UC11 两行，并登记本次新增的三份文档。

---

### P2-3 · 「单独 / 合并」这条主线只存在于 use-case 文档

**现象**：UC6 明确写了「仓内/仓外 × 独立/集成」四条路，但 SKILL 侧没有对应描述。`fe-starter` 的「动手前必须确认」三项里，只有「轨道」没有「落点」。

**影响**：这是用户明确要求的第 3 点（可单独一个系统，也可与不同系统合并）。文档已经讲清，SKILL 没有承接——agent 在建插件时不会主动提示「这个也可以做成独立系统」。

**建议**：`fe-starter` 的「动手前必须确认」增加第 4 项「落点：独立运行 | 并入工作台」，并在 `fe-overview` §1 轨道判定表里补一列。

---

## 4b. Phase 1 实做时追加的两条发现

> 这两条是 2026-11-28 拆 `fe-plan` / `fe-page` 时**实做中撞出来的**，不在原 7 条之列，
> 但都属于同一类问题：**技能指向的路径可能早就失效了，而没有任何机制会告诉你**。

### P1-4 · 场景实现的路径全仓漂移：`*scene-view.tsx` 已经不存在

**现象**：技能与 canonical doc 都在让 agent「对照 `examples/admin-tanstack/src/components/scenes/<id>-scene-view.tsx`」，但**整个 examples 仓已经没有任何 `*-scene-view.tsx` 文件**。

**证据**：

```bash
$ find innate-fe-examples/examples -name "*-scene-view.tsx"     # 无输出
$ ls innate-fe-examples/examples/admin-tanstack/src/components/scenes/
scene-atlas-view.tsx                                            # 只有这一个，是 catalog 总览
$ ls innate-fe-examples/examples/admin-tanstack/src/pages/
approval-review  record-detail  reporting-wizard  workspace-list
integration-health  policy-settings  specific/dashboard          # 7 个场景在这里
```

场景的**权威视图**其实在框架仓：`packages/scene-catalog/src/scene-views/<id>-scene-view.tsx`
（dashboard 在同目录 `dashboard/`）；**应用侧页面实现**在 `examples/admin-tanstack/src/pages/<scene>/page.tsx`。

**影响**：`fe-page` 的 step 1.5「对照 admin-tanstack 同场景实现」指向了一个**匹配不到任何文件**的 glob——
agent 照着做会找不到对照物，只能自己发挥，也就是 ToB 硬门禁最关键的那一步落空。
`packages/scene-specs/` 下的 7 份 spec × 3 语言同样指向 `domains/admin-tanstack/.../<id>-scene-view.tsx`，
与实际结构不符（**这部分本轮未改**，见下）。

**已做**：`fe-plan` / `fe-page` / `references/{scenes,usage}.md` 的 7 处引用全部改成真实路径
（权威视图 + 页面落地参考两份）；校验器新增「通配路径无匹配」断言，这类 glob 漂移以后会被拦下。

**已做（后续一轮补上）**：`packages/scene-specs/*-scene-spec.md` 与 `en/` `zh/` 副本里的
「参考实现」指针也已修——**先查证哪个是本意再改**，结论是「打包面 `domains/` 里根本没有逐场景视图，
权威实现一直在 `packages/scene-catalog/src/scene-views/`」：examples 仓 `7fdffed`
（"场景视图下沉 @innate/scene-catalog 共享"）删掉了那份副本，spec 却还指着老地方。
改动面 23 个文件，按事实源重写为「两个 app 的页面落地路径 + 一行权威实现」：

| 旧（死指针）                                                       | 新（真实存在）                                               |
| ------------------------------------------------------------------ | ------------------------------------------------------------ |
| `domains/admin-tanstack/src/components/scenes/<id>-scene-view.tsx` | `packages/scene-catalog/src/scene-views/<id>-scene-view.tsx` |
| `apps/admin-nextjs/src/app/dashboard/<scene>/page.tsx`             | `examples/admin-nextjs/src/app/<scene>/page.tsx`             |

顺带修掉两处同源漂移：spec frontmatter 的 `demo_route_admin_nextjs` 7 个值都还带过期的
`/dashboard/` 前缀（路由早已不加前缀，见 `scene-components.json` 的 `route` 字段）；
`packages/scene-specs/README.md` 说 admin-tanstack 的 dashboard 副本「out of sync」——
实际是**早已被删**，副本根本不存在。

**为什么这类漂移能活这么久**：校验器只扫 `skills/`。现在 `packages/scene-specs/**/*.md`
也纳入路径校验（仓内路径 + 相对链接 + examples 路径），并新增「打包面死指针」断言——
`domains/` / `apps/` 下的**文件级**指针必须真实存在（源码在 examples 仓，打包面里没有源码）。
`packages/scene-catalog/src/scene-spec-contents.ts` 是内嵌 spec 正文的**生成文件**，
改完 spec 必须跑 `pnpm --filter @innate/scene-catalog generate:specs` + `oxfmt`，否则运行时仍是旧路径。

### P1-5 · 技能之间的相对链接完全不校验

**现象**：技能的交叉引用（`../fe-page/references/scenes.md`、`./skill-system/skill-routing.md`）
不在 `skills-validate.mjs` 的任何一项检查里——路径校验只看 `docs/` `packages/` `scripts/` 等**仓内前缀**，
`./` 与 `../` 开头的相对链接直接被跳过。

**证据**：重命名 `fe-feature` → `fe-page` 之前补上这项检查，**当场抓出一条已存在的断链**：

```
skills/fe-overview/SKILL.md: 相对链接目标不存在: ./skill-system/skill-routing.md
```

（`fe-overview/SKILL.md` 在 `skills/fe-overview/` 下，`./skill-system/` 指向的是
`skills/fe-overview/skill-system/`，不存在；应为 `../skill-system/`。）

**影响**：技能改名 / 移目录时，几十处交叉引用会**静默断链**——文字仍在，但点不开，
agent 照着链接找文件会扑空。这正是「长期可维护」最容易被忽略的一环。

**已做**：校验器新增「相对链接」断言；上述断链已修。

---

## 5. 建议的修改清单

按「性价比 × 严重度」排序。前 3 项建议本轮就做，后 3 项排进下一轮。

| #   | 改哪里                                                 | 改什么                                                                       | 为什么          | 工作量 | 验收方式                                           | 状态          |
| --- | ------------------------------------------------------ | ---------------------------------------------------------------------------- | --------------- | ------ | -------------------------------------------------- | ------------- |
| 1   | `skills/innate-fe-cli/SKILL.md`                        | §2 路由表补 `doctor` / `setup` / `init` / `release` 四行；新增「零到一」小节 | P0-1 断层       | 30 min | `grep "doctor" skills/` 命中；按该表可跑通四条命令 | ✅ 2026-11-28 |
| 2   | 新增 `skills/fe-bootstrap/SKILL.md`                    | 零必填输入的零上下文入口技能                                                 | P0-2 小白入口   | 1–2 h  | 新会话里说「帮我装好环境」，agent 能定位到该技能   | ✅ 2026-11-28 |
| 3   | `skills/fe-starter/SKILL.md`                           | 修复模板表断裂（47 行移出表格）                                              | P1-2 渲染破损   | 10 min | Markdown 渲染后 7 行同表                           | ✅ 2026-11-28 |
| 4   | `skills/fe-starter/SKILL.md`                           | 模板表升级为「模板 + 参考实现」两段，覆盖 13 个示例                          | P1-1 引用面     | 1 h    | 13 个示例 id 在 `skills/` 中均可 grep 到           | ✅ 2026-11-28 |
| 5   | `skills-scripts/skills-validate.mjs`                   | 增 CLI 子命令名校验 + `examples/` 路径校验（检不出时降 warning）             | P1-3 盲区       | 半天   | 故意写错子命令名能被抓到                           | ✅ 2026-11-28 |
| 6   | `skills/skill-system/skill-routing.md` + `registry.md` | 补 UC10/UC11 索引；触发策略改为单一事实源表                                  | P2-1 / P2-2     | 40 min | `pnpm skills:validate` 断言 frontmatter 与表一致   | ✅ 2026-11-28 |
| 7   | `skills/fe-starter/SKILL.md`                           | 「动手前必须确认」增加「落点：独立或并入」                                   | P2-3 主线未承接 | 20 min | 新建插件时必问落点                                 | ✅ 2026-11-28 |
| 8   | `docs/index.md`                                        | 补 UC10 / UC11 + 本次三份新文档                                              | P2-2 索引漂移   | 10 min | 索引里能点到所有 use-case                          | ✅ 2026-11-28 |

> **2026-11-28：8 项已全部落地**（分支 `feat/skills-phase0`）。除第 5 项的 `examples/` 路径校验外，
> 其余均为一次性修补；第 5 项是唯一能防止同类问题复发的一条，因此额外补了**触发策略**断言
> （registry「触发」列 ↔ frontmatter），并把演进日志按「旧条目不改」豁免出路径校验。
> 负向测试：故意写错 CLI 子命令名 / examples 路径 / 触发策略各一处，三项断言均报错。

---

## 6. 与测试计划的关系

本评审是**静态评估**：读文档、grep 引用面、跑校验脚本。它能发现「说明书漏写了」「文档互相矛盾」，但**不能证明 agent 拿着这套 SKILL 真能做出东西**。

后者需要实际执行。验证方案见 [`skill-test-plan.md`](./skill-test-plan.md)：
用 `order-admin` 作为被测 domain 项目，构造一组「零上下文 / 少上下文 / 满上下文」三类真实请求，检验上面每条结论在实跑中是否成立。

**评审结论与测试计划的分工**：本文件回答「设计上有没有问题」，测试计划回答「实跑时会不会出问题」。两者结论不一致时，以实跑为准。

---

## 附：证据索引

| 结论                   | 证据来源                                                                                                                                                         |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CLI 四命令不在 SKILL   | `grep -rn "doctor\|setup\|release" skills/` 仅命中 `registry setup`                                                                                              |
| 无零上下文技能         | 逐份读 `skills/*/SKILL.md` 的 frontmatter + 必填输入                                                                                                             |
| 6 个示例 0 引用        | `grep -ro "<id>" skills/ \| wc -l` 逐个统计                                                                                                                      |
| 模板表破损             | `skills/fe-starter/SKILL.md:45-50`                                                                                                                               |
| 校验盲区               | `skills-scripts/skills-validate.mjs:137-139`（examples external）、`:42-65`（COMMAND_PREFIXES 无 innate-fe-cli）                                                 |
| 触发策略不一致         | `for f in skills/*/SKILL.md; do grep -c disable-model-invocation $f; done`；`skill-routing.md` 触发策略段                                                        |
| 校验当前绿灯但缺口存在 | `bun skills-scripts/skills-validate.mjs` → `Validated 8 skill(s): OK`                                                                                            |
| 索引缺 UC10/UC11       | `docs/index.md` 索引表 vs `ls docs/use-cases/`                                                                                                                   |
| 场景三层实物           | `packages/scene-specs/`（7 spec）、`examples/admin-tanstack/src/components/scenes/`、`examples/order-admin/src/pages/`、`skills/fe-feature/references/scenes.md` |
