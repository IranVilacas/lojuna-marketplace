/**
 * Lojuna — núcleo de domínio do marketplace + programa de afiliados.
 *
 * Identidade própria (nome, cores e produtos fictícios). Sem copiar marca,
 * textos ou ativos de nenhuma loja existente. Pagamentos são simulados.
 *
 * Este módulo é lógica pura e tipada, compartilhada pelo app (Expo:
 * Android/iOS/web), pela API HTTP (server/index.ts) e pelos testes.
 * Em produção, o mesmo modelo é persistido no PostgreSQL (db/schema.sql),
 * com transações e `SELECT ... FOR UPDATE` no fechamento do pedido.
 */

// ---------------------------------------------------------------------------
// Tipos / entidades (espelham as tabelas do PostgreSQL)
// ---------------------------------------------------------------------------

export type Role = 'comprador' | 'vendedor' | 'afiliado' | 'admin';
export type OrderStatus =
  | 'aguardando_pagamento' | 'em_preparacao' | 'enviado'
  | 'entregue' | 'cancelado' | 'reembolsado';
export type CommissionStatus = 'pendente' | 'aprovada' | 'paga' | 'cancelada';
export type PayoutStatus = 'solicitado' | 'aprovado' | 'pago' | 'recusado';
export type PaymentMethod = 'Pix' | 'Cartão de crédito' | 'Boleto';

export interface User { id: string; name: string; email: string; roles: Role[]; }
export interface Shop { id: string; ownerId: string; name: string; rating: number; city: string; }
export interface ProductVariant {
  id: string; productId: string; label: string; // ex.: "Preto · 42"
  priceDelta: number; stock: number;
}
export interface Product {
  id: string; shopId: string; name: string; category: string;
  price: number; oldPrice?: number; emoji: string; color: string;
  description: string; freeShipping: boolean; sold: number;
  /** Comissão do afiliado: percentual (0–1) OU valor fixo por unidade. */
  commissionRate: number; commissionFixed?: number;
  flashEndsAt?: string; // ISO; presente = Oferta Relâmpago
  active: boolean;
}
export interface Coupon { code: string; rate: number; freeShipping?: boolean; }
export interface Review {
  id: string; productId: string; userId: string; author: string;
  rating: number; comment: string; createdAt: string;
}
export interface CartItem { productId: string; variantId?: string; qty: number; selected: boolean; }
export interface OrderItem {
  productId: string; variantId?: string; qty: number; unitPrice: number; shopId: string;
}
export interface Order {
  id: string; buyerId: string; items: OrderItem[];
  subtotal: number; discount: number; shipping: number; total: number;
  method: PaymentMethod; coupon?: string; status: OrderStatus;
  affiliateId?: string; createdAt: string; history: { status: OrderStatus; at: string }[];
}
export interface AffiliateProfile {
  id: string; userId: string; code: string; active: boolean; createdAt: string;
}
export interface AffiliateLink {
  id: string; affiliateId: string; productId?: string; shopId?: string;
  slug: string; createdAt: string;
}
export interface AffiliateClick {
  id: string; linkId: string; affiliateId: string; visitorKey: string; at: string;
}
export interface AffiliateCommission {
  id: string; affiliateId: string; orderId: string; productId: string;
  amount: number; status: CommissionStatus; createdAt: string; updatedAt: string;
}
export interface AffiliatePayout {
  id: string; affiliateId: string; amount: number; status: PayoutStatus;
  requestedAt: string;
}

export interface Database {
  users: User[]; shops: Shop[]; products: Product[]; variants: ProductVariant[];
  coupons: Coupon[]; reviews: Review[]; orders: Order[];
  affiliates: AffiliateProfile[]; links: AffiliateLink[]; clicks: AffiliateClick[];
  commissions: AffiliateCommission[]; payouts: AffiliatePayout[];
}

export const CATEGORIES = ['Todos', 'Eletrônicos', 'Casa', 'Moda', 'Beleza', 'Esporte', 'Games'];
export const FREE_SHIPPING_MIN = 199;
export const SHIPPING_FEE = 19.9;
/** Janela de atribuição do afiliado (last-click), em dias. Configurável. */
export const ATTRIBUTION_WINDOW_DAYS = 30;
export const MIN_PAYOUT = 20;

export const brl = (v: number) =>
  v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const round2 = (v: number) => Math.round(v * 100) / 100;
