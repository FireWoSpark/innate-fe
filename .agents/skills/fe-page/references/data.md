# 数据获取写法

`fe-page` 数据附录（页面组装见技能正文）。`examples/<id>` 在 examples 仓（框架仓内读 `innate-fe-examples/examples/<id>`）。

## 策略分层（按复杂度，勿过度设计）

| 复杂度                           | 做法                                                                                                                               |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| static（catalog 演示、写死内容） | 直接 `lib/<domain>/mock-data.ts` + 同步 service 函数，不引 query 库                                                                |
| 简单列表 / 详情                  | typed service 返回 Promise；页面用小 hook（loading / error / reload）接管 + 三态。参考 `examples/order-admin/src/lib/use-async.ts` |
| 多实体 + mutation                | 同上；状态机与校验内聚在 service / mock 仓（参考 `examples/order-admin/src/lib/orders/`）。上查询库先看下节                        |

**mock-first**：service 接口先行，mock 与真实实现同签名，切换只改 service 内部，页面零改动。

## 目录

```text
lib/<domain>/
├── types.ts        # 领域类型，无 UI 依赖
├── mock-data.ts    # mock 数据（mock-first 时）
└── service.ts      # typed service：getXxx() / updateXxx()，页面不直接 fetch
```

数据放插件自己的 `lib/`（domain 或 iframe app）；不要假设 domain 自带 TanStack Start loader，也不在壳里取业务数据。

## 引入查询库之前

仓内**未接任何查询库**（无 react-query 依赖、壳里没有 QueryClientProvider），默认用上面的轻量 hook + service，别顺手装 TanStack Query。确有多实体缓存失效需求时，先定 QueryClientProvider 归属（壳或插件，iframe 自管）再引入，并遵守：

1. **Key factories** — 按实体分组，禁手写散串：

   ```ts
   const workspaceKeys = {
     all: ["workspaces"] as const,
     detail: (id: string) => [...workspaceKeys.all, id] as const,
   }
   ```

2. **首屏** — 在插件页（或 iframe 自己的路由）发起；domain 进壳后没有独立的 Start loader。
3. **Suspense 边界** — 包在依赖 query 的组件外侧，fallback 用 `Skeleton`。
4. **Mutation** — invalidate 相关 query key，禁手动同步多份缓存。

## 三态

异步视图必须显式三态：loading → `Skeleton`；empty → `Empty`；error → `Alert` + 重试。同步 static 数据不要求。

## 状态机类需求

涉及状态流转（取消 / 确认 / 归档）先做一次**对账**，别直接改某一处：

1. **唯一事实源**是 `lib/<domain>/types.ts` 流转表（示例：`ORDER_TRANSITIONS`）；注释 / README / UI 提示与它冲突时以它为准并一并改齐。
2. **判定收敛为一个导出的谓词**（示例：`isCancellableStatus`），service 与所有 UI 共用，别在列表 / 详情 / 按钮各写一遍。
3. **批量操作**：可取消项同一谓词判定；执行时状态已变的项**跳过并回报原因**（不整批回滚），`toast.warning` 列出被跳过 id 与原因，全成功 `toast.success`。

## 禁忌

- 页面组件直接写 `fetch` / `axios`。
- 引入第二个数据获取库（已有 TanStack Query 等价物时）。
- 为 static 页面上 query 库。
- 状态流转表多处各写一份，或把「可否流转」的判定散在 UI 里。
