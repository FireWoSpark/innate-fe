/**
 * standalone：domain 单仓开发 / 独立打包时的最小宿主。
 * 参考 cycle 的 createStandaloneWebDomainRouter —— 该文件不被 app 导入，
 * 仅在 domain 单独运行（dev 预览、build:standalone）时使用。
 */
import {
  createBrowserHistory,
  createHashHistory,
  createMemoryHistory,
  createRootRoute,
  createRouter,
} from "@tanstack/react-router"
import type { AnyRoute } from "@tanstack/react-router"
import { WebDomainError, type WebDomain } from "./index"

export interface StandaloneRouterOptions {
  initialEntries?: string[]
  /**
   * `hash` 给跨仓预构建的 Pages shell（不依赖仓库子路径）；
   * `browser` 给本仓独立静态站；默认 `memory` 给单测。
   */
  history?: "memory" | "browser" | "hash"
  /** Vite `base`，Pages 子路径时传入（不要尾斜杠）。相对 `./` 时不要设。 */
  basepath?: string
}

/**
 * 为单个 domain 构建临时根路由 + router。
 * 所有 outlet 的路由在 standalone 下统一挂到根（无布局壳）。
 */
export function createStandaloneWebDomainRouter(
  domain: WebDomain,
  options: StandaloneRouterOptions = {}
) {
  if (domain.routes.length === 0) {
    throw new WebDomainError(
      "domain 没有可挂载的路由，无法构建 standalone router",
      domain.id
    )
  }
  const rootRoute = createRootRoute()
  // tanstack router 的 Route 泛型变体极重，addChildren 官方示例亦按 any 数组传递
  const children: any[] = domain.routes.map((spec) =>
    spec.factory(rootRoute as unknown as AnyRoute)
  )
  const routeTree = rootRoute.addChildren(children)
  const history =
    options.history === "browser"
      ? createBrowserHistory()
      : options.history === "hash"
        ? createHashHistory()
        : createMemoryHistory({
            initialEntries: options.initialEntries ?? ["/"],
          })
  return createRouter({
    routeTree,
    history,
    ...(options.basepath ? { basepath: options.basepath } : {}),
  })
}
