import { getSupabaseClient, isSupabaseEnabled } from "@/lib/supabase"
import type { Bill, ExpenseEvent, Member } from "@/types/expense"

const STORAGE_KEY = "hnp.events.v1"
const KNOWN_IDS_KEY = "hnp.known_event_ids.v1"
const CHANGE_EVENT = "hnp-events-change"

type DbBillItemRow = {
  id: string
  name: string
  amount: number | string
  category: string
  member_ids: string[] | null
  sort_order: number | null
}

type DbBillRow = {
  id: string
  source: string
  payer_id: string | null
  delivery_fee: number | string
  discount: number | string
  slip_data_url: string | null
  created_at: string
  bill_items?: DbBillItemRow[] | null
}

type DbMemberRow = {
  id: string
  name: string
  group: string
  prompt_pay: string | null
  sort_order: number | null
}

type DbEventRow = {
  id: string
  name: string
  date: string | null
  cleared_member_ids: string[] | null
  created_at: string
  members?: DbMemberRow[] | null
  bills?: DbBillRow[] | null
}

const EVENT_SELECT = `
  id,
  name,
  date,
  cleared_member_ids,
  created_at,
  members (
    id,
    name,
    group,
    prompt_pay,
    sort_order
  ),
  bills (
    id,
    source,
    payer_id,
    delivery_fee,
    discount,
    slip_data_url,
    created_at,
    bill_items (
      id,
      name,
      amount,
      category,
      member_ids,
      sort_order
    )
  )
`

function isMember(value: unknown): value is Member {
  if (!value || typeof value !== "object") return false
  const member = value as Partial<Member>
  return typeof member.id === "string" && typeof member.name === "string"
}

function isBill(value: unknown): value is Bill {
  if (!value || typeof value !== "object") return false
  const bill = value as Partial<Bill>
  return typeof bill.id === "string" && Array.isArray(bill.items)
}

function isEvent(value: unknown): value is ExpenseEvent {
  if (!value || typeof value !== "object") return false
  const event = value as Partial<ExpenseEvent>
  return (
    typeof event.id === "string" &&
    typeof event.name === "string" &&
    Array.isArray(event.members) &&
    Array.isArray(event.bills)
  )
}

function normalize(event: ExpenseEvent): ExpenseEvent {
  return {
    id: event.id,
    name: event.name,
    date: typeof event.date === "string" ? event.date : "",
    createdAt: typeof event.createdAt === "string" ? event.createdAt : "",
    clearedMemberIds: Array.isArray(event.clearedMemberIds)
      ? event.clearedMemberIds.filter((id) => typeof id === "string")
      : [],
    members: event.members.filter(isMember).map((member) => ({
      id: member.id,
      name: member.name,
      group: member.group === "drinker" ? "drinker" : "sober",
      promptPay: typeof member.promptPay === "string" ? member.promptPay : "",
    })),
    bills: event.bills.filter(isBill).map((bill) => ({
      id: bill.id,
      source: typeof bill.source === "string" ? bill.source : "",
      payerId: typeof bill.payerId === "string" ? bill.payerId : "",
      deliveryFee: typeof bill.deliveryFee === "number" ? bill.deliveryFee : 0,
      discount: typeof bill.discount === "number" ? bill.discount : 0,
      slipDataUrl: typeof bill.slipDataUrl === "string" ? bill.slipDataUrl : undefined,
      createdAt: typeof bill.createdAt === "string" ? bill.createdAt : "",
      items: bill.items
        .filter((item) => item && typeof item.id === "string")
        .map((item) => ({
          id: item.id,
          name: typeof item.name === "string" ? item.name : "",
          amount: typeof item.amount === "number" ? item.amount : 0,
          category: item.category === "alcohol" || item.category === "other" ? item.category : "food",
          memberIds: Array.isArray(item.memberIds)
            ? item.memberIds.filter((id) => typeof id === "string")
            : [],
        })),
    })),
  }
}

function rowToEvent(row: DbEventRow): ExpenseEvent {
  const members = [...(row.members ?? [])]
    .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
    .map((member) => ({
      id: member.id,
      name: member.name,
      group: member.group === "drinker" ? ("drinker" as const) : ("sober" as const),
      promptPay: member.prompt_pay ?? "",
    }))

  const bills = [...(row.bills ?? [])]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((bill) => ({
      id: bill.id,
      source: bill.source,
      payerId: bill.payer_id ?? "",
      deliveryFee: Number(bill.delivery_fee ?? 0),
      discount: Number(bill.discount ?? 0),
      slipDataUrl: bill.slip_data_url ?? undefined,
      createdAt: bill.created_at,
      items: [...(bill.bill_items ?? [])]
        .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
        .map((item) => ({
          id: item.id,
          name: item.name,
          amount: Number(item.amount ?? 0),
          category:
            item.category === "alcohol"
              ? ("alcohol" as const)
              : item.category === "other"
                ? ("other" as const)
                : ("food" as const),
          memberIds: Array.isArray(item.member_ids) ? item.member_ids : [],
        })),
    }))

  return {
    id: row.id,
    name: row.name,
    date: row.date ?? "",
    createdAt: row.created_at,
    clearedMemberIds: Array.isArray(row.cleared_member_ids) ? row.cleared_member_ids : [],
    members,
    bills,
  }
}

