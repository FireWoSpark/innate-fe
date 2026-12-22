/**
 * flag 联动集成测试：AppShell（sidebar + header 计数）与 HomePage（tile）
 * 三处消费点对同一 registry 数据的联动 —— 翻 flag 后三处同时变化，零 JSX 改动。
 */
import { cleanup, render, screen } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vitest"
import {
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  RouterProvider,
} from "@tanstack/react-router"
import { LocaleProvider, ThemeProvider } from "@innate/ui"
import { AppShell } from "@/components/app-shell"
import { HomePage } from "@/pages/home"
import { buildRegistry } from "@/plugins/registry"
import type { WebDomain } from "@innate/web-domain"
import { createWebDomain } from "@innate/web-domain"
import { shellMessages } from "@/i18n/shell-messages"
import type { IframePluginManifest } from "@/plugins/types"

afterEach(cleanup)

function fixtureDomain(): WebDomain {
  return createWebDomain("showcase-demo")
    .addRoute("app", (parent) => parent as never)
    .addCapability("nav", {
      label: "Showcase Demo",
      path: "/showcase-demo",
      icon: "Plug",
      order: 10,
      group: "业务",
    })
    .addCapability("homeTile", {
      title: "Showcase Demo",
      description: "d",
      path: "/showcase-demo",
    })
    .build()
}

function fixtureIframe(): IframePluginManifest {
  return {
    protocol: "innate.web-plugin.v1",
    id: "example-external",
    name: "Example External App",
    runtime: "iframe",
    iframeSrc: "http://localhost:5501/index.html",
    origins: ["http://localhost:5501"],
    nav: { label: "External Demo", order: 90, group: "工具" },
  }
}

/** 最小宿主路由：为 nav 中的路径注册可匹配路由（Link 渲染要求）。 */
function renderInRouter(ui: React.ReactNode) {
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
      path: "/showcase-demo",
      component: () => <>{ui}</>,
    }),
    createRoute({
      getParentRoute: () => rootRoute,
      path: "/plugins/$pluginId",
      component: () => <>{ui}</>,
    }),
  ]
  const routeTree = rootRoute.addChildren(routes)
  const router = createRouter({
    routeTree,
    history: createMemoryHistory({ initialEntries: ["/"] }),
  })
  return render(<RouterProvider router={router} />)
}

function renderShell(flags: Record<string, boolean>) {
  const registry = buildRegistry([fixtureDomain()], [fixtureIframe()], flags)
  renderInRouter(
    <AppShell navItems={registry.shellNavItems}>
      <HomePage tiles={registry.shellHomeTiles} />
    </AppShell>
  )
  return registry
}

describe("翻 flag 验收（三处联动）", () => {
  it("flag 开：sidebar / header 计数 / 首页 tile 三处均出现", async () => {
    renderShell({ "showcase-demo": true, "example-external": true })
    expect(await screen.findByTestId("nav-showcase-demo")).toBeTruthy()
    expect(screen.getByTestId("tile-showcase-demo")).toBeTruthy()
    expect(screen.getByTestId("plugin-count").textContent).toBe("2 个插件")
    expect(
      [...document.querySelectorAll("main section h2")].map(
        (heading) => heading.textContent
      )
    ).toEqual(["业务", "工具"])
  })

  it("flag 关：三处同时消失，零 JSX 改动（只换 registry 数据）", async () => {
    renderShell({ "showcase-demo": false, "example-external": true })
    expect(await screen.findByTestId("nav-example-external")).toBeTruthy()
    expect(screen.queryByTestId("nav-showcase-demo")).toBeNull()
    expect(screen.queryByTestId("tile-showcase-demo")).toBeNull()
    expect(screen.getByTestId("plugin-count").textContent).toBe("1 个插件")
  })

  it("空态提供真实插件接入指南动作", async () => {
    renderShell({ "showcase-demo": false, "example-external": false })

    expect(await screen.findByTestId("home-empty")).toBeTruthy()
    const action = screen.getByRole("button", {
      name: "查看插件接入指南",
    })
    expect(action.tagName).toBe("A")
    expect(action.getAttribute("href")).toBe(
      "https://github.com/qdriven/innate-fe/blob/main/docs/use-cases/01-empty-shell.md"
    )
    expect(action.getAttribute("target")).toBe("_blank")
    expect(action.getAttribute("rel")).toContain("noreferrer")
  })
})
