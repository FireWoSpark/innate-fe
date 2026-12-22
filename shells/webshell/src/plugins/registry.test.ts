import { describe, expect, it } from "vitest"
import type { WebDomain } from "@innate/web-domain"
import { createWebDomain } from "@innate/web-domain"
import type { IframePluginManifest } from "./types"
import { buildRegistry } from "./registry"

function fixtureDomain(): WebDomain {
  return createWebDomain("showcase-demo")
    .addRoute("app", (parent) => parent as never)
    .addCapability("nav", {
      label: "Showcase Demo",
      path: "/showcase-demo",
      icon: "Plug",
      order: 10,
    })
    .addCapability("homeTile", {
      title: "Showcase Demo",
      description: "d",
      path: "/showcase-demo",
    })
    .build()
}

function fixtureIframe(): IframePluginManifest {
  return {
    protocol: "innate.web-plugin.v1",
    id: "example-external",
    name: "Example External App",
    runtime: "iframe",
    iframeSrc: "http://localhost:5501/index.html",
    origins: ["http://localhost:5501"],
    nav: { label: "External Demo", order: 90 },
  }
}

describe("buildRegistry — flag 联动", () => {
  it("flag 开：domain + iframe 均进入 nav 与 tiles", () => {
    const r = buildRegistry([fixtureDomain()], [fixtureIframe()], {
      "showcase-demo": true,
      "example-external": true,
    })
    expect(r.shellNavItems.map((i) => i.id)).toEqual([
      "showcase-demo",
      "example-external",
    ])
    expect(r.shellHomeTiles.map((t) => t.id)).toEqual([
      "showcase-demo",
      "example-external",
    ])
    expect(r.enabledDomains).toHaveLength(1)
  })

  it("L2 overlay 关 domain：nav / tile / enabledDomains 同时空，allDomains 仍保留", () => {
    const on = buildRegistry([fixtureDomain()], [fixtureIframe()], {
      "showcase-demo": true,
      "example-external": true,
    })
    const off = buildRegistry([fixtureDomain()], [fixtureIframe()], {
      "showcase-demo": false,
      "example-external": true,
    })
    expect(on.shellNavItems.map((i) => i.id)).toContain("showcase-demo")
    expect(off.shellNavItems.map((i) => i.id)).not.toContain("showcase-demo")
    expect(off.shellHomeTiles.map((t) => t.id)).not.toContain("showcase-demo")
    expect(off.enabledDomains).toHaveLength(0)
    expect(off.allDomains).toHaveLength(1)
  })

  it("缺键视为未进包（不启用）", () => {
    const r = buildRegistry([fixtureDomain()], [fixtureIframe()], {})
    expect(r.enabledDomains).toHaveLength(0)
    expect(r.enabledIframePlugins).toHaveLength(0)
    expect(r.shellNavItems).toHaveLength(0)
  })

  it("翻 flag 关 iframe：插件从 nav/tiles 消失", () => {
    const off = buildRegistry([fixtureDomain()], [fixtureIframe()], {
      "showcase-demo": true,
      "example-external": false,
    })
    expect(off.shellNavItems.map((i) => i.id)).toEqual(["showcase-demo"])
    expect(off.enabledIframePlugins).toHaveLength(0)
    expect(off.allIframePlugins).toHaveLength(1)
  })

  it("排序：order 升序、缺省 100、同序按 label", () => {
    const a = createWebDomain("a")
      .addCapability("nav", { label: "B-item", path: "/b" })
      .build()
    const b = createWebDomain("b")
      .addCapability("nav", { label: "A-item", path: "/a", order: 1 })
      .build()
    const r = buildRegistry([a, b], [], { a: true, b: true })
    expect(r.shellNavItems.map((i) => i.label)).toEqual(["A-item", "B-item"])
  })

  it("透传 group；navItems 多入口", () => {
    const d = createWebDomain("admin")
      .addCapability("navItems", [
        { label: "Dash", path: "/admin", order: 10, group: "管理" },
        { label: "Set", path: "/admin/settings", order: 20, group: "管理" },
      ])
      .build()
    const iframe = {
      ...fixtureIframe(),
      nav: { label: "Ext", order: 90, group: "工具" },
    }
    const r = buildRegistry([d], [iframe], {
      admin: true,
      "example-external": true,
    })
    expect(
      r.shellNavItems.map((i) => ({ label: i.label, group: i.group }))
    ).toEqual([
      { label: "Dash", group: "管理" },
      { label: "Set", group: "管理" },
      { label: "Ext", group: "工具" },
    ])
  })

  it("首页 tiles 继承导航的 group / order，与侧栏使用同一分组数据", () => {
    const d = createWebDomain("grouped")
      .addCapability("nav", {
        label: "Grouped",
        path: "/grouped",
        order: 20,
        group: "业务",
      })
      .addCapability("homeTile", {
        title: "Grouped",
        description: "d",
        path: "/grouped",
      })
      .build()
    const iframe = {
      ...fixtureIframe(),
      nav: { label: "Ext", order: 90, group: "工具" },
    }
    const r = buildRegistry([d], [iframe], {
      grouped: true,
      "example-external": true,
    })

    expect(
      r.shellHomeTiles.map((tile) => ({
        id: tile.id,
        order: tile.order,
        group: tile.group,
      }))
    ).toEqual([
      { id: "grouped", order: 20, group: "业务" },
      { id: "example-external", order: 90, group: "工具" },
    ])
  })
})
