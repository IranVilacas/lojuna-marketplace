import express, { type NextFunction, type Request, type Response } from "express";
import cors from "cors";
import { PrismaClient, type OrderStatus } from "@prisma/client";
import { z } from "zod";
import { aggregateItems, canTransition, centsToMoney, commissionCents, isAttributionValid, moneyToCents, orderListWhere, ATTRIBUTION_DAYS } from "./services/affiliate.js";

const prisma = new PrismaClient();
const app = express();
app.use(cors({ origin: process.env.FRONTEND_URL ?? "http://localhost:5173" }));
app.use(express.json({ limit: "100kb" }));

const uuid = z.string().uuid();
const productBody = z.object({
  shopId: uuid, title: z.string().min(3).max(160), description: z.string().max(2000).default(""),
  price: z.coerce.number().positive(), originalPrice: z.coerce.number().positive().optional(),
  stock: z.coerce.number().int().min(0), commissionRate: z.coerce.number().min(0).max(1).default(0.1),
  isFlashSale: z.boolean().default(false), imageUrl: z.string().url().optional(),
});
const orderBody = z.object({
  buyerId: uuid,
  items: z.array(z.object({ productId: uuid, quantity: z.number().int().positive().max(999) })).min(1),
  affiliateCode: z.string().min(3).max(32).optional(),
});
class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
const wrap = (fn: (req: Request, res: Response) => Promise<unknown>) =>
  (req: Request, res: Response, next: NextFunction) => fn(req, res).catch(next);

app.get("/health", (_req, res) => res.json({ ok: true, service: "lojuna-marketplace" }));

app.get("/api/products", wrap(async (req, res) => {
  const { search, flash } = z.object({ search: z.string().max(120).optional(), flash: z.enum(["true","false"]).optional() }).parse(req.query);
  const products = await prisma.product.findMany({
    where: { ...(flash === "true" ? { isFlashSale: true } : {}),
      ...(search ? { title: { contains: search, mode: "insensitive" } } : {}) },
    include: { shop: { select: { id: true, name: true } } },
    orderBy: [{ isFlashSale: "desc" }, { createdAt: "desc" }], take: 100,
  });
  res.json(products);
}));

app.post("/api/products", wrap(async (req, res) => {
  // Autenticação DEMO: x-user-id precisa ser o dono da loja. Em produção: JWT/sessão + RBAC.
  const userId = uuid.parse(req.header("x-user-id"));
  const body = productBody.parse(req.body);
  const shop = await prisma.shop.findUnique({ where: { id: body.shopId } });
  if (!shop) throw new HttpError(404, "Loja não encontrada");
  if (shop.ownerId !== userId) throw new HttpError(403, "Você não é o dono desta loja");
  const product = await prisma.product.create({ data: { ...body,
    imageUrl: body.imageUrl ?? "https://placehold.co/600x450/f97316/ffffff?text=Lojuna" } });
  res.status(201).json(product);
}));

app.post("/api/affiliates/click", wrap(async (req, res) => {
  const { affiliateCode, productId } = z.object({ affiliateCode: z.string().min(3).max(32), productId: uuid.optional() }).parse(req.body);
  const affiliate = await prisma.affiliateProfile.findUnique({ where: { code: affiliateCode.toUpperCase() } });
  if (!affiliate) throw new HttpError(404, "Afiliado não encontrado");
  if (productId && !(await prisma.product.findUnique({ where: { id: productId }, select: { id: true } })))
    throw new HttpError(404, "Produto não encontrado");
  const click = await prisma.affiliateClick.create({ data: { affiliateId: affiliate.id, productId: productId ?? null } });
  res.status(201).json({ ...click, attributionDays: ATTRIBUTION_DAYS });
}));

app.post("/api/orders", wrap(async (req, res) => {
  const body = orderBody.parse(req.body);
  const items = aggregateItems(body.items);
  const order = await prisma.$transaction(async (tx) => {
    const buyer = await tx.user.findUnique({ where: { id: body.buyerId }, select: { id: true } });
    if (!buyer) throw new HttpError(404, "Comprador não encontrado");

    let affiliate = null; let click = null;
    if (body.affiliateCode) {
      affiliate = await tx.affiliateProfile.findUnique({ where: { code: body.affiliateCode.toUpperCase() } });
      if (!affiliate) throw new HttpError(404, "Afiliado não encontrado");
      if (affiliate.userId === body.buyerId) affiliate = null; // sem auto-afiliação
      else {
        click = await tx.affiliateClick.findFirst({ where: { affiliateId: affiliate.id }, orderBy: { createdAt: "desc" } });
        if (!click || !isAttributionValid(click.createdAt))
          throw new HttpError(422, `Atribuição expirada ou sem clique válido (janela de ${ATTRIBUTION_DAYS} dias)`);
      }
    }

    let totalCents = 0; let commissionTotalCents = 0;
    const orderItems = [];
    for (const item of items) {
      const product = await tx.product.findUnique({ where: { id: item.productId } });
      if (!product) throw new HttpError(404, `Produto não encontrado: ${item.productId}`);
      // Baixa condicional: protege contra corrida/oversell.
      const lowered = await tx.product.updateMany({
        where: { id: product.id, stock: { gte: item.quantity } },
        data: { stock: { decrement: item.quantity } },
      });
      if (lowered.count !== 1) throw new HttpError(409, `Estoque insuficiente para "${product.title}"`);
      const itemTotalCents = moneyToCents(product.price) * item.quantity;
      totalCents += itemTotalCents;
      if (affiliate) commissionTotalCents += commissionCents(itemTotalCents, product.commissionRate.toString());
      orderItems.push({ productId: product.id, quantity: item.quantity, unitPrice: product.price });
    }

    const created = await tx.order.create({ data: {
      buyerId: body.buyerId, totalAmount: centsToMoney(totalCents), status: "PENDING_PAYMENT",
      affiliateClickId: click?.id ?? null, items: { create: orderItems },
    }, include: { items: true } });

    if (affiliate && commissionTotalCents > 0) await tx.affiliateCommission.create({ data: {
      affiliateId: affiliate.id, orderId: created.id, amount: centsToMoney(commissionTotalCents), status: "PENDING" } });
    return created;
  });
  res.status(201).json(order);
}));

