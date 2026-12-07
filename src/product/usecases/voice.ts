import { formatNumber, type Locale } from "../../../site/i18n/core.js";
import type { PriceRange } from "../../demo/domain/types";
import { normalizeDecimalDigits } from "../../i18n/digits";
import type { VoiceCapabilities, VoiceListenResult, VoicePort } from "../ports";

export interface VoiceContext {
  readonly ports: { readonly voice: VoicePort };
}

export function voiceCapabilities(ctx: VoiceContext): VoiceCapabilities {
  return ctx.ports.voice.capabilities();
}

export function listenWithVoice(ctx: VoiceContext, locale: Locale = "en"): Promise<VoiceListenResult> {
  return ctx.ports.voice.listen(locale);
}

export function speakQuestion(ctx: VoiceContext, text: string, locale: Locale = "en"): Promise<boolean> {
  return ctx.ports.voice.speak(text, locale);
}

export function stopVoice(ctx: VoiceContext): void {
  ctx.ports.voice.cancelListen();
  ctx.ports.voice.stopSpeaking();
}

/** Extract a whole-dollar USD range (or single dollar rate) from spoken dictation. */
export function parseSpokenPriceRange(transcript: string, locale: Locale = "en"): PriceRange | null {
  const normalized = normalizeDecimalDigits(transcript)
    .trim()
    .replace(/\b(?:per|for)\s+15\s+minutes?\b[.!]?/giu, "");

  if (/[+=/⁄]|\d[eE]-?\d|\p{Sc}/u.test(normalized.replaceAll("$", ""))) return null;
  if (/\b(?:EUR|GBP|JPY|CNY|RMB|INR|AUD|CAD|SGD|euros?|pesos?|rupees?|pounds?)\b|(?:CA|AU|NZ|SG)\$/iu.test(normalized)) return null;

  const amounts = [...normalized.matchAll(/\d+(?:[., ]\d+)*/g)];
  if (amounts.length < 1 || amounts.length > 2) return null;

  const first = amounts[0]!;
  const beforeFirst = normalized.slice(0, first.index);
  if (/[-−]/u.test(beforeFirst)) return null;
  if (amounts.length === 2) {
    const second = amounts[1]!;
    const between = normalized.slice(first.index + first[0].length, second.index);
    if (/−|[-–—][\s\p{Sc}]*-/u.test(between) || /\p{L}[^-]*-\s*\$?\s*$/u.test(between)) return null;
  }

  const values = amounts.map(([token]) => {
    const value = Number(token.replace(/[., ]/g, ""));
    if (!Number.isSafeInteger(value) || value < 1) return null;
    const grouped = normalizeDecimalDigits(formatNumber(value, locale, { useGrouping: true }));
    return /^\d+$/.test(token) || token === grouped ? value : null;
  });

  if (values.some((v) => v === null)) return null;
  if (values.length === 1) {
    const single = values[0]!;
    return { min: single, max: single };
  }
  const [a, b] = values as [number, number];
  return { min: Math.min(a, b), max: Math.max(a, b) };
}
