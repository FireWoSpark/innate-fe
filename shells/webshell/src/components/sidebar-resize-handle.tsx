import { useLocale } from "@innate/ui"
import { cn } from "@innate/ui"
import {
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_MIN_WIDTH,
} from "@/components/use-sidebar-shell"

/**
 * 侧栏右缘的拖拽手柄（与 useResizableSidebar 配对，classic / sidebar 壳共用）。
 * - 8px 命中区（-mr-2 外扩），可视指示线 hover / 拖拽时高亮品牌色；
 * - 双击恢复默认宽度；键盘 ←/→ 微调（Shift ×4）、Home 重置；
 * - role=separator + aria-valuenow 向辅助技术同步当前宽度。
 */
export function SidebarResizeHandle({
  onResizeStart,
  onResizeBy,
  onReset,
  width,
  isResizing,
  collapsed,
}: {
  onResizeStart: (event: React.PointerEvent) => void
  onResizeBy: (delta: number) => void
  onReset: () => void
  width: number
  isResizing: boolean
  collapsed: boolean
}) {
  const { t } = useLocale()
  if (collapsed) return null

  return (
    <div
      role="separator"
      aria-orientation="vertical"
      aria-label={t("shell.sidebar.resize")}
      aria-valuenow={width}
      aria-valuemin={SIDEBAR_MIN_WIDTH}
      aria-valuemax={SIDEBAR_MAX_WIDTH}
      tabIndex={0}
      onPointerDown={onResizeStart}
      onDoubleClick={onReset}
      onKeyDown={(event) => {
        const step = event.shiftKey ? 32 : 8
        if (event.key === "ArrowLeft") {
          event.preventDefault()
          onResizeBy(-step)
        } else if (event.key === "ArrowRight") {
          event.preventDefault()
          onResizeBy(step)
        } else if (event.key === "Home") {
          event.preventDefault()
          onReset()
        }
      }}
      data-slot="sidebar-resize-handle"
      data-resizing={isResizing || undefined}
      title={t("shell.sidebar.resizeHint")}
      className={cn(
        "group/handle absolute inset-y-0 right-0 z-10 -mr-1 w-2 cursor-col-resize touch-none outline-none",
        "after:absolute after:inset-y-0 after:right-0 after:w-px after:bg-transparent after:transition-colors",
        "hover:after:bg-primary/40 focus-visible:after:bg-primary data-[resizing]:after:bg-primary",
        "focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring/50"
      )}
    />
  )
}
