/**
 * 参考 registry 克隆：按 plugins.registry.yaml 顶层 references 段，
 * 把参考仓（examples 等）幂等地克隆到目标目录。
 *
 * references 只是指针，不参与选包（协议解析器静默忽略未知顶层键）。
 * 克隆目录已 gitignore，不入库；全新检出要先跑本脚本才能用到
 * orders 这类源在参考仓里的 profile。
 *
 * 用法：
 *   bun scripts/clone-reference.mjs              # 缺失/空目录 → 克隆；匹配检出 → 跳过
 *   bun scripts/clone-reference.mjs --update     # 匹配检出 → 拉最新（脏树拒绝）
 *   bun scripts/clone-reference.mjs --check      # 只验存在，缺失 exit 1
 *   bun scripts/clone-reference.mjs --root <dir> # 覆盖仓根（测试用）
 *   bun scripts/clone-reference.mjs -h|--help    # 帮助
 *
 * 退出码：0 = 全部就位/跳过；1 = 克隆失败 / yaml 非法 / foreign / 脏树 / --check 缺失；
 *         2 = 未知 flag。
 */
import { spawnSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

/** 仓库根 = 脚本所在目录的上一级（与 ci-check.mjs / check-seam.mjs 同法）。 */
const DEFAULT_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
)

/**
 * 是否是「平台无关」的绝对路径（含 Windows 盘符 / UNC 形态）。
 *
 * 在 Linux CI 上 `path.isAbsolute("C:\\abs")` 是 false，但那仍是非法的目标路径，
 * 所以两种形态都按绝对路径拒掉。
 *
 * @param {string} p
 * @returns {boolean}
 */
function isAnyAbsolute(p) {
  return (
    path.isAbsolute(p) ||
    /^[A-Za-z]:[\\/]/.test(p) ||
    p.startsWith("\\\\") ||
    p.startsWith("//")
  )
}

/**
 * 解析 references 段，返回条目数组。
 *
 * 每条：{ key, repo, path, ref, depth }——path 缺省 = 键名、ref 缺省 "main"、
 * depth 缺省 1。非法形态一律 throw（中文报错），调用方负责转成 exit 1。
 *
 * @param {unknown} raw 顶层 references 键的原始值
 * @returns {Array<{key: string, repo: string, path: string, ref: string, depth: number}>}
 */
export function parseReferences(raw) {
  if (raw == null) return []
  if (typeof raw !== "object" || Array.isArray(raw)) {
    throw new Error("references 段必须是对象（键名 → 条目）")
  }
  const out = []
  for (const [key, value] of Object.entries(raw)) {
    if (key.trim() === "") {
      throw new Error("references 的键名不能为空")
    }
    if (value == null || typeof value !== "object" || Array.isArray(value)) {
      throw new Error(`references.${key} 必须是对象`)
    }
    const repo = value.repo
    if (typeof repo !== "string" || repo.trim() === "") {
      throw new Error(`references.${key}.repo 必填且不能为空字符串`)
    }
    let destPath = key
    if (value.path !== undefined) {
      if (typeof value.path !== "string") {
        throw new Error(`references.${key}.path 必须是字符串`)
      }
      if (value.path.trim() === "") {
        throw new Error(`references.${key}.path 不能为空字符串`)
      }
      if (isAnyAbsolute(value.path)) {
        throw new Error(
          `references.${key}.path 必须是相对仓根的路径：${value.path}`
        )
      }
      destPath = value.path
    }
    let ref = "main"
    if (value.ref !== undefined) {
      if (typeof value.ref !== "string" || value.ref.trim() === "") {
        throw new Error(`references.${key}.ref 必须是非空字符串`)
      }
      ref = value.ref
    }
    let depth = 1
    if (value.depth !== undefined) {
      if (
        typeof value.depth !== "number" ||
        !Number.isInteger(value.depth) ||
        value.depth < 0
      ) {
        throw new Error(`references.${key}.depth 必须是非负整数`)
      }
      depth = value.depth
    }
    out.push({ key, repo, path: destPath, ref, depth })
  }
  return out
}

