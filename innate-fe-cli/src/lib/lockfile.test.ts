import { describe, expect, it } from "bun:test"
import {
  mkdtempSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  lockfileImporters,
  currentPackagingMembers,
  lockfileMatchesPackaging,
  packagingMembersInLockfile,
} from "./lockfile"
import { canSymlinkFiles, tryLinkDir } from "./link"

/** pnpm 12 的 lockfile 是两个 YAML 文档：根项目在第一个，workspace 成员在第二个。 */
const TWO_DOC_LOCKFILE = `---
lockfileVersion: '9.0'

importers:

  .:
    dependencies:
      react:
        specifier: ^18.2.0
        version: 18.3.1

packages:

  react@18.3.1:
    resolution: {integrity: sha512-x}

---
lockfileVersion: '9.0'

settings:
  autoInstallPeers: true

overrides:
  kysely: 0.28.17

importers:

  .:
    dependencies:
      react:
        specifier: ^18.2.0
        version: 18.3.1

  domains/admin-tanstack:
    dependencies:
      '@innate/ui':
        specifier: workspace:*
        version: link:../../packages/ui

  domains/feed:
    dependencies:
      '@innate/ui':
        specifier: workspace:*
        version: link:../../packages/ui

packages:

  react@18.3.1:
    resolution: {integrity: sha512-x}
`

describe("lockfile 与打包面的一致性", () => {
  it("跨 YAML 文档取 importer 键", () => {
    const importers = lockfileImporters(TWO_DOC_LOCKFILE)
    expect(importers).toContain(".")
    expect(importers).toContain("domains/admin-tanstack")
    expect(importers).toContain("domains/feed")
  })

  it("只挑出打包面成员", () => {
    expect(packagingMembersInLockfile(TWO_DOC_LOCKFILE)).toEqual([
      "domains/admin-tanstack",
      "domains/feed",
    ])
  })

  it("lockfile 与磁盘一致 → 匹配", () => {
    const dir = mkdtempSync(join(tmpdir(), "fe-lock-"))
    try {
      mkdirSync(join(dir, "admin-tanstack"))
      mkdirSync(join(dir, "feed"))
      expect(lockfileMatchesPackaging(TWO_DOC_LOCKFILE, dir)).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("lockfile 多记了已移出的成员 → 不匹配", () => {
    const dir = mkdtempSync(join(tmpdir(), "fe-lock-"))
    try {
      mkdirSync(join(dir, "admin-tanstack"))
      // feed 已从打包面移出，但 lockfile 还记着
      expect(lockfileMatchesPackaging(TWO_DOC_LOCKFILE, dir)).toBe(false)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("磁盘多出未记进 lockfile 的成员 → 不匹配", () => {
    const dir = mkdtempSync(join(tmpdir(), "fe-lock-"))
    try {
      mkdirSync(join(dir, "admin-tanstack"))
      mkdirSync(join(dir, "feed"))
      mkdirSync(join(dir, "making"))
      expect(lockfileMatchesPackaging(TWO_DOC_LOCKFILE, dir)).toBe(false)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("打包面与 lockfile 都干净 → 匹配", () => {
    const dir = mkdtempSync(join(tmpdir(), "fe-lock-"))
    try {
      const clean = `lockfileVersion: '9.0'\n\nimporters:\n\n  .:\n    dependencies: {}\n`
      expect(lockfileMatchesPackaging(clean, dir)).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("打包面目录不存在时视为空", () => {
    const dir = join(tmpdir(), "fe-lock-not-exist-12345")
    expect(currentPackagingMembers(dir)).toEqual([])
  })

  it("打包面里的点目录与文件不算成员", () => {
    const dir = mkdtempSync(join(tmpdir(), "fe-lock-"))
    try {
      mkdirSync(join(dir, ".staging"))
      writeFileSync(join(dir, "README.md"), "x")
      expect(currentPackagingMembers(dir)).toEqual([])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("指向目录的符号链接也算成员（gen 优先 symlink，Dirent.isDirectory 会漏）", () => {
    const dir = mkdtempSync(join(tmpdir(), "fe-lock-link-"))
    const target = mkdtempSync(join(tmpdir(), "fe-lock-link-target-"))
    try {
      mkdirSync(join(dir, "real-domain"))
      // Windows 用 junction（免开发者模式），POSIX 用符号链接
      expect(tryLinkDir(target, join(dir, "linked-domain"))).toBe(true)
      writeFileSync(join(target, "package.json"), "{}")
      writeFileSync(join(dir, "plain.txt"), "x")
      expect(currentPackagingMembers(dir)).toEqual(
        ["domains/linked-domain", "domains/real-domain"].sort()
      )
    } finally {
      rmSync(dir, { recursive: true, force: true })
      rmSync(target, { recursive: true, force: true })
    }
  })

  // junction 只能指向目录；文件链接与断链需要符号链接（Windows 需开发者模式/管理员）
  it.skipIf(!canSymlinkFiles())("指向文件 / 断链的符号链接不算成员", () => {
    const dir = mkdtempSync(join(tmpdir(), "fe-lock-link2-"))
    try {
      writeFileSync(join(dir, "a-file"), "x")
      symlinkSync(join(dir, "a-file"), join(dir, "to-file"))
      symlinkSync(join(dir, "no-such"), join(dir, "broken"))
      expect(currentPackagingMembers(dir)).toEqual([])
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
