# @innate/scene-catalog

场景目录共享包：ToB 场景导航数据、`scene-blocks` 展示块、场景规范文档的运行时读取。

## 导出

| 入口                                 | 内容                                                                                                                                                     |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@innate/scene-catalog`              | `createSceneCatalog`、`baseSceneSamples`、`baseSpecificSceneSamples`、`getSceneDocument`、`createSpecNavigation` 及配套类型（完整清单见 `src/index.ts`） |
| `@innate/scene-catalog/scene-blocks` | `SceneIntro`、`MetricCards`、`InfoListCard`、`TableCard`（依赖 `@innate/ui`）                                                                            |

根入口另导出 `specificSceneSectionMeta` 与 `sceneSpecContents`（见 `src/index.ts`）。

## 与 scene-specs 的关系

- 规范源文件在 [`@innate/scene-specs`](../scene-specs/README.md)（L3，markdown）
- 本包通过 `src/scene-spec-contents.ts`（**生成物，勿手改**）把 spec 内容嵌入运行时，经 `getSceneDocument(sceneId)` 读取
- **修改 spec 后必须再生**：

```bash
pnpm --filter @innate/scene-catalog generate:specs
```

## 消费方

活跃消费方：

以下路径均在 [innate-fe-examples](https://github.com/qdriven/innate-fe-examples) 仓：

- `examples/admin-tanstack`（最重）：`src/lib/scene-catalog.ts`、`spec-navigation.ts`、`scene-documents.ts` 封装，外加 8 个 scene 视图（`src/components/scenes/`）导入 `@innate/scene-catalog/scene-blocks`
- `examples/admin-nextjs`：场景 catalog 页面
- `examples/web-showcase`：scene-blocks showcase + 场景组件

复合组件见 [`@innate/admin-composites`](../admin-composites/src/index.ts) 的导出清单。
