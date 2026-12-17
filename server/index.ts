/**
 * Lojuna API — Node.js + TypeScript, sem dependências (node:http).
 *
 * Expõe o mesmo núcleo de domínio do app (src/marketplace.ts) como REST/JSON,
 * com estado em memória semeado. Em produção: trocar o store em memória por
 * PostgreSQL (db/schema.sql) + ORM, autenticação JWT/sessão e webhook do
 * gateway de pagamento — ver docs/arquitetura.md.
 *
 * Rodar: npm run api   (compila e sobe em http://localhost:3333)
 */
import { createServer, IncomingMessage, ServerResponse } from 'node:http';
import { Marketplace } from '../src/marketplace';

const store = new Marketplace();
const PORT = Number(process.env.PORT ?? 3333);

function send(res: ServerResponse, status: number, body: unknown) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
  });
  res.end(JSON.stringify(body));
}

async function readJson(req: IncomingMessage): Promise<any> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const raw = Buffer.concat(chunks).toString('utf8');
  return raw ? JSON.parse(raw) : {};
}

/** Serializa produto com estoque, avaliação e loja (visão da vitrine). */
const productView = (id: string) => {
  const p = store.product(id);
  return {
    ...p, stock: store.stockOf(id), rating: store.ratingOf(id),
    shop: store.shop(p.shopId), variants: store.variantsOf(id),
    reviews: store.db.reviews.filter((r) => r.productId === id),
  };
};

const routes: {
  method: string; pattern: RegExp;
  handler: (req: IncomingMessage, m: RegExpMatchArray, url: URL) => Promise<unknown>;
}[] = [
  { method: 'GET', pattern: /^\/health$/, handler: async () => ({ ok: true, app: 'lojuna-api' }) },
  {
    method: 'GET', pattern: /^\/products$/,
    handler: async (_req, _m, url) => store.search({
      query: url.searchParams.get('q') ?? undefined,
      category: url.searchParams.get('category') ?? undefined,
      maxPrice: Number(url.searchParams.get('maxPrice')) || undefined,
      minRating: Number(url.searchParams.get('minRating')) || undefined,
      onlyFreeShipping: url.searchParams.get('freeShipping') === '1',
      sort: (url.searchParams.get('sort') as any) ?? 'relevancia',
    }).map((p) => productView(p.id)),
  },
  {
    method: 'GET', pattern: /^\/products\/flash$/,
    handler: async () => store.flashDeals().map((p) => productView(p.id)),
  },
  {
    method: 'GET', pattern: /^\/products\/([\w-]+)$/,
    handler: async (_req, m) => productView(m[1]),
  },
  {
    method: 'POST', pattern: /^\/products$/,
    handler: async (req) => {
      const b = await readJson(req);
      return productView(store.upsertProduct(b.shopId, b, b.stock ?? 10).id);
    },
  },
  {
    method: 'PATCH', pattern: /^\/products\/([\w-]+)\/commission$/,
    handler: async (req, m) => {
      const b = await readJson(req);
      store.setCommission(m[1], b.rate, b.fixed);
      return productView(m[1]);
    },
  },
  {
    method: 'POST', pattern: /^\/products\/([\w-]+)\/reviews$/,
    handler: async (req, m) => {
      const b = await readJson(req);
      return store.addReview(m[1], b.userId, b.rating, b.comment ?? '');
    },
  },
  {
    method: 'POST', pattern: /^\/checkout$/,
    handler: async (req) => {
      const b = await readJson(req);
      // b: { buyerId, cart: [{productId, variantId, qty, selected}], method,
      //      coupon?, affiliateCode?, visitorKey? }
      return store.checkout(b);
    },
  },
  {
    method: 'GET', pattern: /^\/orders\/buyer\/([\w-]+)$/,
    handler: async (_req, m) => store.ordersOfBuyer(m[1]),
  },
  {
    method: 'GET', pattern: /^\/orders\/shop\/([\w-]+)$/,
    handler: async (_req, m) => store.ordersOfShop(m[1]),
  },
  {
    method: 'PATCH', pattern: /^\/orders\/([\w-]+)\/status$/,
    handler: async (req, m) => {
      const b = await readJson(req);
      return store.updateOrderStatus(m[1], b.status);
    },
  },
  {
    method: 'GET', pattern: /^\/seller\/([\w-]+)\/metrics$/,
    handler: async (_req, m) => store.sellerMetrics(m[1]),
  },
  // ---- Afiliados -----------------------------------------------------------
  {
    method: 'POST', pattern: /^\/affiliates$/,
    handler: async (req) => {
      const b = await readJson(req);
      return store.activateAffiliate(b.userId, b.code);
    },
  },
  {
    method: 'POST', pattern: /^\/affiliates\/([\w-]+)\/links$/,
    handler: async (req, m) => {
      const b = await readJson(req);
      return { url: store.createAffiliateLink(m[1], b, b.baseUrl) };
    },
  },
  {
    // Clique no link ?ref=CODIGO — persiste a atribuição (cookie no front).
    method: 'POST', pattern: /^\/affiliates\/click$/,
    handler: async (req) => {
      const b = await readJson(req);
      return store.trackClick(b.code, b.visitorKey, b.productId);
    },
  },
  {
    method: 'GET', pattern: /^\/affiliates\/([\w-]+)\/dashboard$/,
    handler: async (_req, m) => store.affiliateDashboard(m[1]),
  },
  {
    method: 'POST', pattern: /^\/affiliates\/([\w-]+)\/payouts$/,
    handler: async (req, m) => {
      const b = await readJson(req);
      return store.requestPayout(m[1], b.amount);
    },
  },
  {
    method: 'PATCH', pattern: /^\/payouts\/([\w-]+)$/,
    handler: async (req, m) => {
      const b = await readJson(req);
      return store.updatePayout(m[1], b.status);
    },
  },
];

const server = createServer(async (req, res) => {
  if (req.method === 'OPTIONS') return send(res, 204, {});
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const route = routes.find(
    (r) => r.method === req.method && r.pattern.test(url.pathname));
  if (!route) return send(res, 404, { error: 'Rota não encontrada' });
  try {
    const body = await route.handler(req, url.pathname.match(route.pattern)!, url);
    send(res, req.method === 'POST' ? 201 : 200, body);
  } catch (e: any) {
    send(res, 400, { error: e.message ?? 'Erro inesperado' });
  }
});

server.listen(PORT, () => {
  console.log(`🛍️  Lojuna API em http://localhost:${PORT}  (GET /health)`);
});
