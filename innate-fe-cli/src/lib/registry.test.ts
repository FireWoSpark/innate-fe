import { afterAll, describe, expect, it } from "bun:test"
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  checkGenerated,
  expectedDomainIdsForCheck,
  extractIframeIdsFromSource,
  generateModules,
  generateSiteFeatures,
  generateStyles,
  packedFeatureIds,
  packedIdsForProfile,
  includePluginFileDomains,
  scanDomains,
  selectDomainsForProfile,
  writeGenerated,
} from "./registry"
import { parsePackagingRegistry } from "./packaging"

const fixtureRoot = mkdtempSync(join(tmpdir(), "gen-registry-"))

afterAll(() => {
  rmSync(fixtureRoot, { recursive: true, force: true })
})

function makeDomain(
  root: string,
  dir: string,
  name: string,
  extra: Record<string, unknown> = {},
  withStyles = true
) {
  const pkg = { name, ...extra } as Record<string, unknown>
  if (withStyles) {
    pkg.exports = {
      ".": "./src/index.ts",
      "./globals.css": "./src/globals.css",
    }
  }
  mkdirSync(join(root, dir), { recursive: true })
  writeFileSync(join(root, dir, "package.json"), JSON.stringify(pkg))
  mkdirSync(join(root, dir, "src"), { recursive: true })
  writeFileSync(
    join(root, dir, "src/index.ts"),
    "export const webDomain = {} as never\n"
  )
  if (withStyles) {
    writeFileSync(join(root, dir, "src/globals.css"), "/* domain */\n")
  }
}

describe("scanDomains", () => {
  it("扫描合法 domain 并跳过非法项", () => {
    makeDomain(fixtureRoot, "alpha", "@innate/domain-alpha")
    makeDomain(fixtureRoot, "beta", "@innate/domain-beta", { pluginOrder: 1 })
    makeDomain(fixtureRoot, "not-domain", "@innate/something-else")
    mkdirSync(join(fixtureRoot, "empty-dir"), { recursive: true })

    const domains = scanDomains(fixtureRoot)
    expect(domains.map((d) => d.id)).toEqual(["beta", "alpha"])
    expect(domains[0]).toMatchObject({
      id: "beta",
      packageName: "@innate/domain-beta",
    })
    expect(domains[1].hasStyles).toBe(true)
  })

  it("无 styles 出口的 domain 不进样式聚合", () => {
    const root2 = mkdtempSync(join(tmpdir(), "gen-registry-2-"))
    try {
      makeDomain(root2, "plain", "@innate/domain-plain", {}, false)
      const [domain] = scanDomains(root2)
      expect(domain.hasStyles).toBe(false)
      const styles = generateStyles(scanDomains(root2), join(root2, "out"))
      expect(styles).not.toContain("globals.css")
      expect(styles).toContain("@source")
      expect(styles).toContain("plain/src")
    } finally {
      rmSync(root2, { recursive: true, force: true })
    }
  })
})

describe("generateModules / generateStyles", () => {
  it("产出打包面相对路径 import（不写包名依赖）", () => {
    makeDomain(fixtureRoot, "alpha", "@innate/domain-alpha")
    const domains = scanDomains(fixtureRoot).filter(
      (d) => d.id === "alpha" || d.id === "beta"
    )
    const outDir = join(fixtureRoot, "out")
    const modules = generateModules(domains, outDir)
    expect(modules).toContain("webDomain as alpha")
    expect(modules).toContain("../alpha/src/index.ts")
    expect(modules).not.toContain("@innate/domain-alpha")
    expect(modules).toContain(
      "export const webModules: readonly WebDomain[] = ["
    )

    const styles = generateStyles(domains, outDir)
    expect(styles).toContain("../alpha/src/globals.css")
    expect(styles).toContain('@source "../alpha/src"')
    expect(styles.startsWith("/* @generated")).toBe(true)
  })

  it("连字符 id 转 camelCase 标识符", () => {
    const root3 = mkdtempSync(join(tmpdir(), "gen-registry-3-"))
    try {
      makeDomain(root3, "multi-word", "@innate/domain-multi-word")
      const modules = generateModules(scanDomains(root3), join(root3, "out"))
      expect(modules).toContain("webDomain as multiWord")
    } finally {
      rmSync(root3, { recursive: true, force: true })
    }
  })
})

describe("generateSiteFeatures / packedFeatureIds", () => {
  it("空打包面写出空 modules 与空 packed features", () => {
    const modules = generateModules([], join(fixtureRoot, "empty-out"))
    expect(modules).toContain(
      "export const webModules: readonly WebDomain[] = [\n]"
    )
    expect(modules).not.toContain("webDomain as")
    expect(generateSiteFeatures([])).toContain(
      "export const packedSiteFeatures: Record<string, boolean> = {\n}"
    )
  })

  it("packed ids 排序后全 true，含 iframe", () => {
    const features = generateSiteFeatures(["example-external", "showcase-demo"])
    expect(features).toContain('"example-external": true')
    expect(features).toContain('"showcase-demo": true')
    expect(features.indexOf("example-external")).toBeLessThan(
      features.indexOf("showcase-demo")
    )
  })

  it("合并 domain + iframe + static", () => {
    expect(
      packedFeatureIds(
        [{ id: "a" } as never, { id: "b" } as never],
        ["iframe-x"],
        ["static-y"]
      )
    ).toEqual(["a", "b", "iframe-x", "static-y"])
  })
})

