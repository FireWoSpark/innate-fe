"use client"

import * as React from "react"
import { CircleCheckIcon, LoaderCircleIcon } from "lucide-react"

import { cn } from "../../lib/utils"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "../ui/trace"

type ReasoningContextValue = {
  isStreaming: boolean
  duration?: string
  open: boolean
}

const ReasoningContext = React.createContext<ReasoningContextValue>({
  isStreaming: false,
  open: false,
})

function useReasoning() {
  return React.useContext(ReasoningContext)
}

type ReasoningProps = React.ComponentProps<"div"> & {
  isStreaming?: boolean
  duration?: string
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

// 流式时打开、结束时收起；人手动开合过一次后以他的选择为准
function Reasoning({
  isStreaming = false,
  duration,
  open: openProp,
  defaultOpen,
  onOpenChange,
  className,
  children,
  ...props
}: ReasoningProps) {
  const [userOpen, setUserOpen] = React.useState<boolean | undefined>(
    defaultOpen
  )
  const isControlled = openProp !== undefined
  const open = (isControlled ? openProp : userOpen) ?? isStreaming
  const setOpen = (next: boolean) => {
    if (!isControlled) {
      setUserOpen(next)
    }
    onOpenChange?.(next)
  }

  return (
    <ReasoningContext.Provider value={{ isStreaming, duration, open }}>
      <Trace className={cn(className)} {...props}>
        <TraceCollapsible open={open} onOpenChange={setOpen}>
          {children}
        </TraceCollapsible>
      </Trace>
    </ReasoningContext.Provider>
  )
}

function ReasoningTrigger({
  className,
  children,
  icon,
  ...props
}: React.ComponentProps<typeof TraceCollapsibleTrigger> & {
  icon?: React.ReactNode
}) {
  const { isStreaming, duration } = useReasoning()

  return (
    <TraceCollapsibleTrigger
      data-slot="reasoning-trigger"
      className={cn(className)}
      {...props}
    >
      <TraceLine status={isStreaming ? "running" : undefined}>
        <TraceIcon>
          {icon ??
            (isStreaming ? (
              <LoaderCircleIcon data-icon className="animate-spin" />
            ) : (
              <CircleCheckIcon data-icon />
            ))}
        </TraceIcon>
        <TraceTitle>
          {children ??
            (isStreaming
              ? "Thinking"
              : duration
                ? `Thought for ${duration}`
                : "Thought")}
        </TraceTitle>
      </TraceLine>
    </TraceCollapsibleTrigger>
  )
}

function ReasoningContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof TraceCollapsibleContent>) {
  return (
    <TraceCollapsibleContent
      data-slot="reasoning-content"
      className={cn("whitespace-pre-wrap", className)}
      {...props}
    >
      {children}
    </TraceCollapsibleContent>
  )
}

export { Reasoning, ReasoningTrigger, ReasoningContent, useReasoning }
