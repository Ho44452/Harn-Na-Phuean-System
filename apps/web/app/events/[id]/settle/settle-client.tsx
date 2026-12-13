"use client"

import Link from "next/link"
import { useState } from "react"

import { cn } from "@workspace/ui/lib/utils"
import {
  Brand,
  cardClass,
  fieldClass,
  LoadingScreen,
  Money,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/chrome"
import { EventHeader } from "@/components/event/EventHeader"
import { PromptPayQr } from "@/components/settle/PromptPayQr"
import { updateClearedMembers, updateMemberPromptPay } from "@/lib/db"
import { formatSatang, formatThaiDate } from "@/lib/money"
import { parsePromptPay } from "@/lib/promptpay"
import { circleStatus, settleEvent } from "@/lib/split-engine"
import { useEvent } from "@/lib/use-events"
import { groupLabel } from "@/types/expense"

export function SettleClient({ eventId }: { eventId: string }) {
  const { event, ready, error } = useEvent(eventId)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [editingMemberId, setEditingMemberId] = useState<string | null>(null)
  const [promptPayDraft, setPromptPayDraft] = useState("")
  const [promptPayError, setPromptPayError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)

  if (!ready) {
    return <LoadingScreen />
  }

  if (!event) {
    return (
      <Screen>
        <div className="px-5 py-6">
          <Brand href="/" />
          <h1 className="mt-10 text-xl font-semibold">ไม่พบวงนี้</h1>
          {error ? <p className="mt-2 text-sm text-neutral-500">{error}</p> : null}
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

  const settlement = settleEvent(event)
  const status = circleStatus(event)
  const memberById = new Map(event.members.map((member) => [member.id, member]))

  async function toggleDebtorCleared(debtorId: string) {
    if (!event) return
    const nextSet = new Set(event.clearedMemberIds)
    if (nextSet.has(debtorId)) {
      nextSet.delete(debtorId)
    } else {
      nextSet.add(debtorId)
    }

    for (const row of settlement.ledgers) {
      if (row.netSatang <= 0) continue
      const incoming = settlement.transfers.filter((transfer) => transfer.toId === row.memberId)
      const allIncomingPaid =
        incoming.length > 0 && incoming.every((transfer) => nextSet.has(transfer.fromId))
      if (allIncomingPaid) {
        nextSet.add(row.memberId)
      } else {
        nextSet.delete(row.memberId)
      }
    }

    setBusy(true)
    setActionError(null)
    try {
      await updateClearedMembers(event.id, [...nextSet])
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "อัปเดตสถานะไม่สำเร็จ")
    } finally {
      setBusy(false)
    }
  }

  async function handleMarkAllCleared() {
    if (!event) return
    const allPendingIds = settlement.ledgers
      .filter((row) => row.netSatang !== 0)
      .map((row) => row.memberId)
    setBusy(true)
    setActionError(null)
    try {
      await updateClearedMembers(event.id, allPendingIds)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "อัปเดตสถานะไม่สำเร็จ")
    } finally {
      setBusy(false)
    }
  }

  async function handleResetCleared() {
    if (!event) return
    setBusy(true)
    setActionError(null)
    try {
      await updateClearedMembers(event.id, [])
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "อัปเดตสถานะไม่สำเร็จ")
    } finally {
      setBusy(false)
    }
  }

  async function handleSavePromptPay(memberId: string, e: React.FormEvent) {
    e.preventDefault()
    if (!event) return
    const parsed = parsePromptPay(promptPayDraft.trim())
    if (!parsed) {
      setPromptPayError("ใช้เบอร์มือถือ 10 หลัก หรือเลขบัตร 13 หลัก")
      return
    }
    setBusy(true)
    setPromptPayError(null)
    try {
      await updateMemberPromptPay(event.id, memberId, parsed.digits)
      setEditingMemberId(null)
      setPromptPayDraft("")
    } catch (err) {
      setPromptPayError(err instanceof Error ? err.message : "บันทึกพร้อมเพย์ไม่สำเร็จ")
    } finally {
      setBusy(false)
    }
  }

  async function copyText(key: string, text: string) {
    try {
      await navigator.clipboard.writeText(text)
      setCopiedKey(key)
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current))
      }, 2200)
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  }

  function buildShareSummary() {
    if (!event) return ""
    const lines: string[] = [
      `สรุปยอด: ${event.name} (${formatThaiDate(event.date)})`,
      `ยอดทั้งวง: ฿${formatSatang(settlement.grandSatang)}`,
      "",
    ]

    if (settlement.transfers.length === 0) {
      lines.push("ยอดลงตัวพอดี ไม่มีรายการโอนเพิ่ม")
    } else {
      lines.push("รายการโอน:")
      for (const transfer of settlement.transfers) {
        const fromName = memberById.get(transfer.fromId)?.name ?? "ไม่ทราบชื่อ"
        const toMember = memberById.get(transfer.toId)
        const toName = toMember?.name ?? "ไม่ทราบชื่อ"
        const target = toMember?.promptPay ? parsePromptPay(toMember.promptPay) : null
        const ppNote = target ? ` (พร้อมเพย์ ${target.display})` : ""
        const doneNote = event.clearedMemberIds.includes(transfer.fromId) ? " [โอนแล้ว]" : ""
        lines.push(
          `- ${fromName} → ${toName} ฿${formatSatang(transfer.amountSatang)}${ppNote}${doneNote}`,
        )
      }
    }

    return lines.join("\n")
  }

  const displayError = actionError ?? error

  return (
    <Screen
      dockTone="ink"
      dock={
        event.bills.length > 0 ? (
          <div className="grid gap-2">
            <PrimaryButton
              onClick={() => copyText("summary", buildShareSummary())}
              className="bg-white text-neutral-950 dark:bg-white dark:text-neutral-950"
            >
              {copiedKey === "summary" ? "คัดลอกสรุปแล้ว" : "คัดลอกสรุปยอดส่งเพื่อน"}
            </PrimaryButton>
            {settlement.transfers.length > 0 ? (
              status.key === "cleared" ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResetCleared}
                  className="h-9 text-xs text-white/70 underline-offset-4 hover:text-white hover:underline disabled:opacity-50"
                >
                  รีเซ็ตสถานะการโอน
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleMarkAllCleared}
                  className="h-9 text-xs text-white/70 underline-offset-4 hover:text-white hover:underline disabled:opacity-50"
                >
                  ปิดวง (เคลียร์ครบทุกคน)
                </button>
              )
            ) : null}
          </div>
        ) : undefined
      }
    >
      <EventHeader
        event={event}
        totalSatang={settlement.grandSatang}
        status={status.label}
        backHref={`/events/${event.id}`}
        backLabel="กลับไปที่วง"
      />

      <div className="grid gap-8 px-5 py-6">
        {displayError ? (
          <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
            {displayError}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-x-4 gap-y-1 border-b border-neutral-200 pb-4 text-xs text-neutral-500 dark:border-white/15">
          <span>ค่าอาหาร/เครื่องดื่ม ฿{formatSatang(settlement.itemSatang)}</span>
          {settlement.deliverySatang > 0 ? (
            <span>ค่าส่ง ฿{formatSatang(settlement.deliverySatang)}</span>
          ) : null}
          {settlement.discountSatang > 0 ? (
            <span>ส่วนลด -฿{formatSatang(settlement.discountSatang)}</span>
          ) : null}
        </div>

        <section>
          <div className="flex items-end justify-between gap-3">
            <h2 className="text-sm font-medium">รายการโอน</h2>
            <p className="text-xs text-neutral-500">{settlement.transfers.length} รายการ</p>
          </div>

          {event.bills.length === 0 ? (
            <div className={`${cardClass} mt-3 grid gap-3 p-5 text-center`}>
              <p className="text-sm font-medium">ยังไม่มีบิลให้คำนวณ</p>
              <Link
                href={`/events/${event.id}/bills/new`}
                className="inline-flex h-11 items-center justify-center rounded-lg bg-neutral-950 px-4 text-sm font-medium text-white dark:bg-white dark:text-neutral-950"
              >
                + เพิ่มบิลแรก
              </Link>
            </div>
          ) : settlement.transfers.length === 0 ? (
            <div className={`${cardClass} mt-3 p-5 text-center`}>
              <p className="text-sm font-medium">ยอดลงตัวพอดี</p>
              <p className="mt-1 text-xs text-neutral-500">ไม่มีรายการที่ต้องโอนเพิ่ม</p>
            </div>
          ) : (
            <div className="mt-3 grid gap-4">
              {settlement.transfers.map((transfer) => {
                const key = `${transfer.fromId}-${transfer.toId}`
                const fromMember = memberById.get(transfer.fromId)
                const toMember = memberById.get(transfer.toId)
                const cleared = event.clearedMemberIds.includes(transfer.fromId)
                const target = toMember?.promptPay ? parsePromptPay(toMember.promptPay) : null
                const isEditing = editingMemberId === transfer.toId

                return (
                  <article key={key} className={`${cardClass} grid gap-4 p-4`}>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-base font-medium">
                          {fromMember?.name ?? "ไม่ทราบชื่อ"} → {toMember?.name ?? "ไม่ทราบชื่อ"}
                        </p>
                        <p className="mt-0.5 text-xs text-neutral-500">
                          {cleared ? "โอนเรียบร้อยแล้ว" : "รอโอนให้คนสำรองจ่าย"}
                        </p>
                      </div>
                      <Money satang={transfer.amountSatang} size="md" />
                    </div>

                    {!cleared && target ? (
                      <div className="grid gap-2">
                        <PromptPayQr
                          target={target}
                          amountSatang={transfer.amountSatang}
                          recipientName={toMember?.name ?? "เพื่อน"}
                        />
                        <SecondaryButton
                          className="h-10 text-sm"
                          onClick={() => copyText(key, target.digits)}
                        >
                          {copiedKey === key
                            ? "คัดลอกเลขพร้อมเพย์แล้ว"
                            : `คัดลอกพร้อมเพย์ (${target.display})`}
                        </SecondaryButton>
                      </div>
                    ) : null}

                    {!cleared && !target ? (
                      <div className="rounded-xl border border-dashed border-neutral-300 p-3 dark:border-white/20">
                        {!isEditing ? (
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-xs text-neutral-500">
                              {toMember?.name ?? "ผู้รับ"} ยังไม่ได้ใส่พร้อมเพย์
                            </p>
                            {toMember ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMemberId(toMember.id)
                                  setPromptPayDraft("")
                                  setPromptPayError(null)
                                }}
                                className="shrink-0 text-xs font-medium underline underline-offset-4"
                              >
                                + ใส่พร้อมเพย์
                              </button>
                            ) : null}
                          </div>
                        ) : (
                          <form
                            onSubmit={(e) => handleSavePromptPay(transfer.toId, e)}
                            className="grid gap-2"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-medium">
                                พร้อมเพย์ของ {toMember?.name}
                              </span>
                              <button
                                type="button"
                                onClick={() => setEditingMemberId(null)}
                                className="text-xs text-neutral-500 hover:underline"
                              >
                                ยกเลิก
                              </button>
                            </div>
                            <input
                              inputMode="numeric"
                              value={promptPayDraft}
                              maxLength={17}
                              placeholder="เบอร์ 10 หลัก หรือบัตร 13 หลัก"
                              className={fieldClass}
                              onChange={(e) => {
                                setPromptPayDraft(e.target.value)
                                if (promptPayError) setPromptPayError(null)
                              }}
                            />
                            {promptPayError ? (
                              <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                                {promptPayError}
                              </p>
                            ) : null}
                            <PrimaryButton type="submit" disabled={busy} className="h-10 text-sm">
                              {busy ? "กำลังบันทึก..." : "บันทึกและสร้าง QR"}
                            </PrimaryButton>
                          </form>
                        )}
                      </div>
                    ) : null}

                    <button
                      type="button"
                      disabled={busy}
                      aria-pressed={cleared}
                      onClick={() => toggleDebtorCleared(transfer.fromId)}
                      className={cn(
                        "inline-flex h-11 w-full items-center justify-center rounded-lg border text-sm font-medium transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 disabled:opacity-50 dark:focus-visible:outline-white",
                        cleared
                          ? "border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950"
                          : "border-neutral-300 bg-white text-neutral-950 dark:border-white/20 dark:bg-transparent dark:text-white",
                      )}
                    >
                      {cleared ? "โอนแล้ว ✓ (กดเพื่อยกเลิก)" : "ทำเครื่องหมายว่าโอนแล้ว"}
                    </button>
                  </article>
                )
              })}
            </div>
          )}
        </section>

        <section>
          <h2 className="text-sm font-medium">สรุปรายคน</h2>
          <ul className={`${cardClass} mt-3 divide-y divide-neutral-100 dark:divide-white/10`}>
            {settlement.ledgers.map((row) => {
              const member = memberById.get(row.memberId)
              const cleared = row.netSatang !== 0 && event.clearedMemberIds.includes(row.memberId)

              return (
                <li key={row.memberId} className="grid gap-1 px-4 py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="truncate text-sm font-medium">
                        {member?.name ?? "ไม่ทราบชื่อ"}
                      </span>
                      {member ? (
                        <span className="text-xs text-neutral-500">{groupLabel[member.group]}</span>
                      ) : null}
                      {cleared ? (
                        <span className="rounded-full bg-neutral-950 px-2 py-0.5 text-[10px] font-medium text-white dark:bg-white dark:text-neutral-950">
                          เคลียร์แล้ว
                        </span>
                      ) : null}
                    </div>
                    <span
                      className={cn(
                        "shrink-0 text-sm font-semibold tabular-nums",
                        row.netSatang > 0
                          ? "text-neutral-950 dark:text-white"
                          : row.netSatang < 0
                            ? "text-neutral-600 dark:text-neutral-300"
                            : "text-neutral-400",
                      )}
                    >
                      {row.netSatang > 0
                        ? `+฿${formatSatang(row.netSatang)}`
                        : row.netSatang < 0
                          ? `-฿${formatSatang(-row.netSatang)}`
                          : "฿0.00"}
                    </span>
                  </div>
                  <div className="flex justify-between text-xs text-neutral-500 tabular-nums">
                    <span>สำรองจ่าย ฿{formatSatang(row.paidSatang)}</span>
                    <span>ยอดของตัวเอง ฿{formatSatang(row.owedSatang)}</span>
                  </div>
                </li>
              )
            })}
          </ul>
        </section>
      </div>
    </Screen>
  )
}
