import { cn } from "@workspace/ui/lib/utils"
import { fieldClass } from "@/components/chrome"
import { sanitizeAmount } from "@/lib/money"
import {
  categoryLabel,
  groupLabel,
  type BillItemDraft,
  type ItemCategory,
  type Member,
} from "@/types/expense"

const categories: ItemCategory[] = ["food", "alcohol", "other"]

export function ItemSplitRow({
  index,
  item,
  members,
  canRemove,
  onChange,
  onRemove,
}: {
  index: number
  item: BillItemDraft
  members: Member[]
  canRemove: boolean
  onChange: (patch: Partial<Omit<BillItemDraft, "id">>) => void
  onRemove: () => void
}) {
  const drinkers = members.filter((member) => member.group === "drinker")
  const groupName = `category-${item.id}`

  function toggle(memberId: string) {
    const memberIds = item.memberIds.includes(memberId)
      ? item.memberIds.filter((id) => id !== memberId)
      : [...item.memberIds, memberId]
    onChange({ memberIds })
  }

  function selectGroup(nextIds: string[]) {
    onChange({ memberIds: nextIds })
  }

  return (
    <fieldset className="rounded-2xl border border-neutral-200 p-3 dark:border-white/15">
      <legend className="px-1 text-sm font-medium">รายการ {index + 1}</legend>
      <div className="mt-1 grid gap-3">
        <label className="grid gap-2">
          <span className="text-sm">ชื่อรายการ</span>
          <input
            value={item.name}
            maxLength={60}
            placeholder="เช่น เบียร์, ข้าวผัด"
            className={fieldClass}
            onChange={(event) => onChange({ name: event.target.value })}
          />
        </label>
        <label className="grid gap-2">
          <span className="text-sm">ราคา</span>
          <input
            inputMode="decimal"
            value={item.amount}
            placeholder="0.00"
            className={fieldClass}
            onChange={(event) => onChange({ amount: sanitizeAmount(event.target.value) })}
          />
        </label>
        <div role="radiogroup" aria-label="หมวดรายการ" className="grid grid-cols-3 gap-1 rounded-lg bg-neutral-100 p-1 dark:bg-white/10">
          {categories.map((category) => (
            <label
              key={category}
              className="relative flex h-10 cursor-pointer items-center justify-center rounded-md text-sm text-neutral-700 has-[:checked]:bg-neutral-950 has-[:checked]:font-medium has-[:checked]:text-white has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-neutral-950 dark:text-neutral-200 dark:has-[:checked]:bg-white dark:has-[:checked]:text-neutral-950 dark:has-[:focus-visible]:outline-white"
            >
              <input
                type="radio"
                name={groupName}
                value={category}
                checked={item.category === category}
                className="sr-only"
                onChange={() => onChange({ category })}
              />
              {categoryLabel[category]}
            </label>
          ))}
        </div>
        {item.category === "alcohol" ? (
          <p className="text-sm text-neutral-600 dark:text-neutral-300">
            {drinkers.length === 0
              ? "วงนี้ยังไม่มีสายดื่ม เลือกคนหารเองได้"
              : "ติ๊กสายดื่มให้แล้ว ปรับคนหารได้ตามจริง"}
          </p>
        ) : null}
        <div role="group" aria-label="เลือกกลุ่มด่วน" className="flex flex-wrap gap-2">
          <QuickButton onClick={() => selectGroup(drinkers.map((member) => member.id))}>สายดื่ม</QuickButton>
          <QuickButton
            onClick={() =>
              selectGroup(members.filter((member) => member.group === "sober").map((member) => member.id))
            }
          >
            ไม่ดื่ม
          </QuickButton>
          <QuickButton onClick={() => selectGroup(members.map((member) => member.id))}>ทุกคน</QuickButton>
          <QuickButton onClick={() => selectGroup([])}>ล้าง</QuickButton>
        </div>
        <div className="flex flex-wrap gap-2">
          {members.map((member) => {
            const selected = item.memberIds.includes(member.id)
            return (
              <button
                key={member.id}
                type="button"
                aria-pressed={selected}
                onClick={() => toggle(member.id)}
                className={cn(
                  "inline-flex h-11 items-center gap-2 rounded-full border px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white",
                  selected
                    ? "border-neutral-950 bg-neutral-950 text-white dark:border-white dark:bg-white dark:text-neutral-950"
                    : "border-neutral-300 bg-white text-neutral-950 dark:border-white/20 dark:bg-transparent dark:text-white",
                )}
              >
                {member.group === "drinker" ? (
                  <span
                    aria-hidden
                    className={cn(
                      "size-1.5 rounded-full bg-[linear-gradient(145deg,#fff,#9aa0a6)]",
                      selected ? "ring-1 ring-white dark:ring-neutral-950" : "ring-1 ring-neutral-950 dark:ring-white",
                    )}
                  />
                ) : null}
                {member.name}
                <span className={cn("text-xs", selected ? "text-white/70 dark:text-neutral-500" : "text-neutral-500")}>
                  {groupLabel[member.group]}
                </span>
              </button>
            )
          })}
        </div>
        <p className="text-xs text-neutral-500">
          {item.memberIds.length > 0 ? `หาร ${item.memberIds.length} คน` : "ยังไม่เลือกคนหาร"}
        </p>
        {canRemove ? (
          <button
            type="button"
            onClick={onRemove}
            className="h-11 self-start rounded-md px-1 text-sm text-neutral-600 underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:text-neutral-300 dark:focus-visible:outline-white"
          >
            ลบรายการนี้
          </button>
        ) : null}
      </div>
    </fieldset>
  )
}

function QuickButton({ children, onClick }: { children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="h-10 rounded-full border border-neutral-300 px-3 text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:border-white/20 dark:focus-visible:outline-white"
    >
      {children}
    </button>
  )
}
