import { useMemo } from "react"
import { Link, useRouterState } from "@tanstack/react-router"
import {
  ChevronsUpDown,
  ExternalLink,
  LayoutGrid,
  PanelLeftIcon,
  Plug,
} from "lucide-react"
import {
  Badge,
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  LocaleSelector,
  ScrollArea,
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
import type { NavGroup, ShellNavItem } from "@/plugins/registry"
import {
  buildRail,
  findActiveGroupKey,
  iconFor,
  navTestId,
  pathMatches,
} from "@/components/shell-nav"
import { MobileNavDrawer } from "@/components/mobile-nav-drawer"
import {
  useResizableSidebar,
  useSidebarCollapsed,
} from "@/components/use-sidebar-shell"
import { SidebarResizeHandle } from "@/components/sidebar-resize-handle"
import { ShellSkipLink } from "@/components/shell-skip-link"

/** 当前激活分类下的一个菜单分组（折叠时只渲染图标）。 */
function SidebarMenuGroup({
  group,
  showGroupTitle,
  pathname,
  collapsed,
}: {
  group: NavGroup<ShellNavItem>
  showGroupTitle: boolean
  pathname: string
  collapsed: boolean
}) {
  const { t } = useLocale()
  const groupLabel = isDefaultNavGroup(group.name)
    ? t("shell.nav.plugins")
    : group.name
  return (
    <div className="flex flex-col gap-0.5">
      {showGroupTitle && !collapsed ? (
        <span className="text-muted-foreground px-3 pt-2 text-[11px] font-medium tracking-wide uppercase">
          {groupLabel}
        </span>
      ) : null}
      {group.items.map((item) => {
        const Icon = iconFor(item.icon)
        return (
          <Link
            key={`${item.kind}:${item.id}:${item.path}`}
            to={item.path}
            title={collapsed ? item.label : undefined}
            data-active={pathMatches(pathname, item.path)}
            className={cn(
              "hover:bg-accent flex items-center gap-2 rounded-md py-2 text-sm transition-colors",
              "data-[active=true]:bg-primary/10 data-[active=true]:font-medium data-[active=true]:text-primary",
              collapsed ? "justify-center px-2" : "px-3"
            )}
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
  )
}

/**
 * 新壳（issue #45）：单栏侧栏 + 下拉分类切换。
 * 应用名图标在最上，其下是可点击的模块（分类）下拉框；
 * 下拉框下方是该分类下 domain / iframe 注册进来的菜单项；
 * 系统图标（语言 / 主题）与插件计数也在侧栏上（底部）；
 * 侧栏可折叠（折叠后只留图标）；右侧内容区原样渲染插件内容，壳不加 header。
 * 导航数据只来自 registry.shellNavItems；testid 与其余壳变体一致
 * （nav-<id> / plugin-count / shell-sidebar / sidebar-toggle）。
 */
export function AppShellSidebar({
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
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const groups = useMemo(() => groupNavItems(navItems), [navItems])
  const rail = useMemo(
    () => buildRail(navItems, t("shell.nav.home"), t("shell.nav.plugins")),
    [navItems, t]
  )
  const activeKey = useMemo(
    () => findActiveGroupKey(pathname, navItems),
    [pathname, navItems]
  )
  const activeLabel = useMemo(() => {
    if (activeKey === "home") return t("shell.nav.home")
    const group = groups.find((g) => g.name === activeKey)
    return group && isDefaultNavGroup(group.name)
      ? t("shell.nav.plugins")
      : (group?.name ?? activeKey)
  }, [activeKey, groups, t])
  const activeGroups =
    activeKey === "home" ? groups : groups.filter((g) => g.name === activeKey)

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
        {/* 应用名图标 + 折叠开关 */}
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
        {/* 模块（分类）切换下拉：应用名称图标下方 */}
        <div className={cn("flex pt-3", collapsed ? "px-2" : "px-3")}>
          <DropdownMenu>
            <DropdownMenuTrigger
              render={
                <Button
                  variant="outline"
                  size={collapsed ? "icon-sm" : "sm"}
                  className={cn(!collapsed && "w-full justify-between")}
                  aria-label={t("shell.nav.modules")}
                  data-testid="module-switcher"
                />
              }
            >
              <LayoutGrid className="size-4 shrink-0" />
              {!collapsed ? (
                <>
                  <span className="truncate">{activeLabel}</span>
                  <ChevronsUpDown className="text-muted-foreground ml-auto size-3.5 shrink-0" />
                </>
              ) : null}
            </DropdownMenuTrigger>
            <DropdownMenuContent
              side={collapsed ? "right" : "bottom"}
              align="start"
              className={cn(!collapsed && "w-(--anchor-width)")}
            >
              {rail.map((entry) => {
                const Icon = entry.icon
                return (
                  <DropdownMenuItem
                    key={entry.key}
                    render={<Link to={entry.href} />}
                    data-active={entry.key === activeKey}
                  >
                    <Icon className="size-4 shrink-0" />
                    <span className="truncate">{entry.label}</span>
                  </DropdownMenuItem>
                )
              })}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <Separator className="mt-3" />
        {/* 当前分类下 domain / iframe 注册的菜单项 */}
        <ScrollArea className="min-h-0 flex-1">
          <nav
            className={cn("flex flex-col gap-0.5", collapsed ? "p-2" : "p-3")}
          >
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
              activeGroups.map((group, index) => (
                <SidebarMenuGroup
                  key={group.name}
                  group={group}
                  showGroupTitle={
                    activeKey === "home" &&
                    (!isDefaultNavGroup(group.name) || index > 0)
                  }
                  pathname={pathname}
                  collapsed={collapsed}
                />
              ))
            )}
          </nav>
        </ScrollArea>
        <Separator />
        {/* 系统图标与插件计数也在侧栏上 */}
        <div
          className={cn(
            "flex items-center gap-1 pb-3 pt-2",
            collapsed ? "flex-col px-2" : "justify-between px-3"
          )}
        >
          {collapsed ? (
            <>
              <LocaleSelector />
              <ThemeSelector />
              <span
                className="text-muted-foreground text-xs"
                data-testid="plugin-count"
              >
                {navItems.length}
              </span>
            </>
          ) : (
            <>
              <Badge variant="secondary" data-testid="plugin-count">
                {t("shell.plugins.count", { n: navItems.length })}
              </Badge>
              <div className="flex items-center gap-1">
                <LocaleSelector />
                <ThemeSelector />
              </div>
            </>
          )}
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
      {/* 内容区：plugin 进来的内容原样展示，壳不加 header */}
      <main
        id="shell-main"
        tabIndex={-1}
        className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden"
        data-shell-main
      >
        {/* < md 时桌面侧栏隐藏；本变体无 header，汉堡固定在内容区左上角 */}
        <div className="absolute top-2 left-2 z-30 md:hidden">
          <MobileNavDrawer navItems={navItems} />
        </div>
        {children}
      </main>
    </div>
  )
}
