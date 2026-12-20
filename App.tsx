/**
 * Lojuna — marketplace + programa de afiliados (Expo: Android, iOS e web).
 *
 * Identidade própria, violeta/magenta/branco, produtos fictícios e pagamentos
 * simulados. Toda a regra de negócio vive em src/marketplace.ts; esta tela
 * só consome a classe Marketplace.
 *
 * Contas demo: compradora u2 (Maria), loja do vendedor s2 (Minha Loja
 * Lojuna), afiliado a1 (código IRAN10) e visitante 'visitante-app' para a
 * atribuição last-click do clique simulado.
 */
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  SafeAreaView, ScrollView, StyleSheet, Text, TextInput,
  TouchableOpacity, View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { AdSlot } from './src/AdSlot';
import {
  CATEGORIES, CartItem, Marketplace, Order, PaymentMethod, Product,
  brl, discountPct, validateAddress,
} from './src/marketplace';

const BUYER_ID = 'u2';
const SHOP_ID = 's2';
const AFFILIATE_ID = 'a1';
const AFFILIATE_CODE = 'IRAN10';
const VISITOR_KEY = 'visitante-app';

type Tab = 'inicio' | 'carrinho' | 'pedidos' | 'vender' | 'afiliado';
type Sort = 'relevancia' | 'menor' | 'maior' | 'avaliacao' | 'vendidos';

const SORTS: { id: Sort; label: string }[] = [
  { id: 'relevancia', label: 'Relevância' },
  { id: 'menor', label: 'Menor preço' },
  { id: 'maior', label: 'Maior preço' },
  { id: 'avaliacao', label: 'Avaliação' },
  { id: 'vendidos', label: 'Mais vendidos' },
];
const PAYMENTS: PaymentMethod[] = ['Pix', 'Cartão de crédito', 'Boleto'];
const STATUS_LABEL: Record<Order['status'], string> = {
  aguardando_pagamento: 'Aguardando pagamento',
  em_preparacao: 'Em preparação',
  enviado: 'Enviado',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
  reembolsado: 'Reembolsado',
};
const NEXT_STATUS: Partial<Record<Order['status'], { to: Order['status']; label: string }[]>> = {
  aguardando_pagamento: [
    { to: 'em_preparacao', label: 'Confirmar pagamento' },
    { to: 'cancelado', label: 'Cancelar' },
  ],
  em_preparacao: [
    { to: 'enviado', label: 'Marcar enviado' },
    { to: 'cancelado', label: 'Cancelar' },
  ],
  enviado: [{ to: 'entregue', label: 'Marcar entregue' }],
  entregue: [{ to: 'reembolsado', label: 'Reembolsar' }],
};
const stars = (rating: number) =>
  '★★★★★'.slice(0, Math.round(rating)) + '☆☆☆☆☆'.slice(0, 5 - Math.round(rating));
const parseNum = (s: string) => Number(s.replace(/\./g, '').replace(',', '.')) || 0;

