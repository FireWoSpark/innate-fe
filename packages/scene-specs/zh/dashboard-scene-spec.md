---
id: dashboard
last_updated: 2026-08-18
personas: [operator, manager]
depends_on_patterns:
  - pattern-kpi-cards
category: dashboard
intent: monitor
demo_route_admin_tanstack: /specific/dashboard
demo_route_admin_nextjs: /specific/dashboard
---

# Dashboard 场景规范

## 场景目标

- **解决什么问题：** 让用户在单屏内快速掌握整体运行状态，并在发现问题后进入具体分析或处理页面。
- **成功标准：** 首屏 5 秒内能回答「整体如何、异常在哪、该去哪里处理」。
- **Use when：** 用户需要指标总览、趋势对比、结构分析和异常下钻。
- **Avoid when：** 主任务是浏览一批同质记录（用 workspace-list）或进行单条深度阅读（用 record-detail）。

## 标准组件树

```tsx
<DashboardSceneView>
  <div className="grid md:grid-cols-3">
    <DashboardTeamMembers />
    <DashboardSubscriptions />
    <DashboardRevenue />
  </div>
  <div className="grid md:grid-cols-3">
    <DashboardChat /> {/* 1 列 */}
    <DashboardExercise /> {/* 占 2 列 */}
  </div>
  <div className="grid md:grid-cols-3">
    <DashboardPayments /> {/* 占 2 列 */}
    <DashboardPaymentMethod />
  </div>
</DashboardSceneView>
```

## 页面结构

| 区块     | 必需 | 说明                                                                            |
| -------- | ---- | ------------------------------------------------------------------------------- |
| Header   | 是   | 标题、范围、主操作，解释业务主题与当前分析范围                                  |
| Controls | 按需 | 时间、维度、筛选器，切换观察视角和分析口径                                      |
| Summary  | 是   | KPI 卡片组，让用户首屏快速判断整体状态（参考 `DashboardRevenue` 的指标 + 趋势） |
| Main     | 是   | 趋势图 / 结构图 / 主视图，承载核心分析和异常判断                                |
| Details  | 按需 | 下钻表格或明细卡，支持进一步定位问题和进入下一层页面                            |

## 推荐组合（基准 Demo）

- 首屏主叙事：三列 KPI / 汇总卡（团队、订阅、收入）一眼给出整体水位。
- 次要信息：工作台 / 分析类模块（聊天、任务），与主叙事同屏但弱化层级。
- 下钻 / 详情：支付流水与支付方式等明细卡，提供进入下一层页面的入口。

## 审计与状态

- 加载中：指标和图表尚未返回 → 展示骨架屏与最近更新时间占位。
- 无数据：当前筛选条件下没有可分析对象 → 提供调参建议与回到默认口径。
- 数据滞后：同步时间超过阈值 → 显示 freshness 提示并提供排查入口。
- 异常告警：关键指标越限或波动异常 → 高亮异常卡片并支持下钻。

## 关键约束

- 首屏必须回答「整体如何」，禁止用空图表占位。
- KPI 卡片与趋势图属于不同职责，勿将两者混为一个静态卡片。
- 所有下钻点需要指向真实存在的目标页面，禁止「点了没反应」的假入口。

## 验收清单

- [ ] 三行卡片网格可映射到标准组件树
- [ ] 每个摘要卡包含「数值 + 变化/说明」两层信息
- [ ] 至少一个模块支持本地交互（如团队成员角色切换）
- [ ] 间距使用 `gap-*` 与 `--spacing-section` token

## 参考实现

| App            | 页面落地                                                        |
| -------------- | --------------------------------------------------------------- |
| admin-tanstack | `examples/admin-tanstack/src/pages/specific/dashboard/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/specific/dashboard/page.tsx`     |

权威实现（两个 app 共用）：`packages/scene-catalog/src/scene-views/dashboard/dashboard-scene-view.tsx` （卡片同目录 `packages/scene-catalog/src/scene-views/dashboard/`）
