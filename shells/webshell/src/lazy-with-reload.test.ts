import { describe, expect, it } from "vitest"
import { isChunkLoadError, importWithReload } from "./lazy-with-reload"

function makeStorage() {
  const map = new Map<string, string>()
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v)
    },
  }
}

const CHUNK_ERR = new Error(
  "Failed to fetch dynamically imported module: http://localhost:4020/src/pages/plugin-page.tsx"
)

describe("lazy-with-reload", () => {
  it("识别常见的 Vite / 浏览器动态导入加载错误", () => {
    expect(isChunkLoadError(CHUNK_ERR)).toBe(true)
    expect(
      isChunkLoadError(new Error("Importing a module script failed."))
    ).toBe(true)
    expect(isChunkLoadError(new Error("Outdated Optimize Dep"))).toBe(true)
    expect(isChunkLoadError(new Error("普通业务报错"))).toBe(false)
    expect(isChunkLoadError(null)).toBe(false)
  })

  it("正常加载成功时不触发刷新", async () => {
    let reloads = 0
    const value = await importWithReload(async () => "ok", {
      storage: makeStorage(),
      now: 1000,
      reload: () => {
        reloads += 1
      },
    })
    expect(value).toBe("ok")
    expect(reloads).toBe(0)
  })

  it("首次 chunk 加载失败自动刷新并保持 Promise 挂起（不进错误页）", async () => {
    let reloads = 0
    let settled = false
    const p = importWithReload(() => Promise.reject(CHUNK_ERR), {
      storage: makeStorage(),
      now: 1000,
      reload: () => {
        reloads += 1
      },
    })
    void p.catch(() => {
      settled = true
    })
    await new Promise((r) => setTimeout(r, 20))
    expect(reloads).toBe(1)
    expect(settled).toBe(false)
  })

  it("冷却窗口内的连续失败不再重复刷新，而是抛给错误边界", async () => {
    let reloads = 0
    const storage = makeStorage()
    await new Promise<void>((resolve) => {
      void importWithReload(() => Promise.reject(CHUNK_ERR), {
        storage,
        now: 1000,
        reload: () => {
          reloads += 1
          resolve()
        },
      })
    })

    await expect(
      importWithReload(() => Promise.reject(CHUNK_ERR), {
        storage,
        now: 15_000,
        reload: () => {
          reloads += 1
        },
      })
    ).rejects.toThrow("Failed to fetch dynamically imported module")
    expect(reloads).toBe(1)

    // 冷却结束后再次失败（例如又重启了一次 Vite）可以再次自愈
    await new Promise<void>((resolve) => {
      void importWithReload(() => Promise.reject(CHUNK_ERR), {
        storage,
        now: 22_000,
        reload: () => {
          reloads += 1
          resolve()
        },
      })
    })
    expect(reloads).toBe(2)
  })

  it("非 chunk 拉取错误不触发刷新，直接抛出", async () => {
    let reloads = 0
    await expect(
      importWithReload(() => Promise.reject(new Error("业务代码抛错")), {
        storage: makeStorage(),
        now: 1000,
        reload: () => {
          reloads += 1
        },
      })
    ).rejects.toThrow("业务代码抛错")
    expect(reloads).toBe(0)
  })
})
