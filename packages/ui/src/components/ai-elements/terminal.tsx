"use client"

import * as React from "react"
import { CheckIcon, CopyIcon, TerminalIcon, Trash2Icon } from "lucide-react"

import { cn } from "../../lib/utils"
import { Button } from "../ui/button"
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

type TerminalContextValue = {
  output: string
  isStreaming: boolean
  autoScroll: boolean
  onClear?: () => void
}

const TerminalContext = React.createContext<TerminalContextValue | null>(null)

function useTerminal() {
  const context = React.useContext(TerminalContext)

  if (!context) {
    throw new Error("Terminal 子组件必须在 Terminal 内使用")
  }

  return context
}

type TerminalProps = React.ComponentProps<"div"> & {
  output: string
  isStreaming?: boolean
  autoScroll?: boolean
  onClear?: () => void
}

function Terminal({
  output,
  isStreaming = false,
  autoScroll = true,
  onClear,
  className,
  children,
  ...props
}: TerminalProps) {
  const [open, setOpen] = React.useState<boolean>()
  const rootRef = React.useRef<HTMLDivElement>(null)

  React.useEffect(() => {
    if (!autoScroll) {
      return
    }

    const content = rootRef.current?.querySelector(
      "[data-slot=code-block-content]"
    )

    if (content) {
      content.scrollTop = content.scrollHeight
    }
  }, [output, autoScroll])

  return (
    <TerminalContext.Provider
      value={{ output, isStreaming, autoScroll, onClear }}
    >
      <div
        ref={rootRef}
        data-slot="terminal"
        className={cn("flex min-w-0 flex-col", className)}
        {...props}
      >
        <Trace>
          <TraceCollapsible
            open={open ?? (isStreaming && output.length > 0)}
            onOpenChange={setOpen}
          >
            {children ?? (
              <>
                <TerminalHeader>
                  <TerminalTitle />
                  <TerminalStatus />
                  <TerminalActions>
                    <TerminalCopyButton />
                    <TerminalClearButton />
                  </TerminalActions>
                </TerminalHeader>
                <TerminalContent />
              </>
            )}
          </TraceCollapsible>
        </Trace>
      </div>
    </TerminalContext.Provider>
  )
}

// 按钮不能嵌在 trigger(button) 里：状态 / 操作区渲染在 trigger 旁
function isTerminalAside(child: React.ReactNode) {
  if (!React.isValidElement(child)) {
    return false
  }

  const slot = (child.props as { "data-slot"?: unknown })["data-slot"]

  return slot === "terminal-status" || slot === "terminal-actions"
}

type TerminalHeaderProps = React.ComponentProps<"div">

function TerminalHeader({
  className,
  children,
  ...props
}: TerminalHeaderProps) {
  const { isStreaming } = useTerminal()
  const items = React.Children.toArray(children)
  const lineItems = items.filter((child) => !isTerminalAside(child))
  const asideItems = items.filter(isTerminalAside)

  return (
    <div
      data-slot="terminal-header"
      className={cn("flex w-full min-w-0 items-center gap-2", className)}
      {...props}
    >
      <TraceCollapsibleTrigger>
        <TraceLine status={isStreaming ? "running" : undefined}>
          {lineItems}
        </TraceLine>
      </TraceCollapsibleTrigger>
      {asideItems}
    </div>
  )
}

type TerminalTitleProps = React.ComponentProps<"div">

function TerminalTitle({ className, children, ...props }: TerminalTitleProps) {
  return (
    <>
      <TraceIcon>
        <TerminalIcon data-icon />
      </TraceIcon>
      <TraceTitle className={cn(className)} {...props}>
        {children}
      </TraceTitle>
    </>
  )
}

type TerminalStatusProps = React.ComponentProps<"div">

function TerminalStatus({
  className,
  children,
  ...props
}: TerminalStatusProps) {
  const { isStreaming } = useTerminal()

  if (!isStreaming) {
    return null
  }

  return (
    <div
      data-slot="terminal-status"
      className={cn(
        "flex items-center gap-2 text-xs text-muted-foreground",
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

type TerminalActionsProps = React.ComponentProps<"div">

function TerminalActions({
  className,
  children,
  ...props
}: TerminalActionsProps) {
  return (
    <div
      data-slot="terminal-actions"
      className={cn("flex items-center gap-1", className)}
      {...props}
    >
      {children}
    </div>
  )
}

type TerminalCopyButtonProps = React.ComponentProps<typeof Button> & {
  onCopy?: () => void
  onError?: (error: Error) => void
  timeout?: number
}

function TerminalCopyButton({
  onCopy,
  onError,
  timeout = 2000,
  className,
  children,
  onClick,
  ...props
}: TerminalCopyButtonProps) {
  const { output } = useTerminal()
  const [copied, setCopied] = React.useState(false)

  React.useEffect(() => {
    if (!copied) {
      return
    }

    const timer = setTimeout(() => setCopied(false), timeout)
    return () => clearTimeout(timer)
  }, [copied, timeout])

  return (
    <Button
      data-slot="terminal-copy-button"
      variant="ghost"
      size="icon"
      aria-label={copied ? "Copied" : "Copy"}
      className={cn("shrink-0", className)}
      onClick={(event) => {
        onClick?.(event)
        navigator.clipboard
          .writeText(output)
          .then(() => {
            setCopied(true)
            onCopy?.()
          })
          .catch((error: unknown) => {
            onError?.(error instanceof Error ? error : new Error(String(error)))
          })
      }}
      {...props}
    >
      {children ?? (copied ? <CheckIcon data-icon /> : <CopyIcon data-icon />)}
    </Button>
  )
}

type TerminalClearButtonProps = React.ComponentProps<typeof Button>

function TerminalClearButton({
  className,
  children,
  onClick,
  ...props
}: TerminalClearButtonProps) {
  const { onClear } = useTerminal()

  if (!onClear) {
    return null
  }

  return (
    <Button
      data-slot="terminal-clear-button"
      variant="ghost"
      size="icon"
      aria-label="Clear"
      className={cn("shrink-0", className)}
      onClick={(event) => {
        onClick?.(event)
        onClear()
      }}
      {...props}
    >
      {children ?? <Trash2Icon data-icon />}
    </Button>
  )
}

type TerminalContentProps = React.ComponentProps<typeof TraceCollapsibleContent>

function TerminalContent({
  className,
  children,
  ...props
}: TerminalContentProps) {
  const { output } = useTerminal()

  return (
    <TraceCollapsibleContent
      data-slot="terminal-content"
      className={cn(className)}
      {...props}
    >
      <CodeBlock size="sm">
        <CodeBlockContent wrap className="max-h-64">
          {children ?? output}
        </CodeBlockContent>
      </CodeBlock>
    </TraceCollapsibleContent>
  )
}

export {
  Terminal,
  TerminalHeader,
  TerminalTitle,
  TerminalStatus,
  TerminalActions,
  TerminalCopyButton,
  TerminalClearButton,
  TerminalContent,
}
export type {
  TerminalProps,
  TerminalHeaderProps,
  TerminalTitleProps,
  TerminalStatusProps,
  TerminalActionsProps,
  TerminalCopyButtonProps,
  TerminalClearButtonProps,
  TerminalContentProps,
}
