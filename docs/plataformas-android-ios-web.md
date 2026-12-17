# Lojuna — Android, iOS e Web

Validação em 17/12/2026: typecheck aprovado, 16/16 testes, exports Expo
Android, iOS e web aprovados (SDK 58, pacote/bundle `br.com.lojuna.app`).

## Web (online)
- GitHub Pages: https://iranvilacas.github.io/lojuna-marketplace/
- Publicado pelo workflow `.github/workflows/pages.yml` a cada push na `main`
  (`npm run export:web`, base `/lojuna-marketplace`).
- No iPhone: abrir no Safari → Compartilhar → Adicionar à Tela de Início.

## Android (APK instalável)
- Workflow `.github/workflows/android-preview.yml` (manual, Actions →
  Android Preview APK → Run workflow) compila com Gradle e publica Release
  `android-preview-N` com `lojuna.apk` direto (assinatura debug, uso interno).
- Alternativa EAS: `eas build -p android --profile preview` (APK interno),
  exige login Expo e vínculo do projeto.

## iOS
- Código/export iOS validado; bundle `br.com.lojuna.app`, buildNumber 1.
- Instalável no iPhone exige conta Apple Developer ativa (paga) + login/2FA
  para certificado/perfil e TestFlight (`eas build -p ios --profile production`
  + `eas submit`). Sem isso, usar a versão web no Safari.
- Não publicado na App Store nem na Play Store.
