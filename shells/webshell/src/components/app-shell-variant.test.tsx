/**
 * 壳变体测试：默认两栏侧栏（插件直接进 sidebar）、三栏壳、单栏下拉壳（sidebar）。
 * testid 契约（nav-<id> / plugin-count）三种变体一致。
 */ import { cleanup, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { LocaleProvider, ThemeProvider } from "@innate/ui"
import { AppShell, resolveShellVariant } from "@/components/app-shell"
import { AppShellClassic } from "@/components/app-shell-classic"
import { shellMessages } from "@/i18n/shell-messages"
import type { ShellNavItem } from "@/plugins/registry"

afterEach(cleanup)

/** Suspense 落地后 AppShell 内部组件（sidebar 变体等）按需加载。 */
async function renderShellInRouter(
  ui: React.ReactNode,
  initialPath = "/",
  readyTestId = "shell-sidebar"
) {
  renderInRouter(ui, initialPath)
  await screen.findByTestId(readyTestId)
}

const NAV_ITEMS: readonly ShellNavItem[] = [
  {
    id: "demo",
    label: "Demo",
    path: "/demo",
    icon: "Plug",
    kind: "domain",
  },
]

/** 带显式分组的 nav：验证单栏下拉壳的分类派生。 */
const GROUPED_NAV: readonly ShellNavItem[] = [
  ...NAV_ITEMS,
  {
    id: "order-admin",
    label: "Orders",
    path: "/order-admin/orders",
    icon: "Plug",
    kind: "domain",
    group: "订单",
  },
]

function renderInRouter(ui: React.ReactNode, initialPath = "/") {
  const rootRoute = createRootRoute({
    component: () => (
      <ThemeProvider>
        <LocaleProvider messages={shellMessages}>{ui}</LocaleProvider>
      </ThemeProvider>
    ),
  })
  const routes: any[] = [
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/",
      component: () => <>{ui}</>,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/demo",
      component: () => <>{ui}</>,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/order-admin/orders",
      component: () => <>{ui}</>,
    }),
  ]
  const routeTree = rootRoute.addChildren(routes)
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: [initialPath] }),
  })
  return render(<RouterProvider router={router} />)
}

