import type { DashboardSceneData } from "./types"
import dashboardJson from "../data/dashboard.json"

const data = dashboardJson as DashboardSceneData

// 兼容常量视图（数据源 = data/dashboard.json）
export const payments = data.payments
export const paymentStatusLabels = data.paymentStatusLabels
export const teamMembers = data.teamMembers
export const teamMemberRoleLabels = data.teamMemberRoleLabels
export const dashboardRevenueTitle = data.revenue.title
export const dashboardRevenueTotal = data.revenue.total
export const dashboardRevenueChange = data.revenue.change
export const dashboardRevenueChangeHint = data.revenue.changeHint
export const dashboardRevenueSeries = data.revenue.series
export const dashboardSubscriptionsTitle = data.subscriptions.title
export const dashboardSubscriptionsChange = data.subscriptions.change
export const dashboardSubscriptionsChangeHint = data.subscriptions.changeHint
export const dashboardSubscriptionSeries = data.subscriptions.series
export const dashboardExerciseTitle = data.exercise.title
export const dashboardExerciseDescription = data.exercise.description
export const dashboardExerciseSeries = data.exercise.series
export const dashboardChatPeer = data.chat.peer
export const dashboardChatMessages = data.chat.messages
export const dashboardSectionCards = data.sectionCards
export const dashboardRevenueBarsTitle = data.revenueBars.title
export const dashboardRevenueBarsDescription = data.revenueBars.description
export const dashboardRevenueBars = data.revenueBars.bars
export const dashboardRecentTransactions = data.recentTransactions

/** 同步读本地 mock；异步见 api.ts → fetchDashboard */
export function getDashboardMock(): DashboardSceneData {
  return dashboardJson as DashboardSceneData
}