function useCountdown(targetIso?: string): string {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  if (!targetIso) return '';
  const diff = Math.max(0, new Date(targetIso).getTime() - now);
  const h = Math.floor(diff / 3600_000);
  const m = Math.floor((diff % 3600_000) / 60_000);
  const s = Math.floor((diff % 60_000) / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

export default function App() {
  const marketRef = useRef<Marketplace | null>(null);
  if (!marketRef.current) marketRef.current = new Marketplace();
  const market = marketRef.current;

  const [version, setVersion] = useState(0);
  const bump = () => setVersion((v) => v + 1);
  const [tab, setTab] = useState<Tab>('inicio');
  const [msg, setMsg] = useState('');

  // Vitrine / filtros
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('Todos');
  const [sort, setSort] = useState<Sort>('relevancia');
  const [onlyFree, setOnlyFree] = useState(false);
  const [onlyCoupon, setOnlyCoupon] = useState(false);
  const [minRating, setMinRating] = useState(0);
  const [maxPrice, setMaxPrice] = useState('');

  // Detalhe do produto
  const [detailId, setDetailId] = useState<string | null>(null);
  const [variantId, setVariantId] = useState<string | undefined>(undefined);
  const [detailQty, setDetailQty] = useState(1);
  const [cepQuote, setCepQuote] = useState('28890-000');
  const [quoteMsg, setQuoteMsg] = useState('');
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewText, setReviewText] = useState('');

  // Carrinho / checkout
  const [cart, setCart] = useState<CartItem[]>([]);
  const [coupon, setCoupon] = useState('');
  const [affiliateCode, setAffiliateCode] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('Pix');
  const [buyerName, setBuyerName] = useState('Maria Compradora');
  const [buyerCep, setBuyerCep] = useState('28890-000');
  const [buyerAddress, setBuyerAddress] = useState('Rua das Flores, 123, Centro');
  const [checkoutErrors, setCheckoutErrors] = useState<string[]>([]);

  // Vendedor
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formName, setFormName] = useState('');
  const [formPrice, setFormPrice] = useState('');
  const [formOldPrice, setFormOldPrice] = useState('');
  const [formCategory, setFormCategory] = useState('Eletrônicos');
  const [formEmoji, setFormEmoji] = useState('🛍️');
  const [formDescription, setFormDescription] = useState('');
  const [formStock, setFormStock] = useState('10');
  const [formCommission, setFormCommission] = useState('10');
  const [formFreeShipping, setFormFreeShipping] = useState(false);

  // Afiliado
  const [linkProductId, setLinkProductId] = useState('p1');
  const [generatedLink, setGeneratedLink] = useState('');
  const [payoutAmount, setPayoutAmount] = useState('');

  const flash = market.flashDeals();
  const countdown = useCountdown(flash[0]?.flashEndsAt);
  const products = useMemo(
    () => market.search({
      query, category, sort,
      onlyFreeShipping: onlyFree, onlyCoupon,
      minRating: minRating || undefined,
      maxPrice: maxPrice ? parseNum(maxPrice) : undefined,
    }),
    // market é mutável: recalcula a cada render via dependências de filtro
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [query, category, sort, onlyFree, onlyCoupon, minRating, maxPrice, cart, tab, detailId, version],
  );
  const totals = market.cartTotals(cart, coupon);
  const cartCount = cart.reduce((s, i) => s + i.qty, 0);

  const run = (fn: () => string) => {
    try { setMsg(fn()); } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Algo deu errado. Tente de novo.');
    }
    bump();
  };

  const openDetail = (p: Product) => {
    setDetailId(p.id);
    setVariantId(market.variantsOf(p.id)[0]?.id);
    setDetailQty(1);
    setQuoteMsg('');
    setReviewText('');
    setReviewRating(5);
  };

  const addToCart = (productId: string, vId?: string, qty = 1) =>
    run(() => {
      setCart((c) => market.addToCart(c, productId, vId, qty));
      return 'Adicionado ao carrinho 🛒';
    });

  const doCheckout = () => {
    const errors = validateAddress(buyerName, buyerCep, buyerAddress);
    if (coupon && !totals.couponValid) errors.push('Cupom inválido');
    if (affiliateCode && !market.affiliateByCode(affiliateCode))
      errors.push('Código de afiliado inválido');
    setCheckoutErrors(errors);
    if (errors.length) return;
    run(() => {
      const order = market.checkout({
        buyerId: BUYER_ID, cart, method,
        coupon: coupon || undefined,
        affiliateCode: affiliateCode || undefined,
        visitorKey: VISITOR_KEY,
      });
      setCart([]);
      setCoupon('');
      setAffiliateCode('');
      setTab('pedidos');
      return `Pedido ${order.id} criado (${STATUS_LABEL[order.status]}) — pagamento simulado via ${order.method}, total ${brl(order.total)}.`;
    });
  };

  const resetSellerForm = () => {
    setEditingId(null); setFormName(''); setFormPrice(''); setFormOldPrice('');
    setFormCategory('Eletrônicos'); setFormEmoji('🛍️'); setFormDescription('');
    setFormStock('10'); setFormCommission('10'); setFormFreeShipping(false);
  };
  const editProduct = (p: Product) => {
    setEditingId(p.id); setFormName(p.name);
    setFormPrice(String(p.price).replace('.', ','));
    setFormOldPrice(p.oldPrice ? String(p.oldPrice).replace('.', ',') : '');
    setFormCategory(p.category); setFormEmoji(p.emoji);
    setFormDescription(p.description);
    setFormStock(String(market.stockOf(p.id)));
    setFormCommission(String(Math.round(p.commissionRate * 100)));
    setFormFreeShipping(p.freeShipping);
  };
  const saveProduct = () => run(() => {
    if (formName.trim().length < 3) throw new Error('Informe o nome do produto');
    const price = parseNum(formPrice);
    const p = market.upsertProduct(SHOP_ID, {
      id: editingId ?? undefined,
      name: formName.trim(), price,
      oldPrice: formOldPrice ? parseNum(formOldPrice) : undefined,
      category: formCategory, emoji: formEmoji || '🛍️',
      description: formDescription.trim(),
      freeShipping: formFreeShipping,
      commissionRate: Math.min(50, Math.max(0, parseNum(formCommission))) / 100,
    }, Math.max(0, Math.round(parseNum(formStock))));
    if (editingId) {
      const first = market.variantsOf(p.id)[0];
      if (first) market.setStock(first.id, Math.max(0, Math.round(parseNum(formStock))));
    }
    resetSellerForm();
    return editingId ? `Produto "${p.name}" atualizado.` : `Produto "${p.name}" publicado na sua loja.`;
  });

  // -------------------------------------------------------------------------
  const renderProductCard = (p: Product, wide = false) => {
    const rating = market.ratingOf(p.id);
    const pct = discountPct(p);
    return (
      <TouchableOpacity
        key={p.id} style={[styles.card, wide && styles.cardWide]}
        onPress={() => openDetail(p)} accessibilityLabel={`Ver ${p.name}`}
      >
        <View style={[styles.thumb, { backgroundColor: p.color }]}>
          <Text style={styles.thumbEmoji}>{p.emoji}</Text>
          {pct > 0 && <Text style={styles.badge}>-{pct}%</Text>}
        </View>
        <Text style={styles.cardName} numberOfLines={2}>{p.name}</Text>
        <Text style={styles.muted}>
          {market.shop(p.shopId).name} · ★ {rating.count ? rating.average.toFixed(1) : '—'}
          {' '}({rating.count}) · {p.sold.toLocaleString('pt-BR')} vendidos
        </Text>
        {p.oldPrice ? <Text style={styles.oldPrice}>{brl(p.oldPrice)}</Text> : null}
        <Text style={styles.price}>{brl(p.price)}</Text>
        <Text style={p.freeShipping ? styles.freeShip : styles.muted}>
          {p.freeShipping ? 'Frete grátis' : 'Frete calculado no carrinho'}
          {' · '}estoque {market.stockOf(p.id)}
        </Text>
        <TouchableOpacity
          style={styles.smallBtn}
          onPress={() => addToCart(p.id, market.variantsOf(p.id)[0]?.id)}
        >
          <Text style={styles.smallBtnText}>Adicionar</Text>
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const renderHome = () => (
    <View>
      <TextInput
        style={styles.search} value={query} onChangeText={setQuery}
        placeholder="Buscar produtos, categorias e lojas…" placeholderTextColor="#6d28d9"
      />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rowScroll}>
        {CATEGORIES.map((c) => (
          <TouchableOpacity key={c} onPress={() => setCategory(c)}
            style={[styles.chip, category === c && styles.chipActive]}>
            <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{c}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {flash.length > 0 && (
        <View style={styles.flashBox}>
          <Text style={styles.flashTitle}>⚡ Ofertas Relâmpago · termina em {countdown}</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {flash.map((p) => renderProductCard(p, true))}
          </ScrollView>
        </View>
      )}

      <Text style={styles.section}>Filtros</Text>
      <View style={styles.wrapRow}>
        <TouchableOpacity onPress={() => setOnlyFree(!onlyFree)}
          style={[styles.chip, onlyFree && styles.chipActive]}>
          <Text style={[styles.chipText, onlyFree && styles.chipTextActive]}>Frete grátis</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setOnlyCoupon(!onlyCoupon)}
          style={[styles.chip, onlyCoupon && styles.chipActive]}>
          <Text style={[styles.chipText, onlyCoupon && styles.chipTextActive]}>Com desconto</Text>
        </TouchableOpacity>
        {[0, 4, 4.5].map((r) => (
          <TouchableOpacity key={r} onPress={() => setMinRating(r)}
            style={[styles.chip, minRating === r && styles.chipActive]}>
            <Text style={[styles.chipText, minRating === r && styles.chipTextActive]}>
              {r === 0 ? 'Qualquer nota' : `★ ${r}+`}
            </Text>
          </TouchableOpacity>
        ))}
        <TextInput style={[styles.input, styles.priceInput]} value={maxPrice}
          onChangeText={setMaxPrice} keyboardType="numeric" placeholder="Preço máx. R$" />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rowScroll}>
        {SORTS.map((s) => (
          <TouchableOpacity key={s.id} onPress={() => setSort(s.id)}
            style={[styles.chip, sort === s.id && styles.chipActive]}>
            <Text style={[styles.chipText, sort === s.id && styles.chipTextActive]}>{s.label}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Text style={styles.section}>
        {category === 'Todos' ? 'Para você' : category} ({products.length})
      </Text>
      {products.length === 0
        ? <Text style={styles.muted}>Nenhum produto com esses filtros. Ajuste a busca.</Text>
        : <View style={styles.grid}>{products.map((p) => renderProductCard(p))}</View>}
      <Text style={styles.muted}>
        Cupons demo: BEMVINDO10 (-10%), LOJUNA20 (-20%), FRETEGRATIS.
        Frete grátis em pedidos a partir de R$ 199.
      </Text>
    </View>
  );

  const renderDetail = () => {
    if (!detailId) return null;
    const p = market.product(detailId);
    const rating = market.ratingOf(p.id);
    const variants = market.variantsOf(p.id);
    const reviews = market.db.reviews.filter((r) => r.productId === p.id);
    const stock = market.stockOf(p.id, variantId);
    return (
      <View style={styles.detailBox}>
        <TouchableOpacity onPress={() => setDetailId(null)}>
          <Text style={styles.link}>← Voltar</Text>
        </TouchableOpacity>
        <View style={[styles.detailThumb, { backgroundColor: p.color }]}>
          <Text style={styles.detailEmoji}>{p.emoji}</Text>
        </View>
        <Text style={styles.detailName}>{p.name}</Text>
        <Text style={styles.muted}>
          {market.shop(p.shopId).name} (★ {market.shop(p.shopId).rating} · {market.shop(p.shopId).city})
          {' · '}{stars(rating.average)} {rating.count ? rating.average.toFixed(1) : 'sem avaliações'}
          {' '}({rating.count}) · {p.sold.toLocaleString('pt-BR')} vendidos
        </Text>
        {p.oldPrice ? <Text style={styles.oldPrice}>{brl(p.oldPrice)}</Text> : null}
        <Text style={styles.detailPrice}>
          {brl(market.unitPrice(p.id, variantId))}
          {discountPct(p) > 0 ? `  (-${discountPct(p)}%)` : ''}
        </Text>
        <Text style={p.freeShipping ? styles.freeShip : styles.muted}>
          {p.freeShipping ? 'Frete grátis' : 'Frete calculado no carrinho'}
        </Text>
        <Text style={styles.body}>{p.description}</Text>

        <Text style={styles.section}>Variações</Text>
        <View style={styles.wrapRow}>
          {variants.map((v) => (
            <TouchableOpacity key={v.id} onPress={() => setVariantId(v.id)}
              style={[styles.chip, variantId === v.id && styles.chipActive]}>
              <Text style={[styles.chipText, variantId === v.id && styles.chipTextActive]}>
                {v.label}{v.priceDelta ? ` (+${brl(v.priceDelta)})` : ''} · {v.stock} un.
              </Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.qtyRow}>
          <Text style={styles.body}>Quantidade (estoque: {stock})</Text>
          <TouchableOpacity style={styles.qtyBtn}
            onPress={() => setDetailQty(Math.max(1, detailQty - 1))}>
            <Text style={styles.qtyBtnText}>−</Text>
          </TouchableOpacity>
          <Text style={styles.body}>{detailQty}</Text>
          <TouchableOpacity style={styles.qtyBtn}
            onPress={() => setDetailQty(Math.min(Math.max(1, stock), detailQty + 1))}>
            <Text style={styles.qtyBtnText}>+</Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.primaryBtn} disabled={stock <= 0}
          onPress={() => { addToCart(p.id, variantId, detailQty); setDetailId(null); setTab('carrinho'); }}>
          <Text style={styles.primaryBtnText}>
            {stock <= 0 ? 'Sem estoque' : 'Comprar agora'}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.secondaryBtn}
          onPress={() => addToCart(p.id, variantId, detailQty)}>
          <Text style={styles.secondaryBtnText}>Adicionar ao carrinho</Text>
        </TouchableOpacity>

        <Text style={styles.section}>Calcular frete</Text>
        <View style={styles.qtyRow}>
          <TextInput style={[styles.input, styles.flex1]} value={cepQuote}
            onChangeText={setCepQuote} placeholder="CEP (ex.: 28890-000)" keyboardType="numeric" />
          <TouchableOpacity style={styles.smallBtn} onPress={() => run(() => {
            const q = market.shippingQuote(cepQuote);
            setQuoteMsg(`${brl(q.fee)} · entrega estimada em ${q.days} dias úteis (simulado).`);
            return 'Frete calculado.';
          })}>
            <Text style={styles.smallBtnText}>Calcular</Text>
          </TouchableOpacity>
        </View>
        {quoteMsg ? <Text style={styles.body}>{quoteMsg}</Text> : null}

        <Text style={styles.section}>Avaliações ({reviews.length})</Text>
        {reviews.length === 0 && <Text style={styles.muted}>Ainda sem avaliações.</Text>}
        {reviews.map((r) => (
          <View key={r.id} style={styles.reviewBox}>
            <Text style={styles.body}>{stars(r.rating)} {r.author}</Text>
            <Text style={styles.muted}>{r.comment}</Text>
          </View>
        ))}
        <Text style={styles.section}>Avaliar como Maria (demo)</Text>
        <View style={styles.wrapRow}>
          {[1, 2, 3, 4, 5].map((n) => (
            <TouchableOpacity key={n} onPress={() => setReviewRating(n)}
              style={[styles.chip, reviewRating === n && styles.chipActive]}>
              <Text style={[styles.chipText, reviewRating === n && styles.chipTextActive]}>{n} ★</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TextInput style={styles.input} value={reviewText} onChangeText={setReviewText}
          placeholder="Seu comentário…" />
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => run(() => {
          market.addReview(p.id, BUYER_ID, reviewRating, reviewText || 'Produto recomendado.');
          setReviewText('');
          return 'Avaliação publicada. Obrigado!';
        })}>
          <Text style={styles.secondaryBtnText}>Publicar avaliação</Text>
        </TouchableOpacity>
      </View>
    );
  };

  const renderCart = () => (
    <View>
      <Text style={styles.section}>Carrinho ({cartCount} itens)</Text>
      {cart.length === 0 && (
        <View>
          <Text style={styles.muted}>Seu carrinho está vazio.</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={() => setTab('inicio')}>
            <Text style={styles.primaryBtnText}>Ver produtos</Text>
          </TouchableOpacity>
        </View>
      )}
      {cart.map((item, idx) => {
        const p = market.product(item.productId);
        const variant = market.variantsOf(p.id).find((v) => v.id === item.variantId);
        const update = (next: CartItem[]) => setCart(next);
        return (
          <View key={`${item.productId}-${item.variantId ?? ''}`} style={styles.lineBox}>
            <TouchableOpacity onPress={() => update(cart.map((c, i) =>
              i === idx ? { ...c, selected: !c.selected } : c))}>
              <Text style={styles.body}>{item.selected ? '☑' : '☐'} {p.emoji} {p.name}</Text>
            </TouchableOpacity>
            <Text style={styles.muted}>
              {variant?.label ?? 'Padrão'} · {market.shop(p.shopId).name} ·{' '}
              {brl(market.unitPrice(p.id, item.variantId))} un.
            </Text>
            <View style={styles.qtyRow}>
              <TouchableOpacity style={styles.qtyBtn} onPress={() => run(() => {
                setCart((c) => market.addToCart(c, item.productId, item.variantId, -1));
                return 'Quantidade atualizada.';
              })}><Text style={styles.qtyBtnText}>−</Text></TouchableOpacity>
              <Text style={styles.body}>{item.qty}</Text>
              <TouchableOpacity style={styles.qtyBtn} onPress={() => run(() => {
                setCart((c) => market.addToCart(c, item.productId, item.variantId, 1));
                return 'Quantidade atualizada.';
              })}><Text style={styles.qtyBtnText}>+</Text></TouchableOpacity>
              <Text style={styles.price}>
                {brl(market.unitPrice(p.id, item.variantId) * item.qty)}
              </Text>
              <TouchableOpacity onPress={() => update(cart.filter((_, i) => i !== idx))}>
                <Text style={styles.link}>Remover</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}

      {cart.length > 0 && (
        <View>
          <Text style={styles.section}>Cupom e código de afiliado</Text>
          <TextInput style={styles.input} value={coupon} onChangeText={setCoupon}
            placeholder="Cupom (BEMVINDO10, LOJUNA20, FRETEGRATIS)" autoCapitalize="characters" />
          {coupon && !totals.couponValid
            ? <Text style={styles.error}>Cupom inválido.</Text> : null}
          <TextInput style={styles.input} value={affiliateCode} onChangeText={setAffiliateCode}
            placeholder="Código de afiliado (ex.: IRAN10)" autoCapitalize="characters" />
          <Text style={styles.muted}>
            Sem código, vale o último clique do visitante (atribuição de 30 dias).
          </Text>

          <Text style={styles.section}>Entrega</Text>
          <TextInput style={styles.input} value={buyerName} onChangeText={setBuyerName}
            placeholder="Nome completo" />
          <TextInput style={styles.input} value={buyerCep} onChangeText={setBuyerCep}
            placeholder="CEP" keyboardType="numeric" />
          <TextInput style={styles.input} value={buyerAddress} onChangeText={setBuyerAddress}
            placeholder="Rua, número e bairro" />
          {checkoutErrors.map((e) => <Text key={e} style={styles.error}>{e}</Text>)}

          <Text style={styles.section}>Pagamento (simulado)</Text>
          <View style={styles.wrapRow}>
            {PAYMENTS.map((m) => (
              <TouchableOpacity key={m} onPress={() => setMethod(m)}
                style={[styles.chip, method === m && styles.chipActive]}>
                <Text style={[styles.chipText, method === m && styles.chipTextActive]}>{m}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.summaryBox}>
            <Text style={styles.body}>Subtotal: {brl(totals.subtotal)}</Text>
            <Text style={styles.body}>Desconto: −{brl(totals.discount)}</Text>
            <Text style={styles.body}>
              Frete: {totals.shipping === 0 ? 'Grátis' : brl(totals.shipping)}
            </Text>
            <Text style={styles.detailPrice}>Total: {brl(totals.total)}</Text>
          </View>
          <TouchableOpacity style={styles.primaryBtn} onPress={doCheckout}>
            <Text style={styles.primaryBtnText}>Finalizar compra simulada</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );

  const renderOrder = (order: Order, sellerView: boolean) => (
    <View key={order.id} style={styles.lineBox}>
      <Text style={styles.body}>
        Pedido {order.id} · {STATUS_LABEL[order.status]}
      </Text>
      <Text style={styles.muted}>
        {new Date(order.createdAt).toLocaleString('pt-BR')} · {order.method}
        {order.coupon ? ` · cupom ${order.coupon}` : ''}
        {order.affiliateId ? ' · via afiliado' : ''}
      </Text>
      {order.items
        .filter((i) => !sellerView || i.shopId === SHOP_ID)
        .map((i, idx) => (
          <Text key={idx} style={styles.body}>
            {market.product(i.productId).emoji} {market.product(i.productId).name}
            {' '}×{i.qty} — {brl(i.unitPrice * i.qty)}
          </Text>
        ))}
      <Text style={styles.body}>
        Subtotal {brl(order.subtotal)} · desconto −{brl(order.discount)} ·
        frete {order.shipping === 0 ? 'grátis' : brl(order.shipping)} ·
        total {brl(order.total)}
      </Text>
      <Text style={styles.muted}>
        Histórico: {order.history.map((h) =>
          `${STATUS_LABEL[h.status]} (${new Date(h.at).toLocaleDateString('pt-BR')})`).join(' → ')}
      </Text>
      {sellerView && (NEXT_STATUS[order.status] ?? []).map((next) => (
        <TouchableOpacity key={next.to} style={styles.smallBtn} onPress={() => run(() => {
          market.updateOrderStatus(order.id, next.to);
          return `Pedido ${order.id}: ${STATUS_LABEL[next.to]}.`;
        })}>
          <Text style={styles.smallBtnText}>{next.label}</Text>
        </TouchableOpacity>
      ))}
      {!sellerView && (order.status === 'em_preparacao' || order.status === 'aguardando_pagamento') && (
        <TouchableOpacity style={styles.smallBtn} onPress={() => run(() => {
          market.updateOrderStatus(order.id, 'cancelado');
          return `Pedido ${order.id} cancelado; estoque e comissões revertidos.`;
        })}>
          <Text style={styles.smallBtnText}>Cancelar pedido</Text>
        </TouchableOpacity>
      )}
    </View>
  );

  const renderOrders = () => {
    const orders = market.ordersOfBuyer(BUYER_ID);
    return (
      <View>
        <Text style={styles.section}>Meus pedidos (Maria, demo)</Text>
        {orders.length === 0 && <Text style={styles.muted}>Nenhum pedido ainda.</Text>}
        {orders.map((o) => renderOrder(o, false))}
      </View>
    );
  };

  const renderSeller = () => {
    const shop = market.shop(SHOP_ID);
    const metrics = market.sellerMetrics(SHOP_ID);
    const mine = market.db.products.filter((p) => p.shopId === SHOP_ID);
    const shopOrders = market.ordersOfShop(SHOP_ID);
    return (
      <View>
        <Text style={styles.section}>{shop.name} · ★ {shop.rating} · {shop.city}</Text>
        <View style={styles.kpiRow}>
          {[
            ['Receita', brl(metrics.revenue)],
            ['Pedidos', String(metrics.orders)],
            ['Unidades', String(metrics.unitsSold)],
            ['Comissões afiliados', brl(metrics.commissions)],
          ].map(([label, value]) => (
            <View key={label} style={styles.kpiBox}>
              <Text style={styles.kpiValue}>{value}</Text>
              <Text style={styles.muted}>{label}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.section}>{editingId ? 'Editar produto' : 'Cadastrar produto'}</Text>
        <TextInput style={styles.input} value={formName} onChangeText={setFormName}
          placeholder="Nome do produto" />
        <View style={styles.qtyRow}>
          <TextInput style={[styles.input, styles.flex1]} value={formPrice}
            onChangeText={setFormPrice} placeholder="Preço R$" keyboardType="numeric" />
          <TextInput style={[styles.input, styles.flex1]} value={formOldPrice}
            onChangeText={setFormOldPrice} placeholder="Preço antigo (opcional)" keyboardType="numeric" />
          <TextInput style={[styles.input, styles.flex1]} value={formEmoji}
            onChangeText={setFormEmoji} placeholder="Emoji" />
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rowScroll}>
          {CATEGORIES.filter((c) => c !== 'Todos').map((c) => (
            <TouchableOpacity key={c} onPress={() => setFormCategory(c)}
              style={[styles.chip, formCategory === c && styles.chipActive]}>
              <Text style={[styles.chipText, formCategory === c && styles.chipTextActive]}>{c}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <TextInput style={styles.input} value={formDescription}
          onChangeText={setFormDescription} placeholder="Descrição" />
        <View style={styles.qtyRow}>
          <TextInput style={[styles.input, styles.flex1]} value={formStock}
            onChangeText={setFormStock} placeholder="Estoque" keyboardType="numeric" />
          <TextInput style={[styles.input, styles.flex1]} value={formCommission}
            onChangeText={setFormCommission} placeholder="Comissão afiliado %" keyboardType="numeric" />
          <TouchableOpacity onPress={() => setFormFreeShipping(!formFreeShipping)}
            style={[styles.chip, formFreeShipping && styles.chipActive]}>
            <Text style={[styles.chipText, formFreeShipping && styles.chipTextActive]}>
              Frete grátis
            </Text>
          </TouchableOpacity>
        </View>
        <TouchableOpacity style={styles.primaryBtn} onPress={saveProduct}>
          <Text style={styles.primaryBtnText}>
            {editingId ? 'Salvar alterações' : 'Publicar produto'}
          </Text>
        </TouchableOpacity>
        {editingId && (
          <TouchableOpacity style={styles.secondaryBtn} onPress={resetSellerForm}>
            <Text style={styles.secondaryBtnText}>Cancelar edição</Text>
          </TouchableOpacity>
        )}

        <Text style={styles.section}>Meus produtos ({mine.length})</Text>
        {mine.map((p) => (
          <View key={p.id} style={styles.lineBox}>
            <Text style={styles.body}>
              {p.emoji} {p.name} — {brl(p.price)} {p.active ? '' : '(pausado)'}
            </Text>
            <Text style={styles.muted}>
              {p.category} · {p.sold.toLocaleString('pt-BR')} vendidos · comissão{' '}
              {p.commissionFixed != null
                ? `${brl(p.commissionFixed)}/un.`
                : `${Math.round(p.commissionRate * 100)}%`}
            </Text>
            {market.variantsOf(p.id).map((v) => (
              <View key={v.id} style={styles.qtyRow}>
                <Text style={[styles.body, styles.flex1]}>{v.label}: {v.stock} un.</Text>
                <TouchableOpacity style={styles.qtyBtn} onPress={() => run(() => {
                  market.setStock(v.id, Math.max(0, v.stock - 1));
                  return `Estoque de "${p.name}" (${v.label}) atualizado.`;
                })}><Text style={styles.qtyBtnText}>−</Text></TouchableOpacity>
                <TouchableOpacity style={styles.qtyBtn} onPress={() => run(() => {
                  market.setStock(v.id, v.stock + 1);
                  return `Estoque de "${p.name}" (${v.label}) atualizado.`;
                })}><Text style={styles.qtyBtnText}>+</Text></TouchableOpacity>
              </View>
            ))}
            <View style={styles.wrapRow}>
              <TouchableOpacity style={styles.smallBtn} onPress={() => editProduct(p)}>
                <Text style={styles.smallBtnText}>Editar / comissão</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.smallBtn} onPress={() => run(() => {
                p.active = !p.active;
                return p.active ? `"${p.name}" reativado.` : `"${p.name}" pausado.`;
              })}>
                <Text style={styles.smallBtnText}>{p.active ? 'Pausar' : 'Reativar'}</Text>
              </TouchableOpacity>
            </View>
          </View>
        ))}

        <Text style={styles.section}>Pedidos da loja ({shopOrders.length})</Text>
        {shopOrders.length === 0 && <Text style={styles.muted}>Nenhum pedido da loja ainda.</Text>}
        {shopOrders.map((o) => renderOrder(o, true))}
      </View>
    );
  };

  const renderAffiliate = () => {
    const dash = market.affiliateDashboard(AFFILIATE_ID);
    const catalog = market.search({});
    return (
      <View>
        <Text style={styles.section}>Programa de afiliados · código {AFFILIATE_CODE}</Text>
        <Text style={styles.muted}>
          Divulgue seu link; compras atribuídas (last-click, janela de 30 dias)
          geram comissão pendente, aprovada na entrega. Saque mínimo de R$ 20.
        </Text>
        <View style={styles.kpiRow}>
          {[
            ['Cliques', String(dash.clicks)],
            ['Conversões', String(dash.conversions)],
            ['Taxa de conversão', `${dash.conversionRate}%`],
            ['Pendente', brl(dash.pending)],
            ['Disponível', brl(dash.available)],
            ['Já pago', brl(dash.paid)],
          ].map(([label, value]) => (
            <View key={label} style={styles.kpiBox}>
              <Text style={styles.kpiValue}>{value}</Text>
              <Text style={styles.muted}>{label}</Text>
            </View>
          ))}
        </View>

        <Text style={styles.section}>Gerar link de produto</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.rowScroll}>
          {catalog.map((p) => (
            <TouchableOpacity key={p.id} onPress={() => setLinkProductId(p.id)}
              style={[styles.chip, linkProductId === p.id && styles.chipActive]}>
              <Text style={[styles.chipText, linkProductId === p.id && styles.chipTextActive]}>
                {p.emoji} {p.name.slice(0, 28)}… ·{' '}
                {p.commissionFixed != null
                  ? brl(p.commissionFixed)
                  : `${Math.round(p.commissionRate * 100)}%`}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
        <TouchableOpacity style={styles.primaryBtn} onPress={() => run(() => {
          setGeneratedLink(market.createAffiliateLink(AFFILIATE_ID, { productId: linkProductId }));
          return 'Link de afiliado gerado. Copie e divulgue.';
        })}>
          <Text style={styles.primaryBtnText}>Gerar meu link</Text>
        </TouchableOpacity>
        {generatedLink ? <Text selectable style={styles.linkBox}>{generatedLink}</Text> : null}
        <TouchableOpacity style={styles.secondaryBtn} onPress={() => run(() => {
          market.trackClick(AFFILIATE_CODE, VISITOR_KEY, linkProductId);
          return 'Clique simulado registrado para o visitante do app. A próxima compra da Maria será atribuída a você.';
        })}>
          <Text style={styles.secondaryBtnText}>Simular clique no link</Text>
        </TouchableOpacity>

        <Text style={styles.section}>Meus links ({dash.links.length})</Text>
        {dash.links.map((l) => (
          <Text key={l.id} selectable style={styles.body}>
            🔗 {l.slug}
            {l.productId ? ` — ${market.product(l.productId).name}` : ''}
            {l.shopId ? ` — loja ${market.shop(l.shopId).name}` : ''}
          </Text>
        ))}

        <Text style={styles.section}>Comissões ({dash.commissions.length})</Text>
        {dash.commissions.length === 0 && <Text style={styles.muted}>Nenhuma comissão ainda.</Text>}
        {dash.commissions.map((c) => (
          <View key={c.id} style={styles.lineBox}>
            <Text style={styles.body}>
              {brl(c.amount)} · {c.status} · {market.product(c.productId).name}
            </Text>
            <Text style={styles.muted}>
              Pedido {c.orderId} · {new Date(c.createdAt).toLocaleString('pt-BR')}
            </Text>
          </View>
        ))}

        <Text style={styles.section}>Saque (simulado)</Text>
        <Text style={styles.body}>Saldo disponível: {brl(dash.available)}</Text>
        <TextInput style={styles.input} value={payoutAmount} onChangeText={setPayoutAmount}
          placeholder="Valor do saque (vazio = saldo total)" keyboardType="numeric" />
        <TouchableOpacity style={styles.primaryBtn} onPress={() => run(() => {
          const payout = market.requestPayout(
            AFFILIATE_ID, payoutAmount ? parseNum(payoutAmount) : undefined);
          setPayoutAmount('');
          return `Saque de ${brl(payout.amount)} solicitado (simulado).`;
        })}>
          <Text style={styles.primaryBtnText}>Solicitar saque</Text>
        </TouchableOpacity>
        {dash.payouts.map((po) => (
          <Text key={po.id} style={styles.body}>
            💸 {brl(po.amount)} · {po.status} ·{' '}
            {new Date(po.requestedAt).toLocaleString('pt-BR')}
          </Text>
        ))}
      </View>
    );
  };

  const tabs: { id: Tab; label: string }[] = [
    { id: 'inicio', label: '🏠 Início' },
    { id: 'carrinho', label: `🛒 Carrinho${cartCount ? ` (${cartCount})` : ''}` },
    { id: 'pedidos', label: '📦 Pedidos' },
    { id: 'vender', label: '🏪 Vender' },
    { id: 'afiliado', label: '🤝 Afiliado' },
  ];

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar style="light" />
      <View style={styles.header}>
        <Text style={styles.logo}>🛍️ Lojuna</Text>
        <Text style={styles.headerSub}>compradora demo: Maria · pagamentos simulados</Text>
      </View>
      <View style={styles.topMenu}>
        {tabs.map((t) => (
          <TouchableOpacity key={t.id}
            style={[styles.tabBtn, tab === t.id && !detailId && styles.tabBtnActive]}
            accessibilityRole="button"
            accessibilityState={{ selected: tab === t.id && !detailId }}
            onPress={() => { setTab(t.id); setDetailId(null); }}>
            <Text style={[styles.tabText, tab === t.id && !detailId && styles.tabTextActive]}>
              {t.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
      {msg ? (
        <TouchableOpacity onPress={() => setMsg('')}>
          <Text style={styles.toast}>{msg} ✕</Text>
        </TouchableOpacity>
      ) : null}
      <ScrollView style={styles.content} contentContainerStyle={styles.contentInner}>
        {detailId ? renderDetail() : (
          <>
            {tab === 'inicio' && renderHome()}
            {tab === 'carrinho' && renderCart()}
            {tab === 'pedidos' && renderOrders()}
            {tab === 'vender' && renderSeller()}
            {tab === 'afiliado' && renderAffiliate()}
            <AdSlot format="banner" label="Banner adaptativo AdMob" />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const PRIMARY = '#7c3aed';
const DARK = '#5b21b6';
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#faf5ff' },
  header: { backgroundColor: PRIMARY, paddingHorizontal: 16, paddingVertical: 14 },
  logo: { color: '#fff', fontSize: 26, fontWeight: '800' },
  headerSub: { color: '#ede9fe', fontSize: 12, marginTop: 2 },
  toast: {
    backgroundColor: '#2e1065', color: '#fff', paddingHorizontal: 16,
    paddingVertical: 10, fontSize: 13,
  },
  content: { flex: 1 },
  contentInner: { padding: 14, paddingBottom: 32 },
  search: {
    backgroundColor: '#fff', borderColor: '#ddd6fe', borderWidth: 1,
    borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15,
  },
  rowScroll: { marginVertical: 10 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 6, alignItems: 'center' },
  chip: {
    backgroundColor: '#fff', borderColor: '#ddd6fe', borderWidth: 1,
    borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7, marginRight: 8,
  },
  chipActive: { backgroundColor: PRIMARY, borderColor: DARK },
  chipText: { color: '#6d28d9', fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  section: { fontSize: 18, fontWeight: '800', color: '#2e1065', marginTop: 18, marginBottom: 8 },
  muted: { color: '#64748b', fontSize: 12, marginVertical: 2 },
  body: { color: '#1e1b4b', fontSize: 14, marginVertical: 3 },
  error: { color: '#dc2626', fontSize: 13, marginVertical: 2 },
  link: { color: DARK, fontWeight: '700', fontSize: 14, marginVertical: 4 },
  flashBox: {
    backgroundColor: '#fff', borderColor: '#c4b5fd', borderWidth: 1,
    borderRadius: 16, padding: 12, marginTop: 6,
  },
  flashTitle: { fontSize: 16, fontWeight: '800', color: '#db2777', marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  card: {
    backgroundColor: '#fff', borderRadius: 14, padding: 10,
    width: '48%', flexGrow: 1, borderColor: '#ede9fe', borderWidth: 1,
  },
  cardWide: { width: 200, marginRight: 10 },
  thumb: {
    height: 92, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
  },
  thumbEmoji: { fontSize: 44 },
  badge: {
    position: 'absolute', top: 6, left: 6, backgroundColor: '#db2777', color: '#fff',
    fontSize: 11, fontWeight: '800', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6,
    overflow: 'hidden',
  },
  cardName: { fontSize: 13, fontWeight: '600', color: '#1e1b4b', marginTop: 8, minHeight: 34 },
  oldPrice: { color: '#94a3b8', fontSize: 12, textDecorationLine: 'line-through', marginTop: 4 },
  price: { color: DARK, fontSize: 17, fontWeight: '800', marginVertical: 2 },
  freeShip: { color: '#16a34a', fontSize: 12, fontWeight: '700', marginVertical: 2 },
  smallBtn: {
    backgroundColor: PRIMARY, borderRadius: 10, paddingVertical: 8,
    paddingHorizontal: 12, alignItems: 'center', marginTop: 8, alignSelf: 'flex-start',
  },
  smallBtnText: { color: '#fff', fontWeight: '700', fontSize: 13 },
  primaryBtn: {
    backgroundColor: '#db2777', borderRadius: 12, paddingVertical: 14,
    alignItems: 'center', marginTop: 12,
  },
  primaryBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  secondaryBtn: {
    backgroundColor: '#fff', borderColor: PRIMARY, borderWidth: 1.5, borderRadius: 12,
    paddingVertical: 12, alignItems: 'center', marginTop: 10,
  },
  secondaryBtnText: { color: DARK, fontWeight: '800', fontSize: 14 },
  input: {
    backgroundColor: '#fff', borderColor: '#ddd6fe', borderWidth: 1, borderRadius: 10,
    paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, marginVertical: 5,
  },
  priceInput: { width: 130, marginVertical: 0 },
  flex1: { flex: 1 },
  detailBox: { backgroundColor: '#fff', borderRadius: 16, padding: 16 },
  detailThumb: { height: 200, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  detailEmoji: { fontSize: 96 },
  detailName: { fontSize: 20, fontWeight: '800', color: '#1e1b4b', marginTop: 12 },
  detailPrice: { color: DARK, fontSize: 24, fontWeight: '800', marginVertical: 4 },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 6 },
  qtyBtn: {
    backgroundColor: '#ede9fe', borderRadius: 8, width: 34, height: 34,
    alignItems: 'center', justifyContent: 'center',
  },
  qtyBtnText: { color: DARK, fontSize: 18, fontWeight: '800' },
  reviewBox: {
    backgroundColor: '#faf5ff', borderRadius: 10, padding: 10, marginVertical: 4,
  },
  lineBox: {
    backgroundColor: '#fff', borderRadius: 14, padding: 12, marginVertical: 5,
    borderColor: '#ede9fe', borderWidth: 1,
  },
  summaryBox: {
    backgroundColor: '#fff', borderRadius: 14, padding: 14, marginTop: 14,
    borderColor: '#ddd6fe', borderWidth: 1,
  },
  kpiRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginVertical: 6 },
  kpiBox: {
    backgroundColor: '#fff', borderRadius: 14, padding: 12, width: '31%', flexGrow: 1,
    borderColor: '#ede9fe', borderWidth: 1, alignItems: 'center',
  },
  kpiValue: { color: DARK, fontSize: 16, fontWeight: '800' },
  linkBox: {
    backgroundColor: '#ede9fe', color: '#6d28d9', borderRadius: 10, padding: 12,
    fontSize: 13, marginTop: 10,
  },
  topMenu: {
    flexDirection: 'row', backgroundColor: '#fff', borderBottomColor: '#ddd6fe',
    borderBottomWidth: 1, paddingHorizontal: 6, paddingVertical: 6, gap: 2,
  },
  tabBtn: {
    flex: 1, alignItems: 'center', justifyContent: 'center',
    paddingVertical: 8, paddingHorizontal: 2, borderRadius: 999,
  },
  tabBtnActive: { backgroundColor: '#ede9fe' },
  tabText: { color: '#64748b', fontSize: 11, fontWeight: '600', textAlign: 'center' },
  tabTextActive: { color: DARK, fontWeight: '800' },
});
