"use client"

import * as React from "react"
import { ArrowLeftIcon, ArrowRightIcon } from "lucide-react"

import { cn } from "../../lib/utils"
import { Button } from "../ui/button"
import {
  type CarouselApi,
  Carousel,
  CarouselContent,
  CarouselItem,
} from "../ui/carousel"
import { HoverCard, HoverCardContent, HoverCardTrigger } from "../ui/hover-card"

function hostname(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "")
}

type InlineCitationProps = React.ComponentProps<"span">

function InlineCitation({ className, ...props }: InlineCitationProps) {
  return (
    <span
      className={cn("group inline items-center gap-1", className)}
      {...props}
    />
  )
}

type InlineCitationTextProps = React.ComponentProps<"span">

function InlineCitationText({ className, ...props }: InlineCitationTextProps) {
  return (
    <span
      className={cn("transition-colors group-hover:bg-accent", className)}
      {...props}
    />
  )
}

type InlineCitationQuoteProps = React.ComponentProps<"blockquote">

function InlineCitationQuote({
  children,
  className,
  ...props
}: InlineCitationQuoteProps) {
  return (
    <blockquote
      className={cn(
        "border-muted border-l-2 pl-3 text-muted-foreground text-sm italic",
        className
      )}
      {...props}
    >
      {children}
    </blockquote>
  )
}

type InlineCitationCardProps = React.ComponentProps<typeof HoverCard>

function InlineCitationCard(props: InlineCitationCardProps) {
  return <HoverCard {...props} />
}

type InlineCitationCardTriggerProps = React.ComponentProps<typeof Button> & {
  sources: string[]
}

function InlineCitationCardTrigger({
  sources,
  className,
  children,
  ...props
}: InlineCitationCardTriggerProps) {
  const label = sources[0] ? (
    <>
      {hostname(sources[0])} {sources.length > 1 && `+${sources.length - 1}`}
    </>
  ) : (
    "unknown"
  )

  return (
    <HoverCardTrigger
      closeDelay={100}
      delay={10}
      render={
        <Button
          variant="secondary"
          size="xs"
          className={className}
          {...props}
        />
      }
    >
      {children ?? label}
    </HoverCardTrigger>
  )
}

type InlineCitationCardBodyProps = React.ComponentProps<typeof HoverCardContent>

function InlineCitationCardBody({
  className,
  ...props
}: InlineCitationCardBodyProps) {
  return (
    <HoverCardContent
      className={cn("relative w-80 p-0", className)}
      {...props}
    />
  )
}

type InlineCitationSourceProps = React.ComponentProps<"div"> & {
  title?: string
  url?: string
  description?: string
}

function InlineCitationSource({
  title,
  url,
  description,
  className,
  children,
  ...props
}: InlineCitationSourceProps) {
  return (
    <div className={cn("space-y-1", className)} {...props}>
      {title && <div className="font-medium">{title}</div>}
      {description && <p className="text-muted-foreground">{description}</p>}
      {url && (
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="text-xs text-muted-foreground underline-offset-4 hover:underline"
        >
          {hostname(url)}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
      {children}
    </div>
  )
}

const CarouselApiContext = React.createContext<CarouselApi | undefined>(
  undefined
)

function useCarouselApi() {
  return React.useContext(CarouselApiContext)
}

type InlineCitationCarouselProps = React.ComponentProps<typeof Carousel>

function InlineCitationCarousel({
  className,
  children,
  ...props
}: InlineCitationCarouselProps) {
  const [api, setApi] = React.useState<CarouselApi>()

  return (
    <CarouselApiContext.Provider value={api}>
      <Carousel className={cn("w-full", className)} setApi={setApi} {...props}>
        {children}
      </Carousel>
    </CarouselApiContext.Provider>
  )
}

type InlineCitationCarouselContentProps = React.ComponentProps<"div">

function InlineCitationCarouselContent(
  props: InlineCitationCarouselContentProps
) {
  return <CarouselContent {...props} />
}

type InlineCitationCarouselItemProps = React.ComponentProps<"div">

function InlineCitationCarouselItem({
  className,
  ...props
}: InlineCitationCarouselItemProps) {
  return (
    <CarouselItem
      className={cn("w-full space-y-2 p-4 pl-8", className)}
      {...props}
    />
  )
}

type InlineCitationCarouselHeaderProps = React.ComponentProps<"div">

function InlineCitationCarouselHeader({
  className,
  ...props
}: InlineCitationCarouselHeaderProps) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-2 rounded-t-md bg-secondary p-2",
        className
      )}
      {...props}
    />
  )
}

