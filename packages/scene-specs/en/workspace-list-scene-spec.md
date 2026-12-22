---
id: workspace-list
last_updated: 2026-08-18
personas: [operator, analyst]
depends_on_patterns:
  - pattern-filterbar
  - pattern-kpi-cards
  - pattern-list-table
category: list
intent: act
demo_route_admin_tanstack: /workspace-list
demo_route_admin_nextjs: /workspace-list
---

# Workspace List Scene Spec

## Scene Goal

- **Problem it solves:** A list workbench centered on **filtering, sorting, batch actions and opening details** (ledgers, orders, assets, tickets).
- **Success criteria:** Users can quickly narrow the scope, spot anomalous rows, run batch actions or open details.
- **Use when:** the main task is browsing and processing a batch of homogeneous records.
- **Avoid when:** deep-reading a single record (use record-detail) or multi-step creation (use reporting-wizard).

## Standard Component Tree

```tsx
<WorkspaceListSceneView>
  <SceneIntro title="Workspace List Sample" chips={['List', 'Filterbar', 'Batch Action', 'Table']} />
  <Card>
    <CardHeader><CardTitle>Filter & Action Bar</CardTitle></CardHeader>
    <CardContent>
      {/* Left: search Input + time-range Select + advanced filter */}
      {/* Right: batch assign + import data (primary actions) */}
    </CardContent>
  </Card>
  <MetricCards
    items={[
      { label: 'Pending Records', value: '128', hint: '+14 vs yesterday' },
      { label: 'Anomalies', value: '9', hint: 'High-risk items first' },
      { label: 'Auto-archive Rate', value: '82%', hint: '+6% vs last month' },
    ]}
  />
  <TableCard title="Records" headers={['Record', 'Owner', 'Status', 'Updated', 'Source']} rows={...} />
</WorkspaceListSceneView>
```

## Page Structure

| Block             | Required    | Notes                                                                      |
| ----------------- | ----------- | -------------------------------------------------------------------------- |
| `SceneIntro`      | Recommended | Scene description and pattern chips                                        |
| `FilterActionBar` | Yes         | Search, time/status filters, advanced filter, import/batch actions         |
| `SummaryMetrics`  | Optional    | At most 3 KPIs (pending, anomalies, ratio) via `MetricCards`               |
| `RecordTable`     | Yes         | Primary list; inline status, owner, source, entry to details (`TableCard`) |

## Recommended Composition (Baseline Demo)

- Primary first-screen narrative: filter & action bar plus the record table; browsing and processing is the only main line.
- Secondary information: `MetricCards` only hint at scale and anomalies; they must not steal the table's narrative.
- Drill-down / details: row click or the action column enters record-detail.

## Audit & States

- Empty list: first-time setup or no records → offer create, import or a relaxed filter.
- Batch in progress: async tasks such as import, assign, export running → show progress and the undo boundary.
- No filter results: filters too strict or data missing → keep the filters and suggest a relaxation path.
- Read-only / restricted: current role cannot edit or the period is locked → hide write actions, keep viewing.

## Key Constraints

- A "fake list" of just a search box plus an empty table is forbidden.
- Batch actions need a selection state or an explicit scope.
- The status column must be readable through color + text, never color alone.

## Acceptance Checklist

- [ ] Filter + table + at least one batch/primary action
- [ ] `MetricCards` does not steal the table's main narrative
- [ ] Table columns include: name, owner, status, updated time, source
- [ ] Reference implementation exists: `packages/scene-catalog/src/scene-views/workspace-list-scene-view.tsx`

## Reference Implementations

| App            | Page                                                        |
| -------------- | ----------------------------------------------------------- |
| admin-tanstack | `examples/admin-tanstack/src/pages/workspace-list/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/workspace-list/page.tsx`     |

Authoritative view (shared by both apps):`packages/scene-catalog/src/scene-views/workspace-list-scene-view.tsx`
