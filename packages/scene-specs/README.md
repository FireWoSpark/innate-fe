# Scene specs (L3)

Canonical **场景规范** for the 7 benchmark pattern demos in the ToB scene catalog.

## Files

| ID                   | Spec                                                                   | Category    | Demo route            |
| -------------------- | ---------------------------------------------------------------------- | ----------- | --------------------- |
| `dashboard`          | [dashboard-scene-spec.md](./dashboard-scene-spec.md)                   | dashboard   | `/specific/dashboard` |
| `workspace-list`     | [workspace-list-scene-spec.md](./workspace-list-scene-spec.md)         | list        | `/workspace-list`     |
| `record-detail`      | [record-detail-scene-spec.md](./record-detail-scene-spec.md)           | detail      | `/record-detail`      |
| `reporting-wizard`   | [reporting-wizard-scene-spec.md](./reporting-wizard-scene-spec.md)     | wizard      | `/reporting-wizard`   |
| `approval-review`    | [approval-review-scene-spec.md](./approval-review-scene-spec.md)       | approval    | `/approval-review`    |
| `integration-health` | [integration-health-scene-spec.md](./integration-health-scene-spec.md) | integration | `/integration-health` |
| `policy-settings`    | [policy-settings-scene-spec.md](./policy-settings-scene-spec.md)       | settings    | `/policy-settings`    |

> **Note:** All 7 scenes are implemented in `examples/admin-tanstack`（examples 仓；框架仓内从 `innate-fe-examples/examples/admin-tanstack` 读）(domain 插件 — `src/web-domain.tsx` 挂路由，页面在 `src/pages/<scene>/page.tsx`)。两个 app 都**不自带**场景视图，统一 import 共享包 `@innate/scene-catalog/scene-views`（权威实现源文件在框架仓 `packages/scene-catalog/src/scene-views/<id>-scene-view.tsx`）。`examples/admin-nextjs` 把场景页内联写在 `src/app/<scene>/page.tsx` (no `*-scene-view.tsx` files，路由不再加 `/dashboard` 前缀；壳内前缀助手见 `examples/admin-nextjs/src/lib/dashboard-path.ts`)。

## Template

New scenes: copy [TEMPLATE-scene-spec.md](./TEMPLATE-scene-spec.md).

## Catalog mapping

`docName` field in `packages/scene-catalog/src/scene-catalog-base.ts` → file in this directory. All 7 values are already the canonical spec filenames:

| docName                        | File here                         |
| ------------------------------ | --------------------------------- |
| `dashboard-scene-spec.md`      | `dashboard-scene-spec.md`         |
| `workspace-list-scene-spec.md` | `workspace-list-scene-spec.md`    |
| `record-detail-scene-spec.md`  | `record-detail-scene-spec.md`     |
| …                              | same `<id>-scene-spec.md` pattern |

`docName` is consumed at runtime via `getSceneDocument()` from `@innate/scene-catalog`; app-level `examples/*/src/lib/scene-catalog.ts` files only call `createSceneCatalog()`. The legacy basenames (`workspace-list.md`, `record-detail.md`, …) are historical — they survive only as `docHref` values in `scene-catalog-base.ts` and as `doc:` entries in `examples/admin-tanstack/public/index.md`.

**This folder is the source of truth** for agent implementation. Apps must not ship their own copy of a spec: the admin-tanstack dashboard copy was removed — specs are now read from `@innate/scene-specs` only, so there is no second copy to drift out of sync.

## Loading in apps

- Package: `@innate/scene-specs` (markdown exports + `data/*.json`)
- Runtime: `@innate/scene-catalog` → `getSceneDocument(sceneId)` embeds content via `scene-spec-contents.ts`
- Structured mapping (AI Agent): `data/scenes.json`（catalog 字段）+ `data/mappings.json`（spec 文件映射）；codegen 产出 `scene-mappings.ts`（`patternSceneMappings` / `specificSceneMappings` / `appSceneComponents`）
- 各 app 页面映射：`examples/admin-tanstack/scene-components.json`、`examples/admin-nextjs/scene-components.json`
- Regenerate after editing specs: `pnpm --filter @innate/scene-catalog generate:specs`（会校验 pattern / app mapping 对齐，失败即 exit 1）
