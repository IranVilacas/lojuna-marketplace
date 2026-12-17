# Lojuna Marketplace + Afiliados — MVP enxuto

Escopo do MVP: vitrine, carrinho, checkout simulado, vendedor básico e afiliados ponta a ponta (clique → atribuição → comissão → saldo → saque), sem copiar marca/visual de terceiros.

## Roteiro em 3 etapas
1. **Etapa 1 — Fundação e vitrine:** schema Prisma/PostgreSQL, seed demo, API de produtos/busca/ofertas, frontend responsivo e CI.
2. **Etapa 2 — Compra e venda:** carrinho, checkout transacional com estoque seguro, pedidos/status, cadastro de produto pelo dono da loja e métricas.
3. **Etapa 3 — Afiliados e fechamento do MVP:** links rastreáveis, janela de 30 dias last-click, comissão/estorno, painel de KPIs, saque, testes das regras e publicação.

Fora do MVP (evolução): autenticação real JWT/RBAC, gateway de pagamento com webhook, cupons/frete/avaliações/variações completos, antifraude avançado, notificações e deploy de produção.

## Requisitos funcionais (RF01–RF40) e rastreabilidade
| ID | Requisito | Onde está |
|---|---|---|
| RF01 | Listar produtos na vitrine | GET /api/products + ProductGrid |
| RF02 | Buscar produtos por texto | search case-insensitive |
| RF03 | Filtrar ofertas relâmpago | flash=true |
| RF04 | Exibir preço, preço original, estoque e loja | ProductGrid |
| RF05 | Exibir comissão de afiliado do produto | commissionRate |
| RF06 | Adicionar produto ao carrinho | App.addToCart |
| RF07 | Alterar quantidade no carrinho | App.setQty |
| RF08 | Remover item do carrinho (quantidade zero) | App.setQty |
| RF09 | Calcular total do carrinho | App total em BRL |
| RF10 | Finalizar pedido/checkout simulado | POST /api/orders |
| RF11 | Validar comprador existente | transação de pedido |
| RF12 | Agregar itens duplicados | aggregateItems |
| RF13 | Validar e baixar estoque sem oversell | updateMany condicional |
| RF14 | Registrar clique de afiliado | POST /api/affiliates/click |
| RF15 | Capturar ?ref= e ?p= na entrada | App useEffect |
| RF16 | Persistir atribuição por 30 dias | localStorage com expiração |
| RF17 | Aplicar last-click no servidor | último clique válido |
| RF18 | Bloquear auto-afiliação | affiliate.userId != buyerId |
| RF19 | Gerar comissão pendente no pedido | AffiliateCommission PENDING |
| RF20 | Calcular comissão por taxa do produto | commissionCents |
| RF21 | Aprovar comissão ao pagar pedido | PATCH status PAID |
| RF22 | Creditar saldo do afiliado uma única vez | transição restrita + APPROVED |
| RF23 | Cancelar pedido e restaurar estoque | PATCH status CANCELLED |
| RF24 | Estornar comissão no cancelamento | CANCELLED + débito se APPROVED |
| RF25 | Listar pedidos do comprador/vendedor | GET /api/orders?buyerId= ou ?shopId= (aba Vender: SellerDashboard) |
| RF26 | Atualizar status do pedido com transições válidas | canTransition |
| RF27 | Cadastrar produto como vendedor | POST /api/products |
| RF28 | Conferir dono da loja ao cadastrar | x-user-id demo + ownerId |
| RF29 | Definir estoque e taxa de comissão do produto | formulário do vendedor |
| RF30 | Marcar oferta relâmpago | isFlashSale |
| RF31 | Métricas básicas da loja | GET /api/shops/:id/metrics |
| RF32 | Painel do afiliado com cliques | dashboard |
| RF33 | Painel com conversões e taxa | dashboard |
| RF34 | Painel com comissão pendente e saldo | dashboard |
| RF35 | Histórico de comissões | dashboard.commissions |
| RF36 | Solicitar saque do saldo | POST payouts |
| RF37 | Impedir saque acima do saldo | updateMany condicional |
| RF38 | Copiar link de afiliado por produto | ProductGrid/App.copyLink |
| RF39 | Seed demo (loja, comprador, afiliado, produtos) | prisma/seed.ts |
| RF40 | Health check da API | GET /health |
## Regras de negócio (RN)
| ID | Regra |
|---|---|
| RN01 | Atribuição válida por 30 dias, last-click; sem clique válido o checkout com ref é recusado (422). |
| RN02 | Auto-afiliação não gera comissão. |
| RN03 | Estoque nunca fica negativo; baixa condicional dentro da transação. |
| RN04 | Dinheiro é calculado em centavos inteiros; comissão arredonda meio para cima. |
| RN05 | Comissão: PENDING -> APPROVED no pagamento; CANCELLED no cancelamento; saldo só é creditado uma vez. |
| RN06 | Pedido: PENDING_PAYMENT -> PAID -> SHIPPED -> DELIVERED; CANCELLED a partir de estados não finais. |
| RN07 | Cancelamento restaura estoque e estorna saldo já creditado. |
| RN08 | Saque não pode exceder o saldo disponível. |
| RN09 | Taxa de comissão entre 0% e 100% por produto. |
| RN10 | Pagamentos do MVP são simulados; nenhum dado real de cartão é coletado. |
## Requisitos não funcionais (RNF)
| ID | Requisito |
|---|---|
| RNF01 | Mobile-first e responsivo (grade 2/3/4 colunas). |
| RNF02 | Validação de entrada com Zod e erros JSON padronizados. |
| RNF03 | CORS restrito à origem do frontend (FRONTEND_URL). |
| RNF04 | TypeScript strict no backend e frontend; testes automatizados das regras críticas. |
| RNF05 | PostgreSQL via Prisma; schema versionado e seed idempotente. |
| RNF06 | CI no GitHub Actions: typecheck/testes backend e build frontend. |
| RNF07 | Sem segredos no repositório; .env.example apenas com valores demo locais. |
| RNF08 | Autenticação demo documentada; produção exige JWT/sessão + RBAC. |
