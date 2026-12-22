import type { ReactElement, ReactNode } from "react"
import type { LucideIcon } from "lucide-react"
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@innate/ui"

/** 与 @innate/scene-catalog 的 SidebarNavItem 结构兼容（避免 L2 反向依赖场景包）。 */
export interface NavSecondaryItem {
  title: string
  to: string
  icon: LucideIcon
  badge?: string
  match?: "exact" | "prefix"
}

export function isNavItemActive(pathname: string, item: NavSecondaryItem) {
  if ((item.match ?? "exact") === "exact") {
    return pathname === item.to
  }

  return pathname === item.to || pathname.startsWith(`${item.to}/`)
}

interface NavSecondaryProps {
  items: Array<NavSecondaryItem>
  /** 当前路径（路由无关：由各 app 注入） */
  pathname: string
  /** 返回 Link 元素（self-closing），交给 SidebarMenuButton 的 render */
  renderLink: (item: NavSecondaryItem) => ReactElement
}

/**
 * 次级导航组：结构与判活统一，Link 实现由 app 注入。
 * 意图：管理面侧栏底部的固定功能入口（Core / Patterns / Settings…）。
 */
export function NavSecondary({
  items,
  pathname,
  renderLink,
  className,
}: NavSecondaryProps & { children?: ReactNode; className?: string }) {
  if (items.length === 0) {
    return null
  }

  return (
    <SidebarGroup className={className}>
      <SidebarGroupContent>
        <SidebarMenu>
          {items.map((item) => (
            <SidebarMenuItem key={item.to}>
              <SidebarMenuButton
                isActive={isNavItemActive(pathname, item)}
                render={renderLink(item)}
              >
                <item.icon data-icon />
                <span title={item.title}>{item.title}</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
      </SidebarGroupContent>
    </SidebarGroup>
  )
}
