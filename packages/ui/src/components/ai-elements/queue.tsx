"use client"

import * as React from "react"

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

function Queue({ className, ...props }: React.ComponentProps<typeof Trace>) {
  return <Trace data-slot="queue" className={cn(className)} {...props} />
}

function QueueSection({
  ...props
}: React.ComponentProps<typeof TraceCollapsible>) {
  return <TraceCollapsible data-slot="queue-section" {...props} />
}

function QueueSectionTrigger({
  ...props
}: React.ComponentProps<typeof TraceCollapsibleTrigger>) {
  return (
    <TraceCollapsibleTrigger data-slot="queue-section-trigger" {...props} />
  )
}

function QueueSectionContent({
  ...props
}: React.ComponentProps<typeof TraceCollapsibleContent>) {
  return (
    <TraceCollapsibleContent data-slot="queue-section-content" {...props} />
  )
}

function QueueSectionLabel({
  icon,
  children,
  className,
  ...props
}: React.ComponentProps<typeof TraceLine> & { icon?: React.ReactNode }) {
  return (
    <TraceLine
      data-slot="queue-section-label"
      className={cn(className)}
      {...props}
    >
      <TraceIcon>{icon}</TraceIcon>
      <TraceTitle>{children}</TraceTitle>
    </TraceLine>
  )
}

// 每个小节内的待办列表（原 ScrollArea 已去掉）
function QueueList({
  className,
  ...props
}: React.ComponentProps<typeof Trace>) {
  return <Trace data-slot="queue-list" className={cn(className)} {...props} />
}

function QueueItem({
  className,
  ...props
}: React.ComponentProps<typeof TraceLine>) {
  return (
    <TraceLine data-slot="queue-item" className={cn(className)} {...props} />
  )
}

function QueueItemIndicator({
  className,
  ...props
}: React.ComponentProps<typeof TraceIcon>) {
  return (
    <TraceIcon
      data-slot="queue-item-indicator"
      className={cn(className)}
      {...props}
    />
  )
}

function QueueItemContent({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <TraceTitle
      data-slot="queue-item-content"
      className={cn(className)}
      {...props}
    />
  )
}

function QueueItemDescription({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <TraceDescription
      data-slot="queue-item-description"
      className={cn(className)}
      {...props}
    />
  )
}

export {
  Queue,
  QueueSection,
  QueueSectionTrigger,
  QueueSectionContent,
  QueueSectionLabel,
  QueueList,
  QueueItem,
  QueueItemIndicator,
  QueueItemContent,
  QueueItemDescription,
}
