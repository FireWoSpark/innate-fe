/**
 * 共享 DTO 类型：scene-blocks（MetricCards / InfoListCard / TableCard）的数据形状，
 * 以及各基准场景的聚合数据类型。
 *
 * 注意：本包不 import @innate/scene-catalog，仅与其 scene-blocks 的 props 结构兼容。
 */

/** MetricCards 单项 */
export interface MetricItem {
  label: string
  value: string
  hint: string
}

/** InfoListCard 单项 */
export interface InfoItem {
  label: string
  value: string
}

/** InfoListCard 数据 */
export interface InfoListData {
  title: string
  description?: string
  items: InfoItem[]
}

/** TableCard 数据 */
export interface TableData {
  title: string
  description?: string
  headers: string[]
  rows: string[][]
}

// ---------------------------------------------------------------------------
// Dashboard 专用类型
// ---------------------------------------------------------------------------

export type PaymentStatus = "success" | "processing" | "failed"

/** 最近支付记录（dashboard-payments） */
export interface Payment {
  id: string
  customer: string
  email: string
  amount: string
  status: PaymentStatus
}

/** 团队成员（dashboard-team-members） */
export interface TeamMember {
  id: string
  name: string
  email: string
  avatar?: string
  role: string
}

/** 聊天消息（dashboard-chat） */
export interface ChatMessage {
  id: string
  text: string
  from: "agent" | "user"
}

/** 聊天对端信息（dashboard-chat 头部） */
export interface ChatPeer {
  name: string
  email: string
  initials: string
}

/** 总收入月度折线点（dashboard-revenue） */
export interface RevenuePoint {
  month: string
  value: number
}

/** 订阅量周度柱状点（dashboard-subscriptions） */
export interface SubscriptionPoint {
  week: string
  value: number
}

/** 运动时长双线折线点（dashboard-exercise） */
export interface ExercisePoint {
  date: string
  primary: number
  secondary: number
}

/** SectionCards 指标卡（@innate/admin-composites/section-cards） */
export interface SectionCardItem {
  label: string
  value: string
  trend: "up" | "down"
  trendValue: string
  footerTitle: string
  footerDesc: string
}

/** 总收入卡片 */
export interface DashboardRevenueData {
  title: string
  total: string
  change: string
  changeHint: string
  series: RevenuePoint[]
}

/** 订阅量卡片 */
export interface DashboardSubscriptionsData {
  title: string
  change: string
  changeHint: string
  series: SubscriptionPoint[]
}

/** 运动时长卡片 */
export interface DashboardExerciseData {
  title: string
  description: string
  series: ExercisePoint[]
}

/** 收入趋势柱状图（admin-nextjs specific/dashboard） */
export interface DashboardRevenueBarsData {
  title: string
  description: string
  /** 12 个月柱高（百分比） */
  bars: number[]
}

/** Dashboard 聚合数据（两个 admin app 的 dashboard 全部 mock） */
export interface DashboardSceneData {
  revenue: DashboardRevenueData
  subscriptions: DashboardSubscriptionsData
  exercise: DashboardExerciseData
  payments: Payment[]
  paymentStatusLabels: Record<PaymentStatus, string>
  teamMembers: TeamMember[]
  teamMemberRoleLabels: Record<string, string>
  chat: {
    peer: ChatPeer
    messages: ChatMessage[]
  }
  /** SectionCards 4 张指标卡（admin-nextjs specific/dashboard 使用） */
  sectionCards: SectionCardItem[]
  /** 收入趋势柱状图（admin-nextjs specific/dashboard 使用） */
  revenueBars: DashboardRevenueBarsData
  /** 最近交易流水（admin-nextjs specific/dashboard 使用） */
  recentTransactions: TableData
}

// ---------------------------------------------------------------------------
// 场景聚合类型
// ---------------------------------------------------------------------------

/** Workspace 列表场景 */
export interface WorkspaceListSceneData {
  metrics: MetricItem[]
  recordsTable: TableData
}

/** Record Detail 详情场景 */
export interface RecordDetailSceneData {
  summary: InfoListData
  risk: InfoListData
  auditTimeline: TableData
}

/** Integration Health 集成场景 */
export interface IntegrationHealthSceneData {
  metrics: MetricItem[]
  connectorsTable: TableData
}

/** Approval Review 审批动作记录单项 */
export interface ApprovalRecordEntry {
  /** 动作类型：submit 提交 / comment 备注 / return 退回 / approve 批准 */
  action: "submit" | "comment" | "return" | "approve"
  /** 动作名（如「提交审批」「批准变更」） */
  actionLabel: string
  operator: string
  time: string
  /** 备注 / 退回原因（可选） */
  comment?: string
}

/** Approval Review 批准后的变更详情 */
export interface ApprovalChangeDetail {
  /** 有变更的明细：字段级影响说明 */
  changed: Array<{ field: string; impact: string }>
  /** 明确「没有变更」的内容清单 */
  unchanged: string[]
}

/** Approval Review 审核场景 */
export interface ApprovalReviewSceneData {
  diffTable: TableData
  reviewContext: InfoListData
  /** 审批记录列表（含审批动作列表） */
  approvalRecords: ApprovalRecordEntry[]
  /** 批准后展示的变更详情：有变更明细 + 无变更内容 */
  changeDetail: ApprovalChangeDetail
}

/** Reporting Wizard 向导场景 */
export interface ReportingWizardSceneData {
  steps: string[]
  /** 当前高亮步骤下标（0-based） */
  activeStepIndex: number
  /** 当前步骤表单的 defaultValue 列表 */
  formDefaults: string[]
  checks: InfoListData
}

/** 组织级策略开关项 */
export interface PolicyItem {
  label: string
  checked: boolean
}

/** Policy Settings 配置场景 */
export interface PolicySettingsSceneData {
  policies: PolicyItem[]
  effectiveConfig: InfoListData
}
