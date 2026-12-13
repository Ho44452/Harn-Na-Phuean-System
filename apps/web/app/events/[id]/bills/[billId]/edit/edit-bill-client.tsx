"use client"

import Link from "next/link"

import { BillForm } from "@/components/bills/BillForm"
import { Brand, LoadingScreen, Screen } from "@/components/chrome"
import { useEvent } from "@/lib/use-events"

export function EditBillClient({
  eventId,
  billId,
}: {
  eventId: string
  billId: string
}) {
  const { event, ready } = useEvent(eventId)

  if (!ready) {
    return <LoadingScreen />
  }

  if (!event) {
    return (
      <Screen>
        <div className="px-5 py-6">
          <Brand href="/" />
          <h1 className="mt-10 text-xl font-semibold">ไม่พบวงนี้</h1>
          <div className="mt-6">
            <Link
              href="/"
              className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-neutral-950 px-4 text-base font-medium text-white dark:bg-white dark:text-neutral-950"
            >
              กลับหน้าแรก
            </Link>
          </div>
        </div>
      </Screen>
    )
  }

  const bill = event.bills.find((item) => item.id === billId)

  if (!bill) {
    return (
      <Screen>
        <div className="px-5 py-6">
          <Brand href="/" />
          <h1 className="mt-10 text-xl font-semibold">ไม่พบบิลนี้</h1>
          <div className="mt-6">
            <Link
              href={`/events/${event.id}`}
              className="inline-flex h-12 w-full items-center justify-center rounded-lg bg-neutral-950 px-4 text-base font-medium text-white dark:bg-white dark:text-neutral-950"
            >
              กลับไปที่วง
            </Link>
          </div>
        </div>
      </Screen>
    )
  }

  return <BillForm event={event} initialBill={bill} />
}
