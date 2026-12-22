import type { ReactNode } from "react"
import { BookOpenTextIcon, LayoutTemplateIcon } from "lucide-react"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@innate/ui"

interface SceneSpecExampleTabsProps {
  /** 「规范」tab：可读规范（markdown 包装或结构化说明面板） */
  spec: ReactNode
  /** 「例子」tab：基准 Demo 实现 */
  example: ReactNode
  /** 默认落在哪个 tab：demo 页默认看例子 */
  defaultValue?: "spec" | "example"
}

/**
 * 基准 Demo 页双 Tab：规范 + 例子。
 * 意图：每个场景规范在同一页面既能读规范，也能看对应实现。
 */
export function SceneSpecExampleTabs({
  spec,
  example,
  defaultValue = "example",
}: SceneSpecExampleTabsProps) {
  return (
    <Tabs defaultValue={defaultValue} className="flex min-h-0 flex-1 flex-col gap-3">
      <TabsList>
        <TabsTrigger value="example">
          <LayoutTemplateIcon data-icon />
          例子
        </TabsTrigger>
        <TabsTrigger value="spec">
          <BookOpenTextIcon data-icon />
          规范
        </TabsTrigger>
      </TabsList>
      <TabsContent
        value="example"
        className="flex flex-col gap-[var(--spacing-section)]"
      >
        {example}
      </TabsContent>
      <TabsContent
        value="spec"
        className="flex flex-col gap-[var(--spacing-section)]"
      >
        {spec}
      </TabsContent>
    </Tabs>
  )
}
