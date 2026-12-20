# AdMob no Lojuna — como ativar os anúncios pagos

O app já está preparado: sem IDs, roda em **modo simulado**; com os IDs
reais, banner/intersticial/premiado do Google AdMob entram no Android/iOS
(na web o AdMob não roda e o espaço continua simulado).

## O que o Iran faz (uma vez)
1. Criar a conta em https://admob.google.com (país Brasil, moeda BRL).
2. Cadastrar o app **Lojuna** — pacote Android/iOS: `br.com.lojuna.app`.
3. Criar os blocos de anúncio: **banner**, **intersticial** e **premiado**
   (nativo é opcional).
4. Mandar **só os IDs** para a Panam preencher: App ID
   (`ca-app-pub-...~...`) e ID de cada bloco (`ca-app-pub-.../...`).
   Nunca mandar senha, CPF ou dados bancários no chat — pagamento e
   imposto são preenchidos pelo próprio Iran dentro do AdMob.

## Como os IDs entram no app
Preencher as variáveis de `.env.example` (local) e/ou EAS Secrets
(build na nuvem) com os nomes `EXPO_PUBLIC_ADMOB_*`. O `app.config.js`
só adiciona o plugin `react-native-google-mobile-ads` ao build nativo
quando há App ID real; depois é gerar um build novo (APK/AAB/IPA) —
anúncio real não entra por atualização web/OTA em app já instalado sem
o SDK.

## Regras para não perder a conta
- Nunca clicar nos próprios anúncios nem pedir para outros clicarem.
- Pagamento do AdMob a partir de US$ 100 acumulados.
- Intersticial já tem teto no código: no máximo 3 por sessão e 5
  minutos entre um e outro (`src/services/ads.ts` / `src/ads.ts`).
