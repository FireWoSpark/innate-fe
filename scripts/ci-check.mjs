/**
 * CI 检查：一条命令跑完本仓的门禁。
 *
 *   bun scripts/ci-check.mjs            # 全量
 *   bun scripts/ci-check.mjs --fast     # 跳过 build
 *
 * 覆盖：
 *   1. 仓库门禁：typecheck → lint → test → Markdown 格式
 *   2. CLI 自身：typecheck → 单测（CLI 是 bun 项目，不在 pnpm -r 覆盖里时单独跑）；
 *      scripts/ 单测与技能 validate/test——都不在 pnpm -r 覆盖里，不显式跑等于没有
 *   3. 选包一致性：入库接缝必须等于空壳接缝；入库 lockfile 不得记录打包面；
 *      lockfile 必须与 package.json 同步；参考 registry 克隆就位（orders 的源）；
 *      每个 profile 都要能生成且开关不打架
 *   4. 构建：空壳产物能出
 *
 * 说明：第 3 步会临时按 profile 生成接缝（会 copy domain 进 domains/，lockfile 也会
 * 临时多出 importer），结束前会恢复成空壳接缝、清空打包面，并把 lockfile 还原回
 * 门禁开始时的状态（生成 profile 时的 install 会顺带重算传递依赖，那是安装副作用）。
 * CI 里工作区是一次性的，本地跑完树也是干净的。
 */
import { spawnSync } from "node:child_process"
import { existsSync, readFileSync } from "node:fs"
import { dirname, isAbsolute, join, resolve } from "node:path"
import { fileURLToPath } from "node:url"
import { checkLockfileMembers, checkSeam } from "./check-seam.mjs"

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..")
const CLI_ENTRY = join("innate-fe-cli", "src", "index.ts")
const REGISTRY_YAML = join(ROOT, "plugins.registry.yaml")
const FAST = process.argv.includes("--fast")

const started = Date.now()
let step = 0

function run(label, cmd, args) {
  step += 1
  console.log(`\n[${step}] ${label}`)
  console.log(`    $ ${cmd} ${args.join(" ")}`)
  // Windows 上 pnpm 是 .cmd 垫片，必须走 shell；bun / git 都是 .exe，直接 spawn。
  // shell 模式下把整条命令拼成一个字符串传（不传 args），规避 Node 的 DEP0190。
  const useShell = process.platform === "win32" && cmd === "pnpm"
  const r = useShell
    ? spawnSync([cmd, ...args].join(" "), {
        cwd: ROOT,
        stdio: "inherit",
        shell: true,
      })
    : spawnSync(cmd, args, { cwd: ROOT, stdio: "inherit" })
  if (r.error) {
    console.error(`    ✗ 启动失败：${r.error.message}`)
    process.exit(1)
  }
  if (r.status !== 0) {
    console.error(`    ✗ 失败（exit ${r.status}）`)
    process.exit(r.status ?? 1)
  }
  console.log(`    ✔ 通过`)
}

/**
 * 校验 lockfile 与各 package.json 同步（只读校验，不落盘）。
 * 返回 { code, stdout, stderr }。
 *
 * Windows 上 pnpm 是 .cmd 垫片，必须走 shell；Linux 上 pnpm 是可执行文件，
 * 直接 spawn 即可。注意：这里传的是「命令 + 参数」，不能拼成一个字符串
 * 到处 spawn——Linux 下不经过 shell 时整串会被当成可执行文件名，直接 ENOENT。
 */
function checkLockfileFresh() {
  const args = ["install", "--lockfile-only", "--frozen-lockfile"]
  const useShell = process.platform === "win32"
  const r = useShell
    ? spawnSync(["pnpm", ...args].join(" "), {
        cwd: ROOT,
        encoding: "utf8",
        shell: true,
      })
    : spawnSync("pnpm", args, { cwd: ROOT, encoding: "utf8" })
  return {
    code: r.status ?? 1,
    stdout: r.stdout ?? "",
    stderr: r.stderr ?? r.error?.message ?? "",
  }
}

/**
 * lockfile 当前是否与 HEAD 一致（干净）。
 * git 是 .exe，直接 spawn 即可，不用 shell。
 */
function isLockfileClean() {
  const r = spawnSync("git", ["diff", "--quiet", "--", "pnpm-lock.yaml"], {
    cwd: ROOT,
  })
  return r.status === 0
}

