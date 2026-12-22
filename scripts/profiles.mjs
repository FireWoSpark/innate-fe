/**
 * profile 选择器：把「记住一长串 innate-fe-cli 命令」收敛成一个入口。
 *
 *   bun scripts/profiles.mjs                    # TUI：列出 profile → 选一个 → 选动作
 *   bun scripts/profiles.mjs examples-domains   # 直接 dev（gen + 起壳）
 *   bun scripts/profiles.mjs examples-all --dry-run
 *   bun scripts/profiles.mjs examples-iframes --prepare
 *   bun scripts/profiles.mjs --list             # 只列不跑
 *   bun scripts/profiles.mjs --reset            # 还原空壳（= gen --profile empty）
 *
 * 别名：`pnpm profiles <name>`（见根 package.json）。
 *
 * 本脚本只做「选包元信息展示 + 参数转发」，选包协议的校验与执行都在
 * innate-fe-cli（gen / dev / prepare 自会报错），这里不重复实现协议。
 *
 * 交互：TTY 下方向键 + 回车（raw mode）；非 TTY（管道 / CI）自动降级为
 * 编号菜单读一行，stdin 不可读时打印列表退出——绝不挂着等输入。
 *
 * 退出码：0 正常 / 取消；1 失败（子命令透传或源缺失）；2 用法错误。
 */
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import readline from "node:readline/promises"
import { fileURLToPath, pathToFileURL } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const CLI_ENTRY = path.join(ROOT, "innate-fe-cli", "src", "index.ts")
const REGISTRY_YAML = path.join(ROOT, "plugins.registry.yaml")

const ALL_PROFILE = "examples-all"

/** 解析仓根 registry（只要 profiles 元信息；协议校验交给 CLI）。 */
function loadRegistry() {
  if (!fs.existsSync(REGISTRY_YAML)) {
    console.error(`✗ 找不到 ${REGISTRY_YAML}`)
    process.exit(1)
  }
  let raw
  try {
    raw = Bun.YAML.parse(fs.readFileSync(REGISTRY_YAML, "utf8"))
  } catch (err) {
    console.error(`✗ plugins.registry.yaml 解析失败：${err?.message ?? err}`)
    process.exit(1)
  }
  if (!raw || typeof raw.profiles !== "object" || raw.profiles === null) {
    console.error("✗ plugins.registry.yaml 里没有 profiles 段")
    process.exit(1)
  }
  return raw
}

/**
 * profile 的 from 源是否缺失（相对仓根解析）。
 *
 * @param {object} profile plugins.registry.yaml 里的 profile 原始对象
 * @param {string[]} froms 所有 from 路径
 * @returns {string[]} 缺失的 from 列表
 */
export function missingFroms(profile, root = ROOT) {
  const entries = [
    ...(profile.domains ?? []),
    ...(profile.iframes ?? []),
  ].filter((e) => typeof e?.from === "string" && e.from !== "")
  return entries
    .map((e) => e.from)
    .filter((from) => !fs.existsSync(path.resolve(root, from)))
}

/**
 * profile 的一行摘要（--list 与 TUI 共用）。
 *
 * @returns {string} 如 `5 domain · 2 iframe —— a, b | x, y`
 */
export function summarizeProfile(profile) {
  const domains = (profile.domains ?? []).map((d) => d.id)
  const iframes = (profile.iframes ?? []).map((f) => f.id)
  const parts = []
  if (domains.length > 0) parts.push(`${domains.length} domain`)
  if (iframes.length > 0) parts.push(`${iframes.length} iframe`)
  if (parts.length === 0) parts.push("空壳")
  const detail = [domains.join(", "), iframes.join(", ")]
    .filter((s) => s !== "")
    .join(" | ")
  return `${parts.join(" · ")}${detail ? ` —— ${detail}` : ""}`
}

/**
 * 选项列表：yaml 声明顺序 + 内置 `all`。
 *
 * @returns {Array<{name: string, profile: object, builtin: boolean}>}
 */
export function buildProfileOptions(registry) {
  const options = Object.entries(registry.profiles).map(([name, profile]) => ({
    name,
    profile: profile ?? {},
    builtin: false,
  }))
  options.push({ name: ALL_PROFILE, profile: {}, builtin: true })
  return options
}

/**
 * 纯参数解析（不退出、不打印）。
 *
 * @returns {{help: boolean, list: boolean, reset: boolean, profile?: string,
 *            action?: "dev"|"dry-run"|"gen"|"prepare", errors: string[]}}
 */
export function parseCliArgs(argv) {
  const out = {
    help: false,
    list: false,
    reset: false,
    profile: undefined,
    action: undefined,
    errors: [],
  }
  const actionFlags = {
    "--dry-run": "dry-run",
    "--gen": "gen",
    "--prepare": "prepare",
    "--dev": "dev",
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "-h" || a === "--help") {
      out.help = true
    } else if (a === "--list") {
      out.list = true
    } else if (a === "--reset") {
      out.reset = true
    } else if (a in actionFlags) {
      if (out.action && out.action !== actionFlags[a]) {
        out.errors.push(
          `动作只能选一个：${out.action} 与 ${actionFlags[a]} 冲突`
        )
      }
      out.action = actionFlags[a]
    } else if (a.startsWith("-")) {
      out.errors.push(`未知参数：${a}`)
    } else if (out.profile === undefined) {
      out.profile = a
    } else {
      out.errors.push(`多余参数：${a}（profile 只能传一个）`)
    }
  }
  return out
}

