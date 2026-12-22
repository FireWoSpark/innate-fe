# 场景 → 组件映射

`fe-page` 查表附录：先定场景再查表；**写法**见 [usage.md](./usage.md)，新组件放哪走 `fe-ui`。`examples/<id>` 在 examples 仓（框架仓内读 `innate-fe-examples/examples/<id>`）。

默认功能页查下表「生产」列；**ToB 管理面页必查**见下 §ToB 必查，改 7 个 catalog demo 时 spec 与下表是硬要求。

## ToB 必查（做 ToB 页前逐项过）

1. **定场景**：对照 `packages/scene-specs/README.md` 七场景表选 id；都不贴就按 `packages/scene-specs/TEMPLATE-scene-spec.md` 写三行意图（目标 / 成功标准 / Use·Avoid when）。
2. **读 spec 三节**：`标准组件树`（照抄层级，不发明新布局）、`审计与状态`（三态 + 空态 + 权限态）、`验收清单`（实现完逐条自勾）；文件以 `packages/scene-specs/<id>-scene-spec.md` 根目录为准，`en/` `zh/` 是未接入 generate:specs 的语言副本，勿当事实源。
3. **对照 admin-tanstack**：同场景 L1/L2 组合、筛选栏位置、表格列构成看
   `packages/scene-catalog/src/scene-views/<id>-scene-view.tsx`（dashboard 在同目录 `dashboard/`）
   与 `examples/admin-tanstack/src/pages/<scene>/page.tsx`；整页壳 SpecPageShell 用法见 `examples/admin-tanstack/src/components/admin-layout.tsx`。
4. **对照 order-admin（CRUD 类）**：`examples/order-admin/src/pages/` 列表 → new → 详情 → edit 四页链路 + `src/lib/orders/`（流转表与谓词单一）+ `src/components/orders/`（表格列、表单、AlertDialog 二次确认）。
5. **数据与三态**：按 [data.md](./data.md) 的 mock-first service + use-async，页面不直连 fetch。
6. **token / 密度**：只用语义 token（fe-overview §3），ToB 管理面克制、信息密度优先。

## 场景速查（ToB 7 场景 / 通用页生产组合）

catalog demo：读 spec → 查表 → 照 `src/pages/<scene>/page.tsx` 的组合写 → 登记自己的导航。

| 场景                           | 布局                                | catalog（L3 demo）                                                                                                                                                                                                                               | 生产（L2+L1）                                                                                                                    |
| ------------------------------ | ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| 监控 `dashboard`               | 筛选 → KPI 行 → 主图 → 明细表       | 7 个 dashboard 子块（Chat / Exercise / PaymentMethod / Payments / Revenue / Subscriptions / TeamMembers）；L1 `Avatar` `Badge` `Button` `Card` `ChartContainer` `ChartTooltip` `ChartTooltipContent` `Checkbox` `Input` `Label` `Select` `Table` | L2 `MetricCards`（或 admin-composites 的 `SectionCards`）；筛选 `Input`+`Select`；图表 `ChartContainer`；明细 `Table`            |
| 列表 `workspace-list`          | SceneIntro → 筛选栏 → 表格 → 分页   | `SceneIntro` `MetricCards` `TableCard`；L1 `Button` `Card` `Input` `Select`                                                                                                                                                                      | L1 `Table` + `@tanstack/react-table` 自建列；筛选 `Input`+`Select`；分页 `Pagination`；行选 / 批量见下节                         |
| 详情 `record-detail`           | 头部 → 元数据网格 → 相关区 → 操作栏 | `SceneIntro` `InfoListCard` `TableCard`（纯 L2 组合）                                                                                                                                                                                            | L2 `InfoListCard`；`Card` 容器 / `Table` 明细 / `Separator` 分段 / `Badge` 状态 / `Button` 操作 / `Tabs` 页签；操作弹窗 `Dialog` |
| 向导 / 表单 `reporting-wizard` | 步骤指示 → 分步表单 → 吸底操作栏    | `SceneIntro` `InfoListCard`；L1 `Button` `Card` `Input` `Table` 族                                                                                                                                                                               | `Form`+`FormField`+`FormLabel`+react-hook-form+zod；`Card` 容器；字段 `Input`/`Select`；放弃确认 `AlertDialog`                   |
| 审批 `approval-review`         | 说明 → diff 表 + 上下文 → 决策栏    | `SceneIntro` `InfoListCard` `TableCard`；L1 `Badge` `Button` `Card` `Textarea`                                                                                                                                                                   | `Table`+`Badge`+`Button`+`Textarea`+`Label`（diff 表自组）；决策栏 `Card`；二次确认 `AlertDialog`                                |
| 集成 `integration-health`      | 摘要指标 → 连接器表 → 行操作        | `SceneIntro` `MetricCards` `TableCard`；L1 `Badge` `Button` `Card`                                                                                                                                                                               | L2 `MetricCards`；连接器表 `Table`+`Badge`；行操作 `Button`/`DropdownMenu`；详情 `Sheet`                                         |
| 设置 `policy-settings`         | 分组表单 → 开关 → 保存栏            | `SceneIntro` `InfoListCard`；L1 `Card` `Checkbox` `Label`                                                                                                                                                                                        | `Card` 分组 + `Switch`/`Checkbox` + `Accordion`/`Tabs`；`Label` 标签；保存反馈 `Toaster`                                         |

