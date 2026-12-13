import { cn } from "@workspace/ui/lib/utils"
import { groupLabel, type DrinkGroup, type Member } from "@/types/expense"

const filters = [
  { id: "all", label: "ทั้งหมด" },
  { id: "drinker", label: "สายดื่ม" },
  { id: "sober", label: "ไม่ดื่ม" },
] as const

export function MemberChips({
  members,
  group,
  onGroup,
}: {
  members: Member[]
  group: DrinkGroup | "all"
  onGroup: (group: DrinkGroup | "all") => void
}) {
  const visible = members.filter((member) => group === "all" || member.group === group)

  return (
    <section>
      <div className="flex items-end justify-between gap-3">
        <h2 className="text-sm font-medium">เพื่อนในวง</h2>
        <p className="text-xs text-neutral-500">{visible.length} คน</p>
      </div>
      <div role="group" aria-label="เลือกกลุ่มด่วน" className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-neutral-100 p-1 dark:bg-white/10">
        {filters.map((filter) => {
          const selected = group === filter.id
          return (
            <button
              key={filter.id}
              type="button"
              aria-pressed={selected}
              onClick={() => onGroup(filter.id)}
              className={cn(
                "h-10 rounded-md text-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-950 dark:focus-visible:outline-white",
                selected
                  ? "bg-neutral-950 font-medium text-white dark:bg-white dark:text-neutral-950"
                  : "text-neutral-600 dark:text-neutral-300",
              )}
            >
              {filter.label}
            </button>
          )
        })}
      </div>
      <ul className="mt-3 flex gap-2 overflow-x-auto pb-1">
        {visible.map((member) => (
          <li key={member.id} className="shrink-0">
            <span className="inline-flex h-11 items-center gap-2 rounded-full border border-neutral-300 px-3 text-sm dark:border-white/20">
              {member.group === "drinker" ? (
                <span
                  aria-hidden
                  className="size-1.5 rounded-full bg-[linear-gradient(145deg,#fff,#9aa0a6)] ring-1 ring-neutral-950 dark:ring-white"
                />
              ) : (
                <span aria-hidden className="size-1.5 rounded-full border border-neutral-400" />
              )}
              {member.name}
              <span className="text-xs text-neutral-500">{groupLabel[member.group]}</span>
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-neutral-500">
        กลุ่มนี้ใช้กดเลือกคนหารในบิลได้ทันที เมนูแอลกอฮอล์จะติ๊กสายดื่มให้เอง
      </p>
    </section>
  )
}
