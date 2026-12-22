---
id: record-detail
last_updated: 2026-08-18
personas: [analyst, auditor]
depends_on_patterns:
  - pattern-detail-layout
  - pattern-audit-readonly-banner
category: detail
intent: decide
demo_route_admin_tanstack: /record-detail
demo_route_admin_nextjs: /record-detail
---

# Record Detail Scene Spec

## Scene Goal

- **Problem it solves:** Full-context reading of a single business record, including summary, risks, audit trail and related objects.
- **Success criteria:** The first screen answers three questions: what this is, what its current state is, and what can be done.
- **Use when:** users need to judge, review or audit a single record.
- **Avoid when:** batch browsing and processing is required (use workspace-list).

## Standard Component Tree

```tsx
<RecordDetailSceneView>
  <SceneIntro title="Record Detail Sample" chips={['Detail', 'Summary', 'Risk', 'Audit']} />
  <div className="grid xl:grid-cols-[1.3fr_0.9fr]">
    <InfoListCard title="Record Summary"
      description="The first screen must answer: what this is, its current state, and whether an action is needed."
      items={[{ label: 'Record Name', value: '...' }, { label: 'Current State', value: 'Audit read-only' }, ...]} />
    <InfoListCard title="Risks & Alerts"
      items={[{ label: 'Anomalies', value: '2 to review' }, ...]} />
  </div>
  <TableCard title="Audit Timeline" headers={['Time', 'Event', 'Actor', 'Result']} rows={...} />
</RecordDetailSceneView>
```

## Page Structure

| Block      | Required    | Notes                                                                             |
| ---------- | ----------- | --------------------------------------------------------------------------------- |
| Header     | Yes         | Name, status, primary actions; the first screen answers what/state/actions        |
| Summary    | Yes         | Key-field summary (`InfoListCard`); shows core attributes and current conclusion  |
| Side Panel | Recommended | Risks, audit, related info; supporting judgement and secondary actions            |
| Main       | Yes         | Details, attachments, timeline (`TableCard`); carries the primary content reading |
| Support    | Optional    | Read-only / locked hints; explains the current behavior boundary                  |

## Recommended Composition (Baseline Demo)

- Primary first-screen narrative: record summary + risks & alerts side by side; conclusion first, details later.
- Secondary information: the audit timeline carries the operation trail and answers "what happened, who did it".
- Drill-down / details: timeline rows or related-object links enter deeper pages.

## Audit & States

- Loading: detail fields and related objects not fully returned → placeholder summary first, progressive loading for secondary areas.
- Read-only: uneditable during audit period or due to permissions → keep change-request, notes or attachment entries.
- Archived: object invalid or in a historical period → emphasize historical read-only and provenance.
- Missing relation: related object absent or permission-restricted → explain why and how to recover.

## Key Constraints

- The first screen must answer "what / what state / what can be done"; bare field dumps are forbidden.
- Read-only periods do not hide edit intent; provide compliant entries such as change requests / notes.
- The audit timeline is reverse chronological; actor and result columns are mandatory.

## Acceptance Checklist

- [ ] Summary + risk/audit info + timeline three-part structure is complete
- [ ] Read-only/archived states have explicit visual and textual hints
- [ ] The audit timeline includes time, event, actor and result columns

## Reference Implementations

| App            | Page                                                       |
| -------------- | ---------------------------------------------------------- |
| admin-tanstack | `examples/admin-tanstack/src/pages/record-detail/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/record-detail/page.tsx`     |

Authoritative view (shared by both apps):`packages/scene-catalog/src/scene-views/record-detail-scene-view.tsx`