function printHelp() {
  console.log(
    [
      "用法: bun scripts/profiles.mjs [profile] [--dry-run|--gen|--prepare|--dev] [选项]",
      "",
      "  无参数（TTY）   交互选择 profile 与动作",
      "  <profile>      直接 dev（gen + 起壳 :4020）",
      "  --dry-run      只打印 dev 计划，不跑",
      "  --gen          只生成接缝与打包面（domains/），不起壳",
      "  --prepare      构建并导入同源静态 iframe（public/plugins/<id>/）",
      "  --list         列出全部 profile（含内置 all）",
      "  --reset        还原空壳（= gen --profile empty）",
      "  -h, --help     本帮助",
      "",
      `例: bun scripts/profiles.mjs examples-domains`,
      `    bun scripts/profiles.mjs examples-all --dry-run`,
      `    pnpm profiles            # 同款 TUI`,
      "",
      "退出码：0 正常/取消；1 失败；2 用法错误",
    ].join("\n")
  )
}

function printList(registry) {
  const options = buildProfileOptions(registry)
  const width = Math.max(...options.map((o) => o.name.length), "profile".length)
  console.log(`profile${" ".repeat(width - 7)}  内容`)
  for (const o of options) {
    const name = o.name.padEnd(width)
    const summary = o.builtin
      ? "（内置）打包面全部 domain + 已知 iframe"
      : summarizeProfile(o.profile)
    const missing = o.builtin ? [] : missingFroms(o.profile)
    const warn = missing.length > 0 ? `  ⚠ 源缺失：${missing.join(", ")}` : ""
    console.log(`${name}  ${summary}${warn}`)
  }
  console.log(
    `\n本机启动：pnpm profiles            # 交互选择\n` +
      `          pnpm profiles <name>     # 直接跑`
  )
}

function runCli(args) {
  const result = spawnSync("bun", [CLI_ENTRY, ...args], {
    cwd: ROOT,
    stdio: "inherit",
  })
  if (result.error) {
    console.error(`✗ 启动失败：${result.error.message}`)
    return 1
  }
  return result.status ?? 1
}

function executeAction(profileName, action) {
  switch (action) {
    case "dev":
      return runCli(["dev", "--profile", profileName])
    case "dry-run":
      return runCli(["dev", "--profile", profileName, "--dry-run"])
    case "gen":
      return runCli(["gen", "--profile", profileName])
    case "prepare":
      return runCli(["prepare", "--profile", profileName])
    default:
      return 2
  }
}

/** TTY 下是否可用（Windows mintty 无 winpty 时 isTTY 为 false，走降级路径）。 */
function isInteractive() {
  return (
    Boolean(process.stdin.isTTY) &&
    Boolean(process.stdout.isTTY) &&
    !process.env.CI
  )
}

/**
 * 交互选择：options = [{ label, desc?, value, disabled? }]。
 * 返回选中的 value；取消返回 null。TTY 用方向键菜单，否则编号菜单。
 */
export async function pickOption(options, { title } = {}) {
  if (options.every((o) => o.disabled)) return null
  if (!isInteractive()) return linePick(options, title)

  let sel = Math.max(
    0,
    options.findIndex((o) => !o.disabled)
  )
  let acc = ""
  const frame = () => {
    const lines = [title ?? "请选择：", ""]
    options.forEach((o, i) => {
      const cursor = i === sel ? "❯" : " "
      const mark = o.disabled ? "✗" : i === sel ? "●" : "○"
      lines.push(
        ` ${cursor} ${mark} ${o.label}${o.desc ? ` —— ${o.desc}` : ""}`
      )
    })
    lines.push("", "  ↑/↓ 选择 · Enter 确认 · q/ESC 取消")
    return lines.join("\n")
  }
  process.stdout.write("\x1b[2J\x1b[H" + frame())

  return new Promise((resolve) => {
    /** 孤立 ESC 与方向键序列（\x1b[A / \x1b[B）前缀相同，靠小超时区分。 */
    let escTimer = null
    const cleanup = () => {
      if (escTimer) {
        clearTimeout(escTimer)
        escTimer = null
      }
      try {
        process.stdin.setRawMode(false)
      } catch {
        /* 已被关闭 */
      }
      process.stdin.pause()
      process.stdin.removeListener("data", onData)
      process.stdout.write("\x1b[2J\x1b[H")
    }
    const move = (delta) => {
      const n = options.length
      let next = sel
      for (let step = 0; step < n; step++) {
        next = (next + delta + n) % n
        if (!options[next].disabled) break
      }
      sel = next
      process.stdout.write("\x1b[2J\x1b[H" + frame())
    }
    const onData = (buf) => {
      acc += buf.toString()
      // ESC 序列可能分片到达：不完整就再等一小段（60ms 后视为孤立 ESC）
      if (acc.startsWith("\u001b") && acc.length < 3) {
        if (!escTimer) {
          escTimer = setTimeout(() => {
            escTimer = null
            const loneEsc = acc
            acc = ""
            if (loneEsc === "\u001b") {
              cleanup()
              resolve(null)
            }
          }, 60)
        }
        return
      }
      if (escTimer) {
        clearTimeout(escTimer)
        escTimer = null
      }
      const key = acc
      acc = ""
      if (key === "\u0003") {
        cleanup()
        process.exit(130)
      }
      if (key === "\r" || key === "\n") {
        cleanup()
        resolve(options[sel].value)
      } else if (key === "q" || key === "\u001b") {
        cleanup()
        resolve(null)
      } else if (key === "\u001b[A") {
        move(-1)
      } else if (key === "\u001b[B") {
        move(1)
      }
    }
    try {
      process.stdin.setRawMode(true)
    } catch {
      cleanup()
      resolve(linePick(options, title))
      return
    }
    process.stdin.resume()
    process.stdin.on("data", onData)
  })
}