type InlineCitationCarouselIndexProps = React.ComponentProps<"div">

function InlineCitationCarouselIndex({
  children,
  className,
  ...props
}: InlineCitationCarouselIndexProps) {
  const api = useCarouselApi()
  const [current, setCurrent] = React.useState(0)
  const [count, setCount] = React.useState(0)

  const syncState = React.useCallback(() => {
    if (!api) {
      return
    }
    setCount(api.scrollSnapList().length)
    setCurrent(api.selectedScrollSnap() + 1)
  }, [api])

  React.useEffect(() => {
    if (!api) {
      return
    }

    api.on("select", syncState)
    // 初始同步异步执行，避免 effect 内同步 setState
    queueMicrotask(syncState)

    return () => {
      api.off("select", syncState)
    }
  }, [api, syncState])

  return (
    <div
      className={cn(
        "flex flex-1 items-center justify-end px-3 py-1 text-muted-foreground text-xs",
        className
      )}
      {...props}
    >
      {children ?? `${current}/${count}`}
    </div>
  )
}

type InlineCitationCarouselPrevProps = React.ComponentProps<"button">

function InlineCitationCarouselPrev({
  className,
  ...props
}: InlineCitationCarouselPrevProps) {
  const api = useCarouselApi()

  const handleClick = React.useCallback(() => {
    if (api) {
      api.scrollPrev()
    }
  }, [api])

  return (
    <button
      aria-label="Previous"
      className={cn("shrink-0", className)}
      onClick={handleClick}
      type="button"
      {...props}
    >
      <ArrowLeftIcon className="size-4 text-muted-foreground" data-icon />
    </button>
  )
}

type InlineCitationCarouselNextProps = React.ComponentProps<"button">

function InlineCitationCarouselNext({
  className,
  ...props
}: InlineCitationCarouselNextProps) {
  const api = useCarouselApi()

  const handleClick = React.useCallback(() => {
    if (api) {
      api.scrollNext()
    }
  }, [api])

  return (
    <button
      aria-label="Next"
      className={cn("shrink-0", className)}
      onClick={handleClick}
      type="button"
      {...props}
    >
      <ArrowRightIcon className="size-4 text-muted-foreground" data-icon />
    </button>
  )
}

export {
  type InlineCitationProps,
  type InlineCitationTextProps,
  type InlineCitationQuoteProps,
  type InlineCitationCardProps,
  type InlineCitationCardTriggerProps,
  type InlineCitationCardBodyProps,
  type InlineCitationSourceProps,
  type InlineCitationCarouselProps,
  type InlineCitationCarouselContentProps,
  type InlineCitationCarouselItemProps,
  type InlineCitationCarouselHeaderProps,
  type InlineCitationCarouselIndexProps,
  type InlineCitationCarouselPrevProps,
  type InlineCitationCarouselNextProps,
  InlineCitation,
  InlineCitationText,
  InlineCitationQuote,
  InlineCitationCard,
  InlineCitationCardTrigger,
  InlineCitationCardBody,
  InlineCitationSource,
  InlineCitationCarousel,
  InlineCitationCarouselContent,
  InlineCitationCarouselItem,
  InlineCitationCarouselHeader,
  InlineCitationCarouselIndex,
  InlineCitationCarouselPrev,
  InlineCitationCarouselNext,
}
