import type { Bill, ExpenseEvent } from "../types/expense"
import { toSatang } from "./money"

export type LedgerRow = {
  memberId: string
  paidSatang: number
  owedSatang: number
  netSatang: number
}

export type Transfer = {
  fromId: string
  toId: string
  amountSatang: number
}

export type Settlement = {
  itemSatang: number
  deliverySatang: number
  discountSatang: number
  grandSatang: number
  ledgers: LedgerRow[]
  transfers: Transfer[]
}

function unique(ids: string[]) {
  return [...new Set(ids.filter((id) => id !== ""))]
}

function allocate(total: number, weights: { id: string; weight: number }[]) {
  const shares = new Map<string, number>()
  for (const row of weights) shares.set(row.id, 0)
  const active = weights.filter((row) => row.weight > 0 && row.id !== "")
  if (total <= 0 || active.length === 0) return shares

  const sum = active.reduce((totalWeight, row) => totalWeight + row.weight, 0)
  const rows = active.map((row) => ({
    id: row.id,
    weight: row.weight,
    share: Math.floor((total * row.weight) / sum),
  }))
  let used = rows.reduce((totalShare, row) => totalShare + row.share, 0)
  const order = [...rows].sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id))
  let index = 0

  while (used < total && order.length > 0) {
    const row = order[index % order.length]
    if (!row) break
    row.share += 1
    used += 1
    index += 1
  }

  for (const row of rows) shares.set(row.id, row.share)
  return shares
}

function addMap(target: Map<string, number>, id: string, amount: number) {
  if (!id || amount === 0) return
  target.set(id, (target.get(id) ?? 0) + amount)
}

export function summarizeBill(bill: Bill) {
  const itemSatang = bill.items.reduce((sum, item) => sum + toSatang(item.amount), 0)
  const deliverySatang = toSatang(bill.deliveryFee)
  const discountSatang = Math.min(toSatang(bill.discount), itemSatang)
  return {
    itemSatang,
    deliverySatang,
    discountSatang,
    grandSatang: itemSatang + deliverySatang - discountSatang,
  }
}

function applyBill(bill: Bill, paid: Map<string, number>, owed: Map<string, number>) {
  const summary = summarizeBill(bill)
  const weights = new Map<string, number>()
  const participants = new Set<string>()

  for (const item of bill.items) {
    const selected = unique(item.memberIds)
    const recipients = selected.length > 0 ? selected : bill.payerId ? [bill.payerId] : []
    for (const id of recipients) participants.add(id)
    const shares = allocate(
      toSatang(item.amount),
      recipients.map((id) => ({ id, weight: 1 })),
    )
    for (const [id, share] of shares) {
      addMap(owed, id, share)
      addMap(weights, id, share)
    }
  }

  const weighted = [...weights.entries()]
    .filter(([, weight]) => weight > 0)
    .map(([id, weight]) => ({ id, weight }))
  const feeBase =
    weighted.length > 0 ? weighted : [...participants].map((id) => ({ id, weight: 1 }))
  const feeWeights =
    feeBase.length > 0 ? feeBase : bill.payerId ? [{ id: bill.payerId, weight: 1 }] : []

  for (const [id, share] of allocate(summary.deliverySatang, feeWeights)) addMap(owed, id, share)
  for (const [id, share] of allocate(summary.discountSatang, feeWeights)) addMap(owed, id, -share)
  addMap(paid, bill.payerId, summary.grandSatang)
  return summary
}

function buildTransfers(ledgers: LedgerRow[]): Transfer[] {
  const debtors = ledgers
    .filter((row) => row.netSatang < 0)
    .map((row) => ({ id: row.memberId, left: -row.netSatang }))
  const creditors = ledgers
    .filter((row) => row.netSatang > 0)
    .map((row) => ({ id: row.memberId, left: row.netSatang }))
  debtors.sort((a, b) => b.left - a.left || a.id.localeCompare(b.id))
  creditors.sort((a, b) => b.left - a.left || a.id.localeCompare(b.id))

  const transfers: Transfer[] = []
  let debtorIndex = 0
  let creditorIndex = 0

  while (debtorIndex < debtors.length && creditorIndex < creditors.length) {
    const debtor = debtors[debtorIndex]
    const creditor = creditors[creditorIndex]
    if (!debtor || !creditor) break
    const amount = Math.min(debtor.left, creditor.left)
    if (amount > 0) {
      transfers.push({ fromId: debtor.id, toId: creditor.id, amountSatang: amount })
    }
    debtor.left -= amount
    creditor.left -= amount
    if (debtor.left === 0) debtorIndex += 1
    if (creditor.left === 0) creditorIndex += 1
  }

  return transfers
}

export function settleEvent(event: ExpenseEvent): Settlement {
  const paid = new Map<string, number>()
  const owed = new Map<string, number>()
  let itemSatang = 0
  let deliverySatang = 0
  let discountSatang = 0
  let grandSatang = 0

  for (const bill of event.bills) {
    const summary = applyBill(bill, paid, owed)
    itemSatang += summary.itemSatang
    deliverySatang += summary.deliverySatang
    discountSatang += summary.discountSatang
    grandSatang += summary.grandSatang
  }

  const ids = new Set<string>(event.members.map((member) => member.id))
  for (const id of paid.keys()) ids.add(id)
  for (const id of owed.keys()) ids.add(id)
  ids.delete("")

  const memberOrder = new Map(event.members.map((member, index) => [member.id, index]))
  const ledgers = [...ids]
    .map((memberId) => {
      const paidSatang = paid.get(memberId) ?? 0
      const owedSatang = owed.get(memberId) ?? 0
      return { memberId, paidSatang, owedSatang, netSatang: paidSatang - owedSatang }
    })
    .sort((a, b) => (memberOrder.get(a.memberId) ?? 999) - (memberOrder.get(b.memberId) ?? 999))

  return {
    itemSatang,
    deliverySatang,
    discountSatang,
    grandSatang,
    ledgers,
    transfers: buildTransfers(ledgers),
  }
}

export function circleStatus(event: ExpenseEvent) {
  if (event.bills.length === 0) return { key: "empty" as const, label: "ยังไม่มีบิล" }
  const { ledgers } = settleEvent(event)
  const pending = ledgers.some(
    (row) => row.netSatang !== 0 && !event.clearedMemberIds.includes(row.memberId),
  )
  if (!pending) return { key: "cleared" as const, label: "เคลียร์แล้ว" }
  return { key: "open" as const, label: "กำลังหาร" }
}
