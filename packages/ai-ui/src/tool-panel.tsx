"use client"

import * as React from "react"
import { Maximize2, Minimize2, X } from "lucide-react"
import { Button, ScrollArea, cn } from "@innate/ui"

export type ToolPanelProps = Omit<React.ComponentProps<"aside">, "title"> & {
  title: React.ReactNode
  description?: React.ReactNode
  icon?: React.ReactNode
  expanded?: boolean
  /** 传了才显示展开 / 收起按钮 */
  onToggleExpanded?: () => void
  onClose: () => void
  expandLabel?: string
  collapseLabel?: string
  closeLabel?: string
  /** 内容区是否自带滚动。底部还有输入框这类布局时传 false，自己管滚动 */
  scroll?: boolean
}

/** 内容区和右栏之间的可选面板：头部 + 可滚动主体 + 展开 / 关闭。 */
export function ToolPanel({
  title,
  description,
  icon,
  expanded = false,
  onToggleExpanded,
  onClose,
  expandLabel = "展开面板",
  collapseLabel = "收起面板",
  closeLabel = "关闭面板",
  scroll = true,
  className,
  children,
  ...props
}: ToolPanelProps) {
  const titleId = React.useId()
  return (
    <aside
      data-slot="tool-panel"
      aria-labelledby={titleId}
      className={cn(
        "relative z-20 flex h-full w-[360px] max-w-[calc(100vw-7rem)] shrink-0 flex-col overflow-hidden rounded-2xl border bg-card shadow-panel transition-[width] duration-base",
        expanded && "w-[540px]",
        className
      )}
      {...props}
    >
      <header
        data-slot="tool-panel-header"
        className="flex h-14 shrink-0 items-center gap-3 border-b px-4"
      >
        {icon ? (
          <span
            data-slot="tool-panel-icon"
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-4"
          >
            {icon}
          </span>
        ) : null}
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="truncate text-[13px] font-semibold">
            {title}
          </h2>
          {description ? (
            <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        {onToggleExpanded ? (
          <Button
            type="button"
            variant="ghost"
            size="icon-sm"
            aria-label={expanded ? collapseLabel : expandLabel}
            onClick={onToggleExpanded}
          >
            {expanded ? <Minimize2 /> : <Maximize2 />}
          </Button>
        ) : null}
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          aria-label={closeLabel}
          onClick={onClose}
        >
          <X />
        </Button>
      </header>
      {scroll ? (
        <ScrollArea className="min-h-0 flex-1">
          <div data-slot="tool-panel-body" className="p-4">
            {children}
          </div>
        </ScrollArea>
      ) : (
        <div
          data-slot="tool-panel-body"
          className="flex min-h-0 flex-1 flex-col"
        >
          {children}
        </div>
      )}
    </aside>
  )
}
