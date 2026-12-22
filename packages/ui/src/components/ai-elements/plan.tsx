"use client"

import * as React from "react"
import { RouteIcon } from "lucide-react"

import { cn } from "../../lib/utils"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "../ui/trace"

type PlanContextValue = {
  isStreaming: boolean
}

const PlanContext = React.createContext<PlanContextValue>({
  isStreaming: false,
})

function usePlan() {
  return React.useContext(PlanContext)
}

// 受控 / 非受控统一收敛为一对 open + onOpenChange
function useOpenState(
  open: boolean | undefined,
  defaultOpen: boolean | undefined,
  onOpenChange: ((open: boolean) => void) | undefined
) {
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen)
  const isOpen = open ?? uncontrolledOpen ?? false
  const setOpen = (next: boolean) => {
    setUncontrolledOpen(next)
    onOpenChange?.(next)
  }
  return { open: isOpen, setOpen }
}

type PlanProps = React.ComponentProps<"div"> & {
  isStreaming?: boolean
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

function Plan({
  isStreaming = false,
  defaultOpen = true,
  open,
  onOpenChange,
  className,
  children,
  ...props
}: PlanProps) {
  const { open: isOpen, setOpen } = useOpenState(
    open,
    defaultOpen,
    onOpenChange
  )

  return (
    <PlanContext.Provider value={{ isStreaming }}>
      <Trace className={cn(className)} {...props}>
        <TraceCollapsible open={isOpen} onOpenChange={setOpen}>
          {children}
        </TraceCollapsible>
      </Trace>
    </PlanContext.Provider>
  )
}

// PlanAction 会渲染在 TraceCollapsibleTrigger 之外（按钮不能进 trigger）
function PlanHeader({
  className,
  children,
  icon,
  ...props
}: React.ComponentProps<"div"> & { icon?: React.ReactNode }) {
  const { isStreaming } = usePlan()
  const inTrigger: React.ReactNode[] = []
  const trailing: React.ReactNode[] = []

  React.Children.forEach(children, (child) => {
    if (React.isValidElement(child) && child.type === PlanAction) {
      trailing.push(child)
    } else {
      inTrigger.push(child)
    }
  })

  return (
    <div
      data-slot="plan-header"
      className={cn("flex w-full min-w-0 items-center gap-2", className)}
      {...props}
    >
      <TraceCollapsibleTrigger>
        <TraceLine status={isStreaming ? "running" : undefined}>
          <TraceIcon>{icon ?? <RouteIcon data-icon />}</TraceIcon>
          {inTrigger}
        </TraceLine>
      </TraceCollapsibleTrigger>
      {trailing}
    </div>
  )
}

// 整行都可展开，保留导出但只渲染子内容
function PlanTrigger({ children }: React.PropsWithChildren) {
  return <>{children}</>
}

function PlanTitle({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <TraceTitle data-slot="plan-title" className={cn(className)} {...props} />
  )
}

function PlanDescription({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <TraceDescription
      data-slot="plan-description"
      className={cn(className)}
      {...props}
    />
  )
}

// 折叠内容 + 内层 Trace，步骤用 TraceLine 组合
function PlanContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof TraceCollapsibleContent>) {
  return (
    <TraceCollapsibleContent
      data-slot="plan-content"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    >
      <Trace>{children}</Trace>
    </TraceCollapsibleContent>
  )
}

function PlanAction({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="plan-action"
      className={cn("ml-auto flex shrink-0 items-center gap-1", className)}
      {...props}
    />
  )
}

function PlanFooter({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="plan-footer" className={cn(className)} {...props} />
}

export {
  Plan,
  PlanHeader,
  PlanTrigger,
  PlanTitle,
  PlanDescription,
  PlanContent,
  PlanAction,
  PlanFooter,
}
