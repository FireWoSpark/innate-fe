import { afterAll, beforeAll, describe, expect, it } from "bun:test"
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import {
  catalogIframePlugins,
  IFRAME_PLUGIN_SCAN_ROOTS,
  resolveCatalogRoots,
  scanCatalogPlugins,
  scanRepoIframePlugins,
  selectIframeRuntimeForProfile,
} from "./catalog"
import { loadPackagingRegistry, lookupProfile } from "./packaging"
import { clearRepoRoot, paths, setRepoRoot } from "../root"

const tmp = mkdtempSync(join(tmpdir(), "fe-cli-catalog-"))

// 与 dev-plan.test.ts 共享的 profile 仓库夹具（examples/* 已迁出）。
const FIXTURE_ROOT = join(import.meta.dir, "../../test-fixtures")

beforeAll(() => {
  // 「本仓」describe 的测试用 getRepoRoot() 命中夹具仓（框架仓只剩 empty profile）。
  setRepoRoot(FIXTURE_ROOT)
})

afterAll(() => {
  clearRepoRoot()
  rmSync(tmp, { recursive: true, force: true })
})

function writeIframePlugin(dir: string, id: string): void {
  mkdirSync(dir, { recursive: true })
  writeFileSync(
    join(dir, "plugin.json"),
    JSON.stringify({
      protocol: "innate.plugin.v1",
      id,
      kind: "iframe",
      category: "apps",
      version: "0.1.0",
      name: id,
      runtime: "iframe",
      iframeSrc: `http://localhost:4000/${id}`,
      origins: [`http://localhost:4000`],
    })
  )
}

describe("iframe plugin.json 扫描根", () => {
  it("固定 apps/ + e2e 夹具，不读 yaml", () => {
    expect([...IFRAME_PLUGIN_SCAN_ROOTS]).toEqual([
      "apps",
      "shells/webshell/e2e/fixtures",
    ])
    const roots = resolveCatalogRoots("/repo")
    // 路径用平台分隔符（Windows 上是 \）
    expect(roots).toEqual([
      resolve("/repo", "apps"),
      resolve("/repo", "shells/webshell/e2e/fixtures"),
    ])
  })

  it("扫一层子目录的 plugin.json，夹具与 apps 都能命中", () => {
    const apps = join(tmp, "apps")
    const fixtures = join(tmp, "shells/webshell/e2e/fixtures")
    writeIframePlugin(join(apps, "web-showcase"), "web-showcase")
    writeIframePlugin(join(fixtures, "example-external"), "example-external")
    mkdirSync(join(apps, "webshell"), { recursive: true })

    const found = scanCatalogPlugins([apps, fixtures], tmp).map(
      (p) => p.manifest.id
    )
    expect(found).toEqual(["example-external", "web-showcase"])
  })

  it("未知 iframe id 在具名 profile 上报错", () => {
    expect(() =>
      selectIframeRuntimeForProfile(
        "iframe-apps",
        [{ id: "missing-app" }],
        [],
        false
      )
    ).toThrow(/未知 id "missing-app"/)
  })
})

describe("scanRepoIframePlugins（本仓）", () => {
  it("只扫到 e2e 夹具：apps/ 为空，仓内插件走 profile 的 from", () => {
    const ids = catalogIframePlugins(scanRepoIframePlugins()).map(
      (p) => p.manifest.id
    )
    // apps/ 目前没有插件；examples/ 里的插件由 profile.from 指定，不在默认扫描根
    expect(ids).toEqual(["example-external"])
  })

  it("profile 的 from 能从 examples/ 加载 iframe 插件", () => {
    const packaging = loadPackagingRegistry(paths().yaml)
    const profile = lookupProfile(packaging, "iframe-one")
    const runtime = selectIframeRuntimeForProfile(
      "iframe-one",
      profile.iframes,
      scanRepoIframePlugins(),
      false
    )
    expect(runtime.map((m) => m.id)).toEqual(["web-showcase"])
  })
})
