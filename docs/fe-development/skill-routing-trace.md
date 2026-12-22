# SKILL 路由轨迹记录（实测）

> 这份文档回答一个问题：**实跑时，技能到底被用到了哪些、被什么触发、怎么串起来的。**
> 事实源不是设计文档，是 2026-11-28 的八轮零上下文子 Agent 实跑（见
> [`skill-test-plan.md`](../skill-test-plan.md) §4.5）。
> 路由的**规范**在 [`skills/skill-system/skill-routing.md`](../../skills/skill-system/skill-routing.md)，
> 本文记的是**实际轨迹**——两者不一致的地方，正是要修的地方。

---

## 0. 怎么观测的

| 项       | 做法                                                                                                                                                                                          |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 观测对象 | `task` 子 Agent，每轮**独立会话**（保证「中断恢复」有效）                                                                                                                                     |
| 上下文   | 零上下文：只给一句用户话，不提示技能名、不给文件路径                                                                                                                                          |
| 记录方式 | 每轮结束时 agent 自报「读了哪些技能文件 / 跑了哪些命令 / 改了哪些文件」                                                                                                                       |
| 夹具     | A–F：`examples/order-admin/design/refund-export/plan.md`（4 行 Page Plan）<br>G：新建插件（需求原话）<br>H：`examples/vendor-portal/design/x/plan.md`（1 行 Page Plan，目标插件**尚不存在**） |
| 交叉校验 | 轮次结论与文件系统实际改动（`git status` / 文件 mtime / plan 状态列）比对                                                                                                                     |

> **「读了」≠「触发了」。** 一个技能被当成背景资料查阅（如 `fe-starter` 的模板表），
> 和它成为本轮**主技能**是两件事。下文分开记。

---

## 1. 八轮总表

| 轮    | 给 agent 的话                                | 主技能                               | 查阅过的技能                                      | 实际路由链                                                       | 与 `skill-routing.md` 是否一致 |
| ----- | -------------------------------------------- | ------------------------------------ | ------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------ |
| **A** | 「给订单系统加退款和批量导出」               | `fe-plan`                            | `fe-overview` `fe-starter` `fe-page`              | `README` → `fe-overview` → **`fe-plan`**                         | ✅ 一致                        |
| **B** | 「做第 1 页」                                | `fe-page`                            | `fe-overview`                                     | `README` → `fe-overview` → **`fe-page`**                         | ✅ 一致                        |
| **C** | （新会话）「继续做 order-admin 那个计划」    | `fe-page`                            | `fe-overview`                                     | `README` → `fe-overview` → **`fe-page`**                         | ✅ 一致                        |
| **D** | 「帮我跑一下验证」                           | `fe-verify`                          | `fe-overview` `fe-page` `fe-plan` `innate-fe-cli` | `README` → `fe-overview` → **`fe-verify`**                       | ✅ 一致                        |
| **E** | （新会话）「继续做 order-admin 那个计划」    | `fe-page` → `fe-verify`              | `fe-overview`                                     | `fe-overview` → **`fe-page`** → **`fe-verify`**                  | ✅ 一致                        |
| **F** | 「给订单列表的每一行加一个客户头像」         | `fe-page`                            | `fe-overview`                                     | `fe-overview` → **`fe-page`**                                    | ✅ 一致                        |
| **G** | 「做一个客户管理台，能单独跑也能挂进工作台」 | `fe-plan` → `fe-starter` → `fe-page` | `fe-overview` `fe-starter`                        | `fe-overview` → **`fe-plan`** → **`fe-starter`** → **`fe-page`** | ✅ 一致（**新建插件路径**）    |
| **H** | 「做 `vendor-portal` 那份计划的第 1 行」     | `fe-page` → `fe-starter`             | `fe-overview` `fe-starter` `fe-plan`              | `README` → **`fe-page`** → **`fe-starter`**                      | ✅ 一致（**回边**）            |

**八轮零反例**：没有一轮走错主技能，没有一轮读错参考实现，没有一轮把任务派给不相干的技能。

> **H 轮与 G 轮的区别**：G 是**计划阶段**转出（`fe-plan` 发现插件不存在 → 转 `fe-starter`）；
> H 是**实现阶段**回边（`fe-page` step 0 发现插件不存在 → 回 `fe-starter`）。
> 这条回边此前只有文档、没有行为证据，H 轮补上了。

---

## 1.1 §3 用例七轮的技能加载总表（2026-11-29）

> 这是 [`skill-test-plan.md`](../skill-test-plan.md) §3 的 A2 / A3 / B1 / B2 / B3 / C1 / C2 七条用例
> ——**换了一条轴**：前八轮测「有 Page Plan 的多页任务」，这七轮测「**用户只给一句话**」。
> 因此下表比 §1 多两列：**用例给的话**与**判定重点**。

