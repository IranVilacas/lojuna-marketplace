import { useEffect, useState } from "react";
import { api, brl, DEMO, type Dashboard } from "../api";
export default function AffiliateDashboard({ code = DEMO.affiliateCode }: { code?: string }) {
  const [data, setData] = useState<Dashboard | null>(null);
  const [error, setError] = useState("");
  const load = () => api<Dashboard>(`/affiliates/${code}/dashboard`).then(setData).catch((e: Error) => setError(e.message));
  useEffect(() => { void load(); }, [code]);
  async function payout() {
    if (!data || Number(data.balance) <= 0) return;
    try { await api(`/affiliates/${code}/payouts`, { method: "POST", body: JSON.stringify({ amount: Number(data.balance) }) }); await load(); }
    catch (e) { setError((e as Error).message); }
  }
  if (error) return <p className="text-red-600">{error}</p>;
  if (!data) return <p>Carregando métricas…</p>;
  const cards = [["Cliques", String(data.clicks)], ["Conversões", `${data.conversions} (${data.conversionRate})`],
    ["Comissão pendente", brl(data.pendingAmount)], ["Saldo disponível", brl(data.balance)]] as const;
  return (
    <section className="bg-white p-6 rounded shadow-sm">
      <h2 className="text-xl font-bold mb-4">Painel do Afiliado ({data.code})</h2>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {cards.map(([label, value]) => (
          <div key={label} className="bg-violet-50 p-4 rounded border border-violet-200">
            <p className="text-xs text-gray-600">{label}</p><p className="text-2xl font-bold text-violet-600">{value}</p>
          </div>))}
      </div>
      <button onClick={payout} disabled={Number(data.balance) <= 0}
        className="bg-green-600 disabled:bg-gray-300 text-white px-4 py-2 rounded font-bold">Solicitar saque do saldo</button>
      <h3 className="font-bold mt-6 mb-2">Comissões</h3>
      <ul className="text-sm divide-y">{data.commissions.map((c) => (
        <li key={c.id} className="py-2 flex justify-between"><span>{new Date(c.createdAt).toLocaleString("pt-BR")} · {c.status}</span><strong>{brl(c.amount)}</strong></li>))}
      </ul>
    </section>
  );
}
