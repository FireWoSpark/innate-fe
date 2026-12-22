/**
 * pnpm-lock.yaml 与打包面（domains/）的一致性。
 *
 * `domains/*` 是 pnpm workspace 的**成员目录**：gen 把 domain 复制进打包面时，
 * pnpm 会往 lockfile 的 importers 里写一条；domain 移出后要再跑一次 install
 * 才会摘掉。漏了这一步，入库的 lockfile 就记着一个克隆时不存在的目录，
 * `pnpm install --frozen-lockfile` 会直接失败（domains/ 是生成物，gitignore）。
 *
 * pnpm 12 的 lockfile 是**多个 YAML 文档**：根项目的 importers 在第一个文档，
 * workspace 成员的 importers 在后面的文档里。所以要逐文档取 importers。
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs"
import { join } from "node:path"

/** 从 lockfile 文本里取出所有 importer 键（跨 YAML 文档）。 */
export function lockfileImporters(text: string): string[] {
  const out: string[] = []
  for (const doc of text.split(/^---$/m)) {
    let parsed: unknown
    try {
      parsed = Bun.YAML.parse(doc)
    } catch {
      continue
    }
    if (!parsed || typeof parsed !== "object") continue
    const importers = (parsed as { importers?: unknown }).importers
    if (!importers || typeof importers !== "object") continue
    out.push(...Object.keys(importers as Record<string, unknown>))
  }
  return out
}

/** lockfile 里记着的打包面成员（`domains/<id>`）。 */
export function packagingMembersInLockfile(text: string): string[] {
  return lockfileImporters(text)
    .filter((k) => k.startsWith("domains/"))
    .sort()
}

/**
 * 当前磁盘上打包面里的成员（`domains/<id>` 形式的键）。
 *
 * gen 优先把 domain **符号链接**进打包面（copyDomainDir），而 Dirent.isDirectory()
 * 是 lstat 语义、对 symlink 一律 false——直接用会把链接成员全部漏计，
 * `lockfileMatchesPackaging` 永远不一致、每次 gen 都触发多余的 pnpm install。
 * 所以 symlink 要再用 statSync 追到目标判断。
 */
export function currentPackagingMembers(domainsDir: string): string[] {
  if (!existsSync(domainsDir)) return []
  return readdirSync(domainsDir, { withFileTypes: true })
    .filter(
      (e) =>
        !e.name.startsWith(".") && isDirectoryEntry(join(domainsDir, e.name), e)
    )
    .map((e) => `domains/${e.name}`)
    .sort()
}

/** 目录或「指向目录的符号链接」才算打包面成员；断链 / 指向文件的链接不算。 */
function isDirectoryEntry(
  abs: string,
  entry: { isDirectory(): boolean; isSymbolicLink?(): boolean }
): boolean {
  if (entry.isDirectory()) return true
  if (!entry.isSymbolicLink?.()) return false
  try {
    return statSync(abs).isDirectory()
  } catch {
    return false // 断链
  }
}

/**
 * lockfile 与打包面是否一致。打包面成员集合和 lockfile importers 里的
 * `domains/*` 集合必须完全相同——多一个少一个都算不一致。
 */
export function lockfileMatchesPackaging(
  lockText: string,
  domainsDir: string
): boolean {
  const inLock = packagingMembersInLockfile(lockText)
  const onDisk = currentPackagingMembers(domainsDir)
  return (
    inLock.length === onDisk.length && inLock.every((k, i) => k === onDisk[i])
  )
}
