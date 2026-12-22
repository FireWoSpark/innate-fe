# 具体场景实现补齐 Todo

> 建立于 2026-11-15 · 触发来源：评审反馈「侧栏里这类入口其实都没有实现」
> 关联：[02 文档](./02-shadcn-composition-ecosystem.md)（生态调研与可参考的开源实现）

## 1. 诊断结论

核查 `packages/scene-catalog/src/scene-catalog-base.ts` 与 examples 侧实现后确认，缺口是系统性的：

| 指标                          | 数值                                                                                                                  |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| catalog 收录的具体场景        | **79**                                                                                                                |
| 分区 / 导航组                 | 11 / 27                                                                                                               |
| 有专用 Demo 的场景            | **1**（`notification-center`）                                                                                        |
| 只复用基准 Pattern 视图的场景 | **66**                                                                                                                |
| 只渲染「参考态骨架」的场景    | **12**                                                                                                                |
| 基准 Pattern                  | 7（dashboard、workspace-list、record-detail、reporting-wizard、approval-review、integration-health、policy-settings） |

也就是说：**侧栏暴露了 79 个入口，真实可用的是 7 个 Pattern 视图 + 1 个专用 Demo**。用户点进「AI Copilot 侧栏」看到的是通用记录详情，这正是反馈里"其实都没有实现"的来源。

`supportLevel`（Ready 40 / Extend 29 / Reference 10）是 catalog **自己声明的成熟度**，与"有没有实现"是两回事：现状里的 66 个复用里，Ready 与 Extend 都有。

## 2. 判定口径

| 现状             | 判据                                                       | 数量 | 用户点进去的观感 |
| ---------------- | ---------------------------------------------------------- | ---- | ---------------- |
| 专用 Demo        | 独立 scene view + 业务语义 + 专用 mock                     | 1    | 名副其实         |
| 复用基准 Pattern | 有 `primaryPatternId`，路由到 Pattern 视图，业务语义未落地 | 66   | 通用列表 / 详情  |
| 参考态骨架       | 无 `primaryPatternId`，只渲染占位                          | 12   | 占位块           |

## 3. 补齐策略（四层，避免"一个场景一个页面"的线性爆炸）

### L0 —— 状态族：不是页面，是组件

`empty-state-system`、`loading-refresh`、`permission-denied`、`error-recovery`、`maintenance-announcement`、`search-no-results` 这 6 个场景本质是**状态**而非独立页面。

做法：沉淀成 `@innate/ui` 的状态件族（空态 / 错误 / 封禁 / 维护公告 / 零结果 / 加载态），在其他页面里以变体出现；catalog 保留一个「状态巡检」入口集中承载全部变体。

**结论：不建 6 个页面。** 这是本次成本最高收益最低的一块，必须先拆掉。

### L1 —— 骨架先行：先定归属，再谈内容

12 个无 Pattern 的场景先做归属判定（附录「归属 / 建议」列）：

- 需要新建 Pattern 的：`board`（列式看板）、`editor`（分栏编辑器）、`designer`（画布 + 属性面板，模板设计器与规则编排共用）、`chat`（会话 + 上下文面板）、`automation`（节点编排画布）
- 不需要新建 Pattern 的：`relation-map` 并入 `record-detail` 的关系 Tab；`identity-access` 属插件自带 auth layout，不占 Pattern 名额，沉淀为 `auth-shell` 组合件
- 落到 L0 状态族的：4 个 support 场景

**新建 Pattern 的准入门槛**（防止 Pattern 膨胀）：≥3 个场景复用，且无法用现有 Pattern 的 Tab / 变体表达，才允许新建。

### L2 —— 专用 Demo：把业务语义落地

每个场景补齐四件事：

1. 专用 scene view（或既有 Pattern + 场景变体）
2. 专用 mock（落在 `packages/scene-mocks`）
3. 业务字段、动作、状态机
4. **这个场景特有的 1–2 个组件**——真正的差异点通常只在这里

