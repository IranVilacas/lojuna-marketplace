# Lojuna — iOS / App Store (preparação, sem publicação)

Estado em 17/12/2026: projeto **preparado** para build iOS via EAS, mas
**não publicado** na App Store, **sem build enviado ao TestFlight** e sem
nenhum pagamento feito. Bundle ID: `br.com.lojuna.app`, versão `1.0.0`,
`buildNumber` `1`, Expo SDK 58, iPhone + iPad (`supportsTablet: true`).

## O que já está configurado

| Arquivo | Configuração |
| --- | --- |
| `app.json` | `ios.bundleIdentifier`, `buildNumber`, `supportsTablet`, `ios.config.usesNonExemptEncryption: false` e `ios.privacyManifests` (sem rastreamento, sem coleta — ver Privacidade) |
| `eas.json` | `build.preview` interno (iOS aparelho físico, Release), `build.production` de loja com `autoIncrement`, `submit.production.ios` (nome, bundle, `pt-BR`) |
| `assets/icon.png` | 1024×1024, opaco (alpha 255 em toda a imagem), tamanho exigido para a ficha |

Propositalmente **não** foram colocados IDs falsos no `eas.json`
(`appleId`, `ascAppId`, `appleTeamId`): eles só existem depois da conta
Apple Developer ativa e do registro do app no App Store Connect. Sem eles,
o `eas submit` pergunta interativamente na primeira vez; depois de criados,
adicione os valores reais em `submit.production.ios` para automatizar.

## Bloqueios (o que falta e de quem depende)

1. **Apple Developer Program pago** — US$ 99/ano (cobrado em moeda local
   onde disponível). Sem ele não há TestFlight nem App Store; conta Apple
   gratuita não publica. É pagamento do dono da conta, com login + 2FA —
   ninguém deve pagar ou assinar por ele sem autorização explícita.
2. **Conta Expo vinculada ao projeto** — ainda não há
   `extra.eas.projectId`/`owner` no `app.json`. Na primeira vez:
   `eas login` e `eas init` (ou `eas build:configure`) criam o vínculo.
3. **Certificado + perfil de provisionamento** — gerados na primeira build
   iOS (ver abaixo), exigem login Apple com 2FA.
4. **Registro do app no App Store Connect** — nome "Lojuna" precisa estar
   disponível na loja (não verificado); SKU é escolha permanente do dono.
5. **URL pública de política de privacidade + URL de suporte** — ainda não
   existem. A Apple exige política de privacidade acessível mesmo sem
   coleta de dados, e o ideal é linkar também dentro do app (aba Conta),
   o que ainda não foi feito no `App.tsx`.
6. **Screenshots** de iPhone e iPad (porque `supportsTablet: true`),
   nos tamanhos que o App Store Connect pedir no upload, tiradas do app
   real (TestFlight), sem simular funções que não existem.
7. **Decisão de posicionamento** — a Lojuna hoje é demonstração/portfólio
   com compra simulada. Para revisão pública há risco de recusa por
   funcionalidade mínima/app incompleto se parecer uma loja real que não
   vende. TestFlight interno não tem esse risco; loja pública pede ou
   deixar o caráter de demonstração cristalino na ficha e nas notas de
   revisão, ou implementar backend/pagamento/entrega reais antes.

## Apple Developer: individual ou organização

- **Individual**: publica com o nome pessoal do titular como vendedor.
  Mais simples e rápido; basta Apple ID com 2FA e pagar a anuidade.
- **Organização**: mostra o nome da empresa, mas exige empresa formal e
  número D-U-N-S, com verificação que pode levar dias/semanas.
- Aceitar os contratos vigentes no App Store Connect (o titular da conta
  assina). Contrato de apps pagos/banco/impostos só é necessário se um dia
  houver cobrança (app pago ou compras dentro do app); a Lojuna é gratuita
  e o checkout é simulado, então não é pré-requisito agora.
- Renovar todo ano: se a anuidade vencer, builds/TestFlight e atualizações
  param (app já publicado pode sair da loja).

## Certificado e perfil (quem faz o quê)

Build iOS assinada precisa de **certificado de distribuição** +
**perfil de provisionamento** ligados ao bundle `br.com.lojuna.app`.

- Caminho recomendado (EAS): na primeira `eas build -p ios`, o EAS CLI pede
  login Apple + 2FA e, com autorização, cria/reusa certificado e perfil e
  guarda as credenciais nos servidores da Expo (fonte `remote`, padrão).
  Não precisa de Mac nem Xcode local.
