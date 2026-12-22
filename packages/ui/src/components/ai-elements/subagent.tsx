"use client"

import * as React from "react"
import { BotIcon } from "lucide-react"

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

// 本包不依赖 ai 包，这里对 ai 的 Tool 定义做结构化对齐
type Tool = {
  name?: string
  description?: string
  inputSchema?: unknown
  jsonSchema?: unknown
}

type AgentProps = React.ComponentProps<typeof TraceCollapsible>

function Agent({ className, ...props }: AgentProps) {
  return (
    <Trace>
      <TraceCollapsible
        data-slot="agent"
        className={cn(className)}
        {...props}
      />
    </Trace>
  )
}

type AgentHeaderProps = React.ComponentProps<typeof TraceCollapsibleTrigger> & {
  name: string
  model?: string
}

function AgentHeader({
  name,
  model,
  className,
  children,
  ...props
}: AgentHeaderProps) {
  return (
    <TraceCollapsibleTrigger
      data-slot="agent-header"
      className={cn(className)}
      {...props}
    >
      <TraceLine>
        <TraceIcon>
          <BotIcon data-icon />
        </TraceIcon>
        <TraceTitle>{name}</TraceTitle>
        {model ? <Badge variant="secondary">{model}</Badge> : null}
        {children}
      </TraceLine>
    </TraceCollapsibleTrigger>
  )
}

type AgentContentProps = React.ComponentProps<typeof TraceCollapsibleContent>

function AgentContent({ className, ...props }: AgentContentProps) {
  return (
    <TraceCollapsibleContent
      data-slot="agent-content"
      keepMounted
      className={cn(className)}
      {...props}
    />
  )
}

type AgentInstructionsProps = React.ComponentProps<"div"> & {
  children: string
}

function AgentInstructions({
  className,
  children,
  ...props
}: AgentInstructionsProps) {
  return (
    <div
      data-slot="agent-instructions"
      className={cn("space-y-2", className)}
      {...props}
    >
      <span className="text-sm font-medium text-muted-foreground">
        Instructions
      </span>
      <div className="rounded-md bg-muted/50 p-3 text-sm text-muted-foreground">
        <p>{children}</p>
      </div>
    </div>
  )
}

type AgentToolsProps = React.ComponentProps<typeof Trace>

function AgentTools({ className, ...props }: AgentToolsProps) {
  return <Trace data-slot="agent-tools" className={cn(className)} {...props} />
}

type AgentToolProps = React.ComponentProps<typeof TraceLine> & {
  tool: Tool
}

function AgentTool({ tool, className, children, ...props }: AgentToolProps) {
  return (
    <TraceLine data-slot="agent-tool" className={cn(className)} {...props}>
      <TraceTitle>{tool.description ?? "No description"}</TraceTitle>
      {children}
    </TraceLine>
  )
}

type AgentOutputProps = React.ComponentProps<"div"> & {
  schema: string
}

function AgentOutput({ schema, className, ...props }: AgentOutputProps) {
  return (
    <div
      data-slot="agent-output"
      className={cn("space-y-2", className)}
      {...props}
    >
      <span className="text-sm font-medium text-muted-foreground">
        Output Schema
      </span>
      <CodeBlock size="sm">
        <CodeBlockContent wrap>{schema}</CodeBlockContent>
      </CodeBlock>
    </div>
  )
}

export {
  Agent,
  AgentHeader,
  AgentContent,
  AgentInstructions,
  AgentTools,
  AgentTool,
  AgentOutput,
}
export type {
  AgentProps,
  AgentHeaderProps,
  AgentContentProps,
  AgentInstructionsProps,
  AgentToolsProps,
  AgentToolProps,
  AgentOutputProps,
}
