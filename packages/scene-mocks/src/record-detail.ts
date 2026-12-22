import type { RecordDetailSceneData } from "./types"
import recordDetailJson from "../data/record-detail.json"
import type { RecordDetailVariant } from "./api"

const raw = recordDetailJson as {
  summaryItems: RecordDetailSceneData["summary"]["items"]
  summaryDescriptions: Record<RecordDetailVariant, string>
  risk: RecordDetailSceneData["risk"]
  auditTimeline: RecordDetailSceneData["auditTimeline"]
}

/** admin-tanstack 版记录摘要描述（弯引号） */
export const recordDetailSummaryDescriptionTanstack =
  raw.summaryDescriptions.tanstack
/** admin-nextjs 版记录摘要描述（直角引号） */
export const recordDetailSummaryDescriptionNextjs =
  raw.summaryDescriptions.nextjs
export const recordDetailSummaryItems = raw.summaryItems
export const recordDetailRisk = raw.risk
export const recordDetailAuditTimeline = raw.auditTimeline

export type { RecordDetailVariant }

/** 同步读本地 mock；异步见 api.ts → fetchRecordDetail */
export function getRecordDetailMock(
  variant: RecordDetailVariant = "tanstack"
): RecordDetailSceneData {
  return {
    summary: {
      title: "记录摘要",
      description: raw.summaryDescriptions[variant],
      items: raw.summaryItems,
    },
    risk: raw.risk,
    auditTimeline: raw.auditTimeline,
  }
}