L2 `DataTable` 是 showcase demo 形态（列写死，props 收 `z.infer`），不要复用到业务列表。L3 场景块（SceneIntro 等）只用于 catalog 演示页；生产 CRUD 用 feature 级组合（上表生产列，不用 L3 块）。

> **catalog 列 = scene-view 的实际组合**（`packages/scene-catalog/src/scene-views/<id>-scene-view.tsx`，
> dashboard 在同目录 `dashboard/`）——照着写 demo 不会跑偏。
> **生产列 = 业务页面实际用的那套**（CRUD 参照 `examples/order-admin/src/`），
> 与 demo 不同：demo 用 L2/L3 块，业务页用 feature 级组合。

### 三态与反馈（所有 ToB 场景都要，spec「审计与状态」节的落地）

spec 的「审计与状态」节要求 `loading` / `empty` / `error` 三态，但**只给语义不给组件**——
落地时按这三件套选，别自己发明：

| 态      | 组件                                        | 要点                                               |
| ------- | ------------------------------------------- | -------------------------------------------------- |
| loading | `Skeleton`（列表行 / 卡片占位）             | 不要用整页 spinner 挡住筛选栏                      |
| empty   | `Empty` + `EmptyTitle` + `EmptyDescription` | 空态要有**引导文案**（去做什么），不是「暂无数据」 |
| error   | `Alert` + `AlertTitle` + `AlertDescription` | 必须带**重试**入口                                 |

`Toaster` 挂上才有 toast；`toast` 本身来自 **`sonner` 包**（`import { toast } from "sonner"`），
只做**操作反馈**（成功 / 部分失败），不替代 error 态。
未挂 `Toaster` 的树里 toast 会静默 no-op —— 见 [usage.md](./usage.md) 第四个易踩点。

### `Dialog` 与 `AlertDialog` 不是一个东西

| 用 `Dialog`                  | 用 `AlertDialog`                  |
| ---------------------------- | --------------------------------- |
| 普通输入 / 表单弹窗          | **二次确认**（破坏性、不可逆）    |
| 例：详情页「申请退款」填原因 | 例：批量退款 / 批量取消的最终确认 |
| 有「取消 / 提交」两个按钮    | 只有「取消 / 危险操作」           |

两者都属 `overlay` category。**表里没列到的组件按下面「表里没列到的，按 category 补」三步走。**

### 表里没列到的，按 category 补

速查表给的是**首选组合，不是白名单**。某个组件没出现在上表，**不等于库里没有**：

1. **先查有没有**：查 **`packages/ui/src/components/ui/<kebab-case>.tsx`** 这个文件在不在，
   在就是 `@innate/ui` 已有的 primitive——**直接用**，写法照
   `examples/web-showcase/src/components/blocks/<slug>-demo.tsx` 抄（slug 对应见 [usage.md](./usage.md)）。

   > **别按组件名去 grep `packages/ui/src/index.ts`。** 那个文件是 `export *` 汇总导出，
   > 写的是 kebab-case 的路径行（`export * from "./components/ui/slider"`）——
   > **按 `Slider` 搜搜不到**。实测 showcase 的 54 个组件，
   > `packages/ui/src/index.ts` 里**没有一行**是按组件名具名导出的，
   > 全靠 `export *` 转发；按名字搜会误判成「库里没有」，接着走 ③ 就是造重复件。
   > 换算：`Slider` → `slider`，`InputOTP` → `input-otp`，`HoverCard` → `hover-card`。
   > 也可直接查 showcase：`examples/web-showcase/src/app/components/routes.ts` 的
   > `componentRoutes[]` 里 `name` + `description` + `category` 齐全，**54 个组件都在**。

