/**
 * `innate-fe-cli setup` — 一键式安装 / 环境准备。
 *
 *   innate-fe-cli setup [--yes] [--dry-run] [--registry <url>] [--token <tok>]
 *                        [--dir <dir>] [--skip-cli] [--skip-install] [--no-bun]
 *
 * 把「从头配一台机器」这件事收敛成一条命令，顺序固定、每步幂等：
 *
 *   1. node        —— 缺了给安装命令（装不了也不该硬来）
 *   2. pnpm        —— 按 package.json 的 packageManager 字段装对应版本
 *   3. bun         —— CLI bundle 的运行时（node 跑 bundle 也行，但源码直跑要它）
 *   4. innate-fe-cli —— 装到**系统**（全局），优先私有源、否则从本地基础仓源码装
 *   5. 私有源       —— 写 .npmrc 的 @innate 作用域行 + token 指引
 *   6. 依赖        —— 当前目录 pnpm install
 *   7. 收尾体检     —— 跑一遍 doctor，报告还差什么
 *
 * 全程幂等：已经装好且版本满足就直接跳过，不重复装、不重复写。
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { join, resolve } from "node:path"
import {
  compareVersions,
  defaultIo,
  execLogged,
  findWorkspaceRoot,
  NODE_MIN_VERSION,
  parseNpmrc,
  probeVersion,
  requiredPnpmVersion,
  whichCommand,
} from "../lib/env"
import {
  CLI_PACKAGE_NAME,
  DEFAULT_HOST,
  DEFAULT_PORT,
  INNATE_SCOPE,
  startServer,
} from "./registry"
import { resolveFeRoot } from "./install"
import { persistPnpmEnv, PNPM_ENV_VARS } from "../lib/pnpm-env"

/** 缺 git 时的安装指引（按平台）。 */
const GIT_INSTALL_HINT: Record<string, string> = {
  darwin: "brew install git",
  linux: "sudo apt-get install -y git",
  win32: "winget install Git.Git",
}

export interface SetupFlags {
  yes: boolean
  dryRun: boolean
  registry?: string
  token?: string
  dir?: string
  skipCli: boolean
  skipInstall: boolean
  bun: boolean
  /** 装完直接起项目（等价于随后跑 innate-fe-cli dev）。 */
  dev: boolean
  /** 把本机私有源（Verdaccio）也拉起来——私有源没起时装依赖会一直重试。 */
  withRegistry: boolean
}

export function parseSetupArgs(args: string[]): SetupFlags {
  const argv = args.filter((a) => a !== "setup")
  const flags: SetupFlags = {
    yes: false,
    dryRun: false,
    skipCli: false,
    skipInstall: false,
    bun: true,
    dev: false,
    withRegistry: false,
    registry: "http://127.0.0.1:4873",
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]!
    switch (a) {
      case "--yes":
      case "-y":
        flags.yes = true
        break
      case "--dry-run":
        flags.dryRun = true
        break
      case "--skip-cli":
        flags.skipCli = true
        break
      case "--skip-install":
        flags.skipInstall = true
        break
      case "--no-bun":
        flags.bun = false
        break
      case "--dev":
        flags.dev = true
        break
      case "--with-registry":
        flags.withRegistry = true
        break
      case "--registry":
      case "--url":
        flags.registry = argv[++i]?.replace(/\/+$/, "")
        break
      case "--token":
        flags.token = argv[++i]
        break
      case "--dir":
        flags.dir = argv[++i]
        break
      case "--help":
      case "-h":
        printSetupUsage()
        break
      default:
        if (!a.startsWith("--")) {
          console.error(`未知参数: ${a}`)
          printSetupUsage(2)
        }
    }
  }
  return flags
}

export function printSetupUsage(code = 0): never {
  console.log(`用法: innate-fe-cli setup [flags]

一键式安装：node → pnpm → bun → 全局 innate-fe-cli → 私有源 .npmrc →
依赖安装 → 收尾体检。每步幂等，已装好的直接跳过。

  --yes             不询问，直接执行
  --dry-run         只打印要做什么
  --registry <url>  私有源地址（默认本机 Verdaccio http://127.0.0.1:4873）
  --token <tok>     registry token（更推荐 export NPM_TOKEN=...，不进命令历史）
  --dir <dir>       项目目录（缺省当前目录）
  --skip-cli        不装 innate-fe-cli
  --skip-install    不跑 pnpm install
  --no-bun          不装 bun
  --with-registry   把本机私有源（Verdaccio）也拉起来
  --dev             装完直接起项目（等价于随后跑 innate-fe-cli dev）
  --help            本帮助`)
  process.exit(code)
}

