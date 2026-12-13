import Link from "next/link"

import { ChevronLeft, Money } from "@/components/chrome"
import { formatThaiDate } from "@/lib/money"
import type { ExpenseEvent } from "@/types/expense"

export function EventHeader({
  event,
  totalSatang,
  status,
  backHref,
  backLabel,
}: {
  event: ExpenseEvent
  totalSatang: number
  status: string
  backHref: string
  backLabel: string
}) {
  return (
    <header className="bg-neutral-950 px-5 pt-4 pb-7 text-white dark:border-b dark:border-white/15">
      <div className="flex items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex h-11 items-center gap-1 rounded-md text-sm text-white/80 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <ChevronLeft />
          {backLabel}
        </Link>
        <span className="rounded-full border border-white/20 px-3 py-1 text-xs">{status}</span>
      </div>
      <p className="mt-6 text-sm text-white/60">{formatThaiDate(event.date)}</p>
      <h1 className="mt-1 text-3xl leading-snug font-semibold">{event.name}</h1>
      <p className="mt-6 text-xs text-white/50">ยอดทั้งวง</p>
      <Money satang={totalSatang} metal size="lg" />
      <span
        aria-hidden
        className="mt-3 block h-px w-12 bg-[linear-gradient(90deg,#6d7278,#ffffff,#6d7278)]"
      />
      <p className="mt-3 text-sm text-white/60">
        {event.members.length} คน · {event.bills.length} บิล
      </p>
    </header>
  )
}
