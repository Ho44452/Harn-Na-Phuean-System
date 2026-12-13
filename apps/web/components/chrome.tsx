import Link from "next/link"
import type { ReactNode } from "react"

import { cn } from "@workspace/ui/lib/utils"
import { formatSatang } from "@/lib/money"

export function Screen({
  children,
  dock,
  dockTone = "paper",
}: {
  children: ReactNode
  dock?: ReactNode
  dockTone?: "paper" | "ink"
}) {
  return (
    <div className="min-h-svh bg-neutral-100 text-neutral-950 dark:bg-black dark:text-white">
      <div
        className={cn(
          "mx-auto min-h-svh w-full max-w-lg bg-white dark:bg-neutral-950",
          dock && "pb-[calc(8.5rem+env(safe-area-inset-bottom))]",
        )}
      >
        {children}
      </div>
      {dock ? (
        <div className="fixed inset-x-0 bottom-0 z-30 flex justify-center">
          <div
            className={cn(
              "w-full max-w-lg border-t px-5 pt-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-md",
              dockTone === "ink"
                ? "border-white/10 bg-neutral-950 text-white"
                : "border-neutral-200 bg-white/95 dark:border-white/10 dark:bg-neutral-950/95",
            )}
          >
            {dock}
          </div>
        </div>
      ) : null}
    </div>
  )
}

export function Brand({ href }: { href?: string }) {
  const mark = (
    <>
      <span className="inline-flex items-center gap-2">
        <span
          aria-hidden
          className="size-2.5 bg-[linear-gradient(145deg,#ffffff_0%,#d5d8dc_48%,#8e959c_100%)] ring-1 ring-neutral-950 dark:ring-white"
        />
        หารนะเพื่อน
      </span>
    </>
  )

  if (!href) {
    return <div className="flex items-center text-sm font-semibold">{mark}</div>
  }

  return (
    <Link
      href={href}
      className="inline-flex items-center rounded-md text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-neutral-950 dark:focus-visible:outline-white"
    >
      {mark}
    </Link>
  )
}

const sizes = {
  sm: "text-base",
  md: "text-xl",
  lg: "text-3xl",
  xl: "text-5xl",
} as const

export function Money({
  satang,
  metal = false,
  size = "md",
}: {
  satang: number
  metal?: boolean
  size?: keyof typeof sizes
}) {
  const text = formatSatang(satang)
  return (
    <span className={cn("inline-flex items-baseline font-semibold tabular-nums", sizes[size])}>
      <span className="sr-only">
        {text} บาท
      </span>
      <span aria-hidden className={cn(metal && "text-metal")}>
        ฿{"\u2009"}
        {text}
      </span>
    </span>
  )
}

export const fieldClass =
  "h-12 w-full rounded-lg border border-neutral-300 bg-white px-3 text-base text-neutral-950 outline-none placeholder:text-neutral-400 focus-visible:border-neutral-950 focus-visible:ring-2 focus-visible:ring-neutral-950/20 dark:border-white/15 dark:bg-neutral-950 dark:text-white dark:placeholder:text-neutral-500 dark:focus-visible:border-white dark:focus-visible:ring-white/20"

export const cardClass =
  "rounded-2xl border border-neutral-200 bg-white dark:border-white/15 dark:bg-neutral-950"

export function PrimaryButton({
  className,
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-12 w-full items-center justify-center rounded-lg bg-neutral-950 px-4 text-base font-medium text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 disabled:opacity-40 dark:bg-white dark:text-neutral-950 dark:focus-visible:outline-white",
        className,
      )}
      {...props}
    />
  )
}

export function SecondaryButton({
  className,
  type = "button",
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex h-12 w-full items-center justify-center rounded-lg border border-neutral-950 bg-white px-4 text-base font-medium text-neutral-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 disabled:opacity-40 dark:border-white dark:bg-transparent dark:text-white dark:focus-visible:outline-white",
        className,
      )}
      {...props}
    />
  )
}

export function ChevronLeft() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden className="shrink-0">
      <path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    </svg>
  )
}

export function LoadingScreen() {
  return (
    <Screen>
      <div className="px-5 py-6">
        <Brand />
        <p className="mt-10 text-sm text-neutral-500">กำลังโหลด</p>
      </div>
    </Screen>
  )
}
