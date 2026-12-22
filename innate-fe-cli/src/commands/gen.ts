/**
 * `innate-fe-cli gen` — 原 tools/gen/registry.ts 的 CLI 入口。
 *
 *   innate-fe-cli gen                         # 默认 yaml defaultProfile
 *   innate-fe-cli gen --profile empty|admin|iframe-apps|apps|e2e|all
 *   innate-fe-cli gen --skip-apply            # 只写接缝，不改 domains/
 *   innate-fe-cli gen --check                 # 不写盘，不一致则退出码 1
 *   innate-fe-cli gen --watch
 *   innate-fe-cli gen --refresh               # 按 from 覆盖已存在的打包面
 *   innate-fe-cli gen --plugin-file <path>    # 可重复；与 profile 并集
 */
import { execSync } from "node:child_process"
import { existsSync, mkdirSync, readFileSync, watch } from "node:fs"
import { join, relative, resolve } from "node:path"
import type { IframeRuntimeManifest } from "../../../packages/plugin-protocol/src/index.ts"
import {
  applyProfile,
  isAllProfile,
  lookupProfile,
  materializeDomain,
  resolveShellAbsolute,
} from "../lib/packaging"
import {
  catalogIframePlugins,
  scanRepoIframePlugins,
  selectIframeRuntimeForProfile,
} from "../lib/catalog"
import { collectPluginFileArgs, manifestsFromFiles } from "../lib/plugin-files"
import { lockfileMatchesPackaging } from "../lib/lockfile"
import {
  checkGenerated,
  expectedDomainIdsForCheck,
  loadRegistryYaml,
  packedIdsForProfile,
  resolveProfileName,
  scanDomains,
  includePluginFileDomains,
  selectDomainsForProfile,
  writeGenerated,
} from "../lib/registry"
import { getRepoRoot, paths } from "../root"

export function printGenUsage(code = 0): never {
  console.log(
    `用法: innate-fe-cli gen [--check | --watch] [--profile <name>] [--refresh] [--skip-apply] [--plugin-file <path>]... [--domains <dir>] [--out <dir>] [--registry <yaml>] [--root <dir>]`
  )
  process.exit(code)
}

function mergeIframePlugins(
  profileIframes: readonly IframeRuntimeManifest[],
  fileIframes: readonly IframeRuntimeManifest[]
): IframeRuntimeManifest[] {
  const byId = new Map<string, IframeRuntimeManifest>()
  for (const m of profileIframes) byId.set(m.id, m)
  for (const m of fileIframes) byId.set(m.id, m) // 文件优先
  return [...byId.values()]
}

function packageNameOf(dir: string): string | undefined {
  const pkgPath = join(dir, "package.json")
  if (!existsSync(pkgPath)) return undefined
  try {
    const pkg = JSON.parse(readFileSync(pkgPath, "utf8")) as { name?: string }
    return typeof pkg.name === "string" && pkg.name ? pkg.name : undefined
  } catch {
    return undefined
  }
}

/**
 * 让 pnpm 的 workspace 状态与打包面对齐。
 *
 * 两件事都要靠一次全量 `pnpm install` 收敛：
 *
 * - 复制进打包面的 domain 是**新 workspace 成员**：它的 node_modules 还没链接，
 *   壳构建时会解析不到 @innate/* 依赖。
 * - 移出打包面的 domain：pnpm 要把 importer 从 lockfile 里摘掉。否则入库的
 *   lockfile 记着一个克隆时不存在的目录，`pnpm install --frozen-lockfile` 会失败。
 *
 * 用全量 `pnpm install` 而不是 `pnpm install --filter`：
 * 过滤装是「部分安装」，新增 workspace 成员时会把虚拟存储裁到该成员的依赖闭包，
 * 把其他包的依赖一起清掉（后续 typecheck / build 会报找不到 tsc）。
 */
