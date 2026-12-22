"use client"

import * as React from "react"

import { cn } from "../../lib/utils"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceLine,
  TraceTitle,
} from "../ui/trace"

type TaskProps = React.ComponentProps<typeof TraceCollapsible>

function Task({ defaultOpen = true, className, ...props }: TaskProps) {
  return (
    <Trace>
      <TraceCollapsible
        data-slot="task"
        defaultOpen={defaultOpen}
        className={cn(className)}
        {...props}
      />
    </Trace>
  )
}

type TaskTriggerProps = React.ComponentProps<typeof TraceCollapsibleTrigger> & {
  title: string
  status?: React.ComponentProps<typeof TraceLine>["status"]
}

function TaskTrigger({
  title,
  status,
  className,
  children,
  ...props
}: TaskTriggerProps) {
  return (
    <TraceCollapsibleTrigger
      data-slot="task-trigger"
      className={cn(className)}
      {...props}
    >
      <TraceLine status={status}>
        {children}
        <TraceTitle>{title}</TraceTitle>
      </TraceLine>
    </TraceCollapsibleTrigger>
  )
}

type TaskContentProps = React.ComponentProps<typeof TraceCollapsibleContent>

function TaskContent({
  keepMounted = true,
  className,
  children,
  ...props
}: TaskContentProps) {
  return (
    <TraceCollapsibleContent
      data-slot="task-content"
      keepMounted={keepMounted}
      className={cn(className)}
      {...props}
    >
      <Trace>{children}</Trace>
    </TraceCollapsibleContent>
  )
}

type TaskItemProps = React.ComponentProps<typeof TraceLine>

function TaskItem({ className, children, ...props }: TaskItemProps) {
  return (
    <TraceLine data-slot="task-item" className={cn(className)} {...props}>
      <TraceTitle>{children}</TraceTitle>
    </TraceLine>
  )
}

type TaskItemFileProps = React.ComponentProps<"div">

function TaskItemFile({ className, ...props }: TaskItemFileProps) {
  return (
    <div
      data-slot="task-item-file"
      className={cn(
        "inline-flex items-center gap-1 rounded-md border bg-secondary " +
          "px-1.5 py-0.5 text-foreground text-xs",
        className
      )}
      {...props}
    />
  )
}

export { Task, TaskTrigger, TaskContent, TaskItem, TaskItemFile }
export type {
  TaskProps,
  TaskTriggerProps,
  TaskContentProps,
  TaskItemProps,
  TaskItemFileProps,
}
