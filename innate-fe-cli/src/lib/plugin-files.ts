/**
 * `--plugin-file`：从本地 plugin.json / plugin.yaml 增量选包。
 * 协议：packages/plugin-protocol/src/packaging.ts（协议事实源）
 */
import { existsSync, readFileSync } from "node:fs"
import { dirname, extname, isAbsolute, resolve } from "node:path"
import {
  parsePluginManifest,
  toIframeRuntimeManifest,
  type DomainPluginManifest,
  type IframePluginManifestJson,
  type IframeRuntimeManifest,
  type PluginManifest,
} from "../../../packages/plugin-protocol/src/index.ts"

export interface PluginFileDomain {
  readonly manifest: DomainPluginManifest
  /** 描述文件所在目录（绝对） */
  readonly absDir: string
  readonly filePath: string
}

export interface PluginFileIframe {
  readonly manifest: IframePluginManifestJson
  readonly runtime: IframeRuntimeManifest
  readonly absDir: string
  readonly filePath: string
}

export interface ManifestsFromFiles {
  readonly domains: readonly PluginFileDomain[]
  readonly iframes: readonly PluginFileIframe[]
}

function resolvePluginPath(file: string, repoRoot: string): string {
  return isAbsolute(file) ? file : resolve(repoRoot, file)
}

function parseDescriptorText(text: string, filePath: string): unknown {
  const ext = extname(filePath).toLowerCase()
  if (ext === ".yaml" || ext === ".yml") {
    return Bun.YAML.parse(text)
  }
  return JSON.parse(text) as unknown
}

/** 读并校验单个描述文件；失败抛错（含路径）。 */
export function loadPluginFile(
  file: string,
  repoRoot: string
): { manifest: PluginManifest; absDir: string; filePath: string } {
  const filePath = resolvePluginPath(file, repoRoot)
  if (!existsSync(filePath)) {
    throw new Error(`--plugin-file 找不到文件: ${filePath}`)
  }
  let raw: unknown
  try {
    raw = parseDescriptorText(readFileSync(filePath, "utf8"), filePath)
  } catch (err) {
    throw new Error(
      `--plugin-file 解析失败 ${filePath}: ${err instanceof Error ? err.message : String(err)}`
    )
  }
  const manifest = parsePluginManifest(raw, filePath)
  return { manifest, absDir: dirname(filePath), filePath }
}

export function manifestsFromFiles(
  files: readonly string[],
  repoRoot: string
): ManifestsFromFiles {
  const domains: PluginFileDomain[] = []
  const iframes: PluginFileIframe[] = []
  const seen = new Set<string>()

  for (const file of files) {
    const { manifest, absDir, filePath } = loadPluginFile(file, repoRoot)
    if (seen.has(manifest.id)) {
      // 后写覆盖：先去掉同 id
      const di = domains.findIndex((d) => d.manifest.id === manifest.id)
      if (di >= 0) domains.splice(di, 1)
      const ii = iframes.findIndex((f) => f.manifest.id === manifest.id)
      if (ii >= 0) iframes.splice(ii, 1)
    }
    seen.add(manifest.id)
    if (manifest.kind === "domain") {
      domains.push({ manifest, absDir, filePath })
    } else {
      iframes.push({
        manifest,
        runtime: toIframeRuntimeManifest(manifest),
        absDir,
        filePath,
      })
    }
  }

  return { domains, iframes }
}

/** 从 argv 收集可重复的 `--plugin-file <path>`。 */
export function collectPluginFileArgs(argv: readonly string[]): string[] {
  const out: string[] = []
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--plugin-file") {
      const value = argv[++i]
      if (!value || value.startsWith("-")) {
        throw new Error("用法: --plugin-file <path>")
      }
      out.push(value)
    }
  }
  return out
}