/** 非 TTY 降级：编号菜单读一行。stdin 不可读（CI 管道）→ 返回 null 不挂起。 */
async function linePick(options, title) {
  if (process.env.CI === "true") {
    // CI / 管道环境绝不挂起等输入
    return null
  }
  const lines = [title ?? "请选择：", ""]
  options.forEach((o, i) => {
    lines.push(
      `  ${i + 1}. ${o.label}${o.desc ? ` —— ${o.desc}` : ""}${o.disabled ? "（不可用）" : ""}`
    )
  })
  lines.push("", "输入编号后回车（直接回车取消）：")
  console.log(lines.join("\n"))
  if (!process.stdin.readable) return null
  const rl = readline.createInterface({ input: process.stdin })
  const answer = await rl.question("编号> ")
  rl.close()
  const n = Number(answer.trim())
  if (!Number.isInteger(n) || n < 1 || n > options.length) return null
  const picked = options[n - 1]
  return picked.disabled ? null : picked.value
}

/** 选完 profile 后的动作菜单；有 iframe 才给 prepare 项。 */
async function pickAction(profileName, profile) {
  const hasIframes = (profile.iframes ?? []).length > 0
  const options = [
    { label: "dev", desc: "gen + 起壳 :4020", value: "dev" },
    { label: "dry-run", desc: "只打印 dev 计划", value: "dry-run" },
    { label: "gen", desc: "只生成接缝与打包面，不起壳", value: "gen" },
    ...(hasIframes
      ? [
          {
            label: "prepare",
            desc: "构建并导入同源静态 iframe",
            value: "prepare",
          },
        ]
      : []),
    { label: "取消", value: null },
  ]
  return pickOption(options, { title: `profile = ${profileName}，选动作：` })
}

async function main() {
  const args = parseCliArgs(process.argv.slice(2))
  if (args.errors.length > 0) {
    for (const e of args.errors) console.error(`✗ ${e}`)
    printHelp()
    process.exit(2)
  }
  if (args.help) {
    printHelp()
    process.exit(0)
  }

  const registry = loadRegistry()
  const options = buildProfileOptions(registry)
  const byName = new Map(options.map((o) => [o.name, o]))

  if (args.reset) {
    process.exit(executeAction("empty", "gen"))
  }
  if (args.list) {
    printList(registry)
    process.exit(0)
  }

  let profileName = args.profile
  let profile
  if (profileName !== undefined) {
    const hit = byName.get(profileName)
    if (!hit) {
      console.error(
        `✗ 未知 profile "${profileName}"（可用：${options.map((o) => o.name).join(", ")}）`
      )
      process.exit(2)
    }
    profile = hit.profile
  } else {
    if (!isInteractive()) {
      // 非交互且没点名：只列清单，不挂起等输入
      printList(registry)
      process.exit(0)
    }
    const picked = await pickOption(
      options.map((o) => ({
        label: o.name,
        desc: o.builtin
          ? "（内置）打包面全部 + 已知 iframe"
          : summarizeProfile(o.profile),
        value: o.name,
        disabled: !o.builtin && missingFroms(o.profile).length > 0,
      })),
      { title: "选 profile：" }
    )
    if (picked === null) {
      console.log("已取消")
      process.exit(0)
    }
    profileName = picked
    profile = byName.get(picked)?.profile ?? {}
  }

  const missing = profileName === ALL_PROFILE ? [] : missingFroms(profile)
  if (missing.length > 0) {
    console.error(
      `✗ profile "${profileName}" 的 from 源缺失：\n    ${missing.join("\n    ")}\n` +
        `  先跑 pnpm clone:reference（或把 examples 仓 junction 到仓根 innate-fe-examples/）`
    )
    process.exit(1)
  }

  const action = args.action ?? (await pickAction(profileName, profile))
  if (!action) {
    console.log("已取消")
    process.exit(0)
  }
  console.log(`▶ ${profileName} · ${action}`)
  process.exit(executeAction(profileName, action))
}

// 被 import 时（bun test 取纯函数）零副作用
const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (invokedDirectly) main()
