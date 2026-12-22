import { afterAll, describe, expect, it } from "bun:test"
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createZip, crc32, extractZip } from "./zip"

const tmp = mkdtempSync(join(tmpdir(), "fe-cli-zip-"))

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
})

describe("crc32", () => {
  it("与已知值一致", () => {
    // "123456789" 的标准 CRC32
    expect(crc32(new TextEncoder().encode("123456789"))).toBe(0xcbf43926)
  })
})

describe("createZip / extractZip", () => {
  it("写出再读回，内容一致", () => {
    const zipPath = join(tmp, "roundtrip.zip")
    const outDir = join(tmp, "out")
    writeFileSync(
      zipPath,
      createZip([
        {
          name: "index.html",
          data: new TextEncoder().encode("<!doctype html>"),
        },
        {
          name: "assets/app.js",
          data: new TextEncoder().encode("console.log(1)"),
        },
      ])
    )
    const written = extractZip(zipPath, outDir)
    expect(written.sort()).toEqual(["assets/app.js", "index.html"])
    expect(readFileSync(join(outDir, "index.html"), "utf8")).toBe(
      "<!doctype html>"
    )
    expect(readFileSync(join(outDir, "assets/app.js"), "utf8")).toBe(
      "console.log(1)"
    )
  })

  it("拒绝路径逃逸的条目", () => {
    const zipPath = join(tmp, "escape.zip")
    const outDir = join(tmp, "escape-out")
    writeFileSync(
      zipPath,
      createZip([{ name: "../evil.txt", data: new TextEncoder().encode("x") }])
    )
    expect(() => extractZip(zipPath, outDir)).toThrow(/路径逃逸/)
    expect(existsSync(join(tmp, "evil.txt"))).toBe(false)
  })

  it("不是 zip 时报明确错误", () => {
    const bad = join(tmp, "bad.zip")
    writeFileSync(bad, "not a zip at all")
    expect(() => extractZip(bad, join(tmp, "bad-out"))).toThrow(
      /不是有效的 zip/
    )
  })
})
