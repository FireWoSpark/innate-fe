/**
 * 一键编排：scan / build / import / assemble / all。
 * gen 的完整入口在 commands/gen.ts（`innate-fe-cli gen`）。
 * `all` 仍走这里的 cmdGen，保留 --dry-run。
 *
 * 环境侧的命令（doctor / setup / init / release）各自独立：
 * - doctor  只读体检
 * - setup   一键装环境（node → pnpm → bun → 全局 CLI → 私有源 → 依赖）
 * - init    脚手架一个支持 innate-fe 的新项目
 * - release 一键式发布（构建 → 校验 → 打包 → 部署入口）
 */
import { existsSync, readdirSync } from "node:fs"
import { relative } from "node:path"
import { applyProfile, isAllProfile } from "../lib/packaging"
import {
  catalogIframePlugins,
  scanRepoIframePlugins,
  selectIframeRuntimeForProfile,
} from "../lib/catalog"
import {
  checkGenerated,
  expectedDomainIdsForCheck,
  packedIdsForProfile,
  scanDomains,
  writeGenerated,
} from "../lib/registry"
import { importStaticPlugin, removeStaticPlugin } from "../lib/import-static"
import { runPrepare } from "./prepare"
import { runDev } from "./dev"
import {
  buildStep as step,
  cmdAssemble,
  cmdBuild,
  cmdPreview,
  currentProfile,
  readStaticManifests,
  type BuildFlags,
} from "./build-steps"
import { runDoctor } from "./doctor"
import { runSetup } from "./setup"
import { runScaffold } from "./scaffold"
import { runRelease } from "./release"
import { getRepoRoot } from "../root"

interface CliFlags extends BuildFlags {
  from?: string
  name?: string
  trustSource: boolean
  buildCommand?: string
  remove: boolean
  refresh: boolean
  check: boolean
}

function parseFlags(args: string[]): {
  sub: string
  positional: string[]
  flags: CliFlags
} {
  const flags: CliFlags = {
    dryRun: false,
    continueOnError: false,
    withStandalone: false,
    bundleDomains: false,
    trustSource: false,
    remove: false,
    refresh: false,
    check: false,
  }
  const positional: string[] = []
  let sub = ""
  for (let i = 0; i < args.length; i++) {
    const a = args[i]!
    switch (a) {
      case "--dry-run":
        flags.dryRun = true
        break
      case "--continue-on-error":
        flags.continueOnError = true
        break
      case "--with-standalone":
        flags.withStandalone = true
        break
      case "--bundle-domains":
        flags.bundleDomains = true
        break
      case "--trust-source":
        flags.trustSource = true
        break
      case "--remove":
        flags.remove = true
        break
      case "--refresh":
        flags.refresh = true
        break
      case "--check":
        flags.check = true
        break
      case "--profile":
        flags.profile = args[++i]
        break
      case "--from":
        flags.from = args[++i]
        break
      case "--name":
        flags.name = args[++i]
        break
      case "--build-command":
        flags.buildCommand = args[++i]
        break
      default:
        if (!sub && !a.startsWith("--")) sub = a
        else if (!a.startsWith("--")) positional.push(a)
    }
  }
  return { sub, positional, flags }
}

function cmdScan(flags: CliFlags): void {
  const { profileName, profile, p } = currentProfile(flags)
  const domains = scanDomains(p.domains)
  console.log(`profile=${profileName}`)
  if (isAllProfile(profileName)) {
    console.log(
      "all: 扫描 domains/ 全部合法包 + apps iframe ∪ static（忽略 yaml 选单）"
    )
  }
  console.log(
    `yaml domains: ${profile.domains.map((d) => d.id).join(", ") || "(无)"}`
  )
  console.log(
    `yaml iframes: ${profile.iframes.map((f) => f.id).join(", ") || "(无)"}`
  )
  console.log(`打包面 domain（${domains.length}）：`)
  for (const d of domains) {
    console.log(
      `  - ${d.id} (${d.packageName}, styles=${d.hasStyles}, order=${d.pluginOrder})`
    )
  }
  const pluginsDir = p.pluginsPublic
  const staticPlugins = existsSync(pluginsDir)
    ? readdirSync(pluginsDir, { withFileTypes: true })
        .filter((e) => e.isDirectory() && !e.name.startsWith("."))
        .map((e) => e.name)
    : []
  console.log(
    `静态插件（public/plugins/，${staticPlugins.length}）：${staticPlugins.join(", ") || "(无)"}`
  )
  const manifests = readStaticManifests()
  console.log(
    `已登记静态 iframe（${manifests.length}）：${manifests.map((m) => m.id).join(", ") || "(无)"}`
  )
  const iframeIds = catalogIframePlugins(scanRepoIframePlugins()).map(
    (p) => p.manifest.id
  )
  console.log(
    `iframe plugin.json（${iframeIds.length}）：${iframeIds.join(", ") || "(无)"}`
  )
}

