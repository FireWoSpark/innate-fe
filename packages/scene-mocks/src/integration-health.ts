import type { IntegrationHealthSceneData } from "./types"
import integrationHealthJson from "../data/integration-health.json"

export const integrationHealthMetrics = (
  integrationHealthJson as IntegrationHealthSceneData
).metrics
export const integrationHealthConnectorsTable = (
  integrationHealthJson as IntegrationHealthSceneData
).connectorsTable

export function getIntegrationHealthMock(): IntegrationHealthSceneData {
  return integrationHealthJson as IntegrationHealthSceneData
}
