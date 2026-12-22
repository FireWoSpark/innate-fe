"use client"

import type {
  ApprovalReviewSceneData,
  IntegrationHealthSceneData,
} from "@innate/scene-mocks"
import {
  fetchApprovalReview,
  fetchIntegrationHealth,
} from "@innate/scene-mocks"

/**
 * 场景数据访问层：视图 → 本文件 → @innate/scene-mocks 的 mock API。
 * 切换真实后端：createSceneApi({ baseUrl: "https://..." }) 或
 * 改为 fetch(`${API_BASE_URL}/api/scenes/...`)；响应形状不变。
 *
 * 延迟与 JSON 存储已下沉 scene-mocks（api.ts），此处只做转发。
 */
export function fetchApprovalReviewData(): Promise<ApprovalReviewSceneData> {
  return fetchApprovalReview()
}

export function fetchIntegrationHealthData(): Promise<IntegrationHealthSceneData> {
  return fetchIntegrationHealth()
}
