import { useCallback, useEffect, useState } from "react";
import { Flame, LayoutDashboard, ShoppingCart, Store } from "lucide-react";
import { api, brl, DEMO, getToken, loginDemo, setToken, type Product } from "./api";
import ProductGrid from "./components/ProductGrid";
import AffiliateDashboard from "./components/AffiliateDashboard";
import SellerDashboard from "./components/SellerDashboard";

type Tab = "store" | "seller" | "affiliate" | "cart";
interface CartItem { product: Product; quantity: number }
const REF_KEY = "lojuna_affiliate_ref";
const REF_TTL_MS = 30 * 86_400_000;

function readRef(): string | null {
  try {
    const raw = localStorage.getItem(REF_KEY);
    if (!raw) return null;
    const { code, expiresAt } = JSON.parse(raw) as { code: string; expiresAt: number };
    if (Date.now() > expiresAt) { localStorage.removeItem(REF_KEY); return null; }
    return code;
  } catch { return null; }
}

export default function App() {
  const [tab, setTab] = useState<Tab>("store");
  const [products, setProducts] = useState<Product[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [search, setSearch] = useState("");
  const [flashOnly, setFlashOnly] = useState(false);
  const [affiliateRef, setAffiliateRef] = useState<string | null>(readRef);
  const [notice, setNotice] = useState("");
  const [logged, setLogged] = useState(Boolean(getToken()));

  useEffect(() => { // captura ?ref=CODIGO&p=ID e registra o clique (last-click, 30 dias)
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref");
    if (!ref) return;
    localStorage.setItem(REF_KEY, JSON.stringify({ code: ref.toUpperCase(), expiresAt: Date.now() + REF_TTL_MS }));
    setAffiliateRef(ref.toUpperCase());
    api("/affiliates/click", { method: "POST", body: JSON.stringify({ affiliateCode: ref, productId: params.get("p") ?? undefined }) })
      .catch((e: Error) => setNotice(e.message));
  }, []);

  const loadProducts = useCallback(() => {
    const q = new URLSearchParams();
    if (search) q.set("search", search);
    if (flashOnly) q.set("flash", "true");
    api<Product[]>(`/products?${q}`).then(setProducts).catch((e: Error) => setNotice(`API indisponível: ${e.message}`));
  }, [search, flashOnly]);
  useEffect(loadProducts, [loadProducts]);

  const addToCart = (product: Product) => setCart((prev) => {
    const found = prev.find((i) => i.product.id === product.id);
    if (found) return prev.map((i) => i.product.id === product.id ? { ...i, quantity: Math.min(i.quantity + 1, product.stock) } : i);
    return [...prev, { product, quantity: 1 }];
  });
  const setQty = (id: string, quantity: number) =>
    setCart((prev) => prev.map((i) => i.product.id === id ? { ...i, quantity } : i).filter((i) => i.quantity > 0));

  async function checkout() {
    try {
      await api("/orders", { method: "POST", body: JSON.stringify({
        affiliateCode: affiliateRef ?? undefined,
        items: cart.map((i) => ({ productId: i.product.id, quantity: i.quantity })) }) });
      setNotice("Pedido realizado! Pagamento simulado — comissão do afiliado ficou pendente até a confirmação.");
      setCart([]); setTab("store"); loadProducts();
    } catch (e) { setNotice((e as Error).message); }
  }
  async function copyLink(p: Product) {
    const link = `${window.location.origin}/?ref=${DEMO.affiliateCode}&p=${p.id}`;
    await navigator.clipboard.writeText(link).catch(() => undefined);
    setNotice(`Link de afiliado copiado: ${link}`);
  }
  const total = cart.reduce((acc, i) => acc + Number(i.product.price) * i.quantity, 0);
  const nav = "flex items-center gap-1 hover:opacity-85";

  return (
    <div className="min-h-screen text-gray-800">
      <header className="bg-gradient-to-r from-orange-600 to-orange-500 text-white shadow">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center gap-4">
          <button onClick={() => setTab("store")} className="flex items-center gap-2 font-bold text-2xl"><Store/> Lojuna</button>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar produtos e ofertas…"
            className="flex-1 min-w-[200px] max-w-xl px-4 py-2 rounded bg-white text-gray-800 outline-none" />
          <nav className="flex items-center gap-4 text-sm">
            <button className={nav} onClick={async () => { try { await loginDemo("loja@lojuna.demo"); setLogged(true); } catch(e){ setNotice((e as Error).message); } setTab("seller"); }}><Store size={18}/> Vender</button>
            <button className={nav} onClick={async () => { try { await loginDemo("parceiro@lojuna.demo"); setLogged(true); } catch(e){ setNotice((e as Error).message); } setTab("affiliate"); }}><LayoutDashboard size={18}/> Afiliados</button>
            {logged
              ? <button className={nav} onClick={() => { setToken(null); setLogged(false); setNotice("Sessão encerrada."); }}>Sair</button>
              : <button className={nav} onClick={async () => { try { await loginDemo("comprador@lojuna.demo"); setLogged(true); setNotice("Logado como comprador demo (JWT). Para vender/afiliado, entre com loja@ ou parceiro@lojuna.demo."); } catch (e) { setNotice((e as Error).message); } }}>Entrar (demo)</button>}
            <button className="flex items-center gap-1 bg-orange-700 px-3 py-1.5 rounded" onClick={() => setTab("cart")}>
              <ShoppingCart size={18}/> ({cart.reduce((a, b) => a + b.quantity, 0)})</button>
          </nav>
        </div>
        {affiliateRef && <p className="bg-orange-800/40 text-xs text-center py-1">Você acessou via indicação do afiliado <strong>{affiliateRef}</strong> (válido por 30 dias)</p>}
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        {notice && <p className="mb-4 bg-white border border-orange-300 text-sm rounded px-4 py-2">{notice}</p>}
        {tab === "store" && (<>
          <div className="flex items-center justify-between mb-4">
            <h1 className="flex items-center gap-2 text-orange-600 font-bold text-xl"><Flame/> Ofertas em destaque</h1>
            <label className="text-sm flex gap-2 items-center"><input type="checkbox" checked={flashOnly}
              onChange={(e) => setFlashOnly(e.target.checked)} /> Só ofertas relâmpago</label>
          </div>
          <ProductGrid products={products} onAdd={addToCart} onCopyLink={copyLink} />
        </>)}
        {tab === "seller" && <SellerDashboard onCreated={loadProducts} />}
        {tab === "affiliate" && <AffiliateDashboard />}
        {tab === "cart" && (
          <section className="bg-white p-6 rounded shadow-sm max-w-2xl mx-auto">
            <h2 className="text-xl font-bold mb-4">Seu carrinho</h2>
            {!cart.length ? <p className="text-gray-500">Carrinho vazio.</p> : (<>
              {cart.map((item) => (
                <div key={item.product.id} className="flex justify-between items-center border-b py-3 gap-3">
                  <div><p className="font-medium">{item.product.title}</p><p className="text-sm text-gray-500">{brl(item.product.price)} un.</p></div>
                  <div className="flex items-center gap-2">
                    <button className="border rounded px-2" onClick={() => setQty(item.product.id, item.quantity - 1)}>−</button>
                    <span>{item.quantity}</span>
                    <button className="border rounded px-2" onClick={() => setQty(item.product.id, Math.min(item.quantity + 1, item.product.stock))}>+</button>
                  </div>
                  <strong className="text-orange-600">{brl(Number(item.product.price) * item.quantity)}</strong>
                </div>))}
              <div className="flex justify-between mt-6 text-lg font-bold"><span>Total</span><span className="text-orange-600">{brl(total)}</span></div>
              <button onClick={checkout} className="w-full mt-4 bg-orange-600 hover:bg-orange-700 text-white py-3 rounded font-bold">
                Finalizar pedido (pagamento simulado)</button>
            </>)}
          </section>
        )}
      </main>
    </div>
  );
}
