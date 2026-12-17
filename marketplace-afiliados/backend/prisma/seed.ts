import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();
// IDs fixos para o frontend demo apontar para os mesmos registros.
export const IDS = {
  seller: "11111111-1111-4111-8111-111111111111",
  buyer: "22222222-2222-4222-8222-222222222222",
  affiliateUser: "33333333-3333-4333-8333-333333333333",
  shop: "44444444-4444-4444-8444-444444444444",
};
async function main() {
  const seller = await prisma.user.upsert({ where: { id: IDS.seller }, update: {},
    create: { id: IDS.seller, name: "Loja Demo", email: "loja@lojuna.demo", passwordHash: "demo-nao-usar-em-producao" } });
  await prisma.user.upsert({ where: { id: IDS.buyer }, update: {},
    create: { id: IDS.buyer, name: "Comprador Demo", email: "comprador@lojuna.demo", passwordHash: "demo-nao-usar-em-producao" } });
  const affiliateUser = await prisma.user.upsert({ where: { id: IDS.affiliateUser }, update: {},
    create: { id: IDS.affiliateUser, name: "Parceiro Demo", email: "parceiro@lojuna.demo", passwordHash: "demo-nao-usar-em-producao" } });
  const shop = await prisma.shop.upsert({ where: { id: IDS.shop }, update: {},
    create: { id: IDS.shop, name: "Lojuna Oficial Demo", ownerId: seller.id } });
  await prisma.affiliateProfile.upsert({ where: { code: "PARCEIRO10" }, update: {},
    create: { userId: affiliateUser.id, code: "PARCEIRO10" } });
  const products = [
    ["Fone Bluetooth Lojuna", "Áudio sem fio com estojo de carga.", "151.90", "299.90", 40, "0.10", true],
    ["Mochila Urbana Antifurto", "Compartimento para notebook 15\".", "189.90", "259.90", 25, "0.12", true],
    ["Garrafa Térmica 1L", "Mantém gelado por 24h.", "59.90", "89.90", 120, "0.08", false],
    ["Teclado Mecânico ABNT2", "Switches silenciosos, RGB.", "249.90", "349.90", 15, "0.10", false],
  ] as const;
  for (const [title, description, price, originalPrice, stock, commissionRate, isFlashSale] of products) {
    const exists = await prisma.product.findFirst({ where: { shopId: shop.id, title } });
    if (!exists) await prisma.product.create({ data: { shopId: shop.id, title, description, price, originalPrice, stock, commissionRate, isFlashSale,
      imageUrl: `https://placehold.co/600x450/f97316/ffffff?text=${encodeURIComponent(title)}` } });
  }
  console.log("Seed ok. Afiliado demo: PARCEIRO10");
}
main().finally(() => prisma.$disconnect());