const norm = (s: string) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// ---------------------------------------------------------------------------
// Seed (dados de exemplo: produtos, ofertas, pedidos, cliques e comissões)
// ---------------------------------------------------------------------------

export function seedDatabase(now = new Date()): Database {
  const flash = new Date(now.getTime() + 5 * 3600_000).toISOString();
  const users: User[] = [
    { id: 'u1', name: 'Iran Vilacas', email: 'iran@exemplo.com', roles: ['comprador', 'vendedor', 'afiliado'] },
    { id: 'u2', name: 'Maria Compradora', email: 'maria@exemplo.com', roles: ['comprador'] },
    { id: 'u3', name: 'Loja TechBrasil', email: 'contato@techbrasil.exemplo.com', roles: ['vendedor'] },
    { id: 'u4', name: 'Admin Lojuna', email: 'admin@lojuna.exemplo.com', roles: ['admin'] },
  ];
  const shops: Shop[] = [
    { id: 's1', ownerId: 'u3', name: 'TechBrasil Oficial', rating: 4.9, city: 'São Paulo/SP' },
    { id: 's2', ownerId: 'u1', name: 'Minha Loja Lojuna', rating: 4.8, city: 'Rio das Ostras/RJ' },
    { id: 's3', ownerId: 'u3', name: 'Casa & Lar', rating: 4.7, city: 'Curitiba/PR' },
    { id: 's4', ownerId: 'u3', name: 'GameZone', rating: 4.8, city: 'Belo Horizonte/MG' },
  ];
  const products: Product[] = [
    { id: 'p1', shopId: 's1', name: 'Fone Bluetooth Pro com cancelamento de ruído', category: 'Eletrônicos', price: 189.9, oldPrice: 299.9, emoji: '🎧', color: '#f97316', description: 'Bluetooth 5.3, 40h de bateria, microfone duplo e estojo de carga rápida.', freeShipping: true, sold: 12400, commissionRate: 0.08, flashEndsAt: flash, active: true },
    { id: 'p2', shopId: 's1', name: 'Smartwatch Fit tela AMOLED pulseira esportiva', category: 'Eletrônicos', price: 249, oldPrice: 399, emoji: '⌚', color: '#7c3aed', description: 'Monitora sono, batimentos e treinos. Resistente à água.', freeShipping: true, sold: 8300, commissionRate: 0.1, flashEndsAt: flash, active: true },
    { id: 'p3', shopId: 's3', name: 'Air fryer digital 5L antiaderente', category: 'Casa', price: 379.9, oldPrice: 549.9, emoji: '🍟', color: '#b45309', description: '8 receitas programadas, cesto removível e desligamento automático.', freeShipping: true, sold: 21000, commissionRate: 0.06, active: true },
    { id: 'p4', shopId: 's3', name: 'Jogo de panelas antiaderentes 10 peças', category: 'Casa', price: 289.9, emoji: '🍳', color: '#be123c', description: 'Revestimento cerâmico, tampas de vidro e cabos antitérmicos.', freeShipping: false, sold: 5400, commissionRate: 0.05, active: true },
    { id: 'p5', shopId: 's2', name: 'Tênis corrida leve amortecimento responsivo', category: 'Esporte', price: 219.9, oldPrice: 349.9, emoji: '👟', color: '#0369a1', description: 'Cabedal respirável e solado de borracha para treinos diários.', freeShipping: true, sold: 9800, commissionRate: 0.12, flashEndsAt: flash, active: true },
    { id: 'p6', shopId: 's2', name: 'Camiseta básica algodão kit 3 unidades', category: 'Moda', price: 79.9, oldPrice: 119.9, emoji: '👕', color: '#15803d', description: 'Algodão penteado, modelagem regular, cores sortidas.', freeShipping: false, sold: 31000, commissionRate: 0.15, active: true },
    { id: 'p7', shopId: 's2', name: 'Mochila urbana impermeável porta-notebook 15"', category: 'Moda', price: 139.9, emoji: '🎒', color: '#334155', description: 'Bolso antifurto, saída USB e compartimento acolchoado.', freeShipping: true, sold: 6700, commissionRate: 0, commissionFixed: 12, active: true },
    { id: 'p8', shopId: 's3', name: 'Kit skincare vitamina C + hidratante', category: 'Beleza', price: 99.9, oldPrice: 159.9, emoji: '🧴', color: '#db2777', description: 'Sérum antioxidante e hidratante facial para todos os tipos de pele.', freeShipping: true, sold: 15200, commissionRate: 0.2, active: true },
    { id: 'p9', shopId: 's3', name: 'Perfume cítrico 100ml longa duração', category: 'Beleza', price: 329, emoji: '🌸', color: '#9333ea', description: 'Fragrância fresca de longa duração, frasco de vidro.', freeShipping: true, sold: 4200, commissionRate: 0.07, active: true },
    { id: 'p10', shopId: 's4', name: 'Controle sem fio compatível PC e celular', category: 'Games', price: 179.9, oldPrice: 259.9, emoji: '🎮', color: '#1d4ed8', description: 'Vibração dupla, bateria recarregável e baixa latência.', freeShipping: true, sold: 11800, commissionRate: 0.09, flashEndsAt: flash, active: true },
    { id: 'p11', shopId: 's4', name: 'Teclado mecânico RGB switch silencioso', category: 'Games', price: 229.9, emoji: '⌨️', color: '#0e7490', description: 'Layout ABNT2, keycaps PBT e iluminação personalizável.', freeShipping: false, sold: 7600, commissionRate: 0.09, active: true },
    { id: 'p12', shopId: 's2', name: 'Bicicleta ergométrica dobrável com monitor', category: 'Esporte', price: 899, oldPrice: 1299, emoji: '🚲', color: '#c2410c', description: '8 níveis de resistência, monitor de calorias e rodas de transporte.', freeShipping: true, sold: 1900, commissionRate: 0.04, active: true },
  ];
  const variants: ProductVariant[] = [
    { id: 'v1', productId: 'p1', label: 'Preto', priceDelta: 0, stock: 42 },
    { id: 'v2', productId: 'p1', label: 'Branco', priceDelta: 10, stock: 15 },
    { id: 'v3', productId: 'p5', label: 'Preto · 40', priceDelta: 0, stock: 20 },
    { id: 'v4', productId: 'p5', label: 'Preto · 42', priceDelta: 0, stock: 25 },
    { id: 'v5', productId: 'p5', label: 'Azul · 42', priceDelta: 15, stock: 15 },
    { id: 'v6', productId: 'p6', label: 'P', priceDelta: 0, stock: 80 },
    { id: 'v7', productId: 'p6', label: 'M', priceDelta: 0, stock: 70 },
    { id: 'v8', productId: 'p6', label: 'G', priceDelta: 0, stock: 50 },
    ...products.filter((p) => !['p1', 'p5', 'p6'].includes(p.id)).map((p, i) => ({
      id: `v${10 + i}`, productId: p.id, label: 'Padrão', priceDelta: 0,
      stock: [25, 18, 30, 45, 80, 12, 55, 28, 7][i] ?? 10,
    })),
  ];
  const reviews: Review[] = [
    { id: 'r1', productId: 'p1', userId: 'u2', author: 'Maria C.', rating: 5, comment: 'Som excelente e bateria dura muito.', createdAt: now.toISOString() },
    { id: 'r2', productId: 'p1', userId: 'u1', author: 'Iran V.', rating: 4, comment: 'Bom custo-benefício, chegou rápido.', createdAt: now.toISOString() },
    { id: 'r3', productId: 'p3', userId: 'u2', author: 'Maria C.', rating: 5, comment: 'Uso todo dia, muito prática.', createdAt: now.toISOString() },
    { id: 'r4', productId: 'p5', userId: 'u2', author: 'Maria C.', rating: 5, comment: 'Leve e confortável para correr.', createdAt: now.toISOString() },
  ];
  const affiliates: AffiliateProfile[] = [
    { id: 'a1', userId: 'u1', code: 'IRAN10', active: true, createdAt: now.toISOString() },
  ];
  const links: AffiliateLink[] = [
    { id: 'l1', affiliateId: 'a1', productId: 'p1', slug: 'IRAN10-p1', createdAt: now.toISOString() },
    { id: 'l2', affiliateId: 'a1', shopId: 's1', slug: 'IRAN10-techbrasil', createdAt: now.toISOString() },
  ];
  const clicks: AffiliateClick[] = Array.from({ length: 24 }, (_, i) => ({
    id: `c${i + 1}`, linkId: i % 3 ? 'l1' : 'l2', affiliateId: 'a1',
    visitorKey: `visitante-${i + 1}`,
    at: new Date(now.getTime() - (i + 1) * 3600_000).toISOString(),
  }));
  return {
    users, shops, products, variants, reviews, affiliates, links, clicks,
    coupons: [
      { code: 'BEMVINDO10', rate: 0.1 },
      { code: 'LOJUNA20', rate: 0.2 },
      { code: 'FRETEGRATIS', rate: 0, freeShipping: true },
    ],
    // Pedido de exemplo já entregue, com comissão aprovada do afiliado a1.
    orders: [{
      id: 'LJSEED001', buyerId: 'u2',
      items: [{ productId: 'p1', variantId: 'v1', qty: 2, unitPrice: 189.9, shopId: 's1' }],
      subtotal: 379.8, discount: 0, shipping: 0, total: 379.8, method: 'Pix',
      status: 'entregue', affiliateId: 'a1',
      createdAt: new Date(now.getTime() - 3 * 86400_000).toISOString(),
      history: [
        { status: 'em_preparacao', at: new Date(now.getTime() - 3 * 86400_000).toISOString() },
        { status: 'enviado', at: new Date(now.getTime() - 2 * 86400_000).toISOString() },
        { status: 'entregue', at: new Date(now.getTime() - 86400_000).toISOString() },
      ],
    }],
    commissions: [{
      id: 'cm-seed-1', affiliateId: 'a1', orderId: 'LJSEED001', productId: 'p1',
      amount: 30.38, status: 'aprovada', // 2 × R$ 189,90 × 8%
      createdAt: new Date(now.getTime() - 3 * 86400_000).toISOString(),
      updatedAt: new Date(now.getTime() - 86400_000).toISOString(),
    }],
    payouts: [],
  };
}

