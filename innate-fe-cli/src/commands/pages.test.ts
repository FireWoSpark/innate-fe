import { afterAll, describe, expect, it } from "bun:test"
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { overlayDomainContent, packPages } from "../commands/pages"
import { createZip } from "../lib/zip"

const tmp = mkdtempSync(join(tmpdir(), "innate-fe-cli-pages-"))

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
})

describe("overlayDomainContent", () => {
  it("复制 markdown 并写 index.json", () => {
    const vault = join(tmp, "overlay")
    mkdirSync(join(vault, "content", "demo", "nested"), { recursive: true })
    writeFileSync(join(vault, "content", "b.md"), "# b\n")
    writeFileSync(join(vault, "content", "a.md"), "# a\n")
    writeFileSync(
      join(vault, "content", "demo", "nested", "deep.md"),
      "# deep\n"
    )
    const dest = join(vault, "site", "content")
    expect(overlayDomainContent(vault, "./content", dest)).toEqual([
      "a.md",
      "b.md",
      "demo/nested/deep.md",
    ])
    expect(JSON.parse(readFileSync(join(dest, "index.json"), "utf8"))).toEqual({
      posts: ["a.md", "b.md", "demo/nested/deep.md"],
    })
    expect(existsSync(join(dest, "demo", "nested", "deep.md"))).toBe(true)
  })
})

describe("packPages", () => {
  it("解压 shell zip 并叠正文", () => {
    const vault = join(tmp, "pack")
    mkdirSync(join(vault, "content"), { recursive: true })
    writeFileSync(
      join(vault, "plugin.registry.yaml"),
      `protocol: innate.domain-pages.v1
version: 1
template:
  repo: variableway/innate-fe-templates
  release: pages-kit
  shell: writing-shell.zip
site:
  title: Innate WIP
  home: ./pages/home.md
domains:
  - id: writing
    content: ./content
pages:
  outDir: site
`
    )
    writeFileSync(
      join(vault, "content", "hello.md"),
      "---\ntitle: Hi\n---\nHi\n"
    )
    mkdirSync(join(vault, "pages"), { recursive: true })
    writeFileSync(join(vault, "pages", "home.md"), "# Home\n")

    const shellDir = join(tmp, "shell-src")
    mkdirSync(shellDir, { recursive: true })
    writeFileSync(
      join(shellDir, "index.html"),
      "<!doctype html><title>t</title>"
    )
    // 自己造 zip：不依赖外部 `zip` 命令（Windows 没有）
    writeFileSync(
      join(shellDir, "shell.zip"),
      createZip([
        {
          name: "index.html",
          data: Buffer.from("<!doctype html><title>t</title>", "utf8"),
        },
      ])
    )

    const out = packPages(vault, {
      dryRun: false,
      shell: join(shellDir, "shell.zip"),
      out: "site",
    })
    expect(out).toBe(join(vault, "site"))
    expect(existsSync(join(out, "index.html"))).toBe(true)
    expect(
      JSON.parse(readFileSync(join(out, "site.json"), "utf8"))
    ).toMatchObject({
      title: "Innate WIP",
      defaultPath: "/",
    })
    expect(existsSync(join(out, "content", "hello.md"))).toBe(true)
    expect(
      JSON.parse(readFileSync(join(out, "content", "index.json"), "utf8")).posts
    ).toEqual(["hello.md"])
  })
})