/**
 * 目标绝对路径（反斜杠归一成正斜杠）。
 *
 * 逃逸检测：相对仓根跑出去（.. 开头）或根本不是仓根内的相对路径 → throw。
 *
 * @param {string} root 仓根绝对路径
 * @param {{key: string, path?: string}} entry
 * @returns {string} 目标绝对路径（/ 分隔）
 */
export function resolveDest(root, entry) {
  const rel = entry.path ?? entry.key
  if (isAnyAbsolute(rel)) {
    throw new Error(`目标目录逃逸出仓根：${rel}`)
  }
  const dest = path.resolve(root, rel)
  const relative = path.relative(root, dest)
  if (
    relative === "" ||
    relative.startsWith("..") ||
    path.isAbsolute(relative)
  ) {
    throw new Error(`目标目录逃逸出仓根：${rel}`)
  }
  return dest.replace(/\\/g, "/")
}

/**
 * 两个 remote URL 是否指向同一仓：尾部 .git 后缀与尾部斜杠视为等价。
 *
 * @param {string} a
 * @param {string} b
 * @returns {boolean}
 */
export function remoteMatches(a, b) {
  const norm = (u) =>
    String(u)
      .trim()
      .replace(/\/+$/, "")
      .replace(/\.git$/, "")
  const na = norm(a)
  const nb = norm(b)
  return na !== "" && na === nb
}

/**
 * 目标目录现状。
 *
 * - absent：不存在
 * - empty：存在且是空目录（允许 rm 后重克隆）
 * - git：存在且含 .git，origin 与配置 repo 匹配
 * - foreign：存在但非空无 .git，或有 .git 但 origin 不匹配
 *   （运行时对 foreign 报错退出，绝不 rm 用户内容）
 *
 * @param {string} dest 目标绝对路径
 * @param {string} repo 配置的 git URL
 * @returns {"absent" | "empty" | "git" | "foreign"}
 */
export function classifyTarget(dest, repo) {
  let stat
  try {
    stat = fs.statSync(dest)
  } catch {
    return "absent"
  }
  if (!stat.isDirectory()) return "foreign"
  const hasGit = fs.existsSync(path.join(dest, ".git"))
  if (!hasGit) {
    return fs.readdirSync(dest).length === 0 ? "empty" : "foreign"
  }
  // 读 config 里的原始 URL，不用 `remote get-url`——后者会应用全局
  // insteadOf 改写（本机 git 走 SSH over 443 的绕行改写），而我们要比对
  // 的是「当初配置进 origin 的是什么」，不是传输层的最终地址。
  const res = spawnSync(
    "git",
    ["-C", dest, "config", "--get", "remote.origin.url"],
    {
      encoding: "utf8",
    }
  )
  if (res.error || res.status !== 0) return "foreign"
  return remoteMatches(res.stdout.trim(), repo) ? "git" : "foreign"
}

/**
 * git 检出工作树是否脏（有未提交改动）。
 *
 * 查不动时按脏处理（保守：拒绝 --update 总比冲掉改动好）。
 *
 * @param {string} dest
 * @returns {boolean}
 */
export function isDirty(dest) {
  const res = spawnSync("git", ["-C", dest, "status", "--porcelain"], {
    encoding: "utf8",
  })
  if (res.error || res.status !== 0) return true
  return (res.stdout ?? "").trim().length > 0
}

/**
 * 每条该做什么（纯函数，供 bun test 覆盖）。
 *
 * - default：absent/empty → clone、git → skip、foreign → error
 * - update：git → update（脏树 → error）、absent/empty → clone、foreign → error
 * - check：absent/empty → missing、git → ok、foreign → error
 *
 * @param {Array<{key: string, state: string, dirty?: boolean}>} states
 * @param {"default" | "update" | "check"} mode
 * @returns {Array<{key: string, state: string, action: string}>}
 */
