/**
 * 任务收口：把 feature 分支（可能在 git worktree 里）通过 PR 合并回 base。
 *
 * 这是 `fe-merge` 技能的执行体，也是 post-commit hook 的落点。
 * 只做可复现的事，每一步都先看状态再动手，不猜测。
 *
 * 用法：
 *   node scripts/auto-merge.mjs                     # 完整流程（校验 → PR → 等 CI → 合并 → 同步 main）
 *   node scripts/auto-merge.mjs --dry-run           # 只打印将要做什么
 *   node scripts/auto-merge.mjs --skip-check        # 跳过 pnpm ci:check（CI 已经在跑时用）
 *   node scripts/auto-merge.mjs --now               # 不等 CI：检查已绿就合，没绿就不动（hook 用）
 *   node scripts/auto-merge.mjs --wait-timeout 30   # 等 CI 的最长分钟数（默认 20）
 *   node scripts/auto-merge.mjs --base main         # 指定目标分支（默认 main）
 *   node scripts/auto-merge.mjs --keep-branch       # 合并后保留本地分支
 *   node scripts/auto-merge.mjs --no-local          # 不动本地 main / 不删本地分支
 *
 * 退出码：0 成功（或「还没到合并的时候」）；1 有阻塞项（会打印原因）。
 */
import { spawnSync } from "node:child_process"
import path from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

/** 目标分支（被合并进去的分支）。 */
const BASE = "main"
/** 保护分支：不从这里开分支，也不往这里直接提交。 */
const PROTECTED = new Set(["main", "master"])

function parseArgs(argv) {
  const opts = {
    base: BASE,
    dryRun: false,
    skipCheck: false,
    keepBranch: false,
    noLocal: false,
    now: false,
    waitTimeoutMin: 20,
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === "--base") opts.base = argv[++i]
    else if (a === "--dry-run") opts.dryRun = true
    else if (a === "--skip-check") opts.skipCheck = true
    else if (a === "--keep-branch") opts.keepBranch = true
    else if (a === "--no-local") opts.noLocal = true
    else if (a === "--now") opts.now = true
    else if (a === "--wait-timeout") opts.waitTimeoutMin = Number(argv[++i])
    else if (a === "--help" || a === "-h") {
      console.log(
        [
          "用法: node scripts/auto-merge.mjs [选项]",
          "  --base <branch>      目标分支（默认 main）",
          "  --dry-run            只打印将要做什么",
          "  --skip-check         跳过 pnpm ci:check",
          "  --now                不等 CI：检查已绿就合，没绿就不动（hook 用）",
          "  --wait-timeout <min> 等 CI 的最长分钟数（默认 20）",
          "  --keep-branch        合并后保留本地分支",
          "  --no-local           不动本地 main / 不删本地分支",
        ].join("\n")
      )
      process.exit(0)
    }
  }
  return opts
}

/**
 * 跑一条命令，返回 { code, stdout, stderr }。
 *
 * Windows 上 `pnpm` 是 .cmd 垫片，Node 18+ 不允许直接 spawn .cmd，必须走 shell；
 * 而 `git` / `gh` 都是 .exe，直接 spawn 即可。**只对 pnpm 开 shell**，
 * 且把整条命令拼成一个字符串传（而不是 shell + args）——shell 模式下 Node
 * 不转义 args，直接传会触发 DEP0190 告警。命令与参数都是脚本内的固定字面量，
 * 不接外部输入。
 */
function run(cmd, args, { cwd = ROOT, allowFail = false } = {}) {
  const useShell = process.platform === "win32" && cmd === "pnpm"
  const res = useShell
    ? spawnSync([cmd, ...args].join(" "), {
        cwd,
        encoding: "utf8",
        shell: true,
      })
    : spawnSync(cmd, args, { cwd, encoding: "utf8" })
  if (res.error) {
    if (allowFail) return { code: 127, stdout: "", stderr: String(res.error) }
    throw res.error
  }
  return {
    code: res.status ?? 1,
    stdout: res.stdout ?? "",
    stderr: res.stderr ?? "",
  }
}

