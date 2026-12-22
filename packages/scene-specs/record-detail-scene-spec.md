---
id: record-detail
last_updated: 2026-08-18
personas: [analyst, auditor]
depends_on_patterns:
  - pattern-detail-layout
  - pattern-audit-readonly-banner
category: detail
intent: decide
demo_route_admin_tanstack: /record-detail
demo_route_admin_nextjs: /record-detail
---

# Record Detail 场景规范

## 场景目标

- **解决什么问题：** 单条业务记录的全景阅读，包括摘要、风险、审计线索和关联对象。
- **成功标准：** 第一屏回答三个问题：这是什么、当前状态如何、能否操作。
- **Use when：** 用户需要对单条记录做判断、复核或追责。
- **Avoid when：** 需要批量浏览与处理（用 workspace-list）。

## 标准组件树

```tsx
<RecordDetailSceneView>
  <SceneIntro title="Record Detail 详情样板" chips={['Detail', 'Summary', 'Risk', 'Audit']} />
  <div className="grid xl:grid-cols-[1.3fr_0.9fr]">
    <InfoListCard title="记录摘要" description="详情页第一屏优先回答“这是什么、当前处于什么状态、是否需要动作”。"
      items={[{ label: '记录名称', value: '...' }, { label: '当前状态', value: '审计只读期' }, ...]} />
    <InfoListCard title="风险与提醒"
      items={[{ label: '异常值', value: '2 项待复核' }, ...]} />
  </div>
  <TableCard title="审计时间线" headers={['时间', '事件', '操作人', '结果']} rows={...} />
</RecordDetailSceneView>
```

## 页面结构

| 区块       | 必需 | 说明                                                        |
| ---------- | ---- | ----------------------------------------------------------- |
| Header     | 是   | 名称、状态、主操作，第一屏回答这是什么、现在怎样、能做什么  |
| Summary    | 是   | 关键字段摘要（`InfoListCard`），展示核心属性和当前结论      |
| Side Panel | 推荐 | 风险、审计、关联信息，放置辅助判断信息与次级动作            |
| Main       | 是   | 明细、附件、时间线（`TableCard`），承载最主要的业务内容阅读 |
| Support    | 按需 | 只读态 / 锁定态提示，说明当前页面行为边界                   |

## 推荐组合（基准 Demo）

- 首屏主叙事：记录摘要 + 风险与提醒双栏，先给结论再给细节。
- 次要信息：审计时间线承载操作留痕，回答「发生过什么、谁做的」。
- 下钻 / 详情：时间线行或关联对象链接进入更深层页面。

## 审计与状态

- 加载中：详情字段与关联对象尚未完整返回 → 摘要区先占位，次级区域渐进加载。
- 只读态：审计期或权限限制下不可修改 → 保留备注、附件或变更申请入口。
- 归档态：对象已失效或进入历史期 → 强调历史只读和引用来源。
- 关系缺失：关联对象不存在或权限受限 → 给出缺失原因和恢复路径。

## 关键约束

- 第一屏必须回答「是什么 / 什么状态 / 能做什么」，禁止只有字段堆砌。
- 只读期不隐藏编辑意图，而是提供变更申请 / 备注等合规入口。
- 审计时间线按时间倒序，操作人、结果字段不可缺失。

## 验收清单

- [ ] 摘要 + 风险/审计信息 + 时间线三段结构完整
- [ ] 只读/归档状态有明确视觉与文案提示
- [ ] 审计时间线包含时间、事件、操作人、结果四列

## 参考实现

| App            | 页面落地                                                   |
| -------------- | ---------------------------------------------------------- |
| admin-tanstack | `examples/admin-tanstack/src/pages/record-detail/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/record-detail/page.tsx`     |

权威实现（两个 app 共用）：`packages/scene-catalog/src/scene-views/record-detail-scene-view.tsx`
