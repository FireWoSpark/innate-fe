import { Link } from "@tanstack/react-router"
import { ExternalLink, House, PanelLeftIcon, Plug } from "lucide-react"
import {
  Badge,
  Button,
  LocaleSelector,
  Separator,
  ThemeSelector,
  cn,
  useLocale,
} from "@innate/ui"
import {
  groupNavItems,
  isDefaultNavGroup,
  shellNavItems,
} from "@/plugins/registry"
import type { ShellNavItem } from "@/plugins/registry"
import { iconFor, navTestId } from "@/components/shell-nav"
import { MobileNavDrawer } from "@/components/mobile-nav-drawer"
import {
  useResizableSidebar,
  useSidebarCollapsed,
} from "@/components/use-sidebar-shell"
import { SidebarResizeHandle } from "@/components/sidebar-resize-handle"
import { ShellSkipLink } from "@/components/shell-skip-link"

/**
 * 默认壳：两栏可折叠侧栏，插件直接进 sidebar。
 * 三栏壳见 app-shell.tsx 的 AppShellDefault，单栏下拉壳见 AppShellSidebar，
 * 需 variant="default" / "sidebar"。
 * 三处插件消费点之一（sidebar）；导航数据只来自 registry.shellNavItems
 * （可注入，供 flag 联动测试使用）。
 * 主题切换用 `@innate/ui` 的共享 ThemeSelector（与各 app 同一实现）。
 */
export function AppShellClassic({
  children,
  navItems = shellNavItems,
}: {
  children: React.ReactNode
  navItems?: readonly ShellNavItem[]
}) {
  const [collapsed, setCollapsed] = useSidebarCollapsed()
  const { width, isResizing, startResize, resizeBy, resetWidth } =
    useResizableSidebar()
  const { t } = useLocale()

  return (
    <div className="bg-background text-foreground flex h-svh min-h-0 overflow-hidden">
      <ShellSkipLink />
      <aside
        style={collapsed ? undefined : { width }}
        className={cn(
          "hidden shrink-0 flex-col border-r transition-[width] duration-200 md:flex",
          "relative",
          collapsed && "w-16"
        )}
        data-testid="shell-sidebar"
        data-collapsed={collapsed}
      >
        <div
          className={cn(
            "flex items-center gap-2 py-4",
            collapsed ? "justify-center px-2" : "px-3"
          )}
        >
          {collapsed ? null : (
            <>
              <Plug className="text-primary size-5 shrink-0" />
              <span className="truncate font-semibold">{t("shell.brand")}</span>
            </>
          )}
          <Button
            variant="ghost"
            size="icon-sm"
            className={cn(!collapsed && "ml-auto")}
            aria-label={
              collapsed
                ? t("shell.sidebar.expand")
                : t("shell.sidebar.collapse")
            }
            aria-expanded={!collapsed}
            data-testid="sidebar-toggle"
            onClick={() => setCollapsed(!collapsed)}
          >
            <PanelLeftIcon data-icon />
          </Button>
        </div>
        <Separator />
        <nav
          className={cn(
            "flex flex-1 flex-col gap-1",
            collapsed ? "p-2" : "p-3"
          )}
        >
          <Link
            to="/"
            activeOptions={{ exact: true }}
            title={collapsed ? t("shell.nav.home") : undefined}
            className={cn(
              "hover:bg-accent flex items-center gap-2 rounded-md py-2 text-sm transition-colors",
              "data-[active=true]:bg-primary/10 data-[active=true]:font-medium data-[active=true]:text-primary",
              collapsed ? "justify-center px-2" : "px-3"
            )}
            activeProps={{
              className: "",
              "data-active": true,
            }}
          >
            <House className="size-4 shrink-0" />
            <span className={collapsed ? "sr-only" : undefined}>
              {t("shell.nav.home")}
            </span>
          </Link>
          <Separator className="my-2" />
          {navItems.length === 0 ? (
            <p
              className={cn(
                "text-muted-foreground py-2 text-xs",
                collapsed ? "text-center" : "px-3"
              )}
            >
              {collapsed ? "—" : t("shell.plugins.empty")}
            </p>
          ) : (
            groupNavItems(navItems).map((group) => (
              <div key={group.name} className="flex flex-col gap-1">
                {!isDefaultNavGroup(group.name) ? (
                  <span
                    className={cn(
                      "text-muted-foreground px-3 pt-2 text-[11px] font-medium tracking-wide uppercase",
                      collapsed && "sr-only"
                    )}
                  >
                    {group.name}
                  </span>
                ) : null}
                {group.items.map((item) => {
                  const Icon = iconFor(item.icon)
                  return (
                    <Link
                      key={`${item.kind}:${item.id}:${item.path}`}
                      to={item.path}
                      title={collapsed ? item.label : undefined}
                      className={cn(
                        "hover:bg-accent hover:text-accent-foreground flex items-center gap-2 rounded-md py-2 text-sm transition-colors",
                        "data-[active=true]:bg-primary/10 data-[active=true]:font-medium data-[active=true]:text-primary",
                        collapsed ? "justify-center px-2" : "px-3"
                      )}
                      activeProps={{
                        className: "",
                        "data-active": true,
                      }}
                      data-testid={navTestId(item.id, item.path)}
                    >
                      <Icon className="size-4 shrink-0" />
                      <span className={collapsed ? "sr-only" : "truncate"}>
                        {item.label}
                      </span>
                      {!collapsed && item.kind === "iframe" ? (
                        <ExternalLink className="text-muted-foreground ml-auto size-3 shrink-0" />
                      ) : null}
                    </Link>
                  )
                })}
              </div>
            ))
          )}
        </nav>
        <div
          className={cn(
            "text-muted-foreground pb-4 text-xs",
            collapsed ? "px-2 text-center" : "px-4"
          )}
        >
          {collapsed
            ? navItems.length
            : t("shell.plugins.enabled", { n: navItems.length })}
        </div>
        <SidebarResizeHandle
          onResizeStart={startResize}
          onResizeBy={resizeBy}
          onReset={resetWidth}
          width={width}
          isResizing={isResizing}
          collapsed={collapsed}
        />
      </aside>
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center gap-3 border-b px-6">
          {/* < md 时桌面侧栏隐藏，汉堡抽屉是唯一导航入口 */}
          <div className="md:hidden">
            <MobileNavDrawer navItems={navItems} />
          </div>
          <span className="font-medium">{t("shell.brand")}</span>
          <Badge variant="secondary" data-testid="plugin-count">
            {t("shell.plugins.count", { n: navItems.length })}
          </Badge>
          <div className="ml-auto flex items-center gap-1">
            <LocaleSelector />
            <ThemeSelector />
          </div>
        </header>
        <main
          id="shell-main"
          tabIndex={-1}
          className="flex min-h-0 flex-1 flex-col overflow-hidden"
          data-shell-main
        >
          {children}
        </main>
      </div>
    </div>
  )
}
