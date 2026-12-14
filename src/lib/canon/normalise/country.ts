/** Country text → ISO 3166-1 alpha-2. Covers the countries in the demo plus common trade partners; unknown text returns null. */
const NAMES: Record<string, string> = {
  IN: "IN", INDIA: "IN", GB: "GB", UK: "GB", "UNITED KINGDOM": "GB", ENGLAND: "GB", "GREAT BRITAIN": "GB", DE: "DE", GERMANY: "DE", DEUTSCHLAND: "DE",
  JP: "JP", JAPAN: "JP", US: "US", USA: "US", "UNITED STATES": "US", "UNITED STATES OF AMERICA": "US", AE: "AE", UAE: "AE", "UNITED ARAB EMIRATES": "AE",
  CA: "CA", CANADA: "CA", SE: "SE", SWEDEN: "SE", NL: "NL", NETHERLANDS: "NL", HOLLAND: "NL", FR: "FR", FRANCE: "FR", IT: "IT", ITALY: "IT", ES: "ES", SPAIN: "ES",
  BE: "BE", BELGIUM: "BE", SG: "SG", SINGAPORE: "SG", CN: "CN", CHINA: "CN", HK: "HK", "HONG KONG": "HK", AU: "AU", AUSTRALIA: "AU", KR: "KR", "SOUTH KOREA": "KR", KOREA: "KR",
  LK: "LK", "SRI LANKA": "LK", BD: "BD", BANGLADESH: "BD", ZA: "ZA", "SOUTH AFRICA": "ZA", SA: "SA", "SAUDI ARABIA": "SA",
};

/** "United Kingdom" · "UK" · "U.K." · "Felixstowe, United Kingdom" (last segment wins) → "GB". */
export function parseCountry(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const clean = (s: string) => s.normalize("NFKC").toUpperCase().replace(/\./g, "").replace(/[^A-Z ]/g, " ").replace(/\s+/g, " ").trim();
  const whole = NAMES[clean(raw)];
  if (whole) return whole;
  const parts = raw.split(/[,\n]/).map(clean).filter(Boolean);
  for (let i = parts.length - 1; i >= 0; i--) if (NAMES[parts[i]]) return NAMES[parts[i]];
  return null;
}
