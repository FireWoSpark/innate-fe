import { afterAll, describe, expect, it } from "bun:test"
import {
  existsSync,
  lstatSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { tryLinkDir } from "./link"
import {
  applyProfile,
  copyDomainDir,
  emptyPackagingSurface,
  lookupProfile,
  materializeDomain,
  parsePackagingRegistry,
  PACKAGING_PROTOCOL,
} from "./packaging"

const tmp = mkdtempSync(join(tmpdir(), "gen-packaging-"))

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
})

const SAMPLE_YAML = `
protocol: innate.web-plugin.packaging.v1
version: 1
defaultProfile: demo
profiles:
  demo:
    domains:
      - id: showcase-demo
        from: examples/showcase-demo
    iframes:
      - id: example-external
  empty:
    domains: []
    iframes: []
`

describe("parsePackagingRegistry", () => {
  it("解析 v1 yaml", () => {
    const reg = parsePackagingRegistry(SAMPLE_YAML)
    expect(reg.protocol).toBe(PACKAGING_PROTOCOL)
    expect(reg.version).toBe(1)
    expect(reg.defaultProfile).toBe("demo")
    expect(reg).not.toHaveProperty("catalog")
    expect(reg.profiles.demo?.domains[0]).toEqual({
      id: "showcase-demo",
      from: "examples/showcase-demo",
    })
    expect(reg.profiles.demo?.iframes.map((f) => f.id)).toEqual([
      "example-external",
    ])
    expect(reg.profiles.empty?.domains).toEqual([])
  })

  it("解析条目级 buildCommand（打包命令）", () => {
    const reg = parsePackagingRegistry(`
protocol: innate.web-plugin.packaging.v1
version: 1
defaultProfile: workbench
profiles:
  workbench:
    domains:
      - id: dsh
        from: examples/dsh
        buildCommand: pnpm run gen
    iframes:
      - id: wandesk-ui
        buildCommand: pnpm build:static
`)
    expect(reg.profiles.workbench?.domains[0]).toEqual({
      id: "dsh",
      from: "examples/dsh",
      buildCommand: "pnpm run gen",
    })
    expect(reg.profiles.workbench?.iframes[0]).toEqual({
      id: "wandesk-ui",
      buildCommand: "pnpm build:static",
    })
  })

  it("拒绝错误 protocol", () => {
    expect(() =>
      parsePackagingRegistry("protocol: nope\nversion: 1\nprofiles: {}\n")
    ).toThrow(/innate.web-plugin.packaging.v1/)
  })

  it("忽略 yaml 里遗留的 catalog 键", () => {
    const reg = parsePackagingRegistry(`${SAMPLE_YAML}
catalog:
  - should-not-be-read
`)
    expect(reg).not.toHaveProperty("catalog")
    expect(reg.profiles.demo?.iframes.map((f) => f.id)).toEqual([
      "example-external",
    ])
  })

  it("解析顶层与 profile shell", () => {
    const reg = parsePackagingRegistry(`protocol: innate.web-plugin.packaging.v1
version: 1
defaultProfile: empty
shell: shells/webshell
profiles:
  empty:
    domains: []
    iframes: []
  demo:
    shell: apps/custom-shell
    domains: []
    iframes: []
`)
    expect(reg.shell).toBe("shells/webshell")
    expect(reg.profiles.demo?.shell).toBe("apps/custom-shell")
  })
})

