---
id: integration-health
last_updated: 2026-08-18
personas: [operator, admin]
depends_on_patterns:
  - pattern-kpi-cards
  - pattern-list-table
category: integration
intent: integrate
demo_route_admin_tanstack: /integration-health
demo_route_admin_nextjs: /integration-health
---

# Integration Health Scene Spec

## Scene Goal

- **Problem it solves:** Connection-health monitoring, sync alerts, failure retries and an integration operations dashboard.
- **Success criteria:** Users first judge overall health, then locate the specific failing connector and complete troubleshooting.
- **Use when:** the system depends on multiple external sources (IoT, ERP, SFTP, API) and needs unified sync monitoring.
- **Avoid when:** focusing on a single data issue (use record-detail).

## Standard Component Tree

```tsx
<IntegrationHealthSceneView>
  <SceneIntro
    title="Integration Health Sample"
    chips={["Integration", "Sync", "Alert", "Freshness"]}
  />
  <MetricCards
    items={[
      {
        label: "Running Connectors",
        value: "18",
        hint: "15 healthy in the last 24h",
      },
      { label: "Sync Success Rate", value: "98.4%", hint: "7-day average" },
      { label: "Open Alerts", value: "4", hint: "2 high priority" },
    ]}
  />
  <TableCard
    title="Connector Status"
    description="Unified view of sync health across ERP, IoT, file imports, etc."
    headers={["Connector", "Source", "Last Sync", "Status", "Action"]}
    rows={[
      ["ERP-Production", "SAP", "Today 08:55", "Healthy", "View logs"],
      ["IoT-Meter-East", "MQTT Gateway", "Today 08:48", "Delayed", "Retry"],
      ["Finance-Upload", "SFTP", "Today 07:20", "Failed", "Troubleshoot"],
      ["ESG-Supplier", "API", "Yesterday 23:10", "Healthy", "View details"],
    ]}
  />
</IntegrationHealthSceneView>
```

## Page Structure

| Block   | Required | Notes                                                                                            |
| ------- | -------- | ------------------------------------------------------------------------------------------------ |
| Summary | Yes      | Connector overview metrics (`MetricCards`); prioritize overall integration health                |
| Main    | Yes      | Connector status list (`TableCard`); unified view of source system, sync time and failure status |
| Details | Optional | Failure reasons and retries; troubleshooting entry and recent sync logs                          |
| Support | Optional | Data freshness rules; explain the health and success-rate basis                                  |

## Recommended Composition (Baseline Demo)

- Primary first-screen narrative: three overview metrics (running connectors / success rate / alerts) for an instant health check.
- Secondary information: the connector status table, row by row with source, last sync, status and actions.
- Drill-down / details: failed/delayed rows enter logs or the retry flow via "troubleshoot / retry".

## Audit & States

- Healthy: stable sync, no anomalies → show last success time and success rate.
- Delayed: sync not finished on time but recoverable → hint at impact scope and allow retry.
- Failed: last run failed or credentials expired → show error reason, logs and troubleshooting actions.
- Retrying: system is auto-recovering → explain retry count and next run time.

## Key Constraints

- Health metric bases (e.g. success-rate window) must be explained on the page; numbers without a basis are forbidden.
- The status column needs color + text dual channels; never color alone.
- Failed connectors must offer a troubleshooting entry (logs / retry); marking without handling is forbidden.

## Acceptance Checklist

- [ ] Overview metrics + connector status table structure is complete
- [ ] Status column covers healthy / delayed / failed / retrying
- [ ] Failed and delayed rows have matching actions (retry / troubleshoot)

## Reference Implementations

| App            | Page                                                            |
| -------------- | --------------------------------------------------------------- |
| admin-tanstack | `examples/admin-tanstack/src/pages/integration-health/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/integration-health/page.tsx`     |

Authoritative view (shared by both apps):`packages/scene-catalog/src/scene-views/integration-health-scene-view.tsx`
