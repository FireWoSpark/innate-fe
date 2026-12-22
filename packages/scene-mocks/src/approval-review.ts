import type { ApprovalReviewSceneData } from "./types"
import approvalReviewJson from "../data/approval-review.json"

export const approvalReviewDiffTable = (
  approvalReviewJson as ApprovalReviewSceneData
).diffTable
export const approvalReviewContext = (
  approvalReviewJson as ApprovalReviewSceneData
).reviewContext

export function getApprovalReviewMock(): ApprovalReviewSceneData {
  return approvalReviewJson as ApprovalReviewSceneData
}