/**
 * 还原 lockfile（安装副作用）。
 *
 * 生成 profile 时，gen 会把 domain 复制进打包面（domains/）并跑
 * `pnpm install --no-frozen-lockfile`（CI 环境默认 frozen，装不动）。这个 install
 * 会**顺带重算传递依赖**：例如共享依赖被选了另一个版本，而 pnpm 不会在打包面
 * 移除后自动回退 → lockfile 与入库版本不一致。
 *
 * 那是安装副作用，不是改动：入库 lockfile 已经通过「lockfile 与 package.json 同步」
 * 那一步的 frozen 校验（真实不同步会被那一步挡住）。留着它会让「跑完门禁 → 工作区
 * 变脏」，收口脚本随后会以「工作区又脏了」为由跳过本地同步。
 *
 * 挂在 process 的 exit 钩子上：任何退出路径（含中途 `process.exit(1)`）都会还原，
 * 门禁失败也不会给工作区留残留。
 */
let lockfileNeedsRestore = false

function restoreLockfile() {
  if (!lockfileNeedsRestore) return
  lockfileNeedsRestore = false
  const r = spawnSync("git", ["checkout", "--", "pnpm-lock.yaml"], {
    cwd: ROOT,
  })
  if (r.status !== 0) {
    console.error("    ✗ 还原 pnpm-lock.yaml 失败")
  } else {
    console.log("    ✔ 已还原 pnpm-lock.yaml（生成 profile 时的安装副作用）")
  }
}

process.on("exit", restoreLockfile)

function readProfiles() {
  const raw = Bun.YAML.parse(readFileSync(REGISTRY_YAML, "utf8"))
  const profiles = raw?.profiles
  if (!profiles || typeof profiles !== "object") {
    console.error("✗ plugins.registry.yaml 里没有 profiles")
    process.exit(1)
  }
  return profiles
}

/**
 * 只针对 `from` 写了**机器本地绝对路径**且当前机器上不存在的 profile（如某人
 * 本机私有项目的 `skill-hub`）：GitHub runner 上不可能有 `/Users/...` 目录。
 * 仓库内的相对路径 `from`（参考克隆 innate-fe-examples/ 等）不适用此豁免——
 * 缺源仍由 gen / clone 脚本直接报错，保证仓库自带 profile 严格可生成。
 */
function hasMissingLocalAbsoluteFrom(profile) {
  for (const d of profile?.domains ?? []) {
    const from = d?.from
    if (
      typeof from === "string" &&
      isAbsolute(from) &&
      !existsSync(resolve(ROOT, from))
    ) {
      return from
    }
  }
  return null
}

// 0. 环境自愈：examples 仓 install 会把本仓成员的 node_modules 链接重写到
// 它的 virtual store（跨仓双 React/双 csstype）。修复模式跑在最前面：
// 本地自动归位（FIXED 日志可见）；CI 检出干净时零操作。
run("链接体检与修复（仓外 .pnpm 污染）", "node", ["scripts/fix-store-links.mjs"])

// 参考 registry 克隆必须在技能单测等测试之前完成：checkSceneCategoryMembers 等
// 校验器依赖参考克隆里的 showcase routes.ts，缺克隆时会走「跳过校验（errors=[]）」
// 分支，导致正向测试假通过、负向测试全挂（fresh CI 曾因此红掉）。--fast 也跑。
run("克隆参考 registry", "bun", ["scripts/clone-reference.mjs"])

// 1. 仓库门禁
run("仓库 typecheck", "pnpm", ["typecheck"])
run("仓库 lint", "pnpm", ["lint"])
run("仓库 test", "pnpm", ["test"])
// docs/ 是 docmd 文档站的源，Markdown 格式必须干净，否则文档站会跟着漂
run("Markdown 格式", "pnpm", ["format:md:check"])

// 2. CLI 自身
run("CLI typecheck", "bun", ["run", "--cwd", "innate-fe-cli", "typecheck"])
run("CLI 单测", "bun", ["test", "innate-fe-cli/"])
// 收口脚本、克隆脚本的单测在 scripts/ 下，不在任何 workspace 包里，pnpm -r 跑不到——
// 不显式跑就等于没有测试（PR 标题取错、合并策略判错、克隆逻辑写错都不会被发现）。
// 与根 package.json verify:codegen 的 `bun test scripts/` 对齐，新测试自动进门禁。
run("scripts 单测", "bun", ["test", "scripts/"])
// 技能是仓内事实源（skills/ 为源，skills-scripts/skills-* 为校验与安装），此前 validate/test 只靠人工跑，
// CI 从未强制——现在进门禁，技能漂移在 PR 阶段就拦住。
run("技能校验", "bun", ["skills-scripts/skills-validate.mjs"])
run("技能单测", "bun", ["test", "skills-scripts/"])

