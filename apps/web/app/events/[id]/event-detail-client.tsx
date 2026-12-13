"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { BillCard } from "@/components/bills/BillCard"
import {
  Brand,
  cardClass,
  fieldClass,
  LoadingScreen,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/chrome"
import { EventHeader } from "@/components/event/EventHeader"
import { MemberChips } from "@/components/event/MemberChips"
import { addMember, createId, deleteBill, deleteEvent } from "@/lib/db"
import { parsePromptPay } from "@/lib/promptpay"
import { circleStatus, settleEvent } from "@/lib/split-engine"
import { useEvent } from "@/lib/use-events"
import { groupLabel, type DrinkGroup, type Member } from "@/types/expense"

const primaryLinkClass =
  "inline-flex h-12 w-full items-center justify-center rounded-lg bg-neutral-950 px-4 text-base font-medium text-white transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:bg-white dark:text-neutral-950 dark:focus-visible:outline-white"

const secondaryLinkClass =
  "inline-flex h-12 w-full items-center justify-center rounded-lg border border-neutral-950 bg-white px-4 text-base font-medium text-neutral-950 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:border-white dark:bg-transparent dark:text-white dark:focus-visible:outline-white"

const groups: DrinkGroup[] = ["drinker", "sober"]

export function EventDetailClient({ eventId }: { eventId: string }) {
  const router = useRouter()
  const { event, ready, error, isCloud } = useEvent(eventId)
  const [groupFilter, setGroupFilter] = useState<DrinkGroup | "all">("all")
  const [confirmBillId, setConfirmBillId] = useState<string | null>(null)
  const [confirmDeleteCircle, setConfirmDeleteCircle] = useState(false)
  const [busy, setBusy] = useState(false)
  const [actionError, setActionError] = useState<string | null>(null)
  const [copiedLink, setCopiedLink] = useState(false)

  const [addingMember, setAddingMember] = useState(false)
  const [memberName, setMemberName] = useState("")
  const [memberGroup, setMemberGroup] = useState<DrinkGroup>("sober")
  const [memberPromptPay, setMemberPromptPay] = useState("")
  const [joinExistingBills, setJoinExistingBills] = useState(true)
  const [memberError, setMemberError] = useState<string | null>(null)

  if (!ready) {
    return <LoadingScreen />
  }

  if (!event) {
    return (
      <Screen>
        <div className="px-5 py-6">
          <Brand href="/" />
          <h1 className="mt-10 text-xl font-semibold">ไม่พบวงนี้</h1>
          <p className="mt-2 text-sm text-neutral-500">
            {error ?? "วงนี้อาจถูกลบไปแล้ว หรือเปิดจากคนละเครื่อง"}
          </p>
          <div className="mt-6">
            <Link href="/" className={primaryLinkClass}>
              กลับหน้าแรก
            </Link>
          </div>
        </div>
      </Screen>
    )
  }

  const settlement = settleEvent(event)
  const status = circleStatus(event)

  async function handleCopyShareLink() {
    try {
      await navigator.clipboard.writeText(window.location.href)
      setCopiedLink(true)
      window.setTimeout(() => setCopiedLink(false), 2200)
    } catch {
      // Clipboard API may be unavailable
    }
  }

  async function handleDeleteBill(billId: string) {
    if (!event) return
    if (confirmBillId !== billId) {
      setConfirmBillId(billId)
      return
    }
    setBusy(true)
    setActionError(null)
    try {
      await deleteBill(event.id, billId)
      setConfirmBillId(null)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "ลบบิลไม่สำเร็จ")
    } finally {
      setBusy(false)
    }
  }

  async function handleAddMember(e: React.FormEvent) {
    e.preventDefault()
    if (!event) return
    const trimmed = memberName.trim()
    if (!trimmed) {
      setMemberError("ใส่ชื่อเพื่อนก่อนนะ")
      return
    }
    const ppRaw = memberPromptPay.trim()
    let promptPay = ""
    if (ppRaw) {
      const parsed = parsePromptPay(ppRaw)
      if (!parsed) {
        setMemberError("พร้อมเพย์ไม่ถูกต้อง (ใช้เบอร์ 10 หลัก หรือเลขบัตร 13 หลัก)")
        return
      }
      promptPay = parsed.digits
    }

    const newMember: Member = {
      id: createId(),
      name: trimmed,
      group: memberGroup,
      promptPay,
    }

    setBusy(true)
    setMemberError(null)
    try {
      await addMember(
        event.id,
        newMember,
        event.members.length,
        joinExistingBills ? event.bills : [],
      )
      setMemberName("")
      setMemberGroup("sober")
      setMemberPromptPay("")
      setJoinExistingBills(true)
      setAddingMember(false)
    } catch (err) {
      setMemberError(err instanceof Error ? err.message : "เพิ่มเพื่อนไม่สำเร็จ")
    } finally {
      setBusy(false)
    }
  }

  async function handleDeleteCircle() {
    if (!event) return
    if (!confirmDeleteCircle) {
      setConfirmDeleteCircle(true)
      return
    }
    setBusy(true)
    setActionError(null)
    try {
      await deleteEvent(event.id)
      router.push("/")
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "ลบวงไม่สำเร็จ")
      setBusy(false)
    }
  }

  const displayError = actionError ?? error

  return (
    <Screen
      dock={
        event.bills.length > 0 ? (
          <div className="grid grid-cols-2 gap-3">
            <Link href={`/events/${event.id}/settle`} className={secondaryLinkClass}>
              สรุปยอดโอน
            </Link>
            <Link href={`/events/${event.id}/bills/new`} className={primaryLinkClass}>
              + เพิ่มบิล
            </Link>
          </div>
        ) : (
          <Link href={`/events/${event.id}/bills/new`} className={primaryLinkClass}>
            + เพิ่มบิลแรก
          </Link>
        )
      }
    >
      <EventHeader
        event={event}
        totalSatang={settlement.grandSatang}
        status={status.label}
        backHref="/"
        backLabel="วงทั้งหมด"
      />

      <div className="grid gap-8 px-5 py-6">
        {displayError ? (
          <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
            {displayError}
          </p>
        ) : null}

        {isCloud ? (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 px-4 py-3 dark:border-white/15">
            <div className="min-w-0">
              <p className="text-xs font-medium">แชร์วงให้เพื่อน</p>
              <p className="text-xs text-neutral-500">แชร์ลิงก์วงนี้ให้เพื่อนเปิดดูพร้อมกันได้</p>
            </div>
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="h-9 shrink-0 rounded-lg border border-neutral-300 px-3 text-xs font-medium hover:border-neutral-950 dark:border-white/20 dark:hover:border-white"
            >
              {copiedLink ? "คัดลอกลิงก์แล้ว" : "คัดลอกลิงก์"}
            </button>
          </div>
        ) : null}

        <div>
          <MemberChips members={event.members} group={groupFilter} onGroup={setGroupFilter} />

          {!addingMember ? (
            <button
              type="button"
              onClick={() => setAddingMember(true)}
              className="mt-3 h-10 text-xs font-medium text-neutral-600 underline-offset-4 hover:text-neutral-950 hover:underline dark:text-neutral-300 dark:hover:text-white"
            >
              + เพิ่มเพื่อนเข้าวง
            </button>
          ) : (
            <form onSubmit={handleAddMember} className={`${cardClass} mt-4 grid gap-3 p-4`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-medium">เพิ่มเพื่อนใหม่</h3>
                <button
                  type="button"
                  onClick={() => {
                    setAddingMember(false)
                    setMemberError(null)
                  }}
                  className="text-xs text-neutral-500 hover:underline"
                >
                  ยกเลิก
                </button>
              </div>
              <input
                value={memberName}
                maxLength={40}
                placeholder="ชื่อเพื่อน"
                className={fieldClass}
                onChange={(e) => {
                  setMemberName(e.target.value)
                  if (memberError) setMemberError(null)
                }}
              />
              <div
                role="radiogroup"
                aria-label="สายของเพื่อนใหม่"
                className="grid grid-cols-2 gap-1 rounded-lg bg-neutral-100 p-1 dark:bg-white/10"
              >
                {groups.map((group) => (
                  <label
                    key={group}
                    className="relative flex h-10 cursor-pointer items-center justify-center rounded-md text-sm text-neutral-700 has-[:checked]:bg-neutral-950 has-[:checked]:font-medium has-[:checked]:text-white dark:text-neutral-200 dark:has-[:checked]:bg-white dark:has-[:checked]:text-neutral-950"
                  >
                    <input
                      type="radio"
                      name="add-member-group"
                      value={group}
                      checked={memberGroup === group}
                      className="sr-only"
                      onChange={() => setMemberGroup(group)}
                    />
                    {groupLabel[group]}
                  </label>
                ))}
              </div>
              <input
                inputMode="numeric"
                value={memberPromptPay}
                maxLength={17}
                placeholder="พร้อมเพย์ (ไม่บังคับ)"
                className={fieldClass}
                onChange={(e) => {
                  setMemberPromptPay(e.target.value)
                  if (memberError) setMemberError(null)
                }}
              />
              {event.bills.length > 0 ? (
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-neutral-200 p-3 text-xs dark:border-white/15">
                  <input
                    type="checkbox"
                    checked={joinExistingBills}
                    onChange={(e) => setJoinExistingBills(e.target.checked)}
                    className="mt-0.5 size-4 accent-neutral-950 dark:accent-white"
                  />
                  <span className="grid gap-0.5">
                    <span className="text-sm font-medium">ให้ร่วมหารในบิลที่มีอยู่แล้วด้วย</span>
                    <span className="text-neutral-500">
                      สายดื่มจะร่วมหารทั้งอาหารและแอลกอฮอล์ · ไม่ดื่มจะร่วมหารเฉพาะอาหาร/อื่นๆ (ปรับแก้รายเมนูทีหลังได้)
                    </span>
                  </span>
                </label>
              ) : null}
              {memberError ? (
                <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                  {memberError}
                </p>
              ) : null}
              <PrimaryButton type="submit" disabled={busy}>
                {busy ? "กำลังเพิ่มเพื่อน..." : "เพิ่มเข้าวง"}
              </PrimaryButton>
            </form>
          )}
        </div>

        <section>
          <div className="flex items-end justify-between gap-3">
            <h2 className="text-sm font-medium">บิลทั้งหมด</h2>
            <p className="text-xs text-neutral-500">{event.bills.length} บิล</p>
          </div>

          {event.bills.length === 0 ? (
            <div className={`${cardClass} mt-3 p-5 text-center`}>
              <p className="text-sm font-medium">ยังไม่มีบิลในวงนี้</p>
              <p className="mt-1 text-xs text-neutral-500">
                กดปุ่ม &ldquo;+ เพิ่มบิลแรก&rdquo; ด้านล่าง เพื่อบันทึกรายการและติ๊กคนกิน
              </p>
            </div>
          ) : (
            <div className="mt-3 grid gap-3">
              {event.bills.map((bill) => (
                <div key={bill.id} className="grid gap-1.5">
                  <BillCard
                    bill={bill}
                    members={event.members}
                    editHref={`/events/${event.id}/bills/${bill.id}/edit`}
                    onDelete={() => handleDeleteBill(bill.id)}
                  />
                  {confirmBillId === bill.id ? (
                    <div className="flex items-center justify-between rounded-xl border border-red-200 bg-red-50 px-4 py-2 text-xs text-red-700 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-300">
                      <span>ยืนยันลบบิล &ldquo;{bill.source}&rdquo; ใช่ไหม?</span>
                      <div className="flex gap-3">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => setConfirmBillId(null)}
                          className="font-medium underline"
                        >
                          ยกเลิก
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeleteBill(bill.id)}
                          className="font-semibold underline"
                        >
                          {busy ? "กำลังลบ..." : "ลบบิล"}
                        </button>
                      </div>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="border-t border-neutral-200 pt-6 dark:border-white/15">
          {!confirmDeleteCircle ? (
            <SecondaryButton
              className="border-neutral-300 text-neutral-600 dark:border-white/20 dark:text-neutral-300"
              onClick={handleDeleteCircle}
            >
              ลบวงนี้
            </SecondaryButton>
          ) : (
            <div className={`${cardClass} grid gap-3 p-4`}>
              <p className="text-sm font-medium">
                ยืนยันลบวง &ldquo;{event.name}&rdquo; และบิลทั้งหมด?
              </p>
              <div className="grid grid-cols-2 gap-2">
                <SecondaryButton disabled={busy} onClick={() => setConfirmDeleteCircle(false)}>
                  ยกเลิก
                </SecondaryButton>
                <PrimaryButton
                  disabled={busy}
                  onClick={handleDeleteCircle}
                  className="bg-red-600 text-white dark:bg-red-500 dark:text-white"
                >
                  {busy ? "กำลังลบ..." : "ยืนยันลบ"}
                </PrimaryButton>
              </div>
            </div>
          )}
        </section>
      </div>
    </Screen>
  )
}
