/**
 * `innate-fe-cli dev` 的纯规划：profile → 要跑的命令。
 * 不 spawn。live iframe 看 plugin.json iframeSrc + apps/<id>/package.json scripts.dev；
 * 同源静态看相对 iframeSrc，缺产物才 prepare（scripts.build）。domain 不另起进程。
 */
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { catalogIframePlugins, type CatalogPlugin } from "./catalog"
import { getRepoRoot } from "../root"

export const WEBSHELL_PACKAGE = "@innate/webshell"
export const WEBSHELL_PORT = 4020

export const STATIC_DIST_CANDIDATES = [
  "ui/dist",
  "dist",
  "dist-standalone",
  "build",
  "out",
  "static",
] as const

export type DevPlanItem =
  | {
      kind: "prepare-static"
      id: string
      /** 默认构建走 `pnpm --filter <filter> build`（插件 package.json 的 scripts.build）。 */
      filter?: string
      /** profile 里声明的打包命令；给了就替代默认构建，在插件目录执行。 */
      buildCommand?: string
    }
  | {
      kind: "start-iframe"
      id: string
      cmd: readonly string[]
      /** 插件目录：pnpm --filter 必须在插件所属 workspace 里跑（from: 插件可能在框架仓外）。 */
      cwd: string
      port?: number
    }
  | {
      kind: "gen"
      profile: string
    }
  | {
      kind: "start-webshell"
      cmd: readonly string[]
      /**
       * 壳目录（profile 的 shell: 解析结果）。
       *
       * vite 必须在这个目录里跑：`pnpm --filter @innate/webshell` 会在**整个
       * workspace** 里匹配所有同名副本（多份框架检出时就是好几份），起出好几个
       * vite 抢同一个端口；而接缝是 gen 写进这个目录的——跑错目录就是「0 插件」。
       */
      cwd: string
      port: number
    }

export interface DevPlan {
  readonly profile: string
  readonly items: readonly DevPlanItem[]
  readonly notes: readonly string[]
}

export interface IframeDevApp {
  readonly id: string
  readonly iframeSrc: string
  /** 插件绝对目录；start-iframe 进程与默认构建以它为 cwd。 */
  readonly absDir: string
  readonly displayName?: string
  readonly packageName?: string
  readonly hasDevScript: boolean
  readonly hasBuildScript: boolean
  readonly staticReady: boolean
  /** profile 里声明的打包命令（覆盖默认的 scripts.build 构建）。 */
  readonly buildCommand?: string
}

export function isStaticIframeSrc(iframeSrc: string): boolean {
  return iframeSrc.startsWith("/")
}

export function isLocalLiveIframeSrc(iframeSrc: string): boolean {
  try {
    const u = new URL(iframeSrc)
    if (u.protocol !== "http:" && u.protocol !== "https:") return false
    return u.hostname === "localhost" || u.hostname === "127.0.0.1"
  } catch {
    return false
  }
}

export function iframeSrcPort(iframeSrc: string): number | undefined {
  try {
    const u = new URL(iframeSrc)
    if (!u.port) return undefined
    const n = Number(u.port)
    return Number.isFinite(n) && n > 0 ? n : undefined
  } catch {
    return undefined
  }
}

/**
 * 起壳的命令：**在壳目录里**跑 `pnpm exec vite`。
 *
 * 不用 `pnpm --filter @innate/webshell exec vite`：filter 会在整个 workspace
 * 里匹配所有同名副本——本机同时检出 framework/ 与 base/ 两份框架时就会起两个
 * vite，一个占 4020、另一个退到 4021；而且哪个占住 4020 取决于启动顺序，
 * 于是「gen 写的接缝」和「vite 服务的目录」可能不是同一份 → 壳里 0 个插件。
 */
export function webshellStartCmd(
  port: number = WEBSHELL_PORT
): readonly string[] {
  return ["pnpm", "exec", "vite", "--port", String(port)]
}

export function iframeDevCmd(packageName: string): readonly string[] {
  return ["pnpm", "--filter", packageName, "dev"]
}

export function readPackageDevHints(absDir: string): {
  packageName?: string
  hasDevScript: boolean
  hasBuildScript: boolean
} {
  const pkgPath = join(absDir, "package.json")
  if (!existsSync(pkgPath)) {
    return { hasDevScript: false, hasBuildScript: false }
  }
  let pkg: Record<string, unknown>
  try {
    pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as Record<string, unknown>
  } catch {
    return { hasDevScript: false, hasBuildScript: false }
  }
  const name = typeof pkg.name === "string" && pkg.name ? pkg.name : undefined
  const scripts =
    typeof pkg.scripts === "object" && pkg.scripts !== null
      ? (pkg.scripts as Record<string, unknown>)
      : {}
  return {
    packageName: name,
    hasDevScript: typeof scripts.dev === "string" && scripts.dev.length > 0,
    hasBuildScript:
      typeof scripts.build === "string" && scripts.build.length > 0,
  }
}

export function findStaticDist(appDir: string): string | undefined {
  for (const c of STATIC_DIST_CANDIDATES) {
    const dir = join(appDir, c)
    if (existsSync(join(dir, "index.html"))) return dir
  }
  return undefined
}

