import { Flame, Link2 } from "lucide-react";
import { brl, type Product } from "../api";
export default function ProductGrid({ products, onAdd, onCopyLink }: {
  products: Product[]; onAdd: (p: Product) => void; onCopyLink: (p: Product) => void;
}) {
  if (!products.length) return <p className="text-gray-500">Nenhum produto encontrado. Rode o seed do backend.</p>;
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
      {products.map((p) => (
        <article key={p.id} className="bg-white rounded shadow-sm hover:shadow transition overflow-hidden flex flex-col">
          <img src={p.imageUrl} alt={p.title} className="w-full h-40 object-cover" loading="lazy" />
          <div className="p-3 flex-1 flex flex-col justify-between gap-2">
            <div>
              {p.isFlashSale && <span className="inline-flex items-center gap-1 text-[11px] font-bold text-orange-600"><Flame size={12}/> OFERTA RELÂMPAGO</span>}
              <p className="text-sm font-medium line-clamp-2">{p.title}</p>
              <p className="text-xs text-gray-500">{p.shop.name} · estoque {p.stock}</p>
            </div>
            <div>
              {p.originalPrice && <p className="text-xs text-gray-400 line-through">{brl(p.originalPrice)}</p>}
              <p className="text-orange-600 font-bold text-lg">{brl(p.price)}</p>
              <p className="text-[11px] text-green-700">Comissão de afiliado: {(Number(p.commissionRate) * 100).toFixed(0)}%</p>
              <div className="flex gap-2 mt-2">
                <button disabled={p.stock === 0} onClick={() => onAdd(p)}
                  className="flex-1 bg-orange-500 hover:bg-orange-600 disabled:bg-gray-300 text-white text-xs py-2 rounded">
                  {p.stock === 0 ? "Esgotado" : "Adicionar"}
                </button>
                <button onClick={() => onCopyLink(p)} title="Copiar link de afiliado"
                  className="border border-orange-500 text-orange-600 px-2 rounded hover:bg-orange-50"><Link2 size={16}/></button>
              </div>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