describe("copy / empty / applyProfile", () => {
  it("copy 进打包面，empty 在有原件时删除", () => {
    const from = join(tmp, "src-pkg")
    const domainsDir = join(tmp, "domains")
    mkdirSync(join(from, "src"), { recursive: true })
    writeFileSync(
      join(from, "package.json"),
      JSON.stringify({ name: "@innate/domain-demo" })
    )
    writeFileSync(join(from, "src/index.ts"), "export const webDomain = {}\n")

    const action = copyDomainDir(from, join(domainsDir, "demo"), from)
    expect(action).toBe("copied")
    // 必须是真实目录而不是链接：链接会让 pnpm frozen 检查把 workspace:* 判 outdated
    expect(lstatSync(join(domainsDir, "demo")).isSymbolicLink()).toBe(false)
    expect(existsSync(join(domainsDir, "demo", "src/index.ts"))).toBe(true)
    expect(existsSync(join(domainsDir, "demo", ".innate-packaging.json"))).toBe(
      true
    )
    expect(existsSync(join(from, ".innate-packaging.json"))).toBe(false)

    const { removed } = emptyPackagingSurface(
      [{ id: "demo", from }],
      domainsDir,
      tmp
    )
    expect(removed).toEqual(["demo"])
    expect(existsSync(join(domainsDir, "demo"))).toBe(false)
    expect(existsSync(from)).toBe(true)
  })

  it("empty 不会删除没有独立 from 的就地包", () => {
    const domainsDir = join(tmp, "inplace-domains")
    mkdirSync(join(domainsDir, "keep", "src"), { recursive: true })
    writeFileSync(
      join(domainsDir, "keep", "package.json"),
      JSON.stringify({ name: "@innate/domain-keep" })
    )
    writeFileSync(join(domainsDir, "keep", "src/index.ts"), "export {}\n")
    const { skipped } = emptyPackagingSurface([{ id: "keep" }], domainsDir, tmp)
    expect(skipped[0]?.id).toBe("keep")
    expect(existsSync(join(domainsDir, "keep"))).toBe(true)
  })

  it("dest 已存在时 materialize 默认 skip（保护就地改动）", () => {
    const repo = join(tmp, "repo-skip")
    const from = join(repo, "examples", "x")
    const dest = join(repo, "domains", "x")
    mkdirSync(join(from, "src"), { recursive: true })
    mkdirSync(join(dest, "src"), { recursive: true })
    writeFileSync(join(from, "src/index.ts"), "from\n")
    writeFileSync(join(dest, "src/index.ts"), "dest-inplace\n")
    const action = materializeDomain(
      { id: "x", from: "examples/x" },
      join(repo, "domains"),
      repo,
      { refresh: false }
    )
    expect(action).toBe("skipped")
    expect(readFileSync(join(dest, "src/index.ts"), "utf8")).toBe(
      "dest-inplace\n"
    )
  })

  it("buildCommand 在 from 源目录执行，产物随复制进打包面", () => {
    const repo = join(tmp, "repo-buildcmd")
    const from = join(repo, "examples", "x")
    const dest = join(repo, "domains", "x")
    mkdirSync(join(from, "src"), { recursive: true })
    writeFileSync(join(from, "src/index.ts"), "export {}\n")
    const action = materializeDomain(
      {
        id: "x",
        from: "examples/x",
        buildCommand:
          "bun -e \"require('fs').writeFileSync('built.txt', 'ok')\"",
      },
      join(repo, "domains"),
      repo,
      { refresh: false }
    )
    expect(action).toBe("copied")
    // 命令在 from 目录执行 → 产物落在 from，再随复制进打包面
    expect(existsSync(join(from, "built.txt"))).toBe(true)
    expect(existsSync(join(dest, "built.txt"))).toBe(true)
  })

  it("skip（dest 已在）时不执行 buildCommand", () => {
    const repo = join(tmp, "repo-buildcmd-skip")
    const from = join(repo, "examples", "x")
    const dest = join(repo, "domains", "x")
    mkdirSync(from, { recursive: true })
    mkdirSync(dest, { recursive: true })
    const action = materializeDomain(
      {
        id: "x",
        from: "examples/x",
        buildCommand:
          "bun -e \"require('fs').writeFileSync('built.txt', 'ok')\"",
      },
      join(repo, "domains"),
      repo,
      { refresh: false }
    )
    expect(action).toBe("skipped")
    expect(existsSync(join(from, "built.txt"))).toBe(false)
  })

  it("applyProfile empty 清掉有原件的包，demo 再 copy 回来", () => {
    const repo = join(tmp, "repo-profile")
    const from = join(repo, "examples", "showcase-demo")
    const dest = join(repo, "domains", "showcase-demo")
    mkdirSync(join(from, "src"), { recursive: true })
    writeFileSync(
      join(from, "package.json"),
      JSON.stringify({ name: "@innate/domain-showcase-demo" })
    )
    writeFileSync(join(from, "src/index.ts"), "export const webDomain = {}\n")
    mkdirSync(dest, { recursive: true })
    writeFileSync(join(dest, "stale.txt"), "old")

    const yaml = parsePackagingRegistry(SAMPLE_YAML)
    const emptied = applyProfile(yaml, "empty", join(repo, "domains"), repo)
    expect(emptied.removed).toContain("showcase-demo")
    expect(existsSync(dest)).toBe(false)

    const demoed = applyProfile(yaml, "demo", join(repo, "domains"), repo)
    expect(demoed.actions[0]?.action).toBe("copied")
    expect(existsSync(join(dest, "src/index.ts"))).toBe(true)
  })

  it("dest 是旧版链接时不 skip，自动重物化成复制", () => {
    const repo = join(tmp, "repo-migrate-link")
    const from = join(repo, "examples", "x")
    const dest = join(repo, "domains", "x")
    mkdirSync(join(from, "src"), { recursive: true })
    writeFileSync(join(from, "src/index.ts"), "from\n")
    mkdirSync(join(repo, "domains"), { recursive: true })
    // 旧版 gen 留下的链接（Windows junction / POSIX symlink，经 tryLinkDir 免 EPERM）
    expect(tryLinkDir(resolve(from), dest)).toBe(true)
    const action = materializeDomain(
      { id: "x", from: "examples/x" },
      join(repo, "domains"),
      repo,
      { refresh: false }
    )
    expect(action).toBe("copied")
    expect(lstatSync(dest).isSymbolicLink()).toBe(false)
    expect(readFileSync(join(dest, "src/index.ts"), "utf8")).toBe("from\n")
  })

  it("lookupProfile 接受未在 yaml 登记的内置 all", () => {
    const yaml = parsePackagingRegistry(SAMPLE_YAML)
    expect(yaml.profiles.all).toBeUndefined()
    expect(lookupProfile(yaml, "all")).toEqual({ domains: [], iframes: [] })
  })

  it("applyProfile all 不 copy、不删除，保留打包面上已有包", () => {
    const repo = join(tmp, "repo-all")
    const from = join(repo, "examples", "showcase-demo")
    const dest = join(repo, "domains", "showcase-demo")
    const extra = join(repo, "domains", "keep")
    mkdirSync(join(from, "src"), { recursive: true })
    writeFileSync(
      join(from, "package.json"),
      JSON.stringify({ name: "@innate/domain-showcase-demo" })
    )
    writeFileSync(join(from, "src/index.ts"), "export const webDomain = {}\n")
    mkdirSync(join(extra, "src"), { recursive: true })
    writeFileSync(
      join(extra, "package.json"),
      JSON.stringify({ name: "@innate/domain-keep" })
    )
    writeFileSync(join(extra, "src/index.ts"), "export {}\n")

    const yaml = parsePackagingRegistry(SAMPLE_YAML)
    const applied = applyProfile(yaml, "all", join(repo, "domains"), repo)
    expect(applied.removed).toEqual([])
    expect(applied.actions).toEqual([])
    expect(existsSync(dest)).toBe(false)
    expect(existsSync(extra)).toBe(true)

    const demoed = applyProfile(yaml, "demo", join(repo, "domains"), repo)
    expect(existsSync(join(dest, "src/index.ts"))).toBe(true)
    const allAgain = applyProfile(yaml, "all", join(repo, "domains"), repo)
    expect(allAgain.removed).toEqual([])
    expect(existsSync(join(dest, "src/index.ts"))).toBe(true)
    expect(existsSync(extra)).toBe(true)
  })
})
