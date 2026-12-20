/**
 * AdMob — integração pronta para produção.
 *
 * Sem IDs reais (variáveis EXPO_PUBLIC_ADMOB_*), o app roda em modo
 * simulado: nenhum anúncio real é pedido e o AdSlot mostra o espaço
 * reservado. Com os IDs do Iran preenchidos (ver .env.example e
 * docs/ADMOB.md), banner/intersticial/premiado reais entram no
 * Android/iOS. Na web o AdMob não roda: sempre simulado.
 */
import { Platform } from 'react-native';

export type AdFormat = 'banner' | 'native' | 'interstitial' | 'rewarded';

const env = (key: string): string => {
  const value = (process.env as Record<string, string | undefined>)[key];
  return value && !value.includes('xxxx') ? value.trim() : '';
};

export const ADS_CONFIG = {
  appId: {
    android: env('EXPO_PUBLIC_ADMOB_ANDROID_APP_ID'),
    ios: env('EXPO_PUBLIC_ADMOB_IOS_APP_ID'),
  },
  android: {
    banner: env('EXPO_PUBLIC_ADMOB_ANDROID_BANNER_ID'),
    native: env('EXPO_PUBLIC_ADMOB_ANDROID_NATIVE_ID'),
    interstitial: env('EXPO_PUBLIC_ADMOB_ANDROID_INTERSTITIAL_ID'),
    rewarded: env('EXPO_PUBLIC_ADMOB_ANDROID_REWARDED_ID'),
  },
  ios: {
    banner: env('EXPO_PUBLIC_ADMOB_IOS_BANNER_ID'),
    native: env('EXPO_PUBLIC_ADMOB_IOS_NATIVE_ID'),
    interstitial: env('EXPO_PUBLIC_ADMOB_IOS_INTERSTITIAL_ID'),
    rewarded: env('EXPO_PUBLIC_ADMOB_IOS_REWARDED_ID'),
  },
  frequency: { interstitialMinMinutes: 5, maxInterstitialPerSession: 3 },
};

export function adUnitId(format: AdFormat): string {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return '';
  return ADS_CONFIG[Platform.OS][format] || '';
}

/** true só quando há App ID + bloco do formato na plataforma atual. */
export function adsEnabled(format: AdFormat = 'banner'): boolean {
  if (Platform.OS !== 'android' && Platform.OS !== 'ios') return false;
  return Boolean(ADS_CONFIG.appId[Platform.OS] && adUnitId(format));
}

export const ADS_MODE: 'real' | 'simulated' = adsEnabled() ? 'real' : 'simulated';

export function shouldShowInterstitial(lastShownAt: number | null, shownThisSession: number, now = Date.now()) {
  if (shownThisSession >= ADS_CONFIG.frequency.maxInterstitialPerSession) return false;
  if (!lastShownAt) return true;
  return now - lastShownAt >= ADS_CONFIG.frequency.interstitialMinMinutes * 60_000;
}

/** Carrega o SDK nativo sob demanda; null na web/sem IDs/sem build nativo. */
export function loadMobileAds(): any | null {
  if (!adsEnabled()) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('react-native-google-mobile-ads');
  } catch {
    return null;
  }
}

let initialized = false;
export async function initializeAds(): Promise<boolean> {
  const sdk = loadMobileAds();
  if (!sdk || initialized) return Boolean(sdk);
  try {
    await sdk.default().initialize();
    initialized = true;
    return true;
  } catch {
    return false;
  }
}

let lastInterstitialAt: number | null = null;
let interstitialsThisSession = 0;

/** Mostra intersticial respeitando o teto de frequência. false = não mostrou. */
export async function maybeShowInterstitial(): Promise<boolean> {
  const sdk = loadMobileAds();
  if (!sdk || !adsEnabled('interstitial')) return false;
  if (!shouldShowInterstitial(lastInterstitialAt, interstitialsThisSession)) return false;
  if (!(await initializeAds())) return false;
  return new Promise((resolve) => {
    const ad = sdk.InterstitialAd.createForAdRequest(adUnitId('interstitial'));
    const offLoaded = ad.addAdEventListener(sdk.AdEventType.LOADED, () => {
      lastInterstitialAt = Date.now();
      interstitialsThisSession += 1;
      ad.show();
    });
    const offClosed = ad.addAdEventListener(sdk.AdEventType.CLOSED, () => { offLoaded(); offClosed(); resolve(true); });
    const offError = ad.addAdEventListener(sdk.AdEventType.ERROR, () => { offLoaded(); offClosed(); offError(); resolve(false); });
    ad.load();
  });
}

/** Anúncio premiado: resolve true só se a recompensa foi ganha. */
export async function showRewardedAd(): Promise<boolean> {
  const sdk = loadMobileAds();
  if (!sdk || !adsEnabled('rewarded')) return false;
  if (!(await initializeAds())) return false;
  return new Promise((resolve) => {
    let earned = false;
    const ad = sdk.RewardedAd.createForAdRequest(adUnitId('rewarded'));
    const offLoaded = ad.addAdEventListener(sdk.RewardedAdEventType.LOADED, () => ad.show());
    const offEarned = ad.addAdEventListener(sdk.RewardedAdEventType.EARNED_REWARD, () => { earned = true; });
    const offClosed = ad.addAdEventListener(sdk.AdEventType.CLOSED, () => { offLoaded(); offEarned(); offClosed(); resolve(earned); });
    const offError = ad.addAdEventListener(sdk.AdEventType.ERROR, () => { offLoaded(); offEarned(); offClosed(); offError(); resolve(false); });
    ad.load();
  });
}