/**
 * 装全局包（npm 优先；npm 不可用时退回 pnpm dlx 式的全局安装）。
 *
 * 带 `--force`：全局已有旧版同名命令时，npm 默认会因为「文件已存在」直接失败
 * （EEXIST）——而「升级 CLI」恰恰是最常见的场景，必须能覆盖掉旧的。
 */
function installGlobal(pkg: string, registry?: string): boolean {
  const args = ["install", "-g", pkg, "--force"]
  if (registry) args.push("--registry", registry)
  return execLogged("npm", args)
}

/**
 * 私有源 .npmrc：写 @innate 作用域行，token 走环境变量（不写进文件）。
 * 返回实际写入的路径。
 */
export function writeRegistryNpmrc(
  dir: string,
  url: string,
  scope: string = INNATE_SCOPE
): string {
  const path = join(dir, ".npmrc")
  mkdirSync(dir, { recursive: true })
  const existing = existsSync(path) ? readFileSync(path, "utf8") : ""
  const lines = existing.split(/\r?\n/).filter((l) => {
    const t = l.trim()
    if (!t || t.startsWith("#")) return true
    const eq = t.indexOf("=")
    if (eq <= 0) return true
    const key = t.slice(0, eq).trim()
    return key !== `${scope}:registry`
  })
  const block = [
    `# ${scope} 私有源（innate-fe-cli setup 写入）`,
    `${scope}:registry=${url}`,
    "",
  ]
  writeFileSync(
    path,
    `${[...lines, ...block].join("\n").replace(/\n+$/, "")}\n`
  )
  return path
}