export function linkPackagedMembers(
  repoRoot: string,
  domainsDir: string,
  ids: readonly string[],
  removedIds: readonly string[] = []
): string[] {
  const pending = ids.filter(
    (id) => !existsSync(join(domainsDir, id, "node_modules"))
  )
  const names = pending
    .map((id) => packageNameOf(join(domainsDir, id)))
    .filter((n): n is string => Boolean(n))

  // lockfile 与打包面是否还对得上（打包面是生成物，lockfile 不得记着已移出的成员）
  const lockPath = join(repoRoot, "pnpm-lock.yaml")
  const lockOutOfSync =
    existsSync(lockPath) &&
    !lockfileMatchesPackaging(readFileSync(lockPath, "utf8"), domainsDir)

  if (names.length === 0 && removedIds.length === 0 && !lockOutOfSync) return []
  if (names.length > 0) {
    console.log(`[gen] 链接新打包面成员的依赖：${names.join(", ")}`)
  }
  if (removedIds.length > 0) {
    console.log(`[gen] 打包面移除 ${removedIds.join(", ")}，同步 lockfile`)
  }
  if (lockOutOfSync && names.length === 0 && removedIds.length === 0) {
    console.log("[gen] lockfile 与打包面不一致，同步 lockfile")
  }
  try {
    // 必须显式 --no-frozen-lockfile：CI 环境下 pnpm 默认 frozen-lockfile=true，
    // 而这里恰恰要它**改** lockfile（新增/摘掉 domains/* 的 importer），
    // 默认行为会直接报 ERR_PNPM_PACKAGE_MANAGER_NO_IMPORTER 而装不动。
    execSync("pnpm install --no-frozen-lockfile", {
      cwd: repoRoot,
      stdio: "inherit",
    })
  } catch {
    console.warn(
      "[gen] pnpm install 失败；若壳构建报依赖解析错误，手动跑一次 pnpm install"
    )
  }
  return names
}

