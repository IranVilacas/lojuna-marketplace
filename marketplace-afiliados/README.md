# Lojuna — Marketplace com Afiliados

Aplicação full-stack original de marketplace (compra, venda e afiliados), mobile-first, com identidade visual própria em laranja/branco. Pagamentos são simulados; nenhum dado real de cartão é coletado.

## MVP enxuto (3 etapas)
Ver [docs/requisitos-mvp.md](docs/requisitos-mvp.md): RF01–RF40, RN, RNF, rastreabilidade e roteiro em 3 etapas.

## Stack
- **Backend:** Node.js + Express + TypeScript + Prisma + PostgreSQL + Zod
- **Frontend:** React + TypeScript + Vite + Tailwind CSS + Lucide
- **Testes:** Node test runner (regras de afiliado/estoque/status) + build/typecheck dos dois lados

## Estrutura
```text
marketplace-afiliados/
├── backend/
│   ├── prisma/schema.prisma
│   ├── prisma/seed.ts
│   └── src/{server.ts,services/affiliate.ts}
├── frontend/src/{App.tsx,api.ts,components/}
└── docker-compose.yml
```

## Rodar localmente
Pré-requisitos: Node 20+, Docker (ou PostgreSQL local).

```bash
docker compose up -d
cp backend/.env.example backend/.env
cd backend && npm install && npx prisma migrate dev --name init && npx prisma db seed && npm run dev
# outro terminal
cd frontend && npm install && npm run dev
```
Frontend: http://localhost:5173 · API: http://localhost:3333/health

Login demo (seed, só local): `comprador@lojuna.demo` / `loja@lojuna.demo` / `parceiro@lojuna.demo`, senha `lojuna123` (hash bcrypt no banco).

Sem Docker, aponte `DATABASE_URL` em `backend/.env` para seu PostgreSQL.

## Fluxo de afiliados
1. Link `/?ref=PARCEIRO10&p=<produto>` registra clique e guarda atribuição por **30 dias** (last-click).
2. Checkout exige clique válido dentro da janela, bloqueia auto-afiliação e agrega itens duplicados.
3. Estoque é baixado com `updateMany` condicional (`stock >= quantidade`) dentro da transação — sem oversell por corrida.
4. Comissão nasce `PENDING`; vira `APPROVED` (e credita saldo) uma única vez ao pagar; cancelamento restaura estoque, cancela comissão e debita saldo se já aprovada.
5. Saque debita saldo condicionalmente e cria `AffiliatePayout`.

## Correções em relação ao rascunho enviado
Validação Zod em todas as rotas, dinheiro em centavos inteiros (sem float), transições de status restritas, idempotência de aprovação de comissão, estorno completo no cancelamento, janela de atribuição aplicada no servidor, CORS restrito por `FRONTEND_URL`, **autenticação JWT + bcrypt** (`POST /api/auth/register|login`, `GET /api/auth/me`; `JWT_SECRET` ≥32 chars obrigatório em produção, expiração `JWT_EXPIRES_IN=7d`): identidade vem do token — `buyerId`/`shopId` do body são ignorados/rejeitados, e produtos/pedidos/métricas/painel/saque só do dono e frontend com expiração da atribuição, carrinho editável, painel do vendedor e tratamento de erros.

## Produção (próximos passos)
RBAC/admin, refresh token/revogação, rate limit de login, webhook de gateway com assinatura/idempotência, antifraude de cliques (rate limit, fingerprint, deduplicação), LGPD/privacidade, observabilidade e deploy (API + Postgres gerenciado + frontend estático).

## Testes
```bash
cd backend && npm test && npm run typecheck
cd frontend && npm run build
```


## AuthModal, checkout e webhook Pix simulado

- Login/cadastro pelo `AuthModal` (`/api/auth/login` e `/api/auth/register`,
  com ativação de afiliado e código opcional no cadastro); JWT fica em
  `localStorage` e vai como `Authorization: Bearer ...`.
- Checkout do comprador (`BuyerCheckoutAndOrders`): Pix/cartão/boleto
  simulados, CEP/complemento, frete fixo de R$ 14,90 (comissão só nos itens)
  e histórico via `GET /api/orders?scope=buyer`.
- Webhook idempotente: `POST /api/payments/webhook` com
  `{ eventId, orderId, status: "PAID" | "CANCELLED" }` — `eventId` único em
  `PaymentEvent`; repetição retorna `duplicate: true` sem recreditar comissão.
  Se `PAYMENT_WEBHOOK_SECRET` estiver definido, exige header
  `x-webhook-secret`.
- Botão dev **Simular Pix pago** no histórico chama
  `POST /api/orders/:id/simulate-pix-payment` (só o comprador, fora de
  produção), com `eventId` determinístico `dev-pix-<orderId>`.
