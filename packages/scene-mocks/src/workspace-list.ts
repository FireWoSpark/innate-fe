import type { WorkspaceListSceneData } from "./types"
import workspaceListJson from "../data/workspace-list.json"

/** 兼容层：常量视图（数据源 = data/workspace-list.json） */
export const workspaceListMetrics = (
  workspaceListJson as WorkspaceListSceneData
).metrics
export const workspaceListRecordsTable = (
  workspaceListJson as WorkspaceListSceneData
).recordsTable

/** 同步读本地 mock 存储；异步 API 见 api.ts → fetchWorkspaceList */
export function getWorkspaceListMock(): WorkspaceListSceneData {
  return workspaceListJson as WorkspaceListSceneData
}