export function parseEvents(raw: string) {
  if (!raw) return []
  try {
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(isEvent)
      .map(normalize)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
  } catch {
    return []
  }
}

export function subscribeEvents(onStoreChange: () => void) {
  window.addEventListener("storage", onStoreChange)
  window.addEventListener(CHANGE_EVENT, onStoreChange)
  return () => {
    window.removeEventListener("storage", onStoreChange)
    window.removeEventListener(CHANGE_EVENT, onStoreChange)
  }
}

export function readEventsSnapshot() {
  return window.localStorage.getItem(STORAGE_KEY) ?? ""
}

export function readEventsServerSnapshot() {
  return ""
}

export function createId() {
  return crypto.randomUUID()
}

function notifyChange() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(CHANGE_EVENT))
  }
}

function readKnownEventIds(): string[] {
  if (typeof window === "undefined") return []
  try {
    const raw = window.localStorage.getItem(KNOWN_IDS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === "string") : []
  } catch {
    return []
  }
}

function rememberEventId(eventId: string) {
  if (typeof window === "undefined") return
  const ids = readKnownEventIds()
  if (ids.includes(eventId)) return
  window.localStorage.setItem(KNOWN_IDS_KEY, JSON.stringify([eventId, ...ids]))
}

function forgetEventId(eventId: string) {
  if (typeof window === "undefined") return
  const ids = readKnownEventIds().filter((id) => id !== eventId)
  window.localStorage.setItem(KNOWN_IDS_KEY, JSON.stringify(ids))
}

function saveLocalEvent(event: ExpenseEvent) {
  const all = parseEvents(readEventsSnapshot()).filter((item) => item.id !== event.id)
  all.push(event)
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
  } catch {
    throw new Error("เครื่องนี้เก็บข้อมูลเพิ่มไม่ไหว ลองใช้รูปสลิปที่เล็กลง")
  }
  notifyChange()
}

function updateLocalEvent(eventId: string, updater: (event: ExpenseEvent) => ExpenseEvent) {
  const current = parseEvents(readEventsSnapshot()).find((item) => item.id === eventId)
  if (!current) return
  saveLocalEvent(updater(current))
}

async function uploadSlipIfNeeded(
  eventId: string,
  billId: string,
  slipDataUrl?: string,
): Promise<string | undefined> {
  if (!slipDataUrl || !slipDataUrl.startsWith("data:image/")) {
    return slipDataUrl
  }
  const supabase = getSupabaseClient()
  if (!supabase) return slipDataUrl

  try {
    const response = await fetch(slipDataUrl)
    const blob = await response.blob()
    const path = `${eventId}/${billId}.jpg`
    const { error } = await supabase.storage.from("slips").upload(path, blob, {
      contentType: blob.type || "image/jpeg",
      upsert: true,
    })
    if (error) return slipDataUrl
    const { data } = supabase.storage.from("slips").getPublicUrl(path)
    return data.publicUrl || slipDataUrl
  } catch {
    return slipDataUrl
  }
}

export async function fetchKnownEvents(): Promise<ExpenseEvent[]> {
  if (!isSupabaseEnabled()) {
    return parseEvents(readEventsSnapshot())
  }
  const supabase = getSupabaseClient()
  if (!supabase) return []

  const ids = readKnownEventIds()
  if (ids.length === 0) return []

  const { data, error } = await supabase
    .from("events")
    .select(EVENT_SELECT)
    .in("id", ids)
    .order("created_at", { ascending: false })

  if (error) {
    throw new Error("โหลดข้อมูลวงจาก Supabase ไม่สำเร็จ")
  }

  return ((data ?? []) as unknown as DbEventRow[]).map(rowToEvent)
}

export async function fetchEventById(eventId: string): Promise<ExpenseEvent | null> {
  if (!isSupabaseEnabled()) {
    return parseEvents(readEventsSnapshot()).find((item) => item.id === eventId) ?? null
  }
  const supabase = getSupabaseClient()
  if (!supabase) return null

  const { data, error } = await supabase
    .from("events")
    .select(EVENT_SELECT)
    .eq("id", eventId)
    .maybeSingle()

  if (error) {
    throw new Error("โหลดข้อมูลวงไม่สำเร็จ")
  }
  if (!data) return null

  rememberEventId(eventId)
  return rowToEvent(data as unknown as DbEventRow)
}