// 3. 选包一致性
// 入库的接缝必须是**空壳接缝**（具名 profile 的接缝不进库）。见 scripts/check-seam.mjs。
step += 1
console.log(`\n[${step}] 入库接缝 == 空壳接缝`)
{
  const { ok, mismatched } = checkSeam()
  if (!ok) {
    console.error(
      "    请运行 `bun innate-fe-cli/src/index.ts gen --profile empty --skip-apply` 后提交接缝"
    )
    console.error(`    不一致：${mismatched.join(", ")}`)
    process.exit(1)
  }
  console.log("    ✔ 通过")
}

// 入库的 lockfile 不得记录打包面（domains/*）：那是生成物，克隆下来没有这个目录，
// lockfile 记着它，--frozen-lockfile 必失败。
step += 1
console.log(`\n[${step}] 入库 lockfile 不含打包面成员`)
{
  const { ok, members } = checkLockfileMembers()
  if (!ok) {
    console.error("    入库的 pnpm-lock.yaml 记录了打包面成员：")
    for (const m of members) console.error(`      - ${m}`)
    console.error(
      "    请运行 `bun innate-fe-cli/src/index.ts gen --profile empty` 后提交 lockfile"
    )
    process.exit(1)
  }
  console.log("    ✔ 通过")
}

// orders profile 的源在 gitignored 的参考克隆里，克隆已在门禁开头完成。
const profilesMap = readProfiles()
const profiles = Object.keys(profilesMap)
console.log(`\n    registry 里的 profile：${profiles.join(", ")}`)

// 门禁开始前 lockfile 是否与 HEAD 一致。用于最后判断「跑完要不要还原」：
// 用户本来就改了 lockfile（合法更新）时不能还原用户的东西。
const lockfileWasClean = isLockfileClean()
for (const p of profiles) {
  const missingLocal = hasMissingLocalAbsoluteFrom(profilesMap[p])
  if (missingLocal) {
    console.log(
      `\n    ⚠ 跳过本机绝对路径 profile "${p}"（当前机器无源目录：${missingLocal}）`
    )
    continue
  }
  run(`生成 profile "${p}"`, "bun", [CLI_ENTRY, "gen", "--profile", p])
  run(`校验 profile "${p}" 的开关`, "bun", [
    CLI_ENTRY,
    "verify-flags",
    "--profile",
    p,
  ])
  // 每跑完一个 profile 就看一眼：漂移了就记下来，退出时还原。
  if (lockfileWasClean && !isLockfileClean()) {
    lockfileNeedsRestore = true
  }
}

// lockfile 必须与各 package.json 同步：CI 用 --frozen-lockfile 装依赖，
// 不同步就直接装不上（典型场景：分支基点比 main 旧，依赖声明被 dependabot 升过，
// lockfile 还是旧的）。--lockfile-only 只校验不落盘，几十毫秒。
step += 1
console.log(`\n[${step}] lockfile 与 package.json 同步`)
{
  const res = checkLockfileFresh()
  if (res.code !== 0) {
    console.error(res.stdout)
    console.error(res.stderr)
    console.error(
      "    请运行 `pnpm install --lockfile-only` 让 lockfile 跟上 package.json 后提交"
    )
    process.exit(1)
  }
  console.log("    ✔ 通过")
}

// 恢复：空壳接缝 + 清空打包面（domains/ 里的 copy）
run("恢复空壳接缝并清空打包面", "bun", [CLI_ENTRY, "gen", "--profile", "empty"])

// 4. 构建
if (!FAST) {
  run("构建", "pnpm", ["build"])
} else {
  console.log("\n[--fast] 跳过 build")
}

// 还原安装副作用（见 restoreLockfile 的说明）。
// 正常路径在这里还原并打印；中途失败时由 process 的 exit 钩子兜底。
if (lockfileNeedsRestore) {
  step += 1
  console.log(`\n[${step}] 还原安装副作用`)
  restoreLockfile()
}

console.log(
  `\n✔ CI 检查全部通过（${((Date.now() - started) / 1000).toFixed(1)}s）`
)