/** 跑 git 并拿 stdout（失败时返回空串）。 */
function git(args, opts) {
  return run("git", args, opts).stdout.trim()
}

function gitOk(args, opts) {
  return run("git", args, opts).code === 0
}

function hasCommand(cmd) {
  const res = run(cmd, ["--version"], { allowFail: true })
  return res.code === 0
}

function fail(message, hint) {
  console.error(`✗ ${message}`)
  if (hint) console.error(`  ${hint}`)
  process.exit(1)
}

/** 当前分支名。 */
function currentBranch() {
  return git(["rev-parse", "--abbrev-ref", "HEAD"])
}

/** 分支的 upstream 名（没有则空串）。 */
function upstreamOf(branch) {
  const out = git(
    ["rev-parse", "--abbrev-ref", "--symbolic-full-name", `${branch}@{u}`],
    { allowFail: true }
  )
  return out
}

/** 本地分支相对 upstream 领先的提交数（0 = 已全部推送）。 */
function aheadCount(branch) {
  const out = git(["rev-list", "--count", `${branch}@{u}..${branch}`], {
    allowFail: true,
  })
  return out ? Number(out) : -1
}

function isDirty() {
  return git(["status", "--porcelain"]).length > 0
}

/**
 * 分支上**还开着**的 PR。
 *
 * 不能用 `gh pr view`：它给的是分支上**最近一个** PR，不管状态。上一个 PR 已经
 * 合并、但分支之后又有新提交时，它会返回那个已合并的 PR——于是收口以为「已经合
 * 过」，新提交永远开不出 PR（这正是 PR #23 之后 PR #25 开不出来的原因）。
 */
function findOpenPr(branch) {
  const res = run(
    "gh",
    [
      "pr",
      "list",
      "--head",
      branch,
      "--state",
      "open",
      "--json",
      "number,url,state,title,baseRefName,mergeable,mergeStateStatus,headRefOid",
    ],
    { allowFail: true }
  )
  if (res.code !== 0) return null
  try {
    const list = JSON.parse(res.stdout)
    return Array.isArray(list) && list.length > 0 ? list[0] : null
  } catch {
    return null
  }
}

/** 分支上最近一个**已合并**的 PR（报告用）。 */
function lastMergedPr(branch) {
  const res = run(
    "gh",
    [
      "pr",
      "list",
      "--head",
      branch,
      "--state",
      "merged",
      "--limit",
      "1",
      "--json",
      "number,url,state,title,mergeCommit",
    ],
    { allowFail: true }
  )
  if (res.code !== 0) return null
  try {
    const list = JSON.parse(res.stdout)
    return Array.isArray(list) && list.length > 0 ? list[0] : null
  } catch {
    return null
  }
}

/**
 * 分支相对 base 的**内容**差异（树对比，不是提交对比）。
 *
 * 用它判断「还有没有东西要合」：分支的提交历史可能已经通过 squash 并进 base
 * （提交不再是 base 的祖先），但内容可能早已在 base 里——这时没有待合并的改动。
 */
function pendingFiles(baseRef, branch) {
  return git(["diff", "--name-only", `${baseRef}..${branch}`])
    .split("\n")
    .filter(Boolean)
}

/**
 * base 与 branch 合并会不会冲突（无副作用预演，不碰工作区）。
 *
 * `git merge-tree --write-tree` 退出码 0 = 干净，1 = 有冲突。
 */
function mergeWouldConflict(baseRef, branch) {
  const res = run(
    "git",
    ["merge-tree", "--write-tree", "--name-only", baseRef, branch],
    { allowFail: true }
  )
  // 0 = 干净；1 = 有冲突；其他（128 等）= 预演本身失败，按「可能有冲突」保守处理
  return res.code !== 0
}

/**
 * 决策：这一轮该做什么。
 *
 * 抽成纯函数是为了能测——这段逻辑曾经把「分支上有已合并的 PR」当成「没东西可合」，
 * 导致新提交永远开不出 PR。
 */
export function decidePrAction({ hasOpenPr, pendingCount, wouldConflict }) {
  if (hasOpenPr) return "reuse"
  if (pendingCount === 0) return "nothing-to-merge"
  return wouldConflict ? "synthetic" : "create"
}

