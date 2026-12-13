import { EditBillClient } from "./edit-bill-client"

export default async function EditBillPage({
  params,
}: {
  params: Promise<{ id: string; billId: string }>
}) {
  const { id, billId } = await params
  return <EditBillClient eventId={id} billId={billId} />
}
