"use client"

import { useMemo, useState } from "react"
import { toast } from "sonner"
import type { LucideIcon } from "lucide-react"
import {
  BellIcon,
  BellOffIcon,
  CheckCheckIcon,
  CheckIcon,
  ExternalLinkIcon,
  InboxIcon,
  ListTodoIcon,
  MessageSquareTextIcon,
  RssIcon,
  TriangleAlertIcon,
} from "lucide-react"
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  cn,
} from "@innate/ui"
import { InfoListCard, SceneIntro } from "../scene-blocks"

type NotificationKind =
  | "system"
  | "business"
  | "subscription"
  | "alert"
  | "todo"

type BadgeVariant =
  | "default"
  | "secondary"
  | "destructive"
  | "outline"
  | "secondary"

const notificationKinds: Array<{
  id: NotificationKind
  label: string
  icon: LucideIcon
  badgeVariant: BadgeVariant
}> = [
  {
    id: "alert",
    label: "预警触达",
    icon: TriangleAlertIcon,
    badgeVariant: "destructive",
  },
  {
    id: "todo",
    label: "待办通知",
    icon: ListTodoIcon,
    badgeVariant: "default",
  },
  {
    id: "business",
    label: "业务消息",
    icon: MessageSquareTextIcon,
    badgeVariant: "secondary",
  },
  { id: "system", label: "系统提醒", icon: BellIcon, badgeVariant: "secondary" },
  {
    id: "subscription",
    label: "订阅更新",
    icon: RssIcon,
    badgeVariant: "outline",
  },
]

const notificationKindMap = new Map(
  notificationKinds.map((kind) => [kind.id, kind])
)

interface NotificationItem {
  id: string
  kind: NotificationKind
  title: string
  snippet: string
  body: string
  source: string
  related: string
  time: string
  priority: "高" | "中" | "低"
  read: boolean
}

const initialNotifications: NotificationItem[] = [
  {
    id: "n1",
    kind: "alert",
    title: "冷库温度持续超阈值",
    snippet: "3 号冷库过去 30 分钟温度高于 -12℃",
    body: "冷链监控在 10:12–10:42 期间持续检测到 3 号冷库温度高于阈值（当前 -9.8℃）。请尽快安排人员现场确认制冷机组状态，并评估在库货品的影响范围。",
    source: "冷链监控",
    related: "冷库 3 号 · 传感器 T-0912",
    time: "10 分钟前",
    priority: "高",
    read: false,
  },
  {
    id: "n2",
    kind: "todo",
    title: "待办：审批「设备报废申请」",
    snippet: "王晨提交了 3 台设备的报废申请，等待你审批",
    body: "申请单 BX-2026-0142 涉及 3 台超期服役设备，预计残值回收 ¥12,400。请在 2 个工作日内完成审批，超时将升级至设备管理委员会。",
    source: "设备管理",
    related: "报废申请 BX-2026-0142",
    time: "今天 09:42",
    priority: "高",
    read: false,
  },
  {
    id: "n3",
    kind: "business",
    title: "采购订单 PO-2026-0311 已发货",
    snippet: "李新创建的采购订单已发货，预计明天 15:00 到库",
    body: "供应商「华成机电」已发货，物流单号 SF1029384756。到库后请安排验收组进行入库质检，系统会在到货前再次提醒。",
    source: "采购协同",
    related: "采购订单 PO-2026-0311",
    time: "今天 08:16",
    priority: "中",
    read: false,
  },
  {
    id: "n4",
    kind: "todo",
    title: "待办：补齐设备台账责任人",
    snippet: "12 条设备记录缺少责任人，影响月度盘点",
    body: "月度盘点将于下周一启动，目前还有 12 条设备记录缺少责任人字段。补齐后盘点任务才能自动派发到人。",
    source: "资产台账",
    related: "设备资产 A-00918 等 12 条",
    time: "昨天 18:42",
    priority: "中",
    read: false,
  },
  {
    id: "n5",
    kind: "system",
    title: "账号安全策略已更新",
    snippet: "自本周起，管理员登录需强制双因素认证",
    body: "根据集团安全基线要求，所有管理员账号自本周起强制启用双因素认证。请在下次登录时按引导绑定验证器，旧的短信验证方式保留至月底。",
    source: "平台安全",
    related: "组织单元 A",
    time: "昨天 15:10",
    priority: "中",
    read: true,
  },
  {
    id: "n6",
    kind: "subscription",
    title: "订阅的「月度运营简报」已生成",
    snippet: "3 月运营简报已发布，包含工单、能耗与巡检完成率",
    body: "你订阅的月度运营简报已生成：工单按时完成率 94.2%，能耗同比下降 3.1%，巡检完成率 97.8%。点击可查看完整简报与同比趋势。",
    source: "报表中心",
    related: "月度运营简报 · 2026-03",
    time: "昨天 10:05",
    priority: "低",
    read: true,
  },
  {
    id: "n7",
    kind: "alert",
    title: "集成健康：ERP 同步失败率升高",
    snippet: "最近 1 小时 ERP 同步失败率 12%，高于阈值 5%",
    body: "集成健康监控检测到 ERP 连接器最近 1 小时同步失败率升高到 12%，主要失败码为 TOKEN_EXPIRED。建议重新授权凭证并观察下一轮同步结果。",
    source: "集成监控",
    related: "ERP 连接器",
    time: "昨天 09:20",
    priority: "高",
    read: true,
  },
  {
    id: "n8",
    kind: "business",
    title: "客户「蓝湾物流」留言待回复",
    snippet: "客户在服务工单下新增了一条留言",
    body: "客户「蓝湾物流」在服务工单 FW-2026-0233 下留言，询问上周反馈的月结账单差异处理进度。建议在 4 小时内回复以保持 SLA。",
    source: "客户服务",
    related: "服务工单 FW-2026-0233",
    time: "前天 16:30",
    priority: "中",
    read: true,
  },
]

