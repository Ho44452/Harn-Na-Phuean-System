export type DrinkGroup = "drinker" | "sober"

export type ItemCategory = "food" | "alcohol" | "other"

export type Member = {
  id: string
  name: string
  group: DrinkGroup
  promptPay: string
}

export type BillItem = {
  id: string
  name: string
  amount: number
  category: ItemCategory
  memberIds: string[]
}

export type BillItemDraft = {
  id: string
  name: string
  amount: string
  category: ItemCategory
  memberIds: string[]
}

export type Bill = {
  id: string
  source: string
  payerId: string
  deliveryFee: number
  discount: number
  slipDataUrl?: string
  items: BillItem[]
  createdAt: string
}

/** A hangout circle. Named ExpenseEvent so it does not clash with the DOM Event. */
export type ExpenseEvent = {
  id: string
  name: string
  date: string
  members: Member[]
  bills: Bill[]
  clearedMemberIds: string[]
  createdAt: string
}

export const groupLabel: Record<DrinkGroup, string> = {
  drinker: "สายดื่ม",
  sober: "ไม่ดื่ม",
}

export const categoryLabel: Record<ItemCategory, string> = {
  food: "อาหาร",
  alcohol: "แอลกอฮอล์",
  other: "อื่นๆ",
}
