---
id: workspace-list
last_updated: 2026-08-18
personas: [operator, analyst]
depends_on_patterns:
  - pattern-filterbar
  - pattern-kpi-cards
  - pattern-list-table
category: list
intent: act
demo_route_admin_tanstack: /workspace-list
demo_route_admin_nextjs: /workspace-list
---

# Workspace List 场景规范

## 场景目标

- **解决什么问题：** 以**筛选、排序、批量处理、进入详情**为核心的列表工作台（台账、订单、资产、工单）。
- **成功标准：** 用户能快速缩小范围、识别异常行、执行批量动作或打开详情。
- **Use when：** 主任务是浏览与处理一批同质记录。
- **Avoid when：** 单条深度阅读（用 record-detail）或多步创建（用 reporting-wizard）。

## 标准组件树

```tsx
<WorkspaceListSceneView>
  <SceneIntro title="Workspace 列表样板" chips={['List', 'Filterbar', 'Batch Action', 'Table']} />
  <Card>
    <CardHeader><CardTitle>筛选与操作区</CardTitle></CardHeader>
    <CardContent>
      {/* 左：搜索 Input + 时间范围 Select + 高级筛选 */}
      {/* 右：批量分配 + 导入数据（主操作） */}
    </CardContent>
  </Card>
  <MetricCards
    items={[
      { label: '待处理记录', value: '128', hint: '较昨日新增 14 条' },
      { label: '异常记录', value: '9', hint: '需优先处理高风险项' },
      { label: '自动归档率', value: '82%', hint: '本月比上月提升 6%' },
    ]}
  />
  <TableCard title="记录列表" headers={['记录名称', '负责人', '状态', '更新时间', '来源']} rows={...} />
</WorkspaceListSceneView>
```

## 页面结构

| 区块              | 必需 | 说明                                                    |
| ----------------- | ---- | ------------------------------------------------------- |
| `SceneIntro`      | 推荐 | 场景说明与 pattern chips                                |
| `FilterActionBar` | 是   | 搜索、时间/状态筛选、高级筛选、导入/批量操作            |
| `SummaryMetrics`  | 可选 | 3 个以内 KPI（待处理、异常、比率），用 `MetricCards`    |
| `RecordTable`     | 是   | 主列表；行内状态、负责人、来源、进入详情（`TableCard`） |

## 推荐组合（基准 Demo）

- 首屏主叙事：筛选与操作区 + 记录列表，浏览和处理是唯一主线。
- 次要信息：`MetricCards` 只做规模与异常提示，不抢表格主叙事。
- 下钻 / 详情：行点击或操作列进入 record-detail。

## 审计与状态

- 空列表：首次开通或无记录 → 给出创建、导入或放宽筛选入口。
- 批量处理中：导入、分配、导出等异步任务运行中 → 明确进度与可撤销边界。
- 筛选无结果：检索条件过严或数据缺失 → 保留筛选条件并推荐放宽路径。
- 只读 / 受限：当前角色不可编辑或期间已锁定 → 隐藏批量写操作，仅保留查看。

## 关键约束

- 禁止只有搜索框 + 空表格的「假列表」。
- 批量操作需有选中态或明确作用范围。
- 状态列需可读（颜色 + 文案，不单靠颜色）。

## 验收清单

- [ ] 筛选 + 表格 + 至少一个批量/主操作
- [ ] `MetricCards` 不抢表格主叙事
- [ ] 表格列包含：名称、负责人、状态、更新时间、来源
- [ ] 参考实现存在：`packages/scene-catalog/src/scene-views/workspace-list-scene-view.tsx`

## 参考实现

| App            | 页面落地                                                    |
| -------------- | ----------------------------------------------------------- |
| admin-tanstack | `examples/admin-tanstack/src/pages/workspace-list/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/workspace-list/page.tsx`     |

权威实现（两个 app 共用）：`packages/scene-catalog/src/scene-views/workspace-list-scene-view.tsx`