2. **按 category 找等价件**：分类以 `examples/web-showcase/src/app/components/routes.ts` 的
   `componentRoutes[].category` 为准（成员清单以该文件为准），典型落位：

   | category     | 典型成员（节选）                                                                                                                | ToB 场景里通常出现在                                                                       |
   | ------------ | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
   | `forms`      | `Input` `InputGroup` `Select` `Checkbox` `RadioGroup` `Switch` `Label` `Textarea` `Field` `Form` `Calendar` `Slider` `InputOTP` | 筛选栏（**区间筛选用 `Slider`**）/ 弹窗里的参数口径（**一次性验证码用 `InputOTP`**）/ 表单 |
   | `overlay`    | `Dialog` `AlertDialog` `Sheet` `Drawer` `Popover` `Tooltip` `DropdownMenu` `ContextMenu` `Accordion` `Collapsible` `HoverCard`  | 二次确认 / 行操作菜单 / 折叠区 / **悬停预览（`HoverCard`）**                               |
   | `actions`    | `Button` `ButtonGroup` `Toggle` `ToggleGroup`                                                                                   | 主操作 / 批量动作条 / 视图切换                                                             |
   | `data`       | `Table` `Badge` `Item` `Avatar` `ChartContainer`                                                                                | 表格 / 状态标 / 列表项 / 图表                                                              |
   | `feedback`   | `Alert` `Toaster` `Empty` `Skeleton` `Spinner` `Progress` `Kbd`                                                                 | 空态 / 加载态 / 错误提示 / 进度 / **快捷键提示（`Kbd`）**                                  |
   | `layout`     | `Card` `Separator` `ScrollArea` `ResizablePanelGroup` `AspectRatio`                                                             | 容器 / 分隔线 / 滚动区 / **可拖拽分栏（`ResizablePanelGroup`）**                           |
   | `navigation` | `Tabs` `Breadcrumb` `Pagination` `Command`                                                                                      | 页签 / 面包屑 / 分页 / 命令面板                                                            |

   > **「典型成员」是节选，「ToB 场景里通常出现在」是典型用法——两者都不是准入白名单。**
   > 某个组件没被列进典型用法，**不代表它不适用**：先按 category 在 showcase 里把同类的都过一遍，
   > 再判断有没有等价件。
   > 表里**故意没列**的几个（按 showcase 的 slug 指）：`layout` 的 `sidebar` / `direction`、
   > `navigation` 的 `menubar` / `navigation-menu` / `carousel`——
   > 它们在 ToB 管理面里通常不出现（`sidebar` 是 **app-shell 那套**，
   > 插件里别再造一套壳，spec 里说的「校验侧栏 / 风险侧栏」是**版式概念**不是它）。
   > 但**库里都有**（见第 ① 步的查法），**别重复造**。

3. **确实没有等价物**，才委派 `fe-ui` 新建 primitive。

> **「速查表没列到」≠「库里没有」。** 把已有组件当成缺的去新建 = 造重复件
> （`fe-page` 禁忌里「引入已有等价方案」那条）。
> 用了速查表以外的组件时，**在实现报告里登记一行**：组件名 / 用在哪个场景 / 为什么表里没列。
> 这条登记就是给本表补条目的输入——补进来的组件下次直接命中表。

## 列表的批量操作

行选 → 批量入口 → 二次确认，三段各有惯例（完整实现见 `examples/order-admin/src/components/orders/orders-table.tsx`）：

- **行选**：列表首列加 `Checkbox`；表头复选框管「当前筛选结果里的可选项」，部分选中用 `indeterminate`。
- **不可选项**：谓词判定为不可操作的行，勾选框 disabled（并带 `aria-label` 说明原因），**不进批量集合**。
- **批量入口**：有选中项时出现批量操作条（`已选 N 项` + `DropdownMenu` 或按钮）；选择态留在表格组件内部，页面只接回调（如 `onBulkCancel`）并持有确认弹窗。
- **二次确认**：`AlertDialog`，列出将要操作的条目（超出 5 条只预览前 5 条）；部分失败时用 `toast.warning` 列出被跳过的 id 与原因。
- **参数口径**：批量动作常要用户选一个口径（导出范围 / 退款原因 / 催办方式）。二次确认弹窗里用
  `RadioGroup` + `RadioGroupItem`，标签用 `Label`（`htmlFor` 关联，先例
  `examples/order-admin/src/components/review/review-decision-panel.tsx`）；
  在 `Form`（react-hook-form）里则用 `FormField` + `FormLabel`。
