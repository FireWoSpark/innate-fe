# webshell 部署

## 部署目标（双轨）

| 目标             | 路径                                                          | 触发                  | 开关                               |
| ---------------- | ------------------------------------------------------------- | --------------------- | ---------------------------------- |
| GitHub Pages     | `https://variableway.github.io/innate-fe-templates/webshell/` | push main（路径过滤） | 常开                               |
| Cloudflare Pages | `https://innate-webshell.pages.dev/`                          | 同上                  | repo 变量 `ENABLE_CLOUDFLARE=true` |

### Pages 的子路径组合

同一仓库只有一个 Pages 站点，根路径已被 web-showcase 占用。`deploy-webshell.yml`
把两个产物组合进同一 artifact：

```
pages-artifact/
├── (web-showcase dist)        # 根路径，保持不变
└── webshell/                  # webshell dist，PUBLIC_PATH=/innate-fe-templates/webshell/
```

vite 的 `base` 由 `PUBLIC_PATH` 环境变量注入（`shells/webshell/vite.config.ts`），
SPA 路由在子路径下正常工作。

### Cloudflare

无 basePath 需求，`PUBLIC_PATH=/` 独立构建。需要在 repo 配置 secrets：
`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`。

## 外部 iframe 插件接入流程

1. 插件应用自行部署（各自的 CI），获得 https URL
2. 在插件仓库放 `plugin.json`（`kind: iframe`），把 `iframeSrc` / `origins` 写清楚（**origins 变更必须 PR 评审** —— 这是消息桥的信任边界）
3. 在 `plugins.registry.yaml` 某个 profile 的 `iframes` 点名该 id，跑 `innate-fe-cli gen`；不要再手改壳源码
4. shell 合并后自动重新部署，插件出现在导航

### 消息桥（可选接入）

插件侧握手（参考 `e2e/fixtures/example-external/index.html`）：

```js
parent.postMessage(
  { source: "innate-plugin", v: 1, channel: "shell:hello" },
  "<宿主origin>"
)
```

宿主校验 `event.origin ∈ manifest.origins` 后回 `shell:ack`；未登记 origin 的消息
被丢弃并 warn。**宿主侧永远不用 `targetOrigin="*"`**（协议安全模型源自归档的
desktop-shell 设计）。

## 静态插件（本地产物）

`public/plugins/` 与 `static-manifests.json` 均 gitignore：每次发布前用
`innate-fe-cli prepare --profile <name>` 或 `import <id> --from <dir>`
（或 `innate-fe-cli all --profile <name>`）重建。部署目录里它们随
`dist/plugins/` 一起进产物（同源 + `origins: ["self"]`）。

本地把整站打成一份静态、一个端口预览：见
[`docs/use-cases/06-build-and-preview.md`](../../../docs/use-cases/06-build-and-preview.md)。

## 已知限制

- `example-external` 指向 `localhost:5501`（本地 E2E 夹具）：线上打开会加载失败
  并呈现降级 UI（bridge 超时提示），属预期 —— 线上环境请关闭该 flag 或替换为真实
  外部应用。
- `deploy/`（innate-fe-cli assemble 产物）未接 CI，当前仅本地一键产物；本地预览步骤见 [用例 6](../../../docs/use-cases/06-build-and-preview.md)。
