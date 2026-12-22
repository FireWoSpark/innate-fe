import { Suspense } from "react"
import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
} from "@tanstack/react-router"
import type { AnyRoute, RouterHistory } from "@tanstack/react-router"
import { collectWebDomainRoutes } from "@innate/web-domain"
import type { WebDomain } from "@innate/web-domain"
import { AppShell } from "@/components/app-shell"
import { HomePage } from "@/pages/home"
import { lazyWithReload } from "@/lazy-with-reload"
import { allIframePlugins, buildRegistry } from "@/plugins/registry"
import { webModules } from "@/gen/modules.gen"
import { siteFeatures } from "@/plugins/site-features"
import type { IframePluginManifest } from "@/plugins/types"
import { useLocale } from "@innate/ui"

const PluginPage = lazyWithReload(() =>
  import("@/pages/plugin-page").then((module) => ({
    default: module.PluginPage,
  }))
)

function NotFound() {
  const { t } = useLocale()
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-6">
      <div className="text-center">
        <h1 className="text-4xl font-bold text-muted-foreground">404</h1>
        <p className="mt-2 text-muted-foreground">{t("shell.notFound")}</p>
        <Link
          to="/"
          className="text-primary mt-4 inline-block text-sm underline underline-offset-4"
        >
          {t("shell.plugin.backHome")}
        </Link>
      </div>
    </div>
  )
}

export interface CreateAppRouterOptions {
  readonly domains?: readonly WebDomain[]
  readonly iframePlugins?: readonly IframePluginManifest[]
  readonly features?: Record<string, boolean>
  readonly history?: RouterHistory
}

/**
 * 按 L2 features 派生路由树：只挂接 enabledDomains。
 * 每次调用新建 route 实例（不能对同一 Route 重复 addChildren）。
 */
export function createAppRouter(options: CreateAppRouterOptions = {}) {
  const domains = options.domains ?? webModules
  const iframePlugins = options.iframePlugins ?? allIframePlugins
  const features = options.features ?? siteFeatures
  const { enabledDomains } = buildRegistry(domains, iframePlugins, features)

  const rootRoute = createRootRoute({
    component: () => (
      <AppShell>
        <Outlet />
      </AppShell>
    ),
    notFoundComponent: NotFound,
  })

  const appLayoutRoute = createRoute({
    getParentRoute: () => rootRoute,
    id: "_app",
    component: () => <Outlet />,
  })

  const adminLayoutRoute = createRoute({
    getParentRoute: () => rootRoute,
    id: "_admin",
    component: () => <Outlet />,
  })

  const indexRoute = createRoute({
    getParentRoute: () => appLayoutRoute,
    path: "/",
    component: HomePage,
  })

  const pluginRoute = createRoute({
    getParentRoute: () => appLayoutRoute,
    path: "/plugins/$pluginId",
    component: () => (
      <Suspense fallback={null}>
        <PluginPage />
      </Suspense>
    ),
  })

  const attachments = collectWebDomainRoutes(enabledDomains, {
    app: appLayoutRoute as unknown as AnyRoute,
    admin: adminLayoutRoute as unknown as AnyRoute,
  })

  const appChildren: any[] = [indexRoute, pluginRoute]
  const adminChildren: any[] = []
  for (const attachment of attachments) {
    ;(attachment.outlet === "app" ? appChildren : adminChildren).push(
      attachment.route
    )
  }

  appLayoutRoute.addChildren(appChildren)
  adminLayoutRoute.addChildren(adminChildren)

  const routeTree = rootRoute.addChildren([
    appLayoutRoute,
    adminLayoutRoute,
  ] as any)

  return createRouter({
    routeTree,
    history: options.history,
    basepath: import.meta.env.BASE_URL.replace(/\/$/, "") || "/",
  })
}

export const router = createAppRouter()

declare module "@tanstack/react-router" {
  interface Register {
    router: typeof router
  }
}
