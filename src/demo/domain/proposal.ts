import { createTranslator, type Locale } from "../../../site/i18n/core.js";
import { formatUsd } from "./money";
import { contains, formatRange } from "./price";
import type { PriceRange, ProposalDraft } from "./types";

export const SESSION_UNITS: readonly number[] = [1, 2, 3, 4];

/** A price can be exact on its own and still overflow when multiplied by the length. */
export function proposalTotal(units: number, pricePerUnit: number): number | null {
  if (!Number.isSafeInteger(units) || units < 1 || !Number.isSafeInteger(pricePerUnit) || pricePerUnit < 1) return null;
  const total = units * pricePerUnit;
  return Number.isSafeInteger(total) ? total : null;
}

export type ProposalCheck = { readonly ok: true; readonly total: number } | { readonly ok: false; readonly message: string };

/** FR-019: a price outside the shared range is flagged before sending. */
export function validateProposal({ units, pricePerUnit }: Pick<ProposalDraft, "units" | "pricePerUnit">, shared: PriceRange, locale: Locale = "en"): ProposalCheck {
  const t = createTranslator(locale);
  if (!SESSION_UNITS.includes(units)) {
    return { ok: false, message: t("Choose a length between 15 and 60 minutes.") };
  }
  const total = proposalTotal(units, pricePerUnit);
  if (total === null) {
    return { ok: false, message: t("Please enter a whole-dollar price of at least $1.") };
  }
  if (!contains(shared, pricePerUnit)) {
    return {
      ok: false,
      message: t("{0} is outside the range you and Margaret share ({1}). Choose a price in that range.", formatUsd(pricePerUnit, locale), formatRange(shared, locale)),
    };
  }
  return { ok: true, total };
}
