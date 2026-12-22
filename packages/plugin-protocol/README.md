# `@innate/plugin-protocol`

Innate Web 插件协议的 **TypeScript 事实源实现**（零 npm 运行时依赖）。

| 协议                             | 文档                                                                                                       | 本包职责                                                               |
| -------------------------------- | ---------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `innate.plugin.v1`               | [`docs/specs/v1/innate.plugin.v1.md`](../../docs/specs/v1/innate.plugin.v1.md)                             | `plugin.json` 校验、`ui.nav` / `navItems` / `group`、iframe 运行时清单 |
| `innate.web-plugin.packaging.v1` | [`docs/specs/v1/innate.web-plugin.packaging.v1.md`](../../docs/specs/v1/innate.web-plugin.packaging.v1.md) | `plugins.registry.yaml` **对象**校验、`shell` 解析、profile 查找       |
| `innate.web-plugin.v1`           | 同上 + iframe onboarding                                                                                   | postMessage 常量与运行期 iframe manifest                               |

CLI（YAML / 文件 IO）与宿主壳（React sidebar）都 **import 本包**，禁止再手写一份字段校验。

## 导出面（常用）

```ts
import {
  parsePluginManifest,
  resolveNavItems,
  groupNavItems,
  toIframeRuntimeManifest,
  parsePackagingRegistry,
  resolveShellDir,
  DEFAULT_SHELL_DIR,
  PLUGIN_PROTOCOL,
  PACKAGING_PROTOCOL,
} from "@innate/plugin-protocol"
```

- `parsePluginManifest(raw, ctx?)` — 校验插件清单（JSON 或 YAML 反序列化后的对象）。
- `resolveNavItems(ui)` — `navItems` 优先，否则单 `nav`。
- `groupNavItems(items)` — 按 `group` 分组（默认组名 `"default"`）。
- `parsePackagingRegistry(raw)` — 校验选包登记对象（**不含** YAML 文本解析）。
- `resolveShellDir(registry, profile)` — `profile.shell > registry.shell > shells/webshell`。

## 命令

```bash
pnpm --filter @innate/plugin-protocol typecheck
pnpm --filter @innate/plugin-protocol test
pnpm --filter @innate/plugin-protocol lint
```

## 非目标

- 不解析 YAML / 不读磁盘（留给 `innate-fe-cli`）。
- 不渲染 React sidebar（壳侧消费 `groupNavItems` 结果）。
- 不实现 `--plugin-file` 文件发现（CLI 读文件后调用 `parsePluginManifest`）。
