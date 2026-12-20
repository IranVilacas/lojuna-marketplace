// Config dinâmica: o plugin do AdMob só entra no build nativo quando
// houver App ID real nas variáveis de ambiente. Sem IDs, o app compila
// e roda em modo simulado (ver docs/ADMOB.md).
const appJson = require('./app.json');

module.exports = () => {
  const config = { ...appJson.expo };
  const androidAppId = process.env.EXPO_PUBLIC_ADMOB_ANDROID_APP_ID;
  const iosAppId = process.env.EXPO_PUBLIC_ADMOB_IOS_APP_ID;
  const valid = (id) => Boolean(id && id.startsWith('ca-app-pub-') && !id.includes('xxxx'));
  if (valid(androidAppId) || valid(iosAppId)) {
    config.plugins = [
      ...(config.plugins || []),
      ['react-native-google-mobile-ads', {
        androidAppId: valid(androidAppId) ? androidAppId : undefined,
        iosAppId: valid(iosAppId) ? iosAppId : undefined,
      }],
    ];
  }
  return config;
};