app.get("/api/orders", wrap(async (req, res) => {
  // Comprador: ?buyerId=UUID · Vendedor: ?shopId=UUID (pedidos com itens da loja)
  const query = z.object({ buyerId: uuid.optional(), shopId: uuid.optional() }).parse(req.query);
  let where;
  try { where = orderListWhere(query); } catch (e) { throw new HttpError(400, (e as Error).message); }
  res.json(await prisma.order.findMany({ where,
    include: { items: { include: { product: { select: { title: true, shopId: true } } } } },
    orderBy: { createdAt: "desc" }, take: 50 }));
}));

app.patch("/api/orders/:id/status", wrap(async (req, res) => {
  const id = uuid.parse(req.params.id);
  const { status } = z.object({ status: z.enum(["PAID","SHIPPED","DELIVERED","CANCELLED"]) }).parse(req.body);
  const updated = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id }, include: { items: true, commissions: true } });
    if (!order) throw new HttpError(404, "Pedido não encontrado");
    if (!canTransition(order.status, status as OrderStatus))
      throw new HttpError(409, `Transição inválida: ${order.status} -> ${status}`);

    if (status === "PAID") {
      for (const c of order.commissions.filter((c) => c.status === "PENDING")) {
        await tx.affiliateCommission.update({ where: { id: c.id }, data: { status: "APPROVED" } });
        await tx.affiliateProfile.update({ where: { id: c.affiliateId }, data: { balance: { increment: c.amount } } });
      }
    }
    if (status === "CANCELLED") {
      for (const item of order.items)
        await tx.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } });
      for (const c of order.commissions.filter((c) => c.status === "PENDING" || c.status === "APPROVED")) {
        if (c.status === "APPROVED")
          await tx.affiliateProfile.update({ where: { id: c.affiliateId }, data: { balance: { decrement: c.amount } } });
        await tx.affiliateCommission.update({ where: { id: c.id }, data: { status: "CANCELLED" } });
      }
    }
    return tx.order.update({ where: { id }, data: { status: status as OrderStatus } });
  });
  res.json(updated);
}));

app.get("/api/shops/:id/metrics", wrap(async (req, res) => {
  const shopId = uuid.parse(req.params.id);
  const items = await prisma.orderItem.findMany({ where: { product: { shopId }, order: { status: { not: "CANCELLED" } } },
    include: { order: { select: { status: true } } } });
  const revenueCents = items.reduce((acc, i) => acc + moneyToCents(i.unitPrice) * i.quantity, 0);
  res.json({ shopId, unitsSold: items.reduce((a, i) => a + i.quantity, 0), revenue: centsToMoney(revenueCents),
    products: await prisma.product.count({ where: { shopId } }) });
}));

app.get("/api/affiliates/:code/dashboard", wrap(async (req, res) => {
  const affiliate = await prisma.affiliateProfile.findUnique({ where: { code: req.params.code.toUpperCase() },
    include: { _count: { select: { clicks: true } },
      commissions: { include: { order: { select: { id: true, status: true, totalAmount: true } } }, orderBy: { createdAt: "desc" } },
      payouts: { orderBy: { createdAt: "desc" }, take: 20 } } });
  if (!affiliate) throw new HttpError(404, "Afiliado não encontrado");
  const clicks = affiliate._count.clicks;
  const conversions = affiliate.commissions.filter((c) => c.status !== "CANCELLED").length;
  const pendingCents = affiliate.commissions.filter((c) => c.status === "PENDING")
    .reduce((acc, c) => acc + moneyToCents(c.amount), 0);
  res.json({ code: affiliate.code, balance: affiliate.balance, pendingAmount: centsToMoney(pendingCents), clicks, conversions,
    conversionRate: clicks ? `${((conversions / clicks) * 100).toFixed(2)}%` : "0%",
    commissions: affiliate.commissions, payouts: affiliate.payouts });
}));

app.post("/api/affiliates/:code/payouts", wrap(async (req, res) => {
  const { amount } = z.object({ amount: z.coerce.number().positive() }).parse(req.body);
  const amountCents = moneyToCents(amount.toFixed(2));
  const payout = await prisma.$transaction(async (tx) => {
    const affiliate = await tx.affiliateProfile.findUnique({ where: { code: req.params.code.toUpperCase() } });
    if (!affiliate) throw new HttpError(404, "Afiliado não encontrado");
    const debited = await tx.affiliateProfile.updateMany({
      where: { id: affiliate.id, balance: { gte: centsToMoney(amountCents) } },
      data: { balance: { decrement: centsToMoney(amountCents) } } });
    if (debited.count !== 1) throw new HttpError(409, "Saldo insuficiente para saque");
    return tx.affiliatePayout.create({ data: { affiliateId: affiliate.id, amount: centsToMoney(amountCents), status: "REQUESTED" } });
  });
  res.status(201).json(payout);
}));

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  if (err instanceof z.ZodError) return res.status(400).json({ error: "Dados inválidos", details: err.issues.map((i) => i.message) });
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: "Erro interno" });
});

const port = Number(process.env.PORT ?? 3333);
app.listen(port, () => console.log(`API Lojuna em http://localhost:${port}`));
