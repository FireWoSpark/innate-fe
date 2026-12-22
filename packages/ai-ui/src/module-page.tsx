"use client"

import * as React from "react"
import { ScrollArea, cn } from "@innate/ui"

export type ModuleHeaderProps = Omit<React.ComponentProps<"header">, "title"> & {
  title: React.ReactNode
  description?: React.ReactNode
  icon?: React.ReactNode
  action?: React.ReactNode
}

/** 视图页头：图标片 + 标题 + 说明 + 右侧操作。 */
export function ModuleHeader({
  title,
  description,
  icon,
  action,
  className,
  ...props
}: ModuleHeaderProps) {
  return (
    <header
      data-slot="module-header"
      className={cn(
        "flex h-14 shrink-0 items-center gap-3 border-b bg-card px-4 sm:px-7",
        className
      )}
      {...props}
    >
      {icon ? (
        <span
          data-slot="module-header-icon"
          className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary [&_svg]:size-[18px]"
        >
          {icon}
        </span>
      ) : null}
      <div className="min-w-0 flex-1">
        <h2 className="truncate text-[15px] font-semibold">{title}</h2>
        {description ? (
          <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {action}
    </header>
  )
}

export type ModulePageProps = Omit<React.ComponentProps<"section">, "title"> & {
  title: React.ReactNode
  description?: React.ReactNode
  icon?: React.ReactNode
  action?: React.ReactNode
  /** 内容区的类名，默认居中且最宽 6xl */
  contentClassName?: string
}

/** 单面板的视图页：浮起的卡片 = 页头 + 可滚动内容区。 */
export function ModulePage({
  title,
  description,
  icon,
  action,
  contentClassName,
  className,
  children,
  ...props
}: ModulePageProps) {
  return (
    <section
      data-slot="module-page"
      className={cn(
        "flex min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border bg-card shadow-xs",
        className
      )}
      {...props}
    >
      <ModuleHeader
        title={title}
        description={description}
        icon={icon}
        action={action}
      />
      <ScrollArea className="min-h-0 flex-1">
        <div
          data-slot="module-page-content"
          className={cn(
            "mx-auto w-full max-w-6xl px-4 py-5 sm:px-7 sm:py-7",
            contentClassName
          )}
        >
          {children}
        </div>
      </ScrollArea>
    </section>
  )
}
