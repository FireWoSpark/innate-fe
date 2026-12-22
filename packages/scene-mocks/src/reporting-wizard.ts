import type { ReportingWizardSceneData } from "./types"
import reportingWizardJson from "../data/reporting-wizard.json"

const data = reportingWizardJson as ReportingWizardSceneData

export const reportingWizardSteps = data.steps
export const reportingWizardActiveStepIndex = data.activeStepIndex
export const reportingWizardFormDefaults = data.formDefaults
export const reportingWizardChecks = data.checks

export function getReportingWizardMock(): ReportingWizardSceneData {
  return reportingWizardJson as ReportingWizardSceneData
}
