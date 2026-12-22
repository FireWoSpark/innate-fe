// Slot 兼容层：looseleaf 原组件用 Radix 的 Slot.Root / Slot.Slottable 实现
// asChild 合成；本仓 primitive 运行时是 Base UI，没有同形 API。
// 这里用 React 18 可用的最小等价实现，语义与 Radix Slot 一致：
//   - children 里唯一可渲染元素（或 <Slottable> 标记的那个）是合并目标
//   - 宿主 props 合并进子元素（事件链式、className/style 融合、ref 双挂）
//   - 其余 children（如 ink SVG nodes）渲染在合成元素之后
"use client"

import * as React from "react"

import { cn } from "../lib/cn"

type AnyProps = Record<string, unknown>

function isSlottable(node: React.ReactNode): boolean {
  return (
    React.isValidElement(node) &&
    (node.type as { displayName?: string }).displayName === "Slottable"
  )
}

interface Split {
  target: React.ReactElement | null
  rest: React.ReactNode[]
}

/** 拆 children：Slottable（若有）或第一个可渲染元素是 target，其余进 rest。 */
function splitChildren(node: React.ReactNode): Split {
  const list = React.Children.toArray(node)
  let target: React.ReactElement | null = null
  const rest: React.ReactNode[] = []
  for (const child of list) {
    if (target === null && React.isValidElement(child)) {
      // Slottable 是标记组件，真正要合成的是它的 children
      const inner = isSlottable(child)
        ? (child.props as { children?: React.ReactNode }).children
        : child
      target = React.isValidElement(inner)
        ? (inner as React.ReactElement)
        : child
      continue
    }
    rest.push(child)
  }
  return { target, rest }
}

function mergeClassNames(a: unknown, b: unknown): unknown {
  if (!a) return b
  if (!b) return a
  return cn(String(a), String(b))
}

/**
 * Radix Slot.Root 的等价物：不渲染自己的 DOM，把 props 合并到目标子元素上。
 */
const Slot = React.forwardRef<
  HTMLElement,
  AnyProps & { children?: React.ReactNode }
>(function Slot(props, forwardedRef) {
  const { children, ...slotProps } = props
  const { target, rest } = splitChildren(children as React.ReactNode)
  if (!target) return null
  const childProps = target.props as AnyProps
  const childRef = (childProps.ref as React.Ref<HTMLElement>) ?? undefined

  const merged: AnyProps = { ...childProps, ...slotProps }
  merged.ref = mergeRefs2(childRef, forwardedRef)
  if (childProps.className || slotProps.className) {
    merged.className = mergeClassNames(
      childProps.className,
      slotProps.className
    )
  }
  if (childProps.style || slotProps.style) {
    merged.style = {
      ...(childProps.style as React.CSSProperties | undefined),
      ...(slotProps.style as React.CSSProperties | undefined),
    }
  }
  for (const key of Object.keys(slotProps)) {
    if (!/^on[A-Z]/.test(key)) continue
    const a = childProps[key]
    const b = slotProps[key]
    if (typeof a === "function" && typeof b === "function") {
      merged[key] = (...args: unknown[]) => {
        ;(a as (...xs: unknown[]) => void)(...args)
        ;(b as (...xs: unknown[]) => void)(...args)
      }
    }
  }

  return (
    <>
      {React.cloneElement(target, merged)}
      {rest}
    </>
  )
})

function mergeRefs2(
  ...refs: Array<React.Ref<HTMLElement> | undefined>
): React.RefCallback<HTMLElement> {
  return (node) => {
    for (const ref of refs) {
      if (!ref) continue
      if (typeof ref === "function") ref(node)
      else (ref as { current: unknown }).current = node
    }
  }
}

/**
 * Radix Slot.Slottable 的等价物：标记哪个 child 是合成目标。
 * Slot 的 splitChildren 识别 displayName，本组件只做透传。
 */
function Slottable({ children }: { children?: React.ReactNode }) {
  return <>{children}</>
}
Slottable.displayName = "Slottable"

export { Slot, Slottable }
