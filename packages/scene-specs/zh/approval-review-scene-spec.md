---
id: approval-review
last_updated: 2026-11-15
personas: [manager, auditor]
depends_on_patterns:
  - pattern-detail-layout
category: approval
intent: govern
demo_route_admin_tanstack: /approval-review
demo_route_admin_nextjs: /approval-review
---

# Approval Review 场景规范

## 场景目标

- **解决什么问题：** 审批流、差异比对、审批记录留痕、审核意见和最终处置决策的标准布局。
- **成功标准：** 审核人一眼看清「改了什么、风险多大、谁处理过、我的决策选项」，且决策动作不被滚动带走。
- **Use when：** 用户需要对他人提交的内容做出通过 / 退回判断。
- **Avoid when：** 仅需阅读单条记录（用 record-detail）或批量处理（用 workspace-list）。

## 标准组件树

```tsx
<ApprovalReviewSceneView>
  <DecisionResult />     {/* 批准后置顶：变更详情 + 无变更内容 */}
  <SceneIntro title="Approval Review 审核样板" chips={['Approval', 'Diff', 'Comment', 'Decision']} />
  <div className="grid xl:grid-cols-[1.1fr_0.9fr]">
    <TableCard title="变更差异概览" description="左侧主区聚焦差异条目、风险程度和影响范围。"
      headers={['字段', '原值', '新值', '风险级别']}
      rows={[['排放因子版本', '2025.10', '2026.02', '中'], ['天然气用量', '12,440 Nm³', '12,980 Nm³', '高'], ...]} />
    <InfoListCard title="审核上下文"
      items={[{ label: '提交人', value: '王晨' }, { label: '提交时间', value: '今天 09:16' },
              { label: '审批 SLA', value: '24 小时' }, { label: '当前结论', value: '待审批意见' }]} />
  </div>
  <Card> {/* 审批记录列表 */}
    <CardHeader><CardTitle>审批记录</CardTitle></CardHeader>
    <CardContent className="flex flex-col gap-2">
      {approvalRecords.map((record) => (
        <Badge variant={actionVariant(record.action)}>{record.actionLabel}</Badge>
        // 提交 / 备注 / 退回 / 批准，含操作人、时间与原因，按时间正序
      ))}
    </CardContent>
  </Card>
  <Card>
    <CardHeader><CardTitle>审批动作区</CardTitle></CardHeader>
    <CardContent className="flex items-center justify-end gap-2">
      <Button variant="outline">退回补充</Button>  {/* 展开原因输入，退回原因必填 */}
      <Button variant="outline">追加备注</Button>
      <Button>批准变更</Button>  {/* 批准后 DecisionResult 置顶出现 */}
    </CardContent>
  </Card>
</ApprovalReviewSceneView>
```

## 页面结构

| 区块             | 必需 | 说明                                                           |
| ---------------- | ---- | -------------------------------------------------------------- |
| Decision Result  | 按需 | 批准后置顶展示：有变更明细 + 明确「无变更」内容清单            |
| Header           | 是   | 提交人、SLA、状态，交代审批上下文和当前节点                    |
| Main             | 是   | 差异对比 / 影响范围（`TableCard`），把需要判断的内容放在主视区 |
| Side Panel       | 推荐 | 意见与上下文（`InfoListCard`），决策后就地更新当前结论         |
| Approval Records | 是   | 审批动作列表：提交 / 备注 / 退回 / 批准，按时间正序留痕        |
| Actions          | 是   | 批准、退回、追加备注，固定位置，避免随滚动丢失                 |
| Support          | 按需 | 锁定态与权限说明，明确当前能做与不能做的事                     |

## 推荐组合（基准 Demo）

- 首屏主叙事：变更差异概览表（原值 / 新值 / 风险级别），决策所需信息全部前置。
- 次要信息：右侧审核上下文（提交人、SLA、结论），补齐流程背景；决策后就地更新结论。
- 留痕：审批记录列表（提交 / 备注 / 退回 / 批准 + 原因）紧随主区，按时间正序。
- 决策反馈：批准后 DecisionResult 卡片置顶（变更明细 + 无变更清单），原布局保留。
- 下钻 / 详情：差异行点击查看更细的历史版本或影响范围。

## 审计与状态

- 待审批：当前节点等待处理 → 固定展示 SLA、提交人和差异摘要。
- 已退回：审批未通过，需要补充材料 → 保留退回原因与重新提交入口，退回动作落入审批记录。
- 升级处理：超时或高风险触发升级 → 高亮风险级别与责任链。
- 锁定态：审批完成或窗口关闭 → 只保留审计阅读和导出能力；审批记录完整留痕。

## 关键约束

- 差异对比必须成对出现（原值 / 新值），禁止只展示新值。
- 决策动作（批准 / 退回）与差异内容同屏可见，禁止需要滚动才能操作。
- 审批动作需要二次确认或操作反馈，禁止无提示的直接变更。
- 禁止无后端状态的纯 toast 批准：决策须追加到审批记录列表。
- 退回须填写原因（必填输入），备注可选；两者都落入审批记录。
- 无变更内容须显式列出清单，禁止留空让用户猜测。

## 验收清单

- [ ] 差异表 + 审核上下文 + 审批记录列表 + 审批动作区结构完整
- [ ] 风险级别在表格中有独立可读列
- [ ] 主操作（批准）有明确反馈（toast / 状态变化 / 审批记录追加）
- [ ] 批准后置顶出现变更详情与「无变更」清单，审核上下文保留

## 参考实现

| App            | 页面落地                                                     |
| -------------- | ------------------------------------------------------------ |
| admin-tanstack | `examples/admin-tanstack/src/pages/approval-review/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/approval-review/page.tsx`     |

权威实现（两个 app 共用）：`packages/scene-catalog/src/scene-views/approval-review-scene-view.tsx`
