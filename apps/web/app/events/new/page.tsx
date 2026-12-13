"use client"

import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"

import { ChevronLeft, fieldClass, PrimaryButton, Screen, SecondaryButton } from "@/components/chrome"
import { createEvent, createId } from "@/lib/db"
import { localDateInput } from "@/lib/money"
import { parsePromptPay } from "@/lib/promptpay"
import { groupLabel, type DrinkGroup, type ExpenseEvent, type Member } from "@/types/expense"

type MemberDraft = {
  id: string
  name: string
  group: DrinkGroup
  promptPay: string
}

const groups: DrinkGroup[] = ["drinker", "sober"]

function emptyMember(group: DrinkGroup = "sober"): MemberDraft {
  return {
    id: createId(),
    name: "",
    group,
    promptPay: "",
  }
}

export default function NewEventPage() {
  const router = useRouter()
  const [name, setName] = useState("")
  const [date, setDate] = useState(localDateInput)
  const [members, setMembers] = useState<MemberDraft[]>(() => [
    emptyMember("drinker"),
    emptyMember("sober"),
  ])
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function updateMember(id: string, patch: Partial<Omit<MemberDraft, "id">>) {
    setMembers((prev) => prev.map((member) => (member.id === id ? { ...member, ...patch } : member)))
  }

  function addMember() {
    setMembers((prev) => [...prev, emptyMember("sober")])
  }

  function removeMember(id: string) {
    setMembers((prev) => (prev.length > 2 ? prev.filter((member) => member.id !== id) : prev))
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    const trimmedName = name.trim()
    if (!trimmedName) {
      setError("ตั้งชื่อวงก่อนนะ เช่น หมูกระทะหลังเลิกงาน")
      return
    }

    const activeDrafts = members.filter(
      (member) => member.name.trim() !== "" || member.promptPay.trim() !== "",
    )
    if (activeDrafts.length < 2) {
      setError("เพิ่มเพื่อนอย่างน้อย 2 คนถึงจะเริ่มหารได้")
      return
    }

    const missingName = activeDrafts.some((member) => member.name.trim() === "")
    if (missingName) {
      setError("ใส่ชื่อเพื่อนให้ครบทุกคนที่กรอกพร้อมเพย์ไว้")
      return
    }

    const parsedMembers: Member[] = []
    for (const draft of activeDrafts) {
      const ppRaw = draft.promptPay.trim()
      if (ppRaw) {
        const parsed = parsePromptPay(ppRaw)
        if (!parsed) {
          setError(`พร้อมเพย์ของ ${draft.name.trim()} ไม่ถูกต้อง (ใช้เบอร์ 10 หลัก หรือเลขบัตร 13 หลัก)`)
          return
        }
        parsedMembers.push({
          id: draft.id,
          name: draft.name.trim(),
          group: draft.group,
          promptPay: parsed.digits,
        })
      } else {
        parsedMembers.push({
          id: draft.id,
          name: draft.name.trim(),
          group: draft.group,
          promptPay: "",
        })
      }
    }

    const now = new Date().toISOString()
    const newEvent: ExpenseEvent = {
      id: createId(),
      name: trimmedName,
      date: date || localDateInput(),
      members: parsedMembers,
      bills: [],
      clearedMemberIds: [],
      createdAt: now,
    }

    setSaving(true)
    setError(null)
    try {
      await createEvent(newEvent)
      router.push(`/events/${newEvent.id}`)
    } catch (err) {
      setError(err instanceof Error ? err.message : "บันทึกวงไม่สำเร็จ")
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
          <PrimaryButton type="submit" form="new-event-form" disabled={saving}>
            {saving ? "กำลังสร้างวง..." : "สร้างวง"}
          </PrimaryButton>
        </div>
      }
    >
      <form id="new-event-form" onSubmit={handleSubmit} className="px-5 pt-4 pb-8">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex h-11 items-center gap-1 rounded-md text-sm text-neutral-600 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:text-neutral-300 dark:focus-visible:outline-white"
          >
            <ChevronLeft />
            กลับหน้าแรก
          </Link>
        </div>

        <h1 className="mt-4 text-2xl font-semibold">เปิดวงใหม่</h1>
        <p className="mt-1 text-sm text-neutral-500">
          กำหนดชื่อวงและเพื่อนที่ร่วมหาร แยกสายดื่มกับไม่ดื่มไว้ตั้งแต่แรกได้เลย
        </p>

        <div className="mt-6 grid gap-4">
          <label className="grid gap-2">
            <span className="text-sm font-medium">ชื่อวง</span>
            <input
              value={name}
              maxLength={60}
              placeholder="เช่น หมูกระทะหลังเลิกงาน, ทริปเขาใหญ่"
              className={fieldClass}
              onChange={(e) => {
                setName(e.target.value)
                if (error) setError(null)
              }}
            />
          </label>

          <label className="grid gap-2">
            <span className="text-sm font-medium">วันที่</span>
            <input
              type="date"
              value={date}
              className={fieldClass}
              onChange={(e) => setDate(e.target.value)}
            />
          </label>
        </div>

        <section className="mt-8">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-sm font-medium">เพื่อนในวง</h2>
            <span className="text-xs text-neutral-500">{members.length} ช่อง</span>
          </div>

          <div className="mt-3 grid gap-3">
            {members.map((member, index) => {
              const pp = member.promptPay.trim()
              const parsedPp = pp ? parsePromptPay(pp) : null
              const radioName = `member-group-${member.id}`

              return (
                <fieldset
                  key={member.id}
                  className="rounded-2xl border border-neutral-200 p-3 dark:border-white/15"
                >
                  <legend className="px-1 text-xs font-medium text-neutral-500">
                    คนที่ {index + 1}
                  </legend>
                  <div className="mt-1 grid gap-3">
                    <label className="grid gap-1.5">
                      <span className="text-sm">ชื่อเพื่อน</span>
                      <input
                        value={member.name}
                        maxLength={40}
                        placeholder="เช่น มิกซ์, มิ้นท์"
                        className={fieldClass}
                        onChange={(e) => {
                          updateMember(member.id, { name: e.target.value })
                          if (error) setError(null)
                        }}
                      />
                    </label>

                    <div
                      role="radiogroup"
                      aria-label={`สายของคนที่ ${index + 1}`}
                      className="grid grid-cols-2 gap-1 rounded-lg bg-neutral-100 p-1 dark:bg-white/10"
                    >
                      {groups.map((group) => (
                        <label
                          key={group}
                          className="relative flex h-10 cursor-pointer items-center justify-center rounded-md text-sm text-neutral-700 has-[:checked]:bg-neutral-950 has-[:checked]:font-medium has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-neutral-950 dark:text-neutral-200 dark:has-[:checked]:bg-white dark:has-[:checked]:text-neutral-950 dark:has-[:focus-visible]:outline-white"
                        >
                          <input
                            type="radio"
                            name={radioName}
                            value={group}
                            checked={member.group === group}
                            className="sr-only"
                            onChange={() => updateMember(member.id, { group })}
                          />
                          {groupLabel[group]}
                        </label>
                      ))}
                    </div>

                    <label className="grid gap-1.5">
                      <span className="text-sm">พร้อมเพย์ (ไม่บังคับ)</span>
                      <input
                        inputMode="numeric"
                        value={member.promptPay}
                        maxLength={17}
                        placeholder="เบอร์โทร 10 หลัก หรือบัตร 13 หลัก"
                        className={fieldClass}
                        onChange={(e) => {
                          updateMember(member.id, { promptPay: e.target.value })
                          if (error) setError(null)
                        }}
                      />
                      {pp ? (
                        <span
                          className={
                            parsedPp
                              ? "text-xs text-neutral-600 dark:text-neutral-300"
                              : "text-xs text-red-600 dark:text-red-400"
                          }
                        >
                          {parsedPp
                            ? `ใช้ได้: ${parsedPp.display}`
                            : "รูปแบบยังไม่ถูก (เบอร์มือถือ 10 หลัก หรือเลขบัตร 13 หลัก)"}
                        </span>
                      ) : null}
                    </label>

                    {members.length > 2 ? (
                      <button
                        type="button"
                        onClick={() => removeMember(member.id)}
                        className="h-10 self-start rounded-md px-1 text-sm text-neutral-600 underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:text-neutral-300 dark:focus-visible:outline-white"
                      >
                        ลบคนนี้
                      </button>
                    ) : null}
                  </div>
                </fieldset>
              )
            })}
          </div>

          <SecondaryButton className="mt-4" onClick={addMember}>
            + เพิ่มเพื่อน
          </SecondaryButton>
        </section>
      </form>
    </Screen>
  )
}
