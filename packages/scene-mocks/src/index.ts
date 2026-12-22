export * from "./types"
// Mock Server API（推荐：一函数一 endpoint，读 data/*.json）
export * from "./api"
// 兼容层：同步 getXxxMock + 常量视图（数据源同为 data/*.json）
export * from "./dashboard"
export * from "./workspace-list"
export * from "./record-detail"
export * from "./integration-health"
export * from "./approval-review"
export * from "./reporting-wizard"
export * from "./policy-settings"
