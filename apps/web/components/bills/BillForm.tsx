"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useMemo, useState } from "react"

import { cn } from "@workspace/ui/lib/utils"
import { ItemSplitRow } from "@/components/bills/ItemSplitRow"
import {
  ChevronLeft,
  fieldClass,
  Money,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "@/components/chrome"
import { addBill, createId, updateBill } from "@/lib/db"
import { parseAmount, sanitizeAmount } from "@/lib/money"
import { readSlip } from "@/lib/slip"
import { summarizeBill } from "@/lib/split-engine"
import type { Bill, BillItem, BillItemDraft, ExpenseEvent, Member } from "@/types/expense"

function createDraftItem(members: Member[]): BillItemDraft {
  return {
    id: createId(),
    name: "",
    amount: "",
    category: "food",
    memberIds: members.map((member) => member.id),
  }
}

function billToDraftItems(bill: Bill): BillItemDraft[] {
  return bill.items.map((item) => ({
    id: item.id,
    name: item.name,
    amount: item.amount > 0 ? String(item.amount) : "",
    category: item.category,
    memberIds: item.memberIds,
  }))
}

export function BillForm({
  event,
  initialBill,
}: {
  event: ExpenseEvent
  initialBill?: Bill
}) {
  const router = useRouter()
  const isEditing = Boolean(initialBill)

  const [source, setSource] = useState(initialBill?.source ?? "")
  const [payerId, setPayerId] = useState(
    () => initialBill?.payerId || event.members[0]?.id || "",
  )
  const [deliveryFee, setDeliveryFee] = useState(
    initialBill && initialBill.deliveryFee > 0 ? String(initialBill.deliveryFee) : "",
  )
  const [discount, setDiscount] = useState(
    initialBill && initialBill.discount > 0 ? String(initialBill.discount) : "",
  )
  const [slipDataUrl, setSlipDataUrl] = useState<string | undefined>(initialBill?.slipDataUrl)
  const [slipLoading, setSlipLoading] = useState(false)
  const [slipError, setSlipError] = useState<string | null>(null)
  const [items, setItems] = useState<BillItemDraft[]>(() =>
    initialBill && initialBill.items.length > 0
      ? billToDraftItems(initialBill)
      : [createDraftItem(event.members)],
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const drinkerIds = useMemo(
    () => event.members.filter((member) => member.group === "drinker").map((member) => member.id),
    [event.members],
  )
  const allMemberIds = useMemo(() => event.members.map((member) => member.id), [event.members])

  const previewSummary = useMemo(() => {
    const draftBill: Bill = {
      id: initialBill?.id ?? "preview",
      source,
      payerId,
      deliveryFee: parseAmount(deliveryFee),
      discount: parseAmount(discount),
      items: items.map((item) => ({
        id: item.id,
        name: item.name,
        amount: parseAmount(item.amount),
        category: item.category,
        memberIds: item.memberIds,
      })),
      createdAt: initialBill?.createdAt ?? "",
    }
    return summarizeBill(draftBill)
  }, [initialBill, source, payerId, deliveryFee, discount, items])

  function handleItemChange(id: string, patch: Partial<Omit<BillItemDraft, "id">>) {
    setItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item
        const next = { ...item, ...patch }

        if (patch.category && patch.category !== item.category && !patch.memberIds) {
          if (patch.category === "alcohol") {
            next.memberIds = drinkerIds
          } else if (item.category === "alcohol") {
            const matchesDrinkers =
              item.memberIds.length === drinkerIds.length &&
              drinkerIds.every((memberId) => item.memberIds.includes(memberId))
            if (matchesDrinkers) {
              next.memberIds = allMemberIds
            }
          }
        }
        return next
      }),
    )
    if (error) setError(null)
  }

  function addItem() {
    setItems((prev) => [...prev, createDraftItem(event.members)])
  }

  function removeItem(id: string) {
    setItems((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== id) : prev))
  }

  async function handleSlipChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!file) return
    setSlipLoading(true)
    setSlipError(null)
    try {
      const dataUrl = await readSlip(file)
      setSlipDataUrl(dataUrl)
    } catch (err) {
      setSlipError(err instanceof Error ? err.message : "เปิดรูปไม่สำเร็จ")
    } finally {
      setSlipLoading(false)
      e.target.value = ""
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmedSource = source.trim()
    if (!trimmedSource) {
      setError("ใส่ชื่อร้านหรือที่มาของบิลก่อนนะ")
      return
    }
    if (!payerId) {
      setError("เลือกคนสำรองจ่ายก่อนนะ")
      return
    }

    const nonEmptyDrafts = items.filter(
      (item) => item.name.trim() !== "" || parseAmount(item.amount) > 0,
    )
    if (nonEmptyDrafts.length === 0) {
      setError("เพิ่มรายการอาหารหรือเครื่องดื่มอย่างน้อย 1 รายการ")
      return
    }

    const validItems: BillItem[] = []
    for (const [idx, draft] of nonEmptyDrafts.entries()) {
      const itemName = draft.name.trim()
      const amount = parseAmount(draft.amount)
      if (!itemName) {
        setError(`ใส่ชื่อรายการที่ ${idx + 1} ด้วยนะ`)
        return
      }
      if (amount <= 0) {
        setError(`ใส่ราคารายการ "${itemName}" ให้มากกว่า 0 บาท`)
        return
      }
      if (draft.memberIds.length === 0) {
        setError(`เลือกคนหารสำหรับรายการ "${itemName}" อย่างน้อย 1 คน`)
        return
      }
      validItems.push({
        id: draft.id,
        name: itemName,
        amount,
        category: draft.category,
        memberIds: draft.memberIds,
      })
    }

    const nextBill: Bill = {
      id: initialBill?.id ?? createId(),
      source: trimmedSource,
      payerId,
      deliveryFee: parseAmount(deliveryFee),
      discount: parseAmount(discount),
      slipDataUrl,
      items: validItems,
      createdAt: initialBill?.createdAt ?? new Date().toISOString(),
    }

    setSaving(true)
    setError(null)
    try {
      if (initialBill) {
        await updateBill(event.id, nextBill)
      } else {
        await addBill(event.id, nextBill)
      }
      router.push(`/events/${event.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกบิลไม่สำเร็จ")
      setSaving(false)
    }
  }

  return (
    <Screen
      dock={
        <div className="grid gap-2">
          {error ? (
            <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">
              {error}
            </p>
          ) : null}
          <div className="flex items-baseline justify-between gap-3">
            <span className="text-xs text-neutral-500">ยอดรวมบิลนี้</span>
            <Money satang={previewSummary.grandSatang} size="sm" />
          </div>
          <PrimaryButton type="submit" form="bill-form" disabled={slipLoading || saving}>
            {saving ? "กำลังบันทึกบิล..." : isEditing ? "บันทึกการแก้ไข" : "บันทึกบิล"}
          </PrimaryButton>
        </div>
      }
    >
      <form id="bill-form" onSubmit={handleSubmit} className="px-5 pt-4 pb-8">
        <Link
          href={`/events/${event.id}`}
          className="inline-flex h-11 items-center gap-1 rounded-md text-sm text-neutral-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:text-neutral-300 dark:focus-visible:outline-white"
        >
          <ChevronLeft />
          กลับไปที่วง
        </Link>

        <p className="mt-4 text-xs text-neutral-500">{event.name}</p>
        <h1 className="mt-1 text-2xl font-semibold">
          {isEditing ? "แก้ไขบิล" : "เพิ่มบิลใหม่"}
        </h1>

        <div className="mt-6 grid gap-4">
          <label className="grid gap-2">
            <span className="text-sm font-medium">ชื่อร้าน / ที่มาบิล</span>
            <input
              value={source}
              maxLength={60}
              placeholder="เช่น ร้านหมูกระทะ, GrabFood, 7-Eleven"
              className={fieldClass}
              onChange={(e) => {
                setSource(e.target.value)
                if (error) setError(null)
              }}
            />
          </label>

          <div className="grid gap-2">
            <span className="text-sm font-medium">คนสำรองจ่าย</span>
            <div className="flex flex-wrap gap-2">
              {event.members.map((member) => {
                const selected = payerId === member.id
                return (
                  <button
                    key={member.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setPayerId(member.id)}
                    className={cn(
                      "inline-flex h-11 items-center rounded-full border px-4 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white",
                      selected
                        ? "border-neutral-950 bg-neutral-950 font-medium text-white dark:border-white dark:bg-white dark:text-neutral-950"
                        : "border-neutral-300 bg-white text-neutral-950 dark:border-white/20 dark:bg-transparent dark:text-white",
                    )}
                  >
                    {member.name}
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <section className="mt-8">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-sm font-medium">รายการอาหาร / เครื่องดื่ม</h2>
            <span className="text-xs text-neutral-500">{items.length} รายการ</span>
          </div>

          <div className="mt-3 grid gap-3">
            {items.map((item, index) => (
              <ItemSplitRow
                key={item.id}
                index={index}
                item={item}
                members={event.members}
                canRemove={items.length > 1}
                onChange={(patch) => handleItemChange(item.id, patch)}
                onRemove={() => removeItem(item.id)}
              />
            ))}
          </div>

          <SecondaryButton className="mt-4" onClick={addItem}>
            + เพิ่มรายการ
          </SecondaryButton>
        </section>

        <section className="mt-8 grid gap-4">
          <h2 className="text-sm font-medium">ค่าส่งและส่วนลด (ถ้ามี)</h2>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1.5">
              <span className="text-xs text-neutral-500">ค่าส่ง / Service</span>
              <input
                inputMode="decimal"
                value={deliveryFee}
                placeholder="0.00"
                className={fieldClass}
                onChange={(e) => setDeliveryFee(sanitizeAmount(e.target.value))}
              />
            </label>
            <label className="grid gap-1.5">
              <span className="text-xs text-neutral-500">ส่วนลด</span>
              <input
                inputMode="decimal"
                value={discount}
                placeholder="0.00"
                className={fieldClass}
                onChange={(e) => setDiscount(sanitizeAmount(e.target.value))}
              />
            </label>
          </div>
          <p className="text-xs text-neutral-500">
            ค่าส่งและส่วนลดจะถูกเฉลี่ยตามสัดส่วนยอดที่แต่ละคนสั่งในบิลนี้
          </p>
        </section>

        <section className="mt-8 grid gap-3">
          <h2 className="text-sm font-medium">แนบรูปสลิป / ใบเสร็จ (ไม่บังคับ)</h2>
          <label className="inline-flex h-12 cursor-pointer items-center justify-center rounded-lg border border-dashed border-neutral-300 px-4 text-sm font-medium text-neutral-700 hover:border-neutral-950 dark:border-white/25 dark:text-neutral-200 dark:hover:border-white">
            <input
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={handleSlipChange}
            />
            {slipLoading ? "กำลังย่อรูป..." : slipDataUrl ? "เปลี่ยนรูปสลิป" : "เลือกรูปสลิป"}
          </label>
          {slipError ? (
            <p role="alert" className="text-xs text-red-600 dark:text-red-400">
              {slipError}
            </p>
          ) : null}
          {slipDataUrl ? (
            <div className="grid gap-2 rounded-2xl border border-neutral-200 p-3 dark:border-white/15">
              {/* User-captured receipt; dimensions are unknown and the file is a local data URL. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={slipDataUrl}
                alt="ตัวอย่างสลิปที่แนบ"
                className="max-h-56 w-full rounded-lg bg-neutral-100 object-contain dark:bg-white/5"
              />
              <button
                type="button"
                onClick={() => setSlipDataUrl(undefined)}
                className="h-10 self-start text-xs text-neutral-600 underline-offset-4 hover:underline dark:text-neutral-300"
              >
                ลบรูปสลิป
              </button>
            </div>
          ) : null}
        </section>
      </form>
    </Screen>
  )
}
