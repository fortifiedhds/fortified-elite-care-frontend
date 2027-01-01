export const cookiePreferenceKey = "fec.cookie-preferences";
export const cookiePolicyVersion = 1;
export const cookiePreferenceLifetime = 180 * 24 * 60 * 60 * 1000;
export type CookiePreference = {
  version: number;
  choice: "ACCEPT" | "REJECT";
  savedAt: number;
  // No optional tracking is installed. A future category requires new consent.
  analytics: false;
  marketing: false;
};
export function readCookiePreference(
  now = Date.now(),
): CookiePreference | null {
  try {
    const value = JSON.parse(
      localStorage.getItem(cookiePreferenceKey) ?? "null",
    );
    return value &&
      value.version === cookiePolicyVersion &&
      ["ACCEPT", "REJECT"].includes(value.choice) &&
      Number.isFinite(value.savedAt) &&
      value.savedAt <= now &&
      now - value.savedAt < cookiePreferenceLifetime &&
      value.analytics === false &&
      value.marketing === false
      ? value
      : null;
  } catch {
    return null;
  }
}
export function saveCookiePreference(
  choice: CookiePreference["choice"],
): CookiePreference {
  const value: CookiePreference = {
    version: cookiePolicyVersion,
    choice,
    savedAt: Date.now(),
    analytics: false,
    marketing: false,
  };
  try {
    localStorage.setItem(cookiePreferenceKey, JSON.stringify(value));
  } catch {
    /* Keep the choice for this page when storage is unavailable. */
  }
  return value;
}