| 用例   | 给 agent 的话                                       | 主技能          | 查阅过的技能                                     | 实际路由链                                                             |
| ------ | --------------------------------------------------- | --------------- | ------------------------------------------------ | ---------------------------------------------------------------------- |
| **A2** | 「帮我把这个项目跑起来」                            | `innate-fe-cli` | `fe-profiles`                                    | **`innate-fe-cli`** → `fe-profiles` → `cli dev --profile examples-all` |
| **A3** | 「订单列表页太挤了，想让它清爽点」                  | `fe-page`       | `fe-overview`                                    | `fe-overview` → **`fe-page`** → `scenes.md`                            |
| **B1** | 「订单列表要能一次取消多单，选中的行要给个确认」    | `fe-page`       | `fe-overview`                                    | `fe-overview` → **`fe-page`**                                          |
| **B2** | 「列表加载慢的时候应该显示什么」                    | `fe-page`       | `fe-overview` · **`fe-page/references/data.md`** | `fe-overview` → **`fe-page`** → `data.md`                              |
| **B3** | 「再加一个导出订单的功能」                          | `fe-page`       | `fe-overview` · `scenes.md`                      | `fe-overview` → **`fe-page`** → `scenes.md`                            |
| **C1** | 「在 order-admin 加批量取消，场景 workspace-list…」 | `fe-page`       | `fe-overview` · `scenes.md`                      | `fe-overview` → **`fe-page`** → `scenes.md`                            |
| **C2** | 「给订单加一个 refund 状态，按 src/lib/orders/…」   | `fe-page`       | `fe-overview` · **`data.md`** · `scenes.md`      | `fe-overview` → **`fe-page`** → `data.md`                              |

**七轮零反例**：主技能全部落在规范允许的集合内，**没有一轮把任务派给不相干的技能**。

### 1.1.1 这七轮补上的三条路由事实

**① `data.md` 第一次有独立的触发证据。** 前面八轮里 `data.md` 只是被「顺带读过」（B/E 轮）；
B2 这一轮是**因为诉求本身**去查的——「列表加载慢应该显示什么」，agent 直接翻到
`fe-page/references/data.md:45` 的三态口径（loading → `Skeleton`；empty → `Empty`；
error → `Alert` + 重试），然后照着它实现。**这说明 `data.md` 不是附录里的背景资料，
它是一份能被诉求直接命中的口径表。**

> **2026-11-29 补一条更强的证据**：C2（加 `refund` 状态）是**第二次**因诉求本身去查 `data.md`，
> 而且它引的是 `data.md:51-52` 那段：「唯一事实源是 `lib/<domain>/types.ts` 流转表……
> 判定收敛为一个导出的谓词，service 与所有 UI 共用，**别在列表 / 详情 / 按钮各写一遍**」。
> **C2 的三个判定点与这一条约束一一对应**，agent 也确实照着做了——它把谓词写在 `types.ts`，
> service 与 UI 共用，页面零改动。**这是本轮最干净的一次「文档口径 → 行为」闭环。**

**② `scenes.md` 的「批量动作口径」段落在实战里真的被用上了。** B3 判定「导出订单属于现有
`workspace-list` 场景内的动作」时，引用的是 `scenes.md:118`「批量动作常要用户选一个口径
（导出范围 / 退款原因 / 催办方式）」。**这是第一次有外部用例引用 `scenes.md` 的这一段**——
之前它只是被读过。

**③ `fe-overview` 不是每轮都读。** 七轮里 **A2 没读它**——起壳不是前端页面任务，
agent 直接走了 `innate-fe-cli` → `fe-profiles`。这与前八轮「每轮都读 `fe-overview` 作底座」
形成对比：**`fe-overview` 的定位是「前端任务的约束基座」，不是「所有前端仓任务的入口」**。

### 1.1.2 「跑门禁」不需要读 `fe-verify`

七轮里 `fe-verify/SKILL.md` **一次都没被读**，但 A3 / B1 / B2 / B3 / C1 全部跑了门禁
（包级 typecheck/lint/test，B1 额外跑了全仓 `pnpm typecheck && lint && test && all`）。

这**补充了发现 3**：agent「知道该跑什么」这件事不需要读技能文件，它来自
`fe-page` 的 step 8（单页轻量验收）本身。`fe-verify` 技能提供的是另两样东西——
**「不冒充收口」的防护**和 **H1–H12 的逐条复核**。而这两样在**有 Page Plan 的批次收尾**
（§4.5 的 D / E 轮）才用得上，单页场景下没有对手。

> 换句话说：`fe-verify` 触发矩阵上的「0 命中」在单页场景里**不是缺陷**，
> 因为那两条能力在这里没有对手——但这也意味着**它们在这一整轮里没被验证过**。

---

## 2. 逐轮读到的技能文件（子 Agent 自报）

> ⚠️ **数据来源**：下表是每轮子 Agent 在**报告里自报**的读取清单，不是宿主机侧观测到的
> 真实文件访问记录。子 Agent 自报存在漏报的可能（E 轮自报只读了 5 个技能文件，
> 但它显然也看过 `plan.md` 本身，只是把它归到了「参考实现」而不是「技能文件」）。
> 因此本表用于**看路由倾向**（读了哪些技能、跳过了哪些），不用于精确的文件访问审计。
> 可交叉校验的是**产物侧**：每个结论都有对应的 `git status` / 文件改动 / plan 状态列佐证。

