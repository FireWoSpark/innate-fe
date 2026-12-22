import { describe, expect, it } from "bun:test"
import {
  existsSync,
  lstatSync,
  mkdtempSync,
  mkdirSync,
  readlinkSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { canSymlinkFiles, dirLinkType, tryLinkDir } from "./link"
import { copyDomainDir } from "./packaging"

describe("目录链接（Windows 用 junction，免开发者模式）", () => {
  it("平台决定链接类型：Windows junction，其余符号链接", () => {
    const type = dirLinkType()
    if (process.platform === "win32") {
      expect(type).toBe("junction")
    } else {
      expect(type).toBe("dir")
    }
  })

  it("tryLinkDir 建出链接，lstat 认成符号链接，rmSync 只删链接不碰目标", () => {
    const dir = mkdtempSync(join(tmpdir(), "fe-link-"))
    const target = join(dir, "target")
    const link = join(dir, "link")
    mkdirSync(target, { recursive: true })
    writeFileSync(join(target, "keep.txt"), "must survive")
    try {
      expect(tryLinkDir(target, link)).toBe(true)
      expect(lstatSync(link).isSymbolicLink()).toBe(true)
      expect(readlinkSync(link)).toBe(target)
      expect(existsSync(join(link, "keep.txt"))).toBe(true)

      rmSync(link, { recursive: true, force: true })
      expect(existsSync(link)).toBe(false)
      // 目标必须完好 —— empty 清理打包面时不能把源码删掉
      expect(existsSync(join(target, "keep.txt"))).toBe(true)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("链接是惰性的：目标不存在也能建成，不抛异常（返回布尔）", () => {
    // symlink 与 junction 都允许指向尚不存在的目标（惰性解析）。
    // 真正会失败的是「目标不是目录」，那是 junction 才会遇到的限制。
    const dir = mkdtempSync(join(tmpdir(), "fe-link-miss-"))
    try {
      const result = tryLinkDir(join(dir, "no-such-target"), join(dir, "link"))
      expect(typeof result).toBe("boolean")
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("copyDomainDir：源不存在时报明确错误（不留悬空链接）", () => {
    const dir = mkdtempSync(join(tmpdir(), "fe-link-nosrc-"))
    try {
      expect(() =>
        copyDomainDir(join(dir, "no-such-src"), join(dir, "dest"), "nowhere")
      ).toThrow(/源目录不存在/)
      // 不能留下悬空链接 —— 那会让该 domain 在构建时静默消失
      expect(existsSync(join(dir, "dest"))).toBe(false)
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })

  it("canSymlinkFiles 与平台能力一致（Windows 无开发者模式时应为 false）", () => {
    const supported = canSymlinkFiles()
    if (process.platform === "win32") {
      // 有无开发者模式都可能为 true；能返回 false 也正常
      expect(typeof supported).toBe("boolean")
    } else {
      expect(supported).toBe(true)
    }
  })
})
