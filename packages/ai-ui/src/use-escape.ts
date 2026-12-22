"use client"

import * as React from "react"

/**
 * Esc 关闭。已经被弹层处理过的 Esc（defaultPrevented）不接。
 * `returnFocusTo` 是触发按钮，关闭后把焦点还给它。
 */
export function useEscape(
  active: boolean,
  onEscape: () => void,
  returnFocusTo?: React.RefObject<HTMLElement | null>
) {
  const handlerRef = React.useRef(onEscape)
  React.useEffect(() => {
    handlerRef.current = onEscape
  }, [onEscape])

  React.useEffect(() => {
    if (!active) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return
      event.preventDefault()
      handlerRef.current()
      returnFocusTo?.current?.focus()
    }
    document.addEventListener("keydown", onKeyDown)
    return () => document.removeEventListener("keydown", onKeyDown)
  }, [active, returnFocusTo])
}