/**
 * 解析 `git worktree list --porcelain`：分支名 → worktree 路径。
 *
 * 用于「base 被别的 worktree 占用」的情况：不在当前 worktree 里 checkout base，
 * 而是就地快进那个 worktree。
 */
export function parseWorktreePorcelain(text) {
  const map = new Map()
  let current = null
  for (const raw of text.split("\n")) {
    const line = raw.trim()
    if (line.startsWith("worktree ")) {
      current = line.slice("worktree ".length)
    } else if (line.startsWith("branch refs/heads/") && current) {
      map.set(line.slice("branch refs/heads/".length), current)
      current = null
    }
  }
  return map
}

/** 谁占用着这个分支（worktree 路径）；没人占用返回 null。 */
function worktreeHolding(branch) {
  const map = parseWorktreePorcelain(
    git(["worktree", "list", "--porcelain"], { allowFail: true })
  )
  return map.get(branch) ?? null
}

/**
 * PR 标题与正文用的提交标题列表。
 *
 * 分支被 squash 合并过一次后，它的历史提交不再是 base 的祖先，`base..branch`
 * 会把**已经合进 base 的旧提交**也列出来。正文里重复旧提交会让 reviewer 看不出
 * 这一轮到底改了什么，所以要找到「上一次 squash 合并的落点」——即树与该 squash
 * 提交相同的最新的分支提交，从它之后才算本轮的新提交。
 *
 * @param {Array<{sha: string, tree: string, subject: string}>} commits 分支提交（新→旧）
 * @param {string | null} boundaryTree 上一次 squash 合并提交的树（null = 没合过）
 * @returns {string[]} 本轮新提交的标题（新→旧）
 */
export function prCommitSubjects(commits, boundaryTree) {
  if (!boundaryTree) return commits.map((c) => c.subject)
  const idx = commits.findIndex((c) => c.tree === boundaryTree)
  if (idx < 0) return commits.map((c) => c.subject)
  return commits.slice(0, idx).map((c) => c.subject)
}

/** PR 的检查项：{ name, state, bucket }。 */
function prChecks(number) {
  const res = run(
    "gh",
    ["pr", "checks", String(number), "--json", "name,state,bucket"],
    {
      allowFail: true,
    }
  )
  if (res.code !== 0) return null
  try {
    return JSON.parse(res.stdout)
  } catch {
    return null
  }
}

/**
 * 给检查项分类。
 *
 * 关键：`gh pr checks` 在 PR 刚建好、检查还没被调度时返回**空**——
 * 那是「还不知道」，不是「全绿」。当成全绿就会在 CI 还没跑、甚至还是红的时候
 * 把 PR 合掉（PR #12/#13 就是这么被合进去的，CI 随后才报 lockfile 不同步）。
 * 所以查不到检查一律按「未绿」处理。
 */
function classifyChecks(checks) {
  const unknown = !checks || checks.length === 0
  const list = checks ?? []
  const failing = list.filter(
    (c) => c.bucket === "fail" || c.state === "FAILURE" || c.state === "ERROR"
  )
  const pending = list.filter(
    (c) =>
      c.bucket === "pending" ||
      c.state === "PENDING" ||
      c.state === "QUEUED" ||
      c.state === "IN_PROGRESS"
  )
  return {
    unknown,
    failing,
    pending,
    success: !unknown && !failing.length && !pending.length,
  }
}

/** 同步阻塞 sleep（毫秒）。 */
function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms)
}

/**
 * 轮询等待 PR 的检查出结果。
 *
 * 为什么自己等，而不是用 `gh pr merge --auto`：
 * GitHub 的 auto-merge 只有在仓库配了 required status checks 时才会「等检查绿再合」；
 * 本仓库是私有仓 + GitHub Free，配不了 branch protection（API 返回 403），
 * 于是 auto-merge 会**立刻**把 PR 合掉——PR #12/#13 都是在 CI 还红着的时候被合的。
 * 所以合并的判断权留在本脚本手里：查到失败就停，查到全绿才合。
 *
 * @returns {{ state: "success" | "failure" | "timeout", checks: Array }}
 */
