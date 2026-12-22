/**
 * 清理构建产物与依赖目录。
 *
 * 跨平台实现：只用 node:fs，不依赖 bash / rm -rf（Windows 原生 PowerShell 下
 * `rm -rf` 不是合法命令）。用法：`pnpm clean`。
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

/** workspace 根下的包目录 */
const PACKAGE_ROOTS = ["packages", "shells", "examples", "domains", "apps"]

/** 每个包内要清掉的目录 */
const TARGETS = [
  "node_modules",
  "dist",
  ".output",
  ".next",
  "dist-ssr",
  "dist-standalone",
]

function remove(target) {
  if (!fs.existsSync(target)) return false
  fs.rmSync(target, { recursive: true, force: true })
  console.log(`removed  ${path.relative(ROOT, target)}`)
  return true
}

function main() {
  let count = 0

  for (const root of PACKAGE_ROOTS) {
    const dir = path.join(ROOT, root)
    if (!fs.existsSync(dir)) continue
    for (const pkg of fs.readdirSync(dir)) {
      for (const target of TARGETS) {
        if (remove(path.join(dir, pkg, target))) count++
      }
    }
  }

  if (remove(path.join(ROOT, "node_modules"))) count++

  // CLI 构建产物（build:exe:* 落仓库根 bin/；npm 发布 bundle 落 innate-fe-cli/bin/）
  if (remove(path.join(ROOT, "bin"))) count++
  if (remove(path.join(ROOT, "innate-fe-cli", "bin"))) count++

  // docmd 文档站产物
  if (remove(path.join(ROOT, "docs-site"))) count++

  console.log(count === 0 ? "nothing to clean" : `cleaned ${count} path(s)`)
}

main()
