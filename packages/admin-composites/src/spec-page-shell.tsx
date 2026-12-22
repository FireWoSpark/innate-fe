import type { CSSProperties, ReactNode } from "react"
import { SidebarInset, SidebarProvider } from "@innate/ui"

const appLayoutStyle = {
  "--sidebar-width": "calc(var(--spacing) * 55)",
  "--header-height": "calc(var(--spacing) * 12)",
} as CSSProperties

interface SpecPageShellProps {
  children: ReactNode
  contentWidth?: "default" | "wide"
  /** App 侧提供的 sidebar（如 `<AppSidebar variant="inset" />`），渲染在 SidebarProvider 内 */
  sidebar?: ReactNode
  /** App 侧提供的页头（如 `<SiteHeader />`），渲染在内容区顶部 */
  header?: ReactNode
  /** 传给 SidebarProvider，嵌在宿主内容区时用 `h-full min-h-0` 盖掉 min-h-svh */
  className?: string
}

export function SpecPageShell({
  children,
  contentWidth = "default",
  sidebar,
  header,
  className,
}: SpecPageShellProps) {
  const contentStyle: CSSProperties = {
    maxWidth:
      contentWidth === "wide"
        ? "var(--content-max-width-wide)"
        : "var(--content-max-width)",
    minWidth:
      contentWidth === "wide"
        ? "var(--content-min-width-wide)"
        : "var(--content-min-width)",
    gap: "var(--spacing-section)",
    padding: "var(--spacing-page)",
  }

  return (
    <SidebarProvider style={appLayoutStyle} className={className}>
      {sidebar}
      <SidebarInset>
        {header}
        <div
          className="mx-auto flex min-h-0 w-full flex-1 flex-col overflow-auto @container/main"
          data-slot="spec-page-content"
          style={contentStyle}
        >
          {children}
        </div>
      </SidebarInset>
    </SidebarProvider>
  )
}
