import { afterAll, describe, expect, it } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import { detectRepoRoot, paths } from "./root"

const tmp = mkdtempSync(join(tmpdir(), "innate-fe-cli-root-"))

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
})

describe("detectRepoRoot", () => {
  it("向上找到 plugins.registry.yaml", () => {
    const repo = join(tmp, "repo")
    const nested = join(repo, "shells", "webshell")
    mkdirSync(nested, { recursive: true })
    writeFileSync(join(repo, "plugins.registry.yaml"), "protocol: x\n")
    expect(detectRepoRoot(nested)).toBe(repo)
  })
})

describe("paths", () => {
  it("相对仓库根拼出约定目录（缺省壳 shells/webshell）", () => {
    const root = resolve(tmp, "fake-root")
    const p = paths(root)
    expect(p.yaml).toBe(join(root, "plugins.registry.yaml"))
    expect(p.domains).toBe(join(root, "domains"))
    expect(p.pluginsOut).toBe(join(root, "shells/webshell/src/plugins"))
    expect(p.genOut).toBe(join(root, "shells/webshell/src/gen"))
  })

  it("shellDir 覆盖接缝路径", () => {
    const root = resolve(tmp, "fake-root")
    const p = paths(root, "apps/custom-shell")
    expect(p.genOut).toBe(join(root, "apps/custom-shell/src/gen"))
    expect(p.webshell).toBe(join(root, "apps/custom-shell"))
  })
})