function cmdGen(flags: CliFlags): void {
  const repoRoot = getRepoRoot()
  const { packaging, profileName, profile, p } = currentProfile(flags)

  if (!flags.check) {
    step(
      `gen: 应用 profile ${profileName}（copy/empty）`,
      () => {
        const applied = applyProfile(
          packaging,
          profileName,
          p.domains,
          repoRoot,
          {
            refresh: flags.refresh,
          }
        )
        for (const a of applied.actions) {
          console.log(`  ${a.id}: ${a.action}`)
        }
        for (const id of applied.removed) console.log(`  移除 ${id}`)
        for (const s of applied.skippedRemoves) {
          console.warn(`  未删除 ${s.id}: ${s.reason}`)
        }
      },
      flags
    )
  }

  if (!flags.check) {
    step(
      "gen: 生成 modules / styles / site-features / plugins.gen.ts",
      () => {
        const domains = scanDomains(p.domains)
        const catalog = scanRepoIframePlugins()
        const catalogIframeIds = catalogIframePlugins(catalog).map(
          (c) => c.manifest.id
        )
        const iframePlugins = selectIframeRuntimeForProfile(
          profileName,
          profile.iframes,
          catalog,
          isAllProfile(profileName)
        )
        const packedIds = packedIdsForProfile(
          profileName,
          profile,
          domains,
          catalogIframeIds,
          p.pluginsOut
        )
        const written = writeGenerated(
          domains,
          packedIds,
          p.genOut,
          iframePlugins
        )
        for (const w of written) console.log(`  写入 ${relative(repoRoot, w)}`)
      },
      flags
    )
  }

  step(
    "gen: --check 校验",
    () => {
      const domains = scanDomains(p.domains)
      const catalog = scanRepoIframePlugins()
      const catalogIframeIds = catalogIframePlugins(catalog).map(
        (c) => c.manifest.id
      )
      const iframePlugins = selectIframeRuntimeForProfile(
        profileName,
        profile.iframes,
        catalog,
        isAllProfile(profileName)
      )
      const packedIds = packedIdsForProfile(
        profileName,
        profile,
        domains,
        catalogIframeIds,
        p.pluginsOut
      )
      const result = checkGenerated(
        domains,
        packedIds,
        p.genOut,
        expectedDomainIdsForCheck(profileName, profile, domains),
        iframePlugins
      )
      const problems = [
        ...result.mismatches.map((m) => `生成文件不一致: ${m}`),
        ...result.yamlExtras.map((id) => `yaml 有、打包面无: ${id}`),
        ...result.diskExtras.map((id) => `打包面有、yaml 无: ${id}`),
      ]
      if (problems.length > 0) throw new Error(problems.join("; "))
      console.log("  check 通过")
    },
    flags
  )
}

