# @innate/scene-mocks

7 个基准 demo 场景的 **mock server 模板**：数据在 `data/*.json`（存储），访问走 `src/api.ts` 的 endpoint 函数。

> 给 AI Agent 的速查见同目录 [AGENTS.md](./AGENTS.md)。

## 架构

```
data/*.json          ← mock「存储」（与 API 响应体同形）
       ↓
src/api.ts           ← 一函数一 API：fetchDashboard() / fetchWorkspaceList() …
       ↓
createSceneApi()     ← 缺省：读 JSON + 300ms 延迟；baseUrl：fetch 真实 HTTP
       ↓
视图 scene-views     ← 只依赖 fetch* / sceneApi，不直接 import data/*.json
```

| 场景               | 存储                           | API                                              |
| ------------------ | ------------------------------ | ------------------------------------------------ |
| Dashboard          | `data/dashboard.json`          | `fetchDashboard()` → `GET /api/scenes/dashboard` |
| Workspace 列表     | `data/workspace-list.json`     | `fetchWorkspaceList()`                           |
| Record Detail      | `data/record-detail.json`      | `fetchRecordDetail(variant?)`                    |
| Integration Health | `data/integration-health.json` | `fetchIntegrationHealth()`                       |
| Approval Review    | `data/approval-review.json`    | `fetchApprovalReview()`                          |
| Reporting Wizard   | `data/reporting-wizard.json`   | `fetchReportingWizard()`                         |
| Policy Settings    | `data/policy-settings.json`    | `fetchPolicySettings()`                          |

## 用法

```ts
import { fetchWorkspaceList, createSceneApi } from "@innate/scene-mocks"

// mock server（默认 300ms 延迟，骨架屏可验证）
const data = await fetchWorkspaceList()

// 切真实后端（路径约定 /api/scenes/<id>）
const api = createSceneApi({ baseUrl: "https://api.example.com", latencyMs: 0 })
const live = await api.getWorkspaceList()
```

## 如何新增一个 Mock 接口（场景）

以新增 `GET /api/scenes/todo-center` 为例，按顺序做 6 步：

### 1. 定 DTO（响应体形状）

在 [`src/types.ts`](./src/types.ts) 增加聚合类型，字段与 scene-blocks props 对齐：

```ts
/** Todo Center 场景 */
export interface TodoCenterSceneData {
  metrics: MetricItem[]
  tasksTable: TableData
}
```

**规则**：一个场景一个 `XxxSceneData`；复用 `MetricItem` / `TableData` / `InfoListData`，不要为 UI 样式字段建模。

### 2. 写 JSON 存储

新建 `data/todo-center.json`，**顶层结构 = `TodoCenterSceneData`**（API 响应体原样）：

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

**规则**：

- 只放数据，不放函数/注释以外的逻辑
- 文案与基准 demo 一致（改 demo 先改这里）
- 文件名 kebab-case，与 endpoint id 一致

### 3. 加 endpoint（一函数一 API）

在 [`src/api.ts`](./src/api.ts)：

1. `import todoCenterJson from "../data/todo-center.json"`
2. 在 `createSceneApi` 返回对象里加：

```ts
/** GET /api/scenes/todo-center */
getTodoCenter: () =>
  endpoint<TodoCenterSceneData>("/api/scenes/todo-center", () =>
    todoCenterJson as TodoCenterSceneData
  ),
```

3. 文件底部加具名转发（与现有 `fetch*` 一致）：

```ts
export function fetchTodoCenter(): Promise<TodoCenterSceneData> {
  return sceneApi.getTodoCenter()
}
```

**规则**：`path` 必须是 `/api/scenes/<kebab-id>`；`local` 只读 JSON，不写业务计算。

### 4. 兼容层（可选，仅当有人用同步常量）

若需要 `getXxxMock()` / 导出常量，新建 `src/todo-center.ts` 从 JSON 派生，并在 `src/index.ts` `export *`。

**新代码一律用 `fetch*`**，兼容层只服务存量引用。

### 5. 导出

- `src/index.ts`：确保 `export * from "./api"` 已覆盖新 `fetch*`（已全量导出则无需改）
- 如有兼容模块：`export * from "./todo-center"`

### 6. 测试与门禁

在 [`src/api.test.ts`](./src/api.test.ts) 补一条：

```ts
it("fetchTodoCenter resolves JSON shape", async () => {
  const data = await fetchTodoCenter()
  expect(data.metrics.length).toBeGreaterThan(0)
  expect(data.tasksTable.rows.length).toBeGreaterThan(0)
})
```

然后跑：

```bash
pnpm --filter @innate/scene-mocks typecheck
pnpm --filter @innate/scene-mocks test
pnpm --filter @innate/scene-mocks lint
```

### 7. 接到视图（跨包）

在 `@innate/scene-catalog` 的 scene-views 或 app 页：

```ts
import { fetchTodoCenter } from "@innate/scene-mocks"
// 或经 scene-data.ts 转发（与 approval-review 同法）
const data = await fetchTodoCenter()
```

视图 **禁止** `import ... from "../data/todo-center.json"`。

---

## 兼容层

`getXxxMock()` 与 `workspaceListMetrics` 等常量仍导出，**数据源同为 JSON**（同步读存储）。新代码请优先用 `fetch*`。

## 切换真实后端

| 阶段    | 做法                                                             |
| ------- | ---------------------------------------------------------------- |
| 纯 mock | 默认 `fetchXxx()` → JSON + 300ms                                 |
| 联调    | `createSceneApi({ baseUrl })` → `fetch(baseUrl + path)`          |
| 生产    | 同上；或 app 内自建 fetch，**响应形状必须仍满足 `XxxSceneData`** |

## 开发

```bash
pnpm --filter @innate/scene-mocks typecheck
pnpm --filter @innate/scene-mocks test
pnpm --filter @innate/scene-mocks lint
```