describe("all profile", () => {
  const ALL_YAML = `
protocol: innate.web-plugin.packaging.v1
version: 1
defaultProfile: demo
profiles:
  demo:
    domains:
      - id: listed-only
        from: examples/listed-only
    iframes:
      - id: example-external
  empty:
    domains: []
    iframes: []
`

  it("从 iframe-manifests 源码抽出 id", () => {
    const ids = extractIframeIdsFromSource(`
export const iframeManifests = [
  { protocol: "innate.web-plugin.v1", id: "example-external", runtime: "iframe" },
  { id: 'second-iframe', name: "Second" },
]
`)
    expect(ids).toEqual(["example-external", "second-iframe"])
  })

  it("packed ids 含打包面上每一个扫描到的 domain，外加 iframe/static", () => {
    const root = mkdtempSync(join(tmpdir(), "gen-all-profile-"))
    try {
      makeDomain(root, "listed-only", "@innate/domain-listed-only")
      makeDomain(root, "extra-keep", "@innate/domain-extra-keep")
      const outDir = join(root, "out")
      mkdirSync(outDir, { recursive: true })
      writeFileSync(
        join(outDir, "static-manifests.json"),
        JSON.stringify({ plugins: [{ id: "static-plugin" }] })
      )

      const yaml = parsePackagingRegistry(ALL_YAML)
      const domains = scanDomains(root)
      expect(domains.map((d) => d.id).sort()).toEqual([
        "extra-keep",
        "listed-only",
      ])

      const catalogIframeIds = ["example-external", "second-iframe"]
      const allIds = packedIdsForProfile(
        "all",
        yaml.profiles.demo!,
        domains,
        catalogIframeIds,
        outDir
      )
      expect(allIds).toContain("listed-only")
      expect(allIds).toContain("extra-keep")
      expect(allIds).toContain("example-external")
      expect(allIds).toContain("second-iframe")
      expect(allIds).toContain("static-plugin")
      for (const d of domains) {
        expect(allIds).toContain(d.id)
      }

      const demoIds = packedIdsForProfile(
        "demo",
        yaml.profiles.demo!,
        domains,
        catalogIframeIds,
        outDir
      )
      expect(demoIds).toContain("listed-only")
      expect(demoIds).not.toContain("extra-keep")
      expect(demoIds).toContain("example-external")
      expect(demoIds).not.toContain("second-iframe")
      expect(demoIds).toContain("static-plugin")

      const emptyIds = packedIdsForProfile(
        "empty",
        yaml.profiles.empty!,
        domains,
        catalogIframeIds,
        outDir
      )
      expect(emptyIds).toEqual([])
      expect(emptyIds).not.toContain("static-plugin")
      expect(emptyIds).not.toContain("listed-only")

      expect(
        selectDomainsForProfile("demo", yaml.profiles.demo!, domains).map(
          (d) => d.id
        )
      ).toEqual(["listed-only"])
      expect(
        selectDomainsForProfile("empty", yaml.profiles.empty!, domains)
      ).toEqual([])
      expect(
        includePluginFileDomains(
          selectDomainsForProfile("empty", yaml.profiles.empty!, domains),
          domains,
          ["listed-only"]
        ).map((d) => d.id)
      ).toEqual(["listed-only"])
      expect(
        selectDomainsForProfile("all", yaml.profiles.demo!, domains)
          .map((d) => d.id)
          .sort()
      ).toEqual(["extra-keep", "listed-only"])

      expect(
        expectedDomainIdsForCheck("all", yaml.profiles.demo!, domains)
      ).toEqual(domains.map((d) => d.id))
      expect(
        expectedDomainIdsForCheck("demo", yaml.profiles.demo!, domains)
      ).toEqual(["listed-only"])

      writeGenerated(domains, allIds, outDir)
      const allCheck = checkGenerated(
        domains,
        allIds,
        outDir,
        expectedDomainIdsForCheck("all", yaml.profiles.demo!, domains)
      )
      expect(allCheck.yamlExtras).toEqual([])
      expect(allCheck.diskExtras).toEqual([])
      expect(allCheck.mismatches).toEqual([])

      const demoDomains = selectDomainsForProfile(
        "demo",
        yaml.profiles.demo!,
        domains
      )
      const demoCheck = checkGenerated(
        demoDomains,
        demoIds,
        outDir,
        expectedDomainIdsForCheck("demo", yaml.profiles.demo!, domains)
      )
      expect(demoCheck.diskExtras).toEqual([])
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
})
