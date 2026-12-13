"use client"

import { useEffect, useRef, useState } from "react"
import QRCode from "qrcode"

import { buildPromptPayPayload, type PromptPayTarget } from "@/lib/promptpay"

export function PromptPayQr({
  target,
  amountSatang,
  recipientName,
}: {
  target: PromptPayTarget
  amountSatang: number
  recipientName: string
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    let active = true
    const payload = buildPromptPayPayload(target, amountSatang)

    QRCode.toCanvas(canvas, payload, {
      width: 200,
      margin: 2,
      color: {
        dark: "#0a0a0a",
        light: "#ffffff",
      },
    })
      .then(() => {
        if (active) setFailed(false)
      })
      .catch(() => {
        if (active) setFailed(true)
      })

    return () => {
      active = false
    }
  }, [target, amountSatang])

  if (failed) {
    return (
      <p className="rounded-lg border border-neutral-200 px-3 py-2 text-xs text-neutral-500 dark:border-white/15">
        สร้าง QR พร้อมเพย์ไม่สำเร็จ
      </p>
    )
  }

  return (
    <div className="flex flex-col items-center rounded-xl border border-neutral-200 bg-white p-4 text-neutral-950">
      <p className="text-[11px] font-medium tracking-wider text-neutral-500 uppercase">PromptPay QR</p>
      <canvas
        ref={canvasRef}
        aria-label={`คิวอาร์โค้ดพร้อมเพย์สำหรับโอนให้ ${recipientName}`}
        className="mt-2 h-[200px] w-[200px]"
      />
      <p className="mt-2 text-xs font-medium text-neutral-700">{target.display}</p>
    </div>
  )
}
