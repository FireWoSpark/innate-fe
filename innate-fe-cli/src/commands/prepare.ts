/**
 * `innate-fe-cli prepare` — 按 plugin.json 准备同源静态 iframe（build + import）。
 *
 *   innate-fe-cli prepare --profile iframe-apps
 *   innate-fe-cli prepare --id wandesk-ui
 *   innate-fe-cli prepare --id wandesk-ui --force
 *   innate-fe-cli prepare --dry-run --profile apps
 *
 * 不写死某个 app：相对路径 iframeSrc + package.json scripts.build 才 prepare。
 */
import { existsSync } from "node:fs"
import { execSync } from "node:child_process"
import { join } from "node:path"
import {
  catalogIframePlugins,
  collectIframeBuildCommands,
  loadIframeFromProfileSelects,
  scanRepoIframePlugins,
  selectIframeRuntimeForProfile,
} from "../lib/catalog"
import {
  collectIframeDevApps,
  findStaticDist,
  planPrepare,
  STATIC_DIST_CANDIDATES,
  summarizeDevPlan,
  type DevPlan,
} from "../lib/dev-plan"
import { importStaticPlugin } from "../lib/import-static"
import {
  isAllProfile,
  lookupProfile,
  shellRelForProfile,
} from "../lib/packaging"
import { loadRegistryYaml, resolveProfileName } from "../lib/registry"
import { getRepoRoot, paths } from "../root"

export function printPrepareUsage(code = 0): never {
  console.log(`用法: innate-fe-cli prepare [--profile <name>] [--id <id>]... [--force] [--dry-run]

  把相对路径 iframe 打成静态产物并 import 进 public/plugins/<id>/。
  不传 --id 时，处理该 profile 选中的全部同源静态 iframe。
  --force 即使 public/plugins/<id>/ 已存在也重建。

  例:
    innate-fe-cli prepare --profile iframe-apps
    innate-fe-cli prepare --id wandesk-ui
    innate-fe-cli prepare --dry-run --profile apps`)
  process.exit(code)
}

function parsePrepareArgs(args: string[]): {
  profile?: string
  ids: string[]
  force: boolean
  dryRun: boolean
} {
  const argv = args.filter((a) => a !== "prepare")
  let profile: string | undefined
  const ids: string[] = []
  let force = false
  let dryRun = false
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    if (a === "--help" || a === "-h") printPrepareUsage()
    if (a === "--dry-run") {
      dryRun = true
      continue
    }
    if (a === "--force") {
      force = true
      continue
    }
    if (a === "--profile") {
      const value = argv[++i]
      if (!value || value.startsWith("-")) {
        console.error("用法: --profile <name>")
        process.exit(2)
      }
      profile = value
      continue
    }
    if (a === "--id") {
      const value = argv[++i]
      if (!value || value.startsWith("-")) {
        console.error("用法: --id <iframe-id>")
        process.exit(2)
      }
      ids.push(value)
      continue
    }
    if (a.startsWith("-")) {
      console.error(`未知参数: ${a}`)
      printPrepareUsage(2)
    }
    ids.push(a)
  }
  return { profile, ids, force, dryRun }
}

export async function prepareStatic(
  id: string,
  filter: string | undefined,
  catalog: ReturnType<typeof scanRepoIframePlugins>,
  opts: {
    force?: boolean
    logPrefix?: string
    pluginsPublic: string
    manifestsPath: string
    /** profile 里声明的打包命令；给了就替代默认的 `pnpm --filter <filter> build`。 */
    buildCommand?: string
  }
): Promise<void> {
  const prefix = opts.logPrefix ?? "prepare"
  const plugin = catalogIframePlugins(catalog).find((c) => c.manifest.id === id)
  if (!plugin) {
    throw new Error(`prepare-static: catalog 中没有 ${id}`)
  }
  const already = join(opts.pluginsPublic, id, "index.html")
  if (!opts.force && existsSync(already)) {
    console.log(`[${prefix}] ${id} 静态产物已存在`)
    return
  }
  if (opts.buildCommand) {
    console.log(`[${prefix}] 构建 ${id}（${opts.buildCommand}）…`)
    runShellCommand(opts.buildCommand, plugin.absDir, prefix)
  } else {
    if (!filter) {
      throw new Error(
        `prepare-static: ${id} 既无 buildCommand 也无包名，无法构建`
      )
    }
    console.log(`[${prefix}] 构建 ${id}（${filter}）…`)
    // 与 start-iframe 同理：from: 插件可能在别的 workspace，
    // pnpm --filter 要在插件目录里跑
    await runForeground(
      ["pnpm", "--filter", filter, "build"],
      plugin.absDir,
      prefix
    )
  }
  const dist = findStaticDist(plugin.absDir)
  if (!dist) {
    throw new Error(
      `${id} build 后未找到 index.html（试过 ${STATIC_DIST_CANDIDATES.join(", ")}）`
    )
  }
  const name =
    plugin.manifest.kind === "iframe" ? (plugin.manifest.name ?? id) : id
  console.log(`[${prefix}] import ${id} ← ${dist}`)
  await importStaticPlugin({
    id,
    from: dist,
    name,
    pluginsDir: opts.pluginsPublic,
    manifestsPath: opts.manifestsPath,
  })
}