// ---------------------------------------------------------------------------
// Loja (store) com regras de negócio
// ---------------------------------------------------------------------------

let seq = 1000;
const nextId = (prefix: string) => `${prefix}${++seq}`;

export class Marketplace {
  db: Database;
  constructor(db: Database = seedDatabase()) { this.db = db; }

  // ---- Vitrine & descoberta -------------------------------------------------
  product(id: string): Product {
    const p = this.db.products.find((x) => x.id === id);
    if (!p) throw new Error('Produto não encontrado');
    return p;
  }
  shop(id: string): Shop {
    const s = this.db.shops.find((x) => x.id === id);
    if (!s) throw new Error('Loja não encontrada');
    return s;
  }
  variantsOf(productId: string): ProductVariant[] {
    return this.db.variants.filter((v) => v.productId === productId);
  }
  stockOf(productId: string, variantId?: string): number {
    const vs = this.variantsOf(productId);
    if (variantId) return vs.find((v) => v.id === variantId)?.stock ?? 0;
    return vs.reduce((s, v) => s + v.stock, 0);
  }
  unitPrice(productId: string, variantId?: string): number {
    const p = this.product(productId);
    const v = this.variantsOf(productId).find((x) => x.id === variantId);
    return round2(p.price + (v?.priceDelta ?? 0));
  }
  ratingOf(productId: string): { average: number; count: number } {
    const rs = this.db.reviews.filter((r) => r.productId === productId);
    if (!rs.length) return { average: 0, count: 0 };
    return { average: round2(rs.reduce((s, r) => s + r.rating, 0) / rs.length), count: rs.length };
  }
  search(opts: {
    query?: string; category?: string; minPrice?: number; maxPrice?: number;
    minRating?: number; onlyFreeShipping?: boolean; onlyCoupon?: boolean;
    sort?: 'relevancia' | 'menor' | 'maior' | 'avaliacao' | 'vendidos';
  } = {}): Product[] {
    const q = norm((opts.query ?? '').trim());
    let list = this.db.products.filter((p) => p.active &&
      (!opts.category || opts.category === 'Todos' || p.category === opts.category) &&
      (!q || norm(`${p.name} ${p.category} ${this.shop(p.shopId).name}`).includes(q)) &&
      (opts.minPrice == null || p.price >= opts.minPrice) &&
      (opts.maxPrice == null || p.price <= opts.maxPrice) &&
      (opts.minRating == null || this.ratingOf(p.id).average >= opts.minRating) &&
      (!opts.onlyFreeShipping || p.freeShipping) &&
      (!opts.onlyCoupon || !!p.oldPrice));
    const by = {
      relevancia: (a: Product, b: Product) => b.sold - a.sold,
      vendidos: (a: Product, b: Product) => b.sold - a.sold,
      menor: (a: Product, b: Product) => a.price - b.price,
      maior: (a: Product, b: Product) => b.price - a.price,
      avaliacao: (a: Product, b: Product) =>
        this.ratingOf(b.id).average - this.ratingOf(a.id).average,
    }[opts.sort ?? 'relevancia'];
    return [...list].sort(by);
  }
  flashDeals(now = new Date()): Product[] {
    return this.db.products.filter(
      (p) => p.active && p.flashEndsAt && new Date(p.flashEndsAt) > now);
  }

