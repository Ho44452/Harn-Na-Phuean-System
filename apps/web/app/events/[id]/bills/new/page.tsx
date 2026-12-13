import { AddBillClient } from "./add-bill-client"

export default async function AddBillPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <AddBillClient eventId={id} />
}
