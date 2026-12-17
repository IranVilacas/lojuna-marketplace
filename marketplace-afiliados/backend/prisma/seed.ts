import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

// IDs fixos para o frontend demo apontar para os mesmos registros e para o
// seed ser idempotente: rodar de novo atualiza os dados demo sem duplicar
// usuários, loja, afiliado ou produtos, e sem resetar estoque/saldo gerados
// pelo uso (stock e balance só entram na criação).
export const IDS = {
  seller: "11111111-1111-4111-8111-111111111111",
  buyer: "22222222-2222-4222-8222-222222222222",
  affiliateUser: "33333333-3333-4333-8333-333333333333",
  shop: "44444444-4444-4444-8444-444444444444",
  affiliateProfile: "55555555-5555-4555-8555-555555555555",
  products: [
    "66666666-6666-4666-8666-666666666661",
    "66666666-6666-4666-8666-666666666662",
    "66666666-6666-4666-8666-666666666663",
    "66666666-6666-4666-8666-666666666664",
    "66666666-6666-4666-8666-666666666665",
    "66666666-6666-4666-8666-666666666666",
  ],
} as const;

// Senha demo documentada (só local): lojuna123 — hash bcrypt, nunca texto puro.
const DEMO_PASSWORD_HASH = bcrypt.hashSync("lojuna123", 12);

// 6 produtos com comissões variadas (5% a 15%) para testar o fluxo de afiliados.
export const SEED_PRODUCTS = [
  { title: "Fone Bluetooth Lojuna", description: "Áudio sem fio com estojo de carga.", price: "151.90", originalPrice: "299.90", stock: 40, commissionRate: "0.10", isFlashSale: true },
  { title: "Mochila Urbana Antifurto", description: 'Compartimento para notebook 15".', price: "189.90", originalPrice: "259.90", stock: 25, commissionRate: "0.12", isFlashSale: true },
  { title: "Garrafa Térmica 1L", description: "Mantém gelado por 24h.", price: "59.90", originalPrice: "89.90", stock: 120, commissionRate: "0.08", isFlashSale: false },
  { title: "Teclado Mecânico ABNT2", description: "Switches silenciosos, RGB.", price: "249.90", originalPrice: "349.90", stock: 15, commissionRate: "0.10", isFlashSale: false },
  { title: "Mouse Gamer 26000 DPI", description: "Sensor óptico, 6 botões programáveis.", price: "119.90", originalPrice: "199.90", stock: 60, commissionRate: "0.15", isFlashSale: true },
  { title: "Cadeira Ergonômica Mesh", description: "Apoio lombar e braços 3D.", price: "899.90", originalPrice: "1299.90", stock: 8, commissionRate: "0.05", isFlashSale: false },
] as const;

export async function seed(db: PrismaClient = prisma) {
  await db.$transaction(async (tx) => {
    const users = [
      { id: IDS.seller, name: "Loja Demo", email: "loja@lojuna.demo" },
      { id: IDS.buyer, name: "Comprador Demo", email: "comprador@lojuna.demo" },
      { id: IDS.affiliateUser, name: "Parceiro Demo", email: "parceiro@lojuna.demo" },
    ];
    for (const user of users)
      await tx.user.upsert({ where: { id: user.id },
        update: { name: user.name, email: user.email, passwordHash: DEMO_PASSWORD_HASH },
        create: { ...user, passwordHash: DEMO_PASSWORD_HASH } });

    await tx.shop.upsert({ where: { id: IDS.shop },
      update: { name: "Lojuna Oficial Demo", ownerId: IDS.seller },
      create: { id: IDS.shop, name: "Lojuna Oficial Demo", ownerId: IDS.seller } });

    await tx.affiliateProfile.upsert({ where: { id: IDS.affiliateProfile },
      update: { userId: IDS.affiliateUser, code: "PARCEIRO10" },
      create: { id: IDS.affiliateProfile, userId: IDS.affiliateUser, code: "PARCEIRO10" } });

    for (const [index, product] of SEED_PRODUCTS.entries()) {
      const { stock, ...fields } = product;
      const imageUrl = `https://placehold.co/600x450/f97316/ffffff?text=${encodeURIComponent(product.title)}`;
      await tx.product.upsert({ where: { id: IDS.products[index] },
        update: { ...fields, shopId: IDS.shop, imageUrl },
        create: { id: IDS.products[index], ...fields, stock, shopId: IDS.shop, imageUrl } });
    }
  });
  console.log(`Seed ok (idempotente): ${SEED_PRODUCTS.length} produtos, afiliado demo PARCEIRO10.`);
}

seed()
  .catch((error) => { console.error(error); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
