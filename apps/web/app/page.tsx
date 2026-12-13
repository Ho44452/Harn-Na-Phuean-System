"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { cn } from "@workspace/ui/lib/utils"
import { Brand, cardClass, LoadingScreen, Money, Screen, SecondaryButton } from "@/components/chrome"
import { ThemeToggle } from "@/components/theme-toggle"
import { createEvent, createId } from "@/lib/db"
import { formatThaiDate, localDateInput } from "@/lib/money"
import { circleStatus, settleEvent } from "@/lib/split-engine"
import { useEvents } from "@/lib/use-events"
import type { ExpenseEvent } from "@/types/expense"

const buttonLinkClass =
  "inline-flex h-12 w-full items-center justify-center rounded-lg bg-neutral-950 px-4 text-base font-medium text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:bg-white dark:text-neutral-950 dark:focus-visible:outline-white"

function createSampleEvent(): ExpenseEvent {
  const now = new Date().toISOString()
  const m1 = createId()
  const m2 = createId()
  const m3 = createId()
  const m4 = createId()

  return {
    id: createId(),
    name: "หมูกระทะหลังเลิกงาน",
    date: localDateInput(),
    createdAt: now,
    clearedMemberIds: [],
    members: [
      { id: m1, name: "มิกซ์", group: "drinker", promptPay: "0812345678" },
      { id: m2, name: "ปอนด์", group: "drinker", promptPay: "" },
      { id: m3, name: "มิ้นท์", group: "sober", promptPay: "0898765432" },
      { id: m4, name: "เจ", group: "sober", promptPay: "" },
    ],
    bills: [
      {
        id: createId(),
        source: "ร้านหมูกระทะหน้าปากซอย",
        payerId: m1,
        deliveryFee: 0,
        discount: 60,
        createdAt: now,
        items: [
          {
            id: createId(),
            name: "ชุดหมูกระทะจัมโบ้",
            amount: 699,
            category: "food",
            memberIds: [m1, m2, m3, m4],
          },
          {
            id: createId(),
            name: "เบียร์ 3 ขวด",
            amount: 270,
            category: "alcohol",
            memberIds: [m1, m2],
          },
        ],
      },
    ],
  }
}

export default function HomePage() {
  const router = useRouter()
  const { events, ready, error } = useEvents()
  const [seeding, setSeeding] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  if (!ready || !events) {
    return <LoadingScreen />
  }

  async function handleSeedSample() {
    setSeeding(true)
    setActionError(null)
    try {
      const sample = createSampleEvent()
      await createEvent(sample)
      router.push(`/events/${sample.id}`)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "สร้างวงตัวอย่างไม่สำเร็จ")
      setSeeding(false)
    }
  }

  const displayError = actionError ?? error

  if (events.length === 0) {
    return (
      <Screen>
        <div className="px-5 pt-6 pb-10">
          <div className="flex items-center justify-between gap-3">
            <Brand />
            <ThemeToggle />
          </div>

          <div className="mt-10">
            <p className="text-xs font-medium tracking-wider text-neutral-500 uppercase">
              หารบิลเพื่อน · พร้อมเพย์
            </p>
            <h1 className="mt-2 text-3xl leading-tight font-semibold">
              เปิดวงกับเพื่อน
              <br />
              หารตรงตามคนที่กิน
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
              แยกสายดื่มกับคนไม่ดื่มตั้งแต่วงแรก ค่าส่งและส่วนลดเฉลี่ยตามสัดส่วนจริง แล้วสรุปยอดโอนพร้อม QR พร้อมเพย์ให้จบในหน้าเดียว
            </p>
          </div>

          <ol className="mt-8 grid gap-3">
            {[
              { step: "01", title: "เปิดวง & แยกสาย", desc: "เพิ่มเพื่อนในวง พร้อมระบุสายดื่มหรือไม่ดื่มและพร้อมเพย์" },
              { step: "02", title: "เพิ่มบิล & ติ๊กคนกิน", desc: "เมนูแอลกอฮอล์ติ๊กสายดื่มให้ทันที แนบสลิปเก็บไว้เช็กได้" },
              { step: "03", title: "โอนจบในหน้าเดียว", desc: "คำนวณยอดโอนให้น้อยรอบที่สุด พร้อม QR พร้อมเพย์ให้สแกนจ่าย" },
            ].map((item) => (
              <li key={item.step} className={`${cardClass} flex gap-3 p-4`}>
                <span className="font-mono text-xs font-semibold text-neutral-400">{item.step}</span>
                <div>
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="mt-1 text-xs leading-relaxed text-neutral-500">{item.desc}</p>
                </div>
              </li>
            ))}
          </ol>

          {displayError ? (
            <p role="alert" className="mt-6 text-xs font-medium text-red-600 dark:text-red-400">
              {displayError}
            </p>
          ) : null}

          <div className="mt-8 grid gap-3">
            <Link href="/events/new" className={buttonLinkClass}>
              เปิดวงใหม่
            </Link>
            <SecondaryButton onClick={handleSeedSample} disabled={seeding}>
              {seeding ? "กำลังสร้างวงตัวอย่าง..." : "ลองด้วยวงตัวอย่าง"}
            </SecondaryButton>
          </div>
        </div>
      </Screen>
    )
  }

  return (
    <Screen
      dock={
        <Link href="/events/new" className={buttonLinkClass}>
          + เปิดวงใหม่
        </Link>
      }
    >
      <div className="px-5 pt-6 pb-8">
        <div className="flex items-center justify-between gap-3">
          <Brand />
          <ThemeToggle />
        </div>

        <div className="mt-8 flex items-baseline justify-between gap-3">
          <h1 className="text-2xl font-semibold">วงทั้งหมด</h1>
          <span className="text-xs text-neutral-500">{events.length} วง</span>
        </div>

        {displayError ? (
          <p role="alert" className="mt-3 text-xs font-medium text-red-600 dark:text-red-400">
            {displayError}
          </p>
        ) : null}

        <ul className="mt-4 grid gap-3">
          {events.map((event) => {
            const settlement = settleEvent(event)
            const status = circleStatus(event)
            return (
              <li key={event.id}>
                <Link
                  href={`/events/${event.id}`}
                  className={cn(
                    cardClass,
                    "block p-4 transition-colors hover:border-neutral-400 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:hover:border-white/30 dark:focus-visible:outline-white",
                  )}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs text-neutral-500">{formatThaiDate(event.date)}</p>
                      <h2 className="mt-1 truncate text-lg font-medium">{event.name}</h2>
                    </div>
                    <span
                      className={cn(
                        "shrink-0 rounded-full border px-2.5 py-0.5 text-xs",
                        status.key === "cleared"
                          ? "border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950"
                          : "border-neutral-300 text-neutral-600 dark:border-white/20 dark:text-neutral-300",
                      )}
                    >
                      {status.label}
                    </span>
                  </div>
                  <div className="mt-4 flex items-baseline justify-between gap-3">
                    <Money satang={settlement.grandSatang} size="md" />
                    <span className="text-xs text-neutral-500">
                      {event.members.length} คน · {event.bills.length} บิล
                    </span>
                  </div>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </Screen>
  )
}
