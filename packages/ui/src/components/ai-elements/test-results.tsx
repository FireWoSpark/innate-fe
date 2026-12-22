"use client"

import * as React from "react"
import {
  CheckIcon,
  CircleDashedIcon,
  FileCodeIcon,
  FlaskConicalIcon,
  LoaderCircleIcon,
  XIcon,
} from "lucide-react"

import { cn } from "../../lib/utils"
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

type TestStatus = "passed" | "failed" | "skipped" | "running"

type TestResultsSummary = {
  passed: number
  failed: number
  skipped: number
  total: number
  duration?: number
}

const TestResultsContext = React.createContext<TestResultsSummary | undefined>(
  undefined
)

const TestSuiteContext = React.createContext<
  { name: string; status: TestStatus } | undefined
>(undefined)

const TestContext = React.createContext<
  { name: string; status: TestStatus; duration?: number } | undefined
>(undefined)

function formatDuration(duration?: number) {
  if (duration === undefined) {
    return undefined
  }

  return duration < 1000 ? `${duration}ms` : `${(duration / 1000).toFixed(1)}s`
}

function formatCounts(counts: {
  total: number
  failed: number
  skipped: number
}) {
  return [
    `${counts.total} tests`,
    counts.failed > 0 && `${counts.failed} failed`,
    counts.skipped > 0 && `${counts.skipped} skipped`,
  ]
    .filter(Boolean)
    .join(", ")
}

type TestResultsProps = React.ComponentProps<"div"> & {
  summary?: TestResultsSummary
}

function TestResults({
  summary,
  className,
  children,
  ...props
}: TestResultsProps) {
  return (
    <TestResultsContext.Provider value={summary}>
      <Trace data-slot="test-results" className={cn(className)} {...props}>
        <TraceCollapsible defaultOpen={summary ? summary.failed > 0 : true}>
          {children}
        </TraceCollapsible>
      </Trace>
    </TestResultsContext.Provider>
  )
}

type TestResultsHeaderProps = React.ComponentProps<
  typeof TraceCollapsibleTrigger
>

function TestResultsHeader({
  className,
  children,
  ...props
}: TestResultsHeaderProps) {
  const summary = React.useContext(TestResultsContext)

  return (
    <TraceCollapsibleTrigger
      data-slot="test-results-header"
      className={cn(className)}
      {...props}
    >
      <TraceLine status={summary && summary.failed > 0 ? "error" : undefined}>
        <TraceIcon>
          <FlaskConicalIcon data-icon />
        </TraceIcon>
        {children}
      </TraceLine>
    </TraceCollapsibleTrigger>
  )
}

type TestResultsSummaryProps = React.ComponentProps<"span">

function TestResultsSummary({
  className,
  children,
  ...props
}: TestResultsSummaryProps) {
  const summary = React.useContext(TestResultsContext)

  return (
    <TraceTitle className={cn(className)} {...props}>
      {children ?? (summary ? `Ran ${formatCounts(summary)}` : "Test results")}
    </TraceTitle>
  )
}

type TestResultsDurationProps = React.ComponentProps<"span">

function TestResultsDuration({
  className,
  children,
  ...props
}: TestResultsDurationProps) {
  const summary = React.useContext(TestResultsContext)

  return (
    <span
      data-slot="test-results-duration"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    >
      {children ?? formatDuration(summary?.duration)}
    </span>
  )
}

type TestResultsProgressProps = React.ComponentProps<"div">

