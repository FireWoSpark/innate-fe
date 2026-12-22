import { describe, expect, it } from "vitest"
import { isIframeManifest, validateIframeManifest } from "./types"
import type { IframePluginManifest } from "./types"

function manifest(
  overrides: Partial<IframePluginManifest>
): IframePluginManifest {
  return {
    protocol: "innate.web-plugin.v1",
    id: "x",
    name: "X",
    runtime: "iframe",
    iframeSrc: "http://plugin.example.com/index.html",
    origins: ["http://plugin.example.com"],
    ...overrides,
  }
}

describe("isIframeManifest", () => {
  it("结构校验", () => {
    expect(isIframeManifest(manifest({}))).toBe(true)
    expect(isIframeManifest({ ...manifest({}), runtime: "static" })).toBe(false)
    expect(isIframeManifest({ id: "x" })).toBe(false)
    expect(isIframeManifest(null)).toBe(false)
  })
})

describe("validateIframeManifest（origin 白名单）", () => {
  it("origin 匹配白名单 → 无错误", () => {
    expect(validateIframeManifest(manifest({}))).toEqual([])
  })

  it("origin 不在白名单 → 拒绝加载", () => {
    const errors = validateIframeManifest(
      manifest({ iframeSrc: "http://evil.example.com/index.html" })
    )
    expect(errors[0]).toMatch(/不在 origins 白名单内/)
  })

  it("相对路径 + self → 通过（静态导入产物）", () => {
    expect(
      validateIframeManifest(
        manifest({ iframeSrc: "/plugins/x/index.html", origins: ["self"] })
      )
    ).toEqual([])
  })

  it("相对路径但未声明 self → 报错", () => {
    const errors = validateIframeManifest(
      manifest({
        iframeSrc: "/plugins/x/index.html",
        origins: ["http://x.example.com"],
      })
    )
    expect(errors[0]).toMatch(/需要在 origins 中声明 "self"/)
  })

  it("非法 URL → 报错", () => {
    expect(
      validateIframeManifest(manifest({ iframeSrc: "http://[invalid" }))[0]
    ).toMatch(/不是合法 URL/)
  })
})
