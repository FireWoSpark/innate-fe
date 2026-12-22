#!/usr/bin/env node
// 符号链接体检：修复 pnpm 跨仓 virtual store 链接污染。
//
// 背景：examples 仓（innate-fe-examples）的 pnpm-workspace.yaml 会把本仓
// packages/*、shells/* 拉成它的 workspace 成员（为了解析 workspace:*）。
// 在那边跑 pnpm install 会把本仓成员的 node_modules 链接重写到 examples
// 仓自己的 node_modules/.pnpm——本仓随后出现两份 @types/react / csstype /
// react 实例，typecheck 与运行时双双报错（如 useContext of null）。
//
// 行为：扫描仓内所有符号链接，凡解析后落在本仓根之外的 node_modules/.pnpm
// 目录，重写到本仓自己的 node_modules/.pnpm（要求本地存在同版本条目）。
// 幂等：干净的链接不动；本地缺目标时删掉悬空链接，交由 pnpm install 重建。
//
// 用法：node scripts/fix-store-links.mjs [--check]
//   --check  只报告不修改（exit 1 = 有坏链接），供 ci-check 使用。
import {
  existsSync,
  readdirSync,
  readlinkSync,
  realpathSync,
  rmSync,
  symlinkSync,
  unlinkSync,
} from "node:fs"
import { dirname, join, relative, resolve } from "node:path"

// cwd 归一到物理路径：macOS 的 /var→/private/var、本仓 base/framework 互链
// 都会让逻辑路径与 getcwd 的物理路径不一致，不统一会误判逃逸
const repoRoot = realpathSync(process.cwd())
const CHECK_ONLY = process.argv.includes("--check")
const SKIP_DIRS = new Set([
  ".git", "src", "dist", "docs", "docs-site", "target",
  ".turbo", ".vite", "coverage", ".output", ".next",
])

function* walkSymlinks(dir, depth = 0) {
  if (depth > 8) return
  let entries
  try {
    entries = readdirSync(dir, { withFileTypes: true })
  } catch {
    return
  }
  for (const e of entries) {
    const p = join(dir, e.name)
    if (e.isSymbolicLink()) {
      yield p
    } else if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name)) yield* walkSymlinks(p, depth + 1)
    }
  }
}

/** 链接目标（按链接所在目录解析后）是否逃出本仓根 */
function escapesRepo(link, target) {
  const abs = resolve(dirname(link), target)
  // 存在的目标归一到物理路径再比较；悬空目标按字符串路径比较
  const physical = existsSync(abs) ? realpathSync(abs) : abs
  return !physical.startsWith(repoRoot + "/")
}

let broken = 0
let fixed = 0
let removed = 0
for (const link of walkSymlinks(repoRoot)) {
  if (link.includes("/.bin/") || link.includes("/.vite/")) continue
  let target
  try {
    target = readlinkSync(link)
  } catch {
    continue
  }
  // 只关心指向 .pnpm virtual store 的链接；workspace 内部相对链接不受影响
  if (!target.includes("/node_modules/.pnpm/")) continue
  if (!escapesRepo(link, target)) continue

  broken++
  if (CHECK_ONLY) {
    console.log(`BROKEN: ${relative(repoRoot, link)} -> ${target}`)
    continue
  }
  // 映射到本仓 virtual store：取 .pnpm/<pkg组合>/node_modules/<...> 后缀
  const marker = "/node_modules/.pnpm/"
  const suffix = target.slice(target.lastIndexOf(marker) + marker.length)
  const localTarget = join(repoRoot, "node_modules/.pnpm", suffix)
  if (existsSync(localTarget)) {
    unlinkSync(link)
    symlinkSync(relative(dirname(link), localTarget), link)
    fixed++
    console.log(`FIXED: ${relative(repoRoot, link)} -> node_modules/.pnpm/${suffix}`)
  } else {
    // 本地 store 没有对应 peer 组合——删掉让 pnpm install 按 lockfile 重建
    rmSync(link)
    removed++
    console.log(`REMOVED (no local target): ${relative(repoRoot, link)}`)
  }
}

if (CHECK_ONLY) {
  if (broken > 0) {
    console.error(`\n链接体检：发现 ${broken} 个指向仓外 virtual store 的链接`)
    process.exit(1)
  }
  console.log("链接体检：干净")
  process.exit(0)
}

console.log(`\ndone: ${fixed} fixed, ${removed} removed, ${broken - fixed - removed} untouched`)