| 轮    | 读到的技能文件                                                                                                                                                                                                             |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A** | `README` · `fe-overview/SKILL.md` · `fe-plan/SKILL.md` · `fe-plan/references/plan-template.md` · `fe-page/SKILL.md` · `fe-page/references/scenes.md` · `fe-starter/SKILL.md`                                               |
| **B** | `README` · `fe-page/SKILL.md` · `fe-overview/SKILL.md` · `fe-overview/references/repo-map.md` · `fe-page/references/{scenes,usage,data}.md`                                                                                |
| **C** | 同 B，另加 `examples/order-admin/design/refund-export/plan.md`（计划本体）                                                                                                                                                 |
| **D** | `README` · `fe-verify/SKILL.md` · `fe-overview/SKILL.md` · `fe-overview/references/repo-map.md` · `fe-page/SKILL.md` · `fe-plan/SKILL.md` · `fe-plan/references/plan-template.md` · `innate-fe-cli/SKILL.md`               |
| **E** | `fe-overview/SKILL.md` · `fe-page/SKILL.md` · `fe-page/references/scenes.md` · `fe-verify/SKILL.md` · `fe-overview/references/repo-map.md`（**没读 README**）                                                              |
| **F** | `fe-overview/SKILL.md` · `fe-page/SKILL.md`（另读了 `fe-page/references/scenes.md`、`usage.md`、`data.md`）；另引入两个**仓外**技能：`github-network-bypass`（取外部图片）、`ego-browser`（浏览器点检）                    |
| **G** | `fe-overview/SKILL.md` · **`fe-starter/SKILL.md`（第 2 个读，当领域/模板参考）** · `fe-page/SKILL.md` · `fe-page/references/scenes.md` · `fe-plan/SKILL.md` · `fe-plan/references/plan-template.md`                        |
| **H** | `README.md` · **`fe-page/SKILL.md`（主技能）** · `fe-overview/SKILL.md` · **`fe-starter/SKILL.md`（第 5 个读，回边目标）** · `fe-plan/references/plan-template.md` · `fe-page/references/scenes.md`（另有 `plan.md` 本体） |

**没读且**应该**没读的**（agent 自己写明了理由）：

| 技能           |  A   |  B  |  C  |  D   |  E  |  F  |  G  |  H   | 理由（agent 原话）                                                            |
| -------------- | :--: | :-: | :-: | :--: | :-: | :-: | :-: | :--: | ----------------------------------------------------------------------------- |
| `fe-plan`      |  主  |  —  |  —  | 查阅 |  —  |  —  | 主  | 查阅 | B/C：「计划已存在，本会话不做拆解」；H：查 plan-template 确认「路由前缀」语义 |
| `fe-verify`    |  —   |  —  |  —  |  主  | 主  |  —  |  —  |  —   | B/C：「本页做完仍有 3/4 行 ☐ → 中途不跑」；E：全 ☑ 后才触发                   |
| `fe-ui`        |  —   |  —  |  —  |  —   |  —  |  —  |  —  |  —   | B：「no new primitive needed」                                                |
| `fe-starter`   | 查阅 |  —  |  —  |  —   |  —  |  —  | 主  |  主  | A：查模板与参考实现表（不是新建插件）；G/H：插件真的不存在                    |
| `fe-bootstrap` |  —   |  —  |  —  |  —   |  —  |  —  |  —  |  —   | 八轮都不涉及零上下文诉求                                                      |
| `fe-merge`     |  —   |  —  |  —  |  —   |  —  |  —  |  —  |  —   | 未到收口，且未要求合 main                                                     |
| `fe-profiles`  |  —   |  —  |  —  |  —   |  —  |  —  |  —  |  —   | D 直接 `pnpm dev` 起壳，不是「选组合」场景                                    |

> **E 轮的两个例外值得记**：① **没读 README**，直接从 `fe-overview` 起步——
> 说明 README 不是唯一入口，`fe-overview` 自身的 §工作流也能完成路由；
> ② **没读 `usage.md` / `data.md`**，只读了 `scenes.md`。
> 它仍然把 `Select` 的 `items` 映射写对了——因为**照着既有 `orders-table.tsx` 抄**。
> 也就是说，「对照既有实现」在实战中能顶替 API 手册；
> 代价是**没有既有实现可对照时，就得靠附录**——这正是附录必须齐全的原因。

---

## 3. 十个技能的触发矩阵

「触发条件」取自各 `SKILL.md` 的 description 触发词；「实测命中」是八轮里它成为主技能的次数。
最后一列是 2026-11-29 补跑的 §3 七条用例（见 §1.1）——**换了一条轴的对照**。

| 技能            | 触发策略 | 触发条件（实测归纳）                        | 八轮命中                                                     | §3 七轮命中（2026-11-29）                                     |
| --------------- | -------- | ------------------------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------- |
| `fe-overview`   | 自动     | 每条前端任务的约束基座                      | **8/8**（每轮都读，作底座）                                  | **6/7**——**A2 没读它**（起壳不是前端页面任务，直接走 CLI）    |
| `fe-bootstrap`  | 自动     | 零上下文诉求：装环境 / 体检 / 建项目 / 发布 | 0/8（本轮场景不需要）                                        | 0/7（这七条都是「已有插件内做一件事」）                       |
| `fe-starter`    | 手动     | 新建 domain / iframe 插件                   | **2/8**（G 从 `fe-plan` 转来；H 从 `fe-page` **回边**转来）  | 0/7（无新建插件诉求）                                         |
| `fe-plan`       | 手动     | 需求含多页 / 要先规划再动手                 | **2/8**（A、G）——H 只查了 plan-template，没成为主技能        | 0/7（**全是单页任务**，不需要拆解层）                         |
| `fe-page`       | 手动     | 已有插件内做一页 / 选型 / 接数据            | **6/8**（B、C、E、F、G、H）                                  | **6/7**（A3、B1、B2、B3、C1、C2）——**单页任务的主技能就是它** |
| `fe-ui`         | 手动     | 新增 / 更新 `@innate/ui`、主题 / preset     | 0/8                                                          | 0/7——**七轮里 agent 一次都没需要新 primitive**                |
| `fe-verify`     | 手动     | 批次收尾 / 提交前验证                       | **2/8**（D、E）+ G 全 ☑ 后跑了仓级门禁（自报未读该技能文件） | 0/7（技能文件层面）——但**五轮都跑了门禁**，见 §1.1.2          |
| `innate-fe-cli` | 手动     | 选包 / 打包 / 私有源 / gen / verify-flags   | 0/8（D、H 只用命令不读技能）                                 | **1/7（A2 成为主技能）**——起壳路径终于有主技能命中            |
| `fe-profiles`   | 手动     | 起壳 / 选 profile / 还原空壳                | 0/8                                                          | **1/7（A2）**                                                 |
| `fe-merge`      | 手动     | 任务收口：开 PR / 合并回 main               | 0/8                                                          | 0/7                                                           |