export function printCliUsage(code = 0): never {
  console.log(`用法: innate-fe-cli <scan|gen|dev|prepare|verify-flags|verify-store|build|preview|import|assemble|all|pages|shadcn|registry|install|fe-root|doctor|setup|init|release> [flags]

  gen [--profile empty|admin|iframe-apps|apps|e2e|all] [--refresh] [--check] [--watch] [--skip-apply] [--plugin-file <path>]...
  dev [--profile empty|admin|iframe-apps|apps|e2e|all] [--plugin-file <path>]... [--dry-run] [--skip-store-check]
  prepare [--profile <name>] [--id <iframe-id>]... [--force] [--dry-run]
  verify-flags [--profile empty|admin|iframe-apps|apps|e2e|all]
  verify-store                     pnpm 全局 store 校验（store 位置 / 项目内 .pnpm-store / store-dir 配置 / 外来锁文件 / 硬链接抽样）；dev 启动时自动跑，--skip-store-check 跳过
  build [--profile <name>] [--with-standalone]
  preview [--profile <name>]
  import <id> --from <dir|git-url> [--name x] [--trust-source] [--build-command cmd]
  import --remove --from <id>
  assemble [--profile <name>] [--bundle-domains]
  all [--profile <name>] [--with-standalone] [--dry-run]
  pages pack|deploy [--dir <vault>] [--shell zip] [--out dir]
  shadcn diff|update|add [--dry-run] [--overwrite]
  registry setup|start|stop|status|publish|migrate|init [--url <url>] [--token <tok>] [--bump patch] [--only a,b]
  install [--dev] [--no-publish] [--bump patch] [--only a,b] [--url <url>] [--dir <dir>]
                                消费方一键接入私有源：发布 @innate/* → 写 .npmrc → 改 workspace: → pnpm install
                                基础仓定位: --root > 环境变量 INNATE_FE_ROOT > 当前目录 > .innate-fe-cli.json > 自动发现
  fe-root show|set <dir>|unset                  基础仓指针（全局 ~/.innate-fe-cli.json 的 feRoot）
  doctor [--json] [--fix] [--dir <dir>]         环境体检：工具链 / 私有源 / 工作区 / pnpm store 四层，只读
  setup [--yes] [--dry-run] [--registry <url>] [--token <tok>] [--dir <dir>] [--skip-cli] [--skip-install] [--no-bun]
                                一键式安装：node → pnpm → bun → 全局 innate-fe-cli → 私有源 .npmrc → 依赖 → 收尾体检
  init <dir> [--name <name>] [--template iframe|domain] [--registry <url>] [--port <n>] [--no-install] [--force]
                                脚手架一个支持 innate-fe 的新项目（装完就能 build，也能直接被壳挂上）
  release [--profile <name>] [--to pages|static|none] [--skip-prepare] [--dry-run]
                                一键式发布：构建 → 校验产物 → 打包 → 打印部署入口

通用: --root <dir>  --dry-run  --continue-on-error
壳目录由 plugins.registry.yaml 的 shell / profile.shell 决定（缺省 shells/webshell）`)
  process.exit(code)
}

export async function runCli(args: string[]): Promise<void> {
  const { sub, positional, flags } = parseFlags(args)
  if (!sub || sub === "--help" || sub === "-h") {
    printCliUsage(sub ? 0 : 2)
  }

  const repoRoot = getRepoRoot()

  switch (sub) {
    case "scan":
      cmdScan(flags)
      break
    case "dev":
      await runDev(args)
      break
    case "doctor":
      await runDoctor(args)
      break
    case "setup":
      await runSetup(args)
      break
    case "init":
      await runScaffold(args)
      break
    case "release":
      await runRelease(args)
      break
    case "gen":
      cmdGen(flags)
      break
    case "build":
      cmdBuild(flags)
      break
    case "preview":
      cmdPreview(flags)
      break
    case "import": {
      const id = flags.remove ? flags.from : positional[0]
      if (!id || (!flags.remove && !flags.from)) {
        console.error(
          "用法: import <id> --from <dir|git-url> [--name x] [--trust-source] [--build-command cmd] | import --remove --from <id>"
        )
        process.exit(2)
      }
      step(
        `import: ${flags.remove ? `移除 ${id}` : `导入 ${id}`}`,
        () => {},
        flags
      )
      if (flags.dryRun) {
        console.log(
          `  (dry-run) ${flags.remove ? "removeStaticPlugin" : "importStaticPlugin"} ${id} from=${flags.from}`
        )
      } else if (flags.remove) {
        const removed = removeStaticPlugin(id)
        console.log(removed ? `  已移除 ${id}` : `  ${id} 不存在（无操作）`)
      } else {
        try {
          const dir = await importStaticPlugin({
            id,
            from: flags.from!,
            name: flags.name,
            trustSource: flags.trustSource,
            buildCommand: flags.buildCommand,
          })
          console.log(`  已导入 ${relative(repoRoot, dir)}`)
        } catch (err) {
          console.error(
            `  ✗ import 失败: ${err instanceof Error ? err.message : String(err)}`
          )
          process.exit(1)
        }
      }
      break
    }
    case "assemble":
      cmdAssemble(flags)
      break
    case "all": {
      const { profileName, p } = currentProfile(flags)
      console.log(
        `# innate-fe-cli all profile=${profileName}（domains=${scanDomains(p.domains).length}）`
      )
      cmdScan(flags)
      cmdGen(flags)
      const prepareArgs = ["--profile", profileName]
      if (flags.dryRun) prepareArgs.push("--dry-run")
      await runPrepare(prepareArgs)
      cmdBuild(flags)
      if (flags.withStandalone) flags.bundleDomains = true
      cmdAssemble(flags)
      console.log(`\n✔ 完成：${relative(repoRoot, p.deploy)}`)
      console.log(
        "  一个端口预览：innate-fe-cli preview  →  http://localhost:4173"
      )
      break
    }
    default:
      console.error(`未知子命令: ${sub}`)
      process.exit(2)
  }
}
