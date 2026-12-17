import { useCallback, useEffect, useState } from "react";
import { CreditCard, QrCode, FileText, PackageCheck, ShoppingBag, Tag } from "lucide-react";
import { api, brl, getToken, type Order, type OrderStatus, type PaymentMethod, type Product } from "../api";

export interface CartItem { product: Product; quantity: number }
export type { PaymentMethod };

interface Props {
  cart: CartItem[];
  onClearCart: () => void;
  onRequireAuth: () => void;
  onSetQty: (id: string, quantity: number) => void;
  onOrdered?: () => void;
  affiliateCode?: string | null;
}

const STATUS_BADGE: Record<OrderStatus, { label: string; style: string }> = {
  PENDING_PAYMENT: { label: "Aguardando Pagamento", style: "bg-yellow-100 text-yellow-800" },
  PAID: { label: "Pago", style: "bg-green-100 text-green-800" },
  SHIPPED: { label: "Enviado", style: "bg-blue-100 text-blue-800" },
  DELIVERED: { label: "Entregue", style: "bg-emerald-100 text-emerald-800" },
  CANCELLED: { label: "Cancelado", style: "bg-red-100 text-red-800" },
};
const PAYMENT_LABEL: Record<PaymentMethod, string> = { PIX: "Pix", CARD: "Cartão", BOLETO: "Boleto" };
export const SHIPPING_FEE = 14.9; // mesmo frete fixo do backend (comissão só nos itens)

