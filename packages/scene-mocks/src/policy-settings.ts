import type { PolicySettingsSceneData } from "./types"
import policySettingsJson from "../data/policy-settings.json"

export const policySettingsPolicies = (
  policySettingsJson as PolicySettingsSceneData
).policies
export const policySettingsEffectiveConfig = (
  policySettingsJson as PolicySettingsSceneData
).effectiveConfig

export function getPolicySettingsMock(): PolicySettingsSceneData {
  return policySettingsJson as PolicySettingsSceneData
}