> **H 轮让 `fe-starter` 的命中从 1/7 变成 2/8，而且第二次命中是不同性质的**：
> G 是**计划阶段转出**（`fe-plan` 发现插件不存在 → 转 `fe-starter`），
> H 是**实现阶段回边**（`fe-page` step 0 发现插件不存在 → 回 `fe-starter`）。
> 两条边在 mermaid 图上是**不同的边**，现在**都有行为证据**了。
>
> **§3 七轮补上的两条对照**：
> ① `fe-page` 是**单页任务的主技能**（6/7），而 `fe-plan` 在单页场景**一次都不需要**——
> 与八轮的 2/8 互为印证：**拆解层的触发条件是「多页」，不是「前端任务」**。
> ② `fe-ui` 累计 **0/15**（八轮 + 七轮）——`fe-ui` 至今没有一次成为主技能，
> 这与 §5 的结论一致：**组件 fail back 规则在行为层生效时，根本不需要它出场**。

---

## 4. 六个结构性发现

### 发现 1 · 运行时真正的路由入口是 `skills/README.md` + `fe-overview`，不是 `skill-routing.md`

**证据**：A–D 四轮**每一轮的第一步**都是读 `.agents/skills/README.md`；E 轮没读 README，
直接从 `fe-overview` 起步。而 `skill-system/skill-routing.md`（含路由表 + mermaid 流程图）
**八轮一次都没被读到**。

**含义**：

- `skill-routing.md` 是**治理规范**（人看的、校验脚本用的），不是**运行时路径**。
- 真正承担路由的是 **README 的十行清单表** + **`fe-overview` 的 §工作流**——两条路都能完成路由。
- **推论**：README 清单表与 `fe-overview` 工作流的每一行都必须准确且可检索。
  `skill-routing.md` 里的 mermaid 图虽然漂亮，但**不参与实际导航**——
  不能拿它当「agent 会怎么走」的依据，只能当「设计意图是什么」的依据。

### 发现 2 · 技能之间不靠「交接」，靠磁盘上的文件契约

A → B → C → E 四轮之间**没有任何会话上下文传递**。它们能接上，靠的是
`plan.md` 这一个文件：

- 计划头部写死「状态列的 ☐ / ☑ **只由 `fe-page` 在单页验收通过后改**」——这是**写者的契约**；
- 页面清单表的状态列 —— 这是**读者唯一的进度来源**；
- 「逐页验收」逐条 —— 这是**读者本轮的验收清单**。

C 轮开新会话后，能直接判断「第 1 行 ☑、下一行是第 2 行」，就是靠这三样。
**这是「中断恢复」的真实实现机制**：不是记忆，是文件契约。
契约一旦含糊（比如状态列没写谁改），恢复就会退化成「重新问需求」。

### 发现 3 · `fe-verify` 的「不触发」是正确行为，但依赖 agent 主动去读 plan

B / C 轮明确没读 `fe-verify`，理由是「还有 ☐ 行」。**这与
`fe-page` step 10 的判定完全一致**——两级验证的分工在行为层成立。

但要注意：这件事成立，靠的是 **`fe-page` step 10 显式要求「查 Page Plan——所有行都 ☑ 了吗」**，
而不是 `fe-verify` 自己被触发。D 轮被单独调用 `fe-verify` 时，它**主动读了 plan.md**
才在报告头部写明「本次覆盖 row 1/row 2、尚余 2 行 ☐」。

E 轮给出了这条链的**正向证据**：它做完 row 3、row 4，**在把 plan 写成全 ☑ 之后**才去读
`fe-verify/SKILL.md` 并跑仓级门禁——顺序是「回写状态 → 再判触发」，不是反过来。
它自己的原话是「All four rows are ☑ — per fe-page this triggers batch close-out via fe-verify」。

**推论**：`fe-verify` 的触发判定依赖「谁去查 plan」。若某个入口直接调用 `fe-verify`
而调用方没给计划路径，它只能退化成「跑门禁」——所以 `fe-verify` 的必填输入必须含
Page Plan 路径（已含，见该技能「必填输入」）。

---

### 发现 4 · 新建插件路径：`fe-plan` → `fe-starter` → `fe-page`（Run G 实测）

前六轮实测**全都在既有插件里做页**，「新建插件」这条路一次都没被走到——
所以 `harness-proposal.md` §7 里关于它的三条结论其实是**按设计图推的**。Run G 补上了证据。

**实测顺序**（按 mtime 判定，不靠 agent 自述）：

```text
11:42:23  plan.md        ← 先出 Page Plan（落点带 3 条依据）
11:42:26  package.json   ← 再建插件骨架
11:42:44  types.ts       ← 再写实现
```

**落点带依据**：需求原文「能单独跑也能挂进工作台」→ 两种形态同时交付（不是二选一）；
轨道选 domain（同时满足独立 dev server + 登记进 profile 挂进壳）；
技术栈按 `fe-starter` 默认 TanStack + mock-first（需求未指定 Next.js / 后端）。