export function collectIframeDevApps(
  catalog: readonly CatalogPlugin[],
  selectedIds: readonly string[],
  pluginsPublic: string,
  buildCommands: ReadonlyMap<string, string> = new Map()
): IframeDevApp[] {
  const byId = new Map(
    catalogIframePlugins(catalog).map((p) => [p.manifest.id, p])
  )
  const out: IframeDevApp[] = []
  for (const id of selectedIds) {
    const hit = byId.get(id)
    if (!hit) continue
    const m = hit.manifest
    if (m.kind !== "iframe") continue
    const hints = readPackageDevHints(hit.absDir)
    const buildCommand = buildCommands.get(m.id)
    out.push({
      id: m.id,
      iframeSrc: m.iframeSrc,
      absDir: hit.absDir,
      displayName: m.name,
      packageName: hints.packageName,
      hasDevScript: hints.hasDevScript,
      hasBuildScript: hints.hasBuildScript,
      staticReady: existsSync(join(pluginsPublic, m.id, "index.html")),
      ...(buildCommand ? { buildCommand } : {}),
    })
  }
  return out
}

/**
 * 一个同源静态 iframe 怎么构建：profile 的 `buildCommand` 优先（在插件目录执行），
 * 缺省走 `pnpm --filter <包名> build`（插件 package.json 的 scripts.build）。
 * 两者都没有 → undefined（调用方记 note）。
 */
export function planPrepareStaticItem(
  app: IframeDevApp
): Extract<DevPlanItem, { kind: "prepare-static" }> | undefined {
  if (app.buildCommand) {
    return {
      kind: "prepare-static",
      id: app.id,
      buildCommand: app.buildCommand,
    }
  }
  if (app.hasBuildScript && app.packageName) {
    return { kind: "prepare-static", id: app.id, filter: app.packageName }
  }
  return undefined
}

export function planDev(
  profileName: string,
  apps: readonly IframeDevApp[],
  opts: { webshellPort?: number; webshellDir?: string } = {}
): DevPlan {
  const items: DevPlanItem[] = []
  const notes: string[] = []
  const port = opts.webshellPort ?? WEBSHELL_PORT

  for (const app of apps) {
    if (!isStaticIframeSrc(app.iframeSrc)) continue
    if (app.staticReady) continue
    const item = planPrepareStaticItem(app)
    if (item) {
      items.push(item)
    } else {
      notes.push(
        `${app.id}: 同源静态缺失，且没有 package.json scripts.build 或 profile buildCommand，跳过 prepare`
      )
    }
  }

  for (const app of apps) {
    if (!isLocalLiveIframeSrc(app.iframeSrc)) {
      if (
        !isStaticIframeSrc(app.iframeSrc) &&
        /^https?:\/\//i.test(app.iframeSrc)
      ) {
        notes.push(`${app.id}: iframeSrc 不是本机 URL，不另起 pnpm dev`)
      }
      continue
    }
    if (app.hasDevScript && app.packageName) {
      items.push({
        kind: "start-iframe",
        id: app.id,
        cmd: iframeDevCmd(app.packageName),
        cwd: app.absDir,
        port: iframeSrcPort(app.iframeSrc),
      })
    } else {
      notes.push(
        `${app.id}: iframeSrc 指向本机，但没有 package.json scripts.dev，不另起进程`
      )
    }
  }

  items.push({ kind: "gen", profile: profileName })
  items.push({
    kind: "start-webshell",
    cmd: webshellStartCmd(port),
    cwd: opts.webshellDir ?? getRepoRoot(),
    port,
  })

  return { profile: profileName, items, notes }
}

/**
 * 只准备同源静态产物（build + import），不 gen、不起壳。
 * `--id` 过滤；缺省则处理 apps 里所有相对路径 iframe。
 */
export function planPrepare(
  profileName: string,
  apps: readonly IframeDevApp[],
  opts: { force?: boolean; onlyIds?: readonly string[] } = {}
): DevPlan {
  const notes: string[] = []
  let selected = apps.filter((app) => isStaticIframeSrc(app.iframeSrc))
  if (opts.onlyIds && opts.onlyIds.length > 0) {
    const want = new Set(opts.onlyIds)
    selected = selected.filter((app) => want.has(app.id))
    for (const id of opts.onlyIds) {
      const app = apps.find((a) => a.id === id)
      if (!app) {
        notes.push(`${id}: catalog 中没有这个 iframe`)
        continue
      }
      if (!isStaticIframeSrc(app.iframeSrc)) {
        notes.push(`${id}: iframeSrc 不是相对路径，不能静态 prepare`)
      }
    }
  }

  const items: DevPlanItem[] = []
  for (const app of selected) {
    if (!opts.force && app.staticReady) {
      notes.push(`${app.id}: 静态产物已存在（--force 可重建）`)
      continue
    }
    const item = planPrepareStaticItem(app)
    if (item) {
      items.push(item)
    } else {
      notes.push(
        `${app.id}: 同源静态缺失，且没有 package.json scripts.build 或 profile buildCommand，跳过 prepare`
      )
    }
  }

  return { profile: profileName, items, notes }
}

export function summarizeDevPlan(plan: DevPlan): string[] {
  return plan.items.map((item) => {
    switch (item.kind) {
      case "prepare-static":
        return item.buildCommand
          ? `prepare-static ${item.id} ${item.buildCommand}`
          : `prepare-static ${item.id} pnpm --filter ${item.filter} build`
      case "start-iframe": {
        const port = item.port != null ? ` :${item.port}` : ""
        return `start-iframe ${item.id} ${item.cmd.join(" ")}${port}`
      }
      case "gen":
        return `gen ${item.profile}`
      case "start-webshell":
        return `start-webshell ${item.cmd.join(" ")}`
    }
  })
}
