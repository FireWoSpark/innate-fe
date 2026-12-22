/**
 * `innate-fe-cli release` — 一键式发布。
 *
 *   innate-fe-cli release [--profile <name>] [--to pages|static|none]
 *                          [--skip-prepare] [--dry-run]
 *
 * 把「构建 → 校验 → 打包 → 给出部署入口」串成一条命令，两种项目形态都吃：
 *
 * - **宿主仓**（有 plugins.registry.yaml）：gen 接缝 → prepare 静态插件 →
 *   build 壳 → assemble 出 deploy/ → 可选 pages pack 打成 Pages artifact
 * - **消费方**（只有 package.json）：pnpm build → 校验产物 → 给出部署指引
 *
 * 不做「推上去」这种有副作用的动作：产物落在磁盘上，最后一步只打印
 * 该怎么发（GitHub Actions artifact / 静态托管 / 容器）。
 */
import { existsSync, readFileSync } from "node:fs"
import { join, relative, resolve } from "node:path"
import { execLogged } from "../lib/env"
import { getRepoRoot, paths } from "../root"
import { runPrepare } from "./prepare"
import { cmdAssemble, cmdBuild } from "./build-steps"
import {
  isAllProfile,
  loadPackagingRegistry,
  shellRelForProfile,
} from "../lib/packaging"
import { resolveProfileName } from "../lib/registry"

export interface ReleaseFlags {
  profile?: string
  /** 项目目录（缺省当前目录）。 */
  dir?: string
  /** 发布目标：pages（打包成 Pages artifact）/ static（只出产物）/ none（只构建）。 */
  to: "pages" | "static" | "none"
  skipPrepare: boolean
  dryRun: boolean
}

export function parseReleaseArgs(args: string[]): ReleaseFlags {
  const flags: ReleaseFlags = {
    to: "static",
    skipPrepare: false,
    dryRun: false,
  }
  const argv = args.filter((a) => a !== "release")
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    switch (a) {
      case "--profile":
        flags.profile = argv[++i]
        break
      case "--dir":
        flags.dir = argv[++i]
        break
      case "--to":
        flags.to = (argv[++i] ?? "static") as ReleaseFlags["to"]
        if (!["pages", "static", "none"].includes(flags.to)) {
          console.error("--to 只支持 pages | static | none")
          process.exit(2)
        }
        break
      case "--skip-prepare":
        flags.skipPrepare = true
        break
      case "--dry-run":
        flags.dryRun = true
        break
      case "--help":
      case "-h":
        printReleaseUsage()
        break
      default:
        if (!a.startsWith("--")) {
          console.error(`未知参数: ${a}`)
          printReleaseUsage(2)
        }
    }
  }
  return flags
}

export function printReleaseUsage(code = 0): never {
  console.log(`用法: innate-fe-cli release [flags]

一键式发布：构建 → 校验产物 → 打包 → 打印部署入口。
宿主仓（有 plugins.registry.yaml）与消费方（有 package.json）都支持。

  --profile <name>   宿主仓要打哪个 profile（缺省用 defaultProfile）
  --dir <dir>        项目目录（缺省当前目录）
  --to pages|static|none   发布目标（缺省 static：只出产物）
  --skip-prepare     跳过静态插件的构建与导入
  --dry-run          只打印步骤
  --help             本帮助`)
  process.exit(code)
}

/** 产物是否齐：静态托管至少要有一个根 index.html。 */
export function checkArtifact(dir: string): {
  ok: boolean
  detail: string
} {
  if (!existsSync(dir)) return { ok: false, detail: `产物目录不存在：${dir}` }
  const index = join(dir, "index.html")
  if (!existsSync(index)) {
    return { ok: false, detail: `产物根缺 index.html：${dir}` }
  }
  const size = readFileSync(index, "utf8").length
  return { ok: true, detail: `index.html ${size} 字节` }
}

function step(title: string, fn: () => boolean, dryRun: boolean): boolean {
  console.log(`\n▶ ${title}${dryRun ? " (dry-run)" : ""}`)
  if (dryRun) return true
  const ok = fn()
  console.log(ok ? `  ✔ ${title}` : `  ✗ ${title} 失败`)
  return ok
}

