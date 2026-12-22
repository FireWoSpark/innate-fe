import { useCallback, useEffect, useRef, useState } from "react"

/**
 * 桌面侧栏的可拖拽宽度（< md 断点不渲染侧栏，此 hook 仅在桌面分支消费）。
 * - 拖拽经 pointer events 实现（不引入 react-resizable-panels：壳侧栏是
 *   单面板宽度调节，全量引入拖拽面板系统过重）；
 * - 宽度持久化 localStorage `shell-sidebar-width`（与折叠状态同策略）；
 * - 边界：200px（图标+中文标签不折行）~ 480px（内容区可用性下限）。
 */
const STORAGE_KEY = "shell-sidebar-width"
export const SIDEBAR_MIN_WIDTH = 200
export const SIDEBAR_MAX_WIDTH = 480
export const SIDEBAR_DEFAULT_WIDTH = 240 // = w-60，折叠前的原生宽度

function clamp(width: number): number {
  return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, width))
}

function getStoredWidth(): number {
  if (typeof window === "undefined") return SIDEBAR_DEFAULT_WIDTH
  const raw = Number(window.localStorage.getItem(STORAGE_KEY))
  return Number.isFinite(raw) && raw > 0 ? clamp(raw) : SIDEBAR_DEFAULT_WIDTH
}

/** 折叠状态持久化（impeccable critique：刷新即失）。与宽度同策略落盘。 */
const COLLAPSED_KEY = "shell-sidebar-collapsed"

function getStoredCollapsed(): boolean {
  if (typeof window === "undefined") return false
  return window.localStorage.getItem(COLLAPSED_KEY) === "true"
}

export function useSidebarCollapsed(): [boolean, (next: boolean) => void] {
  const [collapsed, setCollapsed] = useState(getStoredCollapsed)

  const setAndPersist = useCallback((next: boolean) => {
    setCollapsed(next)
    try {
      window.localStorage.setItem(COLLAPSED_KEY, next ? "true" : "false")
    } catch {
      // 隐私模式等 localStorage 不可用时静默降级为会话内状态
    }
    window.dispatchEvent(new Event("shell-sidebar-collapsed-changed"))
  }, [])

  return [collapsed, setAndPersist]
}

export function useResizableSidebar() {
  const [width, setWidth] = useState(getStoredWidth)
  const [isResizing, setIsResizing] = useState(false)
  const dragState = useRef({ startX: 0, startWidth: 0 })
  // pointerup 落盘需要拿到 move 期间的最新宽度；经 effect 同步，不在 render 期写 ref
  const latestWidth = useRef(width)

  useEffect(() => {
    latestWidth.current = width
  }, [width])

  useEffect(() => {
    if (!isResizing) return

    function onPointerMove(event: PointerEvent) {
      // 侧栏在左，向右拖 = 变宽
      const delta = event.clientX - dragState.current.startX
      const next = clamp(dragState.current.startWidth + delta)
      latestWidth.current = next
      setWidth(next)
    }
    function onPointerUp() {
      setIsResizing(false)
      // 拖拽结束落盘（move 期间只 setState，避免每帧写 localStorage）
      try {
        window.localStorage.setItem(STORAGE_KEY, String(latestWidth.current))
      } catch {
        // 隐私模式等 localStorage 不可用时静默降级为会话内状态
      }
    }

    window.addEventListener("pointermove", onPointerMove)
    window.addEventListener("pointerup", onPointerUp)
    document.body.style.cursor = "col-resize"
    document.body.style.userSelect = "none"
    return () => {
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("pointerup", onPointerUp)
      document.body.style.cursor = ""
      document.body.style.userSelect = ""
    }
  }, [isResizing])

  const startResize = useCallback(
    (event: React.PointerEvent) => {
      event.preventDefault()
      dragState.current = { startX: event.clientX, startWidth: width }
      setIsResizing(true)
    },
    [width]
  )

  const resizeBy = useCallback((delta: number) => {
    setWidth((current) => clamp(current + delta))
  }, [])

  const resetWidth = useCallback(() => {
    setWidth(SIDEBAR_DEFAULT_WIDTH)
    try {
      window.localStorage.removeItem(STORAGE_KEY)
    } catch {
      // 隐私模式等 localStorage 不可用时静默降级为会话内状态
    }
  }, [])

  return { width, isResizing, startResize, resizeBy, resetWidth }
}
