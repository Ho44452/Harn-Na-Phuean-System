export type PromptPayTarget = {
  kind: "phone" | "national-id"
  digits: string
  display: string
  account: string
  tag: "01" | "02"
}

export function parsePromptPay(input: string): PromptPayTarget | null {
  const digits = input.replace(/\D/g, "")

  if (/^66\d{9}$/.test(digits)) {
    return parsePromptPay(`0${digits.slice(2)}`)
  }

  if (/^0\d{9}$/.test(digits)) {
    return {
      kind: "phone",
      digits,
      display: `${digits.slice(0, 3)}-${digits.slice(3, 6)}-${digits.slice(6)}`,
      account: `0066${digits.slice(1)}`,
      tag: "01",
    }
  }

  if (/^\d{13}$/.test(digits)) {
    return {
      kind: "national-id",
      digits,
      display: `${digits.slice(0, 1)}-${digits.slice(1, 5)}-${digits.slice(5, 10)}-${digits.slice(10, 12)}-${digits.slice(12)}`,
      account: digits,
      tag: "02",
    }
  }

  return null
}

function field(id: string, value: string) {
  return `${id}${value.length.toString().padStart(2, "0")}${value}`
}

function crc16(value: string) {
  let crc = 0xffff
  for (let index = 0; index < value.length; index += 1) {
    crc ^= value.charCodeAt(index) << 8
    for (let bit = 0; bit < 8; bit += 1) {
      if (crc & 0x8000) crc = (crc << 1) ^ 0x1021
      else crc <<= 1
      crc &= 0xffff
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0")
}

export function formatPromptPayAmount(amountSatang: number) {
  const abs = Math.abs(amountSatang)
  return `${Math.floor(abs / 100)}.${(abs % 100).toString().padStart(2, "0")}`
}

/** EMV PromptPay payload. Tag order matches the payload Thai banking apps already scan. */
export function buildPromptPayPayload(target: PromptPayTarget, amountSatang: number) {
  const merchant = field("00", "A000000677010111") + field(target.tag, target.account)
  const body = [
    field("00", "01"),
    field("01", "12"),
    field("29", merchant),
    field("53", "764"),
    field("58", "TH"),
    field("54", formatPromptPayAmount(amountSatang)),
  ].join("")
  const withCrc = `${body}6304`
  return withCrc + crc16(withCrc)
}
