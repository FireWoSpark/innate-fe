import type { ReactNode } from "react"
import { SceneSpecExampleTabs } from "./scene-spec-example-tabs"
import { MarkdownContent } from "./markdown-content"

interface PatternScenePageBodyProps {
  /** 场景规范 markdown 正文（scene-specs） */
  specContent?: string
  /** 基准 Demo 实现（一规范一实现的权威例子） */
  example: ReactNode
}

/**
 * 基准 Pattern 页体：双 Tab（规范 + 例子）。
 * 意图：7 个基准 Demo 页统一「可读规范 + 实现例子」结构，两边 app 只注入数据与实现。
 */
export function PatternScenePageBody({
  specContent,
  example,
}: PatternScenePageBodyProps) {
  return (
    <SceneSpecExampleTabs
      spec={
        specContent ? (
          <div className="rounded-xl border bg-card p-4">
            <MarkdownContent content={specContent} />
          </div>
        ) : (
          <div className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">
            暂无该场景的规范正文。可在 packages/scene-specs 中补充对应 markdown。
          </div>
        )
      }
      example={example}
    />
  )
}
