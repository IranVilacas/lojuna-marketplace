// Decisão pura de idempotência do webhook de pagamento simulado/gateway:
// mesmo eventId nunca reprocessa; pedido já no status alvo também não
// credita comissão de novo (ex.: PAID repetido com outro eventId).
export type PaymentWebhookStatus = "PAID" | "CANCELLED";
export function webhookDecision(input: {
  eventAlreadySeen: boolean;
  orderStatus: string;
  targetStatus: PaymentWebhookStatus;
}): "process" | "duplicate_event" | "already_in_status" {
  if (input.eventAlreadySeen) return "duplicate_event";
  if (input.orderStatus === input.targetStatus) return "already_in_status";
  return "process";
}
export const devPixEventId = (orderId: string) => `dev-pix-${orderId}`;
