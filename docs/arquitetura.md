# Lojuna — Arquitetura (marketplace + afiliados)

Identidade própria (nome, cores violeta/magenta/branco e produtos fictícios), sem
copiar marca, textos ou ativos de nenhuma loja existente. Pagamentos são
**simulados** — nenhum dinheiro real se move.

## Stack

| Camada | Tecnologia | Por quê |
|---|---|---|
| App (Android/iOS/Web) | React Native + Expo + TypeScript | Um código para as 3 plataformas; web publicada no GitHub Pages, APK via GitHub Actions |
| Domínio | `src/marketplace.ts` (TypeScript puro, tipado) | Regras de negócio testáveis, compartilhadas entre app e API |
| API | Node.js + TypeScript (`server/index.ts`, `node:http`, zero dependências) | Sobe com `npm run api`; fácil de trocar por NestJS/Fastify depois |
| Banco (produção) | PostgreSQL (`db/schema.sql`) | Transações + `SELECT ... FOR UPDATE` no checkout |
| Testes | `node:test` (`tests/`) | Sem framework extra; roda no CI |

## Diagrama

```mermaid
flowchart LR
  App[App Expo<br/>Android · iOS · Web] -->|REST/JSON| API[API Node/TS<br/>server/index.ts]
  App -.->|demo offline| Domain[src/marketplace.ts<br/>regras de negócio]
  API --> Domain
  Domain -->|produção| PG[(PostgreSQL<br/>db/schema.sql)]
  API -.->|webhook| Pay[Gateway Pix/cartão/boleto]
  Visitor[Visitante] -->|?ref=IRAN10| Click[POST /affiliates/click]
  Click --> Domain
```

## Tabelas principais (`db/schema.sql`)

`users` (papéis múltiplos: comprador/vendedor/afiliado/admin) · `shops` ·
`products` (+ `commission_rate`/`commission_fixed`, `flash_ends_at`) ·
`product_variants` (estoque por variação) · `cart_items` · `orders` ·
`order_items` · `coupons` · `reviews` · `affiliate_profiles` ·
`affiliate_links` · `affiliate_clicks` · `affiliate_commissions` ·
`affiliate_payouts`.

## Módulos

1. **Vitrine & descoberta** — busca sem acento, filtros (categoria, preço
   máximo, avaliação, frete grátis, cupom), categorias, banner e
   **Ofertas Relâmpago** com contagem regressiva.
2. **Página do produto** — variações (cor/tamanho/modelo) com estoque e
   preço por variação, preço promocional, loja/vendedor, avaliações com
   média, Adicionar ao Carrinho / Comprar Agora.
3. **Carrinho & checkout** — seleção de itens, quantidades com limite de
   estoque, cupom, frete grátis (regra R$ 199 ou cupom), prazo por CEP,
   Pix/cartão/boleto simulados.
4. **Área do comprador** — pedidos com status
   (`aguardando_pagamento → em_preparacao → enviado → entregue`,
   `cancelado`/`reembolsado`), cancelamento com estorno de estoque/comissão,
   avaliação.
5. **Área do vendedor** — cadastro/edição de produtos, estoque, taxa de
   comissão por produto, pedidos recebidos com avanço de status, métricas
   (receita, unidades, comissões geradas).
6. **Afiliados** — ativação com código único, links rastreáveis
   (`?ref=CODIGO&produto=ID`), clique registrado, **atribuição last-click
   de 30 dias**, comissão percentual ou fixa por item, estados
   `pendente → aprovada (entrega) → paga (saque)` e `cancelada`
   (cancelamento/reembolso), painel com KPIs (cliques, conversões, taxa,
   pendente, disponível) e solicitação de saque (mínimo R$ 20).

## Regras de negócio essenciais

- Clique no link persiste a referência (cookie first-party no front;
  `affiliate_clicks` no banco) dentro da janela de atribuição.
- No checkout, vale o código informado ou o clique mais recente do
  visitante; **auto-afiliação é bloqueada**.
- Comissão nasce `pendente` quando o pedido é confirmado/pago (boleto só
  após o pagamento), vira `aprovada` na entrega e é **estornada**
  (`cancelada`) em cancelamento/reembolso, junto com a devolução do estoque.
- Estoque é validado por inteiro antes de qualquer baixa (atomicidade);
  em produção, transação com lock de linha nas variantes.

## Endpoints da API (`npm run api`, porta 3333)

```
GET    /health
GET    /products?q=&category=&maxPrice=&minRating=&freeShipping=1&sort=
GET    /products/flash
GET    /products/:id
POST   /products                      (vendedor cadastra)
PATCH  /products/:id/commission       (vendedor/admin configura comissão)
POST   /products/:id/reviews
POST   /checkout                      { buyerId, cart, method, coupon?, affiliateCode?, visitorKey? }
GET    /orders/buyer/:userId
GET    /orders/shop/:shopId
PATCH  /orders/:id/status             { status }
GET    /seller/:shopId/metrics
POST   /affiliates                    { userId, code? }
POST   /affiliates/:id/links          { productId? | shopId? }
POST   /affiliates/click              { code, visitorKey, productId? }
GET    /affiliates/:id/dashboard
POST   /affiliates/:id/payouts        { amount? }
PATCH  /payouts/:id                   { status }
```

## Como rodar

```bash
npm install
npm start          # app (Expo Go / web / emulador)
npm run web        # app no navegador
npm run api        # API REST em http://localhost:3333
npm test           # testes de domínio + afiliados
npm run typecheck
```

## Próximos passos para produção

1. **Autenticação** JWT/sessão com refresh token, senha com Argon2, RBAC
   por papel e rate-limit nas rotas públicas (clique/checkout).
2. **Banco real**: PostgreSQL + ORM (Prisma/TypeORM), migrations, checkout
   transacional com `FOR UPDATE`, fila para e-mails/notificações.
3. **Pagamento real**: gateway oficial (Pix/cartão/boleto) com webhook
   assinado e idempotência; comissão só após confirmação do webhook.
4. **Antifraude de afiliados**: deduplicar cliques por visitante/IP hash,
   bloquear auto-compra e contas relacionadas, janela de carência antes do
   saque, análise de conversão anômala.
5. **LGPD/privacidade**: consentimento de cookies, IP apenas com hash,
   política de privacidade e termos públicos.
6. **Deploy**: API em container (Fly/Render/VPS) + PostgreSQL gerenciado,
   app nas lojas (Play Console / Apple Developer), domínio próprio e HTTPS.
