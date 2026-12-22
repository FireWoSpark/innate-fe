import { describe, expect, it } from "vitest"
import {
  createRootRoute,
  createRoute,
  type AnyRoute,
} from "@tanstack/react-router"
import {
  OUTLETS,
  collectNavItems,
  collectWebDomainCapabilities,
  collectWebDomainRoutes,
  createStandaloneWebDomainRouter,
  createWebDomain,
  WebDomainError,
  type DomainRouteFactory,
  type Outlet,
} from "./index"

/** 构造一个返回 path 路由的工厂；tanstack createRoute 需要 id 与 path。 */
function routeFactory(path: string): DomainRouteFactory {
  return (parent) =>
    createRoute({
      getParentRoute: () => parent,
      path,
      component: undefined as never,
    }) as unknown as AnyRoute
}

function rootOutlets(): Partial<Record<Outlet, AnyRoute>> {
  return {
    app: createRootRoute() as unknown as AnyRoute,
    admin: createRootRoute() as unknown as AnyRoute,
  }
}

describe("createWebDomain", () => {
  it("拒绝非法 id", () => {
    expect(() => createWebDomain("")).toThrow(WebDomainError)
    expect(() => createWebDomain("1abc")).toThrow(WebDomainError)
    expect(() => createWebDomain("Upper")).toThrow(WebDomainError)
    expect(() => createWebDomain("has space")).toThrow(WebDomainError)
    expect(() => createWebDomain("ok-id")).not.toThrow()
  })

  it("builder 不可变：addX 返回新实例", () => {
    const base = createWebDomain("demo")
    const withRoute = base.addRoute("app", routeFactory("/demo"))
    const withCap = withRoute.addCapability("nav", {
      label: "Demo",
      path: "/demo",
    })

    expect(base.routes).toHaveLength(0)
    expect(base.capabilities).toEqual({})
    expect(withRoute.routes).toHaveLength(1)
    expect(withRoute.capabilities).toEqual({})
    expect(withCap.routes).toHaveLength(1)
    expect(withCap.capabilities).toHaveProperty("nav")
  })

  it("拒绝未知 outlet 与非函数 factory", () => {
    const d = createWebDomain("demo")
    expect(() => d.addRoute("nope" as Outlet, routeFactory("/x"))).toThrow(
      WebDomainError
    )
    expect(() =>
      d.addRoute("app", undefined as unknown as DomainRouteFactory)
    ).toThrow(WebDomainError)
  })

  it("拒绝重复 capability key", () => {
    const d = createWebDomain("demo").addCapability("nav", {
      label: "A",
      path: "/a",
    })
    expect(() => d.addCapability("nav", { label: "B", path: "/b" })).toThrow(
      WebDomainError
    )
  })

  it("build() 产出冻结快照", () => {
    const domain = createWebDomain("demo")
      .addRoute("app", routeFactory("/demo"))
      .build()
    expect(Object.isFrozen(domain)).toBe(true)
    expect(domain.enabled).toBe(true)
    expect(() => {
      ;(domain as { id: string }).id = "other"
    }).toThrow()
  })
})

