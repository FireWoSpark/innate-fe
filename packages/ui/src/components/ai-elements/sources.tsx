"use client"

import * as React from "react"
import { ArrowUpRightIcon, GlobeIcon } from "lucide-react"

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

type SourcesProps = React.ComponentProps<"div"> & {
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

function Sources({
  defaultOpen,
  open,
  onOpenChange,
  className,
  children,
  ...props
}: SourcesProps) {
  const { open: isOpen, setOpen } = useOpenState(
    open,
    defaultOpen,
    onOpenChange
  )

  return (
    <Trace className={cn(className)} {...props}>
      <TraceCollapsible open={isOpen} onOpenChange={setOpen}>
        {children}
      </TraceCollapsible>
    </Trace>
  )
}

function SourcesTrigger({
  className,
  children,
  count,
  icon,
  ...props
}: React.ComponentProps<typeof TraceCollapsibleTrigger> & {
  count?: number
  icon?: React.ReactNode
}) {
  return (
    <TraceCollapsibleTrigger
      data-slot="sources-trigger"
      className={cn(className)}
      {...props}
    >
      <TraceLine>
        <TraceIcon>{icon ?? <GlobeIcon data-icon />}</TraceIcon>
        <TraceTitle>
          {children ??
            (count !== undefined ? `Used ${count} sources` : "Sources")}
        </TraceTitle>
      </TraceLine>
    </TraceCollapsibleTrigger>
  )
}

// 折叠内容 + 内层 Trace，链接用 Source 组合
function SourcesContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof TraceCollapsibleContent>) {
  return (
    <TraceCollapsibleContent
      data-slot="sources-content"
      className={cn(className)}
      {...props}
    >
      <Trace>{children}</Trace>
    </TraceCollapsibleContent>
  )
}

function sourceHostname(href: string) {
  try {
    return new URL(href).hostname
  } catch {
    return href
  }
}

type SourceProps = React.ComponentProps<"a"> & {
  title?: string
  icon?: React.ReactNode
}

function Source({
  className,
  children,
  title,
  icon,
  href,
  ...props
}: SourceProps) {
  return (
    <a
      data-slot="source"
      href={href}
      target="_blank"
      rel="noreferrer"
      className={cn(className)}
      {...props}
    >
      <TraceLine>
        <TraceIcon>{icon ?? <GlobeIcon data-icon />}</TraceIcon>
        <TraceTitle>
          {children ?? title ?? (href ? sourceHostname(href) : "")}
          <span className="sr-only"> (opens in a new tab)</span>
        </TraceTitle>
        <TraceIcon>
          <ArrowUpRightIcon data-icon />
        </TraceIcon>
      </TraceLine>
    </a>
  )
}

export { Sources, SourcesTrigger, SourcesContent, Source }
