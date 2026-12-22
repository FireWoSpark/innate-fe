"use client"

import { useState, type ReactNode } from "react"
import { ChevronRightIcon } from "lucide-react"
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@innate/ui"
import { InfoListCard, SceneIntro } from "../scene-blocks"

/** 单个向导步骤：主体内容 + 右侧检查项，切换步骤时整体替换。 */
type WizardStep = {
  title: string
  description: string
  body: ReactNode
  checkTitle: string
  checks: Array<{ label: string; value: string }>
}

const previewRows = [
  ["采购金额", "1,284 万", "+3.2%"],
  ["物流成本", "312 万", "-1.4%"],
  ["仓储周转", "45 天", "+2 天"],
  ["渠道分销", "908 万", "+5.6%"],
]

const steps: WizardStep[] = [
  {
    title: "选择边界",
    description: "圈定填报范围，后续步骤只处理范围内的数据。",
    body: (
      <>
        <Input defaultValue="2026 Q1 组织数据填报" />
        <Input defaultValue="组织单元 A + 组织单元 B" />
        <Input defaultValue="采购、物流、仓储、渠道分销" />
      </>
    ),
    checkTitle: "范围检查",
    checks: [
      { label: "填报周期", value: "2026 Q1" },
      { label: "组织单元", value: "2 个" },
      { label: "业务域", value: "4 个" },
      { label: "数据源连接", value: "3 个已就绪" },
    ],
  },
  {
    title: "配置口径",
    description: "统一指标口径与计算规则，避免多头定义。",
    body: (
      <>
        <Input defaultValue="统计口径：按发生日期归集" />
        <Input defaultValue="对比基期：2025 Q4" />
        <Input defaultValue="折算规则：CNY 按月末汇率" />
      </>
    ),
    checkTitle: "口径检查",
    checks: [
      { label: "口径冲突", value: "1 项需确认" },
      { label: "指标映射", value: "12/13 已完成" },
      { label: "口径版本", value: "v3.2" },
      { label: "生效时间", value: "2026-01-01" },
    ],
  },
  {
    title: "补齐数据",
    description: "用结构化表单和校验提示降低复杂配置的出错率。",
    body: (
      <>
        <Input defaultValue="数据来源：ERP 采购明细 + WMS 出入库" />
        <Input defaultValue="补录批次：2026 Q1 补录 #2" />
        <Input defaultValue="备注：渠道分销口径已与财务确认" />
      </>
    ),
    checkTitle: "提交前检查",
    checks: [
      { label: "缺失字段", value: "2 项" },
      { label: "异常口径", value: "1 项需确认" },
      { label: "预计提交时间", value: "8 分钟后" },
      { label: "审批路径", value: "分析师 → 审核经理" },
    ],
  },
  {
    title: "预览结果",
    description: "提交前预览汇总结果，确认无误再发起审批。",
    body: (
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>指标</TableHead>
            <TableHead>本期</TableHead>
            <TableHead>环比</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {previewRows.map(([metric, current, delta]) => (
            <TableRow key={metric}>
              <TableCell>{metric}</TableCell>
              <TableCell className="tabular-nums">{current}</TableCell>
              <TableCell className="tabular-nums">{delta}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    ),
    checkTitle: "预览检查",
    checks: [
      { label: "汇总明细", value: "1,284 行" },
      { label: "环比变化", value: "+3.2%" },
      { label: "异常明细", value: "2 条待确认" },
      { label: "预计提交时间", value: "8 分钟后" },
    ],
  },
  {
    title: "提交审批",
    description: "确认提交信息并发起审批，审批路径见右侧检查。",
    body: (
      <>
        <p className="text-sm text-muted-foreground">
          提交后进入审批节点，发起前仍可保存草稿或返回上一步修改。
        </p>
        <Input defaultValue="提交人：产品数据组 · 数据分析师" />
        <Input defaultValue="附件：口径说明 v3.2、补录清单" />
      </>
    ),
    checkTitle: "提交检查",
    checks: [
      { label: "审批路径", value: "分析师 → 审核经理" },
      { label: "附件清单", value: "3 份" },
      { label: "提交后可撤回", value: "发起审批前" },
      { label: "预计审批时长", value: "1 个工作日" },
    ],
  },
]

export function ReportingWizardSceneView() {
  const [active, setActive] = useState(0)
  const step = steps[active]
  const isLast = active === steps.length - 1

  return (
    <>
      <SceneIntro
        title="Reporting Wizard 向导样板"
        description="适合多步骤填报、建模初始化、复杂配置和提交前校验流程。"
        chips={["Wizard", "Validation", "Preview", "Submit"]}
      />
      <Card>
        <CardHeader>
          <CardTitle>步骤导航</CardTitle>
          <CardDescription>
            箭头指示流程方向，点击步骤可自由切换，下方内容随之变化。
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ol className="flex flex-wrap items-center gap-2">
            {steps.map((item, index) => (
              <li key={item.title} className="flex items-center gap-2">
                {index > 0 ? (
                  <ChevronRightIcon
                    data-icon
                    aria-hidden
                    className="size-4 shrink-0 text-muted-foreground"
                  />
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant={index === active ? "default" : "outline"}
                  aria-current={index === active ? "step" : undefined}
                  onClick={() => setActive(index)}
                >
                  {index + 1}. {item.title}
                </Button>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
      <div className="grid grid-cols-1 items-start gap-[var(--spacing-section)] xl:grid-cols-[1.2fr_0.8fr]">
        <Card>
          <CardHeader>
            <CardTitle>当前步骤：{step.title}</CardTitle>
            <CardDescription>{step.description}</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {/* key 随步骤变化强制重挂载，未受控 Input 才会显示各步默认值 */}
            <div
              key={active}
              className="flex animate-fade-in-up flex-col gap-3"
            >
              {step.body}
            </div>
            <div className="flex items-center justify-end gap-2">
              <Button variant="outline">保存草稿</Button>
              <Button
                variant="outline"
                disabled={active === 0}
                onClick={() => setActive(active - 1)}
              >
                上一步
              </Button>
              <Button
                onClick={() => {
                  if (!isLast) setActive(active + 1)
                }}
              >
                {isLast ? "提交审批" : `下一步：${steps[active + 1].title}`}
              </Button>
            </div>
          </CardContent>
        </Card>
        <InfoListCard
          title={step.checkTitle}
          description="随步骤切换的校验结果、缺失项和建议动作。"
          items={step.checks}
        />
      </div>
    </>
  )
}
