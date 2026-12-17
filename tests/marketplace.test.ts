import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  Marketplace, seedDatabase, validateAddress, ATTRIBUTION_WINDOW_DAYS,
} from '../src/marketplace';

const fresh = () => new Marketplace(seedDatabase(new Date('2026-12-17T12:00:00Z')));
const cartOf = (store: Marketplace, productId: string, qty = 1) =>
  store.addToCart([], productId, store.variantsOf(productId)[0].id, qty);

test('seed tem produtos, ofertas relâmpago, afiliado e comissão aprovada', () => {
  const s = fresh();
  assert.equal(s.db.products.length, 12);
  assert.ok(s.flashDeals(new Date('2026-12-17T12:00:00Z')).length >= 3);
  const dash = s.affiliateDashboard('a1');
  assert.equal(dash.available, 30.38);
  assert.ok(dash.clicks >= 20);
});

test('busca com filtros de categoria, preço e frete grátis', () => {
  const s = fresh();
  assert.ok(s.search({ query: 'fone' }).some((p) => p.id === 'p1'));
  assert.ok(s.search({ category: 'Games' }).every((p) => p.category === 'Games'));
  assert.ok(s.search({ maxPrice: 100 }).every((p) => p.price <= 100));
  assert.ok(s.search({ onlyFreeShipping: true }).every((p) => p.freeShipping));
  assert.equal(s.search({ sort: 'menor' })[0].price, 79.9);
});

test('carrinho respeita estoque e seleção de itens', () => {
  const s = fresh();
  let cart = cartOf(s, 'p12', 999); // estoque 7
  assert.equal(cart[0].qty, 7);
  cart = s.addToCart(cart, 'p6', s.variantsOf('p6')[0].id, 1);
  cart = cart.map((i) => i.productId === 'p12' ? { ...i, selected: false } : i);
  const totals = s.cartTotals(cart);
  assert.equal(totals.count, 1);
  assert.equal(totals.subtotal, 79.9);
});

test('cupom e frete grátis acima de R$ 199', () => {
  const s = fresh();
  const cart = cartOf(s, 'p4', 1); // 289,90 sem frete grátis
  const t = s.cartTotals(cart, 'LOJUNA20');
  assert.equal(t.discount, 57.98);
  assert.equal(t.shipping, 0); // 231,92 >= 199
  const t2 = s.cartTotals(cartOf(s, 'p6', 1), 'FRETEGRATIS');
  assert.equal(t2.shipping, 0);
  assert.equal(s.cartTotals(cart, 'INVALIDO').couponValid, false);
});

test('checkout baixa estoque e gera comissão pendente do afiliado', () => {
  const s = fresh();
  const before = s.stockOf('p1', 'v1');
  const order = s.checkout({
    buyerId: 'u2', cart: cartOf(s, 'p1', 1), method: 'Pix', affiliateCode: 'IRAN10',
  });
  assert.equal(order.status, 'em_preparacao');
  assert.equal(order.affiliateId, 'a1');
  assert.equal(s.stockOf('p1', 'v1'), before - 1);
  const commission = s.db.commissions.find((c) => c.orderId === order.id)!;
  assert.equal(commission.amount, 15.19); // 189,90 × 8%
  assert.equal(commission.status, 'pendente');
});

test('comissão fixa por unidade (mochila: R$ 12)', () => {
  const s = fresh();
  const order = s.checkout({
    buyerId: 'u2', cart: cartOf(s, 'p7', 3), method: 'Pix', affiliateCode: 'IRAN10',
  });
  assert.equal(s.db.commissions.find((c) => c.orderId === order.id)!.amount, 36);
});

test('auto-afiliação é bloqueada', () => {
  const s = fresh();
  const order = s.checkout({
    buyerId: 'u1', cart: cartOf(s, 'p1', 1), method: 'Pix', affiliateCode: 'IRAN10',
  });
  assert.equal(order.affiliateId, undefined);
  assert.equal(s.db.commissions.filter((c) => c.orderId === order.id).length, 0);
});

test('atribuição last-click dentro da janela e expiração fora dela', () => {
  const s = fresh();
  const t0 = new Date('2026-12-17T12:00:00Z');
  s.trackClick('IRAN10', 'visitante-x', 'p1', t0);
  const inside = s.checkout({
    buyerId: 'u2', cart: cartOf(s, 'p2', 1), method: 'Pix', visitorKey: 'visitante-x',
    now: new Date(t0.getTime() + (ATTRIBUTION_WINDOW_DAYS - 1) * 86400_000),
  });
  assert.equal(inside.affiliateId, 'a1');
  const outside = s.checkout({
    buyerId: 'u2', cart: cartOf(s, 'p2', 1), method: 'Pix', visitorKey: 'visitante-x',
    now: new Date(t0.getTime() + (ATTRIBUTION_WINDOW_DAYS + 1) * 86400_000),
  });
  assert.equal(outside.affiliateId, undefined);
});

