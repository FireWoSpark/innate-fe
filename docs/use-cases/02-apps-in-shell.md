# UC2 · 集成 iframe app（轨道 B）

**目标**：把独立进程的 app（Next.js 等）用 iframe 嵌进壳。app 有自己的打包器和生命周期，壳只负责导航、握手和主题。

**轨道判定**：domain 是轨道 A（与壳同一棵 React 树、源码打进宿主包）；iframe 是轨道 B（自带打包器，壳在 `/plugins/<id>` 嵌 iframe）。判断不清时先读 `fe-overview`。

本篇的 app 全部取自 examples 仓（[innate-fe-examples](https://github.com/qdriven/innate-fe-examples)），下文 `examples/<id>` 路径指该仓：

| app                     | 类型         | 形态                                               | 端口 |
| ----------------------- | ------------ | -------------------------------------------------- | ---- |
| `examples/web-showcase` | Next.js      | 本机 live（`iframeSrc` 是 localhost）              | 4003 |
| `examples/wandesk-ui`   | Vite + Tauri | 同源静态（`iframeSrc` 是 `/plugins/...` 相对路径） | 4010 |

**profile**：`iframe-one`（单个）、`iframe-two`（两个合成）

---

## 场景 A · 挂 1 个 app（web-showcase）

### 跑起来

```bash
pnpm run dev:iframe-one
```

CLI 会自动做三件事（`--dry-run` 可以先看计划）：

```bash
bun innate-fe-cli/src/index.ts dev --profile iframe-one --dry-run
# [dev] profile=iframe-one
#   start-iframe web-showcase pnpm --filter @innate/web-showcase dev :4003
#   gen iframe-one
#   start-webshell pnpm --filter @innate/webshell exec vite --port 4020
```

即：先起 web-showcase 的 dev server（:4003），再生成接缝，最后起壳（:4020）。

### 预期看到什么

- 侧栏出现 **UI Showcase**（来自 `examples/web-showcase/plugin.json` 的 `ui.nav.label`）
- 点进去是 iframe，地址是 `http://localhost:4003/`
- iframe 里的页面是 Next.js 的 showcase，主题跟随壳（两端都在同一个 document 里渲染 `data-theme`）

### 怎么验证

```bash
# app 自己的 dev server 起来了
curl -s -o /dev/null -w "%{http_code}\n" http://localhost:4003/

# 接缝里有这个 iframe
cat shells/webshell/src/gen/plugins.gen.ts
```

### 加一个自己的 app

1. 准备 `apps/<id>/plugin.json`（协议 `innate.plugin.v1`）：

```json
{
  "protocol": "innate.plugin.v1",
  "id": "my-app",
  "kind": "iframe",
  "category": "apps",
  "version": "0.1.0",
  "name": "My App",
  "runtime": "iframe",
  "iframeSrc": "http://localhost:4021/",
  "origins": ["http://localhost:4021"],
  "ui": { "nav": { "label": "My App", "icon": "Box", "order": 60 } }
}
```

2. 在 `plugins.registry.yaml` 的 profile 里加一行：

```yaml
iframe-one:
  domains: []
  iframes:
    - id: web-showcase
      from: examples/web-showcase
    - id: my-app
```

`apps/` 是默认扫描根，**不用写 `from`**；`examples/` 下的 app 不在扫描根里，**必须写 `from`**（例：`from: examples/web-showcase`）。

3. app 的 `package.json` 要有 `dev` 脚本，CLI 才知道怎么起它。

---

## 场景 B · 挂 2 个 app 合成同一个壳（web-showcase + wandesk-ui）

### 两种 iframe 形态要分清

| 形态      | `iframeSrc`                      | CLI 怎么处理                                                                                        |
| --------- | -------------------------------- | --------------------------------------------------------------------------------------------------- |
| 本机 live | `http://localhost:4003/`         | `start-iframe`：起 `pnpm --filter <pkg> dev`，壳用绝对地址指过去                                    |
| 同源静态  | `/plugins/wandesk-ui/index.html` | `prepare-static`：先 build，再 import 进 `shells/webshell/public/plugins/<id>/`，壳用相对路径指过去 |

wandesk-ui 属于**同源静态**：产物要先进壳的 `public/`，所以多一步 prepare。

### 跑起来

```bash
# 1) 备好静态产物（首次或改了 wandesk-ui 之后）
bun innate-fe-cli/src/index.ts prepare --profile iframe-two --force
# 或只备一个
bun innate-fe-cli/src/index.ts prepare --id wandesk-ui --force

# 2) 起壳
pnpm run dev:iframe-two
```

`prepare` 的计划可以先看：

```bash
bun innate-fe-cli/src/index.ts prepare --profile iframe-two --dry-run
# [prepare] profile=iframe-two
#   prepare-static wandesk-ui @innate/wandesk-ui
```

> 静态产物已经存在时 `prepare` 会跳过（提示「静态产物已存在」）。想强制重建加 `--force`。

### 预期看到什么

- 侧栏出现 **两个**入口：UI Showcase（live，:4003）与 Wandeskktop（同源静态）
- Wandeskpt 走 `/plugins/wandesk-ui/index.html`，地址栏里是壳自己的 origin
- 壳的构建产物里带上了 `dist/plugins/wandesk-ui/`

### 怎么验证

```bash
# 静态产物在位
ls shells/webshell/public/plugins/wandesk-ui/index.html

# 接缝里两个 iframe 都在
cat shells/webshell/src/gen/plugins.gen.ts
```

---

## 常见坑

| 现象                                                                                    | 原因                                                                                                                                              | 处理                                                                                                                                              |
| --------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `未知 iframe id "xxx"（apps/ 下无 kind=iframe 的 plugin.json，可加 from 字段指定路径）` | app 不在默认扫描根（`apps/`）里                                                                                                                   | profile 里给它加 `from: examples/<id>`                                                                                                            |
| 侧栏没有这个 app                                                                        | profile 没选它，或 feature 开关是关的                                                                                                             | 看 `shells/webshell/src/gen/site-features.gen.ts` 里有没有这个 id                                                                                 |
| iframe 白屏，壳报 origin 拒绝                                                           | `plugin.json` 的 `origins` 没覆盖 app 实际地址                                                                                                    | 把实际 origin 写进 `origins`（同源静态写 `["self"]`）                                                                                             |
| iframe 有内容但无样式 / 不水合                                                          | Next.js 静态导出构建时没带 `PLUGIN_BASE_PATH=/plugins/<id>`，资源引用落到壳根 `/_next/...`，被 Vite SPA fallback 以 `text/html` 应答（MIME 不符） | build 时注入 `PLUGIN_BASE_PATH=/plugins/<id>`（registry 条目写 `buildCommand: PLUGIN_BASE_PATH=/plugins/<id> pnpm build`），重新 prepare / import |
| 同源静态 app 404                                                                        | 没跑 prepare，产物没进 `public/plugins/`                                                                                                          | `bun innate-fe-cli/src/index.ts prepare --profile <profile>`                                                                                      |
| 换 profile 后老 app 还挂在侧栏                                                          | 打包面/接缝没更新                                                                                                                                 | 重新 `gen --profile <profile>`                                                                                                                    |

## 相关

- [01-empty-shell.md](./01-empty-shell.md) —— 基线
- [04-mixed-apps-and-domains.md](./04-mixed-apps-and-domains.md) —— app 和 domain 混挂
- [05-private-registry-and-github-packages.md](./05-private-registry-and-github-packages.md) —— 从私有仓库取插件
