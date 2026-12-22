import { describe, expect, it } from "vitest"
import {
  createSceneApi,
  fetchApprovalReview,
  fetchDashboard,
  fetchWorkspaceList,
  getWorkspaceListMock,
  sceneApi,
  workspaceListMetrics,
} from "../src/index"

describe("scene-mocks mock server API", () => {
  it("fetchWorkspaceList resolves JSON shape (metrics + table)", async () => {
    const data = await fetchWorkspaceList()
    expect(data.metrics.length).toBe(3)
    expect(data.metrics[0]?.label).toBe("待处理记录")
    expect(data.recordsTable.headers).toContain("记录名称")
    expect(data.recordsTable.rows.length).toBeGreaterThan(0)
  })

  it("workspaceListMetrics constant matches JSON storage", () => {
    expect(workspaceListMetrics).toEqual(getWorkspaceListMock().metrics)
  })

  it("fetchDashboard returns full aggregate", async () => {
    const data = await fetchDashboard()
    expect(data.revenue.series.length).toBe(12)
    expect(data.payments.length).toBe(8)
    expect(data.sectionCards.length).toBe(4)
    expect(data.revenueBars.bars.length).toBe(12)
  })

  it("fetchApprovalReview returns diff + context + records + change detail", async () => {
    const data = await fetchApprovalReview()
    expect(data.diffTable.headers).toEqual([
      "字段",
      "原值",
      "新值",
      "风险级别",
    ])
    expect(data.reviewContext.items.length).toBe(4)
    expect(data.approvalRecords.length).toBeGreaterThan(0)
    expect(data.approvalRecords[0]?.action).toBe("submit")
    expect(
      data.approvalRecords.every((record) => record.actionLabel.length > 0)
    ).toBe(true)
    expect(data.changeDetail.changed.length).toBe(4)
    expect(data.changeDetail.unchanged.length).toBeGreaterThan(0)
  })

  it("sceneApi endpoints are independent async functions", async () => {
    const [a, b] = await Promise.all([
      sceneApi.getApprovalReview(),
      sceneApi.getWorkspaceList(),
    ])
    expect(a.diffTable).toBeTruthy()
    expect(b.metrics).toBeTruthy()
  })

  it("createSceneApi with latencyMs=0 resolves immediately", async () => {
    const api = createSceneApi({ latencyMs: 0 })
    const t0 = performance.now()
    await api.getWorkspaceList()
    expect(performance.now() - t0).toBeLessThan(50)
  })

  it("fetchDashboard is async API (returns Promise)", () => {
    const p = fetchDashboard()
    expect(p).toBeInstanceOf(Promise)
  })
})