export async function runSetup(args: string[]): Promise<void> {
  const flags = parseSetupArgs(args)
  const io = defaultIo()
  const projectDir = resolve(flags.dir ?? process.cwd())
  const workspaceRoot = findWorkspaceRoot(projectDir, io) ?? projectDir

  const pkgRaw = io.readFile(join(workspaceRoot, "package.json"))
  let pkg: Record<string, unknown> = {}
  if (pkgRaw) {
    try {
      pkg = JSON.parse(pkgRaw) as Record<string, unknown>
    } catch {
      pkg = {}
    }
  }
  const wantPnpm = requiredPnpmVersion(pkg)
  const platform = io.env.os ?? "linux"

  console.log("\n\x1b[1m一键式安装\x1b[0m（项目目录：%s）", workspaceRoot)
  if (flags.dryRun) console.log("\x1b[33m(dry-run：只打印，不执行)\x1b[0m")

  // ── 1. node ───────────────────────────────────────────────
  console.log("\n\x1b[1m[1/7] Node.js\x1b[0m")
  const node = probeVersion(io, "node")
  if (!node.ok) {
    console.error(
      "  ✗ 没找到 node。Node 是后面所有步骤的前提，这里装不了（需要管理员权限）。"
    )
    console.error("    → macOS: brew install node@22")
    console.error(
      "    → Linux: 见 https://nodejs.org/en/download/package-manager/"
    )
    process.exit(1)
  }
  if (compareVersions(node.version ?? "0", NODE_MIN_VERSION) < 0) {
    console.warn(
      `  ⚠ node ${node.version} < ${NODE_MIN_VERSION}（CI 基线），建议升级`
    )
  } else {
    console.log(`  ✔ node ${node.version}`)
  }

  // ── 2. pnpm ───────────────────────────────────────────────
  console.log("\n\x1b[1m[2/7] pnpm\x1b[0m")
  const pnpm = probeVersion(io, "pnpm")
  const pnpmOk =
    pnpm.ok &&
    (!wantPnpm || compareVersions(pnpm.version ?? "0", wantPnpm) >= 0)
  if (pnpmOk) {
    console.log(`  ✔ pnpm ${pnpm.version}`)
  } else if (!flags.dryRun) {
    const target = wantPnpm ?? "latest"
    console.log(`  安装 pnpm@${target} ...`)
    const ok = installGlobal(`pnpm@${target}`)
    if (ok && probeVersion(io, "pnpm").ok) {
      console.log(`  ✔ pnpm ${probeVersion(io, "pnpm").version}`)
    } else {
      console.error(
        "  ✗ pnpm 安装失败，手动执行：npm install -g pnpm@" + target
      )
    }
  } else {
    console.log(`  → npm install -g pnpm@${wantPnpm ?? "latest"}`)
  }

  // pnpm 的环境变量：全局 store + 装不上时不中断。
  // pnpm 11+ 不读项目 .npmrc 的这两项，只能走环境变量——不持久化的话，
  // 每个项目都会长出自己的 .pnpm-store（几百 MB × N）。
  if (flags.dryRun) {
    console.log(
      "  → 持久化 pnpm 环境变量到 shell rc（pnpm_config_store_dir / pnpm_config_pm_on_fail）"
    )
  } else {
    console.log("  持久化 pnpm 环境变量 ...")
    const envResult = persistPnpmEnv()
    for (const f of envResult.written) console.log(`  ✔ 已写入 ${f}`)
    for (const f of envResult.skipped)
      console.log(`  · ${f} 已含 pnpm 环境变量块，跳过`)
    for (const f of envResult.failed) {
      console.warn(
        `  ⚠ ${f} 写不了：请手动设置 ${Object.keys(PNPM_ENV_VARS).join(" / ")}`
      )
    }
    if (envResult.written.length > 0) {
      console.log("  （新开的终端自动生效；当前终端可 source 一下 rc 文件）")
    }
  }

  // ── 3. bun / git ───────────────────────────────────────────
  console.log("\n\x1b[1m[3/7] bun / git\x1b[0m")
  if (flags.bun) {
    const bun = probeVersion(io, "bun")
    if (bun.ok) {
      console.log(`  ✔ bun ${bun.version}`)
    } else if (!flags.dryRun) {
      console.log("  安装 bun ...")
      if (installGlobal("bun")) {
        const after = probeVersion(io, "bun")
        console.log(
          after.ok ? `  ✔ bun ${after.version}` : "  ✗ bun 装完仍不可用"
        )
      } else {
        console.error("  ✗ bun 安装失败（CLI 也可用 node 跑 bundle，不阻塞）")
      }
    } else {
      console.log("  → npm install -g bun")
    }
  }
  // git：收口（task:merge 开 PR / 合并）要用。装它要管理员权限，只给指引不硬来。
  const git = probeVersion(io, "git")
  if (git.ok) {
    console.log(`  ✔ git ${git.version}`)
  } else {
    console.warn("  ⚠ 没找到 git——收口（开 PR / 合并）需要它")
    console.warn(
      `    → ${GIT_INSTALL_HINT[platform] ?? GIT_INSTALL_HINT.linux}`
    )
  }

  // ── 4. innate-fe-cli 装到系统 ─────────────────────────────
  console.log("\n\x1b[1m[4/7] innate-fe-cli（全局）\x1b[0m")
  if (flags.skipCli) {
    console.log("  – 跳过（--skip-cli）")
  } else {
    // CLI 没有 --version 子命令（跑 --version 会打用法），用「在不在 PATH 里」判定
    const cliPath = whichCommand(io, "innate-fe-cli")
    if (cliPath) {
      console.log(`  ✔ innate-fe-cli（${cliPath}）`)
    } else if (flags.dryRun) {
      console.log(
        "  → npm install -g @innate/innate-fe-cli --registry <私有源>"
      )
      console.log(
        "  → （私有源装不上时）从本地基础仓 build 后 npm install -g <基础仓>/innate-fe-cli"
      )
    } else {
      const registry = flags.registry
      let installed = false
      if (registry) {
        console.log(`  从 ${registry} 装 ${CLI_PACKAGE_NAME} ...`)
        installed = installGlobal(CLI_PACKAGE_NAME, registry)
      }
      if (!installed) {
        // 私有源装不上 → 从本地基础仓源码装（先 build 出 bundle）
        try {
          const feRoot = resolveFeRoot(workspaceRoot).root
          const cliDir = join(feRoot, "innate-fe-cli")
          console.log(`  私有源不可用，改从本地基础仓装：${cliDir}`)
          execLogged("bun", ["run", "--cwd", cliDir, "build"])
          installed = installGlobal(cliDir)
        } catch (err) {
          console.error(
            `  ✗ 找不到本地基础仓：${err instanceof Error ? err.message : String(err)}`
          )
        }
      }
      const after = whichCommand(io, "innate-fe-cli")
      if (after) {
        console.log(`  ✔ innate-fe-cli（${after}）`)
      } else {
        console.error(
          "  ✗ innate-fe-cli 没能装到系统，后续命令请用 bun 跑仓内源码"
        )
      }
    }
  }

  // ── 5. 私有源 .npmrc ──────────────────────────────────────
  console.log("\n\x1b[1m[5/7] 私有源\x1b[0m")
  const registryUrl = flags.registry ?? "http://127.0.0.1:4873"
  const isLocalRegistry = /^https?:\/\/(127\.0\.0\.1|localhost):\d+$/.test(
    registryUrl
  )
  if (flags.withRegistry && isLocalRegistry) {
    if (flags.dryRun) {
      console.log("  → 拉起本机私有源（Verdaccio）")
    } else {
      console.log("  拉起本机私有源（Verdaccio）...")
      try {
        await startServer({
          port: DEFAULT_PORT,
          host: DEFAULT_HOST,
          dryRun: false,
        })
        console.log(`  ✔ 私有源就绪：${registryUrl}`)
      } catch (err) {
        console.warn(
          `  ⚠ 私有源没起来：${err instanceof Error ? err.message : String(err)}`
        )
      }
    }
  }
  const npmrcText = io.readFile(join(workspaceRoot, ".npmrc"))
  const npmrc = parseNpmrc(npmrcText)
  const currentRegistry = npmrc[`${INNATE_SCOPE}:registry`]
  if (currentRegistry === registryUrl) {
    console.log(`  ✔ .npmrc 已指向 ${registryUrl}`)
  } else if (flags.dryRun) {
    console.log(`  → 写 ${INNATE_SCOPE}:registry=${registryUrl} 到 .npmrc`)
  } else {
    const written = writeRegistryNpmrc(workspaceRoot, registryUrl)
    console.log(`  ✔ 已写入 ${written}`)
  }
  const token = flags.token ?? io.env.NPM_TOKEN ?? io.env.NODE_AUTH_TOKEN
  if (token) {
    console.log("  ✔ token 已从环境变量拿到（不写进 .npmrc）")
  } else {
    console.log(
      `  \x1b[33m⚠\x1b[0m 没有 token：发布 / 装私有包会 401 → export NPM_TOKEN=<token>`
    )
  }

  // ── 6. 依赖 ───────────────────────────────────────────────
  console.log("\n\x1b[1m[6/7] 依赖安装\x1b[0m")
  if (flags.skipInstall) {
    console.log("  – 跳过（--skip-install）")
  } else if (flags.dryRun) {
    console.log("  → pnpm install")
  } else {
    console.log("  pnpm install ...")
    const ok = execLogged("pnpm", ["install"], workspaceRoot)
    console.log(ok ? "  ✔ 依赖装完" : "  ✗ pnpm install 失败（见上方输出）")
  }

  // ── 7. 收尾体检 ───────────────────────────────────────────
  console.log("\n\x1b[1m[7/7] 收尾体检\x1b[0m")
  const { collectDoctorReport } = await import("./doctor")
  const report = await collectDoctorReport(workspaceRoot, io)
  for (const t of report.tools) {
    if (t.ok) continue
    console.log(
      `  ${t.required ? "✗" : "⚠"} ${t.label}${t.version ? ` ${t.version}` : ""}${
        t.detail ? ` — ${t.detail}` : ""
      }`
    )
    if (t.fix) console.log(`      → ${t.fix}`)
  }
  // ready 不只看工具链，私有源与 store 的 error 也要列出来，
  // 否则「还有问题没解决」下面是一片空白，不知道差在哪。
  if (report.registry && !report.registry.reachable) {
    console.log(
      `  ✗ 私有源不可达：${report.registry.url}（${report.registry.detail}）`
    )
  }
  for (const i of report.store) {
    console.log(`  ${i.severity === "error" ? "✗" : "⚠"} ${i.message}`)
    if (i.hint) console.log(`      → ${i.hint}`)
  }
  console.log(
    report.ready
      ? "\n\x1b[32m✔ 环境就绪。\x1b[0m下一步：innate-fe-cli dev --profile <name>"
      : "\n\x1b[33m⚠ 还有上面列的问题没解决。\x1b[0m跑 innate-fe-cli doctor 看全貌"
  )

  // ── 8. 可选：装完直接起 ─────────────────────────────────────
  if (flags.dev) {
    console.log("\n\x1b[1m[8/8] 启动\x1b[0m")
    if (flags.dryRun) {
      console.log("  → innate-fe-cli dev")
    } else {
      const { runDev } = await import("./dev")
      await runDev([])
    }
  }
}