// Componente enviado por Iran, adaptado à API real: JWT via api(),
// GET /orders?scope=buyer (pedidos do token), POST /orders com
// paymentMethod/cep/addressNote e affiliateCode da janela de 30 dias.
export default function BuyerCheckoutAndOrders({
  cart, onClearCart, onRequireAuth, onSetQty, onOrdered, affiliateCode,
}: Props) {
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("PIX");
  const [cep, setCep] = useState("");
  const [addressNote, setAddressNote] = useState("");
  const [orders, setOrders] = useState<Order[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [feedback, setFeedback] = useState<{ type: "ok" | "err"; text: string } | null>(null);

  const [simulating, setSimulating] = useState<string | null>(null);
  const fetchOrders = useCallback(async () => {
    if (!getToken()) { setOrders([]); return; }
    setLoadingOrders(true);
    try { setOrders(await api<Order[]>("/orders?scope=buyer")); }
    catch (e) { setFeedback({ type: "err", text: (e as Error).message }); }
    finally { setLoadingOrders(false); }
  }, []);
  useEffect(() => { void fetchOrders(); }, [fetchOrders]);
  async function simulatePix(order: Order) {
    setSimulating(order.id); setFeedback(null);
    try {
      const r = await api<{ duplicate: boolean; order: Order }>(
        `/orders/${order.id}/simulate-pix-payment`, { method: "POST", body: "{}" });
      setFeedback({ type: "ok", text: r.duplicate
        ? `Pix do pedido #${order.id.slice(0, 8)} já estava confirmado (webhook idempotente, sem duplicar comissão).`
        : `Pix simulado confirmado para o pedido #${order.id.slice(0, 8)} — comissão do afiliado aprovada.` });
      await fetchOrders(); onOrdered?.();
    } catch (e) { setFeedback({ type: "err", text: (e as Error).message }); }
    finally { setSimulating(null); }
  }

  const subtotal = cart.reduce((sum, i) => sum + Number(i.product.price) * i.quantity, 0);
  const shippingFee = cart.length > 0 ? SHIPPING_FEE : 0;
  const total = subtotal + shippingFee;

  async function handleCheckout(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);
    if (!getToken()) { onRequireAuth(); return; }
    if (cart.length === 0) { setFeedback({ type: "err", text: "Seu carrinho está vazio." }); return; }
    setSubmitting(true);
    try {
      const data = await api<Order>("/orders", {
        method: "POST",
        body: JSON.stringify({
          items: cart.map((i) => ({ productId: i.product.id, quantity: i.quantity })),
          affiliateCode: affiliateCode ?? undefined,
          paymentMethod,
          cep: cep.trim() || undefined,
          addressNote: addressNote.trim() || undefined,
        }),
      });
      onClearCart(); setCep(""); setAddressNote("");
      setFeedback({ type: "ok",
        text: `Pedido #${data.id.slice(0, 8)} criado via ${PAYMENT_LABEL[paymentMethod]} (pagamento simulado). Total ${brl(data.totalAmount)}.` });
      onOrdered?.();
      await fetchOrders();
    } catch (err) {
      const message = (err as Error).message;
      if (/token|autentica/i.test(message)) onRequireAuth();
      setFeedback({ type: "err", text: message });
    } finally { setSubmitting(false); }
  }

  const input = "w-full border rounded-sm px-3 py-2 text-sm outline-none focus:border-orange-500";
  const label = "block text-xs font-semibold text-gray-600 mb-1";
  const payBtn = (m: PaymentMethod) =>
    `flex items-center justify-center gap-2 py-2.5 px-3 rounded-sm border text-xs font-bold ${
      paymentMethod === m ? "border-orange-600 bg-orange-50 text-orange-700"
        : "border-gray-200 text-gray-600 hover:bg-gray-50"}`;

  return (
    <div className="space-y-8">
      {feedback && (
        <div className={`px-4 py-3 rounded-sm text-sm font-medium border ${
          feedback.type === "ok" ? "bg-green-50 border-green-300 text-green-900"
            : "bg-red-50 border-red-300 text-red-800"}`}>{feedback.text}</div>
      )}

      <section className="bg-white p-6 rounded-sm shadow grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-2 text-xl font-bold text-gray-800">
            <ShoppingBag className="w-6 h-6 text-orange-600" /> Checkout do Pedido
          </div>
          {cart.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">
              Nenhum item no carrinho. Adicione produtos na vitrine para finalizar uma compra.
            </p>
          ) : (
            <div className="divide-y border rounded-sm px-4">
              {cart.map((item) => (
                <div key={item.product.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium text-sm text-gray-800 truncate">{item.product.title}</p>
                    <p className="text-xs text-gray-500">{brl(item.product.price)} un. · {item.product.shop.name}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button type="button" className="border rounded px-2"
                      onClick={() => onSetQty(item.product.id, item.quantity - 1)}>−</button>
                    <span>{item.quantity}</span>
                    <button type="button" className="border rounded px-2"
                      onClick={() => onSetQty(item.product.id, Math.min(item.quantity + 1, item.product.stock))}>+</button>
                  </div>
                  <span className="font-bold text-sm text-orange-600 shrink-0">
                    {brl(Number(item.product.price) * item.quantity)}
                  </span>
                </div>
              ))}
            </div>
          )}

          <form id="checkout-form" onSubmit={handleCheckout} className="space-y-4 pt-2">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className={label}>CEP de Entrega</label>
                <input type="text" value={cep} onChange={(e) => setCep(e.target.value)}
                  placeholder="00000-000" className={input} />
              </div>
              <div>
                <label className={label}>Complemento / Referência</label>
                <input type="text" value={addressNote} onChange={(e) => setAddressNote(e.target.value)}
                  placeholder="Apto, bloco, ponto de referência..." className={input} />
              </div>
            </div>
            <div>
              <span className="block text-xs font-semibold text-gray-600 mb-2">Forma de Pagamento</span>
              <div className="grid grid-cols-3 gap-3">
                <button type="button" onClick={() => setPaymentMethod("PIX")} className={payBtn("PIX")}>
                  <QrCode className="w-4 h-4" /> Pix
                </button>
                <button type="button" onClick={() => setPaymentMethod("CARD")} className={payBtn("CARD")}>
                  <CreditCard className="w-4 h-4" /> Cartão
                </button>
                <button type="button" onClick={() => setPaymentMethod("BOLETO")} className={payBtn("BOLETO")}>
                  <FileText className="w-4 h-4" /> Boleto
                </button>
              </div>
              <p className="text-[11px] text-gray-500 mt-1">Pagamento simulado no MVP — pronto para webhook de gateway.</p>
            </div>
          </form>
        </div>

        <div className="bg-orange-50/50 border border-orange-200 rounded-sm p-4 flex flex-col justify-between">
          <div className="space-y-3 text-sm">
            <h3 className="font-bold text-gray-800 text-base">Resumo do Pedido</h3>
            {affiliateCode && (
              <div className="flex items-center gap-1.5 text-xs bg-white border border-orange-200 text-orange-800 px-2.5 py-1.5 rounded-sm">
                <Tag className="w-3.5 h-3.5 shrink-0" />
                <span>Afiliado aplicado: <strong>{affiliateCode}</strong></span>
              </div>
            )}
            <div className="flex justify-between text-gray-600"><span>Subtotal</span><span>{brl(subtotal)}</span></div>
            <div className="flex justify-between text-gray-600"><span>Frete estimado</span><span>{brl(shippingFee)}</span></div>
            <div className="border-t pt-3 flex justify-between font-bold text-base text-gray-900">
              <span>Total</span><span className="text-orange-600">{brl(total)}</span>
            </div>
          </div>
          <button type="submit" form="checkout-form" disabled={submitting || cart.length === 0}
            className="w-full mt-6 bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-bold py-3 rounded-sm text-sm transition">
            {submitting ? "Finalizando..." : "Confirmar Pedido"}
          </button>
        </div>
      </section>

      <section className="bg-white p-6 rounded-sm shadow">
        <div className="flex items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2 text-xl font-bold text-gray-800">
            <PackageCheck className="w-6 h-6 text-orange-600" /> Meus Pedidos
          </div>
          <button type="button" onClick={() => void fetchOrders()}
            className="text-xs font-semibold text-orange-600 hover:underline">Atualizar lista</button>
        </div>
        {!getToken() ? (
          <p className="text-sm text-gray-500">
            Entre na sua conta para ver seus pedidos.{" "}
            <button type="button" onClick={onRequireAuth} className="text-orange-600 font-semibold hover:underline">Entrar</button>
          </p>
        ) : loadingOrders ? (
          <p className="text-sm text-gray-500">Carregando pedidos...</p>
        ) : orders.length === 0 ? (
          <p className="text-sm text-gray-500">Nenhum pedido encontrado para esta conta.</p>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => {
              const badge = STATUS_BADGE[order.status] ?? { label: order.status, style: "bg-gray-100 text-gray-800" };
              return (
                <div key={order.id} className="border rounded-sm p-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-gray-800">#{order.id.slice(0, 8)}</span>
                      <span className={`text-[11px] font-bold px-2 py-0.5 rounded-sm ${badge.style}`}>{badge.label}</span>
                      {order.paymentMethod && (
                        <span className="text-[11px] text-gray-500">{PAYMENT_LABEL[order.paymentMethod]}</span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 mt-1">
                      {new Date(order.createdAt).toLocaleString("pt-BR")}
                      {order.items?.length
                        ? ` • ${order.items.map((i) => `${i.quantity}× ${i.product.title}`).join(", ")}` : ""}
                    </p>
                  </div>
                  <div className="text-right">
                    <span className="text-xs text-gray-500 block">Total</span>
                    <span className="font-bold text-orange-600 text-base">{brl(order.totalAmount)}</span>
                    {order.status === "PENDING_PAYMENT" && (order.paymentMethod ?? "PIX") === "PIX" && (
                      <button type="button" disabled={simulating === order.id}
                        onClick={() => void simulatePix(order)}
                        className="mt-2 block ml-auto bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-xs font-bold px-3 py-1.5 rounded-sm">
                        {simulating === order.id ? "Simulando..." : "Simular Pix pago (dev)"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