test('boleto aguarda pagamento; comissão nasce quando pago', () => {
  const s = fresh();
  const order = s.checkout({
    buyerId: 'u2', cart: cartOf(s, 'p1', 1), method: 'Boleto', affiliateCode: 'IRAN10',
  });
  assert.equal(order.status, 'aguardando_pagamento');
  assert.equal(s.db.commissions.filter((c) => c.orderId === order.id).length, 0);
  s.updateOrderStatus(order.id, 'em_preparacao');
  assert.equal(s.db.commissions.filter((c) => c.orderId === order.id).length, 1);
});

test('entrega aprova comissão; cancelamento estorna e devolve estoque', () => {
  const s = fresh();
  const o1 = s.checkout({ buyerId: 'u2', cart: cartOf(s, 'p1', 1), method: 'Pix', affiliateCode: 'IRAN10' });
  s.updateOrderStatus(o1.id, 'enviado');
  s.updateOrderStatus(o1.id, 'entregue');
  assert.equal(s.db.commissions.find((c) => c.orderId === o1.id)!.status, 'aprovada');

  const stock = s.stockOf('p2');
  const o2 = s.checkout({ buyerId: 'u2', cart: cartOf(s, 'p2', 2), method: 'Pix', affiliateCode: 'IRAN10' });
  s.updateOrderStatus(o2.id, 'cancelado');
  assert.equal(s.stockOf('p2'), stock);
  assert.equal(s.db.commissions.find((c) => c.orderId === o2.id)!.status, 'cancelada');
  assert.throws(() => s.updateOrderStatus(o2.id, 'enviado'), /Transição inválida/);
});

test('checkout sem estoque suficiente falha sem baixar nada', () => {
  const s = fresh();
  const cart = [{ productId: 'p12', variantId: s.variantsOf('p12')[0].id, qty: 99, selected: true }];
  assert.throws(
    () => s.checkout({ buyerId: 'u2', cart, method: 'Pix' }), /Estoque insuficiente/);
  assert.equal(s.stockOf('p12'), 7);
});

test('vendedor cadastra produto, ajusta estoque/comissão e vê métricas', () => {
  const s = fresh();
  const p = s.upsertProduct('s2', { name: 'Produto novo do Iran', price: 50 }, 20);
  assert.equal(s.stockOf(p.id), 20);
  s.setCommission(p.id, 0.25);
  assert.equal(s.product(p.id).commissionRate, 0.25);
  assert.throws(() => s.setCommission(p.id, 0.9), /entre 0% e 50%/);
  s.checkout({ buyerId: 'u2', cart: cartOf(s, p.id, 2), method: 'Pix', affiliateCode: 'IRAN10' });
  const m = s.sellerMetrics('s2');
  assert.ok(m.revenue >= 100);
  assert.ok(m.commissions >= 25);
});

test('link de afiliado rastreável e saque com saldo mínimo', () => {
  const s = fresh();
  const url = s.createAffiliateLink('a1', { productId: 'p1' });
  assert.match(url, /ref=IRAN10/);
  assert.match(url, /produto=p1/);
  const payout = s.requestPayout('a1'); // saldo seed: R$ 30,38
  assert.equal(payout.amount, 30.38);
  assert.equal(payout.status, 'solicitado');
  assert.equal(s.affiliateDashboard('a1').available, 0);
  assert.equal(s.affiliateDashboard('a1').paid, 30.38);
  assert.throws(() => s.requestPayout('a1'), /Saque mínimo|insuficiente/);
});

test('avaliação entra na média do produto', () => {
  const s = fresh();
  const before = s.ratingOf('p1');
  s.addReview('p1', 'u2', 1, 'Não gostei');
  assert.equal(s.ratingOf('p1').count, before.count + 1);
  assert.throws(() => s.addReview('p1', 'u2', 9, 'x'), /1 a 5/);
});

test('validação de endereço e cotação de frete por CEP', () => {
  assert.equal(validateAddress('Maria Silva', '28890-000', 'Rua A, 123, Centro').length, 0);
  assert.ok(validateAddress('', '123', '').length >= 2);
  const s = fresh();
  assert.equal(s.shippingQuote('01310-100').days, 3);
  assert.throws(() => s.shippingQuote('abc'), /CEP inválido/);
});
