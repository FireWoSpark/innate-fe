---
id: integration-health
last_updated: 2026-08-18
personas: [operator, admin]
depends_on_patterns:
  - pattern-kpi-cards
  - pattern-list-table
category: integration
intent: integrate
demo_route_admin_tanstack: /integration-health
demo_route_admin_nextjs: /integration-health
---

# Integration Health 场景规范

## 场景目标

- **解决什么问题：** 接入健康监控、同步告警、失败重试和接口运营看板。
- **成功标准：** 用户先看整体健康度，再定位到具体失败连接器并完成排障。
- **Use when：** 系统依赖多个外部数据源（IoT、ERP、SFTP、API），需要统一监控同步状态。
- **Avoid when：** 只关注单条数据问题（用 record-detail）。

## 标准组件树

```tsx
<IntegrationHealthSceneView>
  <SceneIntro
    title="Integration Health 集成样板"
    chips={["Integration", "Sync", "Alert", "Freshness"]}
  />
  <MetricCards
    items={[
      {
        label: "运行中连接器",
        value: "18",
        hint: "其中 15 个过去 24 小时无异常",
      },
      { label: "同步成功率", value: "98.4%", hint: "过去 7 日平均值" },
      { label: "待处理告警", value: "4", hint: "2 个为高优先级" },
    ]}
  />
  <TableCard
    title="连接器状态"
    description="统一展示 ERP、IoT、文件导入等来源的同步健康度。"
    headers={["连接器", "来源系统", "最近同步", "状态", "操作"]}
    rows={[
      ["ERP-Production", "SAP", "今天 08:55", "健康", "查看日志"],
      ["IoT-Meter-East", "MQTT Gateway", "今天 08:48", "延迟", "重试"],
      ["Finance-Upload", "SFTP", "今天 07:20", "失败", "排障"],
      ["ESG-Supplier", "API", "昨天 23:10", "健康", "查看详情"],
    ]}
  />
</IntegrationHealthSceneView>
```

## 页面结构

| 区块    | 必需 | 说明                                                                |
| ------- | ---- | ------------------------------------------------------------------- |
| Summary | 是   | 连接器总览指标（`MetricCards`），优先判断整体接入健康度             |
| Main    | 是   | 连接器状态列表（`TableCard`），统一查看来源系统、同步时间和失败状态 |
| Details | 按需 | 失败原因与重试，提供排障入口和最近同步日志                          |
| Support | 按需 | 数据新鲜度规则，解释健康度和成功率口径                              |

## 推荐组合（基准 Demo）

- 首屏主叙事：三个总览指标（运行中连接器 / 成功率 / 告警），一眼判断整体健康。
- 次要信息：连接器状态表，逐行展示来源系统、最近同步、状态与操作。
- 下钻 / 详情：失败 / 延迟行通过「排障 / 重试」进入日志或重试流程。

## 审计与状态

- 健康：同步稳定、无异常 → 显示最近成功时间和成功率。
- 延迟：同步未按时完成但任务仍可恢复 → 提示影响范围并允许重试。
- 失败：最近一次任务失败或凭证失效 → 展示错误原因、日志和排障动作。
- 重试中：系统正在自动恢复 → 说明重试次数与下一次执行时间。

## 关键约束

- 健康度指标口径（如成功率窗口）需在页面说明，禁止只有数字没有口径。
- 状态列需「颜色 + 文案」双通道，禁止单靠颜色区分。
- 失败连接器必须提供排障入口（日志 / 重试），禁止只标记不处理。

## 验收清单

- [ ] 总览指标 + 连接器状态表结构完整
- [ ] 状态列包含健康 / 延迟 / 失败 / 重试中四类
- [ ] 失败与延迟行有对应操作（重试 / 排障）

## 参考实现

| App            | 页面落地                                                        |
| -------------- | --------------------------------------------------------------- |
| admin-tanstack | `examples/admin-tanstack/src/pages/integration-health/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/integration-health/page.tsx`     |

权威实现（两个 app 共用）：`packages/scene-catalog/src/scene-views/integration-health-scene-view.tsx`
