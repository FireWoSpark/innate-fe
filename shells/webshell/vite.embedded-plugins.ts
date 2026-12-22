/**
 * 为嵌入的静态站提供「无后缀 → .html」回退。
 *
 * 注意：壳路由是 `/plugins/$id`，绝不能拦截；只处理
 * - `/embedded/**`（Next 等路径路由 app）
 * - `/plugins/$id/**`（更深层静态资源，如 assets / 子页面）
 */
import { existsSync, statSync } from "node:fs"
import { resolve } from "node:path"
import type { Connect, Plugin } from "vite"

/** `/plugins/web-showcase` 或 `/plugins/web-showcase/` → 壳 SPA，勿动 */
function isShellPluginRoute(pathname: string): boolean {
  return /^\/plugins\/[a-z][a-z0-9-]*\/?$/.test(pathname)
}

function rewriteToHtml(
  publicDir: string,
  rawUrl: string
): string | "missing" | null {
  const [pathname, query = ""] = rawUrl.split("?")
  if (!pathname || pathname === "/") return null

  const underEmbedded = pathname.startsWith("/embedded/")
  const underPluginsDeep =
    pathname.startsWith("/plugins/") && !isShellPluginRoute(pathname)

  if (!underEmbedded && !underPluginsDeep) return null
  if (/\.[a-zA-Z0-9]+$/.test(pathname)) return null

  const rel = pathname.replace(/^\//, "")
  const candidates = [
    rel.endsWith("/") ? `${rel}index.html` : `${rel}.html`,
    `${rel.replace(/\/?$/, "/")}index.html`,
    rel,
  ]

  const root = resolve(publicDir)
  for (const c of candidates) {
    const abs = resolve(publicDir, c)
    if (!abs.startsWith(root)) continue
    if (existsSync(abs) && statSync(abs).isFile()) {
      return query ? `/${c}?${query}` : `/${c}`
    }
  }
  // 仅嵌入树下找不到时 404；避免落到壳 SPA 的错误 HTML
  if (underEmbedded) return "missing"
  return null
}

function attach(middlewares: Connect.Server, publicDir: string): void {
  middlewares.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      next()
      return
    }
    const result = rewriteToHtml(publicDir, req.url ?? "")
    if (result === "missing") {
      res.statusCode = 404
      res.setHeader("Content-Type", "text/plain; charset=utf-8")
      res.end("Embedded plugin asset not found")
      return
    }
    if (result) req.url = result
    next()
  })
}

export function embeddedPluginsFallback(): Plugin {
  return {
    name: "embedded-plugins-html-fallback",
    configureServer(server) {
      attach(server.middlewares, resolve(server.config.root, "public"))
    },
    configurePreviewServer(server) {
      attach(server.middlewares, resolve(server.config.root, "public"))
    },
  }
}