**验收口径**：隐去场景名后，熟悉该业务的人能认出是哪个业务；复用 Pattern 但字段 / 动作 / 布局存在业务含义差异算达标；只换标题文案不算。

### L3 —— 组合件沉淀

同一结构在第 2 个场景出现时，抽成 `packages/admin-composites` 的 PageTemplate 变体（"主区 + 右侧栏"、"多面板工作区"、"列表 + 抽屉详情"等），避免每个场景各写一遍。

## 4. 批次计划

| 批次   | 范围                                                                                  | 场景数 | 出口标准                                          |
| ------ | ------------------------------------------------------------------------------------- | ------ | ------------------------------------------------- |
| **P0** | L0 状态族（6）+ L1 骨架归属（8）+ AI 助手三件套（3）                                  | 17     | 侧栏不再有「点进去是占位」的入口；AI 助手整块可用 |
| **P1** | 其余 Extend 场景（编排视图、协作留痕、治理与运维等）                                  | 18     | 每个 Extend 场景有可辨识的业务差异点              |
| **P2** | Ready 场景的业务语义化（40 个复用场景的主体）                                         | 40     | 列 / 字段 / 动作与业务对齐，mock 专属             |
| **P3** | Reference 类剩余（`prompt-knowledge` / `evaluation-feedback` / `marketplace-plugin`） | 3      | 要么转 Ready，要么明确标为"参考案例"且不进主导航  |

优先级排序说明：P0 选 AI 助手，是因为它同时命中"入口显眼 + 当前完全是复用"两个问题；L0 状态族排在最前，是因为它一次拆掉 6 个伪页面。

## 5. 验收与抽查

- 侧栏每个入口都落到**专用 Demo 或状态件**，不再以「参考态骨架」作为终态
- 每个场景有专属 mock（不允许所有场景共用一份 mock 改标题）
- 抽查 10 个场景做"隐去名字"测试
- 每次补齐一个场景，同步更新本目录附录 A 的「现状」列

## 附录 A —— 全量场景清单（79）

批次列为建议顺序，非排期；「归属 / 建议」列对骨架场景给出新建或并入的判定。