  // ---- Carrinho e checkout ----------------------------------------------------
  addToCart(cart: CartItem[], productId: string, variantId?: string, qty = 1): CartItem[] {
    const stock = this.stockOf(productId, variantId);
    if (stock <= 0) throw new Error('Produto sem estoque');
    const key = (i: CartItem) => i.productId === productId && i.variantId === variantId;
    const cur = cart.find(key);
    const next = Math.min(stock, (cur?.qty ?? 0) + qty);
    if (next <= 0) return cart.filter((i) => !key(i));
    return cur
      ? cart.map((i) => (key(i) ? { ...i, qty: next } : i))
      : [...cart, { productId, variantId, qty: next, selected: true }];
  }
  cartTotals(cart: CartItem[], couponCode = '') {
    const selected = cart.filter((i) => i.selected);
    const subtotal = round2(selected.reduce(
      (s, i) => s + this.unitPrice(i.productId, i.variantId) * i.qty, 0));
    const coupon = this.db.coupons.find(
      (c) => c.code === couponCode.trim().toUpperCase());
    const discount = round2(subtotal * (coupon?.rate ?? 0));
    const allFree = selected.length > 0 &&
      selected.every((i) => this.product(i.productId).freeShipping);
    const shipping = !selected.length || allFree || coupon?.freeShipping ||
      subtotal - discount >= FREE_SHIPPING_MIN ? 0 : SHIPPING_FEE;
    return {
      subtotal, discount, shipping,
      total: round2(subtotal - discount + shipping),
      count: selected.reduce((s, i) => s + i.qty, 0),
      couponValid: !couponCode || !!coupon,
    };
  }
  shippingQuote(cep: string): { fee: number; days: number } {
    if (!/^\d{5}-?\d{3}$/.test(cep.trim())) throw new Error('CEP inválido (ex.: 28890-000)');
    const region = Number(cep.replace(/\D/g, '')[0]);
    return { fee: SHIPPING_FEE, days: region <= 3 ? 3 : region <= 6 ? 5 : 8 };
  }

