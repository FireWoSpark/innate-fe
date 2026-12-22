import * as React from "react"
import { Badge, cn } from "@innate/ui"

/** 状态色调。全部落在 D0 的语义 token 上，不出现硬编码色值。 */
export type StatusTone =
  | "neutral"
  | "accent"
  | "success"
  | "warning"
  | "danger"
  | "info"

const toneClasses: Record<StatusTone, string> = {
  neutral: "border-transparent bg-secondary text-secondary-foreground",
  accent: "border-transparent bg-primary text-primary-foreground",
  success: "border-transparent bg-success text-success-foreground",
  warning: "border-transparent bg-warning text-warning-foreground",
  danger:
    "border-transparent bg-destructive/10 text-destructive dark:bg-destructive/20",
  info: "border-transparent bg-info text-info-foreground",
}

/** 色调 → 配色类名。徽章以外的场合（图标片、状态点）也用它。 */
export function statusToneClass(tone: StatusTone) {
  return toneClasses[tone]
}

export type StatusBadgeProps = React.ComponentProps<typeof Badge> & {
  tone?: StatusTone
}

/** 带语义色的状态徽章：成功 / 警示 / 信息等都走 token。 */
export function StatusBadge({
  tone = "neutral",
  className,
  ...props
}: StatusBadgeProps) {
  return (
    <Badge
      data-slot="status-badge"
      variant="outline"
      className={cn(statusToneClass(tone), className)}
      {...props}
    />
  )
}
