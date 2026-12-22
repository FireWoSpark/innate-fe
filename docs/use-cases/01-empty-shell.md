# UC1 · 空壳（empty shell）

**目标**：把仓库跑成一个什么都不带的 Web 工作台——只有壳的布局、路由出口和 iframe 宿主，没有任何业务插件。这是所有集成场景的基线。

**profile**：`empty`（`plugins.registry.yaml`）

## 前置

```bash
pnpm install
```

## 跑起来

```bash
pnpm run dev
```

等价于：

```bash
bun innate-fe-cli/src/index.ts gen --profile empty --skip-apply
pnpm --filter @innate/webshell exec vite --port 4020
```

打开 <http://localhost:4020>。

## 预期看到什么

- 侧栏只有壳自己的入口，**没有**任何插件项
- 首页没有插件卡片（`plugin-count` 显示 0）
- `http://localhost:4020/plugins/<id>` 之类的插件路由不存在
- 壳本身是活的：主题切换、路由出口、iframe 宿主都在，只是没有插件挂进来

## 怎么验证

```bash
# 1. 接缝是空的
cat shells/webshell/src/gen/plugins.gen.ts        # packedIframePlugins = []
cat shells/webshell/src/gen/site-features.gen.ts  # packedSiteFeatures = {}

# 2. 打包面是空的（domains/ 下没有 domain）
ls domains/                                        # 空

# 3. 接缝与入库一致（CI 也会查这一条）
bun innate-fe-cli/src/index.ts gen --check --profile empty --skip-apply
```

> `gen --check` 比的是**工作区**当前接缝。CI 里比的是**入库版本**（`pnpm ci:check`）——
> 本地正在跑具名 profile 时工作区接缝不空，属正常，跑完 profile 复位回空壳即可。

## 背后发生了什么

`gen` 按 profile 做两件事：

1. **写接缝** —— 往 `shells/webshell/src/gen/` 写 4 个生成文件：`modules.gen.ts`（domain 打包面）、`styles.gen.css`（domain 样式）、`site-features.gen.ts`（进包 feature 开关）、`plugins.gen.ts`（iframe 运行期清单）。
2. **组装打包面** —— 按 profile 把 domain 复制进 `domains/`。`--skip-apply` 表示**只写接缝、不组装**，所以空壳永远不会动 `domains/`。

仓库里入库的接缝就是空接缝（`shells/webshell/src/gen/*`）。CI 会校验「入库接缝 == 空壳接缝」，所以切过别的 profile 之后要 `gen --profile empty --skip-apply` 复位。

## 常见坑

| 现象                                                                        | 原因                               | 处理                                                                                                                                           |
| --------------------------------------------------------------------------- | ---------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm run dev` 报 `Cannot find module '../../packages/plugin-protocol/...'` | `innate-fe-cli` 的相对导入路径断了 | CLI 源码在 `innate-fe-cli/`，导入 `packages/*` 要用 `../../packages/...`（src 下一层）或 `../../../packages/...`（src/lib、src/commands 两层） |
| 侧栏还留着上次 profile 的插件                                               | 接缝没复位                         | `bun innate-fe-cli/src/index.ts gen --profile empty --skip-apply`                                                                              |
| `domains/` 里残留了 domain                                                  | 之前跑过带 domain 的 profile       | `bun innate-fe-cli/src/index.ts gen --profile empty`（不带 `--skip-apply`，会清空打包面）                                                      |

## 相关

- [02-apps-in-shell.md](./02-apps-in-shell.md) —— 往空壳里挂 iframe app
- [03-domains-in-shell.md](./03-domains-in-shell.md) —— 往空壳里挂 domain
- [04-mixed-apps-and-domains.md](./04-mixed-apps-and-domains.md) —— 两种一起挂
