import { useCallback, useEffect, useState } from "react";
import { ClipboardList, Flame, PackagePlus, Percent } from "lucide-react";
import { api, brl, DEMO, type Order, type OrderStatus, type Product } from "../api";

// Componente enviado por Iran, adaptado à API real: IDs do seed demo (DEMO),
// header x-user-id exigido pelo POST /products, valores monetários como string
// (Decimal do Prisma) e pedidos da loja via GET /orders?shopId=.
const ORDER_STATUSES: OrderStatus[] = ["PENDING_PAYMENT", "PAID", "SHIPPED", "DELIVERED", "CANCELLED"];
// Mesmas transições válidas do backend: PAID aprova/credita a comissão do
// afiliado; CANCELLED restaura estoque e estorna a comissão.
const NEXT: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ["PAID", "CANCELLED"], PAID: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["DELIVERED", "CANCELLED"], DELIVERED: [], CANCELLED: [],
};
const STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Aguardando pagamento", PAID: "Pago", SHIPPED: "Enviado",
  DELIVERED: "Entregue", CANCELLED: "Cancelado",
};

export default function SellerDashboard({ onCreated }: { onCreated: () => void }) {
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [metrics, setMetrics] = useState<{ unitsSold: number; revenue: string; products: number } | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [title, setTitle] = useState(""); const [description, setDescription] = useState("");
  const [price, setPrice] = useState(""); const [originalPrice, setOriginalPrice] = useState("");
  const [stock, setStock] = useState("10"); const [commissionPercent, setCommissionPercent] = useState("10");
  const [isFlashSale, setIsFlashSale] = useState(false); const [imageUrl, setImageUrl] = useState("");

  const load = useCallback(async () => {
    const [all, shopOrders, shopMetrics] = await Promise.allSettled([
      api<Product[]>("/products"), api<Order[]>(`/orders?shopId=${DEMO.shopId}`),
      api<typeof metrics>(`/shops/${DEMO.shopId}/metrics`),
    ]);
    if (all.status === "fulfilled") setProducts(all.value.filter((p) => p.shop.id === DEMO.shopId));
    if (shopOrders.status === "fulfilled") setOrders(shopOrders.value);
    if (shopMetrics.status === "fulfilled") setMetrics(shopMetrics.value);
    const failed = [all, shopOrders].find((r) => r.status === "rejected") as PromiseRejectedResult | undefined;
    if (failed) setFeedback(`API indisponível: ${(failed.reason as Error).message}`);
  }, []);
  useEffect(() => { void load(); }, [load]);

  async function handleCreateProduct(e: React.FormEvent) {
    e.preventDefault(); setFeedback(null);
    const parsedPrice = Number(price);
    if (!title.trim() || Number.isNaN(parsedPrice) || parsedPrice <= 0) {
      setFeedback("Preencha o título e um preço válido maior que zero."); return;
    }
    setLoading(true);
    try {
      await api("/products", { method: "POST", headers: { "x-user-id": DEMO.sellerId },
        body: JSON.stringify({ shopId: DEMO.shopId, title: title.trim(),
          description: description.trim() || "Produto cadastrado no Seller Center",
          price: parsedPrice, originalPrice: originalPrice ? Number(originalPrice) : undefined,
          stock: Number(stock) || 0,
          commissionRate: Math.min(80, Math.max(0, Number(commissionPercent) || 0)) / 100,
          isFlashSale, imageUrl: imageUrl.trim() || undefined }) });
      setTitle(""); setDescription(""); setPrice(""); setOriginalPrice("");
      setStock("10"); setCommissionPercent("10"); setIsFlashSale(false); setImageUrl("");
      setFeedback("Produto cadastrado com sucesso!"); onCreated(); await load();
    } catch (err) { setFeedback(`Erro: ${(err as Error).message}`); }
    finally { setLoading(false); }
  }

  async function handleStatusChange(orderId: string, newStatus: OrderStatus) {
    setFeedback(null);
    try {
      const updated = await api<Order>(`/orders/${orderId}/status`, {
        method: "PATCH", body: JSON.stringify({ status: newStatus }) });
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: updated.status } : o)));
      setFeedback(`Pedido #${orderId.slice(0, 8)} atualizado para ${STATUS_LABEL[newStatus]}.` +
        (newStatus === "PAID" ? " Comissão do afiliado aprovada e creditada." : "") +
        (newStatus === "CANCELLED" ? " Estoque restaurado e comissão estornada." : ""));
      onCreated(); void load();
    } catch (err) { setFeedback(`Erro: ${(err as Error).message}`); }
  }

  const input = "w-full border rounded-sm px-3 py-2 text-sm outline-none focus:border-orange-500";
  const label = "block text-xs font-semibold text-gray-600 mb-1";
  return (
    <div className="space-y-8">
      {feedback && <div className="bg-orange-50 border border-orange-300 text-orange-900 px-4 py-3 rounded-sm text-sm font-medium">{feedback}</div>}
      {metrics && <p className="text-sm text-gray-600">{metrics.products} produtos · {metrics.unitsSold} unidades vendidas · receita {brl(metrics.revenue)}</p>}
      <section className="bg-white p-6 rounded-sm shadow">
        <h2 className="flex items-center gap-2 text-xl font-bold text-gray-800 mb-5">
          <PackagePlus className="w-6 h-6 text-orange-600" /> Cadastrar Produto e Comissão de Afiliado</h2>
        <form onSubmit={handleCreateProduct} className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div><label className={label}>Nome do Produto *</label>
            <input className={input} required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Ex.: Fone Bluetooth Sem Fio TWS" /></div>
          <div><label className={label}>URL da Imagem</label>
            <input className={input} value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://… (vazio usa imagem padrão)" /></div>
          <div><label className={label}>Preço Promocional / Venda (R$) *</label>
            <input className={input} type="number" step="0.01" min="0.01" required value={price} onChange={(e) => setPrice(e.target.value)} placeholder="79.90" /></div>
          <div><label className={label}>Preço Original / De: (R$)</label>
            <input className={input} type="number" step="0.01" min="0" value={originalPrice} onChange={(e) => setOriginalPrice(e.target.value)} placeholder="129.90" /></div>
          <div><label className={label}>Estoque Inicial *</label>
            <input className={input} type="number" min="0" required value={stock} onChange={(e) => setStock(e.target.value)} /></div>
          <div><label className={`${label} flex items-center gap-1`}><Percent className="w-3.5 h-3.5 text-green-600" /> Comissão de Afiliado (%) *</label>
            <input className={input} type="number" step="0.5" min="0" max="80" required value={commissionPercent} onChange={(e) => setCommissionPercent(e.target.value)} /></div>
          <div className="md:col-span-2"><label className={label}>Descrição do Produto</label>
            <textarea className={input} rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Detalhes técnicos, garantia, envio…" /></div>
          <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-4 pt-2">
            <label className="flex items-center gap-2 text-sm text-gray-700 cursor-pointer">
              <input type="checkbox" checked={isFlashSale} onChange={(e) => setIsFlashSale(e.target.checked)} className="accent-orange-600 w-4 h-4" />
              <Flame className="w-4 h-4 text-orange-600" /> Marcar como Oferta Relâmpago</label>
            <button type="submit" disabled={loading} className="bg-orange-600 hover:bg-orange-700 disabled:opacity-50 text-white font-semibold px-6 py-2.5 rounded-sm text-sm">
              {loading ? "Salvando…" : "Publicar Produto"}</button>
          </div>
        </form>
      </section>
      <section className="bg-white p-6 rounded-sm shadow">
        <h2 className="flex items-center gap-2 text-xl font-bold text-gray-800 mb-4">
          <ClipboardList className="w-6 h-6 text-orange-600" /> Pedidos Recebidos</h2>
        {orders.length === 0 ? (
          <p className="text-sm text-gray-500">Nenhum pedido recebido ainda. Faça uma compra na vitrine para testar o ciclo completo.</p>
        ) : (
          <div className="overflow-x-auto"><table className="w-full text-sm text-left border-collapse">
            <thead><tr className="border-b text-gray-500 text-xs uppercase">
              <th className="py-2 pr-4">Pedido</th><th className="py-2 pr-4">Itens da loja</th>
              <th className="py-2 pr-4">Valor Total</th><th className="py-2 pr-4">Status Atual</th><th className="py-2">Alterar Status</th>
            </tr></thead>
            <tbody>{orders.map((order) => (
              <tr key={order.id} className="border-b last:border-b-0">
                <td className="py-3 pr-4 font-mono text-xs">#{order.id.slice(0, 8)}</td>
                <td className="py-3 pr-4 text-xs">{order.items.filter((i) => i.product.shopId === DEMO.shopId)
                  .map((i) => `${i.quantity}× ${i.product.title}`).join(", ")}</td>
                <td className="py-3 pr-4 font-semibold text-orange-600">{brl(order.totalAmount)}</td>
                <td className="py-3 pr-4"><span className="px-2 py-1 rounded-sm text-xs font-semibold bg-gray-100 text-gray-800">{STATUS_LABEL[order.status]}</span></td>
                <td className="py-3">
                  <select value={order.status} disabled={NEXT[order.status].length === 0}
                    onChange={(e) => void handleStatusChange(order.id, e.target.value as OrderStatus)}
                    className="border rounded-sm px-2.5 py-1.5 text-xs bg-white outline-none focus:border-orange-500 disabled:opacity-50">
                    {ORDER_STATUSES.map((st) => (
                      <option key={st} value={st} disabled={st !== order.status && !NEXT[order.status].includes(st)}>{STATUS_LABEL[st]}</option>))}
                  </select></td>
              </tr>))}
            </tbody></table></div>
        )}
      </section>
      <section className="bg-white p-6 rounded-sm shadow">
        <h3 className="text-lg font-bold text-gray-800 mb-3">Produtos Cadastrados ({products.length})</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
          {products.map((p) => (
            <div key={p.id} className="border rounded-sm p-3 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="font-medium text-sm truncate">{p.title}</p>
                <p className="text-xs text-gray-500">{brl(p.price)} · Estoque: {p.stock}</p>
                <p className="text-xs text-green-700 font-medium">Comissão: {(Number(p.commissionRate) * 100).toFixed(0)}%</p>
              </div>
              {p.isFlashSale && <span className="text-[10px] font-bold bg-orange-100 text-orange-700 px-2 py-0.5 rounded-sm shrink-0">RELÂMPAGO</span>}
            </div>))}
        </div>
      </section>
    </div>
  );
}
