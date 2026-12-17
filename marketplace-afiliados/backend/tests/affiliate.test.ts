import { test } from "node:test";
import assert from "node:assert/strict";
import { aggregateItems, canTransition, centsToMoney, commissionCents, isAttributionValid, moneyToCents, orderListWhere } from "../src/services/affiliate.js";

test("dinheiro em centavos sem float", () => {
  assert.equal(moneyToCents("151.90"), 15190);
  assert.equal(moneyToCents("0.1"), 10);
  assert.equal(centsToMoney(15190), "151.90");
  assert.throws(() => moneyToCents("1.234"));
});
test("comissão percentual arredonda em centavos", () => {
  assert.equal(commissionCents(15190, "0.10"), 1519);
  assert.equal(commissionCents(999, 0.15), 150);
  assert.throws(() => commissionCents(100, 1.5));
});
test("janela de atribuição de 30 dias", () => {
  const now = new Date("2026-12-17T12:00:00Z");
  assert.equal(isAttributionValid(new Date("2026-11-18T12:00:00Z"), now), true);
  assert.equal(isAttributionValid(new Date("2026-11-17T11:59:59Z"), now), false);
  assert.equal(isAttributionValid(new Date("2026-12-18T12:00:00Z"), now), false);
});
test("agrega duplicados e rejeita quantidade inválida", () => {
  assert.deepEqual(aggregateItems([{productId:"a",quantity:1},{productId:"a",quantity:2},{productId:"b",quantity:1}]),
    [{productId:"a",quantity:3},{productId:"b",quantity:1}]);
  assert.throws(() => aggregateItems([{productId:"a",quantity:0}]));
});
test("transições de pedido são restritas (sem aprovar comissão duas vezes)", () => {
  assert.equal(canTransition("PENDING_PAYMENT","PAID"), true);
  assert.equal(canTransition("PAID","PAID"), false);
  assert.equal(canTransition("DELIVERED","CANCELLED"), false);
  assert.equal(canTransition("CANCELLED","PAID"), false);
});

test("GET /api/orders exige um escopo: comprador ou loja", () => {
  assert.deepEqual(orderListWhere({ buyerId: "b1" }), { buyerId: "b1" });
  assert.deepEqual(orderListWhere({ shopId: "s1" }), { items: { some: { product: { shopId: "s1" } } } });
  assert.throws(() => orderListWhere({}));
  assert.throws(() => orderListWhere({ buyerId: "b1", shopId: "s1" }));
});

import { webhookDecision, devPixEventId } from "../src/services/payments.js";
test("webhook idempotente: evento repetido e PAID repetido não reprocessam", () => {
  assert.equal(webhookDecision({ eventAlreadySeen: true, orderStatus: "PENDING_PAYMENT", targetStatus: "PAID" }), "duplicate_event");
  assert.equal(webhookDecision({ eventAlreadySeen: false, orderStatus: "PAID", targetStatus: "PAID" }), "already_in_status");
  assert.equal(webhookDecision({ eventAlreadySeen: false, orderStatus: "PENDING_PAYMENT", targetStatus: "PAID" }), "process");
  assert.equal(webhookDecision({ eventAlreadySeen: false, orderStatus: "PAID", targetStatus: "CANCELLED" }), "process");
  assert.equal(devPixEventId("abc"), "dev-pix-abc");
});
