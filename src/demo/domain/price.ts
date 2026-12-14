import { createTranslator, type Locale } from "../../../site/i18n/core.js";
import { overlap, priceRangeIssue } from "../../../site/matching/price-fit.js";
import { formatUsd } from "./money";
import type { PriceRange } from "./types";

export type RangeCheck =
  | { readonly ok: true; readonly range: PriceRange }
  | { readonly ok: false; readonly message: string };

/** FR-011: whole dollars, at least $1, min ≤ max — explained in plain language. */
export function validateRange(range: PriceRange, locale: Locale = "en"): RangeCheck {
  const t = createTranslator(locale);
  switch (priceRangeIssue(range)) {
    case "whole-dollars":
      return { ok: false, message: t("Please use whole dollar amounts, like 60 or 90.") };
    case "positive":
      return { ok: false, message: t("Both prices must be at least $1.") };
    case "order":
      return {
        ok: false,
        message: t("The lowest price ({0}) is higher than the highest ({1}). Swap them, or change one.", formatUsd(range.min, locale), formatUsd(range.max, locale)),
      };
    case null:
      return { ok: true, range: { min: range.min, max: range.max } };
  }
}

export { overlap, priceRangeIssue };

export function contains(range: PriceRange, amount: number): boolean {
  return amount >= range.min && amount <= range.max;
}

export function formatRange(range: PriceRange, locale: Locale = "en"): string {
  return `${formatUsd(range.min, locale)}–${formatUsd(range.max, locale)}`;
}
