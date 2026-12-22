"use client"

import * as React from "react"

import { cn } from "../../lib/utils"
import { Button } from "../ui/button"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "../ui/hover-card"
import { Progress } from "../ui/progress"

const PERCENT_MAX = 100

// 本地复述 ai 包 LanguageModelUsage 的形状，避免引入依赖
type ContextUsage = {
  inputTokens?: number
  outputTokens?: number
  reasoningTokens?: number
  cachedInputTokens?: number
}

// 费用由消费方按模型价目表算好传入（原实现走 tokenlens）
type ContextCost = {
  input?: number
  output?: number
  reasoning?: number
  cache?: number
  total?: number
}

type ContextSchema = {
  usedTokens: number
  maxTokens: number
  usage?: ContextUsage
  modelId?: string
  cost?: ContextCost
}

const ContextContext = React.createContext<ContextSchema | null>(null)

function useContextValue() {
  const context = React.useContext(ContextContext)

  if (!context) {
    throw new Error("Context components must be used within Context")
  }

  return context
}

function formatTokens(value: number): string {
  return new Intl.NumberFormat("en-US", { notation: "compact" }).format(value)
}

function formatCost(value: number): string {
  return new Intl.NumberFormat("en-US", {
    currency: "USD",
    style: "currency",
  }).format(value)
}

type ContextProps = React.ComponentProps<typeof HoverCard> & ContextSchema

function Context({
  usedTokens,
  maxTokens,
  usage,
  modelId,
  cost,
  ...props
}: ContextProps) {
  const contextValue = React.useMemo(
    () => ({ cost, maxTokens, modelId, usage, usedTokens }),
    [cost, maxTokens, modelId, usage, usedTokens]
  )

  return (
    <ContextContext.Provider value={contextValue}>
      <HoverCard {...props} />
    </ContextContext.Provider>
  )
}

type ContextTriggerProps = React.ComponentProps<typeof Button>

function ContextTrigger({ children, ...props }: ContextTriggerProps) {
  const { usedTokens, maxTokens } = useContextValue()
  const usedPercent = maxTokens > 0 ? usedTokens / maxTokens : 0
  const renderedPercent = new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 1,
    style: "percent",
  }).format(usedPercent)

  return (
    <HoverCardTrigger
      closeDelay={100}
      delay={10}
      render={<Button type="button" variant="outline" size="sm" {...props} />}
    >
      {children ?? renderedPercent}
    </HoverCardTrigger>
  )
}

type ContextContentProps = React.ComponentProps<typeof HoverCardContent>

function ContextContent({ className, ...props }: ContextContentProps) {
  return (
    <HoverCardContent
      className={cn("min-w-60 divide-y overflow-hidden p-0", className)}
      {...props}
    />
  )
}

type ContextContentHeaderProps = React.ComponentProps<"div">

function ContextContentHeader({
  children,
  className,
  ...props
}: ContextContentHeaderProps) {
  const { usedTokens, maxTokens } = useContextValue()
  const usedPercent = maxTokens > 0 ? usedTokens / maxTokens : 0

  return (
    <div className={cn("w-full space-y-2 p-3", className)} {...props}>
      {children ?? (
        <>
          <div className="flex items-center justify-between gap-3 text-xs">
            <p>Context</p>
            <p className="font-mono text-muted-foreground">
              {formatTokens(usedTokens)} / {formatTokens(maxTokens)}
            </p>
          </div>
          <Progress
            aria-label="Context used"
            value={usedPercent * PERCENT_MAX}
          />
        </>
      )}
    </div>
  )
}

type ContextContentBodyProps = React.ComponentProps<"div">

function ContextContentBody({
  children,
  className,
  ...props
}: ContextContentBodyProps) {
  return (
    <div className={cn("w-full p-3", className)} {...props}>
      {children}
    </div>
  )
}

type ContextContentFooterProps = React.ComponentProps<"div">

