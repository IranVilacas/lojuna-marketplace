# 🛍️ Lojuna — Marketplace (Android, iOS e Web)

Aplicativo de e-commerce **original**, estilo marketplace, feito com **React Native + Expo + TypeScript**. Marca, nome, cores e produtos fictícios próprios — sem copiar nenhuma loja existente. Compra **simulada**: nenhum pagamento ou entrega real.

## Funcionalidades
- 🏠 Vitrine com banner de ofertas e grade de produtos (12 itens fictícios)
- 🔎 Busca sem acento, filtro por categoria e ordenação (vendidos, preço, avaliação)
- 📄 Página de detalhe do produto com estoque, loja e avaliação
- 🛒 Carrinho com quantidades, limite de estoque, cupons (`BEMVINDO10`, `LOJUNA20`) e regra de frete grátis
- 💳 Checkout simulado (Pix, cartão, boleto) com validação de endereço/CEP
- 📦 Histórico de pedidos da sessão

## Como rodar
```bash
npm install
npm start        # QR code para Expo Go
npm run web      # navegador
npm run android  # emulador Android
npm run ios      # simulador iOS (macOS)
npm test         # testes da lógica de negócio
npm run typecheck
```

## Estrutura
- `App.tsx` — telas (Início, Detalhe, Carrinho, Pedidos, Conta)
- `src/domain.ts` — catálogo, busca, carrinho, cupons, frete, checkout e validações (lógica pura, testável)
- `tests/domain.test.ts` — testes automatizados
- `docs/guia-entrevista.md` — como explicar o projeto para recrutadores

## Próximos passos para produção real
Backend com autenticação, catálogo/pedidos em banco, gateway de pagamento oficial (Pix/cartão), cálculo real de frete, área do vendedor, notificações e publicação nas lojas (Play Console / Apple Developer).

---
# 🛍️ Lojuna — Marketplace (EN)
Original e-commerce marketplace app built with React Native + Expo + TypeScript for Android, iOS and web: catalog, search, filters, product details, cart with coupons/free-shipping rules and a simulated checkout. No real payments. Run `npm install && npm start`.
