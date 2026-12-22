---
id: reporting-wizard
last_updated: 2026-11-15
personas: [analyst]
depends_on_patterns:
  - pattern-wizard-stepper
category: wizard
intent: act
demo_route_admin_tanstack: /reporting-wizard
demo_route_admin_nextjs: /reporting-wizard
---

# Reporting Wizard 场景规范

## 场景目标

- **解决什么问题：** 多步骤填报、建模初始化、复杂配置和提交前校验流程。
- **成功标准：** 用户在任何一步都知道自己在哪、下一步要做什么、当前填写质量如何。
- **Use when：** 任务必须按固定顺序完成且跨多个步骤。
- **Avoid when：** 单表单即可完成（用普通 Card 表单）或需要浏览批量记录（用 workspace-list）。

## 标准组件树

```tsx
<ReportingWizardSceneView>
  <SceneIntro
    title="Reporting Wizard 向导样板"
    chips={["Wizard", "Validation", "Preview", "Submit"]}
  />
  <Card>
    <CardHeader>
      <CardTitle>步骤导航</CardTitle>
    </CardHeader>
    <CardContent>
      {/* 可点击步骤序列：步骤间以箭头（ChevronRight）指示流程方向，
          当前步用 default variant 高亮，点击任意步骤自由切换：
          1.选择边界 → 2.配置口径 → 3.补齐数据 → 4.预览结果 → 5.提交审批 */}
    </CardContent>
  </Card>
  <div className="grid xl:grid-cols-[1.2fr_0.8fr]">
    <Card>
      <CardHeader>
        <CardTitle>当前步骤：{step.title}</CardTitle>
      </CardHeader>
      <CardContent>
        {/* 当前步主体：结构化表单 / 预览表格，切换步骤时整体替换 */}
        {/* Footer Actions：保存草稿 + 上一步 + 下一步（末步为提交审批） */}
      </CardContent>
    </Card>
    <InfoListCard
      title={step.checkTitle}
      description="右侧固定显示校验结果、缺失项和建议动作（随步骤切换）。"
      items={[
        { label: "缺失字段", value: "2 项" },
        { label: "异常口径", value: "1 项需确认" },
        { label: "预计提交时间", value: "8 分钟后" },
        { label: "审批路径", value: "分析师 → 审核经理" },
      ]}
    />
  </div>
</ReportingWizardSceneView>
```

## 页面结构

| 区块           | 必需 | 说明                                                   |
| -------------- | ---- | ------------------------------------------------------ |
| Stepper        | 是   | 步骤导航，明确流程进度并支持已完成步骤回溯             |
| Main Form      | 是   | 当前步骤表单，聚焦当前任务，不让用户在多个区域来回切换 |
| Side Summary   | 推荐 | 校验结果 / 风险提示，实时反馈当前填写质量              |
| Footer Actions | 是   | 保存草稿、上一步、下一步、提交，统一流程动作入口       |
| Result         | 按需 | 摘要确认页，提交前完成最终确认和风险告知               |

## 推荐组合（基准 Demo）

- 首屏主叙事：步骤导航 + 当前步骤表单，任务路径一眼可见。
- 次要信息：右侧提交前检查，实时反馈缺失项与异常口径。
- 下钻 / 详情：校验失败项支持跳转定位到对应输入。

## 审计与状态

- 草稿中：尚未完成全部步骤 → 允许保存草稿并记录最近编辑时间。
- 校验失败：字段、步骤或跨表关系不满足规则 → 聚焦错误并支持跳转定位。
- 冲突提醒：他人已修改同一对象或模板已更新 → 提示差异并要求确认。
- 提交成功：流程进入下一节点 → 展示结果摘要与后续动作。

## 关键约束

- 当前步骤表单只承载当前步骤的字段，禁止一屏堆完所有步骤。
- 校验结果必须与具体字段/步骤关联，禁止只有「有 N 项错误」的笼统提示。
- 保存草稿、下一步等主操作位置固定，不随内容滚动。

## 验收清单

- [ ] 步骤导航完整覆盖全流程（5 步示例）
- [ ] 当前步骤与侧边校验区并排展示
- [ ] 主操作（保存草稿 / 下一步）有明确反馈

## 参考实现

| App            | 页面落地                                                      |
| -------------- | ------------------------------------------------------------- |
| admin-tanstack | `examples/admin-tanstack/src/pages/reporting-wizard/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/reporting-wizard/page.tsx`     |

权威实现（两个 app 共用）：`packages/scene-catalog/src/scene-views/reporting-wizard-scene-view.tsx`
