import { describe, expect, it } from "bun:test"
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { fileURLToPath } from "node:url"
import path, { join } from "node:path"
import {
  buildProfileOptions,
  missingFroms,
  parseCliArgs,
  summarizeProfile,
} from "./profiles.mjs"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")
const registry = Bun.YAML.parse(
  readFileSync(path.join(ROOT, "plugins.registry.yaml"), "utf8")
)

describe("parseCliArgs", () => {
  it("无参数：交互模式", () => {
    const r = parseCliArgs([])
    expect(r.profile).toBeUndefined()
    expect(r.list).toBe(false)
    expect(r.reset).toBe(false)
    expect(r.action).toBeUndefined()
    expect(r.errors).toEqual([])
  })

  it("profile + 动作 flag", () => {
    expect(parseCliArgs(["examples-all", "--dry-run"]).action).toBe("dry-run")
    expect(parseCliArgs(["orders", "--gen"]).action).toBe("gen")
    expect(parseCliArgs(["orders", "--prepare"]).action).toBe("prepare")
    expect(parseCliArgs(["orders", "--dev"]).action).toBe("dev")
    expect(parseCliArgs(["orders"]).profile).toBe("orders")
  })

  it("两个动作冲突要报错", () => {
    const r = parseCliArgs(["orders", "--gen", "--prepare"])
    expect(r.errors.length).toBe(1)
    expect(r.errors[0]).toContain("冲突")
  })

  it("未知 flag 与多余位置参数", () => {
    expect(parseCliArgs(["--wat"]).errors[0]).toContain("--wat")
    expect(parseCliArgs(["a", "b"]).errors[0]).toContain("多余")
  })

  it("--list / --reset / --help 互不依赖 profile", () => {
    expect(parseCliArgs(["--list"]).list).toBe(true)
    expect(parseCliArgs(["--reset"]).reset).toBe(true)
    expect(parseCliArgs(["-h"]).help).toBe(true)
  })
})

describe("buildProfileOptions", () => {
  it("yaml 声明顺序 + 末尾内置 all", () => {
    const options = buildProfileOptions(registry)
    expect(options.at(-1)?.name).toBe("examples-all")
    expect(options.at(-1)?.builtin).toBe(true)
    expect(options.map((o) => o.name)).toContain("empty")
    expect(options.map((o) => o.name)).toContain("examples-domains")
  })
})

describe("summarizeProfile", () => {
  it("空壳显示「空壳」", () => {
    expect(summarizeProfile(registry.profiles.empty)).toBe("空壳")
  })

  it("orders 只数 domain", () => {
    const s = summarizeProfile(registry.profiles.orders)
    expect(s).toContain("1 domain")
    expect(s).toContain("order-admin")
  })

  it("examples-all 混合计数", () => {
    const s = summarizeProfile(registry.profiles["examples-all"])
    expect(s).toContain("7 domain")
    expect(s).toContain("4 iframe")
  })
})

describe("missingFroms", () => {
  it("empty / 内置 all 无 from，不缺", () => {
    expect(missingFroms(registry.profiles.empty)).toEqual([])
    expect(missingFroms({})).toEqual([])
  })

  it("相对 root 参数解析，源存在则不缺（密封，不依赖克隆就位）", () => {
    const tmp = mkdtempSync(join(tmpdir(), "profiles-test-"))
    try {
      mkdirSync(join(tmp, "orders-src"))
      expect(
        missingFroms(
          { domains: [{ id: "order-admin", from: "orders-src" }] },
          tmp
        )
      ).toEqual([])
    } finally {
      rmSync(tmp, { recursive: true, force: true })
    }
  })

  it("缺失检测能发现不存在的 from", () => {
    expect(
      missingFroms({ domains: [{ id: "x", from: "no/such/dir" }] })
    ).toEqual(["no/such/dir"])
  })
})
