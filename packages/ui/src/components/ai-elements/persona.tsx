"use client"

import * as React from "react"

import { cn } from "../../lib/utils"
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar"

/**
 * Agent / Team 的身份色调。soft 底 + foreground，成对定义在 tokens.css。
 * 色相刻意避开 270–330：仓库主题不用紫色调（见 test/theme-tokens.test.ts）。
 */
export type PersonaTone = "brand" | "blue" | "orange" | "yellow" | "cyan" | "pink"

const toneStyles: Record<Exclude<PersonaTone, "brand">, string> = {
  blue: "bg-agent-blue text-agent-blue-foreground",
  orange: "bg-agent-orange text-agent-orange-foreground",
  yellow: "bg-agent-yellow text-agent-yellow-foreground",
  cyan: "bg-agent-cyan text-agent-cyan-foreground",
  pink: "bg-agent-pink text-agent-pink-foreground",
}

/** 色调 → 配色类名。头像以外的场合（图标片、选中底）也用它。 */
export function personaToneClass(tone: PersonaTone) {
  return tone === "brand" ? "bg-primary text-primary-foreground" : toneStyles[tone]
}

const autoTones: readonly Exclude<PersonaTone, "brand">[] = [
  "blue",
  "orange",
  "yellow",
  "cyan",
  "pink",
]

/** 没有显式配色时，由 id 稳定地取一个色调。 */
export function personaToneFor(id: string) {
  let hash = 0
  for (const char of id) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  }
  return autoTones[hash % autoTones.length]
}

function initialOf(name: React.ReactNode) {
  if (typeof name !== "string") {
    return "•"
  }
  return Array.from(name.trim())[0] ?? "•"
}

export type PersonaProps = Omit<React.ComponentProps<typeof Avatar>, "size"> & {
  /** 名字：取首字当兜底文字 */
  name: React.ReactNode
  tone?: PersonaTone
  /** 自定义图形（logo 等），优先于首字 */
  icon?: React.ReactNode
  /** 显式的缩写文字；不传取 name 首字 */
  initials?: string
  src?: string
  size?: "sm" | "default" | "lg"
}

/** Agent / Team 的身份头像：圆角方形，按色调区分。 */
export function Persona({
  name,
  tone = "brand",
  icon,
  initials,
  src,
  size = "default",
  className,
  ...props
}: PersonaProps) {
  return (
    <Avatar
      data-slot="persona"
      data-tone={tone}
      size={size}
      className={cn("rounded-lg after:rounded-lg", className)}
      {...props}
    >
      {src ? <AvatarImage src={src} alt="" /> : null}
      <AvatarFallback
        data-slot="persona-fallback"
        className={cn(
          "rounded-lg text-xs font-semibold",
          personaToneClass(tone)
        )}
      >
        {icon ?? initials ?? initialOf(name)}
      </AvatarFallback>
    </Avatar>
  )
}
