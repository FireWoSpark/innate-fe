---
name: fe-page
description: >
  Build one page inside an existing plugin, driven by a Page Plan: read the
  scene spec, pick components, wire data, ship and verify a single page, then
  mark it done in the plan. 页面级开发——按 Page Plan 一次做一个页面：读场景
  spec、查组件映射、接数据、单页轻量验收、回写计划状态。触发词：新增页面、
  实现场景页、做这一页、功能开发、组件选型、组件怎么用、场景映射、
  数据获取、mock 数据、service layer、Page Plan。
  需求级拆解见 fe-plan；通用约束见 fe-overview。
disable-model-invocation: true
---

# fe-page — impl 阶段：一次做一个页面

四阶段模型的 **impl**：`init（fe-starter）→ plan（fe-plan）→ impl（本技能）→ refine（fe-verify）`，
之上还有入口层 `fe-bootstrap`（零上下文诉求）。

本技能**一次消费 Page Plan 的一行**，做完一页、验收一页、把那一行勾掉。
多页面的需求由 `fe-plan` 拆好；本技能不负责判断「这次该做哪几页」。

通用约束 `fe-overview`；缺 primitive 走 `fe-ui`；插件不存在先走 `fe-starter`；
跨仓见 [`repo-map.md`](../fe-overview/references/repo-map.md)。

附录：[scenes.md](./references/scenes.md)（**category map：场景 → 组件类别映射**）· [usage.md](./references/usage.md) · [data.md](./references/data.md) · [plan-template.md](../fe-plan/references/plan-template.md)。

## 实现基准（模板项目与技术栈）

- **默认技术栈 TanStack**：domain 插件与壳同树（轨道 A）；实现前确认项见 `fe-starter`「动手前必须确认」。
- **Next.js 可选**：用户明确要 Next.js 时参考 `examples/admin-nextjs`（iframe :4012；先确认前后端分离——它带 Prisma + better-auth API 层——还是纯前端 TS）。
- **ToB 管理面默认模板 `admin-tanstack`**；CRUD 流转类对照 `order-admin`；模板全集表见 `fe-starter`「模板与参考实现」。

## 何时使用

- Page Plan 里有一行待做（状态仍是 ☐），现在做其中某一行。
- 插件源码（examples 仓 `examples/<id>/`）新增页面，或已有 iframe app 加页。
- 页面接 mock / API，或审查 L1/L2 选型。
- 做 ToB 管理面页面（列表 / 详情 / 仪表盘 / 审批 / 设置 / 向导）：动手前必须读 `packages/scene-specs/<id>-scene-spec.md` 对应 spec（无同名 spec 就读最接近的一个，路径以根目录文件为准），并对照两份既有实现——**场景权威视图** `packages/scene-catalog/src/scene-views/<id>-scene-view.tsx`
  （dashboard 在 `packages/scene-catalog/src/scene-views/dashboard/`）与
  **页面落地参考** `examples/admin-tanstack/src/pages/<scene>/page.tsx`；CRUD 全流程再对照 `examples/order-admin/`；逐项检查清单见 [references/scenes.md](./references/scenes.md) §ToB 必查。

## 必填输入

```text
插件: (domain/iframe id)
Page Plan: (路径，例 examples/<id>/design/<feature>/plan.md)
本页: (第几行 + 路由 + 场景；ToB 页给 spec id)
数据策略: (mock-first | api-first)
```

> **没有 Page Plan 也能做**——单页需求或临时改动可以只给「插件 + 路由 + 场景」。
> 但一旦本次涉及**多页**，先回 `fe-plan` 产出计划，不要边写边拆。

## 工作流

