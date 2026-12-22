"use client"

import * as React from "react"
import {
  Button,
  ScrollArea,
  Separator,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  cn,
} from "@innate/ui"

export type DockItem = {
  id: string
  /** 可访问名称，也是 tooltip 的文字 */
  label: string
  icon: React.ReactNode
  active?: boolean
  /** true 是小红点；字符串是小角标；节点原样渲染 */
  badge?: boolean | React.ReactNode
  onSelect: () => void
}

export type DockProps = Omit<React.ComponentProps<"nav">, "title" | "ref"> & {
  /** nav 是导航，激活态用 aria-current；aside 是工具栏，激活态用 aria-pressed */
  as?: "nav" | "aside"
  label: string
  tooltipSide?: "left" | "right"
  items: DockItem[]
  /** 顶部区域：logo */
  leading?: React.ReactNode
  /** 底部区域：计数、头像 */
  trailing?: React.ReactNode
  /** 分组：这些 id 之前画一条细线 */
  groupBefore?: string[]
}

/**
 * 竖排图标栏。左栏导航、右栏工具共用，不带路由也不带数据。
 * ref 指到根元素：调用方要在它里面找按钮（例如面板关闭后把焦点还给触发按钮）。
 */
export const Dock = React.forwardRef<HTMLElement, DockProps>(function Dock(
  {
    as = "nav",
    label,
    tooltipSide = "right",
    items,
    leading,
    trailing,
    groupBefore = [],
    className,
    ...props
  },
  ref
) {
  const Tag = as
  return (
    <Tag
      ref={ref}
      data-slot="dock"
      aria-label={label}
      className={cn(
        "flex w-14 shrink-0 flex-col items-center gap-2 rounded-2xl border bg-card py-3 shadow-dock",
        className
      )}
      {...props}
    >
      {leading ? <div data-slot="dock-leading">{leading}</div> : null}
      <ScrollArea
        data-slot="dock-items"
        className="min-h-0 flex-1 [&_[data-slot=scroll-area-scrollbar]]:hidden"
      >
        <div className="flex flex-col items-center gap-1.5">
          {items.map((item) => (
            <React.Fragment key={item.id}>
              {groupBefore.includes(item.id) ? (
                <Separator className="my-1.5 w-6" />
              ) : null}
              <DockButton
                item={item}
                side={tooltipSide}
                pressed={as === "aside"}
              />
            </React.Fragment>
          ))}
        </div>
      </ScrollArea>
      {trailing ? <div data-slot="dock-trailing">{trailing}</div> : null}
    </Tag>
  )
})

function DockBadge({ children }: { children: React.ReactNode }) {
  if (children === true) {
    return (
      <span
        data-slot="dock-badge"
        className="pointer-events-none absolute top-2 right-2 size-1.5 rounded-full bg-primary"
      />
    )
  }
  if (typeof children === "string") {
    // 文字角标挂在图标下沿居中，避开右上角的小红点位
    return (
      <span
        data-slot="dock-badge"
        className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 rounded-full bg-primary px-1 text-[9px] leading-4 whitespace-nowrap text-primary-foreground"
      >
        {children}
      </span>
    )
  }
  return <>{children}</>
}

function DockButton({
  item,
  side,
  pressed,
}: {
  item: DockItem
  side: "left" | "right"
  pressed: boolean
}) {
  return (
    <Tooltip>
      <TooltipTrigger
        data-slot="dock-item"
        render={
          <Button
            type="button"
            variant="ghost"
            size="icon-lg"
            aria-label={item.label}
            aria-pressed={pressed ? Boolean(item.active) : undefined}
            aria-current={pressed || !item.active ? undefined : "page"}
            className={cn(
              "relative rounded-xl text-muted-foreground hover:text-foreground",
              item.active &&
                "bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary"
            )}
            onClick={item.onSelect}
          />
        }
      >
        {item.icon}
        {item.badge ? <DockBadge>{item.badge}</DockBadge> : null}
      </TooltipTrigger>
      <TooltipContent side={side}>{item.label}</TooltipContent>
    </Tooltip>
  )
}