- `eas credentials -p ios` mostra/gerencia certificado, perfil, dispositivos
  e chave de API do App Store Connect.
- Para enviar sem prompts (CI), configure uma **chave de API do App Store
  Connect** (`.p8`) pelo `eas credentials` — ela fica guardada na Expo ou
  em segredo do CI, **nunca** commitada no repositório. Idem `.p12`,
  senhas e senha específica de app: fora do git, sempre.
- Perfil **preview** (interno/ad hoc) só instala em aparelhos registrados
  (UDID) na conta; perfil **production** (loja) é o que vai ao TestFlight
  e à App Store — não instala direto por link.

## Perfis do eas.json

| Perfil | Uso | Observações |
| --- | --- | --- |
| `build.preview` | Teste interno fora da loja | `distribution: internal`, iOS `simulator: false`, Release. No iPhone exige aparelho registrado na conta paga. Android continua APK. |
| `build.production` | TestFlight e App Store | `distribution: store`, `autoIncrement: true` (sobe `buildNumber`/`versionCode`), Release, aparelho físico. |
| `submit.production` | Upload ao App Store Connect | Nome `Lojuna`, bundle e idioma `pt-BR`; IDs da conta entram depois (ver Bloqueios). |

`cli.appVersionSource: "local"`: a fonte da versão é o `app.json` do repo.
Com `autoIncrement`, o EAS CLI incrementa o `buildNumber` localmente antes
da build — **commite o `app.json` incrementado** depois, senão a próxima
build tenta reusar número e a Apple recusa o upload.

## Passo a passo quando a conta existir

```bash
npm install -g eas-cli        # ou use npx eas-cli
eas login                     # conta Expo
eas init                      # vincula o projeto (grava projectId no app.json)

# 1) Build de produção (primeira vez: login Apple + 2FA, EAS cria
#    certificado de distribuição e perfil de provisionamento)
eas build --platform ios --profile production

# 2) Enviar a build ao App Store Connect -> aparece no TestFlight
#    após o processamento da Apple (costuma levar alguns minutos)
eas submit --platform ios --profile production
#    (alternativa em um comando: eas build ... --auto-submit)
```

Enviar ao TestFlight **não publica** na loja: a publicação é uma etapa
separada no App Store Connect (selecionar a build na versão, completar a
ficha e enviar para App Review; após aprovação, liberar manual ou
automaticamente).

### TestFlight

- **Interno**: até 100 pessoas da equipe do App Store Connect, sem revisão
  beta. É o caminho para testar no iPhone do dono e de conhecidos da equipe.
- **Externo**: até 10.000 testadores por e-mail/link público; a primeira
  build de cada grupo passa por revisão beta da Apple e pede descrição do
  beta + informações de revisão.
- Builds expiram em 90 dias; cada upload novo precisa de `buildNumber`
  maior (o `autoIncrement` cuida disso).
- Testar no aparelho real: busca, carrinho, cupons `BEMVINDO10`/`LOJUNA20`,
  checkout simulado, layout no iPad e telas pequenas.

## Ficha da loja (App Store Connect)

Sugestões prontas para colar, ajustando o que o dono decidir:

- **Nome**: `Lojuna` (confirmar disponibilidade; se ocupado, ex.:
  `Lojuna Marketplace`)
- **Subtítulo** (até 30 caracteres): `Marketplace de demonstração`
- **Categoria**: Compras (Shopping); secundária opcional: Negócios
- **Preço**: Grátis; **idioma principal**: Português (Brasil)
- **Texto promocional**: `Vitrine, busca, carrinho com cupons e checkout
  simulado — conheça a Lojuna, marketplace original de demonstração.`
- **Descrição** (honesta sobre ser demonstração):

  > A Lojuna é um marketplace original de demonstração, criado para
  > portfólio. Explore a vitrine de produtos fictícios, busque e filtre
  > por categoria, monte o carrinho, aplique cupons, veja a regra de
  > frete grátis e finalize uma compra **simulada** (Pix, cartão ou
  > boleto). Nenhum pagamento, cobrança ou entrega real acontece no app,
  > e nenhum dado sai do seu aparelho.

- **Palavras-chave**: `marketplace,loja,carrinho,compras,demonstração,portfólio`
- **URL de suporte** e **URL da política de privacidade**: criar páginas
  públicas (ex.: no GitHub Pages do projeto) antes de enviar para revisão.
