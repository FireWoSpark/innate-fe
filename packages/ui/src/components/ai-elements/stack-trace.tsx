"use client"

import * as React from "react"
import { CircleXIcon, CopyIcon } from "lucide-react"

import { cn } from "../../lib/utils"
import { Button } from "../ui/button"
import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from "../ui/trace"

type StackTraceFrame = {
  raw: string
  name?: string
  file?: string
  lineNumber?: string
  internal: boolean
}

// 把堆栈文本解析成错误行 + 帧列表
function parseStackTrace(trace: string) {
  const [errorLine = "", ...lines] = trace
    .split("\n")
    .map((line) => line.trim())
  const separator = errorLine.indexOf(": ")
  const errorType = separator > 0 ? errorLine.slice(0, separator) : undefined
  const errorMessage =
    separator > 0 ? errorLine.slice(separator + 2) : errorLine
  const frames: StackTraceFrame[] = lines
    .filter((line) => line.length > 0)
    .map((raw) => {
      const match = raw.match(/^at (.+) \((.+):(\d+):(\d+)\)$/)
      return {
        raw,
        name: match?.[1],
        file: match?.[2],
        lineNumber: match?.[3],
        internal: raw.includes("node_modules") || raw.includes("node:"),
      }
    })
  return { errorLine, errorType, errorMessage, frames }
}

type StackTraceContextValue = ReturnType<typeof parseStackTrace> & {
  trace: string
  onFilePathClick?: (filePath: string, lineNumber: number) => void
}

const StackTraceContext = React.createContext<StackTraceContextValue | null>(
  null
)

function useStackTrace() {
  const context = React.useContext(StackTraceContext)
  if (!context) {
    throw new Error("StackTrace parts must be used within StackTrace")
  }
  return context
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

type StackTraceProps = React.ComponentProps<"div"> & {
  trace: string
  onFilePathClick?: (filePath: string, lineNumber: number) => void
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
}

function StackTrace({
  trace,
  onFilePathClick,
  defaultOpen,
  open,
  onOpenChange,
  className,
  children,
  ...props
}: StackTraceProps) {
  const parsed = React.useMemo(() => parseStackTrace(trace), [trace])
  const { open: isOpen, setOpen } = useOpenState(
    open,
    defaultOpen,
    onOpenChange
  )

  return (
    <StackTraceContext.Provider value={{ ...parsed, trace, onFilePathClick }}>
      <Trace className={cn(className)} {...props}>
        <TraceCollapsible open={isOpen} onOpenChange={setOpen}>
          {children}
        </TraceCollapsible>
      </Trace>
    </StackTraceContext.Provider>
  )
}

// StackTraceActions 会渲染在 TraceCollapsibleTrigger 之外（按钮不能进 trigger）
function StackTraceHeader({
  className,
  children,
  icon,
  ...props
}: React.ComponentProps<"div"> & { icon?: React.ReactNode }) {
  const inTrigger: React.ReactNode[] = []
  const trailing: React.ReactNode[] = []

  React.Children.forEach(children, (child) => {
    if (React.isValidElement(child) && child.type === StackTraceActions) {
      trailing.push(child)
    } else {
      inTrigger.push(child)
    }
  })

  return (
    <div
      data-slot="stack-trace-header"
      className={cn("flex w-full min-w-0 items-center gap-2", className)}
      {...props}
    >
      <TraceCollapsibleTrigger>
        <TraceLine status="error">
          <TraceIcon>{icon ?? <CircleXIcon data-icon />}</TraceIcon>
          {inTrigger}
        </TraceLine>
      </TraceCollapsibleTrigger>
      {trailing}
    </div>
  )
}

function StackTraceError({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  const { errorType } = useStackTrace()

  return (
    <TraceTitle
      data-slot="stack-trace-error"
      className={cn(className)}
      {...props}
    >
      {children ?? (
        <>
          {"Failed: "}
          <StackTraceErrorType />
          {errorType ? ": " : ""}
          <StackTraceErrorMessage />
        </>
      )}
    </TraceTitle>
  )
}

function StackTraceErrorType({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  const { errorType } = useStackTrace()

  return (
    <span
      data-slot="stack-trace-error-type"
      className={cn(className)}
      {...props}
    >
      {children ?? errorType}
    </span>
  )
}

function StackTraceErrorMessage({
  className,
  children,
  ...props
}: React.ComponentProps<"span">) {
  const { errorMessage } = useStackTrace()

  return (
    <span
      data-slot="stack-trace-error-message"
      className={cn(className)}
      {...props}
    >
      {children ?? errorMessage}
    </span>
  )
}

// 折叠内容顶部重复完整错误（标题会截断）
function StackTraceContent({
  className,
  children,
  ...props
}: React.ComponentProps<typeof TraceCollapsibleContent>) {
  const { errorLine } = useStackTrace()

  return (
    <TraceCollapsibleContent
      data-slot="stack-trace-content"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    >
      <p className="font-mono text-xs text-destructive">{errorLine}</p>
      {children}
    </TraceCollapsibleContent>
  )
}

// 帧列表：node_modules / node: 的帧变暗，文件路径是按钮
function StackTraceFrames({ className, ...props }: React.ComponentProps<"ol">) {
  const { frames, onFilePathClick } = useStackTrace()

  return (
    <ol
      data-slot="stack-trace-frames"
      className={cn(
        "flex flex-col gap-1 overflow-x-auto rounded-md bg-muted p-3 font-mono text-xs",
        className
      )}
      {...props}
    >
      {frames.map((frame) => {
        const { raw, name, file, lineNumber, internal } = frame

        return (
          <li
            key={raw}
            className={cn(
              "whitespace-nowrap",
              internal ? "text-muted-foreground" : "text-foreground"
            )}
          >
            {file && lineNumber ? (
              <>
                {name ? `at ${name} (` : ""}
                <button
                  type="button"
                  className="cursor-pointer rounded-sm underline-offset-2 hover:underline"
                  onClick={() => {
                    if (file && lineNumber) {
                      onFilePathClick?.(file, Number(lineNumber))
                    }
                  }}
                >
                  {file}:{lineNumber}
                </button>
                {name ? ")" : ""}
              </>
            ) : (
              raw
            )}
          </li>
        )
      })}
    </ol>
  )
}

function StackTraceActions({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="stack-trace-actions"
      className={cn("ml-auto flex shrink-0 items-center gap-1", className)}
      {...props}
    />
  )
}

function StackTraceCopyButton({
  className,
  onClick,
  children,
  ...props
}: React.ComponentProps<typeof Button>) {
  const { trace } = useStackTrace()

  return (
    <Button
      data-slot="stack-trace-copy-button"
      type="button"
      variant="ghost"
      size="icon-sm"
      aria-label="Copy stack trace"
      {...props}
      className={cn(className)}
      onClick={(event) => {
        void navigator.clipboard?.writeText(trace)
        onClick?.(event)
      }}
    >
      {children ?? <CopyIcon data-icon />}
    </Button>
  )
}

// 整行都能展开，保留导出但不渲染内容
function StackTraceExpandButton(_props?: React.ComponentProps<"button">) {
  return null
}

export {
  StackTrace,
  StackTraceHeader,
  StackTraceError,
  StackTraceErrorType,
  StackTraceErrorMessage,
  StackTraceContent,
  StackTraceFrames,
  StackTraceActions,
  StackTraceCopyButton,
  StackTraceExpandButton,
}
