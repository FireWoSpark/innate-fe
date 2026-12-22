/**
 * 一次性初始化脚本（bun 跨平台，替代原 init.sh + init.ps1）。
 *
 * 用法：`bun scripts/init.ts`
 *
 * 做四件事：
 * 1. 检测 node / npm / pnpm / bun（pnpm 缺失时用 npm 装）
 * 2. 设置 pnpm 环境变量（store-dir / pm-on-fail；pnpm 11+ 出于安全不读项目
 *    .npmrc 的这两项，只能走环境变量）
 * 3. 持久化环境变量：Windows 用 `setx`（用户级永久），POSIX 写 shell rc 块
 * 4. `pnpm install`（失败再试 `--ignore-scripts`，原生模块编译问题兜底）
 */
import { spawnSync } from "node:child_process"
import { existsSync, appendFileSync, readFileSync } from "node:fs"
import os from "node:os"
import path from "node:path"

const IS_WIN = process.platform === "win32"
const ENV_BLOCK_MARK = "innate-fe-base pnpm env"
const ENV_VARS = {
  pnpm_config_store_dir: "~/.pnpm-store",
  pnpm_config_pm_on_fail: "ignore",
}

function info(msg) {
  console.log(`\x1b[36m[init]\x1b[0m ${msg}`)
}
function ok(msg) {
  console.log(`\x1b[32m  ✔\x1b[0m ${msg}`)
}
function warn(msg) {
  console.log(`\x1b[33m  ⚠\x1b[0m ${msg}`)
}
function err(msg) {
  console.error(`\x1b[31m  ✗\x1b[0m ${msg}`)
}
function step(n, total, msg) {
  console.log(`\n\x1b[1m[${n}/${total}] ${msg}\x1b[0m`)
}

/**
 * 运行命令（继承 stdio）。
 * Windows 上 npm 全局的 pnpm 是 .cmd shim（spawnSync 无法直接执行），
 * 所以先按可执行文件直接 spawn，失败再退到 `cmd.exe /c`（让 PATHEXT 生效）。
 */
function run(cmd, args, opts = {}) {
  let res = spawnSync(cmd, args, { stdio: "inherit", ...opts })
  if (res.error) {
    res = spawnSync("cmd.exe", ["/c", cmd, ...args], {
      stdio: "inherit",
      ...opts,
    })
  }
  return res.status === 0
}

/** 探测命令是否存在（不继承输出，只看能否执行成功）。 */
function has(cmd, args = ["--version"]) {
  let res = spawnSync(cmd, args, { stdio: "ignore" })
  if (res.error) {
    res = spawnSync("cmd.exe", ["/c", cmd, ...args], { stdio: "ignore" })
  }
  return res.status === 0
}

// ---------- 从 package.json 读取要求的 pnpm 版本 ----------
function requiredPnpm() {
  try {
    const pkg = JSON.parse(
      readFileSync(path.join(process.cwd(), "package.json"), "utf8")
    )
    const pm = pkg.packageManager || "pnpm@latest"
    return pm.split("@")[1] || "latest"
  } catch {
    return "latest"
  }
}

// ---------- 1. 检测 Node.js ----------
const TOTAL = 5
step(1, TOTAL, "检测 Node.js")
if (!has("node")) {
  err("未找到 node，请先安装 Node.js (>=20)")
  process.exit(1)
}
ok(`Node.js: ${spawnSync("node", ["--version"]).stdout?.toString().trim()}`)

// ---------- 2. 检测 npm ----------
step(2, TOTAL, "检测 npm")
if (!has("npm")) {
  err("未找到 npm，请重新安装 Node.js")
  process.exit(1)
}
ok("npm 可用")