export async function runGen(args: string[]): Promise<void> {
  const argv = args.filter((a) => a !== "gen")
  if (argv.includes("--help") || argv.includes("-h")) printGenUsage()

  const flag = (name: string) => {
    const i = argv.indexOf(name)
    return i >= 0 ? argv[i + 1] : undefined
  }

  let pluginFiles: string[]
  try {
    pluginFiles = collectPluginFileArgs(argv)
  } catch (err) {
    console.error(err instanceof Error ? err.message : String(err))
    process.exit(2)
  }

  const repoRoot = getRepoRoot()
  const packaging = loadRegistryYaml(
    flag("--registry") ? resolve(flag("--registry")!) : paths().yaml
  )
  const profileName = resolveProfileName(packaging, flag("--profile"))
  const profile = lookupProfile(packaging, profileName)
  const shellAbs = resolveShellAbsolute(packaging, profile, repoRoot)
  const shellRel = relative(repoRoot, shellAbs).split("\\").join("/") || "."
  const p = paths(repoRoot, shellRel)

  const domainsDir = flag("--domains") ? resolve(flag("--domains")!) : p.domains
  const outDir = flag("--out") ? resolve(flag("--out")!) : p.genOut
  const refresh = argv.includes("--refresh")
  const isCheck = argv.includes("--check")
  const skipApply = argv.includes("--skip-apply")
  if (skipApply && !isCheck) {
    console.log("[gen] --skip-apply：跳过 applyProfile，不改 domains/")
  }

  console.log(`[gen] shell=${shellRel}`)

  const fromFiles = manifestsFromFiles(pluginFiles, repoRoot)
  if (pluginFiles.length > 0) {
    console.log(
      `[gen] --plugin-file: domains=${fromFiles.domains.map((d) => d.manifest.id).join(",") || "(无)"} iframes=${fromFiles.iframes.map((f) => f.manifest.id).join(",") || "(无)"}`
    )
  }

  if (!isCheck && !skipApply) {
    const applied = applyProfile(packaging, profileName, domainsDir, repoRoot, {
      refresh,
    })
    for (const a of applied.actions) {
      console.log(`[gen] ${a.id}: ${a.action}`)
    }
    for (const id of applied.removed) {
      console.log(`[gen] 已从打包面移除 ${id}`)
    }
    for (const s of applied.skippedRemoves) {
      console.warn(`[gen] 未删除 ${s.id}: ${s.reason}`)
    }
    // 复制进打包面的 domain 若还没有 node_modules，要先装依赖，壳才构建得过；
    // 移出去的 domain 要让 pnpm 把 lockfile 里的 importer 摘掉。
    linkPackagedMembers(
      repoRoot,
      domainsDir,
      applied.actions.filter((a) => a.action === "copied").map((a) => a.id),
      applied.removed
    )
    const pluginFileCopied: string[] = []
    for (const d of fromFiles.domains) {
      const action = materializeDomain(
        { id: d.manifest.id, from: d.absDir },
        domainsDir,
        repoRoot,
        { refresh: true }
      )
      console.log(`[gen] plugin-file domain ${d.manifest.id}: ${action}`)
      if (action === "copied") {
        pluginFileCopied.push(d.manifest.id)
      }
    }
    linkPackagedMembers(repoRoot, domainsDir, pluginFileCopied)
  }

  mkdirSync(domainsDir, { recursive: true })
  const scanned = scanDomains(domainsDir, repoRoot)
  const domains = includePluginFileDomains(
    selectDomainsForProfile(profileName, profile, scanned),
    scanned,
    fromFiles.domains.map((d) => d.manifest.id)
  )

  const catalog = scanRepoIframePlugins(repoRoot)
  const catalogIframeIds = catalogIframePlugins(catalog).map(
    (c) => c.manifest.id
  )
  const profileIframes = selectIframeRuntimeForProfile(
    profileName,
    profile.iframes,
    catalog,
    isAllProfile(profileName)
  )
  const iframePlugins = mergeIframePlugins(
    profileIframes,
    fromFiles.iframes.map((f) => f.runtime)
  )

  const packedIds = [
    ...new Set([
      ...packedIdsForProfile(
        profileName,
        profile,
        scanned,
        catalogIframeIds,
        p.pluginsOut
      ),
      ...fromFiles.domains.map((d) => d.manifest.id),
      ...fromFiles.iframes.map((f) => f.manifest.id),
    ]),
  ]

  console.log(
    `[gen] profile=${profileName} 发现 ${domains.length} 个 domain: ${domains.map((d) => d.id).join(", ") || "(无)"}`
  )
  console.log(
    `[gen] iframe plugins: ${iframePlugins.map((m) => m.id).join(", ") || "(无)"}`
  )
  console.log(`[gen] packed features: ${packedIds.join(", ") || "(无)"}`)

  if (isCheck) {
    const result = checkGenerated(
      domains,
      packedIds,
      outDir,
      [
        ...new Set([
          ...expectedDomainIdsForCheck(profileName, profile, domains),
          ...fromFiles.domains.map((d) => d.manifest.id),
        ]),
      ],
      iframePlugins
    )
    let failed = false
    if (result.yamlExtras.length > 0) {
      console.error(
        `[gen] yaml 声明了但打包面没有: ${result.yamlExtras.join(", ")}`
      )
      failed = true
    }
    if (result.diskExtras.length > 0) {
      console.error(
        `[gen] 打包面有未在 yaml 声明的 domain: ${result.diskExtras.join(", ")}`
      )
      failed = true
    }
    if (result.mismatches.length > 0) {
      console.error(`[gen] 以下生成文件与扫描结果不一致（可能被手改或过期）：`)
      for (const m of result.mismatches) console.error(`  - ${m}`)
      failed = true
    }
    if (failed) {
      console.error(
        `请运行 \`innate-fe-cli gen --profile ${profileName}\` 重新生成。`
      )
      process.exit(1)
    }
    console.log("[gen] check 通过")
    process.exit(0)
  }

  const written = writeGenerated(domains, packedIds, outDir, iframePlugins)
  for (const w of written) console.log(`[gen] 写入 ${relative(repoRoot, w)}`)

  if (argv.includes("--watch")) {
    console.log(`[gen] watch ${relative(repoRoot, domainsDir)} …`)
    watch(domainsDir, { recursive: true }, () => {
      const scannedNow = scanDomains(domainsDir, repoRoot)
      const list = includePluginFileDomains(
        selectDomainsForProfile(profileName, profile, scannedNow),
        scannedNow,
        fromFiles.domains.map((d) => d.manifest.id)
      )
      const cat = scanRepoIframePlugins(repoRoot)
      const catIds = catalogIframePlugins(cat).map((c) => c.manifest.id)
      const iframes = mergeIframePlugins(
        selectIframeRuntimeForProfile(
          profileName,
          profile.iframes,
          cat,
          isAllProfile(profileName)
        ),
        fromFiles.iframes.map((f) => f.runtime)
      )
      const ids = [
        ...new Set([
          ...packedIdsForProfile(
            profileName,
            profile,
            list,
            catIds,
            p.pluginsOut
          ),
          ...fromFiles.domains.map((d) => d.manifest.id),
          ...fromFiles.iframes.map((f) => f.manifest.id),
        ]),
      ]
      writeGenerated(list, ids, outDir, iframes)
      console.log(
        `[gen] 重新生成（${list.length} domain / ${iframes.length} iframe）`
      )
    })
  }
}
