/** Web: AdMob não roda no navegador — sempre modo simulado. */
export type AdFormat = 'banner' | 'native' | 'interstitial' | 'rewarded';
export const ADS_CONFIG = {
  appId: { android: '', ios: '' },
  android: { banner: '', native: '', interstitial: '', rewarded: '' },
  ios: { banner: '', native: '', interstitial: '', rewarded: '' },
  frequency: { interstitialMinMinutes: 5, maxInterstitialPerSession: 3 },
};
export function adUnitId(_format: AdFormat): string { return ''; }
export function adsEnabled(_format: AdFormat = 'banner'): boolean { return false; }
export const ADS_MODE: 'real' | 'simulated' = 'simulated';
export function shouldShowInterstitial(lastShownAt: number | null, shownThisSession: number, now = Date.now()) {
  if (shownThisSession >= ADS_CONFIG.frequency.maxInterstitialPerSession) return false;
  if (!lastShownAt) return true;
  return now - lastShownAt >= ADS_CONFIG.frequency.interstitialMinMinutes * 60_000;
}
export function loadMobileAds(): any | null { return null; }
export async function initializeAds(): Promise<boolean> { return false; }
export async function maybeShowInterstitial(): Promise<boolean> { return false; }
export async function showRewardedAd(): Promise<boolean> { return false; }
