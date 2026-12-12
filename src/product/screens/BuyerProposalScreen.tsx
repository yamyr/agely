import { type FormEvent, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { formatUsd } from "../../demo/domain/money";
import { formatRange, overlap } from "../../demo/domain/price";
import { useI18n } from "../../i18n";
import { readDollarInput } from "../../i18n/digits";
import { formatCents, trySessionTotalCents } from "../model/money";
import { formatWhen, lengthText, localMinuteToInstant, suggestedTimes } from "../model/times";
import type { Brief } from "../model/types";
import { href } from "../routes";
import { type ProposalView, myProposals, sendProposal, withdrawProposal } from "../usecases/booking";
import { myCurrentBrief } from "../usecases/brief";
import { type MatchView, myMatch, selectedCandidate } from "../usecases/match";
import { type ScreenProps, StandIn } from "./shared";

const LENGTHS = [1, 2, 3, 4, 5, 6, 7, 8] as const;
type SendError = Extract<Awaited<ReturnType<typeof sendProposal>>, { ok: false }>["error"];
type TimeChoice = { readonly kind: "suggested" | "custom"; readonly value: string };

/** Story 3: the buyer proposes a length, a price inside the shared range and a time (FR-013). */
export function BuyerProposalScreen({ ctx, account, refresh }: ScreenProps) {
  const { locale, t } = useI18n();
  const [loaded, setLoaded] = useState<{ brief: Brief | null; view: MatchView | null; last: ProposalView | null } | undefined>(undefined);
  const [units, setUnits] = useState(2);
  const [priceText, setPriceText] = useState("");
  const [timeChoice, setTimeChoice] = useState<TimeChoice | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const focusResult = useRef(false);
  const submitting = useRef(false);
  const [pending, setPending] = useState(false);
  const [withdrawFailed, setWithdrawFailed] = useState(false);
  const [error, setError] = useState<
    | { readonly code: "price-outside-range"; readonly price: number }
    | { readonly code: Exclude<SendError, "price-outside-range"> | "invalid-price" | "amount-too-large" | "missing-time" | "skipped-time" | "send-failed" }
    | null
  >(null);
  const times = useMemo(() => suggestedTimes(ctx.now()), [ctx]);

  const load = useCallback(async () => {
    const current = await myCurrentBrief(ctx);
    const brief = current.ok ? current.value : null;
    const match = brief === null ? null : await myMatch(ctx, brief.id);
    const view = match !== null && match.ok ? match.value : null;
    const all = await myProposals(ctx);
    const mine = all.ok && brief !== null ? all.value.filter((p) => p.proposal.briefId === brief.id) : [];
    const active = mine.find((p) => p.proposal.state === "waiting" || p.proposal.state === "accepted") ?? null;
    const chosen = view === null ? null : selectedCandidate(view.match);
    const last = active ?? (chosen === null ? null : mine.find((p) => p.proposal.expertId === chosen.expert.id) ?? null);
    setLoaded({ brief, view, last });
    if (brief !== null && chosen !== null) {
      setUnits(brief.units);
      setPriceText(String(Math.round((chosen.overlap.min + chosen.overlap.max) / 2)));
    }
  }, [ctx]);

  useEffect(() => {
    void load();
  }, [load]);

  const proposalState = loaded?.last?.proposal.state;
  useLayoutEffect(() => {
    if (!focusResult.current) return;
    focusResult.current = false;
    // WebKit can keep its scroll position when the old focused form is removed.
    const target = heading.current;
    if (target === null) return;
    target.focus({ preventScroll: true });
    const bounds = target.getBoundingClientRect();
    if (bounds.top < 0 || bounds.bottom > window.innerHeight) target.scrollIntoView({ block: "center", behavior: "instant" });
  }, [proposalState]);

  async function onWithdraw(id: string) {
    if (submitting.current) return;
    submitting.current = true;
    setPending(true);
    setWithdrawFailed(false);
    try {
      const withdrawn = await withdrawProposal(ctx, id).catch(() => null);
      if (withdrawn === null) {
        setWithdrawFailed(true);
        return;
      }
      if (withdrawn.ok) focusResult.current = true;
      else setWithdrawFailed(true);
      await load();
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  if (loaded === undefined) return <p className="lead">{t("Opening your proposal…")}</p>;
  const { brief, view, last } = loaded;
  const chosen = view === undefined || view === null ? null : selectedCandidate(view.match);

  if (brief === null || view === null || chosen === null || view.stale) {
    return (
      <div>
        <h2 ref={heading} tabIndex={-1}>{t("Propose a session")}</h2>
        <p className="lead">{t("You need a current match before you can propose a session.")}</p>
        <div className="actions">
          <a className="button-link" href={href("buyer-match")}>
            {t("See my match")}
          </a>
        </div>
      </div>
    );
  }

  const expertName = last !== null && (last.proposal.state === "waiting" || last.proposal.state === "accepted")
    ? (last.expertName ?? chosen.expert.name)
    : chosen.expert.name;
  const { amount: price, tooLarge } = readDollarInput(priceText);
  // The range in force now: the expert's own range may be wider than the budget.
  const shared = (chosen.expert.priceRange !== null ? overlap(chosen.expert.priceRange, brief.budget) : null) ?? chosen.overlap;

  if (last !== null && last.proposal.state === "waiting") {
    return (
      <div>
        <h2 ref={heading} tabIndex={-1}>{t("Waiting for {0} to answer", expertName)}</h2>
        {last.totalCents === null || last.startMs === null ? (
          <p className="notice notice--error" role="alert">{t("This proposal could not be accepted.")}</p>
        ) : (
          <p className="lead">
            {t("You proposed {0} at {1} per 15 minutes, {2} in total, on {3}.",
              lengthText(last.proposal.units, locale),
              formatUsd(last.proposal.pricePerUnit, locale),
              formatCents(last.totalCents, locale),
              formatWhen(last.startMs, locale))}
          </p>
        )}
        <p className="notice notice--info">{t("Nothing is booked or charged until {0} accepts. They will see your proposal the next time they open Agely; nothing is sent to them.", expertName)}</p>
        {withdrawFailed && <p className="notice notice--error" role="alert">{t("Your proposal could not be withdrawn. Please try again.")}</p>}
        <div className="actions">
          <button type="button" className="secondary" aria-disabled={pending} aria-busy={pending} onClick={() => void onWithdraw(last.proposal.id)}>
            {t("Withdraw my proposal")}
          </button>
        </div>
      </div>
    );
  }

  if (last !== null && last.proposal.state === "accepted" && last.sessionId !== null) {
    return (
      <div>
        <h2 ref={heading} tabIndex={-1}>{t("{0} accepted", expertName)}</h2>
        <p className="lead">{t("Your session is confirmed.")}</p>
        <div className="actions">
          <a className="button-link" href={href("session", { id: last.sessionId })}>
            {t("See my session")}
          </a>
        </div>
      </div>
    );
  }

  const totalCents = trySessionTotalCents(units, price);
  const priceError = error?.code === "invalid-price" || error?.code === "amount-too-large" || error?.code === "price-outside-range";

  async function onSend(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current || brief === null) return;
    if (totalCents === null) return setError({ code: tooLarge || price > 0 ? "amount-too-large" : "invalid-price" });
    if (timeChoice === null) return setError({ code: "missing-time" });
    const startsAt = timeChoice.kind === "custom" ? localMinuteToInstant(timeChoice.value) : timeChoice.value;
    if (startsAt === null) return setError({ code: "skipped-time" });
    const data = new FormData(event.currentTarget);
    // The ref closes the gap before React renders; ARIA keeps the retry button focused.
    submitting.current = true;
    setPending(true);
    setError(null);
    try {
      const sent = await sendProposal(ctx, brief.id, { units, pricePerUnit: price, startsAt, buyerName: String(data.get("name") ?? "") }).catch(() => null);
      if (sent === null) {
        setError({ code: "send-failed" });
        return;
      }
      if (sent.ok) {
        focusResult.current = true;
        setTimeChoice(null);
        await refresh();
        await load();
        return;
      }
      setError(sent.error === "price-outside-range" ? { code: sent.error, price } : { code: sent.error });
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  function sendErrorMessage(failure: NonNullable<typeof error>): string {
    switch (failure.code) {
      case "invalid-price": return t("Please enter a whole-dollar price of at least $1.");
      case "amount-too-large": return t("That amount is too large. Enter a smaller amount.");
      case "price-outside-range":
        return t("{0} is outside the range you and {1} share ({2}). Choose a price in that range.", formatUsd(failure.price, locale), expertName, formatRange(shared, locale));
      case "missing-time": return t("Choose when you'd like to meet.");
      case "skipped-time": return t("That time doesn't exist in your time zone. Choose another time.");
      case "time-in-past": return t("Choose a time in the future.");
      case "empty-name": return t("Tell {0} what to call you.", expertName);
      case "stale-match": return t("This match is no longer available. Go back and match again.");
      case "already-proposed": return t("You already have a proposal with this expert.");
      default: return t("Your proposal could not be sent. Please try again.");
    }
  }

  const declined = last?.proposal.state === "declined";
  const gone = last?.proposal.state === "unavailable";

  return (
    <form onSubmit={(e) => void onSend(e)}>
      <h2 ref={heading} tabIndex={-1}>{t("Propose a session to {0}", expertName)}</h2>
      {declined && (
        <p className="notice notice--error" role="alert">
          {t("{0} declined your proposal. You can propose a different time or price.", expertName)}
        </p>
      )}
      {gone && (
        <p className="notice notice--error" role="alert">
          {t("The time you asked for is no longer available. Choose another.")}
        </p>
      )}
      <p className="lead">
        {t("You and {0} share a price range of {1} per 15 minutes.", expertName, formatRange(shared, locale))}
      </p>
      <div className="field">
        <label htmlFor="proposal-name">{t("Your name, as {0} will see it", expertName)}</label>
        <input id="proposal-name" name="name" type="text" autoComplete="name" defaultValue={account.name} required />
      </div>
      <div className="field-row">
        <div className="field">
          <label htmlFor="proposal-units">{t("Session length")}</label>
          <select id="proposal-units" value={units} onChange={(e) => {
            setUnits(Number(e.target.value));
            if (priceError) setError(null);
          }}>
            {LENGTHS.map((n) => (
              <option key={n} value={n}>
                {lengthText(n, locale)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="proposal-price">{t("Price per 15 minutes")}</label>
          <input
            id="proposal-price"
            type="text"
            inputMode="numeric"
            value={priceText}
            aria-invalid={priceError || undefined}
            aria-describedby={priceError ? "proposal-error" : undefined}
            onChange={(e) => {
              setPriceText(e.target.value);
              if (priceError) setError(null);
            }}
            required
          />
        </div>
      </div>
      {totalCents !== null && (
        <p className="lead">
          {t("{0} at {1} per 15 minutes comes to {2}.", lengthText(units, locale), formatUsd(price, locale), formatCents(totalCents, locale))}
        </p>
      )}
      <fieldset className="choices">
        <legend>{t("When would you like to meet?")}</legend>
        {times.map((time) => {
          const value = time.toISOString();
          return (
            <label key={value} className="choice">
              <input
                type="radio"
                name="when"
                value={value}
                checked={timeChoice?.kind === "suggested" && timeChoice.value === value}
                onChange={() => setTimeChoice({ kind: "suggested", value })}
              />
              <span>{formatWhen(value, locale)}</span>
            </label>
          );
        })}
        <div className="field">
          <label htmlFor="proposal-other">{t("Or choose another date and time")}</label>
          <input
            id="proposal-other"
            type="datetime-local"
            value={timeChoice?.kind === "custom" ? timeChoice.value : ""}
            onChange={(event) => {
              const value = event.target.value;
              setTimeChoice(value === "" ? null : { kind: "custom", value });
            }}
          />
        </div>
      </fieldset>
      <p className="notice notice--info">{t("Nothing is booked or charged until {0} accepts.", expertName)}</p>
      <StandIn ctx={ctx} service="payments" />
      {error !== null && (
        <p id="proposal-error" className="notice notice--error" role="alert">
          {sendErrorMessage(error)}
        </p>
      )}
      <div className="actions">
        <button type="submit" className="primary" aria-disabled={pending} aria-busy={pending}>
          {t("Send my proposal")}
        </button>
        <a className="button-link button-link--quiet" href={href("buyer-match")}>
          {t("Back to my match")}
        </a>
      </div>
    </form>
  );
}
