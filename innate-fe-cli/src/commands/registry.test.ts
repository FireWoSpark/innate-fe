import { afterAll, describe, expect, it } from "bun:test"
import {
  existsSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import {
  CLI_PACKAGE_DIR,
  CLI_PACKAGE_NAME,
  compareVersions,
  discoverPublishablePackages,
  discoverRootPublishables,
  ensureCliBundle,
  latestPublishedVersion,
  mergeNpmrc,
  mergePackageMeta,
  mergeStorage,
  renderConsumerNpmrcLine,
  renderVerdaccioConfig,
  resolveBootstrap,
  isPublishConflictOutput,
  rewriteManifestForPublish,
  topoSortPackages,
  verdaccioDir,
  type PublishablePackage,
} from "./registry"

const tmp = mkdtempSync(join(tmpdir(), "fe-cli-registry-"))

afterAll(() => {
  rmSync(tmp, { recursive: true, force: true })
})

function writePkg(
  packagesDir: string,
  dir: string,
  pkg: Record<string, unknown>
): void {
  mkdirSync(join(packagesDir, dir), { recursive: true })
  writeFileSync(join(packagesDir, dir, "package.json"), JSON.stringify(pkg))
}

describe("verdaccio 配置与 npmrc 渲染", () => {
  it("config 包含 @innate 作用域与 npmjs 代理", () => {
    const cfg = renderVerdaccioConfig(verdaccioDir())
    expect(cfg).toContain('"@innate/*"')
    expect(cfg).toContain("https://registry.npmjs.org/")
    expect(cfg).toContain("publish: $authenticated")
  })

  it("config 的 storage / htpasswd 指向给定的全局状态目录", () => {
    const cfg = renderVerdaccioConfig("/home/u/.innate-fe-cli/verdaccio")
    expect(cfg).toContain("storage: /home/u/.innate-fe-cli/verdaccio/storage")
    expect(cfg).toContain("file: /home/u/.innate-fe-cli/verdaccio/htpasswd")
  })

  it("config 把 API token 有效期拉长（默认 7d，过期后发布就是 401）", () => {
    const cfg = renderVerdaccioConfig("/g")
    expect(cfg).toContain("expiresIn: 30d")
  })

  it("windows 路径分隔符转成 /", () => {
    const cfg = renderVerdaccioConfig("C:\\Users\\u\\.innate-fe-cli\\verdaccio")
    expect(cfg).toContain("C:/Users/u/.innate-fe-cli/verdaccio/storage")
    expect(cfg).not.toContain("C:\\Users")
  })

  it("消费方 npmrc 行带尾部斜杠", () => {
    expect(renderConsumerNpmrcLine("http://127.0.0.1:4873")).toBe(
      "@innate:registry=http://127.0.0.1:4873/"
    )
  })

  it("mergeNpmrc 保留已有行并替换旧的作用域行", () => {
    const existing = "save-exact=true\n@innate:registry=http://old:4873/\n"
    const merged = mergeNpmrc(existing, "http://127.0.0.1:4873")
    expect(merged).toBe(
      "save-exact=true\n@innate:registry=http://127.0.0.1:4873/\n"
    )
  })

  it("mergeNpmrc 处理空文件", () => {
    expect(mergeNpmrc("", "http://x:1")).toBe("@innate:registry=http://x:1/\n")
  })
})

describe("可发布包发现与拓扑排序", () => {
  const packagesDir = join(tmp, "packages")

  writePkg(packagesDir, "ui", { name: "@innate/ui", version: "0.1.0" })
  writePkg(packagesDir, "web-domain", {
    name: "@innate/web-domain",
    version: "0.1.0",
  })
  writePkg(packagesDir, "composites", {
    name: "@innate/admin-composites",
    version: "0.1.0",
    dependencies: { "@innate/ui": "workspace:*" },
  })
  writePkg(packagesDir, "protocol", {
    name: "@innate/plugin-protocol",
    version: "0.2.0",
    private: true,
  })
  writePkg(packagesDir, "not-innate", { name: "other", version: "1.0.0" })
  writePkg(packagesDir, "no-name", { version: "1.0.0" })

  it("挑出全部 @innate/*，private 包也发到私有源", () => {
    const names = discoverPublishablePackages(packagesDir).map((p) => p.name)
    expect(names).toEqual([
      "@innate/admin-composites",
      "@innate/plugin-protocol",
      "@innate/ui",
      "@innate/web-domain",
    ])
  })

  it("discoverRootPublishables 连仓根的打包 CLI 一起发现", () => {
    const root = join(tmp, "root-with-cli")
    const pkgsDir = join(root, "packages")
    writePkg(pkgsDir, "ui", { name: "@innate/ui", version: "0.1.0" })
    writePkg(join(root, CLI_PACKAGE_DIR), "", {
      name: CLI_PACKAGE_NAME,
      version: "0.1.0",
      private: true,
    })
    const names = discoverRootPublishables(root).map((p) => p.name)
    expect(names).toEqual(["@innate/innate-fe-cli", "@innate/ui"])
    // CLI 没检出（目录不存在）时不炸，只发 packages/
    const namesNoCli = discoverRootPublishables(join(tmp, "root-no-cli")).map(
      (p) => p.name
    )
    expect(namesNoCli).toEqual([])
  })

  it("ensureCliBundle：bundle 已在时静默跳过", () => {
    const cliDir = join(tmp, "cli-bundled")
    mkdirSync(join(cliDir, "bin"), { recursive: true })
    writeFileSync(join(cliDir, "bin", "index.js"), "#!/usr/bin/env bun\n")
    expect(() => ensureCliBundle(cliDir)).not.toThrow()
  })

  it("拓扑排序：被依赖的包先发布", () => {
    const sorted = topoSortPackages(discoverPublishablePackages(packagesDir))
    const order = sorted.map((p) => p.name)
    expect(order.indexOf("@innate/ui")).toBeLessThan(
      order.indexOf("@innate/admin-composites")
    )
  })

  it("依赖 private/不在集合内的 @innate 包时跳过该边", () => {
    const pkgs: PublishablePackage[] = [
      {
        name: "@innate/a",
        version: "1.0.0",
        dir: "/x/a",
        internalDeps: ["@innate/plugin-protocol"],
      },
    ]
    expect(topoSortPackages(pkgs).map((p) => p.name)).toEqual(["@innate/a"])
  })

  it("成环时报错", () => {
    const pkgs: PublishablePackage[] = [
      {
        name: "@innate/a",
        version: "1",
        dir: "/a",
        internalDeps: ["@innate/b"],
      },
      {
        name: "@innate/b",
        version: "1",
        dir: "/b",
        internalDeps: ["@innate/a"],
      },
    ]
    expect(() => topoSortPackages(pkgs)).toThrow(/成环/)
  })
})

describe("服务引导方式", () => {
  it("默认 npx（规避 pnpm dlx 的依赖解析问题），FE_VERDACCIO_BOOTSTRAP=pnpm 切回", () => {
    const saved = process.env.FE_VERDACCIO_BOOTSTRAP
    try {
      delete process.env.FE_VERDACCIO_BOOTSTRAP
      expect(resolveBootstrap()).toBe("npm")
      process.env.FE_VERDACCIO_BOOTSTRAP = "pnpm"
      expect(resolveBootstrap()).toBe("pnpm")
    } finally {
      if (saved === undefined) delete process.env.FE_VERDACCIO_BOOTSTRAP
      else process.env.FE_VERDACCIO_BOOTSTRAP = saved
    }
  })
})

describe("publish 冲突识别", () => {
  it("识别 verdaccio 的 already present / 409 Conflict 措辞", () => {
    expect(
      isPublishConflictOutput(`Error: ERR_PNPM_FAILED_TO_PUBLISH
  × Failed to publish package @innate/ui@0.1.0 (status 409 Conflict)
  │ Details:
  │     {
  │       "error": "this package is already present"
  │     }`)
    ).toBe(true)
  })

  it("识别 npmjs 的措辞", () => {
    expect(
      isPublishConflictOutput(
        "EPUBLISHCONFLICT cannot publish over previously published version"
      )
    ).toBe(true)
    expect(isPublishConflictOutput("version already exists")).toBe(true)
  })

  it("无关错误不误判为冲突", () => {
    expect(
      isPublishConflictOutput("ERR_PNPM_NO_PERMISSION 403 Forbidden")
    ).toBe(false)
    expect(isPublishConflictOutput("network timeout")).toBe(false)
  })
})

describe("发布身份改写（--publish-as）", () => {
  const versions = new Map([
    ["@innate/ui", "0.1.0"],
    ["@innate/web-domain", "0.2.0"],
  ])

  it("name 与内部依赖改 scope，workspace: 展开为版本", () => {
    const out = rewriteManifestForPublish(
      {
        name: "@innate/web-domain",
        private: true,
        dependencies: { "@innate/ui": "workspace:*", react: "^19" },
        devDependencies: { "@innate/tsconfig": "workspace:*" },
      },
      "@variableway",
      versions
    )
    expect(out.private).toBeUndefined()
    expect(out.name).toBe("@variableway/web-domain")
    expect(
      (out.dependencies as Record<string, string>)["@variableway/ui"]
    ).toBe("^0.1.0")
    expect((out.dependencies as Record<string, string>).react).toBe("^19")
    // private 包不在发布集合：devDeps 落成 *（消费方不装 devDeps）
    expect(
      (out.devDependencies as Record<string, string>)["@variableway/tsconfig"]
    ).toBe("*")
  })

  it("范围型 workspace 保留范围", () => {
    const out = rewriteManifestForPublish(
      {
        name: "@innate/ui",
        peerDependencies: { "@innate/web-domain": "workspace:~0.2.0" },
      },
      "@variableway",
      versions
    )
    expect(
      (out.peerDependencies as Record<string, string>)[
        "@variableway/web-domain"
      ]
    ).toBe("~0.2.0")
  })
})

describe("mergeNpmrc 自定义作用域", () => {
  it("--publish-as 时作用域行换成目标 scope，旧 @innate 行移除", () => {
    const existing =
      "@innate:registry=http://127.0.0.1:4873/\nsave-exact=true\n"
    const merged = mergeNpmrc(
      existing,
      "https://npm.pkg.github.com",
      "NPM_TOKEN",
      "@variableway"
    )
    expect(merged).toBe(
      "save-exact=true\n@variableway:registry=https://npm.pkg.github.com/\n//npm.pkg.github.com/:_authToken=${NPM_TOKEN}\n"
    )
  })
})

describe("版本新旧比较", () => {
  it("按数字段比较", () => {
    expect(compareVersions("0.1.2", "0.1.1")).toBeGreaterThan(0)
    expect(compareVersions("0.1.1", "0.1.2")).toBeLessThan(0)
    expect(compareVersions("0.2.0", "0.2.0")).toBe(0)
    expect(compareVersions("1.0.0", "0.9.9")).toBeGreaterThan(0)
  })

  it("忽略 prerelease 后缀", () => {
    expect(compareVersions("0.1.2-beta.1", "0.1.2")).toBe(0)
  })
})

describe("latestPublishedVersion", () => {
  it("取不到时返回 undefined，不抛错", async () => {
    expect(
      await latestPublishedVersion("http://127.0.0.1:1", "@innate/ui")
    ).toBeUndefined()
  })
})

describe("旧私有源并进全局目录", () => {
  it("补齐全局缺的版本，已有的不动", () => {
    const merged = mergePackageMeta(
      {
        name: "@innate/ui",
        versions: { "0.1.0": { v: 1 }, "0.1.1": { v: 2 } },
        "dist-tags": { latest: "0.1.1" },
      },
      {
        name: "@innate/ui",
        versions: { "0.1.1": { v: "global" }, "0.1.2": { v: 3 } },
        "dist-tags": { latest: "0.1.2" },
      }
    )
    expect(Object.keys(merged!.versions ?? {}).sort()).toEqual([
      "0.1.0",
      "0.1.1",
      "0.1.2",
    ])
    // 同版本冲突时全局的赢
    expect(merged!.versions!["0.1.1"]).toEqual({ v: "global" })
    expect(merged!["dist-tags"]!.latest).toBe("0.1.2")
  })

  it("storage 合并：补文件、合并包名索引", () => {
    const legacy = join(tmp, "legacy-storage")
    const global = join(tmp, "global-storage")
    mkdirSync(join(legacy, "@innate", "ui"), { recursive: true })
    mkdirSync(join(global, "@innate", "ui"), { recursive: true })
    writeFileSync(
      join(legacy, "@innate", "ui", "package.json"),
      JSON.stringify({
        name: "@innate/ui",
        versions: { "0.1.0": {} },
        "dist-tags": { latest: "0.1.0" },
      })
    )
    writeFileSync(
      join(global, "@innate", "ui", "package.json"),
      JSON.stringify({
        name: "@innate/ui",
        versions: { "0.1.2": {} },
        "dist-tags": { latest: "0.1.2" },
      })
    )
    writeFileSync(join(legacy, "@innate", "ui", "ui-0.1.0.tgz"), "tgz")
    writeFileSync(
      join(legacy, ".verdaccio-db.json"),
      JSON.stringify({ list: ["@innate/ui", "@variableway/ui"], secret: "s" })
    )

    mergeStorage(legacy, global)

    const meta = JSON.parse(
      readFileSync(join(global, "@innate", "ui", "package.json"), "utf8")
    )
    expect(Object.keys(meta.versions).sort()).toEqual(["0.1.0", "0.1.2"])
    expect(existsSync(join(global, "@innate", "ui", "ui-0.1.0.tgz"))).toBe(true)
    const db = JSON.parse(
      readFileSync(join(global, ".verdaccio-db.json"), "utf8")
    )
    expect(db.list).toContain("@innate/ui")
    expect(db.list).toContain("@variableway/ui")
  })
})
