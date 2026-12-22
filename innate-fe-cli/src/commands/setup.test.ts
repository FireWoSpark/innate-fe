import { afterAll, describe, expect, it } from "bun:test"
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseSetupArgs, writeRegistryNpmrc } from "./setup"

const tmp = mkdtempSync(join(tmpdir(), "fe-cli-setup-"))

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
})

describe("writeRegistryNpmrc", () => {
  it("写作用域行，保留其它行", () => {
    const dir = join(tmp, "a")
    mkdirSync(dir, { recursive: true })
    writeFileSync(
      join(dir, ".npmrc"),
      "registry=https://registry.npmmirror.com/\n",
      { flag: "w" }
    )
    const path = writeRegistryNpmrc(dir, "http://127.0.0.1:4873")
    const content = readFileSync(path, "utf8")
    expect(content).toContain("registry=https://registry.npmmirror.com/")
    expect(content).toContain("@innate:registry=http://127.0.0.1:4873")
  })

  it("重复写不会堆出多行作用域行", () => {
    const dir = join(tmp, "b")
    writeRegistryNpmrc(dir, "http://127.0.0.1:4873")
    writeRegistryNpmrc(dir, "http://127.0.0.1:4873")
    const content = readFileSync(join(dir, ".npmrc"), "utf8")
    const hits = content
      .split("\n")
      .filter((l) => l.trim().startsWith("@innate:registry="))
    expect(hits).toHaveLength(1)
  })

  it("换地址时替换旧的作用域行", () => {
    const dir = join(tmp, "c")
    writeRegistryNpmrc(dir, "http://127.0.0.1:4873")
    writeRegistryNpmrc(dir, "https://npm.internal.example")
    const content = readFileSync(join(dir, ".npmrc"), "utf8")
    expect(content).toContain("@innate:registry=https://npm.internal.example")
    expect(content).not.toContain("http://127.0.0.1:4873")
  })
})

describe("parseSetupArgs", () => {
  it("解析 registry / token / 开关", () => {
    const flags = parseSetupArgs([
      "--registry",
      "https://npm.internal.example/",
      "--token",
      "t0ken",
      "--skip-cli",
      "--skip-install",
      "--no-bun",
    ])
    expect(flags.registry).toBe("https://npm.internal.example")
    expect(flags.token).toBe("t0ken")
    expect(flags.skipCli).toBe(true)
    expect(flags.skipInstall).toBe(true)
    expect(flags.bun).toBe(false)
  })

  it("默认值：装 CLI、装依赖、装 bun", () => {
    const flags = parseSetupArgs([])
    expect(flags.skipCli).toBe(false)
    expect(flags.skipInstall).toBe(false)
    expect(flags.bun).toBe(true)
    expect(flags.registry).toBe("http://127.0.0.1:4873")
  })
})
