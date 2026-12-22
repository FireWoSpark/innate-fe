---
id: dashboard
last_updated: 2026-08-18
personas: [operator, manager]
depends_on_patterns:
  - pattern-kpi-cards
category: dashboard
intent: monitor
demo_route_admin_tanstack: /specific/dashboard
demo_route_admin_nextjs: /specific/dashboard
---

# Dashboard Scene Spec

## Scene Goal

- **Problem it solves:** Give users a single-screen overview of overall health so they can spot problems and navigate to the right analysis or action page.
- **Success criteria:** Within 5 seconds of the first screen a user can answer "what's the overall status, where are the anomalies, where do I go to act".
- **Use when:** users need metric overviews, trend comparison, structural analysis and anomaly drill-down.
- **Avoid when:** the main task is browsing a batch of similar records (use workspace-list) or deep-reading a single record (use record-detail).

## Standard Component Tree

```tsx
<DashboardSceneView>
  <div className="grid md:grid-cols-3">
    <DashboardTeamMembers />
    <DashboardSubscriptions />
    <DashboardRevenue />
  </div>
  <div className="grid md:grid-cols-3">
    <DashboardChat /> {/* 1 column */}
    <DashboardExercise /> {/* spans 2 columns */}
  </div>
  <div className="grid md:grid-cols-3">
    <DashboardPayments /> {/* spans 2 columns */}
    <DashboardPaymentMethod />
  </div>
</DashboardSceneView>
```

## Page Structure

| Block    | Required | Notes                                                                                                         |
| -------- | -------- | ------------------------------------------------------------------------------------------------------------- |
| Header   | Yes      | Title, scope, primary actions; explains the business topic and current analysis scope                         |
| Controls | Optional | Time, dimension and filter pickers; switch the observation angle and analysis basis                           |
| Summary  | Yes      | KPI card group so users can judge overall health on the first screen (see `DashboardRevenue`: metric + trend) |
| Main     | Yes      | Trend chart / structure chart / primary view; carries core analysis and anomaly judgement                     |
| Details  | Optional | Drill-down table or detail cards; supports locating issues and entering deeper pages                          |

## Recommended Composition (Baseline Demo)

- Primary first-screen narrative: a three-column KPI / summary row (team, subscriptions, revenue) shows the overall level at a glance.
- Secondary information: workbench / analysis modules (chat, exercise) on the same screen with a lighter hierarchy.
- Drill-down / details: payment flows and payment method cards provide entry points into deeper pages.

## Audit & States

- Loading: metrics and charts not yet returned → show skeletons and a "last updated" placeholder.
- No data: nothing analyzable under current filters → suggest adjusting parameters and returning to the default basis.
- Stale data: sync time exceeds the threshold → show a freshness notice with a troubleshooting entry.
- Anomaly alert: key metric out of range or volatile → highlight the anomaly card and support drill-down.

## Key Constraints

- The first screen must answer "overall status"; empty charts as placeholders are forbidden.
- KPI cards and trend charts are distinct responsibilities; do not merge them into one static card.
- Every drill-down point must target a real page; fake "click does nothing" entries are forbidden.

## Acceptance Checklist

- [ ] The three-row card grid maps to the standard component tree
- [ ] Every summary card contains two layers: value + change/note
- [ ] At least one module supports local interaction (e.g. team member role switching)
- [ ] Spacing uses `gap-*` and the `--spacing-section` token

## Reference Implementations

| App            | Page                                                            |
| -------------- | --------------------------------------------------------------- |
| admin-tanstack | `examples/admin-tanstack/src/pages/specific/dashboard/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/specific/dashboard/page.tsx`     |

Authoritative view (shared by both apps):`packages/scene-catalog/src/scene-views/dashboard/dashboard-scene-view.tsx` (cards in `packages/scene-catalog/src/scene-views/dashboard/`)
