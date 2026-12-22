import { describe, expect, it } from "bun:test"
import { diffFlags } from "./verify-flags"

describe("diffFlags（死开关检测）", () => {
  it("完全对账 → 双空", () => {
    expect(diffFlags({ a: true, b: false }, ["a", "b"])).toEqual({
      deadFlags: [],
      missingFlags: [],
    })
  })

  it("死开关：flag 无对应插件", () => {
    const diff = diffFlags({ a: true, ghost: true }, ["a"])
    expect(diff.deadFlags).toEqual(["ghost"])
    expect(diff.missingFlags).toEqual([])
  })

  it("失配：插件无 flag 声明", () => {
    const diff = diffFlags({ a: true }, ["a", "orphan"])
    expect(diff.missingFlags).toEqual(["orphan"])
    expect(diff.deadFlags).toEqual([])
  })

  it("双向失配同时报告", () => {
    const diff = diffFlags({ x: true }, ["y"])
    expect(diff.deadFlags).toEqual(["x"])
    expect(diff.missingFlags).toEqual(["y"])
  })
})
