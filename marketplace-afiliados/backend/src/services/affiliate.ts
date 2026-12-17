export const ATTRIBUTION_DAYS = 30;
const DAY_MS = 86_400_000;

/** Converte Decimal/string/number monetário para centavos inteiros (sem float). */
export function moneyToCents(value: string | number | { toString(): string }): number {
  const text = String(value).trim();
  const match = /^(-?)(\d+)(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) throw new Error(`Valor monetário inválido: ${text}`);
  const cents = Number(match[2]) * 100 + Number((match[3] ?? "").padEnd(2, "0"));
  return match[1] ? -cents : cents;
}
export function centsToMoney(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(Math.trunc(cents));
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}
/** Comissão em centavos: rate é fração decimal (0.10 = 10%), arredonda meio para cima. */
export function commissionCents(itemTotalCents: number, rate: string | number): number {
  const rateBps = Math.round(Number(rate) * 10_000);
  if (!Number.isFinite(rateBps) || rateBps < 0 || rateBps > 10_000) throw new Error("Taxa de comissão inválida");
  return Math.floor((itemTotalCents * rateBps + 5_000) / 10_000);
}
export function isAttributionValid(clickedAt: Date, now = new Date(), days = ATTRIBUTION_DAYS): boolean {
  const age = now.getTime() - clickedAt.getTime();
  return age >= 0 && age <= days * DAY_MS;
}
export interface CartItemInput { productId: string; quantity: number }
/** Agrega itens duplicados antes de validar/baixar estoque. */
export function aggregateItems(items: CartItemInput[]): CartItemInput[] {
  const byId = new Map<string, number>();
  for (const item of items) {
    if (!Number.isInteger(item.quantity) || item.quantity <= 0) throw new Error("Quantidade inválida");
    byId.set(item.productId, (byId.get(item.productId) ?? 0) + item.quantity);
  }
  return [...byId].map(([productId, quantity]) => ({ productId, quantity }));
}
export type OrderStatus = "PENDING_PAYMENT" | "PAID" | "SHIPPED" | "DELIVERED" | "CANCELLED";
const TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ["PAID", "CANCELLED"],
  PAID: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "CANCELLED"],
  DELIVERED: [],
  CANCELLED: [],
};
export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/** Filtro de GET /api/orders: exatamente um escopo (comprador ou loja do vendedor). */
export function orderListWhere(query: { buyerId?: string; shopId?: string }) {
  if (Boolean(query.buyerId) === Boolean(query.shopId))
    throw new Error("Informe exatamente um de buyerId ou shopId");
  return query.buyerId
    ? { buyerId: query.buyerId }
    : { items: { some: { product: { shopId: query.shopId } } } };
}
