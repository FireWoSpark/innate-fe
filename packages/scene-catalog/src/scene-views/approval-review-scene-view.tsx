"use client"

import { useState } from "react"
import { CheckCircle2Icon } from "lucide-react"
import { toast } from "sonner"
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Textarea,
} from "@innate/ui"
import type { ApprovalRecordEntry } from "@innate/scene-mocks"
import { InfoListCard, SceneIntro, TableCard } from "../scene-blocks"
import { fetchApprovalReviewData } from "./scene-data"
import { useAsync } from "./use-async"
import { SceneViewSkeleton } from "./scene-view-skeleton"

/** 风险级别 → 语义 token 色板（与 MetricCard trend 同一套，暗色自适应）。 */
function riskTone(level: string) {
  if (level === "高") return "text-destructive"
  if (level === "中") return "text-warning-foreground"
  return "text-success-foreground"
}

type ApprovalDecision = "approve" | "return" | "comment"

/** 动作类型 → 徽章（只用语义 variant，不硬编码色）。 */
function actionBadge(action: ApprovalRecordEntry["action"]) {
  switch (action) {
    case "submit":
      return { label: "提交", variant: "secondary" as const }
    case "comment":
      return { label: "备注", variant: "secondary" as const }
    case "return":
      return { label: "退回", variant: "destructive" as const }
    case "approve":
      return { label: "批准", variant: "default" as const }
  }
}

/** 决策后的结论文案（替换审核上下文的「当前结论」项）。 */
function verdictLabel(decision: ApprovalDecision) {
  if (decision === "approve") return "已批准变更（演示）"
  if (decision === "return") return "已退回补充（演示）"
  return "已追加备注（演示）"
}