| 章节         | 场景                | id                          | supportLevel | 现状             | 批次            | 归属 / 建议                                                          |
| ------------ | ------------------- | --------------------------- | ------------ | ---------------- | --------------- | -------------------------------------------------------------------- |
| 入口与导航   | 门户首页            | `portal-home`               | Ready        | 复用基准 Pattern | P2              | dashboard                                                            |
| 入口与导航   | 工作台切换          | `workspace-switcher`        | Ready        | 复用基准 Pattern | P2              | policy-settings                                                      |
| 入口与导航   | 全局搜索            | `global-search`             | Extend       | 复用基准 Pattern | P1              | workspace-list                                                       |
| 入口与导航   | 待办中心            | `todo-center`               | Ready        | 复用基准 Pattern | P2              | workspace-list                                                       |
| 入口与导航   | 通知中心            | `notification-center`       | Extend       | 专用 Demo        | 已完成          | workspace-list                                                       |
| 入口与导航   | 身份认证与 SSO      | `identity-access`           | Reference    | 参考态骨架       | P0（骨架）      | 插件自带 auth layout（不算 Pattern）；建议沉淀为 `auth-shell` 组合件 |
| 入口与导航   | 租户与组织选择      | `tenant-selector`           | Ready        | 复用基准 Pattern | P2              | policy-settings                                                      |
| 入口与导航   | 开通引导            | `onboarding-setup`          | Ready        | 复用基准 Pattern | P2              | reporting-wizard                                                     |
| 入口与导航   | 个人中心与偏好      | `personal-preferences`      | Ready        | 复用基准 Pattern | P2              | policy-settings                                                      |
| 分析与监控   | 经营驾驶舱          | `executive-dashboard`       | Ready        | 复用基准 Pattern | P2              | dashboard                                                            |
| 分析与监控   | 实时监控大盘        | `operational-monitor`       | Ready        | 复用基准 Pattern | P2              | dashboard                                                            |
| 分析与监控   | 报表中心            | `report-center`             | Ready        | 复用基准 Pattern | P2              | workspace-list                                                       |
| 分析与监控   | 多维下钻分析        | `drilldown-analysis`        | Extend       | 复用基准 Pattern | P1              | dashboard                                                            |
| 分析与监控   | 异常预警中心        | `alert-center`              | Ready        | 复用基准 Pattern | P2              | workspace-list                                                       |
| 分析与监控   | 目标与 KPI 追踪     | `goal-tracking`             | Ready        | 复用基准 Pattern | P2              | dashboard                                                            |
| 分析与监控   | 预测与模拟          | `forecast-simulation`       | Extend       | 复用基准 Pattern | P1              | dashboard                                                            |
| 工作台与列表 | 任务工作台          | `task-workbench`            | Ready        | 复用基准 Pattern | P2              | workspace-list                                                       |
| 工作台与列表 | 工单与案例队列      | `case-queue`                | Ready        | 复用基准 Pattern | P2              | workspace-list                                                       |
| 工作台与列表 | 主数据台账          | `master-data-list`          | Ready        | 复用基准 Pattern | P2              | workspace-list                                                       |
| 工作台与列表 | 项目组合列表        | `project-portfolio`         | Ready        | 复用基准 Pattern | P2              | workspace-list                                                       |
| 工作台与列表 | 看板协作            | `kanban-board`              | Extend       | 参考态骨架       | P0（骨架）      | 新建 Pattern `board`（列式看板 + 拖拽）                              |
| 工作台与列表 | 日历与排程          | `calendar-scheduling`       | Extend       | 复用基准 Pattern | P1              | workspace-list                                                       |
| 工作台与列表 | 文件与文档中心      | `file-center`               | Extend       | 复用基准 Pattern | P1              | workspace-list                                                       |
| 工作台与列表 | 地图与站点运营      | `map-operations`            | Extend       | 复用基准 Pattern | P1              | dashboard                                                            |
| 详情与档案   | 业务记录详情        | `business-record-detail`    | Ready        | 复用基准 Pattern | P2              | record-detail                                                        |
| 详情与档案   | 客户 / 供应商 360   | `customer-360`              | Ready        | 复用基准 Pattern | P2              | record-detail                                                        |
| 详情与档案   | 资产 / 设备档案     | `asset-profile`             | Ready        | 复用基准 Pattern | P2              | record-detail                                                        |
| 详情与档案   | 项目详情            | `project-detail`            | Ready        | 复用基准 Pattern | P2              | record-detail                                                        |
| 详情与档案   | 关系图谱视图        | `relation-map`              | Extend       | 参考态骨架       | P0（骨架）      | 并入 `record-detail` 的关系 Tab（不新建 Pattern）                    |
| 详情与档案   | 审计与时间线        | `audit-timeline`            | Ready        | 复用基准 Pattern | P2              | record-detail                                                        |
| 录入与编辑   | 新建向导            | `create-wizard`             | Ready        | 复用基准 Pattern | P2              | reporting-wizard                                                     |
| 录入与编辑   | 复杂表单编辑        | `complex-form-editor`       | Ready        | 复用基准 Pattern | P2              | reporting-wizard                                                     |
| 录入与编辑   | 批量导入            | `batch-import`              | Ready        | 复用基准 Pattern | P2              | reporting-wizard                                                     |
| 录入与编辑   | 字段映射与校验      | `data-mapping`              | Extend       | 复用基准 Pattern | P1              | reporting-wizard                                                     |
| 录入与编辑   | 分栏编辑器          | `split-editor`              | Extend       | 参考态骨架       | P0（骨架）      | 新建 Pattern `editor`（分栏编辑器 + 属性面板）                       |
| 录入与编辑   | 模板与表单设计器    | `template-builder`          | Extend       | 参考态骨架       | P0（骨架）      | 新建 Pattern `designer`（画布 + 属性面板）                           |
| 录入与编辑   | 规则编排画布        | `rule-builder`              | Extend       | 参考态骨架       | P0（骨架）      | 新建 Pattern `designer`（画布 + 属性面板）                           |
| 流程与审批   | 审批审核中心        | `approval-review-center`    | Ready        | 复用基准 Pattern | P2              | approval-review                                                      |
| 流程与审批   | 变更申请            | `change-request`            | Ready        | 复用基准 Pattern | P2              | approval-review                                                      |
| 流程与审批   | 差异比对 / 对账     | `reconciliation-compare`    | Ready        | 复用基准 Pattern | P2              | approval-review                                                      |
| 流程与审批   | 流程节点处理        | `workflow-task`             | Ready        | 复用基准 Pattern | P2              | approval-review                                                      |
| 流程与审批   | 发布上线            | `release-publishing`        | Extend       | 复用基准 Pattern | P1              | approval-review                                                      |
| 流程与审批   | SLA 与升级处理      | `sla-escalation`            | Ready        | 复用基准 Pattern | P2              | workspace-list                                                       |
| 协同与知识   | 评论与会话侧栏      | `comment-thread`            | Extend       | 复用基准 Pattern | P1              | record-detail                                                        |
| 协同与知识   | 即时协作会话        | `chat-collaboration`        | Extend       | 参考态骨架       | P0（骨架）      | 新建 Pattern `chat`（会话 + 上下文面板）                             |
| 协同与知识   | 会议纪要与行动项    | `meeting-notes`             | Extend       | 复用基准 Pattern | P1              | record-detail                                                        |
| 协同与知识   | 公告与通知发布      | `announcement-center`       | Extend       | 复用基准 Pattern | P1              | workspace-list                                                       |
| 协同与知识   | 知识库 / SOP 中心   | `knowledge-base`            | Ready        | 复用基准 Pattern | P2              | record-detail                                                        |
| 协同与知识   | 帮助中心            | `help-support`              | Ready        | 复用基准 Pattern | P2              | record-detail                                                        |
| 配置与治理   | 策略配置中心        | `policy-settings-center`    | Ready        | 复用基准 Pattern | P2              | policy-settings                                                      |
| 配置与治理   | 角色与权限管理      | `rbac-management`           | Ready        | 复用基准 Pattern | P2              | policy-settings                                                      |
| 配置与治理   | 组织与租户设置      | `organization-settings`     | Ready        | 复用基准 Pattern | P2              | policy-settings                                                      |
| 配置与治理   | 数据字典与枚举      | `data-dictionary`           | Ready        | 复用基准 Pattern | P2              | policy-settings                                                      |
| 配置与治理   | 模板与编号规则      | `template-governance`       | Extend       | 复用基准 Pattern | P1              | policy-settings                                                      |
| 配置与治理   | 审计与合规中心      | `audit-compliance`          | Ready        | 复用基准 Pattern | P2              | approval-review                                                      |
| 配置与治理   | 归档与保留策略      | `archive-retention`         | Extend       | 复用基准 Pattern | P1              | policy-settings                                                      |
| 配置与治理   | 版本与变更日志      | `version-change-log`        | Extend       | 复用基准 Pattern | P1              | workspace-list                                                       |
| 平台与运维   | 连接器目录          | `connector-directory`       | Ready        | 复用基准 Pattern | P2              | integration-health                                                   |
| 平台与运维   | 集成健康中心        | `integration-health-center` | Ready        | 复用基准 Pattern | P2              | integration-health                                                   |
| 平台与运维   | API 密钥与凭证      | `api-credentials`           | Ready        | 复用基准 Pattern | P2              | policy-settings                                                      |
| 平台与运维   | 事件 / Webhook 日志 | `event-webhook-log`         | Extend       | 复用基准 Pattern | P1              | integration-health                                                   |
| 平台与运维   | 作业调度中心        | `job-scheduler`             | Extend       | 复用基准 Pattern | P1              | workspace-list                                                       |
| 平台与运维   | 数据质量与新鲜度    | `data-quality-freshness`    | Ready        | 复用基准 Pattern | P2              | integration-health                                                   |
| 平台与运维   | 版本发布控制        | `release-control`           | Extend       | 复用基准 Pattern | P1              | policy-settings                                                      |
| 平台与运维   | 订阅与计费          | `billing-subscription`      | Ready        | 复用基准 Pattern | P2              | record-detail                                                        |
| 平台与运维   | 合同与许可          | `contract-license`          | Extend       | 复用基准 Pattern | P1              | record-detail                                                        |
| 平台与运维   | 应用市场 / 插件中心 | `marketplace-plugin`        | Reference    | 复用基准 Pattern | P3              | workspace-list                                                       |
| AI 与自动化  | AI Copilot 侧栏     | `ai-copilot`                | Extend       | 复用基准 Pattern | P0              | record-detail                                                        |
| AI 与自动化  | AI 任务工作台       | `ai-workbench`              | Extend       | 复用基准 Pattern | P0              | workspace-list                                                       |
| AI 与自动化  | 智能审核助手        | `ai-review-assistant`       | Extend       | 复用基准 Pattern | P0              | approval-review                                                      |
| AI 与自动化  | 自动化编排          | `automation-builder`        | Extend       | 参考态骨架       | P0（骨架）      | 新建 Pattern `automation`（节点编排画布）                            |
| AI 与自动化  | 提示词与知识配置    | `prompt-knowledge`          | Reference    | 复用基准 Pattern | P3              | policy-settings                                                      |
| AI 与自动化  | 评估与反馈闭环      | `evaluation-feedback`       | Reference    | 复用基准 Pattern | P3              | workspace-list                                                       |
| 支撑与异常   | 空状态与首屏引导    | `empty-state-system`        | Reference    | 参考态骨架       | P0（L0 状态族） | L0 状态族（`@innate/ui` 状态件）                                     |
| 支撑与异常   | 加载与刷新状态      | `loading-refresh`           | Reference    | 复用基准 Pattern | P0（L0 状态族） | workspace-list                                                       |
| 支撑与异常   | 无权限与封禁提示    | `permission-denied`         | Reference    | 参考态骨架       | P0（L0 状态族） | L0 状态族（`@innate/ui` 状态件）                                     |
| 支撑与异常   | 错误与故障恢复      | `error-recovery`            | Reference    | 参考态骨架       | P0（L0 状态族） | L0 状态族（`@innate/ui` 状态件）                                     |
| 支撑与异常   | 维护与停机公告      | `maintenance-announcement`  | Reference    | 参考态骨架       | P0（L0 状态族） | L0 状态族（`@innate/ui` 状态件）                                     |
| 支撑与异常   | 搜索零结果与推荐    | `search-no-results`         | Reference    | 复用基准 Pattern | P0（L0 状态族） | workspace-list                                                       |

## 附录 B —— 已下线 / 暂缓的入口

| 入口                            | 处理                                              | 保留内容                                                                                                                   |
| ------------------------------- | ------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Domain Packs（`/domain-packs`） | 2026-11-15 下线：路由与侧栏入口摘除，页面暂不需要 | 页面实现保留在 examples `pages/domain-packs/page.tsx`；`@innate/scene-catalog` 的 pageMetaMap 条目保留，需要时恢复路由即可 |

## 相关代码

| 位置                                               | 作用                                        |
| -------------------------------------------------- | ------------------------------------------- |
| `packages/scene-catalog/src/scene-catalog-base.ts` | 场景 / Pattern / 分区的事实源               |
| `packages/scene-catalog/src/scene-views/`          | 8 个已实现的视图（7 个 Pattern + 通知中心） |
| `packages/scene-catalog/src/spec-navigation.ts`    | 侧栏导航装配（Domain Packs 入口已摘除）     |
| `packages/admin-composites/`                       | L2 组合件落点（PageTemplate 变体）          |
| `packages/scene-mocks/`                            | typed mock 落点                             |