function TestResultsProgress({
  className,
  children,
  ...props
}: TestResultsProgressProps) {
  const summary = React.useContext(TestResultsContext)
  const total = summary?.total ?? 0
  const passed = summary?.passed ?? 0
  const failed = summary?.failed ?? 0
  const passedPercent = total > 0 ? (passed / total) * 100 : 0
  const failedPercent = total > 0 ? (failed / total) * 100 : 0

  return (
    <div
      data-slot="test-results-progress"
      className={cn("space-y-2", className)}
      {...props}
    >
      {children ?? (
        <>
          <div className="flex h-2 overflow-hidden rounded-full bg-muted">
            <div
              className="bg-success transition-all"
              style={{ width: `${passedPercent}%` }}
            />
            <div
              className="bg-destructive transition-all"
              style={{ width: `${failedPercent}%` }}
            />
          </div>
          <div className="flex justify-between text-xs text-muted-foreground">
            <span>
              {passed}/{total} tests passed
            </span>
            <span>{passedPercent.toFixed(0)}%</span>
          </div>
        </>
      )}
    </div>
  )
}

type TestResultsContentProps = React.ComponentProps<
  typeof TraceCollapsibleContent
>

function TestResultsContent({
  keepMounted = true,
  className,
  children,
  ...props
}: TestResultsContentProps) {
  return (
    <TraceCollapsibleContent
      data-slot="test-results-content"
      keepMounted={keepMounted}
      className={cn(className)}
      {...props}
    >
      <Trace>{children}</Trace>
    </TraceCollapsibleContent>
  )
}

type TestSuiteProps = React.ComponentProps<typeof TraceCollapsible> & {
  name: string
  status: TestStatus
}

function TestSuite({
  name,
  status,
  defaultOpen,
  className,
  children,
  ...props
}: TestSuiteProps) {
  return (
    <TestSuiteContext.Provider value={{ name, status }}>
      <TraceCollapsible
        data-slot="test-suite"
        defaultOpen={defaultOpen ?? status === "failed"}
        className={cn(className)}
        {...props}
      >
        {children}
      </TraceCollapsible>
    </TestSuiteContext.Provider>
  )
}

type TestSuiteNameProps = React.ComponentProps<typeof TraceCollapsibleTrigger>

function TestSuiteName({ className, children, ...props }: TestSuiteNameProps) {
  const suite = React.useContext(TestSuiteContext)

  return (
    <TraceCollapsibleTrigger
      data-slot="test-suite-name"
      className={cn(className)}
      {...props}
    >
      <TraceLine status={suite?.status === "failed" ? "error" : undefined}>
        <TraceIcon>
          <FileCodeIcon data-icon />
        </TraceIcon>
        <TraceTitle>{suite?.name}</TraceTitle>
        {children}
      </TraceLine>
    </TraceCollapsibleTrigger>
  )
}

type TestSuiteStatsProps = React.ComponentProps<"div"> & {
  passed?: number
  failed?: number
  skipped?: number
}

function TestSuiteStats({
  passed = 0,
  failed = 0,
  skipped = 0,
  className,
  children,
  ...props
}: TestSuiteStatsProps) {
  return (
    <div
      data-slot="test-suite-stats"
      className={cn("ml-auto flex items-center gap-2 text-xs", className)}
      {...props}
    >
      {children ?? (
        <>
          {passed > 0 && (
            <span className="text-success-foreground">{passed} passed</span>
          )}
          {failed > 0 && (
            <span className="text-destructive">{failed} failed</span>
          )}
          {skipped > 0 && (
            <span className="text-warning-foreground">{skipped} skipped</span>
          )}
        </>
      )}
    </div>
  )
}

type TestSuiteContentProps = React.ComponentProps<
  typeof TraceCollapsibleContent
>

function TestSuiteContent({
  keepMounted = true,
  className,
  children,
  ...props
}: TestSuiteContentProps) {
  return (
    <TraceCollapsibleContent
      data-slot="test-suite-content"
      keepMounted={keepMounted}
      className={cn(className)}
      {...props}
    >
      <Trace>{children}</Trace>
    </TraceCollapsibleContent>
  )
}

const testStatusIcons: Record<TestStatus, React.ReactNode> = {
  passed: <CheckIcon data-icon />,
  failed: <XIcon data-icon />,
  skipped: <CircleDashedIcon data-icon />,
  running: <LoaderCircleIcon data-icon className="animate-spin" />,
}

