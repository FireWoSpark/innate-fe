"use client"

import { DashboardChat } from "./dashboard-chat"
import { DashboardExercise } from "./dashboard-exercise"
import { DashboardPaymentMethod } from "./dashboard-payment-method"
import { DashboardPayments } from "./dashboard-payments"
import { DashboardRevenue } from "./dashboard-revenue"
import { DashboardSubscriptions } from "./dashboard-subscriptions"
import { DashboardTeamMembers } from "./dashboard-team-members"

export function DashboardSceneView() {
  return (
    <>
      <div className="grid grid-cols-1 gap-[var(--spacing-section)] md:grid-cols-3">
        <DashboardTeamMembers />
        <DashboardSubscriptions />
        <DashboardRevenue />
      </div>
      <div className="grid grid-cols-1 items-stretch gap-[var(--spacing-section)] md:grid-cols-3">
        <div className="flex flex-col">
          <DashboardChat className="flex-1" />
        </div>
        <div className="flex flex-col md:col-span-2">
          <DashboardExercise className="flex-1" />
        </div>
      </div>
      <div className="grid grid-cols-1 items-stretch gap-[var(--spacing-section)] md:grid-cols-3">
        <div className="flex flex-col md:col-span-2">
          <DashboardPayments className="flex-1" />
        </div>
        <DashboardPaymentMethod />
      </div>
    </>
  )
}