async function runForeground(
  cmd: readonly string[],
  cwd: string,
  logPrefix: string
): Promise<void> {
  console.log(`[${logPrefix}] $ ${cmd.join(" ")}`)
  const proc = Bun.spawn([...cmd], {
    cwd,
    stdout: "inherit",
    stderr: "inherit",
    env: process.env,
  })
  const code = await proc.exited
  if (code !== 0) throw new Error(`命令失败 (${code}): ${cmd.join(" ")}`)
}

/** profile 声明的打包命令：在插件目录经 shell 执行（如 `pnpm build:static`）。 */
function runShellCommand(
  command: string,
  cwd: string,
  logPrefix: string
): void {
  console.log(`[${logPrefix}] $ ${command}（cwd ${cwd}）`)
  try {
    execSync(command, { cwd, stdio: "inherit" })
  } catch (err) {
    const status = (err as { status?: number }).status ?? 1
    throw new Error(`命令失败 (${status}): ${command}`)
  }
}

function printPlan(plan: DevPlan): void {
  console.log(`[prepare] profile=${plan.profile}`)
  const lines = summarizeDevPlan(plan)
  if (lines.length === 0) {
    console.log("  (无需 prepare)")
  } else {
    for (const line of lines) console.log(`  ${line}`)
  }
  for (const note of plan.notes) {
    console.log(`  note: ${note}`)
  }
}

export async function runPrepare(args: string[]): Promise<void> {
  const { profile: profileFlag, ids, force, dryRun } = parsePrepareArgs(args)
  const repoRoot = getRepoRoot()
  const packaging = loadRegistryYaml(paths().yaml)
  const profileName = resolveProfileName(packaging, profileFlag)
  const profile = lookupProfile(packaging, profileName)
  const p = paths(repoRoot, shellRelForProfile(packaging, profileName))
  const catalog = scanRepoIframePlugins(repoRoot)
  // 把 profile.iframes 里带 from 的插件合并进 catalog
  const fromPlugins = loadIframeFromProfileSelects(profile.iframes, repoRoot)
  // --id 是全局的：把 registry 里所有 profile 的 from 插件也并进来，
  // 这样 `prepare --id <id>` 不必先切到那个 profile
  const allFromPlugins = Object.values(packaging.profiles).flatMap((prof) =>
    loadIframeFromProfileSelects(prof.iframes, repoRoot)
  )
  const mergedCatalog = [...fromPlugins, ...allFromPlugins, ...catalog]
  const catalogById = new Map(
    catalogIframePlugins(mergedCatalog).map((c) => [c.manifest.id, c])
  )

  for (const id of ids) {
    if (!catalogById.has(id)) {
      throw new Error(
        `未知 iframe id "${id}"（apps/ 下无 kind=iframe 的 plugin.json，可加 from 字段指定路径）`
      )
    }
  }

  const runtime = selectIframeRuntimeForProfile(
    profileName,
    profile.iframes,
    mergedCatalog,
    isAllProfile(profileName)
  )
  const selectedIds = ids.length > 0 ? ids : runtime.map((m) => m.id)
  // profile 里声明的打包命令（buildCommand）：--id 不必先切到对应 profile，所以扫全部
  const buildCommands = collectIframeBuildCommands(packaging)
  const apps = collectIframeDevApps(
    mergedCatalog,
    selectedIds,
    p.pluginsPublic,
    buildCommands
  )
  const plan = planPrepare(profileName, apps, {
    force,
    onlyIds: ids.length > 0 ? ids : undefined,
  })

  printPlan(plan)
  if (dryRun) return

  const missing = plan.notes.filter((n) => n.includes("catalog 中没有"))
  if (missing.length > 0) {
    throw new Error(missing.join("\n"))
  }

  for (const item of plan.items) {
    if (item.kind !== "prepare-static") continue
    // 用合并后的 catalog：from 来源的插件不在默认扫描根里
    await prepareStatic(item.id, item.filter, mergedCatalog, {
      force,
      pluginsPublic: p.pluginsPublic,
      manifestsPath: p.manifests,
      ...(item.buildCommand ? { buildCommand: item.buildCommand } : {}),
    })
  }
}