  /**
   * Fecha o pedido: valida estoque (transacional em produção), baixa o
   * estoque, atribui o afiliado válido (last-click dentro da janela, sem
   * auto-afiliação) e gera as comissões como `pendente`.
   */
  checkout(opts: {
    buyerId: string; cart: CartItem[]; method: PaymentMethod;
    coupon?: string; affiliateCode?: string; visitorKey?: string; now?: Date;
  }): Order {
    const now = opts.now ?? new Date();
    const selected = opts.cart.filter((i) => i.selected && i.qty > 0);
    if (!selected.length) throw new Error('Carrinho vazio ou nenhum item selecionado');
    if (!['Pix', 'Cartão de crédito', 'Boleto'].includes(opts.method))
      throw new Error('Forma de pagamento inválida');
    // Valida TODO o estoque antes de baixar qualquer item (atomicidade).
    for (const i of selected) {
      if (i.qty > this.stockOf(i.productId, i.variantId))
        throw new Error(`Estoque insuficiente: ${this.product(i.productId).name}`);
    }
    const totals = this.cartTotals(opts.cart, opts.coupon ?? '');
    const affiliate = this.resolveAttribution(opts.buyerId, opts.affiliateCode, opts.visitorKey, now);
    const order: Order = {
      id: 'LJ' + now.getTime().toString(36).toUpperCase() + seq,
      buyerId: opts.buyerId,
      items: selected.map((i) => ({
        productId: i.productId, variantId: i.variantId, qty: i.qty,
        unitPrice: this.unitPrice(i.productId, i.variantId),
        shopId: this.product(i.productId).shopId,
      })),
      subtotal: totals.subtotal, discount: totals.discount,
      shipping: totals.shipping, total: totals.total, method: opts.method,
      coupon: opts.coupon?.trim().toUpperCase() || undefined,
      status: opts.method === 'Boleto' ? 'aguardando_pagamento' : 'em_preparacao',
      affiliateId: affiliate?.id, createdAt: now.toISOString(),
      history: [{
        status: opts.method === 'Boleto' ? 'aguardando_pagamento' : 'em_preparacao',
        at: now.toISOString(),
      }],
    };
    for (const i of selected) this.decrementStock(i.productId, i.variantId, i.qty);
    this.db.orders.unshift(order);
    if (affiliate && order.status !== 'aguardando_pagamento')
      this.generateCommissions(order, now);
    return order;
  }
  private decrementStock(productId: string, variantId: string | undefined, qty: number) {
    let remaining = qty;
    for (const v of this.variantsOf(productId)) {
      if (variantId && v.id !== variantId) continue;
      const take = Math.min(v.stock, remaining);
      v.stock -= take; remaining -= take;
      if (!remaining) break;
    }
    if (remaining > 0) throw new Error('Estoque insuficiente');
  }
  private restoreStock(order: Order) {
    for (const i of order.items) {
      const v = this.variantsOf(i.productId).find((x) => x.id === i.variantId)
        ?? this.variantsOf(i.productId)[0];
      if (v) v.stock += i.qty;
    }
  }

