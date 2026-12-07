import { createTranslator, type Locale } from "../../../site/i18n/core.js";
import { type AdviceCategory, detectRestrictedAdvice } from "./advicePatterns";

export type { AdviceCategory };
export { detectRestrictedAdvice };

export function restrictedAdviceMessage(category: AdviceCategory, locale: Locale = "en"): string {
  const t = createTranslator(locale);
  switch (category) {
    case "legal": return t("Agely doesn't offer legal advice, so this brief can't be sent as written. Remove the legal question, or speak to a qualified professional.");
    case "medical": return t("Agely doesn't offer medical advice, so this brief can't be sent as written. Remove the medical question, or speak to a qualified professional.");
    case "financial": return t("Agely doesn't offer financial advice, so this brief can't be sent as written. Remove the financial question, or speak to a qualified professional.");
  }
}
