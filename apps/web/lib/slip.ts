export async function readSlip(file: File) {
  if (!file.type.startsWith("image/")) {
    throw new Error("ใช้ไฟล์รูปภาพเท่านั้น")
  }
  if (file.size > 12_000_000) {
    throw new Error("รูปใหญ่เกินไป ลองรูปที่เล็กลง")
  }

  try {
    const bitmap = await createImageBitmap(file)
    const maxEdge = 1280
    const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext("2d")
    if (!context) throw new Error("เปิดรูปไม่สำเร็จ")
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    return canvas.toDataURL("image/jpeg", 0.72)
  } catch {
    throw new Error("เปิดรูปไม่สำเร็จ ลองใช้ไฟล์ JPG หรือ PNG")
  }
}
