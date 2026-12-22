import { afterAll, describe, expect, it } from "bun:test"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { collectPluginFileArgs, manifestsFromFiles } from "./plugin-files"

const tmp = mkdtempSync(join(tmpdir(), "plugin-files-"))

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
})

describe("manifestsFromFiles", () => {
  it("解析 iframe plugin.json", () => {
    const file = join(tmp, "plugin.json")
    writeFileSync(
      file,
      JSON.stringify({
        protocol: "innate.plugin.v1",
        id: "web-showcase",
        kind: "iframe",
        category: "apps",
        version: "0.1.0",
        runtime: "iframe",
        iframeSrc: "http://localhost:4003/",
        origins: ["http://localhost:4003"],
        ui: { nav: { label: "UI", group: "应用" } },
      })
    )
    const { iframes, domains } = manifestsFromFiles([file], tmp)
    expect(domains).toHaveLength(0)
    expect(iframes).toHaveLength(1)
    expect(iframes[0]?.runtime.nav?.group).toBe("应用")
  })

  it("校验失败指出路径", () => {
    const file = join(tmp, "bad.json")
    writeFileSync(file, JSON.stringify({ protocol: "nope" }))
    expect(() => manifestsFromFiles([file], tmp)).toThrow(/bad\.json/)
  })
})

describe("collectPluginFileArgs", () => {
  it("收集重复 flag", () => {
    expect(
      collectPluginFileArgs([
        "--profile",
        "empty",
        "--plugin-file",
        "a.json",
        "--plugin-file",
        "b.yaml",
      ])
    ).toEqual(["a.json", "b.yaml"])
  })
})