- **Classificação etária**: responder o questionário com sinceridade
  (sem conteúdo sensível; compras são simuladas, sem dinheiro real).
- **Notas para a revisão** (App Review Information): explicar que é app de
  demonstração/portfólio, sem login, sem pagamento real, produtos
  fictícios, e como testar (adicionar ao carrinho, cupom `BEMVINDO10`,
  finalizar compra simulada). Contato de revisão é do dono da conta.
- **Screenshots**: iPhone + iPad, do app real, mostrando vitrine, detalhe,
  carrinho e pedidos. Sem preços/ofertas que o app não cumpre.

## Privacidade (estado atual do código)

Auditoria de 17/12/2026 do código: sem backend, sem chamadas de rede, sem
analytics, sem anúncios, sem SDK de rastreamento e sem permissões
(câmera, localização, fotos, notificações). Nome, CEP e endereço digitados
no checkout ficam **só na memória da sessão** — não são enviados nem
gravados em disco.

Por isso o `app.json` declara, e o prebuild gera no
`PrivacyInfo.xcprivacy`:

- `NSPrivacyTracking: false` e `NSPrivacyTrackingDomains: []` — sem
  rastreamento entre apps/sites; **não** precisa de prompt de App Tracking
  Transparency (ATT) nem de `NSUserTrackingUsageDescription`.
- `NSPrivacyCollectedDataTypes: []` — nenhum tipo de dado coletado.
- APIs de "required reason" usadas pelo React Native/Expo, com os motivos
  declarados pelas próprias bibliotecas: UserDefaults `CA92.1`,
  FileTimestamp `C617.1`, SystemBootTime `35F9.1`, DiskSpace `E174.1`.
- `usesNonExemptEncryption: false` — sem criptografia própria além da do
  sistema; evita a pergunta de exportação a cada upload. Revisar se um
  dia entrar criptografia não isenta.

No App Store Connect, a seção **App Privacy** (o "rótulo nutricional") deve
bater com isso: **"Data Not Collected"** (nenhum dado coletado) e sem uso
para rastreamento. A política de privacidade pública continua obrigatória
e deve dizer, em linguagem simples: o que o app faz, que nada é coletado,
enviado ou compartilhado, que os dados do formulário ficam só no aparelho
durante o uso, e um contato.

⚠️ Se um dia entrarem login, backend, analytics, anúncios, notificações ou
pagamento real, atualizar **juntos**: manifesto no `app.json`, rótulo no
App Store Connect e texto da política — divergência entre eles é motivo
comum de recusa.

## Validação feita nesta preparação (17/12/2026)

- `npm run typecheck` — aprovado.
- `npm test` — 16/16 testes aprovados.
- `npx expo config --type public` — SDK 58, bundle e manifesto lidos.
- `npx expo export --platform ios` — bundle iOS gerado (599 módulos).
- `npx expo prebuild --platform ios --no-install` em cópia temporária
  (fora do repo): `PrivacyInfo.xcprivacy` gerado com tracking `false`,
  coleta vazia e as 4 APIs acima; `ITSAppUsesNonExemptEncryption: false`
  no `Info.plist`. Nenhuma pasta `ios/` foi criada no projeto.
- Ícone 1024×1024 opaco conferido.

Não validado (depende dos bloqueios): build assinada `.ipa`, upload,
TestFlight em aparelho real e revisão da Apple. Export/prebuild aprovados
não garantem aprovação na loja.

## Checklist final antes de pagar/enviar

- [ ] Dono decidiu: conta individual ou organização, e autorizou o pagamento
- [ ] Nome "Lojuna" disponível e SKU definido
- [ ] Política de privacidade e suporte publicados em URLs públicas
- [ ] Link da política dentro do app (aba Conta)
- [ ] Conta Expo vinculada (`eas init`) e `app.json` commitado
- [ ] Build production + submit → TestFlight interno testado no iPhone/iPad
- [ ] Ficha completa: textos, categoria, idade, screenshots, App Privacy
- [ ] Notas de revisão explicando a compra simulada
- [ ] Só então: enviar para App Review (publicação é decisão separada)

## Referências

- Expo — enviar para a App Store: https://docs.expo.dev/submit/ios/
- Expo — TestFlight: https://docs.expo.dev/submit/testflight/
- Expo — referência do `eas.json`: https://docs.expo.dev/eas/json/
- Apple Developer e App Store Connect: portais oficiais da Apple
  (inscrição no programa, contratos, ficha, privacidade e revisão).