function waitForChecks(
  prNumber,
  { timeoutMs, intervalMs = 15000, onTick } = {}
) {
  const deadline = Date.now() + timeoutMs
  for (;;) {
    const checks = prChecks(prNumber)
    const c = classifyChecks(checks)
    if (c.failing.length > 0) return { state: "failure", checks: checks ?? [] }
    if (c.success) return { state: "success", checks: checks ?? [] }
    if (onTick) onTick(c)
    if (Date.now() >= deadline)
      return { state: "timeout", checks: checks ?? [] }
    sleep(intervalMs)
  }
}

/**
 * 分支相对 base 的提交范围。
 *
 * 用 merge-base 而不是直接 `base..branch`：本地 base 落后时，`base..branch` 会把
 * 「base 之后别人的提交」也算进来，标题就可能取到不相干的旧 commit。
 * merge-base 精确表示「分支上有、base 上没有的提交」。
 *
 * 分支被 squash 合并过时，merge-base 落在 squash 之前，于是已合并的老提交也会被
 * 列出来——那正是 prCommitSubjects 用落点树切出「本轮新提交」要处理的情况。
 */
export function commitRange(mergeBase, branch) {
  return mergeBase ? `${mergeBase}..${branch}` : branch
}

/**
 * PR 标题：取**本轮**提交里最早的那条（本轮工作的起点）。
 *
 * subjects 是「新→旧」，所以最早的一条在末尾。
 */
export function prTitleFromCommits(commits, boundaryTree, branch) {
  const subjects = prCommitSubjects(commits, boundaryTree)
  return subjects[subjects.length - 1] ?? `feat: ${branch}`
}

/** 取分支相对 base 的提交列表（新→旧）：{ sha, tree, subject }。 */
function branchCommits(branch, base) {
  const mergeBase = base
    ? git(["merge-base", base, branch], { allowFail: true })
    : ""
  const raw = git([
    "log",
    "--format=%H%x09%T%x09%s",
    commitRange(mergeBase, branch),
  ])
  return raw
    .split("\n")
    .filter(Boolean)
    .map((line) => {
      const [sha, tree, ...rest] = line.split("\t")
      return { sha, tree, subject: rest.join("\t") }
    })
}

/**
 * 从分支提交与正文用的标题列表。
 *
 * 分支被 squash 合并过一次后，历史提交不再是 base 的祖先，范围查询会把
 * 已经合进 base 的旧提交也列出来。落到点（树相同的最新提交）之后的才是本轮
 * 新提交——正文只列这些，reviewer 才看得出这一轮改了什么。
 */
function prText(branch, base) {
  const merged = lastMergedPr(branch)
  const boundaryTree = merged?.mergeCommit?.oid
    ? git(["rev-parse", `${merged.mergeCommit.oid}^{tree}`], {
        allowFail: true,
      })
    : ""
  const commits = branchCommits(branch, base)
  const subjects = prCommitSubjects(commits, boundaryTree || null)
  // subjects 是「新→旧」；标题取**最早**的那条（本轮工作的起点），正文按时间正序列，
  // 与 GitHub squash 合并的默认标题口径一致。
  const title = prTitleFromCommits(commits, boundaryTree || null, branch)
  const body = [
    "## 变更",
    "",
    ...[...subjects].reverse().map((s) => `- ${s}`),
    "",
    "## 验证",
    "",
    "- `pnpm ci:check` 全绿",
    "",
    "🤖 由 `scripts/auto-merge.mjs`（fe-merge 技能）生成",
    "",
    "🤖 Generated with [Claude Code](https://claude.com/claude-code)",
  ].join("\n")
  return { title, body }
}

/**
 * 建 PR，返回 PR 信息。
 *
 * 建完要按**分支**找回来，不能用 `gh pr view`（它给分支上最近一个 PR，可能已经
 * 是上一个已合并的 PR）。
 */
