"use client"

import * as React from "react"

import { cn } from "../../lib/utils"
import { Badge } from "../ui/badge"

/**
 * 产物卡：对话或面板里的一件交付物（文档、标注、文件）。
 * 上游 shadcn AI Elements 因用量低没有重建 artifact；这里按 AI Elements 的
 * 组合方式自己实现，供 ai-ui 和示例消费。
 */
export type ArtifactProps = Omit<React.ComponentProps<"div">, "title">

export function Artifact({ className, ...props }: ArtifactProps) {
  return (
    <div
      data-slot="artifact"
      className={cn(
        "flex min-w-0 flex-col gap-3 rounded-xl border bg-card p-3 text-left text-card-foreground shadow-xs",
        className
      )}
      {...props}
    />
  )
}

export function ArtifactHeader({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="artifact-header"
      className={cn("flex min-w-0 items-start gap-3", className)}
      {...props}
    />
  )
}

export function ArtifactIcon({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="artifact-icon"
      className={cn(
        "flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-4",
        className
      )}
      {...props}
    />
  )
}

export function ArtifactTitle({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="artifact-title"
      className={cn("min-w-0 flex-1 truncate text-[13px] font-medium leading-5", className)}
      {...props}
    />
  )
}

export function ArtifactDescription({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="artifact-description"
      className={cn("mt-0.5 truncate text-[11px] text-muted-foreground", className)}
      {...props}
    />
  )
}

export function ArtifactBadge({
  className,
  ...props
}: React.ComponentProps<typeof Badge>) {
  return (
    <Badge
      data-slot="artifact-badge"
      variant="secondary"
      className={cn("shrink-0", className)}
      {...props}
    />
  )
}

export function ArtifactContent({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="artifact-content"
      className={cn(
        "min-w-0 rounded-lg bg-muted/50 p-3 text-xs leading-5 text-secondary-foreground",
        className
      )}
      {...props}
    />
  )
}

export function ArtifactFooter({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="artifact-footer"
      className={cn(
        "flex min-w-0 flex-wrap items-center gap-2 border-t pt-3 text-[11px] text-muted-foreground",
        className
      )}
      {...props}
    />
  )
}
