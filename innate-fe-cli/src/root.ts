/**
 * 仓库根探测：独立 binary 不能靠 import.meta.dir 相对路径。
 * 优先 cwd 向上找 plugins.registry.yaml，其次从本文件位置向上。
 */
import { existsSync } from "node:fs"
import { join, resolve } from "node:path"
import { DEFAULT_SHELL_DIR } from "../../packages/plugin-protocol/src/index.ts"

export const REPO_ROOT_MARKER = "plugins.registry.yaml"

let cached: string | undefined

export function getRepoRoot(): string {
  if (cached) return cached
  cached = detectRepoRoot()
  return cached
}

/** 已通过 --root / setRepoRoot 设置的根；未设置返回 undefined，不触发探测、不抛错。 */
export function peekRepoRoot(): string | undefined {
  return cached
}

/** 目录是否为 base 仓根（含 plugins.registry.yaml）。 */
export function isRepoRootDir(dir: string): boolean {
  return existsSync(join(dir, REPO_ROOT_MARKER))
}

export function setRepoRoot(root: string): void {
  cached = resolve(root)
}

export function clearRepoRoot(): void {
  cached = undefined
}

function walk(start: string): string | undefined {
  let current = resolve(start)
  while (true) {
    if (existsSync(join(current, REPO_ROOT_MARKER))) return current
    const parent = resolve(current, "..")
    if (parent === current) return undefined
    current = parent
  }
}

export function detectRepoRoot(startDir: string = process.cwd()): string {
  const found = walk(startDir) ?? walk(import.meta.dir)
  if (!found) {
    throw new Error(
      `找不到仓库根（向上未找到 ${REPO_ROOT_MARKER}）。请在 innate-fe-base 仓库内运行，或传 --root。`
    )
  }
  return found
}

/**
 * 约定路径。`shellDir` 为相对 repo root 或绝对路径；缺省 {@link DEFAULT_SHELL_DIR}。
 */
export function paths(
  root: string = getRepoRoot(),
  shellDir: string = DEFAULT_SHELL_DIR
) {
  const shellAbs = resolve(root, shellDir)
  return {
    root,
    yaml: join(root, "plugins.registry.yaml"),
    domains: join(root, "domains"),
    shellDir: shellAbs,
    /** @deprecated 用 shellDir；保留别名兼容旧调用 */
    webshell: shellAbs,
    pluginsOut: join(shellAbs, "src/plugins"),
    genOut: join(shellAbs, "src/gen"),
    pluginsPublic: join(shellAbs, "public/plugins"),
    manifests: join(shellAbs, "src/plugins/static-manifests.json"),
    deploy: join(root, "deploy"),
  }
}
