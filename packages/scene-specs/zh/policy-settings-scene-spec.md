---
id: policy-settings
last_updated: 2026-08-18
personas: [admin, governance]
depends_on_patterns: []
category: settings
intent: configure
demo_route_admin_tanstack: /policy-settings
demo_route_admin_nextjs: /policy-settings
---

# Policy Settings 场景规范

## 场景目标

- **解决什么问题：** 组织级默认策略、审计规则、单位偏好、通知和发布开关的统一配置。
- **成功标准：** 用户明确知道每条策略影响谁、当前生效配置是什么、改动是否有风险。
- **Use when：** 需要集中管理影响整个组织行为的规则与开关。
- **Avoid when：** 面向单个对象的偏好设置（单条记录内完成即可）。

## 标准组件树

```tsx
<PolicySettingsSceneView>
  <SceneIntro
    title="Policy Settings 配置样板"
    chips={["Settings", "Policy", "Governance", "Org Default"]}
  />
  <div className="grid xl:grid-cols-[1fr_1fr]">
    <Card>
      <CardHeader>
        <CardTitle>组织级策略</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Checkbox + Label 列表 */}
        <Label>
          <Checkbox checked />
          组织级默认单位生效于所有 Dashboard 与报表
        </Label>
        <Label>
          <Checkbox checked />
          审计只读期允许变更申请与备注补充
        </Label>
        <Label>
          <Checkbox checked />
          历史期间锁定后仅允许导出与对比
        </Label>
        <Label>
          <Checkbox />
          高风险审批自动升级到治理管理员
        </Label>
      </CardContent>
    </Card>
    <InfoListCard
      title="当前生效配置"
      items={[
        { label: "显示单位", value: "tCO2e / MWh" },
        { label: "锁定周期", value: "月结后 T+3" },
        { label: "默认通知渠道", value: "站内 + 邮件" },
        { label: "默认审批链", value: "分析师 → 审核经理 → 管理员" },
      ]}
    />
  </div>
</PolicySettingsSceneView>
```

## 页面结构

| 区块         | 必需 | 说明                                                           |
| ------------ | ---- | -------------------------------------------------------------- |
| Header       | 是   | 配置名称、作用范围，先说清这套规则影响谁                       |
| Main         | 是   | 策略分组与配置项（`Checkbox` 列表），承载开关、规则和值输入    |
| Side Summary | 推荐 | 当前生效配置快照（`InfoListCard`），帮助用户确认改动前后的差异 |
| Support      | 按需 | 风险提示、变更日志，对高风险变更给出影响范围说明               |

## 推荐组合（基准 Demo）

- 首屏主叙事：组织级策略开关列表，逐条说明影响范围。
- 次要信息：右侧当前生效配置快照，让用户对照「改前 / 改后」。
- 下钻 / 详情：高风险开关展开影响范围与审批要求。

## 审计与状态

- 编辑草稿：尚未发布的新配置 → 允许比对当前生效版本。
- 风险变更：涉及权限、锁定或口径变化 → 必须提示影响范围与审批要求。
- 已生效：新配置已发布 → 展示生效时间与版本号。
- 可回滚：支持回退到历史版本 → 保留回滚说明与依赖检查。

## 关键约束

- 每条策略必须说明作用范围（影响谁），禁止裸开关。
- 生效配置快照与草稿并存展示，禁止只显示待改状态。
- 高风险变更必须触发确认或审批，禁止无提示直接生效。

## 验收清单

- [ ] 策略开关列表 + 生效配置快照双栏结构完整
- [ ] 每条策略文案说明其影响范围
- [ ] 主配置入口有保存 / 发布动作与反馈

## 参考实现

| App            | 页面落地                                                     |
| -------------- | ------------------------------------------------------------ |
| admin-tanstack | `examples/admin-tanstack/src/pages/policy-settings/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/policy-settings/page.tsx`     |

权威实现（两个 app 共用）：`packages/scene-catalog/src/scene-views/policy-settings-scene-view.tsx`