export function planActions(states, mode) {
  if (mode !== "default" && mode !== "update" && mode !== "check") {
    throw new Error(`未知模式：${mode}`)
  }
  return states.map((s) => {
    let action
    if (mode === "check") {
      if (s.state === "git") action = "ok"
      else if (s.state === "absent" || s.state === "empty") action = "missing"
      else action = "error"
    } else if (mode === "update") {
      if (s.state === "git") action = s.dirty ? "error" : "update"
      else if (s.state === "absent" || s.state === "empty") action = "clone"
      else action = "error"
    } else {
      if (s.state === "absent" || s.state === "empty") action = "clone"
      else if (s.state === "git") action = "skip"
      else action = "error"
    }
    return { key: s.key, state: s.state, action }
  })
}

function printHelp() {
  console.log(
    [
      "用法: bun scripts/clone-reference.mjs [选项]",
      "  --update       匹配检出拉到最新（工作树脏则拒绝，保护克隆内改动）",
      "  --check        只检查参考仓是否就位，缺失 exit 1",
      "  --root <dir>   覆盖仓根（默认脚本所在目录的上一级）",
      "  -h, --help     显示本帮助",
      "",
      "退出码：0 就位/跳过；1 失败（克隆/yaml/foreign/脏树/缺失）；2 未知参数",
    ].join("\n")
  )
}

function parseArgs(argv) {
  const opts = { update: false, check: false, root: null, help: false }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--update") opts.update = true
    else if (a === "--check") opts.check = true
    else if (a === "--root") {
      const v = argv[++i]
      if (v == null) {
        console.error("✗ --root 需要一个目录参数")
        process.exit(2)
      }
      opts.root = v
    } else if (a === "--help" || a === "-h") opts.help = true
    else {
      console.error(`✗ 未知参数：${a}`)
      printHelp()
      process.exit(2)
    }
  }
  return opts
}

/**
 * 读仓根 plugins.registry.yaml 的顶层 references 键。
 *
 * CLI 的 loadRegistryYaml 会丢弃未知键，拿不到 references，所以这里自己用
 * Bun.YAML.parse 读原始文档。
 *
 * @param {string} root
 * @returns {Array} parseReferences 的输出
 */
function loadReferences(root) {
  const file = path.join(root, "plugins.registry.yaml")
  if (!fs.existsSync(file)) {
    console.error(`✗ 找不到 ${file}`)
    process.exit(1)
  }
  let doc
  try {
    doc = Bun.YAML.parse(fs.readFileSync(file, "utf8"))
  } catch (err) {
    console.error(`✗ plugins.registry.yaml 解析失败：${err?.message ?? err}`)
    process.exit(1)
  }
  try {
    return parseReferences(doc?.references)
  } catch (err) {
    console.error(`✗ ${err?.message ?? err}`)
    process.exit(1)
  }
}

/**
 * 跑 git（数组参数、不走 shell）。
 *
 * 只读探测（remote / status）自己收 stdout；clone / fetch / reset 走
 * stdio: inherit 让输出直接落到终端。
 *
 * @returns {number} 退出码
 */
function runGit(args, { cwd, capture = false } = {}) {
  const res = capture
    ? spawnSync("git", args, { cwd, encoding: "utf8" })
    : spawnSync("git", args, { cwd, stdio: "inherit" })
  if (res.error) throw res.error
  return res.status ?? 1
}

/** git clone（depth=0 时省略 --depth / --single-branch）。 */
function cloneOne(dest, entry, root) {
  const args = ["clone"]
  if (entry.depth > 0) {
    args.push("--depth", String(entry.depth))
  }
  args.push("--branch", entry.ref)
  if (entry.depth > 0) {
    args.push("--single-branch")
  }
  args.push(entry.repo, dest)
  return runGit(args, { cwd: root })
}

