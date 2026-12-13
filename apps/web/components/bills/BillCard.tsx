import Link from "next/link"

import { cardClass, Money } from "@/components/chrome"
import { formatSatang } from "@/lib/money"
import { summarizeBill } from "@/lib/split-engine"
import { categoryLabel, type Bill, type Member } from "@/types/expense"

export function BillCard({
  bill,
  members,
  editHref,
  onDelete,
}: {
  bill: Bill
  members: Member[]
  editHref?: string
  onDelete?: () => void
}) {
  const payer = members.find((member) => member.id === bill.payerId)
  const summary = summarizeBill(bill)
  const preview = bill.items.slice(0, 4)
  const hiddenCount = bill.items.length - preview.length
  const extras = [
    summary.deliverySatang > 0 ? `ค่าส่ง ฿${formatSatang(summary.deliverySatang)}` : null,
    summary.discountSatang > 0 ? `ส่วนลด ฿${formatSatang(summary.discountSatang)}` : null,
  ].filter((item) => item !== null)

  return (
    <article className={`${cardClass} overflow-hidden`}>
      <div className="flex items-start justify-between gap-3 px-4 pt-4">
        <div className="min-w-0">
          <h3 className="truncate text-lg font-medium">{bill.source}</h3>
          <p className="mt-1 text-sm text-neutral-500">สำรองจ่ายโดย {payer?.name ?? "ไม่ทราบคนจ่าย"}</p>
        </div>
        <Money satang={summary.grandSatang} size="sm" />
      </div>
      {extras.length > 0 ? (
        <p className="px-4 pt-2 text-xs text-neutral-500">{extras.join(" · ")}</p>
      ) : null}
      <ul className="mt-3 divide-y divide-neutral-100 px-4 dark:divide-white/10">
        {preview.map((item) => (
          <li key={item.id} className="flex items-baseline justify-between gap-3 py-2 text-sm">
            <span className="min-w-0 truncate">
              {item.name}
              <span className="text-neutral-500">
                {" "}
                · {categoryLabel[item.category]} · {item.memberIds.length} คน
              </span>
            </span>
            <span className="shrink-0 tabular-nums">฿{formatSatang(Math.round(item.amount * 100))}</span>
          </li>
        ))}
        {hiddenCount > 0 ? (
          <li className="py-2 text-sm text-neutral-500">อีก {hiddenCount} รายการ</li>
        ) : null}
      </ul>
      {bill.slipDataUrl ? (
        <div className="mt-2 border-t border-neutral-100 p-4 dark:border-white/10">
          {/* User-captured receipt; dimensions are unknown and the file is a local data URL. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={bill.slipDataUrl}
            alt={`สลิป ${bill.source}`}
            className="max-h-56 w-full rounded-lg bg-neutral-100 object-contain dark:bg-white/5"
          />
        </div>
      ) : null}
      {editHref || onDelete ? (
        <div className="flex items-center justify-between gap-3 border-t border-neutral-100 px-4 py-2 dark:border-white/10">
          {editHref ? (
            <Link
              href={editHref}
              className="inline-flex h-10 items-center text-xs font-medium text-neutral-700 underline-offset-4 hover:text-neutral-950 hover:underline dark:text-neutral-200 dark:hover:text-white"
            >
              แก้ไขคนหาร / รายการ
            </Link>
          ) : (
            <span />
          )}
          {onDelete ? (
            <button
              type="button"
              onClick={onDelete}
              className="h-10 text-xs text-neutral-500 underline-offset-4 hover:text-neutral-950 hover:underline dark:hover:text-white"
            >
              ลบบิลนี้
            </button>
          ) : null}
        </div>
      ) : (
        <div className="h-4" />
      )}
    </article>
  )
}