export async function runRelease(args: string[]): Promise<void> {
  const flags = parseReleaseArgs(args)
  const dir = resolve(flags.dir ?? process.cwd())
  // 宿主仓 / 消费方按**当前目录**判：不能看祖先，也不能看 CLI 自己所在的基础仓——
  // 否则在任意目录跑 release 都会被当成宿主仓。
  const isHost = existsSync(join(dir, "plugins.registry.yaml"))

  console.log(
    `\n\x1b[1m一键式发布\x1b[0m（${isHost ? "宿主仓" : "消费方项目"} · ${dir}）`
  )

  if (isHost) {
    const repoRoot = getRepoRoot()
    const packaging = loadPackagingRegistry(paths().yaml)
    const profileName = resolveProfileName(packaging, flags.profile)
    const p = paths(repoRoot, shellRelForProfile(packaging, profileName))
    console.log(`profile=${profileName}`)

    if (!flags.skipPrepare) {
      const prepareArgs = ["--profile", profileName]
      if (flags.dryRun) prepareArgs.push("--dry-run")
      console.log("\n▶ 静态插件：构建 + 导入")
      try {
        await runPrepare(prepareArgs)
      } catch (err) {
        // 某个插件构建失败不该让整条发布停摆——先带着已有产物往下走。
        console.warn(
          `  ⚠ 静态插件准备有失败：${err instanceof Error ? err.message : String(err)}`
        )
        console.warn(
          "    → 继续用已有产物发布；要修就单独跑 innate-fe-cli prepare"
        )
      }
    }

    // build / assemble 与 `innate-fe-cli build|assemble` 同一套实现，
    // 不复制一份，免得两边行为漂移。
    const buildFlags = {
      dryRun: flags.dryRun,
      continueOnError: false,
      withStandalone: false,
      bundleDomains: false,
      profile: profileName,
    }
    cmdBuild(buildFlags)
    cmdAssemble(buildFlags)

    if (!flags.dryRun) {
      const artifact = checkArtifact(join(p.deploy, "index.html"))
      console.log(
        artifact.ok
          ? `  ✔ deploy/ 产物就绪（${artifact.detail}）`
          : `  ✗ ${artifact.detail}`
      )
    }

    if (flags.to === "pages") {
      console.log(
        "\n▶ 打包 Pages artifact\n  把 deploy/ 作为 artifact 上传（见 .github/workflows/deploy-pages.yml）"
      )
    }
    console.log(`\n✔ 发布准备完成：${relative(repoRoot, p.deploy)}`)
    if (!isAllProfile(profileName)) {
      console.log(`  profile=${profileName}（不是 all，产物只含选中的插件）`)
    }
    return
  }

  // ── 消费方项目 ─────────────────────────────────────────────
  const pkgRaw = readFileSync(join(dir, "package.json"), "utf8")
  let hasBuild = false
  try {
    const pkg = JSON.parse(pkgRaw) as { scripts?: Record<string, string> }
    hasBuild = Boolean(pkg.scripts?.build)
  } catch {
    // 读不动就当没有 build 脚本
  }
  if (!hasBuild) {
    console.error("✗ package.json 里没有 build 脚本，不知道怎么构建")
    process.exit(1)
  }

  const buildOk = step(
    "pnpm build",
    () => execLogged("pnpm", ["build"], dir),
    flags.dryRun
  )
  if (!buildOk) process.exit(1)
  if (flags.dryRun) {
    console.log("\n✔ (dry-run) 构建与校验步骤如上；去掉 --dry-run 就会真的构建")
    return
  }

  const outDir = ["out", "dist", "build"].find((d) =>
    existsSync(join(dir, d, "index.html"))
  )
  if (!outDir) {
    console.error("✗ 没找到产物（out/ dist/ build/ 里都没有 index.html）")
    process.exit(1)
  }
  const artifact = checkArtifact(join(dir, outDir))
  console.log(
    artifact.ok
      ? `  ✔ 产物就绪：${outDir}/（${artifact.detail}）`
      : `  ✗ ${artifact.detail}`
  )
  console.log(`\n✔ 构建完成：${relative(dir, join(dir, outDir))}`)
  console.log("  静态托管：把该目录整份传到静态服务器 / Pages")
  console.log("  容器：     Dockerfile 里 COPY 该目录 + 配一个静态服务器")
}
