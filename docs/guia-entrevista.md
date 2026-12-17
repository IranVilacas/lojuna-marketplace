# Guia de entrevista — Lojuna
- **O que é:** marketplace original multiplataforma (Expo) com catálogo, busca, carrinho e checkout simulado.
- **Decisão técnica:** lógica de negócio pura em `src/domain.ts`, separada da UI, para testar sem emulador.
- **Regras implementadas:** limite por estoque, cupom percentual, frete grátis por valor/produto, validação de CEP/endereço, busca normalizada sem acentos.
- **Testes:** `npm test` cobre busca, carrinho, cupom, frete, checkout e validações.
- **Para produção:** backend, autenticação, gateway de pagamento, antifraude, logística e LGPD.
