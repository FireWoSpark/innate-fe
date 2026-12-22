/**
 * `innate-fe-cli verify-store` — pnpm 全局 store 校验。
 * 同一套检查作为 `dev` 的启动闸门（assertGlobalStore），保证经 innate-fe-cli
 * 启动的项目都用全局 store 去重，不长出项目内的 `.pnpm-store`。
 */
import { existsSync, readFileSync } from "node:fs"
import { join } from "node:path"
import {
  collectStoreIssues,
  type StoreCheckInput,
  type StoreIssue,
} from "../lib/pnpm-store"
import { getRepoRoot } from "../root"

function pnpmOutput(args: string[], cwd: string): string | undefined {
  let proc: ReturnType<typeof Bun.spawnSync>
  try {
    proc = Bun.spawnSync(["pnpm", ...args], {
      cwd,
      stdout: "pipe",
      stderr: "ignore",
    })
  } catch {
    return undefined
  }
  if (proc.exitCode !== 0) return undefined
  const out = (proc.stdout?.toString() ?? "").trim()
  return out === "" ? undefined : out
}

function buildStoreCheckInput(
  repoRoot: string,
  cwd: string
): StoreCheckInput {
  let npmrcContent: string | undefined
  const npmrcPath = join(repoRoot, ".npmrc")
  if (existsSync(npmrcPath)) {
    try {
      npmrcContent = readFileSync(npmrcPath, "utf8")
    } catch {
      // 读不了当没有，后续检查兜底
    }
  }
  const pnpmVersion = pnpmOutput(["--version"], repoRoot)
  const effectiveStorePath = pnpmVersion
    ? pnpmOutput(["store", "path"], repoRoot)
    : undefined
  return {
    repoRoot,
    cwd,
    env: process.env as Record<string, string | undefined>,
    pnpmVersion,
    effectiveStorePath,
    npmrcContent,
    nodeModulesDir: join(repoRoot, "node_modules"),
  }
}

function collectForRepo(repoRoot: string, cwd: string) {
  return collectStoreIssues(buildStoreCheckInput(repoRoot, cwd))
}

function printIssue(prefix: string, issue: StoreIssue): void {
  const target = issue.severity === "error" ? console.error : console.warn
  target(`${prefix}${issue.severity === "error" ? "✗" : "⚠"} ${issue.message}`)
  if (issue.hint) target(`${prefix}  → ${issue.hint}`)
}

export async function runVerifyStore(_args: string[]): Promise<void> {
  const repoRoot = getRepoRoot()
  const { issues, info } = collectForRepo(repoRoot, process.cwd())
  for (const line of info) console.log(`· ${line}`)
  for (const issue of issues) printIssue("", issue)
  const failed = issues.some((i) => i.severity === "error")
  if (failed) {
    console.error("✗ pnpm store 校验未通过（见上面的 error）")
  } else {
    console.log("✔ pnpm store 检查通过：全局 store 去重生效")
  }
  process.exit(failed ? 1 : 0)
}

/** dev 启动闸门：有 error 级问题就拦下 dev（--skip-store-check 可临时跳过）。 */
export function assertGlobalStore(opts: {
  repoRoot: string
  skip?: boolean
}): void {
  if (opts.skip) return
  const { issues, info } = collectForRepo(opts.repoRoot, opts.repoRoot)
  for (const line of info) console.log(`[store] ${line}`)
  for (const issue of issues) printIssue("[store] ", issue)
  if (issues.some((i) => i.severity === "error")) {
    console.error(
      "[store] 拒绝启动：先修复上面的 error（临时跳过：dev --skip-store-check）"
    )
    process.exit(1)
  }
}