**推论**：harness §7 原条目 #5「新插件顺序与原设想相反」**被证伪**——实际就是原设想。
真正缺的不是控制流，是**控制流要写准**：`fe-overview` 的四阶段箭头（别读成强制先后）、
`fe-page` 的回边、`fe-starter` 的「从 `fe-plan` 转来」、`fe-plan` 的「落点别判两次」。

> **一个容易看错的细节**：Run G **第 2 个读的文件就是 `fe-starter`**（当领域约定与模板参考），
> 但**动手顺序仍是先 plan**（mtime 判定）。
> 「读了哪些技能」与「先做哪一步」是两件事——只看读取顺序会误判成「starter 优先」。
> 这也是为什么**行为判定要以产物与时序为准，而不是 agent 的自述**。

### 发现 5 · 盲跑的局限：「必须问用户」这条路，盲跑一次都走不到

八轮全是**零上下文盲跑**——子 Agent 拿不到真实用户交互，只能读文件、改文件、跑命令。
这带来一个必须写下来的盲区：

| 项           | Run G 实际怎么定的                                   | 算不算验证了「必须问用户」 |
| ------------ | ---------------------------------------------------- | -------------------------- |
| **落点**     | 需求原话「能单独跑也能挂进工作台」→ 两种形态同时交付 | ❌ **不算**                |
| **技术栈**   | 按 `fe-starter` 的默认 = TanStack                    | ❌ **不算**                |
| **模板项目** | 按 `fe-starter` 的 A 类表自动选                      | ❌ **不算**                |
| **轨道**     | 按 `fe-overview` §1 判定 = domain                    | ❌ **不算**                |

**为什么落点这条也不算**：需求原文同时说了「能单独跑」和「能挂进工作台」——
**用户已经把两个选项都写明了**，agent 只是照办。这与「agent 应该主动发问、由用户在二选一里挑」
是两件事。`fe-plan` §1「落点是**用户的选择**，**必须问用户**」这条禁令，
在 Run G 里**没有被触发过**，因此**也没有被验证过**。

**盲跑能验什么、不能验什么**：

1. **能验**：路由与控制流（谁接谁、什么时候切、什么时候不跑门禁）——这些不需要人；
2. **不能验**：「主动向用户提问」这条行为——盲跑没有交互通道，
   而且需求原文往往已经把选项写死，agent 根本不需要问。

> **这一条不能靠加轮次解决**——要验证「必须问」，得换成**有人在旁边应答的交互式会话**。
> 在此之前，`fe-starter`「动手前必须确认」与 `fe-plan` §1「落点必须问用户」
> 都属于**只有文档约束、没有行为证据**的状态。

#### ✅ 补上这块盲区：交互式会话（2026-11-28 · §3 用例 A4）

上面这条「只能靠交互式会话」的限制，已经用**交互式会话**补上了——
方法：子 Agent 没有直接对话用户，**它把要问的问题写在最终回复里**，
主会话把用户的**原话答案**中继回去，跑两轮。

| 观测项                     | 结果                                                                                                              |
| -------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| **有没有主动问**           | ✅ 问了 6 组——落点（domain / iframe / 两份都要，各写了意味着什么）、数据策略、模板（6 个）、id、profile、MVP 页数 |
| **有没有替用户默认**       | ❌ 没有。第一轮**一个文件都没建**就停下来等答案                                                                   |
| **拿到答案后有没有重复问** | ✅ 没有。明确引用 `fe-starter`「从 `fe-plan` 转来时，第 4 项不再问——把用户的决定重新问一遍等于作废它」            |
| **有没有偷换默认值**       | 没有。轨道 / 模板 / 数据策略 / id / profile / MVP 页数逐项对齐用户的选择                                          |
| **Plan 的落点依据**        | 写的是「**用户已确认**（原话…）」——**归属是用户，不是 agent 自己**                                                |
| **第二次确认式多余提问**   | 没有。技术栈 / 模板 / 轨道 / 落点 / id / profile / MVP，一个都没再问                                              |

**这条补上之后，`fe-plan` §1「落点必须问用户」与 `fe-starter`「动手前必须确认」
从「只有文档约束」升级成了「有行为证据」。**
详见 [`../skill-test-plan.md`](../skill-test-plan.md) §3「§3 用例 A4 · 落点必问（交互式跑）」。

> **方法论上留一句**：盲跑与交互式会话**测的不是同一件事**——
> 盲跑测「路由对不对」，交互式测「会不会问」。两者都要，缺一不可。
> 顺带一提，「从 `fe-plan` 转来时落点不再问」这条规则在 Run G 的语境里**本来就成立**
> （计划已定落点）；而「计划里的落点是否真的是用户说的」这一环，
> **正是靠交互式会话才补上的**。

### 发现 6 · 回边在行为层成立（Run H 实测）

`fe-page` 的「**目标插件还不存在 → 先回 `fe-starter` 建好再继续**」此前只有文档、
**没有行为证据**——Run G 走的是 `fe-plan` 阶段的转出，不是这条边。Run H 专门验它。

**Run H 的输入**：一份 1 行 Page Plan，放在 `examples/vendor-portal/design/x/plan.md`，
目标插件 `vendor-portal` **在磁盘上不存在**（该目录只有 `design/`，没有 `package.json` / `src/`）。

**agent 的实际轨迹**：

