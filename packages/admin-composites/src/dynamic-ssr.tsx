"use client"

// Framework-agnostic drop-in for `next/dynamic({ ssr: false })`:
// - SSR renders the Suspense fallback (nothing), charts mount client-side.
// - Works in both Next.js and TanStack apps.
import { lazy, Suspense, type ComponentType, type ComponentProps } from "react"

export function dynamicSSR<T extends ComponentType<any>>(
  loader: () => Promise<{ default: T }>
) {
  const Lazy = lazy(loader)

  return function DynamicSSR(props: ComponentProps<T>) {
    return (
      <Suspense fallback={null}>
        <Lazy {...props} />
      </Suspense>
    )
  }
}
