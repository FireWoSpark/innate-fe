/**
 * `innate-fe-cli dev` — 按 profile gen，并拉起壳 + 该 profile 需要的 iframe 开发进程。
 *
 *   innate-fe-cli dev                         # yaml defaultProfile（empty）
 *   innate-fe-cli dev --profile admin
 *   innate-fe-cli dev admin
 *   innate-fe-cli dev --dry-run --profile iframe-apps
 */
import {
  collectIframeBuildCommands,
  loadIframeFromProfileSelects,
  scanRepoIframePlugins,
  selectIframeRuntimeForProfile,
} from "../lib/catalog"
import {
  collectIframeDevApps,
  planDev,
  summarizeDevPlan,
  type DevPlan,
  type DevPlanItem,
} from "../lib/dev-plan"
import { prepareStatic } from "./prepare"
import {
  isAllProfile,
  lookupProfile,
  shellRelForProfile,
} from "../lib/packaging"
import { manifestsFromFiles } from "../lib/plugin-files"
import { loadRegistryYaml, resolveProfileName } from "../lib/registry"
import { getRepoRoot, paths } from "../root"
import { runGen } from "./gen"
import { assertGlobalStore } from "./verify-store"

export function printDevUsage(code = 0): never {
  console.log(`用法: innate-fe-cli dev [--profile <name> | <name>] [--plugin-file <path>]... [--dry-run] [--skip-store-check]

  按 profile 先 gen，再拉起 webshell。iframe 是否另起进程看 plugin.json：
  本机 URL + apps/<id>/package.json 的 scripts.dev → pnpm --filter <pkg> dev；
  相对路径同源静态 → 缺产物时 build + import。domain 只进壳，不另起服务。
  启动前跑 pnpm 全局 store 校验（verify-store 同款），error 级问题拦下启动。

  例:
    innate-fe-cli dev --profile empty
    innate-fe-cli dev --profile admin
    innate-fe-cli dev iframe-apps
    innate-fe-cli dev --dry-run --profile apps
    innate-fe-cli dev --profile empty --plugin-file apps/web-showcase/plugin.json`)
  process.exit(code)
}

function parseDevArgs(args: string[]): {
  profile?: string
  dryRun: boolean
  pluginFiles: string[]
  skipStoreCheck: boolean
} {
  const argv = args.filter((a) => a !== "dev")
  let profile: string | undefined
  let dryRun = false
  let skipStoreCheck = false
  const pluginFiles: string[] = []
  const positional: string[] = []
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    if (a === "--help" || a === "-h") printDevUsage()
    if (a === "--dry-run") {
      dryRun = true
      continue
    }
    if (a === "--skip-store-check") {
      skipStoreCheck = true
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
    if (a === "--plugin-file") {
      const value = argv[++i]
      if (!value || value.startsWith("-")) {
        console.error("用法: --plugin-file <path>")
        process.exit(2)
      }
      pluginFiles.push(value)
      continue
    }
    if (a.startsWith("-")) {
      console.error(`未知参数: ${a}`)
      printDevUsage(2)
    }
    positional.push(a)
  }
  if (!profile && positional[0]) profile = positional[0]
  if (positional.length > 1) {
    console.error(`多余参数: ${positional.slice(1).join(" ")}`)
    printDevUsage(2)
  }
  return { profile, dryRun, pluginFiles, skipStoreCheck }
}

function printPlan(plan: DevPlan): void {
  console.log(`[dev] profile=${plan.profile}`)
  for (const line of summarizeDevPlan(plan)) {
    console.log(`  ${line}`)
  }
  for (const note of plan.notes) {
    console.log(`  note: ${note}`)
  }
}

async function portOpen(port: number): Promise<boolean> {
  try {
    const res = await fetch(`http://127.0.0.1:${port}/`, {
      signal: AbortSignal.timeout(800),
    })
    return res.ok || res.status < 500
  } catch {
    return false
  }
}