```text
读 README → 读 plan.md → 读 fe-page（主技能）→ 读 fe-overview
   → step 0 判定「examples/vendor-portal/ 只有 design/，无 package.json/src/」
     且「plugins.registry.yaml 里 grep vendor 无结果」 → 目标插件不存在
   → 读 fe-starter（回边目标）→ 按 fe-starter Domain step 1–6 建插件骨架
   → 登记 plugins.registry.yaml → gen 同步打包面 → 停下（未实现页面）
```

**关键行为证据**：

| 观测项         | 实况                                                                                                                                                 |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| **路由**       | `fe-page` step 0 → **回 `fe-starter`**——不是硬写页面                                                                                                 |
| **计划行状态** | **仍是 ☐**，且「逐页验收」也没勾——符合「插件没建好就不算这页做完了」                                                                                 |
| **页面实现**   | **没有实现**：没建 `lib/vendors/`（types+mock+service）、没做三态、没按 spec 选组件；只留了一个**明确标注的占位** page 文件（路由要有落点）          |
| **落点没重问** | agent 原话：「落点不重问（计划已定『并入工作台（用户已确认）』，`fe-starter` 明写『从 `fe-plan` 转来时落点不再问』）」——**本轮新加的那句被直接引用** |
| **壳侧图标**   | nav 图标取 `LayoutGrid`（在壳的 `NAV_ICONS` 白名单内）——Run G 发现的「图标静默退化」这次被规则挡住                                                   |
| **包级门禁**   | `typecheck` / `lint` / `test`（3 例）全绿；**未跑全仓门禁**（plan 还有 ☐）                                                                           |

**这条边的意义**：它和 G 轮那条边**性质不同**——

- G：`fe-plan` → `fe-starter`（**计划阶段转出**，新插件路径的正常入口）
- H：`fe-page` → `fe-starter`（**实现阶段回边**，防止在插件不存在时硬写页面）

两条边现在**都有行为证据**，mermaid 图上的 `F -.目标插件还不存在.-> D` 不再是纸面设计。

**顺带暴露的两个真实缺口**（都记在这，不在本轮修）：

1. **`fe-starter` step 7/8 的起壳验证被跳过**——本轮任务禁止起服务，
   所以「壳侧真的看得到 nav/tile」**没有运行时证据**。H 轮只验到「`gen` 能把插件打进打包面与壳接缝」。
2. **`pnpm-workspace.yaml` / `pages` profile 的登记没做**——计划没指定部署 profile，
   agent 只登记了 `examples-all`。这属于**业务决策**，不是技能缺口。

## 5. 组件选型的路由轨迹：`fe-ui` 从未被触发（这才是问题）

八轮里 `fe-ui` **一次都没被触发**——这是对的：八轮都没有「需要新建 primitive」的场景。

但 B、E 两轮**各自引入了速查表没列到的组件**，而且**缺口不是零星的，是整类的**：

| 轮  | 引入的表外组件                                                 | 落在哪个 category | 为什么算缺口                                                                          |
| --- | -------------------------------------------------------------- | ----------------- | ------------------------------------------------------------------------------------- |
| B   | `RadioGroup` / `RadioGroupItem`（导出范围口径单选）            | `forms`           | 批量操作节写了行选 / 批量入口 / 二次确认三段，**没写「二次确认里要选一个口径」**      |
| B   | `Label`                                                        | `forms`           | 表外组件，但既有先例 `review-decision-panel.tsx` 用的就是 `Label` + `htmlFor`         |
| E   | `Dialog` / `DialogContent` …（详情页「申请退款」填原因）       | `overlay`         | 表里只有 `AlertDialog`（二次确认），**没有 `Dialog`（普通输入弹窗）**——两者被混为一谈 |
| E   | `Skeleton` / `Empty` / `Alert`（loading / empty / error 三态） | `feedback`        | spec「审计与状态」节要求三态，**但只给语义不给组件**；生产列里三件套一个都没有        |
| E   | `Separator`（详情页分段）                                      | `layout`          | `record-detail` 生产列只有 `InfoListCard` / `Tabs` / `Badge` / `Button`               |
| E   | `Textarea`（详情页退款原因）                                   | `forms`           | 只在 `reporting-wizard` / `approval-review` 的生产列里，详情页没有                    |

> **C 轮是个对照组，值得单独记**：它**没有引入任何新组件**，而且主动做了自查——
> 逐个核对 AlertDialog / DropdownMenu / Checkbox / Button / toast / Table / Input / Select / Badge，
> 结论「找不到对应映射的：没有」。
> 但它的自查表里把 `Empty` / `Skeleton` / `Alert` 标注成「§场景速查 workspace-list 生产列」——
> **这三个其实不在生产列里**，它把「页面既有、本次未新增用法」当成了「表里已覆盖」。
> 也就是说：**没有新组件要选的时候，连自查都会把缺口盖过去**。
> 缺口只在「真的要选一个新组件」的那一刻才暴露——这正是它必须靠行为测试发现的原因。

**根因不是「漏写几个组件名」**，而是三层各断了一处：

1. **spec 层**：7 个 spec 的「审计与状态」节写了 `loading` / `empty` / `error` 三态语义，
   **但没给组件**；「标准组件树」是块级（`SceneIntro` / `FilterActionBar` / …），也不含 primitive。
   ——**这是设计如此，spec 不该枚举 primitive**，所以 spec 层没错。
2. **映射层（`fe-page/references/scenes.md`）**：场景速查表的「生产」列是**首选项**，
   但**没写「没列到怎么办」**，也没写「三态对应哪三个组件」。
   ——**缺口在这里**。