const testStatusStyles: Record<TestStatus, string> = {
  passed: "text-success-foreground",
  failed: "text-destructive",
  skipped: "text-warning-foreground",
  running: "text-info-foreground",
}

type TestProps = React.ComponentProps<"div"> & {
  name: string
  status: TestStatus
  duration?: number
}

function Test({
  name,
  status,
  duration,
  className,
  children,
  ...props
}: TestProps) {
  return (
    <TestContext.Provider value={{ name, status, duration }}>
      <div data-slot="test" className={cn(className)} {...props}>
        <TraceLine
          status={
            status === "failed"
              ? "error"
              : status === "running"
                ? "running"
                : undefined
          }
        >
          <TraceIcon>{testStatusIcons[status]}</TraceIcon>
          <TraceTitle>{name}</TraceTitle>
        </TraceLine>
        {children}
      </div>
    </TestContext.Provider>
  )
}

type TestNameProps = React.ComponentProps<"span">

function TestName({ className, children, ...props }: TestNameProps) {
  const test = React.useContext(TestContext)

  return (
    <span data-slot="test-name" className={cn("flex-1", className)} {...props}>
      {children ?? test?.name}
    </span>
  )
}

type TestDurationProps = React.ComponentProps<"span">

function TestDuration({ className, children, ...props }: TestDurationProps) {
  const test = React.useContext(TestContext)

  return (
    <span
      data-slot="test-duration"
      className={cn("ml-auto text-xs text-muted-foreground", className)}
      {...props}
    >
      {children ??
        (test?.duration !== undefined ? `${test.duration}ms` : undefined)}
    </span>
  )
}

type TestStatusProps = React.ComponentProps<"span">

function TestStatus({ className, children, ...props }: TestStatusProps) {
  const test = React.useContext(TestContext)
  const status = test?.status

  return (
    <span
      data-slot="test-status"
      className={cn("shrink-0", status && testStatusStyles[status], className)}
      {...props}
    >
      {children ?? (status ? testStatusIcons[status] : null)}
    </span>
  )
}

type TestErrorProps = React.ComponentProps<"div">

function TestError({ className, children, ...props }: TestErrorProps) {
  return (
    <CodeBlock
      data-slot="test-error"
      size="sm"
      className={cn(className)}
      {...props}
    >
      <CodeBlockContent wrap className="max-h-64">
        {children}
      </CodeBlockContent>
    </CodeBlock>
  )
}

type TestErrorMessageProps = React.ComponentProps<"p">

function TestErrorMessage({
  className,
  children,
  ...props
}: TestErrorMessageProps) {
  return (
    <p
      data-slot="test-error-message"
      className={cn("text-sm font-medium text-destructive", className)}
      {...props}
    >
      {children}
    </p>
  )
}

type TestErrorStackProps = React.ComponentProps<"pre">

function TestErrorStack({
  className,
  children,
  ...props
}: TestErrorStackProps) {
  return (
    <pre
      data-slot="test-error-stack"
      className={cn(
        "mt-2 overflow-auto font-mono text-xs text-destructive/70",
        className
      )}
      {...props}
    >
      {children}
    </pre>
  )
}

export {
  TestResults,
  TestResultsHeader,
  TestResultsSummary,
  TestResultsDuration,
  TestResultsProgress,
  TestResultsContent,
  TestSuite,
  TestSuiteName,
  TestSuiteStats,
  TestSuiteContent,
  Test,
  TestName,
  TestDuration,
  TestStatus,
  TestError,
  TestErrorMessage,
  TestErrorStack,
}
export type {
  TestResultsProps,
  TestResultsHeaderProps,
  TestResultsSummaryProps,
  TestResultsDurationProps,
  TestResultsProgressProps,
  TestResultsContentProps,
  TestSuiteProps,
  TestSuiteNameProps,
  TestSuiteStatsProps,
  TestSuiteContentProps,
  TestProps,
  TestNameProps,
  TestDurationProps,
  TestStatusProps,
  TestErrorProps,
  TestErrorMessageProps,
  TestErrorStackProps,
}
