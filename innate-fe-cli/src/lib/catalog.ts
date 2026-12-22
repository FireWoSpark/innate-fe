/**
 * iframe plugin.json 扫描：固定看 `apps/<id>/`，以及 e2e 夹具
 * `shells/webshell/e2e/fixtures/<id>/`（e2e 夹具 example-external，随默认壳走）。
 * 扫描根不写进 plugins.registry.yaml。
 */
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { isAbsolute, join, resolve } from "node:path"
import {
  parsePluginManifest,
  toIframeRuntimeManifest,
  type IframePluginManifestJson,
  type IframeRuntimeManifest,
  type IframeSelect,
  type PackagingRegistryFile,
  type PluginManifest,
} from "../../../packages/plugin-protocol/src/index.ts"
import { getRepoRoot } from "../root"

export interface CatalogPlugin {
  readonly manifest: PluginManifest
  /** 绝对目录 */
  readonly absDir: string
  /** 相对仓库根 */
  readonly dir: string
}

/** 产品 app；夹具只给 e2e，扫描根不写进 yaml。 */
export const IFRAME_PLUGIN_SCAN_ROOTS = [
  "apps",
  "shells/webshell/e2e/fixtures",
] as const

export function resolveCatalogRoots(
  repoRoot: string = getRepoRoot()
): string[] {
  return IFRAME_PLUGIN_SCAN_ROOTS.map((entry) => resolve(repoRoot, entry))
}

/** 扫各根下一层子目录的 plugin.json。 */
export function scanCatalogPlugins(
  catalogRoots: readonly string[],
  repoRoot: string = getRepoRoot()
): CatalogPlugin[] {
  const found: CatalogPlugin[] = []
  const seenIds = new Set<string>()

  for (const root of catalogRoots) {
    if (!existsSync(root)) continue
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      if (
        !entry.isDirectory() ||
        entry.name.startsWith(".") ||
        entry.name === "node_modules"
      ) {
        continue
      }
      const absDir = join(root, entry.name)
      const pluginPath = join(absDir, "plugin.json")
      if (!existsSync(pluginPath)) continue
      let raw: unknown
      try {
        raw = JSON.parse(readFileSync(pluginPath, "utf8"))
      } catch {
        console.warn(`[gen] 跳过 ${pluginPath}: JSON 解析失败`)
        continue
      }
      let manifest: PluginManifest
      try {
        manifest = parsePluginManifest(raw, pluginPath)
      } catch (err) {
        console.warn(
          `[gen] 跳过 ${pluginPath}: ${err instanceof Error ? err.message : String(err)}`
        )
        continue
      }
      if (manifest.id !== entry.name) {
        console.warn(
          `[gen] 跳过 ${pluginPath}: id "${manifest.id}" 与目录名 "${entry.name}" 不一致`
        )
        continue
      }
      if (seenIds.has(manifest.id)) {
        console.warn(`[gen] 跳过重复 id "${manifest.id}"（${pluginPath}）`)
        continue
      }
      seenIds.add(manifest.id)
      found.push({
        manifest,
        absDir,
        dir: absDir.startsWith(repoRoot)
          ? absDir.slice(repoRoot.length + 1)
          : absDir,
      })
    }
  }

  return found.sort((a, b) => a.manifest.id.localeCompare(b.manifest.id))
}

export function scanRepoIframePlugins(
  repoRoot: string = getRepoRoot()
): CatalogPlugin[] {
  return scanCatalogPlugins(resolveCatalogRoots(repoRoot), repoRoot)
}

export function catalogIframePlugins(
  catalog: readonly CatalogPlugin[]
): CatalogPlugin[] {
  return catalog.filter((p) => p.manifest.kind === "iframe")
}

/**
 * 从指定路径加载单个 iframe 插件的 plugin.json。
 * `from` 相对 repo root；绝对路径也支持。
 * 与 `scanCatalogPlugins` 不同，这里不要求目录名与 id 一致。
 */
export function loadIframeFromPath(
  from: string,
  repoRoot: string = getRepoRoot()
): CatalogPlugin {
  const absDir = isAbsolute(from) ? from : resolve(repoRoot, from)
  const pluginPath = join(absDir, "plugin.json")
  if (!existsSync(pluginPath)) {
    throw new Error(`iframe from 路径找不到 plugin.json: ${pluginPath}`)
  }
  let raw: unknown
  try {
    raw = JSON.parse(readFileSync(pluginPath, "utf8"))
  } catch (err) {
    throw new Error(
      `iframe from 解析失败 ${pluginPath}: ${err instanceof Error ? err.message : String(err)}`
    )
  }
  const manifest = parsePluginManifest(raw, pluginPath)
  if (manifest.kind !== "iframe") {
    throw new Error(
      `iframe from ${pluginPath}: kind 必须是 iframe，收到 ${manifest.kind}`
    )
  }
  return {
    manifest,
    absDir,
    dir: absDir.startsWith(repoRoot)
      ? absDir.slice(repoRoot.length + 1)
      : absDir,
  }
}

/**
 * 把 profile.iframes 里带 `from` 的条目加载成 CatalogPlugin，
 * 方便与扫描 catalog 合并后统一处理（dev / prepare 等）。
 */
export function loadIframeFromProfileSelects(
  selects: readonly IframeSelect[],
  repoRoot: string = getRepoRoot()
): CatalogPlugin[] {
  const out: CatalogPlugin[] = []
  for (const sel of selects) {
    if (!sel.from) continue
    out.push(loadIframeFromPath(sel.from, repoRoot))
  }
  return out
}

/**
 * 汇总登记文件里所有 profile 的 iframe 打包命令（`buildCommand`）。
 * `prepare --id <id>` 不必先切到对应 profile，所以扫全部 profile。
 */
export function collectIframeBuildCommands(
  registry: PackagingRegistryFile
): Map<string, string> {
  const out = new Map<string, string>()
  for (const profile of Object.values(registry.profiles)) {
    for (const sel of profile.iframes) {
      if (sel.buildCommand) out.set(sel.id, sel.buildCommand)
    }
  }
  return out
}

/** profile 选中的 iframe → 运行期清单（已校验）。 */
export function selectIframeRuntimeForProfile(
  profileName: string,
  iframeSelects: readonly IframeSelect[],
  catalog: readonly CatalogPlugin[],
  allProfile: boolean
): IframeRuntimeManifest[] {
  const iframes = catalogIframePlugins(catalog)
  const byId = new Map(iframes.map((p) => [p.manifest.id, p]))

  const selectedSelects: IframeSelect[] = allProfile
    ? iframes.map((p) => ({ id: p.manifest.id }))
    : [...iframeSelects]

  const out: IframeRuntimeManifest[] = []
  for (const sel of selectedSelects) {
    // 有 from 时优先从指定路径加载，不依赖 catalog
    if (sel.from) {
      const plugin = loadIframeFromPath(sel.from, getRepoRoot())
      out.push(
        toIframeRuntimeManifest(plugin.manifest as IframePluginManifestJson)
      )
      continue
    }
    const hit = byId.get(sel.id)
    if (!hit) {
      if (!allProfile) {
        throw new Error(
          `profile "${profileName}" iframes 含未知 id "${sel.id}"（apps/ 下无 kind=iframe 的 plugin.json，可加 from 字段指定路径）`
        )
      }
      continue
    }
    out.push(toIframeRuntimeManifest(hit.manifest as IframePluginManifestJson))
  }
  return out
}