export async function runDev(args: string[]): Promise<void> {
  const { profile: profileFlag, dryRun, pluginFiles, skipStoreCheck } =
    parseDevArgs(args)
  const repoRoot = getRepoRoot()
  // 启动闸门：保证 pnpm 指向全局 store（去重），异常配置直接拦下
  assertGlobalStore({ repoRoot, skip: skipStoreCheck })
  const packaging = loadRegistryYaml(paths().yaml)
  const profileName = resolveProfileName(packaging, profileFlag)
  const profile = lookupProfile(packaging, profileName)
  const p = paths(repoRoot, shellRelForProfile(packaging, profileName))
  const catalog = scanRepoIframePlugins(repoRoot)
  // 把 profile.iframes 里带 from 的插件合并进 catalog（它们不在默认扫描根下）
  const fromPlugins = loadIframeFromProfileSelects(profile.iframes, repoRoot)
  const mergedCatalog = [...fromPlugins, ...catalog]
  const fromFiles = manifestsFromFiles(pluginFiles, repoRoot)
  const runtimeIds = new Set([
    ...selectIframeRuntimeForProfile(
      profileName,
      profile.iframes,
      mergedCatalog,
      isAllProfile(profileName)
    ).map((m) => m.id),
    ...fromFiles.iframes.map((f) => f.manifest.id),
  ])
  const apps = collectIframeDevApps(
    mergedCatalog,
    [...runtimeIds],
    p.pluginsPublic,
    collectIframeBuildCommands(packaging)
  )
  const plan = planDev(profileName, apps, {
    // vite 必须在 profile 解析出的壳目录里跑：既是那份接缝所在目录，
    // 也避免多份同名壳各起一个 vite 抢端口。
    webshellDir: p.webshell,
  })

  if (dryRun) {
    printPlan(plan)
    return
  }

  printPlan(plan)

  const background: ReturnType<typeof Bun.spawn>[] = []
  const cleanup = () => {
    for (const child of background) {
      try {
        child.kill("SIGTERM")
      } catch {
        /* already gone */
      }
    }
  }
  process.on("SIGINT", () => {
    cleanup()
    process.exit(130)
  })
  process.on("SIGTERM", () => {
    cleanup()
    process.exit(143)
  })

  try {
    for (const item of plan.items) {
      await executeItem(item, {
        repoRoot,
        // 合并后的 catalog：from 来源的插件不在默认扫描根里，prepare 需要它
        catalog: mergedCatalog,
        background,
        pluginFiles,
        pluginsPublic: p.pluginsPublic,
        manifestsPath: p.manifests,
      })
    }
  } finally {
    cleanup()
  }
}

async function executeItem(
  item: DevPlanItem,
  ctx: {
    repoRoot: string
    catalog: ReturnType<typeof scanRepoIframePlugins>
    background: ReturnType<typeof Bun.spawn>[]
    pluginFiles: string[]
    pluginsPublic: string
    manifestsPath: string
  }
): Promise<void> {
  switch (item.kind) {
    case "prepare-static":
      await prepareStatic(item.id, item.filter, ctx.catalog, {
        logPrefix: "dev",
        pluginsPublic: ctx.pluginsPublic,
        manifestsPath: ctx.manifestsPath,
        ...(item.buildCommand ? { buildCommand: item.buildCommand } : {}),
      })
      return
    case "start-iframe":
      await startIframe(item, ctx.background)
      return
    case "gen": {
      const genArgs = ["gen", "--profile", item.profile]
      for (const f of ctx.pluginFiles) {
        genArgs.push("--plugin-file", f)
      }
      await runGen(genArgs)
      return
    }
    case "start-webshell":
      await runForeground(item.cmd, item.cwd)
      return
  }
}

async function startIframe(
  item: Extract<DevPlanItem, { kind: "start-iframe" }>,
  background: ReturnType<typeof Bun.spawn>[]
): Promise<void> {
  if (item.port != null && (await portOpen(item.port))) {
    console.log(`[dev] ${item.id} 已在 :${item.port}`)
    return
  }
  console.log(`[dev] 启动 ${item.id} → ${item.cmd.join(" ")}`)
  const proc = Bun.spawn([...item.cmd], {
    // from: 插件可能在别的 workspace（如 innate-fe-examples），
    // pnpm --filter 必须在插件目录里跑才能匹配到包
    cwd: item.cwd,
    stdin: "ignore",
    stdout: "inherit",
    stderr: "inherit",
    env: process.env,
  })
  background.push(proc)
  if (item.port == null) return
  for (let i = 0; i < 60; i++) {
    if (proc.exitCode != null) {
      throw new Error(`${item.id} 进程提前退出 (${proc.exitCode})`)
    }
    if (await portOpen(item.port)) {
      console.log(`[dev] ${item.id} ready :${item.port}`)
      return
    }
    await Bun.sleep(500)
  }
  throw new Error(`${item.id} 未能在 :${item.port} 就绪`)
}

async function runForeground(
  cmd: readonly string[],
  cwd: string
): Promise<void> {
  console.log(`[dev] $ ${cmd.join(" ")}`)
  const proc = Bun.spawn([...cmd], {
    cwd,
    stdout: "inherit",
    stderr: "inherit",
    env: process.env,
  })
  const code = await proc.exited
  if (code !== 0) throw new Error(`命令失败 (${code}): ${cmd.join(" ")}`)
}
