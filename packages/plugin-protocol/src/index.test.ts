import { describe, expect, it } from "vitest"
import {
  DEFAULT_NAV_GROUP,
  DEFAULT_SHELL_DIR,
  groupNavItems,
  isDefaultNavGroup,
  lookupProfile,
  parsePackagingRegistry,
  parsePluginManifest,
  resolveNavItems,
  resolveShellDir,
  toIframeRuntimeManifest,
  validateIframeRuntimeManifest,
} from "./index"

describe("parsePluginManifest", () => {
  it("解析 kind=iframe", () => {
    const m = parsePluginManifest({
      protocol: "innate.plugin.v1",
      id: "web-showcase",
      kind: "iframe",
      category: "apps",
      version: "0.1.0",
      name: "UI Showcase",
      runtime: "iframe",
      iframeSrc: "http://localhost:4003/",
      origins: ["http://localhost:4003"],
      ui: { nav: { label: "UI Showcase", icon: "LayoutGrid", order: 40 } },
    })
    expect(m.kind).toBe("iframe")
    if (m.kind !== "iframe") return
    const runtime = toIframeRuntimeManifest(m)
    expect(runtime.protocol).toBe("innate.web-plugin.v1")
    expect(runtime.iframeSrc).toBe("http://localhost:4003/")
    expect(validateIframeRuntimeManifest(runtime)).toEqual([])
  })

  it("相对路径缺 self 抛错", () => {
    expect(() =>
      parsePluginManifest({
        protocol: "innate.plugin.v1",
        id: "x",
        kind: "iframe",
        category: "apps",
        version: "0.1.0",
        runtime: "iframe",
        iframeSrc: "/plugins/x/index.html",
        origins: ["http://localhost:1"],
      })
    ).toThrow(/self/)
  })

  it("解析 kind=domain", () => {
    const m = parsePluginManifest({
      protocol: "innate.plugin.v1",
      id: "showcase-demo",
      kind: "domain",
      category: "examples",
      version: "0.1.0",
      entry: "src/index.ts",
    })
    expect(m.kind).toBe("domain")
  })

  it("解析 ui.nav.group", () => {
    const m = parsePluginManifest({
      protocol: "innate.plugin.v1",
      id: "showcase-demo",
      kind: "domain",
      category: "examples",
      version: "0.1.0",
      ui: {
        nav: { label: "Showcase", path: "/s", order: 10, group: "工具" },
      },
    })
    expect(m.ui?.nav?.group).toBe("工具")
  })

  it("解析 ui.navItems 且优先于 nav", () => {
    const m = parsePluginManifest({
      protocol: "innate.plugin.v1",
      id: "admin-tanstack",
      kind: "domain",
      category: "admin",
      version: "0.1.0",
      ui: {
        nav: { label: "Ignored", path: "/old" },
        navItems: [
          { label: "Dashboard", path: "/admin", order: 10, group: "管理" },
          {
            label: "Settings",
            path: "/admin/settings",
            order: 20,
            group: "管理",
          },
        ],
      },
    })
    const items = resolveNavItems(m.ui)
    expect(items).toHaveLength(2)
    expect(items[0]?.label).toBe("Dashboard")
    expect(items[0]?.group).toBe("管理")
  })

  it("无 nav / navItems 时 resolveNavItems 为空", () => {
    const m = parsePluginManifest({
      protocol: "innate.plugin.v1",
      id: "showcase-demo",
      kind: "domain",
      category: "examples",
      version: "0.1.0",
    })
    expect(resolveNavItems(m.ui)).toEqual([])
  })

  it("toIframeRuntimeManifest 透传 group（navItems 取首项）", () => {
    const m = parsePluginManifest({
      protocol: "innate.plugin.v1",
      id: "web-showcase",
      kind: "iframe",
      category: "apps",
      version: "0.1.0",
      runtime: "iframe",
      iframeSrc: "http://localhost:4003/",
      origins: ["http://localhost:4003"],
      ui: {
        navItems: [
          { label: "A", icon: "a", order: 1, group: "应用" },
          { label: "B", icon: "b", order: 2, group: "应用" },
        ],
      },
    })
    if (m.kind !== "iframe") return
    expect(toIframeRuntimeManifest(m).nav?.group).toBe("应用")
  })
})

describe("groupNavItems", () => {
  it("按 group 分组，默认组可识别，组内按 order", () => {
    const groups = groupNavItems([
      { label: "B", order: 20, group: "管理" },
      { label: "A", order: 10, group: "管理" },
      { label: "Home", order: 1 },
      { label: "Tool", order: 5, group: "工具" },
    ])
    expect(groups.map((g) => g.name)).toEqual([
      "管理",
      DEFAULT_NAV_GROUP,
      "工具",
    ])
    expect(groups[0]?.items.map((i) => i.label)).toEqual(["A", "B"])
    expect(isDefaultNavGroup(groups[1]!.name)).toBe(true)
  })
})

describe("parsePackagingRegistry / shell", () => {
  const base = {
    protocol: "innate.web-plugin.packaging.v1",
    version: 1,
    defaultProfile: "empty",
    profiles: {
      empty: { domains: [], iframes: [] },
      demo: {
        shell: "apps/custom-shell",
        domains: [{ id: "admin-tanstack" }],
        iframes: [],
      },
    },
  }

  it("缺省 shell 为 shells/webshell", () => {
    const reg = parsePackagingRegistry(base)
    const profile = lookupProfile(reg, "empty")
    expect(resolveShellDir(reg, profile)).toBe(DEFAULT_SHELL_DIR)
  })

  it("顶层 shell 生效", () => {
    const reg = parsePackagingRegistry({ ...base, shell: "shells/webshell" })
    expect(resolveShellDir(reg, lookupProfile(reg, "empty"))).toBe(
      "shells/webshell"
    )
  })

  it("profile.shell 覆盖顶层", () => {
    const reg = parsePackagingRegistry({
      ...base,
      shell: "shells/webshell",
    })
    expect(resolveShellDir(reg, lookupProfile(reg, "demo"))).toBe(
      "apps/custom-shell"
    )
  })

  it("条目可带 buildCommand（打包命令），缺省不带", () => {
    const reg = parsePackagingRegistry({
      ...base,
      profiles: {
        empty: { domains: [], iframes: [] },
        demo: {
          domains: [
            { id: "dsh", from: "examples/dsh", buildCommand: "pnpm run gen" },
          ],
          iframes: [{ id: "wandesk-ui", buildCommand: "pnpm build:static" }],
        },
      },
    })
    const profile = lookupProfile(reg, "demo")
    expect(profile.domains[0]).toEqual({
      id: "dsh",
      from: "examples/dsh",
      buildCommand: "pnpm run gen",
    })
    expect(profile.iframes[0]).toEqual({
      id: "wandesk-ui",
      buildCommand: "pnpm build:static",
    })
    expect(lookupProfile(reg, "empty").domains).toEqual([])
  })

  it("buildCommand 必须是非空字符串", () => {
    expect(() =>
      parsePackagingRegistry({
        ...base,
        profiles: {
          empty: { domains: [], iframes: [] },
          bad: { domains: [{ id: "x", buildCommand: "" }], iframes: [] },
        },
      })
    ).not.toThrow() // 空串按缺省处理，不报错
    expect(
      parsePackagingRegistry({
        ...base,
        profiles: {
          empty: { domains: [], iframes: [] },
          bad: { domains: [{ id: "x", buildCommand: "" }], iframes: [] },
        },
      }).profiles.bad.domains[0]
    ).toEqual({ id: "x" })
  })
})
