"use client"

import * as React from "react"
import type { LucideIcon } from "lucide-react"
import { BrainIcon, DotIcon } from "lucide-react"

import { cn } from "../../lib/utils"
import { Badge } from "../ui/badge"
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

// AI SDK Elements 的 step 状态词汇：active / pending / complete
// （额外补 error，对应 TraceLine 的失败态）
type ChainOfThoughtStatus = "complete" | "active" | "pending" | "error"

function toTraceStatus(
  status: ChainOfThoughtStatus = "complete"
): "running" | "pending" | "error" | undefined {
  if (status === "active") {
    return "running"
  }

  if (status === "complete") {
    return undefined
  }

  return status
}

type ChainOfThoughtProps = React.ComponentProps<"div"> & {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

function ChainOfThought({
  className,
  open,
  defaultOpen = false,
  onOpenChange,
  children,
  ...props
}: ChainOfThoughtProps) {
  const [internalOpen, setInternalOpen] = React.useState(defaultOpen)
  const isOpen = open ?? internalOpen

  const handleOpenChange = React.useCallback(
    (next: boolean) => {
      setInternalOpen(next)
      onOpenChange?.(next)
    },
    [onOpenChange]
  )

  return (
    <Trace {...props} className={className}>
      <TraceCollapsible open={isOpen} onOpenChange={handleOpenChange}>
        {children}
      </TraceCollapsible>
    </Trace>
  )
}

type ChainOfThoughtHeaderProps = React.ComponentProps<
  typeof TraceCollapsibleTrigger
> & {
  icon?: LucideIcon
  status?: ChainOfThoughtStatus
}

function ChainOfThoughtHeader({
  className,
  children,
  icon: Icon = BrainIcon,
  status = "complete",
  ...props
}: ChainOfThoughtHeaderProps) {
  return (
    <TraceCollapsibleTrigger className={className} {...props}>
      <TraceLine status={toTraceStatus(status)}>
        <TraceIcon>
          <Icon data-icon />
        </TraceIcon>
        <TraceTitle>{children ?? "Chain of Thought"}</TraceTitle>
      </TraceLine>
    </TraceCollapsibleTrigger>
  )
}

type ChainOfThoughtStepProps = {
  className?: string
  icon?: LucideIcon
  label: React.ReactNode
  description?: React.ReactNode
  status?: ChainOfThoughtStatus
  defaultOpen?: boolean
  children?: React.ReactNode
}

function ChainOfThoughtStep({
  className,
  icon: Icon = DotIcon,
  label,
  description,
  status = "complete",
  defaultOpen,
  children,
}: ChainOfThoughtStepProps) {
  const traceStatus = toTraceStatus(status)

  const line = (
    <TraceLine status={traceStatus}>
      <TraceIcon>
        <Icon data-icon />
      </TraceIcon>
      <TraceTitle>{label}</TraceTitle>
      {description != null && (
        <TraceDescription>{description}</TraceDescription>
      )}
    </TraceLine>
  )

  if (!children) {
    return <div className={className}>{line}</div>
  }

  return (
    <TraceCollapsible defaultOpen={defaultOpen} className={className}>
      <TraceCollapsibleTrigger>{line}</TraceCollapsibleTrigger>
      <TraceCollapsibleContent>{children}</TraceCollapsibleContent>
    </TraceCollapsible>
  )
}

type ChainOfThoughtSearchResultsProps = React.ComponentProps<"div">

function ChainOfThoughtSearchResults({
  className,
  ...props
}: ChainOfThoughtSearchResultsProps) {
  return (
    <div
      className={cn("flex flex-wrap items-center gap-2", className)}
      {...props}
    />
  )
}

type ChainOfThoughtSearchResultProps = React.ComponentProps<typeof Badge>

function ChainOfThoughtSearchResult({
  className,
  children,
  ...props
}: ChainOfThoughtSearchResultProps) {
  return (
    <Badge
      className={cn("gap-1 px-2 py-0.5 font-normal text-xs", className)}
      variant="secondary"
      {...props}
    >
      {children}
    </Badge>
  )
}

type ChainOfThoughtContentProps = React.ComponentProps<
  typeof TraceCollapsibleContent
>

function ChainOfThoughtContent({
  className,
  children,
  ...props
}: ChainOfThoughtContentProps) {
  return (
    <TraceCollapsibleContent keepMounted className={className} {...props}>
      <Trace>{children}</Trace>
    </TraceCollapsibleContent>
  )
}

type ChainOfThoughtImageProps = React.ComponentProps<"div"> & {
  caption?: string
}

function ChainOfThoughtImage({
  className,
  children,
  caption,
  ...props
}: ChainOfThoughtImageProps) {
  return (
    <div className={cn("mt-2 space-y-2", className)} {...props}>
      <div className="relative flex max-h-[22rem] items-center justify-center overflow-hidden rounded-lg bg-muted p-3">
        {children}
      </div>
      {caption && <p className="text-muted-foreground text-xs">{caption}</p>}
    </div>
  )
}

export {
  type ChainOfThoughtProps,
  type ChainOfThoughtHeaderProps,
  type ChainOfThoughtStepProps,
  type ChainOfThoughtSearchResultsProps,
  type ChainOfThoughtSearchResultProps,
  type ChainOfThoughtContentProps,
  type ChainOfThoughtImageProps,
  ChainOfThought,
  ChainOfThoughtHeader,
  ChainOfThoughtStep,
  ChainOfThoughtSearchResults,
  ChainOfThoughtSearchResult,
  ChainOfThoughtContent,
  ChainOfThoughtImage,
}
