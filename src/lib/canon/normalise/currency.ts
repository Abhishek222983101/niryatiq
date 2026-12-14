import { currencyExponent } from "@/lib/core/money";
import { parseNumber } from "./number";

const SYMBOL: Record<string, string> = { "US$": "USD", "$": "USD", "USD$": "USD", "€": "EUR", "£": "GBP", "₹": "INR", "RS": "INR", "RS.": "INR", "¥": "JPY", "A$": "AUD", "C$": "CAD", "S$": "SGD", "HK$": "HKD", "AED": "AED" };
const WORD: Record<string, string> = {
  DOLLAR: "USD", DOLLARS: "USD", USDOLLAR: "USD", EURO: "EUR", EUROS: "EUR", POUND: "GBP", POUNDS: "GBP", STERLING: "GBP",
  RUPEE: "INR", RUPEES: "INR", YEN: "JPY", DIRHAM: "AED", DIRHAMS: "AED",
};
const ISO_KNOWN = new Set(["USD", "EUR", "GBP", "INR", "JPY", "AED", "AUD", "CAD", "SGD", "HKD", "CNY", "CHF", "SEK", "NOK", "DKK", "KRW", "ZAR", "BDT", "LKR", "SAR", "NZD"]);

/** "US$", "usd", "Euro", "₹", "Rs." → ISO 4217, or null. */
export function normaliseCurrency(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const t = raw.normalize("NFKC").trim();
  const up = t.toUpperCase().replace(/\s+/g, "");
  if (SYMBOL[t] ?? SYMBOL[up]) return SYMBOL[t] ?? SYMBOL[up];
  if (ISO_KNOWN.has(up)) return up;
  for (const tok of t.toUpperCase().split(/[^A-Z]+/).filter(Boolean)) {
    if (WORD[tok]) return WORD[tok];
    if (ISO_KNOWN.has(tok)) return tok;
  }
  return null;
}

/** "US$ 17,000.00" · "17,000.00 USD" · "₹1,84,000" → { currency, amount: "17000", minorUnits exponent } */
export function parseMoney(raw: string | null | undefined): { currency: string; amount: string; exponent: number } | null {
  if (!raw) return null;
  const s = raw.normalize("NFKC").trim();
  const sym = s.match(/(US\$|USD\$|A\$|C\$|S\$|HK\$|[$€£₹¥]|Rs\.?|[A-Za-z]{3})/);
  const num = s.match(/[\d][\d.,\s'’]*/);
  if (!sym || !num) return null;
  const currency = normaliseCurrency(sym[1]);
  const amount = parseNumber(num[0]);
  if (!currency || amount === null) return null;
  return { currency, amount, exponent: currencyExponent(currency) };
}
