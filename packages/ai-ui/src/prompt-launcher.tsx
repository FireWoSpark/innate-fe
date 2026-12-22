"use client"

import * as React from "react"
import { ArrowUpRight } from "lucide-react"
import { cn, personaToneClass } from "@innate/ui"
import type { PersonaTone } from "@innate/ui"

export type PromptLauncherItem = {
  id: string
  title: string
  description: string
  /** 选中后交给输入框的文字 */
  prompt: string
  icon?: React.ReactNode
  tone?: PersonaTone
  /** 卡片底部的一行小字 */
  footer?: React.ReactNode
}

export type PromptLauncherProps = Omit<React.ComponentProps<"div">, "title"> & {
  icon?: React.ReactNode
  title: React.ReactNode
  description?: React.ReactNode
  /** 卡片上方的小标题 */
  caption?: React.ReactNode
  /** 小标题那一行右侧的操作 */
  aside?: React.ReactNode
  prompts: PromptLauncherItem[]
  onSelectPrompt: (prompt: string) => void
}

/** 空会话时的起手页：一句话主张 + 几张提示卡 + 底部的快捷入口。 */
export function PromptLauncher({
  icon,
  title,
  description,
  caption,
  aside,
  prompts,
  onSelectPrompt,
  className,
  children,
  ...props
}: PromptLauncherProps) {
  return (
    <div
      data-slot="prompt-launcher"
      className={cn(
        "flex min-h-full items-center justify-center px-4 pb-36 pt-12 sm:px-8",
        className
      )}
      {...props}
    >
      <div className="w-full max-w-[750px]">
        <div className="mb-8">
          {icon ? (
            <div className="mb-4 flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary [&_svg]:size-5">
              {icon}
            </div>
          ) : null}
          <h2 className="text-2xl font-semibold tracking-tight sm:text-[26px] sm:tracking-[-0.03em]">
            {title}
          </h2>
          {description ? (
            <p className="mt-3 text-[13px] leading-6 text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        {caption || aside ? (
          <div className="mb-3 flex items-center justify-between text-[11px] text-muted-foreground">
            {caption ? <p>{caption}</p> : null}
            {aside}
          </div>
        ) : null}
        <div className="grid gap-3 md:grid-cols-3">
          {prompts.map((item) => (
            <button
              key={item.id}
              type="button"
              data-slot="prompt-card"
              onClick={() => onSelectPrompt(item.prompt)}
              className="group rounded-2xl border bg-card p-4 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md"
            >
              <div className="flex items-center gap-2.5">
                <span
                  data-slot="prompt-card-icon"
                  className={cn(
                    "flex size-8 items-center justify-center rounded-lg [&_svg]:size-4",
                    personaToneClass(item.tone ?? "brand")
                  )}
                >
                  {item.icon}
                </span>
                <span className="text-xs font-medium">{item.title}</span>
              </div>
              <p className="mt-3 min-h-10 text-[11px] leading-5 text-muted-foreground">
                {item.description}
              </p>
              {item.footer ? (
                <p className="mt-3 flex items-center gap-1.5 text-[10px] text-muted-foreground group-hover:text-foreground">
                  <ArrowUpRight className="size-3" />
                  {item.footer}
                </p>
              ) : null}
            </button>
          ))}
        </div>
        {children ? (
          <div
            data-slot="prompt-launcher-footer"
            className="mt-7 space-y-3 text-[11px]"
          >
            {children}
          </div>
        ) : null}
      </div>
    </div>
  )
}

export type PromptLinkProps = Omit<React.ComponentProps<"button">, "type">

/** 起手页底部的快捷入口。 */
export function PromptLink({ className, children, ...props }: PromptLinkProps) {
  return (
    <button
      type="button"
      data-slot="prompt-link"
      className={cn(
        "inline-flex items-center gap-1.5 text-muted-foreground transition-colors hover:text-primary",
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}
