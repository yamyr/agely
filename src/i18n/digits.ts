/** Convert full-width, Devanagari and Tamil decimal digits for numeric input. */
export function normalizeDecimalDigits(text: string): string {
  return text.normalize("NFKC").replace(/[\u0966-\u096f\u0be6-\u0bef]/g, (digit) => {
    const code = digit.charCodeAt(0);
    return String(code - (code >= 0x0be6 ? 0x0be6 : 0x0966));
  });
}

/** Ungrouped whole USD only. Keep an oversized paste distinct from malformed notation. */
export function readDollarInput(text: string): { amount: number; tooLarge: boolean } {
  const trimmed = normalizeDecimalDigits(text).trim().replace(/^\$/, "");
  if (!/^\d+$/.test(trimmed)) return { amount: Number.NaN, tooLarge: false };
  const amount = Number(trimmed);
  return Number.isSafeInteger(amount) ? { amount, tooLarge: false } : { amount: Number.NaN, tooLarge: true };
}

export function parseDollars(text: string): number {
  return readDollarInput(text).amount;
}

/** An invalid draft has no numeric value to restore when a field reopens. */
export function dollarInputValue(amount: number): string {
  return Number.isSafeInteger(amount) ? String(amount) : "";
}
