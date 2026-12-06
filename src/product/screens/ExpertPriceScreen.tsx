import { type FormEvent, useEffect, useState } from "react";
import { formatRange, validateRange } from "../../demo/domain/price";
import { useI18n } from "../../i18n";
import { parseDollars } from "../../i18n/digits";
import type { ExpertProfile } from "../model/types";
import type { PriceSuggestion, VoiceError } from "../ports";
import { href } from "../routes";
import { confirmPrice, myProfile, suggestMyPrice } from "../usecases/profile";
import { listenWithVoice, parseSpokenPriceRange, stopVoice, voiceCapabilities } from "../usecases/voice";
import { type ScreenProps, StandIn, voiceErrorMessage } from "./shared";

/** Story 1: the agent suggests a range and says why; the expert decides (FR-006). */
export function ExpertPriceScreen({ ctx }: ScreenProps) {
  const { locale, t } = useI18n();
  const [profile, setProfile] = useState<ExpertProfile | null | undefined>(undefined);
  const [suggestion, setSuggestion] = useState<PriceSuggestion | null>(null);
  const [minText, setMinText] = useState<string | null>(null);
  const [maxText, setMaxText] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceFailure, setVoiceFailure] = useState<{ readonly kind: "voice"; readonly error: VoiceError } | { readonly kind: "unrecognized" } | null>(null);
  const [error, setError] = useState<{ readonly kind: "range"; readonly range: { readonly min: number; readonly max: number } } | { readonly kind: "save" } | null>(null);
  const caps = voiceCapabilities(ctx);

  useEffect(() => {
    void myProfile(ctx).then((result) => setProfile(result.ok ? result.value : null));
    return () => stopVoice(ctx);
  }, [ctx]);

  useEffect(() => {
    let cancelled = false;
    void suggestMyPrice(ctx, locale).then((result) => {
      if (!cancelled) setSuggestion(result.ok ? result.value : null);
    });
    return () => { cancelled = true; };
  }, [ctx, locale]);

  if (profile === undefined) return <p className="lead">{t("Opening your price…")}</p>;
  if (profile === null) {
    return (
      <div>
        <h2 tabIndex={-1}>{t("Your price")}</h2>
        <p className="lead">{t("You need a profile before you can set a price.")}</p>
        <div className="actions">
          <a className="button-link" href={href("expert-interview")}>
            {t("Start the interview")}
          </a>
        </div>
      </div>
    );
  }

  const start = profile.priceRange ?? suggestion?.range;
  const shownMin = minText ?? (start !== undefined ? String(start.min) : "");
  const shownMax = maxText ?? (start !== undefined ? String(start.max) : "");

  async function onSpeakPrice() {
    if (listening) {
      stopVoice(ctx);
      setListening(false);
      return;
    }
    setVoiceFailure(null);
    setListening(true);
    const spoken = await listenWithVoice(ctx, locale);
    setListening(false);
    if (!spoken.ok) {
      if (spoken.error !== "cancelled") setVoiceFailure({ kind: "voice", error: spoken.error });
      return;
    }
    const parsed = parseSpokenPriceRange(spoken.transcript, locale);
    if (parsed === null || !validateRange(parsed).ok) {
      setVoiceFailure({ kind: "unrecognized" });
      return;
    }
    setMinText(String(parsed.min));
    setMaxText(String(parsed.max));
    setError(null);
  }

  async function onConfirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const range = { min: parseDollars(String(data.get("min") ?? "")), max: parseDollars(String(data.get("max") ?? "")) };
    if (!validateRange(range).ok) {
      setError({ kind: "range", range });
      return;
    }
    const result = await confirmPrice(ctx, range);
    if (result.ok) {
      setProfile(result.value);
      setMinText(String(range.min));
      setMaxText(String(range.max));
      setError(null);
    } else {
      setError({ kind: "save" });
    }
  }

  const rangeError = error?.kind === "range" ? validateRange(error.range, locale) : null;

  return (
    <div>
      <h2 tabIndex={-1}>{t("What should you charge?")}</h2>
      <p>
        <span className={profile.priceConfirmed ? "badge badge--done" : "badge badge--draft"}>
          {profile.priceConfirmed && profile.priceRange !== null
            ? t("Confirmed: {0} per 15 minutes", formatRange(profile.priceRange, locale))
            : t("Not confirmed yet")}
        </span>
      </p>

      {suggestion !== null && (
        <StandIn ctx={ctx} service="agent">
          <p className="big-price">{t("{0} per 15 minutes", formatRange(suggestion.range, locale))}</p>
          <p>{t("The agent suggests this range because:")}</p>
          <ul>
            {suggestion.reasons.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
        </StandIn>
      )}

      {start !== undefined && (
        <form onSubmit={(e) => void onConfirm(e)}>
          <p className="lead">{t("The price is yours to set. You can change it at any time.")}</p>
          <div className="field-row">
            <div className="field">
              <label htmlFor="price-min">{t("Lowest price per 15 minutes")}</label>
              <input id="price-min" name="min" type="text" inputMode="numeric" value={shownMin} onChange={(e) => setMinText(e.target.value)} required />
            </div>
            <div className="field">
              <label htmlFor="price-max">{t("Highest price per 15 minutes")}</label>
              <input id="price-max" name="max" type="text" inputMode="numeric" value={shownMax} onChange={(e) => setMaxText(e.target.value)} required />
            </div>
          </div>
          {voiceFailure !== null && (
            <p className="notice notice--error" role="alert">
              {voiceFailure.kind === "voice"
                ? voiceErrorMessage(voiceFailure.error, t)
                : t("Say two whole US dollar amounts, such as 60 to 90.")}
            </p>
          )}
          {error !== null && (
            <p className="notice notice--error" role="alert">
              {rangeError?.ok === false ? rangeError.message : t("Your price could not be saved. Please try again.")}
            </p>
          )}
          <div className="actions">
            <button type="submit" className="primary">
              {t("Confirm my price")}
            </button>
            {caps.canListen && (
              <button type="button" className="secondary" aria-pressed={listening} onClick={() => void onSpeakPrice()}>
                {t(listening ? "Listening… tap to stop" : "Speak your price")}
              </button>
            )}
            <a className="button-link button-link--quiet" href={href("expert-profile")}>
              {t("Back to my profile")}
            </a>
          </div>
        </form>
      )}
    </div>
  );
}