function createPr(head, base, title, body) {
  const res = run("gh", [
    "pr",
    "create",
    "--base",
    base,
    "--head",
    head,
    "--title",
    title,
    "--body",
    body,
  ])
  if (res.code !== 0) {
    console.error(res.stderr)
    fail("创建 PR 失败", "确认分支已推送、且 gh 有建 PR 权限")
  }
  console.log(res.stdout.trim())
  return findOpenPr(head)
}

/** 合成分支是否需要刷新（远端合成分支的树 ≠ 当前分支的树）。 */
export function needsSyntheticRefresh(remoteTree, branchTree) {
  if (!remoteTree || !branchTree) return true
  return remoteTree !== branchTree
}

/** 更新 PR 正文（复用已有 PR 时用，让正文与当前分支内容一致）。 */
function updatePrBody(number, body) {
  const res = run("gh", ["pr", "edit", String(number), "--body", body], {
    allowFail: true,
  })
  if (res.code !== 0) {
    console.log(
      `  PR #${number} 正文更新失败（不影响合并）：${res.stderr.trim()}`
    )
  }
}

/**
 * 合成分支：基于 `origin/<base>`、内容取自 feature 分支的树，做成一个提交。
 *
 * 用途：feature 分支被 squash 合并过一次后，它的历史提交不再是 base 的祖先，
 * 直接开 PR 会得到 CONFLICTING。合成分支的父提交是 base，所以它一定能干净合并，
 * 而 PR 的差异恰好是「base 与 feature 的内容差」——也就是真正待合并的改动。
 *
 * 只用 plumbing（commit-tree + push），不碰工作区，不改 feature 分支。
 */
function createSyntheticBranch(
  branch,
  base,
  title,
  body,
  { force = false } = {}
) {
  const baseSha = git(["rev-parse", `origin/${base}`])
  const tree = git(["rev-parse", `${branch}^{tree}`])
  if (!baseSha || !tree) {
    fail("合成分支创建失败", "先确认 origin 已同步：git fetch origin")
  }
  const message = `${title}\n\n${body}`
  const commit = run("git", [
    "commit-tree",
    tree,
    "-p",
    baseSha,
    "-m",
    message,
  ]).stdout.trim()
  if (!commit) {
    fail("合成分支创建失败", "git commit-tree 失败，检查 git 身份是否配置")
  }
  const prBranch = `${branch}--pr`
  const push = run("git", [
    "push",
    ...(force ? ["--force"] : []),
    "origin",
    `${commit}:refs/heads/${prBranch}`,
  ])
  if (push.code !== 0) {
    console.error(push.stderr)
    fail("合成分支推送失败", "检查远端权限")
  }
  console.log(`  已推送合成分支 origin/${prBranch}（${commit.slice(0, 7)}）`)
  return prBranch
}

