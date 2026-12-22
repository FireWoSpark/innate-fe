"use client"

import * as React from "react"
import {
  BanIcon,
  CircleAlertIcon,
  CircleCheckIcon,
  CircleHelpIcon,
  ClockIcon,
  WrenchIcon,
} from "lucide-react"

import { cn } from "../../lib/utils"
import { Badge } from "../ui/badge"
import { CodeBlock, CodeBlockContent } from "../ui/code-block"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "../ui/trace"

// 本包不依赖 ai 包，这里对 ai 的 ToolUIPart / DynamicToolUIPart 做结构化对齐
type ToolPartState =
  | "input-streaming"
  | "input-available"
  | "approval-requested"
  | "approval-responded"
  | "output-available"
  | "output-error"
  | "output-denied"

type ToolUIPart = {
  type: `tool-${string}`
  toolName?: string
  state: ToolPartState
  input?: unknown
  output?: unknown
  errorText?: string
}

type DynamicToolUIPart = {
  type: "dynamic-tool"
  toolName: string
  state: ToolPartState
  input?: unknown
  output?: unknown
  errorText?: string
}

type ToolPart = ToolUIPart | DynamicToolUIPart

type ToolProps = React.ComponentProps<typeof TraceCollapsible>

function Tool({ className, ...props }: ToolProps) {
  return (
    <Trace>
      <TraceCollapsible data-slot="tool" className={cn(className)} {...props} />
    </Trace>
  )
}

type ToolHeaderProps = {
  title?: string
  className?: string
  approved?: boolean
} & (
  | {
      type: ToolUIPart["type"]
      state: ToolUIPart["state"]
      toolName?: never
    }
  | {
      type: DynamicToolUIPart["type"]
      state: DynamicToolUIPart["state"]
      toolName: string
    }
)

function getLineStatus(
  state: ToolPart["state"],
  approved?: boolean
): React.ComponentProps<typeof TraceLine>["status"] {
  if (state === "input-streaming" || state === "input-available") {
    return "running"
  }

  if (state === "approval-responded") {
    return approved ? "running" : undefined
  }

  return state === "output-error" ? "error" : undefined
}

function getLineTitle(
  state: ToolPart["state"],
  subject: string,
  approved?: boolean
): string {
  switch (state) {
    case "input-streaming":
    case "input-available":
      return `Running ${subject}`
    case "approval-requested":
      return `Awaiting approval for ${subject}`
    case "approval-responded":
      return approved ? `Running ${subject}` : `Denied ${subject}`
    case "output-available":
      return `Ran ${subject}`
    case "output-error":
      return `Failed to run ${subject}`
    case "output-denied":
      return `Denied ${subject}`
  }
}

function ToolHeader({
  title,
  toolName,
  state,
  approved,
  className,
}: ToolHeaderProps) {
  const subject = title ?? toolName ?? ""

  return (
    <TraceCollapsibleTrigger data-slot="tool-header" className={cn(className)}>
      <TraceLine status={getLineStatus(state, approved)}>
        <TraceIcon>
          <WrenchIcon data-icon />
        </TraceIcon>
        <TraceTitle>{getLineTitle(state, subject, approved)}</TraceTitle>
      </TraceLine>
    </TraceCollapsibleTrigger>
  )
}

type ToolContentProps = React.ComponentProps<typeof TraceCollapsibleContent>

function ToolContent({ className, ...props }: ToolContentProps) {
  return (
    <TraceCollapsibleContent
      data-slot="tool-content"
      className={cn(className)}
      {...props}
    />
  )
}

function formatJson(value: unknown): string {
  if (value === undefined || value === null) {
    return ""
  }

  if (typeof value === "string") {
    return value
  }

  return JSON.stringify(value, null, 2)
}

type ToolInputProps = React.ComponentProps<"div"> & {
  input: ToolPart["input"]
}

function ToolInput({ input, className, children, ...props }: ToolInputProps) {
  return (
    <CodeBlock
      data-slot="tool-input"
      size="sm"
      className={cn(className)}
      {...props}
    >
      <CodeBlockContent wrap className="max-h-64">
        {children ?? formatJson(input)}
      </CodeBlockContent>
    </CodeBlock>
  )
}

type ToolOutputProps = React.ComponentProps<"div"> & {
  output: ToolPart["output"]
  errorText: ToolPart["errorText"]
}

function ToolOutput({
  output,
  errorText,
  className,
  children,
  ...props
}: ToolOutputProps) {
  return (
    <CodeBlock
      data-slot="tool-output"
      size="sm"
      className={cn(className)}
      {...props}
    >
      <CodeBlockContent wrap className="max-h-64">
        {children ?? errorText ?? formatJson(output)}
      </CodeBlockContent>
    </CodeBlock>
  )
}

const statusLabels: Record<ToolPart["state"], string> = {
  "input-streaming": "Streaming",
  "input-available": "Running",
  "approval-requested": "Awaiting Approval",
  "approval-responded": "Approval Responded",
  "output-available": "Completed",
  "output-error": "Error",
  "output-denied": "Denied",
}

const statusIcons: Record<ToolPart["state"], React.ReactNode> = {
  "input-streaming": <ClockIcon data-icon />,
  "input-available": <ClockIcon data-icon className="animate-pulse" />,
  "approval-requested": <CircleHelpIcon data-icon />,
  "approval-responded": <CircleCheckIcon data-icon />,
  "output-available": <CircleCheckIcon data-icon />,
  "output-error": <CircleAlertIcon data-icon />,
  "output-denied": <BanIcon data-icon />,
}

function getStatusBadge(status: ToolPart["state"]) {
  return (
    <Badge variant="secondary" className="gap-1.5 rounded-full text-xs">
      {statusIcons[status]}
      {statusLabels[status]}
    </Badge>
  )
}

export { Tool, ToolHeader, ToolContent, ToolInput, ToolOutput, getStatusBadge }
export type {
  ToolProps,
  ToolHeaderProps,
  ToolContentProps,
  ToolInputProps,
  ToolOutputProps,
  ToolPart,
}