/** git fetch + reset --hard FETCH_HEAD。 */
function updateOne(dest, entry) {
  const fetch = ["-C", dest, "fetch"]
  if (entry.depth > 0) {
    fetch.push("--depth", String(entry.depth))
  }
  fetch.push("origin", entry.ref)
  const code = runGit(fetch)
  if (code !== 0) return code
  return runGit(["-C", dest, "reset", "--hard", "FETCH_HEAD"])
}

/** 相对仓根的展示路径（/ 分隔）。 */
function relDisplay(root, dest) {
  return path.relative(root, dest).replace(/\\/g, "/")
}

function main() {
  const opts = parseArgs(process.argv.slice(2))
  if (opts.help) {
    printHelp()
    process.exit(0)
  }

  const root = opts.root ? path.resolve(opts.root) : DEFAULT_ROOT
  const references = loadReferences(root)
  if (references.length === 0) {
    console.log("没有 references 段，跳过")
    process.exit(0)
  }

  // --check 优先于 --update（只读校验不该动手）
  const mode = opts.check ? "check" : opts.update ? "update" : "default"

  /** @type {Array<{entry: any, dest: string, state: string, dirty: boolean}>} */
  const items = []
  for (const entry of references) {
    let dest
    try {
      dest = resolveDest(root, entry)
    } catch (err) {
      console.error(`✗ ${entry.key}: ${err?.message ?? err}`)
      process.exit(1)
    }
    const state = classifyTarget(dest, entry.repo)
    const dirty = state === "git" && isDirty(dest)
    items.push({ entry, dest, state, dirty })
  }

  const plan = planActions(
    items.map((it) => ({
      key: it.entry.key,
      state: it.state,
      dirty: it.dirty,
    })),
    mode
  )

  let failed = false
  for (let i = 0; i < items.length; i++) {
    const it = items[i]
    const { action } = plan[i]
    const key = it.entry.key
    const rel = relDisplay(root, it.dest)

    if (action === "skip") {
      console.log(`[clone] ${key}: skipped → ${rel}`)
      continue
    }
    if (action === "ok") {
      console.log(`[clone] ${key}: ok → ${rel}`)
      continue
    }
    if (action === "missing") {
      console.log(`[clone] ${key}: missing → ${rel}`)
      failed = true
      continue
    }
    if (action === "error") {
      failed = true
      if (it.state === "foreign") {
        console.error(
          `✗ [clone] ${key}: 目标目录已存在且不是本参考仓的检出，请手动移除或修正 → ${rel}`
        )
      } else {
        console.error(
          `✗ [clone] ${key}: 克隆检出工作树有未提交改动，拒绝 --update（保护克隆内开发中的改动）→ ${rel}`
        )
      }
      continue
    }
    if (action === "clone") {
      // 空目录允许 rm 后重克隆（非空 foreign 在上面已拦住，绝不 rm 用户内容）
      if (it.state === "empty") {
        fs.rmSync(it.dest, { recursive: true, force: true })
      }
      let code
      try {
        code = cloneOne(it.dest, it.entry, root)
      } catch (err) {
        console.error(`✗ [clone] ${key}: ${err?.message ?? err}`)
        failed = true
        continue
      }
      if (code !== 0) {
        console.error(`✗ [clone] ${key}: git clone 失败（exit ${code}）`)
        failed = true
        continue
      }
      console.log(`[clone] ${key}: cloned → ${rel}`)
      continue
    }
    if (action === "update") {
      let code
      try {
        code = updateOne(it.dest, it.entry)
      } catch (err) {
        console.error(`✗ [clone] ${key}: ${err?.message ?? err}`)
        failed = true
        continue
      }
      if (code !== 0) {
        console.error(`✗ [clone] ${key}: 更新失败（exit ${code}）`)
        failed = true
        continue
      }
      console.log(`[clone] ${key}: updated → ${rel}`)
    }
  }

  process.exit(failed ? 1 : 0)
}

// 被 import 时（bun test 取纯函数）零副作用
const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (invokedDirectly) main()
