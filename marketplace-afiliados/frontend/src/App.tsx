import { useCallback, useEffect, useState } from "react";
import { Flame, LayoutDashboard, ShoppingCart, Store } from "lucide-react";
import { api, DEMO, getToken, getUser, setToken, type AuthUser, type Product } from "./api";
import ProductGrid from "./components/ProductGrid";
import AffiliateDashboard from "./components/AffiliateDashboard";
import SellerDashboard from "./components/SellerDashboard";
import AuthModal from "./components/AuthModal";
import BuyerCheckoutAndOrders from "./components/BuyerCheckoutAndOrders";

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
  const [user, setUser] = useState<AuthUser | null>(getUser);
  const [authOpen, setAuthOpen] = useState(false);
  const logged = Boolean(getToken() && user);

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

  async function copyLink(p: Product) {
    const link = `${window.location.origin}/?ref=${user?.affiliateProfile?.code ?? DEMO.affiliateCode}&p=${p.id}`;
    await navigator.clipboard.writeText(link).catch(() => undefined);
    setNotice(`Link de afiliado copiado: ${link}`);
  }
  const nav = "flex items-center gap-1 hover:opacity-85";

  return (
    <div className="min-h-screen text-gray-800">
      <header className="bg-gradient-to-r from-violet-700 via-fuchsia-600 to-pink-500 text-white shadow">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-wrap items-center gap-4">
          <button onClick={() => setTab("store")} className="flex items-center gap-2 font-bold text-2xl"><Store/> Lojuna</button>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar produtos e ofertas…"
            className="flex-1 min-w-[200px] max-w-xl px-4 py-2 rounded bg-white text-gray-800 outline-none" />
          <nav className="flex items-center gap-4 text-sm">
            <button className={nav} onClick={() => logged ? setTab("seller") : setAuthOpen(true)}><Store size={18}/> Vender</button>
            <button className={nav} onClick={() => logged ? setTab("affiliate") : setAuthOpen(true)}><LayoutDashboard size={18}/> Afiliados</button>
            {logged
              ? <><span className="hidden sm:inline">Olá, {user!.name.split(" ")[0]}</span>
                  <button className={nav} onClick={() => { setToken(null); setUser(null); setNotice("Sessão encerrada."); }}>Sair</button></>
              : <button className={nav} onClick={() => setAuthOpen(true)}>Entrar</button>}
            <button className="flex items-center gap-1 bg-violet-700 px-3 py-1.5 rounded" onClick={() => setTab("cart")}>
              <ShoppingCart size={18}/> ({cart.reduce((a, b) => a + b.quantity, 0)})</button>
          </nav>
        </div>
        {affiliateRef && <p className="bg-violet-800/40 text-xs text-center py-1">Você acessou via indicação do afiliado <strong>{affiliateRef}</strong> (válido por 30 dias)</p>}
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        {notice && <p className="mb-4 bg-white border border-violet-300 text-sm rounded px-4 py-2">{notice}</p>}
        {tab === "store" && (<>
          <div className="flex items-center justify-between mb-4">
            <h1 className="flex items-center gap-2 text-violet-600 font-bold text-xl"><Flame/> Ofertas em destaque</h1>
            <label className="text-sm flex gap-2 items-center"><input type="checkbox" checked={flashOnly}
              onChange={(e) => setFlashOnly(e.target.checked)} /> Só ofertas relâmpago</label>
          </div>
          <ProductGrid products={products} onAdd={addToCart} onCopyLink={copyLink} />
        </>)}
        {tab === "seller" && <SellerDashboard onCreated={loadProducts} shopId={user?.shop?.id} />}
        {tab === "affiliate" && <AffiliateDashboard code={user?.affiliateProfile?.code} />}
        {tab === "cart" && (
          <BuyerCheckoutAndOrders cart={cart} affiliateCode={affiliateRef}
            onClearCart={() => setCart([])} onSetQty={setQty}
            onRequireAuth={() => setAuthOpen(true)} onOrdered={loadProducts} />
        )}
      </main>
      <AuthModal isOpen={authOpen} onClose={() => setAuthOpen(false)}
        onAuthenticated={(_token, u) => { setUser(u); setNotice(`Bem-vindo, ${u.name}!` +
          (u.affiliateProfile ? ` Seu código de afiliado: ${u.affiliateProfile.code}.` : "")); }} />
    </div>
  );
}