```text
- [ ] 0. 读 Page Plan，取本页那一行（路由 / 场景 / 职责 / 依赖 / 验收点）；确认依赖页已完成；
        **目标插件还不存在 → 先回 `fe-starter` 建好再继续**（见下）
- [ ] 1. 判定轨道（fe-overview §1），只读对应参考实现
- [ ] 1.5 ToB 管理面页：读 scene-specs 对应 spec 的「标准组件树 / 审计与状态 / 验收清单」三节 + 对照 admin-tanstack 同场景页面（src/pages/<scene>/page.tsx）与 order-admin 对应页面（必查清单见 references/scenes.md §ToB 必查）
- [ ] 2. 按 references/scenes.md 选 L1/L2、usage.md 开 demo 对照抄；选型时**速查表没列到的组件**
        按 references/scenes.md §表里没列到的，按 category 补 三步走：① 查 `packages/ui/src/components/ui/<kebab-case>.tsx`
        在不在（**别按组件名去 grep `packages/ui/src/index.ts`**，那是 `export *` 汇总，按名字搜搜不到）
        → ② 按 showcase 的 `componentRoutes[].category` 找等价件 → ③ 确实没有才委派 fe-ui；
        用了表外的组件，在实现报告里登记一行（组件名 / 场景 / 为什么表里没列）
- [ ] 3. 有数据时建 lib/<domain>/（types + mock + service）
- [ ] 4. 页面文件保持薄：组装 L1/L2 不写重业务逻辑；复用件放 components/<feature>/（与既有同类同目录）
- [ ] 5. 异步视图接三态（口径见 references/data.md）
- [ ] 6. 登记入口：domain → `webDomain.addRoute` + `addCapability`（nav/navItems/homeTile）；iframe → 插件自己的路由器（壳 /plugins/$id，nav 来自 plugin.json）；二级导航自管，不改壳 JSX 菜单
        （domain 的 nav / homeTile 图标名必须取自壳的白名单，见 fe-overview §3「壳侧图标白名单」——
         其余 lucide 名字在壳里**静默退化成 `Plug`**，插件单独跑时看正常、挂进壳才暴露）
- [ ] 7. 不改 shells/webshell/src（除自动生成的 gen/）
- [ ] 8. 单页轻量验收（见下）—— 只验这一页，**不跑全仓门禁**
- [ ] 9. 回写 Page Plan：把本页那一行的状态改成 ☑（并按需补「逐页验收」勾选）
- [ ] 10. 批次收尾判定：查 Page Plan——**所有行都 ☑ 了吗？**
        - 全 ☑ → 走 fe-verify，**声明「触发 = 批次收尾」**（不是单独调用）
                  → 仓级门禁在这里跑，整批只跑一次 + 硬约束复核 → 本需求收口
        - 未全 ☑ → **不跑全仓门禁**（中途不跑）；可以继续做下一行（回到 step 0 再读一次计划），
                    直到没有可做的行或用户叫停；本次会话结束时把剩余行留在计划里
```

### 单页轻量验收（step 8）

```text
- [ ] spec「验收清单」逐条自勾（ToB 页必做；通用页对 components/<feature>/ 与三态自检）
- [ ] 三态齐（loading / empty / error）
- [ ] 导航归属正确：插件内二级导航自管；壳一级入口只来自 capability / plugin.json
- [ ] 数据层归位：页面不直连 fetch；谓词收敛在 lib/<domain>/types.ts 且 UI 与 service 共用
- [ ] 语义 token；primitive 从 @innate/ui 导入，无 app 层拷贝
- [ ] 本页涉及的文件跑一次局部 typecheck / lint（单包或单文件）——只到这一页为止
- [ ] **domain 插件要起壳看效果时**：`gen --refresh --profile <profile>` 先重打包。
      壳服务的是 `domains/` 打包面，不是你的源码——`gen` 发现 `domains/<id>` 已存在
      会直接跳过（保护就地改动），**不 `--refresh` 就是旧代码**。
      看到「改了没生效」先查这一条，别急着改代码。
```

> **这里不跑全仓门禁。** 全仓门禁是 `fe-verify` 在**批次收尾**时跑的事（整批只跑一次）。
> 单页阶段跑全仓 = 把一份需求的开发成本放大 N 倍。
> 但**打包面同步不属于门禁**——它只是「让壳看到你的源码」，不重跑任何检查。

> **目标插件还不存在时**：落点判定与脚手架是**两步**——`fe-plan` 先判落点、把「目标插件」
> 写进计划，`fe-starter` 再按它建插件。所以计划里出现一个还不存在的插件 id 是正常的。
> 若 step 0 发现目标插件不存在 → **回 `fe-starter` 建好再回到 step 0**；
> 本行留在计划里、状态仍是 ☐（插件没建好就不算这页做完了）。
> **不要**在插件不存在的情况下硬写页面——路由与 capability 都没有落点。

## 禁忌

- page/route 文件里直接 fetch 或写列定义（放 `lib/<domain>/`）。
- 绕过 `plugins.registry.yaml` 手写插件清单 / 侧栏。
- 引入已有等价方案的新库；顺手重构无关代码。
- 同一领域判定（可否流转 / 取消）写多处：收敛为 `lib/<domain>/types.ts` 导出的单一谓词，UI 与 service 共用。
- **一次改多页却不拆计划**——多页需求先走 `fe-plan`。
- **改完页面不验收就勾计划状态**（勾了就是承诺这一页做完了）。
- **单页阶段跑全仓门禁**——那是批次收尾的事；单页只做轻量验收。
- **顺手改 Page Plan 里别的**页面那一行。
- **把「速查表没列到」当成「库里没有」**——先查 `packages/ui/src/components/ui/<kebab-case>.tsx`
  在不在：已有就复用，没有才走 `fe-ui`；造已有组件的重复件同样是越界。

## 完成标准

- [ ] 本页实现符合该行声明的场景与职责
- [ ] 三态与导航归属符合 step 5/6
- [ ] ToB 页已按 [references/scenes.md](./references/scenes.md) §ToB 必查逐项过（spec 三节 + admin-tanstack/order-admin 对照 + 验收节自勾）
- [ ] page 文件薄；primitive 从 `@innate/ui` 导入，无 app 层拷贝
- [ ] **Page Plan 中本页那一行已改为 ☑**
- [ ] **门禁时机正确**：中途没跑全仓门禁；整批所有行 ☑ 后跑了一次 `fe-verify`
