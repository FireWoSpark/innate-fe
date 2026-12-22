import { afterAll, describe, expect, it } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { checkArtifact, parseReleaseArgs } from "./release"

const tmp = mkdtempSync(join(tmpdir(), "fe-cli-release-"))

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
})

describe("checkArtifact", () => {
  it("有根 index.html 才算产物就绪", () => {
    const dir = join(tmp, "ok")
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, "index.html"), "<html></html>")
    const res = checkArtifact(dir)
    expect(res.ok).toBe(true)
    expect(res.detail).toContain("index.html")
  })

  it("目录不存在 → 不就绪", () => {
    const res = checkArtifact(join(tmp, "missing"))
    expect(res.ok).toBe(false)
    expect(res.detail).toContain("不存在")
  })

  it("缺根 index.html → 不就绪（静态托管的硬要求）", () => {
    const dir = join(tmp, "empty")
    mkdirSync(dir, { recursive: true })
    writeFileSync(join(dir, "other.html"), "x")
    const res = checkArtifact(dir)
    expect(res.ok).toBe(false)
    expect(res.detail).toContain("index.html")
  })
})

describe("parseReleaseArgs", () => {
  it("默认目标是 static", () => {
    expect(parseReleaseArgs([]).to).toBe("static")
  })

  it("解析 profile 与目标", () => {
    const flags = parseReleaseArgs(["--profile", "empty", "--to", "pages"])
    expect(flags.profile).toBe("empty")
    expect(flags.to).toBe("pages")
  })
})