function ContextContentFooter({
  children,
  className,
  ...props
}: ContextContentFooterProps) {
  const { cost } = useContextValue()

  return (
    <div
      className={cn(
        "flex w-full items-center justify-between gap-3 bg-secondary p-3 text-xs",
        className
      )}
      {...props}
    >
      {children ?? (
        <>
          <span className="text-muted-foreground">Total cost</span>
          <span>{formatCost(cost?.total ?? 0)}</span>
        </>
      )}
    </div>
  )
}

function TokensWithCost({
  tokens,
  costText,
}: {
  tokens?: number
  costText?: string
}) {
  return (
    <span>
      {tokens === undefined ? "—" : formatTokens(tokens)}
      {costText ? (
        <span className="ml-2 text-muted-foreground">• {costText}</span>
      ) : null}
    </span>
  )
}

type ContextInputUsageProps = React.ComponentProps<"div">

function ContextInputUsage({
  className,
  children,
  ...props
}: ContextInputUsageProps) {
  const { usage, cost } = useContextValue()
  const inputTokens = usage?.inputTokens ?? 0

  if (children) {
    return <>{children}</>
  }

  if (!inputTokens) {
    return null
  }

  return (
    <div
      className={cn("flex items-center justify-between text-xs", className)}
      {...props}
    >
      <span className="text-muted-foreground">Input</span>
      <TokensWithCost
        costText={formatCost(cost?.input ?? 0)}
        tokens={inputTokens}
      />
    </div>
  )
}

type ContextOutputUsageProps = React.ComponentProps<"div">

function ContextOutputUsage({
  className,
  children,
  ...props
}: ContextOutputUsageProps) {
  const { usage, cost } = useContextValue()
  const outputTokens = usage?.outputTokens ?? 0

  if (children) {
    return <>{children}</>
  }

  if (!outputTokens) {
    return null
  }

  return (
    <div
      className={cn("flex items-center justify-between text-xs", className)}
      {...props}
    >
      <span className="text-muted-foreground">Output</span>
      <TokensWithCost
        costText={formatCost(cost?.output ?? 0)}
        tokens={outputTokens}
      />
    </div>
  )
}

type ContextReasoningUsageProps = React.ComponentProps<"div">

function ContextReasoningUsage({
  className,
  children,
  ...props
}: ContextReasoningUsageProps) {
  const { usage, cost } = useContextValue()
  const reasoningTokens = usage?.reasoningTokens ?? 0

  if (children) {
    return <>{children}</>
  }

  if (!reasoningTokens) {
    return null
  }

  return (
    <div
      className={cn("flex items-center justify-between text-xs", className)}
      {...props}
    >
      <span className="text-muted-foreground">Reasoning</span>
      <TokensWithCost
        costText={formatCost(cost?.reasoning ?? 0)}
        tokens={reasoningTokens}
      />
    </div>
  )
}

type ContextCacheUsageProps = React.ComponentProps<"div">

function ContextCacheUsage({
  className,
  children,
  ...props
}: ContextCacheUsageProps) {
  const { usage, cost } = useContextValue()
  const cacheTokens = usage?.cachedInputTokens ?? 0

  if (children) {
    return <>{children}</>
  }

  if (!cacheTokens) {
    return null
  }

  return (
    <div
      className={cn("flex items-center justify-between text-xs", className)}
      {...props}
    >
      <span className="text-muted-foreground">Cache</span>
      <TokensWithCost
        costText={formatCost(cost?.cache ?? 0)}
        tokens={cacheTokens}
      />
    </div>
  )
}

export {
  type ContextProps,
  type ContextTriggerProps,
  type ContextContentProps,
  type ContextContentHeaderProps,
  type ContextContentBodyProps,
  type ContextContentFooterProps,
  type ContextInputUsageProps,
  type ContextOutputUsageProps,
  type ContextReasoningUsageProps,
  type ContextCacheUsageProps,
  Context,
  ContextTrigger,
  ContextContent,
  ContextContentHeader,
  ContextContentBody,
  ContextContentFooter,
  ContextInputUsage,
  ContextOutputUsage,
  ContextReasoningUsage,
  ContextCacheUsage,
}
