"use client"

import * as React from "react"
import { cn } from "@innate/ui"

export type WorkBriefProps = Omit<React.ComponentProps<"div">, "title"> & {
  title?: React.ReactNode
  /** 右上角的徽章位，例如「待你选择」 */
  badge?: React.ReactNode
  question: React.ReactNode
  hint?: React.ReactNode
  suggestions: string[]
  onSelectSuggestion: (suggestion: string) => void
}

/** 开工前的澄清卡：先问清楚，再给几个可以直接点的回答。 */
export function WorkBrief({
  title = "开工前",
  badge,
  question,
  hint,
  suggestions,
  onSelectSuggestion,
  className,
  ...props
}: WorkBriefProps) {
  return (
    <div
      data-slot="work-brief"
      className={cn(
        "overflow-hidden rounded-2xl border bg-card shadow-xs",
        className
      )}
      {...props}
    >
      <div className="flex items-center justify-between gap-2 border-b bg-primary/5 px-4 py-3">
        <div className="text-xs font-medium">{title}</div>
        {badge}
      </div>
      <div className="p-4">
        <p className="text-xs leading-6 text-secondary-foreground">{question}</p>
        {hint ? (
          <p className="mt-2 text-[11px] leading-5 text-muted-foreground">
            {hint}
          </p>
        ) : null}
        <div className="mt-4 space-y-2">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              type="button"
              data-slot="work-brief-suggestion"
              onClick={() => onSelectSuggestion(suggestion)}
              className="flex w-full items-center gap-2 rounded-lg border px-3 py-2.5 text-left text-[11px] text-secondary-foreground transition-colors hover:bg-muted"
            >
              <span
                className="size-3 shrink-0 rounded-full border border-ring"
                aria-hidden="true"
              />
              {suggestion}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