  // ---- Pedidos (comprador e vendedor) ----------------------------------------
  ordersOfBuyer(buyerId: string): Order[] {
    return this.db.orders.filter((o) => o.buyerId === buyerId);
  }
  ordersOfShop(shopId: string): Order[] {
    return this.db.orders.filter((o) => o.items.some((i) => i.shopId === shopId));
  }
  private setStatus(order: Order, status: OrderStatus, now: Date) {
    order.status = status;
    order.history.push({ status, at: now.toISOString() });
  }
  /** Vendedor/admin avança o status; entrega aprova comissões pendentes. */
  updateOrderStatus(orderId: string, status: OrderStatus, now = new Date()): Order {
    const order = this.db.orders.find((o) => o.id === orderId);
    if (!order) throw new Error('Pedido não encontrado');
    const flow: Record<OrderStatus, OrderStatus[]> = {
      aguardando_pagamento: ['em_preparacao', 'cancelado'],
      em_preparacao: ['enviado', 'cancelado'],
      enviado: ['entregue'],
      entregue: ['reembolsado'],
      cancelado: [], reembolsado: [],
    };
    if (!flow[order.status].includes(status))
      throw new Error(`Transição inválida: ${order.status} → ${status}`);
    if (status === 'em_preparacao' && order.affiliateId &&
        !this.db.commissions.some((c) => c.orderId === order.id))
      this.generateCommissions(order, now); // boleto pago
    if (status === 'cancelado' || status === 'reembolsado') {
      this.restoreStock(order);
      for (const c of this.db.commissions.filter((x) => x.orderId === order.id)) {
        if (c.status === 'pendente' || c.status === 'aprovada') {
          c.status = 'cancelada'; c.updatedAt = now.toISOString();
        }
      }
    }
    if (status === 'entregue') {
      for (const c of this.db.commissions.filter((x) => x.orderId === order.id)) {
        if (c.status === 'pendente') { c.status = 'aprovada'; c.updatedAt = now.toISOString(); }
      }
    }
    this.setStatus(order, status, now);
    return order;
  }
  addReview(productId: string, userId: string, rating: number, comment: string): Review {
    this.product(productId);
    if (rating < 1 || rating > 5) throw new Error('Nota deve ser de 1 a 5');
    const user = this.db.users.find((u) => u.id === userId);
    const review: Review = {
      id: nextId('r'), productId, userId, author: user?.name ?? 'Cliente',
      rating, comment: comment.trim(), createdAt: new Date().toISOString(),
    };
    this.db.reviews.unshift(review);
    return review;
  }

