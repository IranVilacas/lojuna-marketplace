# 🛍️ Lojuna — Marketplace + Afiliados (Android, iOS e Web)

Marketplace **original** estilo Shopee (identidade violeta/magenta, nome e produtos fictícios
próprios — sem copiar marca de nenhuma loja), com compra e venda de produtos
e **programa completo de afiliados**. Compra **simulada**: nenhum pagamento
ou entrega real.

**Web:** https://iranvilacas.github.io/lojuna-marketplace/ ·
**APK Android:** aba Releases · **iOS:** código pronto, loja exige Apple Developer

## Funcionalidades

- 🏠 **Vitrine** — busca sem acento, filtros (categoria, preço, avaliação,
  frete grátis), categorias, banner e **Ofertas Relâmpago** com contagem regressiva
- 📄 **Produto** — variações com estoque/preço, loja, avaliações com média,
  Adicionar ao Carrinho / Comprar Agora
- 🛒 **Carrinho & checkout** — seleção de itens, cupons
  (`BEMVINDO10`, `LOJUNA20`, `FRETEGRATIS`), frete grátis acima de R$ 199,
  prazo por CEP, Pix/cartão/boleto simulados
- 📦 **Comprador** — pedidos com status, cancelamento com estorno, avaliação
- 🏪 **Vendedor** — cadastrar produtos, estoque, taxa de comissão, pedidos
  recebidos, métricas de receita/comissões
- 🤝 **Afiliados** — código único (`IRAN10`), links rastreáveis
  (`?ref=IRAN10&produto=p1`), clique registrado, **atribuição last-click de
  30 dias**, comissão percentual ou fixa, estados
  `pendente → aprovada → paga` / `cancelada`, painel de KPIs e saque
  (mínimo R$ 20), sem auto-afiliação

## Arquitetura

```
App Expo (Android/iOS/Web) ──REST──> API Node/TS (server/index.ts)
        └──────────────┬──────────────────┘
              src/marketplace.ts  (domínio tipado, regras de negócio)
                       │
              PostgreSQL (db/schema.sql) em produção
```

Detalhes, diagrama, tabelas, endpoints e próximos passos:
**[docs/arquitetura.md](docs/arquitetura.md)**

## Como rodar

```bash
npm install
npm start          # app (Expo Go)
npm run web        # app no navegador
npm run android    # emulador Android
npm run ios        # simulador iOS (macOS)
npm run api        # API REST em http://localhost:3333 (GET /health)
npm test           # 31 testes (domínio + afiliados)
npm run typecheck
```

Exemplo ponta a ponta na API:

```bash
curl -X POST localhost:3333/affiliates/click \
  -H 'Content-Type: application/json' \
  -d '{"code":"IRAN10","visitorKey":"v1","productId":"p1"}'
curl -X POST localhost:3333/checkout \
  -H 'Content-Type: application/json' \
  -d '{"buyerId":"u2","cart":[{"productId":"p1","variantId":"v1","qty":1,"selected":true}],"method":"Pix","visitorKey":"v1"}'
curl localhost:3333/affiliates/a1/dashboard
```

## Estrutura

- `App.tsx` — telas (Início, Produto, Carrinho, Pedidos, Vender, Afiliado)
- `src/marketplace.ts` — domínio completo + seed (produtos, ofertas,
  cliques, pedido e comissão de exemplo)
- `server/index.ts` — API REST Node/TS sem dependências
- `db/schema.sql` / `db/seed.sql` — PostgreSQL
- `tests/` — testes automatizados (`node:test`)
- `docs/arquitetura.md` — arquitetura, tabelas, endpoints, produção

## Próximos passos para produção

Autenticação JWT + RBAC, PostgreSQL com checkout transacional, gateway de
pagamento oficial com webhook, antifraude de afiliados, LGPD e deploy —
detalhes em [docs/arquitetura.md](docs/arquitetura.md).

---

# 🛍️ Lojuna — Marketplace + Affiliates (EN)

Original Shopee-style marketplace (own brand and fictional products) built
with React Native + Expo + TypeScript for Android, iOS and web, plus a
Node/TypeScript REST API and a PostgreSQL schema. Includes storefront with
flash deals, product variants/reviews, cart with coupons, buyer orders,
seller area, and a full affiliate program: trackable `?ref=` links, click
tracking, 30-day last-click attribution, percentage/fixed commissions with
pending/approved/paid/cancelled states, KPI dashboard and payouts.
Simulated payments only. Run `npm install && npm start`, `npm run api`,
`npm test`.

---
<!-- marca-iran-vilacas -->
### ✦ Marca do autor

<p align="center"><img src="https://raw.githubusercontent.com/IranVilacas/IranVilacas/main/assets/marca-iran.jpg" alt="Marca de Iran Vilacas" width="420"></p>

**Iran Vilacas** — Analista de Desenvolvimento Jr. | Sistemas de Informação  
[GitHub](https://github.com/IranVilacas) · [LinkedIn](https://www.linkedin.com/in/iran-vilacas-0ba99320a/) · Rio das Ostras/RJ, Brasil

> Construído com curiosidade, código e persistência. — **Iran Vilacas**
