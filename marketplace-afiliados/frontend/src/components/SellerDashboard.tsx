import { useEffect, useState } from "react";
import { api, brl, DEMO } from "../api";
export default function SellerDashboard({ onCreated }: { onCreated: () => void }) {
  const [metrics, setMetrics] = useState<{ unitsSold: number; revenue: string; products: number } | null>(null);
  const [form, setForm] = useState({ title: "", description: "", price: "", stock: "10", commissionRate: "0.10", isFlashSale: false });
  const [msg, setMsg] = useState("");
  const load = () => api<typeof metrics>(`/shops/${DEMO.shopId}/metrics`).then(setMetrics).catch(() => setMetrics(null));
  useEffect(() => { void load(); }, []);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await api("/products", { method: "POST", headers: { "x-user-id": DEMO.sellerId },
        body: JSON.stringify({ shopId: DEMO.shopId, title: form.title, description: form.description,
          price: Number(form.price), stock: Number(form.stock), commissionRate: Number(form.commissionRate), isFlashSale: form.isFlashSale }) });
      setMsg("Produto cadastrado!"); setForm({ ...form, title: "", description: "", price: "" }); onCreated(); void load();
    } catch (err) { setMsg((err as Error).message); }
  }
  const input = "w-full border rounded px-3 py-2";
  return (
    <section className="bg-white p-6 rounded shadow-sm max-w-2xl mx-auto">
      <h2 className="text-xl font-bold mb-2">Área do Vendedor</h2>
      {metrics && <p className="text-sm text-gray-600 mb-4">{metrics.products} produtos · {metrics.unitsSold} unidades vendidas · receita {brl(metrics.revenue)}</p>}
      <form onSubmit={submit} className="grid gap-3">
        <input className={input} placeholder="Título do produto" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
        <textarea className={input} placeholder="Descrição" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <div className="grid grid-cols-3 gap-3">
          <input className={input} placeholder="Preço (R$)" type="number" step="0.01" min="0.01" required value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} />
          <input className={input} placeholder="Estoque" type="number" min="0" required value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
          <input className={input} placeholder="Comissão (0.10)" type="number" step="0.01" min="0" max="1" required value={form.commissionRate} onChange={(e) => setForm({ ...form, commissionRate: e.target.value })} />
        </div>
        <label className="text-sm flex gap-2 items-center"><input type="checkbox" checked={form.isFlashSale}
          onChange={(e) => setForm({ ...form, isFlashSale: e.target.checked })} /> Oferta relâmpago</label>
        <button className="bg-orange-600 hover:bg-orange-700 text-white py-2 rounded font-bold">Cadastrar produto</button>
        {msg && <p className="text-sm">{msg}</p>}
      </form>
    </section>
  );
}
