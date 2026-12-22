import {
  ExternalLink,
  House,
  LayoutDashboard,
  LayoutGrid,
  Monitor,
  Plug,
} from "lucide-react"
import { groupNavItems, isDefaultNavGroup } from "@/plugins/registry"
import type { NavGroup, ShellNavItem } from "@/plugins/registry"

export const NAV_ICONS: Record<string, typeof Plug> = {
  House,
  Plug,
  ExternalLink,
  LayoutDashboard,
  LayoutGrid,
  Monitor,
}

export function iconFor(name?: string) {
  return (name && NAV_ICONS[name]) || Plug
}

/**
 * 多入口 domain 的多个 nav 项共享同一插件 id，testid 需带 path 区分。
 * 根入口（/<id>）与 iframe（/plugins/<id>）保持 nav-<id> 不变。
 */
export function navTestId(id: string, path: string): string {
  const segments = path.split("/").filter(Boolean)
  if (segments[0] === id) segments.shift()
  else if (segments[0] === "plugins" && segments[1] === id)
    segments.splice(0, 2)
  const suffix = segments.join("-")
  return suffix ? `nav-${id}-${suffix}` : `nav-${id}`
}

/** 路径匹配：精确命中，或命中其子路径（多入口 domain 的深层路由）。 */
export function pathMatches(pathname: string, path: string): boolean {
  return path === "/"
    ? pathname === "/"
    : pathname === path || pathname.startsWith(`${path}/`)
}

/** 按 pathname 前缀长度匹配激活分组；都不匹配时落在 Home。 */
export function findActiveGroupKey(
  pathname: string,
  navItems: readonly ShellNavItem[]
): string {
  let best = { key: "home", len: -1 }
  for (const group of groupNavItems(navItems)) {
    for (const item of group.items) {
      if (pathMatches(pathname, item.path) && item.path.length >= best.len) {
        best = { key: group.name, len: item.path.length }
      }
    }
  }
  return best.key
}

/** 图标 rail / 模块下拉共用的一项：Home 或一个 nav 分组。 */
export interface RailEntry {
  readonly key: string
  readonly label: string
  readonly icon: typeof Plug
  readonly href: string
  /** null = Home（子菜单展示全部分组的总览） */
  readonly group: NavGroup<ShellNavItem> | null
}

export function buildRail(
  navItems: readonly ShellNavItem[],
  homeLabel: string,
  pluginsLabel: string
): RailEntry[] {
  const groups = groupNavItems(navItems)
  return [
    {
      key: "home",
      label: homeLabel,
      icon: House,
      href: "/",
      group: null,
    },
    ...groups.map((group) => {
      const first = group.items[0]
      return {
        key: group.name,
        label: isDefaultNavGroup(group.name) ? pluginsLabel : group.name,
        icon: iconFor(first?.icon),
        href: first?.path ?? "/",
        group,
      }
    }),
  ]
}
