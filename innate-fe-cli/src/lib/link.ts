/**
 * 目录链接工具。
 *
 * **打包面已不再建链接**（gen 复制 domain 进 `domains/`，见 packaging.ts
 * copyDomainDir 的注释）；本文件留给两件事：单测造「链接成员」夹具
 * （lockfile 对链接打包面的识别仍要兼容），以及遗留链接的读写语义。
 *
 * **为什么不用普通符号链接**：Windows 创建 symlink（`type: "dir"`）需要
 * `SeCreateSymbolicLinkPrivilege`（开发者模式或管理员），普通开发机上直接
 * `EPERM`。目录**联接（junction）**不需要该权限，而且对 Node 来说语义一致：
 *
 * - `lstatSync(junction).isSymbolicLink()` → true（「链接成员」判断照常成立）
 * - `readlinkSync(junction)` → 返回目标路径
 * - `rmSync(junction, { recursive: true })` → 只删链接，**不碰目标目录**
 *
 * 所以 Windows 走 junction、POSIX 走 symlink，且不要求开发者模式。
 */
import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

/** 目录链接的类型：Windows 用 junction，其余用符号链接。 */
export type DirLinkType = "junction" | "dir"

export function dirLinkType(): DirLinkType {
  return process.platform === "win32" ? "junction" : "dir"
}

/**
 * 建目录链接。成功返回 true；失败返回 false（调用方走复制兜底）。
 * 不抛异常 —— 「建不了链接」是常态兜底路径，不是错误。
 */
export function tryLinkDir(target: string, linkPath: string): boolean {
  try {
    symlinkSync(resolve(target), linkPath, dirLinkType())
    return true
  } catch {
    return false
  }
}

let fileSymlinkSupported: boolean | undefined

/**
 * 当前平台能否建**文件**符号链接（Windows 需开发者模式或管理员）。
 *
 * junction 只能指向目录，文件链接与断链只能用 symlink —— 所以平台不支持时，
 * 相关用例应当跳过而不是假装通过。探测一次并缓存。
 */
export function canSymlinkFiles(): boolean {
  if (fileSymlinkSupported !== undefined) return fileSymlinkSupported
  const dir = mkdtempSync(join(tmpdir(), "fe-symprobe-"))
  const file = join(dir, "f")
  writeFileSync(file, "x")
  try {
    symlinkSync(file, join(dir, "l"))
    fileSymlinkSupported = true
  } catch {
    fileSymlinkSupported = false
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
  return fileSymlinkSupported
}
