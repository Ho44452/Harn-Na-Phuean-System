import { SettleClient } from "./settle-client"

export default async function SettlePage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <SettleClient eventId={id} />
}
