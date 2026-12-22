import { useMemo, useState } from "react"
import { Link, useRouterState } from "@tanstack/react-router"
import { ExternalLink, House, MenuIcon, XIcon } from "lucide-react"
import {
  Button,
  LocaleSelector,
  ScrollArea,
  Separator,
  Sheet,
  SheetClose,
  SheetContent,
  SheetTitle,
  SheetTrigger,
  ThemeSelector,
  cn,
  useLocale,
} from "@innate/ui"
import { groupNavItems, isDefaultNavGroup } from "@/plugins/registry"
import type { ShellNavItem } from "@/plugins/registry"
import { iconFor, navTestId, pathMatches } from "@/components/shell-nav"

/**
 * 移动端导航抽屉（< md 断点）。
 * classic / sidebar 两个壳变体的桌面侧栏都是 `hidden md:flex`，此前 md 以下
 * 没有任何导航入口（impeccable audit P0）。本组件补齐：汉堡触发 + 左侧
 * Sheet，平铺 Home 与全部分组的插件项（不做分类下钻，触屏一屏可达）。
 * testid 契约与桌面侧栏一致（nav-<id>），复用 shell-nav 的 pathMatches。
 * 触发按钮仅在 < md 显示；jsdom 测试默认渲染按钮（matchMedia stub 恒 false）。
 */
export function MobileNavDrawer({
  navItems,
}: {
  navItems: readonly ShellNavItem[]
}) {
  const [open, setOpen] = useState(false)
  const { t } = useLocale()
  const pathname = useRouterState({
    select: (state) => state.location.pathname,
  })
  const groups = useMemo(() => groupNavItems(navItems), [navItems])

  const close = () => setOpen(false)

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("shell.nav.menu")}
            className="md:hidden"
            data-testid="mobile-nav-trigger"
          />
        }
      >
        <MenuIcon />
      </SheetTrigger>
      <SheetContent
        side="left"
        showCloseButton={false}
        className="w-72 max-w-[85vw] p-0"
      >
        <SheetTitle className="sr-only">{t("shell.nav.menu")}</SheetTitle>
        <div className="flex h-full flex-col">
          {/* 抽屉头部：品牌 + 关闭（触屏目标 > 44px） */}
          <div className="flex h-14 shrink-0 items-center gap-2 border-b px-3">
            <span className="truncate font-semibold">{t("shell.brand")}</span>
            <SheetClose
              render={
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={t("shell.nav.closeMenu")}
                  className="ml-auto"
                  data-testid="mobile-nav-close"
                />
              }
            >
              <XIcon />
            </SheetClose>
          </div>
          <ScrollArea className="min-h-0 flex-1">
            <nav className="flex flex-col gap-1 p-3" data-testid="mobile-nav">
              <SheetClose
                nativeButton={false}
                render={<Link to="/" className="block rounded-md" />}
                onClick={close}
                data-active={pathname === "/" || undefined}
                className={cn(
                  "hover:bg-accent hover:text-accent-foreground flex min-h-11 items-center gap-2 rounded-md px-3 py-2.5 text-sm focus-visible:ring-2 focus-visible:ring-ring",
                  pathname === "/"
                    ? "bg-accent text-accent-foreground font-medium"
                    : "text-foreground"
                )}
              >
                <House className="size-4 shrink-0" />
                <span>{t("shell.nav.home")}</span>
              </SheetClose>
              <Separator className="my-2" />
              {navItems.length === 0 ? (
                <p className="text-muted-foreground px-3 py-2 text-sm">
                  {t("shell.plugins.empty")}
                </p>
              ) : (
                groups.map((group) => (
                  <div key={group.name} className="flex flex-col gap-1">
                    {!isDefaultNavGroup(group.name) ? (
                      <span className="text-muted-foreground px-3 pt-2 text-xs font-medium tracking-wide uppercase">
                        {group.name}
                      </span>
                    ) : null}
                    {group.items.map((item) => {
                      const Icon = iconFor(item.icon)
                      const active = pathMatches(pathname, item.path)
                      return (
                        <SheetClose
                          key={`${item.kind}:${item.id}:${item.path}`}
                          nativeButton={false}
                          render={
                            <Link to={item.path} className="block rounded-md" />
                          }
                          onClick={close}
                          data-testid={navTestId(item.id, item.path)}
                          className={cn(
                            "hover:bg-accent hover:text-accent-foreground flex min-h-11 items-center gap-2 rounded-md px-3 py-2.5 text-sm focus-visible:ring-2 focus-visible:ring-ring",
                            active
                              ? "bg-primary/10 text-primary font-medium"
                              : "text-foreground"
                          )}
                        >
                          <Icon className="size-4 shrink-0" />
                          <span className="truncate">{item.label}</span>
                          {item.kind === "iframe" ? (
                            <ExternalLink className="text-muted-foreground ml-auto size-3 shrink-0" />
                          ) : null}
                        </SheetClose>
                      )
                    })}
                  </div>
                ))
              )}
            </nav>
          </ScrollArea>
          <Separator />
          <div className="flex items-center justify-between px-4 pb-4 pt-2">
            <span className="text-muted-foreground text-xs">
              {t("shell.plugins.enabled", { n: navItems.length })}
            </span>
            <div className="flex items-center gap-1">
              <LocaleSelector />
              <ThemeSelector />
            </div>
          </div>
        </div>
      </SheetContent>
    </Sheet>
  )
}
