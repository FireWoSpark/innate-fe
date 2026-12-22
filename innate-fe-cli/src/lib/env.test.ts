import { describe, expect, it } from "bun:test"
import {
  compareVersions,
  findWorkspaceRoot,
  parseNpmrc,
  probeTools,
  requiredPnpmVersion,
  scopeAuthHost,
  scopeRegistry,
  toolsReady,
  type EnvIo,
} from "./env"

/** 造一个假的环境：命令是否存在、版本多少，全由表决定。 */
function fakeIo(opts: {
  versions?: Record<string, string | undefined>
  files?: Record<string, string>
  env?: Record<string, string | undefined>
}): EnvIo {
  const versions = opts.versions ?? {}
  return {
    run(cmd, args) {
      if (args[0] === "--version") {
        const v = versions[cmd]
        if (v === undefined)
          return { status: 1, stdout: "", stderr: "not found" }
        return { status: 0, stdout: `${v}\n`, stderr: "" }
      }
      return { status: 0, stdout: "", stderr: "" }
    },
    exists(p) {
      return p in (opts.files ?? {})
    },
    readFile(p) {
      return opts.files?.[p]
    },
    env: { os: "linux", ...opts.env },
  }
}

describe("compareVersions", () => {
  it("按数字段比较，缺的位按 0 补", () => {
    expect(compareVersions("22.1.0", "22.0.9")).toBeGreaterThan(0)
    expect(compareVersions("22.0.9", "22.1.0")).toBeLessThan(0)
    expect(compareVersions("22.0.0", "22.0.0")).toBe(0)
    expect(compareVersions("22", "22.0.0")).toBe(0)
    expect(compareVersions("9.0.0", "10.0.0")).toBeLessThan(0)
  })
})

describe("requiredPnpmVersion", () => {
  it("从 packageManager 字段取 pnpm 版本", () => {
    expect(requiredPnpmVersion({ packageManager: "pnpm@12.16.1" })).toBe(
      "12.16.1"
    )
    expect(requiredPnpmVersion({ packageManager: "npm@10" })).toBeUndefined()
    expect(requiredPnpmVersion({})).toBeUndefined()
    expect(requiredPnpmVersion(undefined)).toBeUndefined()
  })
})

describe("parseNpmrc", () => {
  it("只取 key=value，忽略注释与空行", () => {
    const parsed = parseNpmrc(
      [
        "# 注释",
        "registry=https://registry.npmmirror.com/",
        "",
        "@innate:registry=http://127.0.0.1:4873",
        "; 另一种注释",
        "bad-line-without-equals",
      ].join("\n")
    )
    expect(parsed.registry).toBe("https://registry.npmmirror.com/")
    expect(parsed["@innate:registry"]).toBe("http://127.0.0.1:4873")
    expect(Object.keys(parsed)).toHaveLength(2)
  })

  it("空输入返回空表", () => {
    expect(parseNpmrc(undefined)).toEqual({})
    expect(parseNpmrc("")).toEqual({})
  })
})

describe("scopeRegistry / scopeAuthHost", () => {
  it("取作用域行的 registry", () => {
    const npmrc = parseNpmrc(
      "@innate:registry=http://127.0.0.1:4873\n//127.0.0.1:4873/:_authToken=secret\n"
    )
    expect(scopeRegistry(npmrc, "@innate")).toBe("http://127.0.0.1:4873")
    expect(scopeAuthHost(npmrc, "@innate")).toBe("//127.0.0.1:4873")
  })

  it("没配作用域行就没有 registry / 认证主机", () => {
    const npmrc = parseNpmrc("registry=https://registry.npmmirror.com/\n")
    expect(scopeRegistry(npmrc, "@innate")).toBeUndefined()
    expect(scopeAuthHost(npmrc, "@innate")).toBeUndefined()
  })
})

describe("probeTools", () => {
  it("node 低于要求版本算不满足", () => {
    const io = fakeIo({
      versions: { node: "18.20.0", npm: "10.0.0", pnpm: "12.16.1" },
    })
    const probes = probeTools(io)
    const node = probes.find((p) => p.id === "node")!
    expect(node.ok).toBe(false)
    expect(node.required).toBe(true)
    expect(node.detail).toContain("22")
  })

  it("pnpm 版本低于 packageManager 声明时算不满足", () => {
    const io = fakeIo({
      versions: { node: "22.0.0", npm: "10.0.0", pnpm: "9.0.0" },
    })
    const probes = probeTools(io, { requiredPnpm: "12.16.1" })
    const pnpm = probes.find((p) => p.id === "pnpm")!
    expect(pnpm.ok).toBe(false)
    expect(pnpm.detail).toContain("12.16.1")
    expect(pnpm.fix).toContain("pnpm@12.16.1")
  })

  it("bun / CLI 缺失只是提醒，不阻塞就绪判定", () => {
    const io = fakeIo({
      versions: { node: "22.0.0", npm: "10.0.0", pnpm: "12.16.1" },
    })
    const probes = probeTools(io)
    expect(probes.find((p) => p.id === "bun")!.required).toBe(false)
    expect(probes.find((p) => p.id === "cli")!.required).toBe(false)
    expect(toolsReady(probes)).toBe(true)
  })

  it("缺 node 就不算就绪", () => {
    const io = fakeIo({ versions: { npm: "10.0.0" } })
    expect(toolsReady(probeTools(io))).toBe(false)
  })
})

describe("findWorkspaceRoot", () => {
  it("向上找 pnpm-workspace.yaml + package.json", () => {
    const io = fakeIo({
      files: {
        "/repo/pnpm-workspace.yaml": "",
        "/repo/package.json": "{}",
      },
    })
    expect(findWorkspaceRoot("/repo/apps/demo", io)).toBe("/repo")
  })

  it("找不到就返回 undefined", () => {
    const io = fakeIo({ files: {} })
    expect(findWorkspaceRoot("/nowhere", io)).toBeUndefined()
  })
})
