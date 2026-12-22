import { describe, expect, it } from "vitest"
import { createMemoryHistory, createRoute } from "@tanstack/react-router"
import type { AnyRoute } from "@tanstack/react-router"
import { createWebDomain } from "@innate/web-domain"
import { createAppRouter } from "@/router"

function domainWithPath(id: string, path: string) {
  return createWebDomain(id)
    .addRoute("app", (parent: AnyRoute) => {
      return createRoute({
        getParentRoute: () => parent,
        path,
        component: () => null,
      }) as unknown as AnyRoute
    })
    .addCapability("nav", { label: id, path })
    .build()
}

describe("createAppRouter 按 L2 features 派生路由树", () => {
  it("已进包且 true 时挂上 domain 路径", () => {
    const router = createAppRouter({
      domains: [domainWithPath("showcase-demo", "/showcase-demo")],
      iframePlugins: [],
      features: { "showcase-demo": true },
      history: createMemoryHistory({ initialEntries: ["/"] }),
    })
    const byPath = router.routesByPath as Record<string, unknown>
    expect(byPath["/showcase-demo"]).toBeDefined()
  })

  it("L2 false 时不挂 domain 路径（直达会 404）", () => {
    const router = createAppRouter({
      domains: [domainWithPath("showcase-demo", "/showcase-demo")],
      iframePlugins: [],
      features: { "showcase-demo": false },
      history: createMemoryHistory({ initialEntries: ["/"] }),
    })
    const byPath = router.routesByPath as Record<string, unknown>
    expect(byPath["/showcase-demo"]).toBeUndefined()
    expect(byPath["/"]).toBeDefined()
  })
})
