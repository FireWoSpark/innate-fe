/**
 * 校验**入库的**产物一致性：接缝必须是空壳接缝，lockfile 不得记录打包面。
 *
 * 规则 1：`shells/webshell/src/gen/*` 入库的只能是空壳接缝（具名 profile 的接缝是生成物，不入库）。
 * 规则 2：`pnpm-lock.yaml` 入库的不得有 `domains/*` importer——打包面是生成物
 *         （gitignore），克隆下来没有这个目录，lockfile 记着它，
 *         `pnpm install --frozen-lockfile` 会直接失败。
 *
 * 为什么与 git 比而不是与工作区比：本地可能正在跑某个具名 profile，工作区接缝本来就不空；
 * 真正要守的是「入库的东西必须是空壳」。CI 里工作区 == 入库版本，两者等价。
 *
 * 用法：bun scripts/check-seam.mjs
 */
import { execFileSync, spawnSync } from "node:child_process"
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const CLI_ENTRY = join("innate-fe-cli", "src", "index.ts")
const GEN_DIR = join("shells", "webshell", "src", "gen")
const GEN_FILES = [
  "modules.gen.ts",
  "styles.gen.css",
  "site-features.gen.ts",
  "plugins.gen.ts",
]

export function checkSeam() {
  const outDir = mkdtempSync(join(tmpdir(), "fe-seam-"))
  try {
    const gen = spawnSync(
      "bun",
      [CLI_ENTRY, "gen", "--profile", "empty", "--skip-apply", "--out", outDir],
      { cwd: ROOT, stdio: "inherit", shell: process.platform === "win32" }
    )
    if (gen.status !== 0) {
      console.error("✗ 生成空壳接缝失败")
      return { ok: false, mismatched: GEN_FILES }
    }
    const mismatched = []
    for (const f of GEN_FILES) {
      const committed = readCommitted(`${GEN_DIR}/${f}`)
      if (committed == null) {
        console.log(`· ${f} 尚未入库（跳过）`)
        continue
      }
      if (committed !== readFileSync(join(outDir, f), "utf8")) {
        console.error(`✗ ${f} 与空壳接缝不一致`)
        mismatched.push(f)
      }
    }
    return { ok: mismatched.length === 0, mismatched }
  } finally {
    rmSync(outDir, { recursive: true, force: true })
  }
}

/**
 * 读「将要入库的」内容：优先索引（staged），没有再退回 HEAD。
 * 用索引是因为提交前的门禁关心的是"这次提交会带进去什么"。
 */
function readCommitted(path) {
  // git 的路径用正斜杠
  const p = path.split("\\").join("/")
  for (const ref of [":", "HEAD:"]) {
    try {
      return execFileSync("git", ["show", `${ref}${p}`], {
        cwd: ROOT,
        encoding: "utf8",
        stdio: ["ignore", "pipe", "ignore"],
      })
    } catch {
      // 该 ref 里没有这个路径，试下一个
    }
  }
  return null
}

/**
 * 校验 pnpm-lock.yaml 不含打包面 importer。
 *
 * `domains/*` 是 pnpm workspace 的成员目录，gen 把 domain 复制进去时 pnpm 会写
 * importer 进 lockfile；domain 移出后要再跑一次 install 才能摘掉。漏了这一步，
 * 入库的 lockfile 就记着一个克隆时不存在的目录，`--frozen-lockfile` 必失败。
 *
 * 两处都查：
 * - 工作区：dev 跑完具名 profile 忘了复位，`git commit -a` 会把它带进提交
 * - 索引 / HEAD：已经入库的（下次 checkout 出来还是脏的）
 */
export function checkLockfileMembers() {
  const members = new Set()
  const scan = (text) => {
    // pnpm 12 的 lockfile 是多个 YAML 文档：第一个文档的 importers 只有根项目，
    // workspace 成员在第二个文档里。所以每遇到一个列 0 的键就重置段标记，
    // 逐段扫，而不是只扫第一段。
    let inImporters = false
    for (const line of text.split("\n")) {
      if (/^importers:\s*$/.test(line)) {
        inImporters = true
        continue
      }
      if (/^\S/.test(line)) {
        inImporters = false
        continue
      }
      if (!inImporters) continue
      // importers 段的成员键缩进 2 空格
      const m = /^ {2}(domains\/[^:]+):\s*$/.exec(line)
      if (m) members.add(m[1])
    }
  }

  const worktree = join(ROOT, "pnpm-lock.yaml")
  if (existsSync(worktree)) {
    scan(readFileSync(worktree, "utf8"))
  } else {
    console.log("· 工作区没有 pnpm-lock.yaml（跳过）")
  }

  const committed = readCommitted("pnpm-lock.yaml")
  if (committed == null) {
    console.log("· pnpm-lock.yaml 尚未入库（跳过）")
  } else {
    scan(committed)
  }

  return { ok: members.size === 0, members: [...members] }
}

const isMain =
  process.argv[1] &&
  resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url))

if (isMain) {
  const { ok, mismatched } = checkSeam()
  if (!ok) {
    console.error(
      "请运行 `bun innate-fe-cli/src/index.ts gen --profile empty --skip-apply` 后提交接缝"
    )
    console.error(`不一致：${mismatched.join(", ")}`)
    process.exit(1)
  }
  console.log("✔ 入库接缝 == 空壳接缝")

  const lock = checkLockfileMembers()
  if (!lock.ok) {
    console.error("✗ 入库的 pnpm-lock.yaml 记录了打包面成员：")
    for (const m of lock.members) console.error(`  - ${m}`)
    console.error(
      "打包面（domains/）是生成物，克隆下来没有这个目录。\n" +
        "请运行 `bun innate-fe-cli/src/index.ts gen --profile empty`（会重新 install 摘掉 importer）后提交 lockfile。"
    )
    process.exit(1)
  }
  console.log("✔ 入库 lockfile 不含打包面成员")
}
