import * as React from "react"
import { cn } from "@innate/ui"

export type WorkspaceFrameProps = Omit<React.ComponentProps<"main">, "title"> & {
  /** 左侧图标栏 */
  left?: React.ReactNode
  /** 工具面板这类可选侧栏，有值才渲染 */
  panel?: React.ReactNode
  /** 右侧图标栏 */
  right?: React.ReactNode
  /** 画布（最外层）的类名 */
  canvasClassName?: string
}

/**
 * AI 工作台的外框：画布 + 左栏 + 内容区 + 可选面板 + 右栏。
 * 内容区不包卡片，由各视图自己决定浮起几张面板。
 * 只负责布局，不带断点：小屏怎么收由调用方通过 className 决定。
 */
export function WorkspaceFrame({
  left,
  panel,
  right,
  canvasClassName,
  className,
  children,
  ...props
}: WorkspaceFrameProps) {
  return (
    <div
      data-slot="workspace-frame"
      className={cn(
        "flex h-svh w-full gap-2 overflow-hidden bg-muted/40 p-2 text-foreground sm:gap-3 sm:p-3",
        canvasClassName
      )}
    >
      {left}
      <main
        data-slot="workspace-content"
        className={cn("flex min-w-0 flex-1 items-stretch", className)}
        {...props}
      >
        {children}
      </main>
      {panel != null ? (
        <div data-slot="workspace-panel-slot" className="flex shrink-0">
          {panel}
        </div>
      ) : null}
      {right}
    </div>
  )
}
