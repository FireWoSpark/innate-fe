# UC4 · 混合集成（domain + iframe）

**目标**：同一个壳里同时挂 domain（轨道 A）和 iframe app（轨道 B）。这是最常见的组合：管理后台用 domain（要深度交互、要壳的主题），独立应用用 iframe（自带打包器、独立发布）。

**profile**：`mixed`

组合内容（都取自 examples 仓，[innate-fe-examples](https://github.com/qdriven/innate-fe-examples)）：

| 角色        | 插件                      | 轨道     | 形态                                     |
| ----------- | ------------------------- | -------- | ---------------------------------------- |
| Admin       | `examples/admin-tanstack` | A domain | 打进宿主包，壳内路由 `/admin-tanstack/*` |
| UI Showcase | `examples/web-showcase`   | B iframe | 本机 live，Next.js dev server :4003      |

---

## 跑起来

```bash
pnpm run dev:mixed
```

CLI 的计划（`--dry-run` 可先看）：

```bash
bun innate-fe-cli/src/index.ts dev --profile mixed --dry-run
# [dev] profile=mixed
#   start-iframe web-showcase pnpm --filter @innate/web-showcase dev :4003
#   gen mixed
#   start-webshell pnpm --filter @innate/webshell exec vite --port 4020
```

注意顺序：**先起 app 的 dev server，再生成接缝，最后起壳**。接缝要写进 iframe 的运行期清单（地址、origin、nav），所以清单必须先生成。

## 预期看到什么

- 侧栏出现**两个**入口，性质不同：
  - **Admin** —— 壳内路由，点了直接进 `/admin-tanstack/scenes`，没有 iframe
  - **UI Showcase** —— iframe，地址是 `http://localhost:4003/`
- 首页有两张插件卡片，一张 domain 一张 iframe
- 两边主题一致：domain 跟壳共用 `data-theme`；iframe 是独立 document，通过 `postMessage` 桥接主题与握手（协议 `innate.web-plugin.v1`，`shell:hello` / `shell:ack`）
- 切主题时 domain 立即变；iframe 端收到桥消息后变（可能有一帧延迟）

## 怎么验证

```bash
# 打包面：只有 domain 进包，iframe 不进包
ls domains/
cat shells/webshell/src/gen/modules.gen.ts     # domain 模块
cat shells/webshell/src/gen/plugins.gen.ts     # iframe 运行期清单

# feature 开关：进包的 id 都在这里
cat shells/webshell/src/gen/site-features.gen.ts

# 两个插件的来源不同，但登记在同一份清单里
bun innate-fe-cli/src/index.ts scan
```

## 两种轨道并存时，哪些是共用的

|            | 共用                                   | 各自独立                                                                    |
| ---------- | -------------------------------------- | --------------------------------------------------------------------------- |
| 主题 token | ✅ 同一套 `@innate/ui` + `globals.css` | iframe 端要自己引入同一套 token（跨 document 靠桥同步属性）                 |
| 路由       | domain 走壳的路由器                    | iframe 内部路由与壳无关                                                     |
| 构建       | domain 打进宿主包                      | iframe 独立产物（live 指向 dev server，静态则 import 进 `public/plugins/`） |
| 依赖       | 都用 `workspace:*` 引用 `@innate/ui`   | iframe 不能 import 壳的内部模块，只能用发布出去的包                         |

## 扩展成更多组合

profile 就是一张选包表，加插件只改 yaml：

```yaml
mixed:
  domains:
    - id: admin-tanstack
      from: examples/admin-tanstack
    - id: awesome
      from: examples/awesome
  iframes:
    - id: web-showcase
      from: examples/web-showcase
    - id: wandesk-ui
      from: examples/wandesk-ui
```

规则不变：

- domain 写 `from` → 复制进 `domains/<id>`（打包面）；不写 → 就地 domain，源码已在 `domains/<id>`
- iframe 在 `apps/` 下 → 不用写 `from`；在别处（如 `examples/`）→ 必须写 `from`
- 同源静态 iframe（`iframeSrc` 是 `/plugins/...`）要先 `prepare` 出产物

## 常见坑

| 现象                                       | 原因                                          | 处理                                                             |
| ------------------------------------------ | --------------------------------------------- | ---------------------------------------------------------------- |
| 侧栏只出现一种入口                         | profile 里另一半没登记，或 feature 开关是关的 | 对 `plugins.registry.yaml` 与 `site-features.gen.ts` 逐个核对 id |
| iframe 加载出来是壳自己的空白页            | `iframeSrc` 写成了相对路径但没 prepare        | `bun innate-fe-cli/src/index.ts prepare --profile mixed`         |
| 壳报「未知 iframe id」                     | iframe 不在默认扫描根且没写 `from`            | 补 `from: examples/<id>`                                         |
| 切主题时 iframe 不跟着变                   | iframe 端没接主题桥                           | iframe app 侧要监听桥消息；先确认 `origins` 包含实际 origin      |
| 复制进 `domains/` 的 domain 构建报依赖缺失 | 新的 workspace 成员没链接依赖                 | `pnpm install`（CLI 已自动跑一次定向 install）                   |

## 相关

- [01-empty-shell.md](./01-empty-shell.md) —— 基线
- [02-apps-in-shell.md](./02-apps-in-shell.md) —— 只有 iframe
- [03-domains-in-shell.md](./03-domains-in-shell.md) —— 只有 domain
- [05-private-registry-and-github-packages.md](./05-private-registry-and-github-packages.md) —— 插件来自私有仓库时怎么接