// ---------- 3. 检测 / 安装 pnpm ----------
step(3, TOTAL, "检测 pnpm")
let pnpmOk = has("pnpm")
if (pnpmOk) {
  ok("pnpm 可用")
} else {
  const wanted = requiredPnpm()
  warn(`未找到可用的 pnpm，尝试通过 npm 安装 pnpm@${wanted} ...`)
  if (run("npm", ["install", "-g", `pnpm@${wanted}`])) {
    pnpmOk = has("pnpm")
    if (pnpmOk) ok("pnpm 已安装")
  }
}
if (!pnpmOk) {
  err(`无法安装或运行 pnpm，请手动运行: npm install -g pnpm@${requiredPnpm()}`)
  process.exit(1)
}

// ---------- 4. 设置并持久化 pnpm 环境变量 ----------
step(4, TOTAL, "配置并持久化 pnpm 环境变量")
for (const [k, v] of Object.entries(ENV_VARS)) {
  process.env[k] = v
  info(`设置 ${k}=${v}`)
}

if (IS_WIN) {
  // Windows：setx 写用户级永久变量（当前进程已手动设置，无需重开即生效）
  for (const [k, v] of Object.entries(ENV_VARS)) {
    const res = spawnSync("setx", [k, v], { stdio: "ignore" })
    if (res.status === 0) {
      ok(`setx ${k} 已写入用户环境变量`)
    } else {
      warn(`setx ${k} 失败——请在系统设置里手动添加用户环境变量`)
    }
  }
} else {
  // POSIX：写 shell rc 的标记块（幂等，已有块则跳过）
  const block = [
    "",
    `# --- ${ENV_BLOCK_MARK} (added by scripts/init.ts) ---`,
    ...Object.entries(ENV_VARS).map(([k, v]) => `export ${k}="${v}"`),
    `# --- end ${ENV_BLOCK_MARK} ---`,
    "",
  ].join("\n")

  const candidates = [
    "~/.zshrc",
    "~/.bashrc",
    "~/.bash_profile",
    "~/.profile",
  ].map((p) => p.replace("~", os.homedir()))
  const targets = candidates.filter((p) => existsSync(p))
  if (targets.length === 0) targets.push(path.join(os.homedir(), ".bashrc"))

  for (const file of targets) {
    const content = existsSync(file) ? readFileSync(file, "utf8") : ""
    if (content.includes(ENV_BLOCK_MARK)) {
      info(`${file} 已含 pnpm 环境变量块，跳过`)
      continue
    }
    appendFileSync(file, block)
    ok(`已写入 ${file}`)
  }
  warn("请重启终端或 source ~/.bashrc（或 ~/.zshrc）使环境变量生效")
}

// ---------- 5. 检测 bun + 安装依赖 ----------
step(5, TOTAL, "检测 bun 并安装依赖")
if (has("bun")) {
  ok(
    `bun: ${spawnSync(IS_WIN ? "bun.exe" : "bun", ["--version"])
      .stdout?.toString()
      .trim()}`
  )
} else {
  warn(
    "未找到 bun。innate-fe-cli 也可用 node 直接运行编译产物；如需安装见 https://bun.sh"
  )
}

info("运行 pnpm install ...")
if (run("pnpm", ["install", "--no-frozen-lockfile"])) {
  ok("依赖安装完成")
} else {
  warn("正常安装失败（可能是原生模块编译问题），尝试 --ignore-scripts ...")
  if (run("pnpm", ["install", "--no-frozen-lockfile", "--ignore-scripts"])) {
    ok("依赖安装完成（已跳过原生模块编译脚本）")
    warn("better-sqlite3 等原生模块可能需要手动 pnpm rebuild 才能使用")
  } else {
    err("依赖安装失败，请检查网络权限或手动运行 pnpm install")
    process.exit(1)
  }
}

console.log("\n\x1b[32m初始化完成！\x1b[0m")
console.log("\n常用命令：")
console.log("  pnpm run dev              # 空壳 (http://localhost:4020)")
console.log("  pnpm profiles             # profile 选择器 TUI（examples 组合）")
console.log("  pnpm docs:dev             # 文档站预览 (http://localhost:3000)")
