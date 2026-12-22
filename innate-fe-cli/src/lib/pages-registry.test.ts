import { describe, expect, it } from "bun:test"
import { normalizeGithubRepo, parseDomainPagesRegistry } from "./pages-registry"

const sample = `
protocol: innate.domain-pages.v1
version: 1
template:
  repo: https://github.com/variableway/innate-fe-templates.git
  release: pages-kit
  shell: writing-shell.zip
site:
  title: Innate WIP
  defaultPath: /
  home: ./pages/home.md
domains:
  - id: writing
    content: ./content
pages:
  outDir: site
`

describe("parseDomainPagesRegistry", () => {
  it("解析 innate-wip 文稿仓登记", () => {
    const reg = parseDomainPagesRegistry(sample)
    expect(reg.template.repo).toBe("variableway/innate-fe-templates")
    expect(reg.template.release).toBe("pages-kit")
    expect(reg.site).toEqual({
      title: "Innate WIP",
      defaultPath: "/",
      home: "./pages/home.md",
    })
    expect(reg.domains).toEqual([
      {
        id: "writing",
        content: "./content",
        mount: "content",
        path: "/writing",
      },
    ])
    expect(reg.pages.outDir).toBe("site")
  })

  it("忽略遗留的 site.landing", () => {
    const reg = parseDomainPagesRegistry(`protocol: innate.domain-pages.v1
version: 1
template:
  repo: variableway/innate-fe-templates
site:
  home: ./pages/home.md
  landing: ./pages/landing.md
domains:
  - id: writing
`)
    expect(reg.site.home).toBe("./pages/home.md")
    expect("landing" in reg.site).toBe(false)
  })

  it("拒绝缺少 site.home", () => {
    expect(() =>
      parseDomainPagesRegistry(`protocol: innate.domain-pages.v1
version: 1
template:
  repo: variableway/innate-fe-templates
domains:
  - id: writing
`)
    ).toThrow(/site\.home/)
  })

  it("拒绝 webshell 选包协议", () => {
    expect(() =>
      parseDomainPagesRegistry(
        "protocol: innate.web-plugin.packaging.v1\nversion: 1\n"
      )
    ).toThrow(/innate.domain-pages.v1/)
  })
})

describe("normalizeGithubRepo", () => {
  it("去掉 github URL 与 .git", () => {
    expect(normalizeGithubRepo("variableway/innate-fe-templates")).toBe(
      "variableway/innate-fe-templates"
    )
    expect(
      normalizeGithubRepo(
        "https://github.com/variableway/innate-fe-templates.git"
      )
    ).toBe("variableway/innate-fe-templates")
  })
})