function main() {
  const opts = parseArgs(process.argv.slice(2))

  if (!gitOk(["rev-parse", "--is-inside-work-tree"])) {
    fail("不在 git 仓库里", "在仓库内执行，或先 git clone")
  }
  if (!hasCommand("gh")) {
    fail(
      "找不到 gh（GitHub CLI）",
      "安装：https://cli.github.com ，再 `gh auth login`"
    )
  }

  const branch = currentBranch()
  if (!branch || branch === "HEAD") {
    fail("无法确定当前分支（detached HEAD？）", "切到具体分支再试")
  }
  if (PROTECTED.has(branch)) {
    fail(
      `当前在保护分支 ${branch} 上`,
      `切到 feature 分支再试（不要在 ${branch} 上直接提交）`
    )
  }
  if (PROTECTED.has(opts.base)) {
    // base 必须是保护分支，正常情况成立
  } else {
    fail(`目标分支 ${opts.base} 不是保护分支`, "base 应该是 main 或 master")
  }

  if (isDirty()) {
    fail("工作区不干净（有未提交的改动）", "先提交或 stash，再合并")
  }

  const upstream = upstreamOf(branch)
  if (!upstream) {
    fail(`分支 ${branch} 没有 upstream`, `先推送：git push -u origin ${branch}`)
  }
  const ahead = aheadCount(branch)
  if (ahead > 0) {
    fail(
      `分支 ${branch} 还有 ${ahead} 个提交没推送`,
      `先推送：git push ${upstream}`
    )
  }

  console.log(`分支: ${branch} → ${opts.base}（upstream: ${upstream}）`)

  // base 的最新状态要先拿到：待合并内容、冲突预演、PR 落点都基于它
  run("git", ["fetch", "origin", opts.base])

  // 1. 质量门禁
  if (!opts.skipCheck) {
    console.log("\n[1/4] 跑 pnpm ci:check …")
    const check = run("pnpm", ["ci:check"], { cwd: ROOT })
    if (check.code !== 0) {
      console.error(check.stdout.slice(-2000))
      console.error(check.stderr.slice(-2000))
      fail(
        "pnpm ci:check 未通过",
        "修好再合并（或用 --skip-check 交给 CI 判定）"
      )
    }
    console.log("✔ ci:check 通过")
  } else {
    console.log("\n[1/4] 跳过 pnpm ci:check（--skip-check）")
  }

  // 2. PR
  console.log("\n[2/4] 检查 PR …")
  /** @type {any} */
  let pr = null
  /** PR 用的分支：正常是 feature 分支；合成分支是 base + 分支树的临时分支 */
  let prBranch = branch
  /** 合成分支（收尾要删） */
  let syntheticBranch = null

  const baseRef = `origin/${opts.base}`
  const openPr = findOpenPr(branch)
  // 上一轮如果走过合成分支路径，那个 PR 也算「还开着的 PR」，要能接着用
  const openSynthetic = openPr ? null : findOpenPr(`${branch}--pr`)
  const pending = pendingFiles(baseRef, branch)
  const action = decidePrAction({
    hasOpenPr: Boolean(openPr ?? openSynthetic),
    pendingCount: pending.length,
    wouldConflict: pending.length > 0 && mergeWouldConflict(baseRef, branch),
  })

  if (action === "reuse") {
    pr = openPr ?? openSynthetic
    prBranch = openPr ? branch : `${branch}--pr`
    if (prBranch.endsWith("--pr")) {
      syntheticBranch = prBranch
      // 合成分支的内容是「上次跑脚本时」的分支内容。这期间分支若又有新提交，
      // 那个 PR 合下去就会**丢掉新改动**——所以复用前把合成分支刷新到当前内容。
      if (!opts.dryRun) {
        const remoteTree = git(["rev-parse", `origin/${prBranch}^{tree}`], {
          allowFail: true,
        })
        const branchTree = git(["rev-parse", `${branch}^{tree}`], {
          allowFail: true,
        })
        if (needsSyntheticRefresh(remoteTree, branchTree)) {
          const { title, body } = prText(branch, baseRef)
          createSyntheticBranch(branch, opts.base, title, body, { force: true })
          updatePrBody(pr.number, body)
        }
      }
    }
    console.log(`✔ PR #${pr.number} 已存在：${pr.url}`)
  } else if (action === "nothing-to-merge") {
    const merged = lastMergedPr(branch)
    console.log(
      merged
        ? `✔ 没有待合并的改动（PR #${merged.number} 已覆盖当前分支内容）`
        : "✔ 没有待合并的改动"
    )
  } else {
    const { title, body } = prText(branch, baseRef)
    if (action === "synthetic") {
      // base 里已经有该分支的旧内容（上次是 squash 合并的，历史不再同源），
      // 直接从这个分支开 PR 会得到 CONFLICTING。改用「基于 origin/base + 分支树」
      // 的合成分支：PR 的差异恰好是待合并的那些改动，且一定能干净合并。
      console.log(
        "  分支历史与 base 分叉（上一次是 squash 合并），改用合成分支开 PR"
      )
      if (opts.dryRun) {
        console.log(`[dry-run] 将创建合成分支并开 PR：${title}`)
      } else {
        syntheticBranch = createSyntheticBranch(branch, opts.base, title, body)
        prBranch = syntheticBranch
        pr = createPr(prBranch, opts.base, title, body)
      }
    } else if (opts.dryRun) {
      console.log(`[dry-run] 将创建 PR：${title}`)
    } else {
      pr = createPr(prBranch, opts.base, title, body)
    }
  }

  // 3. 合并
  console.log("\n[3/4] 合并 …")
  const prNumber = pr?.number
  /** 还没落地（等 CI 超时，或 --now 时检查未绿）→ 本次不同步本地 */
  let mergePending = false
  /** 本次调用里真的落地了（可以立刻删远端分支） */
  let mergedNow = false
  if (!prNumber) {
    if (action === "nothing-to-merge") {
      console.log("  没有待合并的改动，跳过合并")
    } else {
      console.log("[dry-run] 跳过合并（PR 尚未创建）")
    }
  } else if (pr.state === "MERGED") {
    console.log(`✔ PR #${prNumber} 已合并`)
    mergedNow = true
  } else {
    /** @type {{ state: string, checks: Array }} */
    let outcome
    if (opts.dryRun) {
      const checks = prChecks(prNumber) ?? []
      const c = classifyChecks(checks)
      outcome = { state: c.success ? "success" : "pending", checks }
      console.log(
        c.success
          ? "  [dry-run] 检查已绿，将合并 PR"
          : "  [dry-run] 检查未绿，将等待 CI 结果后再合并"
      )
    } else if (opts.now) {
      // --now：只看一眼，不等。检查没绿就不动（hook 用，避免阻塞 commit）。
      const checks = prChecks(prNumber) ?? []
      const c = classifyChecks(checks)
      outcome = {
        state: c.failing.length ? "failure" : c.success ? "success" : "pending",
        checks,
      }
    } else {
      // 等 CI：只有「明确全绿」才合，「查不到」和「还在跑」都继续等。
      console.log(`  等 CI 结果（最长 ${opts.waitTimeoutMin} 分钟）…`)
      outcome = waitForChecks(prNumber, {
        timeoutMs: opts.waitTimeoutMin * 60 * 1000,
        onTick: (c) => {
          if (c.unknown) console.log("    检查尚未上报，继续等…")
          else if (c.pending.length > 0)
            console.log(`    ${c.pending.length} 项检查进行中，继续等…`)
        },
      })
    }

    if (outcome.state === "failure") {
      const failed = outcome.checks.filter(
        (c) =>
          c.bucket === "fail" || c.state === "FAILURE" || c.state === "ERROR"
      )
      fail(
        `PR #${prNumber} 有失败的检查：${failed.map((x) => x.name).join(", ")}`,
        "修好后重跑本脚本"
      )
    }

    if (outcome.state === "success") {
      console.log("  检查全绿")
      // 不加 --delete-branch：gh 删远端分支时会在本地做 checkout，
      // 会被「工作区有未提交改动 / 分支被别的 worktree 占用」挡住，
      // 反而把一次成功的合并搞失败。远端分支我们自己用 git push --delete 删。
      const res = run("gh", ["pr", "merge", String(prNumber), "--squash"])
      if (res.code !== 0) {
        console.error(res.stderr)
        fail("合并 PR 失败", "可能是分支保护或权限限制")
      }
      console.log(`✔ 已合并 PR #${prNumber}`)
      mergedNow = true
    } else {
      mergePending = true
      console.log(
        opts.now
          ? "  检查还没全绿，本次不动（hook 不阻塞；CI 绿后重跑 pnpm task:merge 收口）"
          : `  等待超时，PR #${prNumber} 还没合——CI 绿后重跑本脚本即可`
      )
    }
  }

  // 4. 同步本地
  console.log("\n[4/4] 同步本地 …")
  if (mergePending) {
    // PR 还没落地，本地 main 现在同步不到它；等 CI 绿、合完之后再跑一次本脚本即可
    console.log(
      "  PR 尚未落地，本地 main 暂时同步不到本次改动——" +
        "CI 绿并合并后，再跑一次本脚本完成本地收尾"
    )
    console.log(`  本地分支 ${branch} 保留`)
  } else if (opts.noLocal) {
    console.log("  跳过（--no-local）")
  } else if (opts.dryRun) {
    console.log(`[dry-run] 将快进本地 ${opts.base} 并删除本地分支 ${branch}`)
  } else {
    // 到这一步说明改动可能又动了（合并期间有人改了文件）——再查一次，
    // 避免 checkout 时被脏文件挡住
    if (isDirty()) {
      fail(
        "合并期间工作区又脏了，本地同步跳过",
        "处理掉未提交改动后手动执行：git checkout main && git pull --ff-only"
      )
    }
    run("git", ["fetch", "origin", opts.base])

    // base 可能被**别的 worktree** 占用（常见于「主 checkout + 功能 worktree」
    // 的布局）。这时在这里 checkout base 一定失败（git 拒绝同一分支被两个
    // worktree 检出），不该因此把一次已经成功的合并判成失败——就地快进那个
    // worktree 里的 base 即可。
    const holder = worktreeHolding(opts.base)
    if (holder) {
      console.log(`  ${opts.base} 被另一个 worktree 占用，就地快进：${holder}`)
      const st = run("git", ["-C", holder, "status", "--porcelain"])
      if (st.stdout.trim().length > 0) {
        console.log(
          `  那个 worktree 有未提交改动，跳过快进（合并已落地，不影响远端）`
        )
      } else {
        const ff = run("git", [
          "-C",
          holder,
          "merge",
          "--ff-only",
          `origin/${opts.base}`,
        ])
        if (ff.code !== 0) {
          console.error(ff.stdout)
          console.error(ff.stderr)
          console.log(
            `  快进那个 worktree 里的 ${opts.base} 失败，手动处理：git -C "${holder}" merge --ff-only origin/${opts.base}`
          )
        } else {
          console.log(`✔ 已快进 ${holder} 里的 ${opts.base}`)
        }
      }
    } else {
      const co = run("git", ["checkout", opts.base])
      if (co.code !== 0) {
        console.error(co.stderr)
        fail(`切到 ${opts.base} 失败`, "可能有别的 worktree 正占用该分支")
      }
      const ff = run("git", ["merge", "--ff-only", `origin/${opts.base}`])
      if (ff.code !== 0) {
        console.error(ff.stdout)
        console.error(ff.stderr)
        fail(`本地 ${opts.base} 快进失败`, "手动处理：git pull --ff-only")
      }
    }
    if (opts.keepBranch) {
      // 保留分支就把它挪到新的 base 上：内容已经并进 base（squash 合并），
      // 重置后历史不再分叉，下一轮开 PR 不会撞上 CONFLICTING。
      const reset = run("git", ["reset", "--hard", `origin/${opts.base}`])
      if (reset.code === 0) {
        console.log(
          `  本地分支 ${branch} 保留，已重置到 origin/${opts.base}（内容与 base 一致）`
        )
      } else {
        console.log(`  本地分支 ${branch} 保留（重置到 base 失败，手动处理）`)
      }
    } else {
      const del = run("git", ["branch", "-D", branch])
      if (del.code === 0) console.log(`  已删除本地分支 ${branch}`)
      else
        console.log(`  本地分支 ${branch} 保留（可能还被别的 worktree 占用）`)
    }
    console.log(`✔ 本地 ${opts.base} 已同步`)
  }

  // 远端分支：合并已落地才删（auto-merge 还在等 CI 时不能删，否则合不掉）
  if (mergedNow && !opts.keepBranch && !opts.dryRun) {
    const rm = run("git", ["push", "origin", "--delete", branch])
    if (rm.code === 0) console.log(`✔ 已删除远端分支 origin/${branch}`)
    else console.log(`  远端分支 ${branch} 保留（稍后手动删）`)
  }

  // 合成分支是本脚本为了绕过 squash 后的历史分叉临时推上去的，用完即删
  // （它不是用户的分支，--keep-branch 也不该留下它）
  if (syntheticBranch && mergedNow && !opts.dryRun) {
    const rm = run("git", ["push", "origin", "--delete", syntheticBranch])
    if (rm.code === 0) console.log(`✔ 已删除合成分支 origin/${syntheticBranch}`)
    else console.log(`  合成分支 ${syntheticBranch} 保留（稍后手动删）`)
  }

  console.log("\n✔ 收口完成")
}

// 作为模块被 import 时（测试）不自动执行 main
const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href
if (invokedDirectly) main()