export async function createEvent(event: ExpenseEvent): Promise<void> {
  if (typeof window === "undefined") {
    throw new Error("บันทึกได้เฉพาะในเบราว์เซอร์")
  }
  if (!isSupabaseEnabled()) {
    saveLocalEvent(event)
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error("ไม่พบการตั้งค่า Supabase")

  const { error: eventError } = await supabase.from("events").insert({
    id: event.id,
    name: event.name,
    date: event.date,
    cleared_member_ids: event.clearedMemberIds,
    created_at: event.createdAt || new Date().toISOString(),
  })
  if (eventError) {
    throw new Error("สร้างวงใน Supabase ไม่สำเร็จ")
  }

  if (event.members.length > 0) {
    const { error: membersError } = await supabase.from("members").insert(
      event.members.map((member, index) => ({
        id: member.id,
        event_id: event.id,
        name: member.name,
        group: member.group,
        prompt_pay: member.promptPay,
        sort_order: index,
      })),
    )
    if (membersError) {
      throw new Error("บันทึกเพื่อนในวงไม่สำเร็จ")
    }
  }

  for (const bill of event.bills) {
    await insertBillToSupabase(event.id, bill, false)
  }

  rememberEventId(event.id)
  notifyChange()
}

async function insertBillToSupabase(
  eventId: string,
  bill: Bill,
  resetCleared: boolean,
): Promise<void> {
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error("ไม่พบการตั้งค่า Supabase")

  const slipUrl = await uploadSlipIfNeeded(eventId, bill.id, bill.slipDataUrl)

  const { error: billError } = await supabase.from("bills").insert({
    id: bill.id,
    event_id: eventId,
    source: bill.source,
    payer_id: bill.payerId || null,
    delivery_fee: bill.deliveryFee,
    discount: bill.discount,
    slip_data_url: slipUrl ?? null,
    created_at: bill.createdAt || new Date().toISOString(),
  })
  if (billError) {
    throw new Error("บันทึกบิลไม่สำเร็จ")
  }

  if (bill.items.length > 0) {
    const { error: itemsError } = await supabase.from("bill_items").insert(
      bill.items.map((item, index) => ({
        id: item.id,
        bill_id: bill.id,
        name: item.name,
        amount: item.amount,
        category: item.category,
        member_ids: item.memberIds,
        sort_order: index,
      })),
    )
    if (itemsError) {
      throw new Error("บันทึกรายการในบิลไม่สำเร็จ")
    }
  }

  if (resetCleared) {
    await supabase.from("events").update({ cleared_member_ids: [] }).eq("id", eventId)
  }
}

export async function addMember(
  eventId: string,
  member: Member,
  sortOrder: number,
  existingBillsToJoin: Bill[] = [],
): Promise<void> {
  const shouldJoinItem = (category: Bill["items"][number]["category"]) =>
    category !== "alcohol" || member.group === "drinker"

  if (!isSupabaseEnabled()) {
    updateLocalEvent(eventId, (event) => {
      const joinIds = new Set(existingBillsToJoin.map((bill) => bill.id))
      const nextBills =
        joinIds.size === 0
          ? event.bills
          : event.bills.map((bill) =>
              !joinIds.has(bill.id)
                ? bill
                : {
                    ...bill,
                    items: bill.items.map((item) =>
                      shouldJoinItem(item.category) && !item.memberIds.includes(member.id)
                        ? { ...item, memberIds: [...item.memberIds, member.id] }
                        : item,
                    ),
                  },
            )

      return {
        ...event,
        members: [...event.members, member],
        bills: nextBills,
        clearedMemberIds: joinIds.size > 0 ? [] : event.clearedMemberIds,
      }
    })
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error("ไม่พบการตั้งค่า Supabase")

  const { error } = await supabase.from("members").insert({
    id: member.id,
    event_id: eventId,
    name: member.name,
    group: member.group,
    prompt_pay: member.promptPay,
    sort_order: sortOrder,
  })
  if (error) {
    throw new Error("เพิ่มเพื่อนไม่สำเร็จ")
  }

  const itemUpdates: Array<{ id: string; memberIds: string[] }> = []
  for (const bill of existingBillsToJoin) {
    for (const item of bill.items) {
      if (shouldJoinItem(item.category) && !item.memberIds.includes(member.id)) {
        itemUpdates.push({ id: item.id, memberIds: [...item.memberIds, member.id] })
      }
    }
  }

  if (itemUpdates.length > 0) {
    const results = await Promise.all(
      itemUpdates.map((item) =>
        supabase.from("bill_items").update({ member_ids: item.memberIds }).eq("id", item.id),
      ),
    )
    const failed = results.find((result) => result.error)
    if (failed?.error) {
      throw new Error("เพิ่มเพื่อนเข้าบิลเดิมไม่สำเร็จ")
    }
    await supabase.from("events").update({ cleared_member_ids: [] }).eq("id", eventId)
  }

  notifyChange()
}

export async function updateMemberPromptPay(
  eventId: string,
  memberId: string,
  promptPay: string,
): Promise<void> {
  if (!isSupabaseEnabled()) {
    updateLocalEvent(eventId, (event) => ({
      ...event,
      members: event.members.map((member) =>
        member.id === memberId ? { ...member, promptPay } : member,
      ),
    }))
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error("ไม่พบการตั้งค่า Supabase")

  const { error } = await supabase
    .from("members")
    .update({ prompt_pay: promptPay })
    .eq("id", memberId)
    .eq("event_id", eventId)

  if (error) {
    throw new Error("บันทึกพร้อมเพย์ไม่สำเร็จ")
  }
  notifyChange()
}

export async function addBill(eventId: string, bill: Bill): Promise<void> {
  if (!isSupabaseEnabled()) {
    updateLocalEvent(eventId, (event) => ({
      ...event,
      bills: [bill, ...event.bills],
      clearedMemberIds: [],
    }))
    return
  }
  await insertBillToSupabase(eventId, bill, true)
  notifyChange()
}

export async function updateBill(eventId: string, bill: Bill): Promise<void> {
  if (!isSupabaseEnabled()) {
    updateLocalEvent(eventId, (event) => ({
      ...event,
      bills: event.bills.map((existing) => (existing.id === bill.id ? bill : existing)),
      clearedMemberIds: [],
    }))
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error("ไม่พบการตั้งค่า Supabase")

  const slipUrl = await uploadSlipIfNeeded(eventId, bill.id, bill.slipDataUrl)

  const { error: billError } = await supabase
    .from("bills")
    .update({
      source: bill.source,
      payer_id: bill.payerId || null,
      delivery_fee: bill.deliveryFee,
      discount: bill.discount,
      slip_data_url: slipUrl ?? null,
    })
    .eq("id", bill.id)
    .eq("event_id", eventId)
  if (billError) {
    throw new Error("แก้ไขบิลไม่สำเร็จ")
  }

  const { error: deleteItemsError } = await supabase
    .from("bill_items")
    .delete()
    .eq("bill_id", bill.id)
  if (deleteItemsError) {
    throw new Error("อัปเดตรายการในบิลไม่สำเร็จ")
  }

  if (bill.items.length > 0) {
    const { error: insertItemsError } = await supabase.from("bill_items").insert(
      bill.items.map((item, index) => ({
        id: item.id,
        bill_id: bill.id,
        name: item.name,
        amount: item.amount,
        category: item.category,
        member_ids: item.memberIds,
        sort_order: index,
      })),
    )
    if (insertItemsError) {
      throw new Error("บันทึกรายการในบิลไม่สำเร็จ")
    }
  }

  await supabase.from("events").update({ cleared_member_ids: [] }).eq("id", eventId)
  notifyChange()
}

export async function deleteBill(eventId: string, billId: string): Promise<void> {
  if (!isSupabaseEnabled()) {
    updateLocalEvent(eventId, (event) => ({
      ...event,
      bills: event.bills.filter((bill) => bill.id !== billId),
      clearedMemberIds: [],
    }))
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error("ไม่พบการตั้งค่า Supabase")

  const { error: deleteError } = await supabase
    .from("bills")
    .delete()
    .eq("id", billId)
    .eq("event_id", eventId)
  if (deleteError) {
    throw new Error("ลบบิลไม่สำเร็จ")
  }

  await supabase.from("events").update({ cleared_member_ids: [] }).eq("id", eventId)
  notifyChange()
}

export async function updateClearedMembers(
  eventId: string,
  clearedMemberIds: string[],
): Promise<void> {
  if (!isSupabaseEnabled()) {
    updateLocalEvent(eventId, (event) => ({
      ...event,
      clearedMemberIds,
    }))
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error("ไม่พบการตั้งค่า Supabase")

  const { error } = await supabase
    .from("events")
    .update({ cleared_member_ids: clearedMemberIds })
    .eq("id", eventId)

  if (error) {
    throw new Error("อัปเดตสถานะการโอนไม่สำเร็จ")
  }
  notifyChange()
}

export async function deleteEvent(eventId: string): Promise<void> {
  if (typeof window === "undefined") return
  if (!isSupabaseEnabled()) {
    const all = parseEvents(readEventsSnapshot()).filter((item) => item.id !== eventId)
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(all))
    notifyChange()
    return
  }
  const supabase = getSupabaseClient()
  if (!supabase) throw new Error("ไม่พบการตั้งค่า Supabase")

  const { error } = await supabase.from("events").delete().eq("id", eventId)
  if (error) {
    throw new Error("ลบวงไม่สำเร็จ")
  }
  forgetEventId(eventId)
  notifyChange()
}
