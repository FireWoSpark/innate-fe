import { Suspense, useMemo, useState } from "react"
import { Link, useRouterState } from "@tanstack/react-router"
import { ExternalLink, MenuIcon, Plug } from "lucide-react"
import {
  Badge,
  Button,
  LocaleSelector,
  ScrollArea,
  Separator,
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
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
import { AppShellClassic } from "@/components/app-shell-classic"
import { ShellSkipLink } from "@/components/shell-skip-link"
import { lazyWithReload } from "@/lazy-with-reload"

const AppShellSidebar = lazyWithReload(() =>
  import("@/components/app-shell-sidebar").then((module) => ({
    default: module.AppShellSidebar,
  }))
)
const RailButton = lazyWithReload(() =>
  import("@/components/app-shell-rail-button").then((module) => ({
    default: module.RailButton,
  }))
)

function LogoMark() {
  return (
    <Link
      to="/"
      aria-label="home"
      className="bg-primary text-primary-foreground flex size-8 items-center justify-center rounded-md"
    >
      <Plug className="size-4" data-icon />
    </Link>
  )
}

function SubMenuGroupSection({
  group,
  showGroupTitle,
  pathname,
}: {
  group: NavGroup<ShellNavItem>
  showGroupTitle: boolean
  pathname: string
}) {
  const { t } = useLocale()
  const groupLabel = isDefaultNavGroup(group.name)
    ? t("shell.nav.plugins")
    : group.name
  return (
    <div className="px-3 py-4">
      {showGroupTitle ? (
        <h3 className="text-muted-foreground mb-2 px-3 text-xs font-semibold tracking-wider uppercase">
          {groupLabel}
        </h3>
      ) : null}
      <ul className="space-y-0.5">
        {group.items.map((item) => {
          const Icon = iconFor(item.icon)
          return (
            <li key={`${item.kind}:${item.id}:${item.path}`}>
              <Link
                to={item.path}
                title={item.label}
                data-active={pathMatches(pathname, item.path)}
                className={cn(
                  "hover:bg-accent flex items-center gap-2 rounded-md px-3 py-1.5 text-sm transition-colors",
                  "data-[active=true]:bg-primary/10 data-[active=true]:font-medium data-[active=true]:text-primary"
                )}
                data-testid={navTestId(item.id, item.path)}
              >
                <Icon className="size-4 shrink-0" />
                <span className="truncate">{item.label}</span>
                {item.kind === "iframe" ? (
                  <ExternalLink className="text-muted-foreground ml-auto size-3 shrink-0" />
                ) : null}
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function SubMenu({
  activeKey,
  navItems,
  pathname,
}: {
  activeKey: string
  navItems: readonly ShellNavItem[]
  pathname: string
}) {
  const { t } = useLocale()
  const groups = useMemo(() => groupNavItems(navItems), [navItems])
  const activeLabel = useMemo(() => {
    if (activeKey === "home") return t("shell.nav.home")
    const group = groups.find((g) => g.name === activeKey)
    return group && isDefaultNavGroup(group.name)
      ? t("shell.nav.plugins")
      : (group?.name ?? activeKey)
  }, [activeKey, groups, t])

  return (
    <div className="bg-card/30 flex h-full flex-col border-r">
      <div className="flex h-12 shrink-0 items-center border-b px-4">
        <span className="truncate text-sm font-semibold tracking-tight">
          {activeLabel}
        </span>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        {groups.length === 0 ? (
          <p className="text-muted-foreground px-6 py-4 text-xs">
            {t("shell.plugins.empty")}
          </p>
        ) : activeKey === "home" ? (
          groups.map((group, index) => (
            <SubMenuGroupSection
              key={group.name}
              group={group}
              showGroupTitle={!isDefaultNavGroup(group.name) || index > 0}
              pathname={pathname}
            />
          ))
        ) : (
          <SubMenuGroupSection
            group={
              groups.find((g) => g.name === activeKey) ?? {
                name: activeKey,
                items: [],
              }
            }
            showGroupTitle={false}
            pathname={pathname}
          />
        )}
      </ScrollArea>
      <Separator />
      <div className="text-muted-foreground px-4 py-3 text-xs">
        {t("shell.plugins.enabled", { n: navItems.length })}
      </div>
    </div>
  )
}

function MobileNav({
  activeKey,
  navItems,
  pathname,
}: {
  activeKey: string
  navItems: readonly ShellNavItem[]
  pathname: string
}) {
  const [open, setOpen] = useState(false)
  const { t } = useLocale()
  const rail = useMemo(
    () => buildRail(navItems, t("shell.nav.home"), t("shell.nav.plugins")),
    [navItems, t]
  )

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("shell.nav.menu")}
          />
        }
      >
        <MenuIcon />
      </SheetTrigger>
      <SheetContent side="left" className="flex w-auto max-w-[90vw] p-0">
        <SheetTitle className="sr-only">{t("shell.nav.menu")}</SheetTitle>
        <div className="bg-background flex h-full w-16 flex-col border-r">
          <nav className="flex h-full flex-col items-center gap-1 px-2 py-3">
            <LogoMark />
            {rail.map((entry) => (
              <RailButton
                key={entry.key}
                entry={entry}
                isActive={entry.key === activeKey}
              />
            ))}
          </nav>
        </div>
        <div className="h-full w-64" onClickCapture={() => setOpen(false)}>
          <SubMenu
            activeKey={activeKey}
            navItems={navItems}
            pathname={pathname}
          />
        </div>
      </SheetContent>
    </Sheet>
  )
}

/**
 * 默认壳（抽取自 web-showcase 的 ThreeColumnShell）：
 * 图标 rail（主菜单）+ 上下文子菜单 + sticky header。
 * 导航数据只来自 registry.shellNavItems；testid 与经典壳保持一致
 * （nav-<id> / plugin-count），flag 联动测试对两种变体同时生效。
 */
export function AppShellDefault({
  children,
  navItems = shellNavItems,
}: {
  children: React.ReactNode
  navItems?: readonly ShellNavItem[]
}) {
  const { t } = useLocale()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const activeKey = useMemo(
    () => findActiveGroupKey(pathname, navItems),
    [pathname, navItems]
  )
  const activeLabel = useMemo(() => {
    if (activeKey === "home") return t("shell.nav.home")
    const group = groupNavItems(navItems).find((g) => g.name === activeKey)
    return group && isDefaultNavGroup(group.name)
      ? t("shell.nav.plugins")
      : (group?.name ?? activeKey)
  }, [activeKey, navItems, t])
  const rail = useMemo(
    () => buildRail(navItems, t("shell.nav.home"), t("shell.nav.plugins")),
    [navItems, t]
  )

  return (
    <div className="bg-background text-foreground flex h-svh min-h-0 overflow-hidden">
      <ShellSkipLink />
      {/* Column 1 — 主菜单图标 rail（桌面端） */}
      <aside
        className="hidden w-16 shrink-0 flex-col border-r md:flex"
        data-testid="shell-sidebar"
      >
        <nav className="flex h-full flex-col items-center gap-1 overflow-y-auto px-2 py-3">
          <LogoMark />
          {rail.map((entry) => (
            <RailButton
              key={entry.key}
              entry={entry}
              isActive={entry.key === activeKey}
            />
          ))}
        </nav>
      </aside>

      {/* Column 2 — 上下文子菜单（桌面端） */}
      <aside className="hidden w-64 shrink-0 md:block">
        <SubMenu
          activeKey={activeKey}
          navItems={navItems}
          pathname={pathname}
        />
      </aside>

      {/* Column 3 — Header + 内容 */}
      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="bg-background sticky top-0 z-30 flex h-12 shrink-0 items-center justify-between gap-2 border-b px-4">
          <div className="flex items-center gap-2">
            <div className="md:hidden">
              <MobileNav
                activeKey={activeKey}
                navItems={navItems}
                pathname={pathname}
              />
            </div>
            <span className="truncate text-sm font-semibold tracking-tight">
              {activeLabel}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="secondary" data-testid="plugin-count">
              {t("shell.plugins.count", { n: navItems.length })}
            </Badge>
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

export type ShellVariant = "classic" | "default" | "sidebar"

const VALID_VARIANTS: readonly ShellVariant[] = [
  "classic",
  "default",
  "sidebar",
]

/**
 * 壳变体解析：显式 prop 优先；否则读 VITE_SHELL_VARIANT。
 * 缺省是 classic：插件直接进侧栏。三栏（default）与单栏下拉壳（sidebar）
 * 只在显式指定时启用。
 * 三栏中间栏由 domain 自己的布局提供（例如 admin 的 AdminLayout），壳不另加。
 */
export function resolveShellVariant(prop?: ShellVariant): ShellVariant {
  if (prop) return prop
  const env = import.meta.env.VITE_SHELL_VARIANT as string | undefined
  return VALID_VARIANTS.includes(env as ShellVariant)
    ? (env as ShellVariant)
    : "classic"
}

/**
 * webshell 壳入口：默认两栏侧栏（插件直接进 sidebar）。
 * 三栏壳（AppShellDefault）通过 variant="default"、
 * 单栏下拉壳（AppShellSidebar，issue #45：应用名图标 + 模块下拉 +
 * 分类菜单 + 系统图标都在侧栏上，内容区原样展示）通过
 * variant="sidebar" 或 VITE_SHELL_VARIANT 启用。
 */
export function AppShell({
  children,
  navItems = shellNavItems,
  variant,
}: {
  children: React.ReactNode
  navItems?: readonly ShellNavItem[]
  variant?: ShellVariant
}) {
  const resolved = resolveShellVariant(variant)
  if (resolved === "classic") {
    return <AppShellClassic navItems={navItems}>{children}</AppShellClassic>
  }
  if (resolved === "sidebar") {
    return (
      <Suspense fallback={null}>
        <AppShellSidebar navItems={navItems}>{children}</AppShellSidebar>
      </Suspense>
    )
  }
  return (
    <Suspense fallback={null}>
      <AppShellDefault navItems={navItems}>{children}</AppShellDefault>
    </Suspense>
  )
}