  // ---- Vendedor ----------------------------------------------------------------
  upsertProduct(shopId: string, data: Partial<Product> & { name: string; price: number },
                stock = 10): Product {
    this.shop(shopId);
    if (data.price <= 0) throw new Error('Preço deve ser positivo');
    if (data.id) {
      const p = this.product(data.id);
      Object.assign(p, data, { shopId });
      return p;
    }
    const p: Product = {
      id: nextId('p'), shopId, category: 'Eletrônicos', emoji: '🛍️',
      color: '#f97316', description: '', freeShipping: false, sold: 0,
      commissionRate: 0.1, active: true, ...data,
    };
    this.db.products.unshift(p);
    this.db.variants.push({
      id: nextId('v'), productId: p.id, label: 'Padrão', priceDelta: 0, stock,
    });
    return p;
  }
  setStock(variantId: string, stock: number) {
    const v = this.db.variants.find((x) => x.id === variantId);
    if (!v) throw new Error('Variação não encontrada');
    if (stock < 0) throw new Error('Estoque não pode ser negativo');
    v.stock = stock;
  }
  /** Vendedor/admin configura a comissão de afiliado do produto. */
  setCommission(productId: string, rate: number, fixed?: number) {
    const p = this.product(productId);
    if (rate < 0 || rate > 0.5) throw new Error('Taxa deve estar entre 0% e 50%');
    p.commissionRate = rate;
    p.commissionFixed = fixed;
  }
  sellerMetrics(shopId: string) {
    const orders = this.ordersOfShop(shopId).filter(
      (o) => !['cancelado', 'reembolsado'].includes(o.status));
    const revenue = round2(orders.reduce((s, o) => s + o.items
      .filter((i) => i.shopId === shopId)
      .reduce((a, i) => a + i.unitPrice * i.qty, 0), 0));
    const commissions = round2(this.db.commissions
      .filter((c) => c.status !== 'cancelada' &&
        this.product(c.productId).shopId === shopId)
      .reduce((s, c) => s + c.amount, 0));
    return {
      orders: orders.length, revenue, commissions,
      products: this.db.products.filter((p) => p.shopId === shopId && p.active).length,
      unitsSold: orders.reduce((s, o) => s + o.items
        .filter((i) => i.shopId === shopId).reduce((a, i) => a + i.qty, 0), 0),
    };
  }