describe("壳变体", () => {
  it("默认把插件放进侧栏，不另开中间栏", async () => {
    await renderShellInRouter(
      <AppShell navItems={NAV_ITEMS}>
        <div>content</div>
      </AppShell>,
      "/",
      "sidebar-toggle"
    )
    expect(screen.getByTestId("nav-demo")).toBeTruthy()
    expect(screen.getByTestId("plugin-count").textContent).toBe("1 个插件")
    expect(screen.getByTestId("shell-skip-link").getAttribute("href")).toBe(
      "#shell-main"
    )
    expect(document.getElementById("shell-main")).not.toBeNull()
  })

  it("variant=default 才渲染三栏壳（图标栏 + 中间子菜单）", async () => {
    await renderShellInRouter(
      <AppShell navItems={NAV_ITEMS} variant="default">
        <div>content</div>
      </AppShell>
    )
    expect(screen.queryByTestId("sidebar-toggle")).toBeNull()
    expect(screen.getByTestId("nav-demo")).toBeTruthy()
  })

  it("variant=classic 渲染经典两栏壳（可折叠侧栏）", async () => {
    await renderShellInRouter(
      <AppShell navItems={NAV_ITEMS} variant="classic">
        <div>content</div>
      </AppShell>,
      "/",
      "sidebar-toggle"
    )
    expect(screen.getByTestId("nav-demo")).toBeTruthy()
    expect(screen.getByTestId("plugin-count").textContent).toBe("1 个插件")
  })

  it("AppShellClassic 可直接渲染（等价于 variant=classic）", async () => {
    renderInRouter(
      <AppShellClassic navItems={NAV_ITEMS}>
        <div>content</div>
      </AppShellClassic>
    )
    expect(await screen.findByTestId("sidebar-toggle")).toBeTruthy()
  })

  it("variant=sidebar 渲染单栏下拉壳：模块切换 + 分类菜单 + 系统图标都在侧栏上", async () => {
    await renderShellInRouter(
      <AppShell navItems={NAV_ITEMS} variant="sidebar">
        <div>content</div>
      </AppShell>
    )
    // 应用名图标下方的模块（分类）下拉
    expect(screen.getByTestId("module-switcher")).toBeTruthy()
    // 下拉框下方的菜单：domain 注册进来的 nav 项
    expect(screen.getByTestId("nav-demo")).toBeTruthy()
    // 系统图标与计数也在侧栏上（footer）
    expect(screen.getByTestId("plugin-count").textContent).toBe("1 个插件")
    expect(screen.getByTestId("locale-selector")).toBeTruthy()
    // 侧栏可折叠
    expect(screen.getByTestId("sidebar-toggle")).toBeTruthy()
    // 右侧内容原样展示（无壳 header 包裹）
    expect(screen.getByText("content")).toBeTruthy()
    expect(document.querySelector("header")).toBeNull()
  })

  it("variant=sidebar：首页展示全部分组，进入分类后只展示该分类菜单", async () => {
    await renderShellInRouter(
      <AppShell navItems={GROUPED_NAV} variant="sidebar">
        <div>content</div>
      </AppShell>,
      "/",
      "nav-demo"
    )
    expect(screen.getByTestId("nav-order-admin-orders")).toBeTruthy()
    cleanup()

    await renderShellInRouter(
      <AppShell navItems={GROUPED_NAV} variant="sidebar">
        <div>content</div>
      </AppShell>,
      "/order-admin/orders",
      "nav-order-admin-orders"
    )
    // 激活分类是「订单」：菜单只展示该分类，下拉触发器显示分类名
    expect(screen.queryByTestId("nav-demo")).toBeNull()
    expect(screen.getByTestId("module-switcher").textContent).toContain("订单")
    cleanup()
  })

  it("variant=sidebar：折叠后只留图标，菜单项仍可导航", async () => {
    await renderShellInRouter(
      <AppShell navItems={NAV_ITEMS} variant="sidebar">
        <div>content</div>
      </AppShell>
    )
    const sidebar = screen.getByTestId("shell-sidebar")
    expect(sidebar.getAttribute("data-collapsed")).toBe("false")
    fireEvent.click(screen.getByTestId("sidebar-toggle"))
    expect(sidebar.getAttribute("data-collapsed")).toBe("true")
    // 菜单项降级为图标 + sr-only 标签，testid 契约不变
    const label = screen.getByTestId("nav-demo").querySelector("span")
    expect(label?.className).toContain("sr-only")
    expect(screen.getByTestId("plugin-count").textContent).toBe("1")
  })

  it("classic 插件链接有激活态样式与状态", async () => {
    renderInRouter(
      <AppShellClassic navItems={NAV_ITEMS}>
        <div>demo</div>
      </AppShellClassic>,
      "/demo"
    )

    const nav = await screen.findByTestId("nav-demo")
    expect(nav.getAttribute("data-active")).toBe("true")
    expect(nav.className).toContain("data-[active=true]:bg-primary/10")
    expect(nav.className).toContain("data-[active=true]:text-primary")
  })

  it("移动抽屉提供关闭名称和可见焦点样式", async () => {
    renderInRouter(
      <AppShellClassic navItems={NAV_ITEMS}>
        <div>content</div>
      </AppShellClassic>
    )

    fireEvent.click(await screen.findByTestId("mobile-nav-trigger"))
    const nav = await screen.findByTestId("mobile-nav")
    expect(
      screen.getByTestId("mobile-nav-close").getAttribute("aria-label")
    ).toBe("关闭菜单")
    const home = nav.querySelector("a")
    expect(home).not.toBeNull()
    expect(home?.className).not.toContain("outline-none")
    expect(home?.className).toContain("focus-visible:ring-ring")
  })

  it("resolveShellVariant：prop 优先，env 缺省 / 非法值回落 classic", () => {
    expect(resolveShellVariant("classic")).toBe("classic")
    expect(resolveShellVariant("default")).toBe("default")
    expect(resolveShellVariant("sidebar")).toBe("sidebar")
    expect(resolveShellVariant()).toBe("classic")
    ;(import.meta.env as Record<string, string>).VITE_SHELL_VARIANT = "bogus"
    expect(resolveShellVariant()).toBe("classic")
    ;(import.meta.env as Record<string, string>).VITE_SHELL_VARIANT = "default"
    expect(resolveShellVariant()).toBe("default")
    ;(import.meta.env as Record<string, string>).VITE_SHELL_VARIANT = "sidebar"
    expect(resolveShellVariant()).toBe("sidebar")
    delete (import.meta.env as Record<string, string>).VITE_SHELL_VARIANT
  })
})
