---
name: fe-plan
description: >
  Turn a requirement into a Page Plan: decide the landing (independent system
  vs merged into the workspace), pick the domain reference implementation,
  split the requirement into page-level tasks with scene ids and dependencies,
  group them into batches, and write the plan to disk. 需求拆解——把一句话需求
  变成可逐页推进的页面清单：判落点、选领域参考、拆页面、定批次、落盘成
  Page Plan。触发词：拆需求、需求拆解、页面清单、大需求、这个需求分几个页面、
  先规划再写、Page Plan、计划页面。
  单页实现见 fe-page；通用约束见 fe-overview。
disable-model-invocation: true
---

# fe-plan — plan 阶段：需求 → 页面清单

四阶段模型的 **plan**：`init（fe-starter）→ plan（本技能）→ impl（fe-page）→ refine（fe-verify）`，
之上还有入口层 `fe-bootstrap`（零上下文诉求）。

本技能只做一件事：**把一句需求变成一份可逐页推进、可中断可恢复的页面清单**。
它不写页面、不选组件、不接数据——那是 `fe-page` 的事。

通用约束 `fe-overview`；跨仓见 [`repo-map.md`](../fe-overview/references/repo-map.md)。

## 何时使用

- 需求明显包含**多个页面**（"加退款和批量导出"、"做一个订单管理系统"）。
- 用户要「先规划再动手」，或问「这个需求要分几个页面」。
- 一个需求横跨多个场景（列表 + 详情 + 表单），需要先把边界画出来。

**不适用**：单页改动、临时修补——直接走 `fe-page`。

## 必填输入

```text
需求: (自然语言，一到几句话)
目标: (已有插件 id | 还没有 | 不确定)
```

## 工作流

### 1. 判落点（新建时问，已有则读事实）

| 落点           | 含义                        | 后续                                                                       |
| -------------- | --------------------------- | -------------------------------------------------------------------------- |
| **独立运行**   | 自带 dev server，能单独部署 | 产物形态见 UC6 的四条路；页面清单照做                                      |
| **并入工作台** | 作为插件挂进壳的侧栏 / 首页 | 登记 `plugins.registry.yaml` 的某 profile；入口走 capability / plugin.json |

**分两种情形，别混：**

- **需要新插件** → 落点是**用户的选择**，**必须问用户**，不要替用户默认
  （同领域与「并入」可以并存：并入的插件也能单独部署）。走 `fe-starter`
  **按计划里已定的落点**建插件（轨道 / 模板按 `fe-starter` 的默认与参考表选，
  **落点不要再判一次**——以计划为准），建完回来补这份计划。
- **已有插件加页** → 落点是**既有事实**，不用再问：读 `plugins.registry.yaml`
  的登记 profile + 该插件有没有自带独立构建，把结论写进计划的「落点与参考」段，
  并在「待确认 / 假设」里**记一笔**（例：「落点未另问：order-admin 已登记为 domain，
  另有 `src/standalone/` 可独立部署」）——让用户能一眼纠正，而不是默默假设。

> 无论哪种，计划里都要写明落点**依据是什么**。没有依据的落点 = 默认，不合格。

### 2. 判领域 → 选两份参考实现

从 `fe-starter`「模板与参考实现」两张表里选，**两份各管一件事**：

- **同业务域的实现** → 管目录结构与数据分层（订单域看 `order-admin`；多实体看 `project-management`；要自带后端看 `sqlite-admin`）。
- **同场景的实现** → 管组件组合与筛选栏位置（`packages/scene-catalog/src/scene-views/<id>-scene-view.tsx` + `examples/admin-tanstack/src/pages/<scene>/page.tsx`）。

### 3. 拆页面

每个页面 = 清单里的一行。**场景归属必须落到 7 个 ToB 场景之一**（`fe-page/references/scenes.md`）：

- 落得进 → 直接写场景 id（`workspace-list` / `record-detail` / `reporting-wizard` / `approval-review` / `dashboard` / `integration-health` / `policy-settings`）。
- 是通用页（表单 / 表格 / 卡片）→ 标注「通用页」并写清组件意图。
- 确实需要新场景 → 按 `packages/scene-specs/TEMPLATE-scene-spec.md` 补一份 spec，再在清单里标上。

拆的时候问三个问题：**路由是什么、属于哪类页面、依赖谁**。依赖指数据或路由的前置页。

### 4. 定批次

- 无依赖的页面放同一批（可并行，可分给不同会话）。
- 有依赖的排后面（例：详情页的入口依赖列表页先有对应路由与数据）。
- 批次不是工期估算，是**能不能并行的声明**。
- **批次 A / B / C 是并行分组，不是验证触发点**——中途不跑仓级门禁。
  仓级门禁在**整个 Page Plan 的所有行都 ☑ 之后**跑一次（见 `fe-verify`「两级验证」）。

### 5. 落盘

路径：`examples/<plugin>/design/<feature>/plan.md`（插件还不存在时，先用 `examples/<目标插件 id>/design/<feature>/plan.md`，建插件后一并落进去）。

模板见 [plan-template.md](./references/plan-template.md)。

## 输出契约

一份 Page Plan，含四段：**落点与参考 · 页面清单 · 批次 · 逐页验收**。页面清单每行必须有：路由 / 场景 / 职责 / 依赖 / 状态。

## 禁忌

- 不替用户默认落点：新建插件时落点必须由用户选；已有插件时落点必须有既有事实依据，并写进计划。
- 不用「一个大页面」糊弄：至少拆到路由级 + 场景级。
- 不在计划里写实现细节（组件怎么组、字段怎么存、mock 怎么写）——那是 `fe-page` 的事。
- 不跳过依赖声明——批次靠它。
- 不在计划里勾完成状态；状态由 `fe-page` 验收后回写。

## 完成标准

- [ ] 落点已定，且**有依据**：新建插件 = 用户的选择；已有插件 = 写明 registry 登记与独立构建事实，并记进「待确认 / 假设」
- [ ] 每个页面一行，场景归属已定（通用页 / 新场景已标注）
- [ ] 依赖与批次已标
- [ ] 逐页验收点已写（不是「功能正常」这种空话）
- [ ] 计划已落盘，路径明确

## 参考

- [`fe-page`](../fe-page/SKILL.md) —— 逐页实现与回写 · [`fe-starter`](../fe-starter/SKILL.md) —— 新插件接入
- [`fe-overview`](../fe-overview/SKILL.md) —— 通用约束 · [`fe-verify`](../fe-verify/SKILL.md) —— 验证闭环
- `docs/use-cases/06-create-new-project-with-cli.md` —— 独立 / 并入四条路的取舍
- `packages/scene-specs/TEMPLATE-scene-spec.md` —— 新场景规格模板