  // ---- Afiliados -----------------------------------------------------------------
  activateAffiliate(userId: string, code?: string): AffiliateProfile {
    const existing = this.db.affiliates.find((a) => a.userId === userId);
    if (existing) { existing.active = true; return existing; }
    const user = this.db.users.find((u) => u.id === userId);
    if (!user) throw new Error('Usuário não encontrado');
    const finalCode = (code ?? user.name.split(' ')[0] + '10').toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    if (this.db.affiliates.some((a) => a.code === finalCode))
      throw new Error('Código de afiliado já existe');
    if (!user.roles.includes('afiliado')) user.roles.push('afiliado');
    const profile: AffiliateProfile = {
      id: nextId('a'), userId, code: finalCode, active: true,
      createdAt: new Date().toISOString(),
    };
    this.db.affiliates.push(profile);
    return profile;
  }
  affiliateByCode(code: string): AffiliateProfile | undefined {
    return this.db.affiliates.find(
      (a) => a.active && a.code === code.trim().toUpperCase());
  }
  createAffiliateLink(affiliateId: string, target: { productId?: string; shopId?: string },
                      baseUrl = 'https://iranvilacas.github.io/lojuna-marketplace/'): string {
    const aff = this.db.affiliates.find((a) => a.id === affiliateId && a.active);
    if (!aff) throw new Error('Afiliado não encontrado ou inativo');
    const slug = `${aff.code}-${target.productId ?? target.shopId ?? 'loja'}`;
    if (!this.db.links.some((l) => l.slug === slug)) {
      this.db.links.push({
        id: nextId('l'), affiliateId, ...target, slug,
        createdAt: new Date().toISOString(),
      });
    }
    const params = new URLSearchParams({ ref: aff.code });
    if (target.productId) params.set('produto', target.productId);
    if (target.shopId) params.set('loja', target.shopId);
    return `${baseUrl}?${params.toString()}`;
  }
  /** Registra o clique no link (?ref=CODIGO) e devolve a referência a persistir. */
  trackClick(code: string, visitorKey: string, productId?: string, now = new Date()): AffiliateClick {
    const aff = this.affiliateByCode(code);
    if (!aff) throw new Error('Código de afiliado inválido');
    let link = this.db.links.find(
      (l) => l.affiliateId === aff.id && l.productId === productId);
    if (!link) {
      link = {
        id: nextId('l'), affiliateId: aff.id, productId,
        slug: `${aff.code}-${productId ?? 'loja'}`, createdAt: now.toISOString(),
      };
      this.db.links.push(link);
    }
    const click: AffiliateClick = {
      id: nextId('c'), linkId: link.id, affiliateId: aff.id, visitorKey,
      at: now.toISOString(),
    };
    this.db.clicks.push(click);
    return click;
  }
  /**
   * Atribuição last-click: vale o código informado no checkout ou o clique
   * mais recente do visitante dentro da janela. Auto-afiliação é bloqueada.
   */
  resolveAttribution(buyerId: string, code?: string, visitorKey?: string,
                     now = new Date()): AffiliateProfile | undefined {
    let aff = code ? this.affiliateByCode(code) : undefined;
    if (!aff && visitorKey) {
      const since = now.getTime() - ATTRIBUTION_WINDOW_DAYS * 86400_000;
      const last = [...this.db.clicks]
        .filter((c) => c.visitorKey === visitorKey && new Date(c.at).getTime() >= since)
        .sort((a, b) => +new Date(b.at) - +new Date(a.at))[0];
      if (last) aff = this.db.affiliates.find((a) => a.id === last.affiliateId && a.active);
    }
    if (aff && aff.userId === buyerId) return undefined; // sem auto-afiliação
    return aff;
  }
  private generateCommissions(order: Order, now: Date) {
    if (!order.affiliateId) return;
    for (const item of order.items) {
      const p = this.product(item.productId);
      const amount = p.commissionFixed != null
        ? round2(p.commissionFixed * item.qty)
        : round2(item.unitPrice * item.qty * p.commissionRate);
      if (amount <= 0) continue;
      this.db.commissions.unshift({
        id: nextId('cm'), affiliateId: order.affiliateId, orderId: order.id,
        productId: item.productId, amount, status: 'pendente',
        createdAt: now.toISOString(), updatedAt: now.toISOString(),
      });
    }
  }
  affiliateDashboard(affiliateId: string) {
    const clicks = this.db.clicks.filter((c) => c.affiliateId === affiliateId).length;
    const commissions = this.db.commissions.filter((c) => c.affiliateId === affiliateId);
    const orders = new Set(commissions.map((c) => c.orderId)).size;
    const sum = (status: CommissionStatus) => round2(commissions
      .filter((c) => c.status === status).reduce((s, c) => s + c.amount, 0));
    return {
      clicks, conversions: orders,
      conversionRate: clicks ? round2((orders / clicks) * 100) : 0,
      pending: sum('pendente'), available: sum('aprovada'),
      paid: sum('paga'), cancelled: sum('cancelada'),
      commissions,
      payouts: this.db.payouts.filter((p) => p.affiliateId === affiliateId),
      links: this.db.links.filter((l) => l.affiliateId === affiliateId),
    };
  }
  requestPayout(affiliateId: string, amount?: number): AffiliatePayout {
    const { available } = this.affiliateDashboard(affiliateId);
    const value = round2(amount ?? available);
    if (value < MIN_PAYOUT) throw new Error(`Saque mínimo de ${brl(MIN_PAYOUT)}`);
    if (value > available) throw new Error('Saldo disponível insuficiente');
    // Reserva o saldo: comissões aprovadas viram `paga` até o valor do saque.
    let remaining = value;
    for (const c of this.db.commissions.filter(
      (x) => x.affiliateId === affiliateId && x.status === 'aprovada')) {
      if (remaining <= 0) break;
      if (c.amount <= remaining) { c.status = 'paga'; remaining = round2(remaining - c.amount); }
    }
    const payout: AffiliatePayout = {
      id: nextId('po'), affiliateId, amount: value, status: 'solicitado',
      requestedAt: new Date().toISOString(),
    };
    this.db.payouts.unshift(payout);
    return payout;
  }
  updatePayout(payoutId: string, status: PayoutStatus): AffiliatePayout {
    const payout = this.db.payouts.find((p) => p.id === payoutId);
    if (!payout) throw new Error('Saque não encontrado');
    payout.status = status;
    return payout;
  }
}

export function validateAddress(name: string, cep: string, address: string): string[] {
  const e: string[] = [];
  if (name.trim().length < 3) e.push('Informe o nome completo');
  if (!/^\d{5}-?\d{3}$/.test(cep.trim())) e.push('CEP inválido (ex.: 28890-000)');
  if (address.trim().length < 8) e.push('Informe rua, número e bairro');
  return e;
}
export const discountPct = (p: Product) =>
  p.oldPrice ? Math.round((1 - p.price / p.oldPrice) * 100) : 0;
