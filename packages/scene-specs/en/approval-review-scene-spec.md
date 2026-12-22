---
id: approval-review
last_updated: 2026-11-15
personas: [manager, auditor]
depends_on_patterns:
  - pattern-detail-layout
category: approval
intent: govern
demo_route_admin_tanstack: /approval-review
demo_route_admin_nextjs: /approval-review
---

# Approval Review Scene Spec

## Scene Goal

- **Problem it solves:** A standard layout for approval flows, diff comparison, approval record trails, review comments and final disposition decisions.
- **Success criteria:** A reviewer sees at a glance "what changed, how risky, who handled it, what are my decision options", and the decision actions never scroll away.
- **Use when:** users must approve or reject content submitted by others.
- **Avoid when:** only reading a single record (use record-detail) or batch processing (use workspace-list).

## Standard Component Tree

```tsx
<ApprovalReviewSceneView>
  <DecisionResult />     {/* After approval, pinned on top: change detail + unchanged content */}
  <SceneIntro title="Approval Review Sample" chips={['Approval', 'Diff', 'Comment', 'Decision']} />
  <div className="grid xl:grid-cols-[1.1fr_0.9fr]">
    <TableCard title="Change Diff Overview" description="The left main area focuses on diff entries, risk level and impact scope."
      headers={['Field', 'Old Value', 'New Value', 'Risk']}
      rows={[['Emission factor version', '2025.10', '2026.02', 'Medium'], ['Gas usage', '12,440 Nm³', '12,980 Nm³', 'High'], ...]} />
    <InfoListCard title="Review Context"
      items={[{ label: 'Submitter', value: 'Wang Chen' }, { label: 'Submitted', value: 'Today 09:16' },
              { label: 'SLA', value: '24 hours' }, { label: 'Current Verdict', value: 'Pending review' }]} />
  </div>
  <Card> {/* Approval record list */}
    <CardHeader><CardTitle>Approval Records</CardTitle></CardHeader>
    <CardContent className="flex flex-col gap-2">
      {approvalRecords.map((record) => (
        <Badge variant={actionVariant(record.action)}>{record.actionLabel}</Badge>
        // Submit / comment / return / approve, with operator, time and reason, in chronological order
      ))}
    </CardContent>
  </Card>
  <Card>
    <CardHeader><CardTitle>Approval Actions</CardTitle></CardHeader>
    <CardContent className="flex items-center justify-end gap-2">
      <Button variant="outline">Reject for Revision</Button>  {/* opens reason input; reason required */}
      <Button variant="outline">Add Comment</Button>
      <Button>Approve Change</Button>  {/* DecisionResult pinned on top after approval */}
    </CardContent>
  </Card>
</ApprovalReviewSceneView>
```

## Page Structure

| Block            | Required    | Notes                                                                                        |
| ---------------- | ----------- | -------------------------------------------------------------------------------------------- |
| Decision Result  | Conditional | After approval, pinned on top: changed detail + explicit "unchanged" content list            |
| Header           | Yes         | Submitter, SLA, status; frames the approval context and current node                         |
| Main             | Yes         | Diff comparison / impact scope (`TableCard`); puts the content to be judged in the main view |
| Side Panel       | Recommended | Context (`InfoListCard`); updates the verdict in place after a decision                      |
| Approval Records | Yes         | Action list: submit / comment / return / approve, chronological audit trail                  |
| Actions          | Yes         | Approve, reject, add comment; fixed position so they never scroll away                       |
| Support          | Optional    | Locked-state and permission hints; clarify what can and cannot be done                       |

## Recommended Composition (Baseline Demo)

- Primary first-screen narrative: the change diff table (old / new / risk); all decision info is front-loaded.
- Secondary information: right-side review context (submitter, SLA, verdict) completes the flow background; the verdict updates in place after a decision.
- Audit trail: the approval record list (submit / comment / return / approve + reasons) follows the main area, chronological.
- Decision feedback: after approval a DecisionResult card pins to the top (changed detail + unchanged list); the original layout stays.
- Drill-down / details: diff rows open finer historical versions or impact scope.

## Audit & States

- Pending: the current node waits for handling → always show SLA, submitter and a diff summary.
- Rejected: not approved, needs more material → keep the rejection reason and a resubmit entry; the return lands in the approval records.
- Escalated: timeout or high risk triggered escalation → highlight risk level and the responsibility chain.
- Locked: approval complete or the window closed → keep audit reading and export only; approval records stay as the full trail.

## Key Constraints

- Diff comparison must show old and new values in pairs; showing only new values is forbidden.
- Decision actions (approve/reject) and the diff must be visible together without scrolling.
- Approval actions need confirmation or operation feedback; silent direct changes are forbidden.
- Pure-toast approval without backend state is forbidden: every decision must append to the approval record list.
- Rejection requires a reason (required input); comments are optional; both land in the approval records.
- Unchanged content must be listed explicitly; leaving it empty for users to guess is forbidden.

## Acceptance Checklist

- [ ] Diff table + review context + approval record list + action bar are all present
- [ ] Risk level has its own readable column in the table
- [ ] The primary action (approve) gives clear feedback (toast / state change / record appended)
- [ ] After approval, the change detail and "unchanged" list appear on top while the context stays

## Reference Implementations

| App            | Page                                                         |
| -------------- | ------------------------------------------------------------ |
| admin-tanstack | `examples/admin-tanstack/src/pages/approval-review/page.tsx` |
| admin-nextjs   | `examples/admin-nextjs/src/app/approval-review/page.tsx`     |

Authoritative view (shared by both apps):`packages/scene-catalog/src/scene-views/approval-review-scene-view.tsx`