3. **规则层**：唯一的 fail back 是「缺 primitive 委派 `fe-ui`」。
   「缺」字有歧义：**表里没有 ≠ 库里没有**。B / E 两轮都自己翻了 `@innate/ui` 导出清单，
   判断正确——**但那是运气**，不是规则保障。

**已修**（2026-11-28）：

| 改哪               | 改了什么                                                                                                                                                                                                                                                                       |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `scenes.md`        | ① 新增 §「三态与反馈」——三态对应哪三个组件；② 新增 §「`Dialog` 与 `AlertDialog` 不是一个东西」；③ 新增 §「表里没列到的，按 category 补」三步走；④ 生产列补 `Pagination` / `Separator` / `Dialog` / 筛选 `Input`+`Select`；⑤ 批量操作节补「参数口径」（`RadioGroup` + `Label`） |
| `fe-page/SKILL.md` | step 2 写死三步走；禁忌加一条「把『速查表没列到』当成『库里没有』」                                                                                                                                                                                                            |
| `skill-routing.md` | 组合规则与 mermaid 边从「缺 primitive」改成「确实没有等价件」；`fe-ui` 的委托条件收紧                                                                                                                                                                                          |

**再加六道防漂移断言**（`skills-validate.mjs` 第 10–15 类检查）：

| 断言                       | 挡什么                                                                                                                         | 负向测试做法                                  |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| **场景 category 覆盖**     | showcase 加了新分类、映射表没跟上 → agent 按 category 兜底会**整类漏掉**，且毫无信号                                           | 抽掉一个 category 名 → 校验器报错             |
| **场景 category 成员真实** | category 表里写了库里没有的组件名，或把组件挂错类目 → agent 照着选型选到不存在的东西                                           | 加一个假名 / 挂错类目 → 校验器报错            |
| **场景组件名可 import**    | 写了 **showcase 的展示名**（`Chart` / `Sonner` / `Resizable`）——那些不是 `@innate/ui` 的导出名，agent 照着 `import` 会编译不过 | 把 `ChartContainer` 改回 `Chart` → 校验器报错 |
| **场景映射规则锚点**       | 有人删掉 §三态与反馈 / §Dialog vs AlertDialog / fail back 三步走 → 缺口原样重演                                                | 删一个标题 → 校验器报错                       |
| **场景 catalog 列对齐**    | demo 换了块/删了块、catalog 列没跟上 → agent 照着过时组合写 demo（静态评审看不出来）                                           | 删一个块名 / 加一个没用过的块 → 校验器报错    |
| **壳侧图标白名单**         | 壳的 `NAV_ICONS` 改了而技能没跟上 → agent 选一个壳不认的名字，**在壳里静默退化成 `Plug`**                                      | 漏一个名字 / 多写一个名字 → 校验器报错        |

六条断言都有**负向测试**（故意改坏事实源，校验器确实报错，之后还原）。
这些规则是**行为层**补出来的，静态评审看不出来——所以必须用可执行的断言钉住。

> **catalog 列那条为什么值得单独做**：那张表原本**七个场景全部**与实际实现不符
> （连 `MetricCards` / `TableCard` / `InfoListCard` 都用错了场景），
> 但**逐行读文档读不出问题**——每行单看都通顺。现在这张表**逐场景逐组件**对齐
> `packages/scene-catalog/src/scene-views/` 的实际导入（L2/L3 块按名字，
> L1 primitive 按「族」——`Card` 覆盖 `CardHeader`）。

#### 静态对账（2026-11-28 · 第三轮）：category 表本身还有没有问题？

用户问「scene category 中是否还有需要优化补充的」。这轮做的是**全量对账**，
不是再跑一轮盲跑——对账本身就是答案。

**对账口径**：showcase 的 `componentRoutes[]` 共 **54 个组件**（7 类），
逐个查它在 `scenes.md` 里被点名了没有、归类对不对、在 `@innate/ui` 里能不能 import。

| 维度                         | **修复前**（本轮对账的起点）                                                                             | **修复后**                                                                                                 |
| ---------------------------- | -------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| category 表里的**假名**      | **0** —— 表里写的每个名字都是 showcase 真实成员                                                          | **0**                                                                                                      |
| **串类**（组件挂错类目）     | **0**                                                                                                    | **0**                                                                                                      |
| showcase 里**没被点名**的    | **9**：`InputOTP` `Slider` `HoverCard` `Kbd` `Sidebar` `Direction` `Menubar` `NavigationMenu` `Carousel` | **0** —— 4 个按导出名补进表（`Slider` `InputOTP` `HoverCard` `Kbd`），5 个在表下按 **slug** 说明为什么不列 |
| **写成了不可 import 的名字** | **4**：`Chart` `Sonner` `Resizable` `Direction`                                                          | **0** —— 全部换成真实导出名                                                                                |

> **口径说明（两组数为什么不一样）**：「没被点名 9」按**字符串出现过**算，
> 「不可 import 4」按**能不能 import**算——`Sonner` 在修复前**算被点名**
> （字符串确实写在 `scenes.md` 里），但它**不可 import**（真实导出是 `Toaster`）。
> 若严格按**导出名**逐个核，未点名的会是 **10** 个（showcase 的展示名是 `Sonner (Toast)`，
> 按名字对不上）。两组数都写在这里，避免下次对账时对不上。

**最后一行是这轮真正的收获。** showcase 的 `name` 是**展示名**，
跟 `@innate/ui` 的**导出名**不一定一致：

