"use client"

import { useCallback, useEffect, useRef, useState } from "react"

interface AsyncState<T> {
  data: T | undefined
  loading: boolean
  error: Error | undefined
}

/**
 * 极简异步数据 hook：loading / error / reload 三态。
 * 与 order-admin 同款（跨例复制，不引查询库——见 fe-feature references/data.md 策略分层；
 * 引入 TanStack Query 前需先定 QueryClientProvider 的归属）。
 */
export function useAsync<T>(
  load: () => Promise<T>,
  deps: readonly unknown[]
): AsyncState<T> & { reload: () => void } {
  const [state, setState] = useState<AsyncState<T>>({
    data: undefined,
    loading: true,
    error: undefined,
  })
  const [nonce, setNonce] = useState(0)
  const loadRef = useRef(load)

  // ref 只能在 effect 里写（render 期写 ref 触发 react(refs) 门禁）；无依赖，
  // 每次 render 后更新，保证下方 load effect 触发时取到最新闭包
  useEffect(() => {
    loadRef.current = load
  })

  useEffect(() => {
    let alive = true
    loadRef
      .current()
      .then((data) => {
        if (alive) setState({ data, loading: false, error: undefined })
      })
      .catch((error: unknown) => {
        if (alive) {
          setState((prev) => ({
            ...prev,
            loading: false,
            error: error instanceof Error ? error : new Error(String(error)),
          }))
        }
      })
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- deps 由调用方显式给出
  }, [nonce, ...deps])

  const reload = useCallback(() => {
    // loading 重置放在事件回调，effect 内不做同步 setState（react(set-state-in-effect)）；
    // 初次挂载的 loading: true 由 useState 初始值提供
    setState((prev) => ({ ...prev, loading: true, error: undefined }))
    setNonce((n) => n + 1)
  }, [])

  return { ...state, reload }
}