/**
 * Mock Server API 访问层（模板）。
 *
 * - data/*.json = mock server 的「存储」（与 API 响应体同形）
 * - 每个 fetchXxx  = 一个 endpoint；缺省读本地 JSON + 模拟延迟
 * - createSceneApi({ baseUrl }) 切到真实 HTTP，路径约定 /api/scenes/<id>
 *
 * 视图只依赖 fetch* / sceneApi，不直接 import data/*.json。
 */
import type {
  ApprovalReviewSceneData,
  DashboardSceneData,
  IntegrationHealthSceneData,
  PolicySettingsSceneData,
  RecordDetailSceneData,
  ReportingWizardSceneData,
  WorkspaceListSceneData,
} from "./types"

import approvalReviewJson from "../data/approval-review.json"
import dashboardJson from "../data/dashboard.json"
import integrationHealthJson from "../data/integration-health.json"
import policySettingsJson from "../data/policy-settings.json"
import recordDetailJson from "../data/record-detail.json"
import reportingWizardJson from "../data/reporting-wizard.json"
import workspaceListJson from "../data/workspace-list.json"

export type RecordDetailVariant = "tanstack" | "nextjs"

export interface SceneApiOptions {
  /** 真实后端基址（如 https://api.example.com）；缺省走本地 JSON mock */
  baseUrl?: string
  /** mock 延迟毫秒（骨架屏验证出口），默认 300；设 0 关闭 */
  latencyMs?: number
}

function delay(ms: number): Promise<void> {
  if (ms <= 0) return Promise.resolve()
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

/** 由 JSON 存储组装 Record Detail 响应（处理两端引号文案变体） */
function buildRecordDetail(
  variant: RecordDetailVariant
): RecordDetailSceneData {
  const raw = recordDetailJson as {
    summaryItems: RecordDetailSceneData["summary"]["items"]
    summaryDescriptions: Record<RecordDetailVariant, string>
    risk: RecordDetailSceneData["risk"]
    auditTimeline: RecordDetailSceneData["auditTimeline"]
  }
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

/**
 * 创建场景 API 客户端。
 * 默认：本地 JSON + latency（mock server）；baseUrl：fetch 真实接口。
 */
export function createSceneApi(options: SceneApiOptions = {}) {
  const { baseUrl, latencyMs = 300 } = options

  async function endpoint<T>(path: string, local: () => T): Promise<T> {
    if (baseUrl) {
      const url = `${baseUrl.replace(/\/$/, "")}${path}`
      const res = await fetch(url, { headers: { Accept: "application/json" } })
      if (!res.ok) {
        throw new Error(`Scene API ${path} failed: ${res.status} ${res.statusText}`)
      }
      return (await res.json()) as T
    }
    await delay(latencyMs)
    return clone(local())
  }

  return {
    /** GET /api/scenes/dashboard */
    getDashboard: () =>
      endpoint<DashboardSceneData>("/api/scenes/dashboard", () =>
        dashboardJson as DashboardSceneData
      ),
    /** GET /api/scenes/workspace-list */
    getWorkspaceList: () =>
      endpoint<WorkspaceListSceneData>("/api/scenes/workspace-list", () =>
        workspaceListJson as WorkspaceListSceneData
      ),
    /** GET /api/scenes/record-detail?variant=tanstack|nextjs */
    getRecordDetail: (variant: RecordDetailVariant = "tanstack") =>
      endpoint<RecordDetailSceneData>(
        `/api/scenes/record-detail?variant=${variant}`,
        () => buildRecordDetail(variant)
      ),
    /** GET /api/scenes/integration-health */
    getIntegrationHealth: () =>
      endpoint<IntegrationHealthSceneData>(
        "/api/scenes/integration-health",
        () => integrationHealthJson as IntegrationHealthSceneData
      ),
    /** GET /api/scenes/approval-review */
    getApprovalReview: () =>
      endpoint<ApprovalReviewSceneData>("/api/scenes/approval-review", () =>
        approvalReviewJson as ApprovalReviewSceneData
      ),
    /** GET /api/scenes/reporting-wizard */
    getReportingWizard: () =>
      endpoint<ReportingWizardSceneData>("/api/scenes/reporting-wizard", () =>
        reportingWizardJson as ReportingWizardSceneData
      ),
    /** GET /api/scenes/policy-settings */
    getPolicySettings: () =>
      endpoint<PolicySettingsSceneData>("/api/scenes/policy-settings", () =>
        policySettingsJson as PolicySettingsSceneData
      ),
  }
}

export type SceneApi = ReturnType<typeof createSceneApi>

/** 默认客户端：本地 JSON mock server（300ms 延迟） */
export const sceneApi: SceneApi = createSceneApi()

// ── 具名 fetch*（endpoint 一函数一 API，视图直接用） ──────────────

export function fetchDashboard(): Promise<DashboardSceneData> {
  return sceneApi.getDashboard()
}

export function fetchWorkspaceList(): Promise<WorkspaceListSceneData> {
  return sceneApi.getWorkspaceList()
}

export function fetchRecordDetail(
  variant: RecordDetailVariant = "tanstack"
): Promise<RecordDetailSceneData> {
  return sceneApi.getRecordDetail(variant)
}

export function fetchIntegrationHealth(): Promise<IntegrationHealthSceneData> {
  return sceneApi.getIntegrationHealth()
}

export function fetchApprovalReview(): Promise<ApprovalReviewSceneData> {
  return sceneApi.getApprovalReview()
}

export function fetchReportingWizard(): Promise<ReportingWizardSceneData> {
  return sceneApi.getReportingWizard()
}

export function fetchPolicySettings(): Promise<PolicySettingsSceneData> {
  return sceneApi.getPolicySettings()
}
