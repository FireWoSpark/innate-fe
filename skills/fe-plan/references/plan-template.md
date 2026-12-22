# Page Plan 模板

> 落盘位置：`examples/<plugin>/design/<feature>/plan.md`
> 产出者：`fe-plan`　　消费与回写者：`fe-page`
> 状态列的 ☐ / ☑ **只由 `fe-page` 在单页轻量验收通过后改**。

---

## 骨架（照抄这段再填）

```markdown
# Page Plan · <需求名>

## 落点与参考

- 落点：独立运行 | 并入工作台（新建 = 用户已确认；已有插件 = 写明 registry 登记与独立构建事实）
- 目标插件：<plugin-id>（轨道：domain | iframe）
- 领域参考：examples/<同业务域的 id>（目录与数据分层）
- 场景参考：`packages/scene-catalog/src/scene-views/<scene-id>-scene-view.tsx` + `examples/admin-tanstack/src/pages/<scene-id>/page.tsx`（组件组合）
- 路由前缀：/<prefix>

## 页面清单

| #   | 路由       | 场景                 | 职责         | 依赖 | 状态 |
| --- | ---------- | -------------------- | ------------ | ---- | ---- |
| 1   | /<route-1> | <scene-id \| 通用页> | <一句话职责> | —    | ☐    |
| 2   | /<route-2> | <scene-id \| 通用页> | <一句话职责> | 1    | ☐    |

## 批次

- 批次 A：1
- 批次 B：2 → 3, 4

> 批次 = 并行分组，**不是验证触发点**。整份计划的**所有行都 ☑ 之后**，
> `fe-page` 才会跑一次仓级门禁（`fe-verify` 批次收尾）。中途不跑。

## 逐页验收

- [ ] 1　<可验证的验收点，不是「功能正常」>
- [ ] 2　<可验证的验收点>

## 待确认 / 假设

- <落点依据；业务口径未定项；留给 fe-page 落地前确认的事>
```

---

## 填写要点

| 段         | 写什么                                           | 别写什么                                     |
| ---------- | ------------------------------------------------ | -------------------------------------------- |
| 落点与参考 | 独立 / 并入；同业务域 id；同场景 demo；路由前缀  | 组件清单、依赖版本、具体实现                 |
| 页面清单   | 路由、场景 id、**一句话职责**、依赖页号、状态    | 字段列表、mock 结构、组件 import             |
| 批次       | 哪些页能并行、哪些必须串行（**不是验证触发点**） | 工期、人力、优先级（那是项目管理，不是拆解） |
| 逐页验收   | 能勾选、能判定的具体点                           | 「跑通」「页面正常」「符合规范」             |

**场景 id 取自** `fe-page/references/scenes.md` 的 7 个 ToB 场景：
`dashboard` · `workspace-list` · `record-detail` · `reporting-wizard` ·
`approval-review` · `integration-health` · `policy-settings`。

不是这 7 类之一的，在「场景」列写**通用页**，并在「逐页验收」里补组件意图；
确实构成新场景类型的，先按 `packages/scene-specs/TEMPLATE-scene-spec.md` 补 spec，再在清单里写场景 id。

---

## 范例（订单退款与批量导出）

```markdown
# Page Plan · 订单退款与批量导出

## 落点与参考

- 落点：并入工作台（既有插件：order-admin 已登记为 domain profile，另有 `src/standalone/` 可独立部署）
- 目标插件：order-admin（轨道：domain）
- 领域参考：examples/order-admin（目录与数据分层：src/pages、src/components/orders、src/lib/orders）
- 场景参考：`packages/scene-catalog/src/scene-views/workspace-list-scene-view.tsx` + `examples/admin-tanstack/src/pages/workspace-list/page.tsx`
- 路由前缀：/orders

## 页面清单

| #   | 路由            | 场景           | 职责                           | 依赖 | 状态 |
| --- | --------------- | -------------- | ------------------------------ | ---- | ---- |
| 1   | /orders         | workspace-list | 列表加批量导出（列选 → 导出）  | —    | ☐    |
| 2   | /orders         | workspace-list | 列表加批量退款                 | 1    | ☐    |
| 3   | /orders/:id     | record-detail  | 详情加「申请退款」入口         | 2    | ☐    |
| 4   | /orders/refunds | workspace-list | 退款单列表（筛状态、批量催办） | 2    | ☐    |

## 批次

- 批次 A：1（独立，可先做）
- 批次 B：2 → 3, 4（3 与 4 依赖 2 的路由与退款谓词）

> 整份计划的**所有行都 ☑ 之后**，`fe-page` 才跑一次仓级门禁；中途不跑。

## 逐页验收

- [ ] 1　行选 → 批量入口 → 二次确认三段齐；导出走 mock-first，不直连 fetch
- [ ] 2　退款谓词收敛在 `src/lib/orders/types.ts` 单一处，UI 与 service 共用
- [ ] 3　操作入口在插件内二级导航；不改壳 JSX 菜单；detail 三态齐
- [ ] 4　筛选栏位置与分页对照 workspace-list spec；批量催办有二次确认

## 待确认 / 假设

- 落点未另问：order-admin 已登记为 domain profile，另有 `src/standalone/` 可独立部署
- 退款业务口径（可退金额 / 是否需审批 / 退款单状态集合）未预设——落地前需与需求方确认
```

> 注意范例里 **1 和 2 同路由**（`/orders`）——「一行 = 一个页面」指的是一个**职责单元**，
> 同路由下的两个改动可以拆成两行，因为它们的验收点不同、依赖不同。
> 同一路由的多个职责若**验收点相同、依赖相同**，就该合成一行。