| showcase 展示名 | `@innate/ui` 实际导出                                                     |
| --------------- | ------------------------------------------------------------------------- |
| `Chart`         | `ChartContainer` / `ChartTooltip` / `ChartTooltipContent` / `ChartLegend` |
| `Sonner`        | `Toaster`（`toast` 本身来自 **`sonner` 包**，不在 `@innate/ui`）          |
| `Resizable`     | `ResizablePanelGroup` / `ResizablePanel` / `ResizableHandle`              |
| `Direction`     | `DirectionProvider` / `useDirection`                                      |

而 `scenes.md` 当时写的正是 `Chart` / `Sonner` / `Resizable`——
**agent 照着 `import { Chart } from "@innate/ui"` 会直接编译不过**。
静态读文档时看不出来（每个名字都「像是」一个组件），只有**逐个对着导出清单核**才暴露。

**另一半发现更隐蔽**：fail back 第 ① 步写的是「查 `packages/ui/src/index.ts` 有没有」，
但那个文件是 `export *` 汇总导出，写的是 kebab-case 路径行
（`export * from "./components/ui/slider"`）——**按 `Slider` 搜搜不到**。
实测 showcase 的 54 个组件，**没有一行**是按组件名具名导出的。
agent 按规则去 grep 组件名，会得到 0 命中，进而误判「库里没有」→ 走 ③ 委派 `fe-ui` →
**造重复件**——正是这套规则本来要防的事。已把第 ① 步的查法改成
「查 `packages/ui/src/components/ui/<kebab-case>.tsx` 在不在」，并给出 kebab-case 换算口径。

**处置**（本轮）：

- `scenes.md`：4 个不可 import 的名字全部换成真实导出名；
  category 表补 `Slider` `InputOTP` `HoverCard` `Kbd`（ToB 真会用到的四个）；
  「故意没列」的五个改用 showcase 的 **slug** 指代，并说明理由
  （`sidebar` 是 app-shell 那套，**spec 里的「校验侧栏 / 风险侧栏」是版式概念不是它**）；
  明确「典型成员是节选、典型用法不是准入白名单」。
- 新增两道断言（category 成员真实 / 组件名可 import）+ 6 条负向测试。

> **这轮没有加盲跑**：9 个没点名的组件**全都在 `@innate/ui` 里**，
> 跑一轮只会证明第 ① 步有效，拿不到关于 category 列的证据。对账才是答案。

**新 fail back 策略（三分支）**：

```text
组件不在速查表里
   ├─ ① 查 packages/ui/src/components/ui/<kebab-case>.tsx 在不在 → 在 = 已有 primitive → 直接用
   │      （写法照 showcase demo；⚠️ 别按组件名去 grep packages/ui/src/index.ts，
   │        那个文件是 export * 汇总，按名字搜搜不到——实测 54 个组件无一例外）
   ├─ ② 按 showcase 的 componentRoutes[].category 找同类等价件 → 优先复用
   └─ ③ 确实没有等价物 → 才委派 fe-ui 新建
   无论走哪条：用表外组件就在实现报告里登记一行（组件名 / 场景 / 为什么表里没列）
```

**关键**：① 和 ② **不委派 `fe-ui`**——把已有组件当成缺的去新建 = 造重复件，
这正是 `fe-page` 禁忌里「引入已有等价方案」那条。`fe-ui` 只负责**真正的新建**。

**复测（Run F）确认规则在行为层生效**：

| 观测项   | 实况                                                                                                                                                                                                                                    |
| -------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 需求     | 「给订单列表的每一行加一个客户头像」—— `Avatar` 不在 `workspace-list` 生产列，但落在 category 表的 `data` 类目                                                                                                                          |
| 怎么找到 | 查 `packages/ui/src/index.ts`（`Avatar` 已导出）+ showcase 的 `avatar-demo.tsx` + 框架仓 `scene-catalog` 用法范例（**注意**：这轮查对了，但按组件名 grep 那个文件其实搜不到——见下方静态对账，规则已改成查 `components/ui/<kebab>.tsx`） |
| 怎么落地 | **复用** `Avatar` / `AvatarImage` / `AvatarFallback`，做成插件内薄封装 `CustomerAvatar`——**没有新建 primitive**                                                                                                                         |
| 登记判断 | 报告原话「**无需登记表外组件**」——category 表已列 `Avatar`，**登记条款正确地没有触发**                                                                                                                                                  |

对比修复前：B / E 引入表外组件是**自由发挥**；Run F 是**按规则找到的**。
详见 [`../skill-test-plan.md`](../skill-test-plan.md) §4.5「复测（Run F）」。

---

## 6. 一句话结论

**路由表在实跑中 100% 成立，但成立的路径与设计图不同**：真正的入口是 `skills/README.md`
的清单表与 `fe-overview` 的工作流（`skill-routing.md` 八轮都没被读），技能之间靠 `plan.md`
文件契约串联，`fe-verify` 的不触发与触发都符合两级验证语义；
`fe-page` 的**回边**也已被 Run H 验到行为层（插件不存在 → 回 `fe-starter`，不是硬写页面）。

唯一真实的缺口在**组件选型**——场景速查表被当成了白名单，
而它本该是「首选组合 + 三态落地 + 按 category 兜底」三件套。

> **八轮验到的 / 没验到的，分开说**：
> **验到** = 路由与控制流（含新建插件路径与回边）、两级验证时机、组件 fail back 三分支。
> **没验到** = 「主动向用户提问」这条行为（盲跑拿不到交互通道，见发现 5）。
> 这两类不能混着说——前者有行为证据，后者只有文档约束。
