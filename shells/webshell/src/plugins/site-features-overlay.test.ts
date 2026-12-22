import { describe, expect, it } from "vitest"
import {
  mergeSiteFeatures,
  overlayFromFile,
  parseOverlayJson,
} from "./site-features-overlay"

describe("mergeSiteFeatures", () => {
  it("overlay 可关掉已进包 id", () => {
    expect(
      mergeSiteFeatures(
        { "showcase-demo": true, "example-external": true },
        { "showcase-demo": false }
      )
    ).toEqual({ "showcase-demo": false, "example-external": true })
  })

  it("未进包的 overlay 键运行时忽略", () => {
    expect(mergeSiteFeatures({ a: true }, { ghost: false, a: false })).toEqual({
      a: false,
    })
  })
})

describe("parseOverlayJson / overlayFromFile", () => {
  it("解析 JSON 对象里的布尔值", () => {
    expect(parseOverlayJson('{"showcase-demo":false}')).toEqual({
      "showcase-demo": false,
    })
    expect(overlayFromFile({ "example-external": true, n: 1 })).toEqual({
      "example-external": true,
    })
  })

  it("空串与非对象", () => {
    expect(parseOverlayJson("")).toEqual({})
    expect(overlayFromFile(null)).toEqual({})
    expect(() => parseOverlayJson("[1]")).toThrow(/JSON 对象/)
  })
})
