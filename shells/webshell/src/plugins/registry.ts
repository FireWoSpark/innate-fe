/**
 * 插件注册表：打包面 modules.gen + gen 出的 iframe 清单，叠加 L1 packed ∪ L2 overlay。
 * 三处消费点只读这里。启用判定 features[id] === true。
 * iframe 来源：plugins.gen.ts（apps/<id>/plugin.json）∪ static-manifests.json（静态导入覆盖同 id）。
 */
import { collectNavItems, getEnabledDomains } from "@innate/web-domain"
import type {
  DomainNavItem,
  HomeTileCapability,
  WebDomain,
} from "@innate/web-domain"
import {
  groupNavItems,
  isDefaultNavGroup,
  type NavGroup,
} from "@innate/plugin-protocol"
import { packedIframePlugins } from "../gen/plugins.gen"
import { webModules } from "../gen/modules.gen"
import { siteFeatures } from "./site-features"
import type { IframePluginManifest } from "./types"
import { isIframeManifest, validateIframeManifest } from "./types"
import staticManifestsJson from "./static-manifests.json"

export interface ShellNavItem {
  readonly id: string
  readonly label: string
  readonly path: string
  readonly icon?: string
  readonly kind: "domain" | "iframe"
  readonly order?: number
  /** 侧栏分组；缺省 / default 不渲染组标题 */
  readonly group?: string
}

export type { NavGroup }
export { groupNavItems, isDefaultNavGroup }

export interface ShellHomeTile {
  readonly id: string
  readonly title: string
  readonly description: string
  readonly path: string
  readonly kind: "domain" | "iframe"
  readonly order?: number
  /** 与侧栏一致的分组；缺省归入 default。 */
  readonly group?: string
}

export interface Registry {
  readonly allDomains: readonly WebDomain[]
  readonly allIframePlugins: readonly IframePluginManifest[]
  readonly enabledDomains: readonly WebDomain[]
  readonly enabledIframePlugins: readonly IframePluginManifest[]
  readonly shellNavItems: readonly ShellNavItem[]
  readonly shellHomeTiles: readonly ShellHomeTile[]
}

/**
 * 纯函数：输入全量插件 + feature flags，输出 shell 消费数据。
 * 启用判定 features[id] === true（缺键 = 未进包 = 不启用）。
 * L2 overlay 把已进包 id 设为 false 后，nav/tile 与 enabledDomains 同时为空。
 */
export function buildRegistry(
  domains: readonly WebDomain[],
  iframePlugins: readonly IframePluginManifest[],
  features: Record<string, boolean | undefined>
): Registry {
  const featureEnabled = (id: string) => features[id] === true

  const enabledDomains = getEnabledDomains(
    domains.map((d) => (featureEnabled(d.id) ? d : { ...d, enabled: false }))
  )
  const enabledIframePlugins = iframePlugins.filter((m) => featureEnabled(m.id))

  const domainNavItems: readonly DomainNavItem[] =
    collectNavItems(enabledDomains)

  const navItems: ShellNavItem[] = [
    ...domainNavItems.map((item) => ({
      id: item.domainId,
      label: item.label,
      path: item.path,
      icon: item.icon,
      order: item.order,
      group: item.group,
      kind: "domain" as const,
    })),
    ...enabledIframePlugins.map((m) => ({
      id: m.id,
      label: m.nav?.label ?? m.name,
      path: `/plugins/${m.id}`,
      icon: m.nav?.icon,
      order: m.nav?.order,
      group: m.nav?.group,
      kind: "iframe" as const,
    })),
  ].sort(
    (a, b) =>
      (a.order ?? 100) - (b.order ?? 100) || a.label.localeCompare(b.label)
  )

  const domainTiles = enabledDomains.flatMap((domain) => {
    const tile = domain.capabilities["homeTile"] as
      | HomeTileCapability
      | undefined
    if (!tile || typeof tile.title !== "string") return []
    const nav =
      domainNavItems.find(
        (item) => item.domainId === domain.id && item.path === tile.path
      ) ?? domainNavItems.find((item) => item.domainId === domain.id)
    return [
      {
        ...tile,
        domainId: domain.id,
        order: tile.order ?? nav?.order,
        group: tile.group ?? nav?.group,
      },
    ]
  })

  return {
    allDomains: domains,
    allIframePlugins: iframePlugins,
    enabledDomains,
    enabledIframePlugins,
    shellNavItems: navItems,
    shellHomeTiles: [
      ...domainTiles.map((tile) => ({
        id: tile.domainId,
        title: tile.title,
        description: tile.description,
        path: tile.path,
        order: tile.order,
        group: tile.group,
        kind: "domain" as const,
      })),
      ...enabledIframePlugins.map((m) => ({
        id: m.id,
        title: m.name,
        description: m.nav?.label ?? m.name,
        path: `/plugins/${m.id}`,
        order: m.nav?.order,
        group: m.nav?.group,
        kind: "iframe" as const,
      })),
    ],
  }
}

/** 静态导入产物清单（innate-fe-cli import / prepare 维护）。同 id 时静态覆盖 gen。 */
const staticManifests = (
  staticManifestsJson as { plugins: unknown[] }
).plugins.filter(isIframeManifest)

function mergeIframeManifests(
  generated: readonly IframePluginManifest[],
  imported: readonly IframePluginManifest[]
): readonly IframePluginManifest[] {
  const byId = new Map<string, IframePluginManifest>()
  for (const m of generated) byId.set(m.id, m)
  for (const m of imported) byId.set(m.id, m)
  return [...byId.values()]
}

/** 轨道 B 全量清单：gen（apps/<id>/plugin.json）+ 静态导入产物。 */
export const allIframePlugins: readonly IframePluginManifest[] =
  mergeIframeManifests(packedIframePlugins, staticManifests)

/** 默认实例（真实 modules.gen + manifests + site-features）。 */
const defaultRegistry = buildRegistry(
  webModules,
  allIframePlugins,
  siteFeatures
)

export const allDomains: readonly WebDomain[] = defaultRegistry.allDomains
export const enabledDomains: readonly WebDomain[] =
  defaultRegistry.enabledDomains
export const enabledIframePlugins: readonly IframePluginManifest[] =
  defaultRegistry.enabledIframePlugins
export const shellNavItems: readonly ShellNavItem[] =
  defaultRegistry.shellNavItems
export const shellHomeTiles: readonly ShellHomeTile[] =
  defaultRegistry.shellHomeTiles

/** 全部 iframe manifest 的校验错误（宿主启动 / CI 检测用）。 */
export function iframeManifestErrors(): string[] {
  return enabledIframePlugins.flatMap((m) => validateIframeManifest(m))
}

/** 按 id 查询已启用的 iframe 插件（/plugins/$pluginId 路由用）。 */
export function getIframePlugin(id: string) {
  return enabledIframePlugins.find((m) => m.id === id)
}
