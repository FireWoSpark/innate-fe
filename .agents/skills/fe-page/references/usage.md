# 组件用法怎么查

技能只做选型，**不抄** props / variant；用法的事实源是 showcase demo 与参考实现，按表打开对照抄。`examples/<id>` 在 examples 仓（框架仓内读 `innate-fe-examples/examples/<id>`），命令在 examples 仓根跑（命令表见 [repo-map](../../fe-overview/references/repo-map.md)）。

Live：`pnpm --filter @innate/web-showcase dev` → http://localhost:4003

分类与成员以 `examples/web-showcase/src/app/components/routes.ts` 的 `componentRoutes[].category` 为准。`src/components/blocks/<slug>-demo.tsx` 是 **L1 demo**（侧栏 Primitives → `/components/<slug>`）；侧栏 **Composites** 才是 L2（`/blocks/<slug>`），两套别混。

## 查法

| 你要                                                | 看哪里                                                                                                                                                                                                                                      |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 有没有这个 L1、从哪 import                          | `packages/ui/src/components/ui/<kebab-case>.tsx` 在不在（`index.ts` 是 `export *` 汇总，按组件名 grep 搜不到）                                                                                                                              |
| 它属于 layout / forms / overlay 哪一类              | `examples/web-showcase/src/app/components/routes.ts` 的 `componentRoutes[].category`                                                                                                                                                        |
| Button / Dialog / Form / Table 等怎么写             | `examples/web-showcase/src/components/blocks/<slug>-demo.tsx`；页面 `/components/<slug>`                                                                                                                                                    |
| DataTable / PageContainer / SectionCards / 面积图   | `/blocks/<slug>`；实现见 `packages/admin-composites`（DataTable 是 demo 形态，业务列表自建列，见 scenes.md）                                                                                                                                |
| SceneIntro / MetricCards / TableCard / InfoListCard | `import { … } from "@innate/scene-catalog/scene-blocks"`；`/blocks/scene-blocks`                                                                                                                                                            |
| SpecPageShell（整页壳，showcase 不嵌）              | `examples/admin-tanstack/src/components/admin-layout.tsx`                                                                                                                                                                                   |
| AI 工作台：外框 / Dock / 工具面板 / 输入框 / 起手页 | `import { … } from "@innate/ai-ui"`；清单 `packages/ai-ui/docs/llms.txt`；整页参考 examples 仓的 `mira-workspace` 示例（包 `@innate/domain-mira-workspace`，独立预览 `pnpm --filter @innate/domain-mira-workspace dev:standalone` → :4024） |
| 一整页怎么拼                                        | `packages/scene-catalog/src/scene-views/<id>-scene-view.tsx` + `examples/admin-tanstack/src/pages/<scene>/page.tsx`；CRUD 全流程参考 `examples/order-admin/src/pages/`                                                                      |
| 消费约定（`cn` / CVA / token）                      | `fe-overview` §3                                                                                                                                                                                                                            |

`<slug>` 与导出名对应：`button` → `ButtonDemo` → `/components/button`。不要凭训练数据写 shadcn 旧 API。

## 五个易踩的 API 细节

- **`Checkbox` 不是原生 button**：Base UI 默认渲染 `span[role=checkbox]`，禁用态是 `aria-disabled` 而非 `disabled` 属性。测试断言禁用查 `aria-disabled`（用 `toBeDisabled()` 前先确认渲染形态）。
- **`DropdownMenuTrigger` 用 `render={<Button … />}`**，不是 shadcn 旧版的 `asChild`；触发器内容作为 children 传。
- **`Select` 要传 `items` 映射**：Base UI 的 `SelectValue` 没有 `items` 时渲染**原始 value**（界面直接露出 `"all"` / `"draft"`）。传 `items={{ value: "标签" }}` 后 `SelectValue` 才显示标签。
- **sonner 的 `Toaster` 要插件自己挂**：壳层没有统一挂载点（TODO），未挂 `Toaster` 的树里 `toast.success` / `toast.warning` **静默 no-op**——在插件布局自挂一份（参考 `examples/order-admin/src/components/domain-layout.tsx`）。
- **`@innate/ai-ui` 是纯界面**：`Dock` / `ToolPanel` 不带路由，跳转、开关状态由调用方经回调决定；`Composer` 提交后输入框即清空，发送失败要调用方自己回填草稿（参考 examples 仓 `mira-workspace` 示例包 `@innate/domain-mira-workspace` 下的 `src/pages/messages-page.tsx`）。

## 常用 L2 import

```tsx
import { Button, Card, cn } from "@innate/ui"
import PageContainer from "@innate/admin-composites/page-container"
import { SceneIntro, MetricCards } from "@innate/scene-catalog/scene-blocks"
import { Composer, Dock, WorkspaceFrame } from "@innate/ai-ui"
// subpath 导出清单以各包 package.json 为准
```