export function ApprovalReviewSceneView() {
  const { data, loading, error, reload } = useAsync(fetchApprovalReviewData, [])
  const [decidedAction, setDecidedAction] = useState<ApprovalDecision | null>(
    null
  )
  /** 本会话内追加的审批动作（演示环境的「后端状态」：禁止纯 toast 批准）。 */
  const [appendedRecords, setAppendedRecords] = useState<
    ApprovalRecordEntry[]
  >([])
  /** 退回 / 备注的输入态：null 表示输入区收起。 */
  const [inputMode, setInputMode] = useState<"return" | "comment" | null>(null)
  const [reason, setReason] = useState("")

  if (loading) {
    return <SceneViewSkeleton />
  }

  if (error || !data) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <p className="text-sm font-medium text-destructive">加载失败</p>
          <p className="text-muted-foreground text-xs">
            {error?.message ?? "未知错误"}
          </p>
          <Button variant="outline" size="sm" onClick={reload}>
            重试
          </Button>
        </CardContent>
      </Card>
    )
  }

  const { diffTable, reviewContext, changeDetail } = data
  const records = [...data.approvalRecords, ...appendedRecords]
  const decided = decidedAction !== null
  const riskRows = diffTable.rows.map((row) => {
    const [field, before, after, level] = row
    return [field, before, after, level] as [string, string, string, string]
  })

  const approve = () => {
    setDecidedAction("approve")
    setAppendedRecords((prev) => [
      ...prev,
      {
        action: "approve",
        actionLabel: "批准变更",
        operator: "当前审批人",
        time: "刚刚",
      },
    ])
    toast.success("已批准变更", {
      description: "演示环境：变更详情已置顶展示，审批记录已追加（mock）",
    })
  }

  const confirmInput = () => {
    if (!inputMode) return
    const trimmed = reason.trim()
    if (inputMode === "return" && !trimmed) return
    const isReturn = inputMode === "return"
    setDecidedAction(inputMode)
    setAppendedRecords((prev) => [
      ...prev,
      isReturn
        ? {
            action: "return",
            actionLabel: "退回补充",
            operator: "当前审批人",
            time: "刚刚",
            comment: trimmed,
          }
        : {
            action: "comment",
            actionLabel: "追加备注",
            operator: "当前审批人",
            time: "刚刚",
            comment: trimmed || "（无补充说明）",
          },
    ])
    toast.success(isReturn ? "已退回补充" : "已追加备注", {
      description: "演示环境：审批记录已追加（mock）",
    })
    setInputMode(null)
    setReason("")
  }

  return (
    <>
      {decidedAction === "approve" ? (
        <Card className="border-primary/40">
          <CardHeader>
            <CardTitle>处置结果 · 变更详情</CardTitle>
            <CardDescription>
              批准后置顶汇总：有变更明细与明确「无变更」的内容；审核上下文与差异明细保留在原位。
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">
                有变更明细（{changeDetail.changed.length} 项）
              </p>
              {changeDetail.changed.map((item) => (
                <div
                  key={item.field}
                  className="rounded-lg border border-border/70 px-3 py-2"
                >
                  <span className="text-sm font-medium">{item.field}</span>
                  <p className="text-muted-foreground text-xs">
                    {item.impact}
                  </p>
                </div>
              ))}
            </div>
            <div className="flex flex-col gap-2">
              <p className="text-sm font-medium">
                无变更内容（{changeDetail.unchanged.length} 项）
              </p>
              {changeDetail.unchanged.map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 rounded-lg border border-border/70 px-3 py-2"
                >
                  <CheckCircle2Icon
                    data-icon
                    className="size-4 shrink-0 text-success-foreground"
                  />
                  <span className="text-sm">{item}</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}
      <SceneIntro
        title="Approval Review 审核样板"
        description="适合审批流、差异比对、审核意见和最终处置决策的标准布局。"
        chips={["Approval", "Diff", "Comment", "Decision"]}
      />
      <div className="grid grid-cols-1 gap-[var(--spacing-section)] xl:grid-cols-[1.1fr_0.9fr]">
        <TableCard
          title={diffTable.title}
          description={diffTable.description}
          headers={diffTable.headers}
          rows={[]}
        >
          <div className="flex flex-col gap-2">
            {riskRows.map(([field, before, after, level], index) => (
              <div
                key={field}
                className="flex items-center justify-between gap-3 rounded-lg border border-border/70 px-3 py-2 transition-colors duration-fast hover:bg-muted/50"
                style={{ animationDelay: `${index * 60}ms` }}
              >
                <div className="flex min-w-0 flex-col">
                  <span className="truncate text-sm font-medium">{field}</span>
                  <span className="text-muted-foreground truncate text-xs">
                    {before} → {after}
                  </span>
                </div>
                <span
                  className={`shrink-0 text-xs font-medium ${riskTone(level)}`}
                >
                  {level}风险
                </span>
              </div>
            ))}
          </div>
        </TableCard>
        <InfoListCard
          title={reviewContext.title}
          items={
            decidedAction
              ? [
                  ...reviewContext.items.slice(0, -1),
                  {
                    label: "当前结论",
                    value: verdictLabel(decidedAction),
                  },
                ]
              : reviewContext.items
          }
        />
      </div>
      <Card>
        <CardHeader>
          <CardTitle>审批记录</CardTitle>
          <CardDescription>
            本单全部审批动作列表：提交 / 备注 / 退回 / 批准，按时间正序留痕。
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          {records.map((record, index) => {
            const badge = actionBadge(record.action)
            return (
              <div
                key={`${record.time}-${record.actionLabel}-${index}`}
                className="flex items-start justify-between gap-3 rounded-lg border border-border/70 px-3 py-2"
              >
                <div className="flex min-w-0 items-start gap-2">
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-sm font-medium">
                      {record.actionLabel} · {record.operator}
                    </span>
                    {record.comment ? (
                      <span className="text-muted-foreground truncate text-xs">
                        {record.comment}
                      </span>
                    ) : null}
                  </div>
                </div>
                <span className="shrink-0 text-muted-foreground text-xs tabular-nums">
                  {record.time}
                </span>
              </div>
            )
          })}
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>审批动作区</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-3">
          {inputMode ? (
            <div className="flex flex-col gap-2 border-t border-border/70 pt-3">
              <Textarea
                value={reason}
                placeholder={
                  inputMode === "return"
                    ? "请填写退回原因（必填）"
                    : "补充审核备注（可选）"
                }
                onChange={(event) => setReason(event.target.value)}
              />
              <div className="flex items-center justify-end gap-2">
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setInputMode(null)
                    setReason("")
                  }}
                >
                  取消
                </Button>
                <Button
                  variant={inputMode === "return" ? "destructive" : "default"}
                  size="sm"
                  disabled={inputMode === "return" && !reason.trim()}
                  onClick={confirmInput}
                >
                  {inputMode === "return" ? "确认退回" : "确认备注"}
                </Button>
              </div>
            </div>
          ) : null}
          <div className="flex items-center justify-end gap-2">
            <Button
              variant="outline"
              disabled={decided || inputMode !== null}
              onClick={() => setInputMode("return")}
            >
              退回补充
            </Button>
            <Button
              variant="outline"
              disabled={decided || inputMode !== null}
              onClick={() => setInputMode("comment")}
            >
              追加备注
            </Button>
            <Button disabled={decided || inputMode !== null} onClick={approve}>
              批准变更
            </Button>
          </div>
        </CardContent>
      </Card>
    </>
  )
}
