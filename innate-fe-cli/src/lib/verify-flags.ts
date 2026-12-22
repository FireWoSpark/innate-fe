/**
 * 死开关检测（verify-flags）：
 * 对账 packed features ∪ overlay 与打包面（domains + profile iframe + 静态导入）。
 * profile `all` 的 iframe 集合 = apps/<id>/plugin.json ∪ static-manifests.json。
 *   - 死开关：overlay 键没有对应已进包插件
 *   - 失配：已进包 id 没出现在 packedSiteFeatures
 * 协议：packages/plugin-protocol/src/packaging.ts（innate.web-plugin.packaging.v1）
 */
import { lookupProfile, shellRelForProfile } from "./packaging"
import { catalogIframePlugins, scanRepoIframePlugins } from "./catalog"
import {
  loadRegistryYaml,
  packedIdsForProfile,
  resolveProfileName,
  scanDomains,
} from "./registry"
import { getRepoRoot, paths } from "../root"

export interface FlagDiff {
  deadFlags: string[]
  missingFlags: string[]
}

/** 纯函数：对账 flag 键与插件 id 集合。 */
export function diffFlags(
  features: Record<string, unknown>,
  pluginIds: readonly string[]
): FlagDiff {
  const flagKeys = Object.keys(features)
  const pluginSet = new Set(pluginIds)
  return {
    deadFlags: flagKeys.filter((k) => !pluginSet.has(k)),
    missingFlags: Array.from(pluginSet).filter((id) => !(id in features)),
  }
}

export function collectPackedPluginIds(options?: {
  domainsDir?: string
  outDir?: string
  yamlPath?: string
  profile?: string
}): string[] {
  const repoRoot = getRepoRoot()
  const packaging = loadRegistryYaml(options?.yamlPath ?? paths().yaml)
  const profileName = resolveProfileName(packaging, options?.profile)
  const profile = lookupProfile(packaging, profileName)
  const p = paths(repoRoot, shellRelForProfile(packaging, profileName))
  const domains = scanDomains(options?.domainsDir ?? p.domains)
  const catalog = scanRepoIframePlugins(repoRoot)
  const catalogIframeIds = catalogIframePlugins(catalog).map(
    (c) => c.manifest.id
  )
  return packedIdsForProfile(
    profileName,
    profile,
    domains,
    catalogIframeIds,
    options?.outDir ?? p.pluginsOut
  )
}