describe("collectWebDomainRoutes", () => {
  it("把路由挂到对应 outlet", () => {
    const domain = createWebDomain("demo")
      .addRoute("app", routeFactory("/a"))
      .addRoute("admin", routeFactory("/b"))
      .build()
    const attachments = collectWebDomainRoutes([domain], rootOutlets())
    expect(attachments.map((a) => a.outlet)).toEqual(["app", "admin"])
    expect(
      attachments.every((a) => a.route && typeof a.route.options === "object")
    ).toBe(true)
  })

  it("重复 domain id 抛错", () => {
    const a = createWebDomain("dup").build()
    const b = createWebDomain("dup").build()
    expect(() => collectWebDomainRoutes([a, b], rootOutlets())).toThrow(
      /重复的 domain id/
    )
  })

  it("未知 outlet 抛错（builder 层守卫）", () => {
    expect(() => {
      createWebDomain("demo")
        .addRoute("ghost" as Outlet, routeFactory("/x"))
        .build()
    }).toThrow(/未知 outlet "ghost"/)
  })

  it("宿主未提供的 outlet 抛错（collect 层守卫）", () => {
    const domain = createWebDomain("demo")
      .addRoute("admin", routeFactory("/x"))
      .build()
    const appOnly = { app: createRootRoute() as unknown as AnyRoute }
    expect(() => collectWebDomainRoutes([domain], appOnly)).toThrow(
      /未知 outlet "admin"/
    )
  })

  it("禁用 outlet 仍被使用时抛错", () => {
    const domain = createWebDomain("demo")
      .addRoute("admin", routeFactory("/x"))
      .build()
    expect(() =>
      collectWebDomainRoutes([domain], rootOutlets(), {
        disabledOutlets: ["admin"],
      })
    ).toThrow(/已被宿主禁用/)
  })

  it("disabled domain 被整体跳过", () => {
    const domain = createWebDomain("demo")
      .addRoute("app", routeFactory("/x"))
      .disabled()
      .build()
    expect(collectWebDomainRoutes([domain], rootOutlets())).toHaveLength(0)
  })

  it("同 outlet 下重复路由 id 抛错", () => {
    const a = createWebDomain("a")
      .addRoute("app", routeFactory("/same"))
      .build()
    const b = createWebDomain("b")
      .addRoute("app", routeFactory("/same"))
      .build()
    expect(() => collectWebDomainRoutes([a, b], rootOutlets())).toThrow(/重复/)
  })

  it("多个 pathless layout 同挂 app outlet 不冲突", () => {
    const pathless =
      (id: string): DomainRouteFactory =>
      (parent) =>
        createRoute({
          getParentRoute: () => parent,
          id,
          component: undefined as never,
        }) as unknown as AnyRoute
    const a = createWebDomain("writing")
      .addRoute("app", pathless("_writing"))
      .build()
    const b = createWebDomain("feed").addRoute("app", pathless("_feed")).build()
    expect(collectWebDomainRoutes([a, b], rootOutlets())).toHaveLength(2)
  })

  it("跨 outlet 相同路由 id 不冲突", () => {
    const a = createWebDomain("a")
      .addRoute("app", routeFactory("/same"))
      .build()
    const b = createWebDomain("b")
      .addRoute("admin", routeFactory("/same"))
      .build()
    expect(collectWebDomainRoutes([a, b], rootOutlets())).toHaveLength(2)
  })
})

describe("capabilities", () => {
  const domains = [
    createWebDomain("a")
      .addCapability("nav", { label: "A", path: "/a", order: 2 })
      .addCapability("homeTile", { title: "A", description: "d", path: "/a" })
      .build(),
    createWebDomain("b")
      .addCapability("nav", { label: "B", path: "/b", order: 1 })
      .build(),
    createWebDomain("c").addCapability("other", 1).disabled().build(),
  ]

  it("按 key 收集启用 domain 的能力", () => {
    const navs = collectWebDomainCapabilities(domains, "nav")
    expect(navs.map((n) => n.domainId)).toEqual(["a", "b"])
  })

  it("nav 收集并排序（order 优先）", () => {
    const items = collectNavItems(domains)
    expect(items.map((i) => i.label)).toEqual(["B", "A"])
    expect(items[0]).toMatchObject({ domainId: "b", label: "B", path: "/b" })
  })

  it("畸形 nav capability 显式抛错", () => {
    const bad = createWebDomain("bad")
      .addCapability("nav", { wrong: true })
      .build()
    expect(() => collectNavItems([bad])).toThrow(/形状错误/)
  })
})

describe("createStandaloneWebDomainRouter", () => {
  it("为单 domain 构建 router", () => {
    const domain = createWebDomain("demo")
      .addRoute("app", routeFactory("/demo"))
      .build()
    const router = createStandaloneWebDomainRouter(domain)
    expect(router).toBeTruthy()
    expect(router.options.history).toBeTruthy()
  })

  it("接受 basepath", () => {
    const domain = createWebDomain("demo")
      .addRoute("app", routeFactory("/demo"))
      .build()
    const router = createStandaloneWebDomainRouter(domain, {
      basepath: "/innate-wip",
    })
    expect(router.options.basepath).toBe("/innate-wip")
  })

  it.skipIf(typeof window === "undefined")("接受 hash history", () => {
    const domain = createWebDomain("demo")
      .addRoute("app", routeFactory("/demo"))
      .build()
    const router = createStandaloneWebDomainRouter(domain, {
      history: "hash",
    })
    expect(router.options.history).toBeTruthy()
  })

  it("无路由的 domain 抛错", () => {
    const domain = createWebDomain("empty")
      .addCapability("nav", { label: "E", path: "/e" })
      .build()
    expect(() => createStandaloneWebDomainRouter(domain)).toThrow(
      WebDomainError
    )
  })
})

describe("OUTLETS 契约", () => {
  it("当前 outlet 集合", () => {
    expect(OUTLETS).toEqual({ app: "app", admin: "admin" })
  })
})