const priorityBadgeVariant: Record<NotificationItem["priority"], BadgeVariant> =
  {
    高: "destructive",
    中: "outline",
    低: "secondary",
  }

/**
 * 通知中心样板：sidebar 收件箱 + 详情正文。
 * 左侧聚合全部通知并按类型标识，点击条目在右侧展开完整内容与动作。
 */
export function NotificationCenterSceneView() {
  const [items, setItems] = useState(initialNotifications)
  const [selectedId, setSelectedId] = useState<string | null>("n1")
  const [kindFilter, setKindFilter] = useState<NotificationKind | "all">("all")
  const [onlyUnread, setOnlyUnread] = useState(false)

  const unreadCount = items.filter((item) => !item.read).length
  const visibleItems = useMemo(
    () =>
      items.filter(
        (item) =>
          (kindFilter === "all" || item.kind === kindFilter) &&
          (!onlyUnread || !item.read)
      ),
    [items, kindFilter, onlyUnread]
  )
  const selectedItem = items.find((item) => item.id === selectedId) ?? null

  function selectItem(id: string) {
    setSelectedId(id)
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: true } : item))
    )
  }

  function markUnread(id: string) {
    setItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, read: false } : item))
    )
  }

  function ignoreItem(id: string) {
    const target = items.find((item) => item.id === id)
    const rest = items.filter((item) => item.id !== id)
    setItems(rest)
    if (selectedId === id) {
      setSelectedId(rest[0]?.id ?? null)
    }
    if (target) {
      toast.info(`已忽略「${target.title}」`)
    }
  }

  function markAllRead() {
    setItems((prev) => prev.map((item) => ({ ...item, read: true })))
  }

  function clearFilters() {
    setKindFilter("all")
    setOnlyUnread(false)
  }

  return (
    <>
      <SceneIntro
        title="通知中心样板"
        description="适合聚合系统提醒、业务消息、订阅更新、预警触达和待办通知的 inbox 式页面：左侧收件箱快速扫读，右侧正文承载详情与动作。"
        chips={["Inbox", "Sidebar", "Master-Detail", "Read State"]}
      />
      <div className="grid grid-cols-1 gap-[var(--spacing-section)] xl:grid-cols-[340px_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CardTitle>收件箱</CardTitle>
                {unreadCount > 0 ? (
                  <Badge variant="default">{unreadCount} 条未读</Badge>
                ) : (
                  <Badge variant="secondary">全部已读</Badge>
                )}
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={unreadCount === 0}
                onClick={markAllRead}
              >
                <CheckCheckIcon data-icon />
                全部已读
              </Button>
            </div>
            <CardDescription>
              聚合系统提醒、业务消息、订阅更新、预警触达和待办通知。
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <Button
                type="button"
                size="sm"
                variant={kindFilter === "all" ? "secondary" : "ghost"}
                onClick={() => setKindFilter("all")}
              >
                全部 {items.length}
              </Button>
              {notificationKinds.map((kind) => {
                const count = items.filter(
                  (item) => item.kind === kind.id
                ).length
                return (
                  <Button
                    key={kind.id}
                    type="button"
                    size="sm"
                    variant={kindFilter === kind.id ? "secondary" : "ghost"}
                    onClick={() => setKindFilter(kind.id)}
                  >
                    {kind.label} {count}
                  </Button>
                )
              })}
              <Button
                type="button"
                size="sm"
                variant={onlyUnread ? "secondary" : "ghost"}
                onClick={() => setOnlyUnread((prev) => !prev)}
              >
                仅看未读
              </Button>
            </div>
            {visibleItems.length === 0 ? (
              <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed border-border/70 px-3 py-8 text-center">
                <p className="text-sm text-muted-foreground">
                  没有符合筛选条件的通知。
                </p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={clearFilters}
                >
                  清空筛选
                </Button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {visibleItems.map((item) => {
                  const kind = notificationKindMap.get(item.kind)
                  if (!kind) return null
                  const KindIcon = kind.icon
                  const selected = item.id === selectedId
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => selectItem(item.id)}
                      className={cn(
                        "flex flex-col gap-1.5 rounded-lg border px-3 py-2 text-left transition-colors",
                        selected
                          ? "border-primary/40 bg-secondary"
                          : "border-border/70 hover:bg-muted/50"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <KindIcon
                          className="size-4 text-muted-foreground"
                          data-icon
                        />
                        <Badge variant={kind.badgeVariant}>{kind.label}</Badge>
                        <span className="ml-auto text-xs text-muted-foreground">
                          {item.time}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {!item.read ? (
                          <span className="size-1.5 shrink-0 rounded-full bg-primary" />
                        ) : null}
                        <p
                          className={cn(
                            "truncate text-sm",
                            item.read
                              ? "text-muted-foreground"
                              : "font-semibold text-foreground"
                          )}
                        >
                          {item.title}
                        </p>
                      </div>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.snippet}
                      </p>
                    </button>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
        <div className="flex min-w-0 flex-col gap-[var(--spacing-section)]">
          {selectedItem ? (
            <>
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge
                      variant={
                        notificationKindMap.get(selectedItem.kind)?.badgeVariant
                      }
                    >
                      {notificationKindMap.get(selectedItem.kind)?.label}
                    </Badge>
                    <Badge
                      variant={priorityBadgeVariant[selectedItem.priority]}
                    >
                      优先级 {selectedItem.priority}
                    </Badge>
                    <span className="ml-auto text-xs text-muted-foreground">
                      {selectedItem.time}
                    </span>
                  </div>
                  <CardTitle>{selectedItem.title}</CardTitle>
                  <CardDescription>
                    {selectedItem.source} · {selectedItem.related}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {selectedItem.body}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {selectedItem.kind === "todo" ? (
                      <Button
                        type="button"
                        onClick={() =>
                          toast.success(`已发起处理「${selectedItem.title}」`)
                        }
                      >
                        <CheckIcon data-icon />
                        去处理
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() =>
                        toast.info(`打开「${selectedItem.related}」`)
                      }
                    >
                      <ExternalLinkIcon data-icon />
                      查看关联对象
                    </Button>
                    {selectedItem.read ? (
                      <Button
                        type="button"
                        variant="ghost"
                        onClick={() => markUnread(selectedItem.id)}
                      >
                        标记未读
                      </Button>
                    ) : null}
                    <Button
                      type="button"
                      variant="ghost"
                      onClick={() => ignoreItem(selectedItem.id)}
                    >
                      <BellOffIcon data-icon />
                      忽略
                    </Button>
                  </div>
                </CardContent>
              </Card>
              <InfoListCard
                title="通知属性"
                description="来源、优先级与触达方式构成通知的管理口径。"
                items={[
                  { label: "来源系统", value: selectedItem.source },
                  { label: "关联对象", value: selectedItem.related },
                  { label: "触达时间", value: selectedItem.time },
                  {
                    label: "优先级",
                    value: selectedItem.priority,
                  },
                  {
                    label: "状态",
                    value: selectedItem.read ? "已读" : "未读",
                  },
                  {
                    label: "提醒方式",
                    value: "站内 + 邮件",
                    onEdit: () =>
                      toast.info(`编辑「提醒方式」`, {
                        description: "切换站内、邮件或短信触达渠道。",
                      }),
                  },
                ]}
              />
            </>
          ) : (
            <Card>
              <CardContent className="flex flex-col items-center gap-2 py-16 text-center">
                <InboxIcon className="size-8 text-muted-foreground" data-icon />
                <p className="text-sm font-medium">未选中通知</p>
                <p className="max-w-md text-sm text-muted-foreground">
                  从左侧收件箱选择一条通知，这里会展示完整内容、关联对象和可执行动作。
                </p>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  )
}
