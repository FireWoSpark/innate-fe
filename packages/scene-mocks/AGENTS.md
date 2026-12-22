# AGENTS — @innate/scene-mocks

> 给 AI Agent / coding agent 的速查。人读完整说明见 [README.md](./README.md)。

## 这是什么

Mock server 模板：**JSON = 存储，`fetch*` = endpoint**。视图只调 `fetch*`，不直接读 JSON。

```
data/<id>.json  →  src/api.ts fetchXxx()  →  视图 / scene-views
```

## 硬规则（违反即错）

1. **一场景一 JSON**：`data/<id>.json` 顶层形状 = `XxxSceneData`（API 响应体）。
2. **一 endpoint 一函数**：`fetchXxx()` 在 `src/api.ts`，path = `/api/scenes/<id>`。
3. **视图禁止 import `data/*.json`**，只 import `@innate/scene-mocks` 的 `fetch*`。
4. **DTO 只在 `src/types.ts`**，复用 `MetricItem`/`TableData`/`InfoListData`。
5. **改文案先改 JSON**，再跑测试；不要在 `.ts` 里写死业务数据。
6. **新代码不用 `getXxxMock()`**（那是兼容层）；统一 `await fetchXxx()`。
7. **门禁**：`typecheck` + `test` + `lint` 全绿再收口。

## 新增一个 mock 接口（按序 checklist）

```
[ ] 1. types.ts：export interface XxxSceneData { ... }
[ ] 2. data/<id>.json：顶层 = XxxSceneData 实例（kebab-case 文件名）
[ ] 3. api.ts：
        import <id>Json from "../data/<id>.json"
        createSceneApi 内：get<Id>: () => endpoint<...>("/api/scenes/<id>", () => <id>Json as ...)
        底部：export function fetch<Id>(): Promise<...> { return sceneApi.get<Id>() }
[ ] 4. （可选）src/<id>.ts 同步兼容层 + index.ts export *
[ ] 5. src/api.test.ts：至少 1 条 async 形状断言
[ ] 6. pnpm --filter @innate/scene-mocks typecheck && test && lint
[ ] 7. 视图：await fetch<Id>()，禁止 import JSON
```

### 模板片段（api.ts）

```ts
import todoCenterJson from "../data/todo-center.json"
// 类型：import type { TodoCenterSceneData } from "./types"

// createSceneApi 返回对象内：
getTodoCenter: () =>
  endpoint<TodoCenterSceneData>("/api/scenes/todo-center", () =>
    todoCenterJson as TodoCenterSceneData
  ),

// 文件末尾：
export function fetchTodoCenter(): Promise<TodoCenterSceneData> {
  return sceneApi.getTodoCenter()
}
```

### JSON 示例（data/todo-center.json）

```json
{
  "metrics": [{ "label": "待办", "value": "12", "hint": "含 3 条超时" }],
  "tasksTable": {
    "title": "任务列表",
    "headers": ["任务", "负责人", "状态"],
    "rows": [["补录能耗", "王晨", "进行中"]]
  }
}
```

## API 约定

| 项        | 约定                                                    |
| --------- | ------------------------------------------------------- |
| 路径      | `GET /api/scenes/<kebab-id>`                            |
| mock 延迟 | 默认 300ms（`latencyMs: 0` 关闭）；骨架屏依赖延迟       |
| 真实后端  | `createSceneApi({ baseUrl })` → `fetch(baseUrl + path)` |
| 响应      | JSON，形状 = `XxxSceneData`                             |
| 错误      | 非 2xx throw `Scene API <path> failed: <status>`        |

## 现有 endpoint 速查

| id                 | fetch*                        | JSON                           |
| ------------------ | ----------------------------- | ------------------------------ |
| dashboard          | `fetchDashboard`              | `data/dashboard.json`          |
| workspace-list     | `fetchWorkspaceList`          | `data/workspace-list.json`     |
| record-detail      | `fetchRecordDetail(variant?)` | `data/record-detail.json`      |
| integration-health | `fetchIntegrationHealth`      | `data/integration-health.json` |
| approval-review    | `fetchApprovalReview`         | `data/approval-review.json`    |
| reporting-wizard   | `fetchReportingWizard`        | `data/reporting-wizard.json`   |
| policy-settings    | `fetchPolicySettings`         | `data/policy-settings.json`    |

## 目录

```
packages/scene-mocks/
  data/           # JSON 存储（唯一数据源）
  src/types.ts    # DTO
  src/api.ts      # endpoint + createSceneApi
  src/api.test.ts # 形状/延迟测试
  src/<scene>.ts  # 可选同步兼容层
  README.md       # 人读完整指南
  AGENTS.md       # 本文件
```

## 常见错误

| 症状                         | 原因                               | 处理                                          |
| ---------------------------- | ---------------------------------- | --------------------------------------------- |
| 视图直接改 JSON 字段读不到   | 视图 import 了 JSON 或改了兼容常量 | 改 `data/*.json`，视图 `await fetch*`         |
| typecheck 报 JSON 类型不匹配 | JSON 与 `XxxSceneData` 字段不一致  | 对齐 types 或改 JSON                          |
| 测试一直 ~300ms              | 默认 latency                       | 测形状可用 `createSceneApi({ latencyMs: 0 })` |
| 真实接口 404                 | path 不是 `/api/scenes/<id>`       | 与 `createSceneApi` path 对齐                 |

## 验证命令

```bash
pnpm --filter @innate/scene-mocks typecheck
pnpm --filter @innate/scene-mocks test
pnpm --filter @innate/scene-mocks lint
```
