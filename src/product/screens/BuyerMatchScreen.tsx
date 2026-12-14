import { useCallback, useEffect, useRef, useState } from "react";
import { formatNumber, type Locale, type Translator } from "../../../site/i18n/core.js";
import { formatRange, priceRangeIssue } from "../../demo/domain/price";
import type { MatchedCandidate, NotMatched } from "../../demo/domain/types";
import { useI18n } from "../../i18n";
import type { Brief } from "../model/types";
import { href } from "../routes";
import { myProposals } from "../usecases/booking";
import { myCurrentBrief } from "../usecases/brief";
import { type MatchView, localizeStoredMatch, myMatch, runMatch, selectMatchExpert, selectedCandidate } from "../usecases/match";
import { countMatchableExperts, loadSampleExperts } from "../usecases/sample";
import type { ScreenProps } from "./shared";

function whyNot(other: NotMatched, locale: Locale, t: Translator): string {
  if (other.reason === "competency") return t("Doesn't list the skill you need.");
  if (other.reason === "price") {
    return other.expert.priceRange === null
      ? t("Charges a price per 15 minutes, which is outside your budget.")
      : t("Charges {0} per 15 minutes, which is outside your budget.", formatRange(other.expert.priceRange, locale));
  }
  return t("Also fits, though the top matches aligned closer on price, problem fit, and availability.");
}

/** Story 2 / Spec 006: shortlist of up to 3 objective fits with buyer choice, plus why others were not chosen. */
export function BuyerMatchScreen({ ctx, go }: ScreenProps) {
  const { locale, t } = useI18n();
  const [brief, setBrief] = useState<Brief | null | undefined>(undefined);
  const [view, setView] = useState<MatchView | null>(null);
  const [activeProposalExpertId, setActiveProposalExpertId] = useState<string | null>(null);
  const [pendingExpertId, setPendingExpertId] = useState<string | null>(null);
  const selecting = useRef(false);
  const [selectError, setSelectError] = useState(false);
  const [matchableCount, setMatchableCount] = useState<number | undefined>(undefined);

  const rematch = useCallback(
    async (briefId: string) => {
      setSelectError(false);
      const result = await runMatch(ctx, briefId);
      setView(result.ok ? result.value : null);
      if (!ctx.ports.store.status.connected) {
        setMatchableCount(await countMatchableExperts(ctx));
      }
    },
    [ctx],
  );

  useEffect(() => {
    void (async () => {
      const current = await myCurrentBrief(ctx);
      const found = current.ok ? current.value : null;
      setBrief(found);
      if (!ctx.ports.store.status.connected) {
        setMatchableCount(await countMatchableExperts(ctx));
      }
      if (found === null || found.state !== "confirmed" || priceRangeIssue(found.budget) !== null) return;
      const [stored, proposals] = await Promise.all([myMatch(ctx, found.id), myProposals(ctx)]);
      if (proposals.ok) {
        const active = proposals.value.find((p) => p.proposal.briefId === found.id && (p.proposal.state === "waiting" || p.proposal.state === "accepted"));
        setActiveProposalExpertId(active?.proposal.expertId ?? null);
      }
      if (stored.ok && stored.value !== null) setView(stored.value);
      else await rematch(found.id);
    })();
  }, [ctx, rematch]);

  async function chooseCandidate(briefId: string, expertId: string) {
    if (selecting.current) return;
    if (activeProposalExpertId !== null) {
      go("buyer-proposal");
      return;
    }
    selecting.current = true;
    setPendingExpertId(expertId);
    setSelectError(false);
    try {
      const updated = await selectMatchExpert(ctx, briefId, expertId);
      if (!updated.ok) {
        setSelectError(true);
        return;
      }
      setView(updated.value);
      go("buyer-proposal");
    } catch {
      setSelectError(true);
    } finally {
      selecting.current = false;
      setPendingExpertId(null);
    }
  }

  if (brief === undefined) return <p className="lead">{t("Looking for a match…")}</p>;
  if (brief === null || brief.state !== "confirmed") {
    return (
      <div>
        <h2 tabIndex={-1}>{t("Your match")}</h2>
        <p className="lead">{t("Agely matches you once you have confirmed a brief.")}</p>
        <div className="actions">
          <a className="button-link" href={href("buyer-brief")}>
            {t(brief === null ? "Describe my problem" : "Check my brief")}
          </a>
        </div>
      </div>
    );
  }
  if (priceRangeIssue(brief.budget) !== null) {
    return (
      <div>
        <h2 tabIndex={-1}>{t("Your match")}</h2>
        <p className="notice notice--error" role="alert">
          {t("Enter two whole US dollar amounts for your budget, such as 50 to 100.")}
        </p>
        <div className="actions">
          <a className="button-link" href={href("buyer-brief")}>
            {t("Change my brief")}
          </a>
        </div>
      </div>
    );
  }
  if (view === null) return <p className="lead">{t("Looking for a match…")}</p>;

  const selected = selectedCandidate(view.match);
  const links = (
    <div className="actions">
      {activeProposalExpertId === null && (
        <button type="button" className="secondary" onClick={() => void rematch(brief.id)}>
          {t("Match again")}
        </button>
      )}
      <a className="button-link button-link--quiet" href={href("buyer-brief")}>
        {t("Change my brief")}
      </a>
      <a className="button-link button-link--quiet" href={href("buyer-brief-new")}>
        {t("Start a new brief")}
      </a>
    </div>
  );

  if (view.stale && selected !== null) {
    return (
      <div>
        <h2 tabIndex={-1}>{t("Your match")}</h2>
        <p className="notice notice--error" role="alert">
          {t("This match is no longer available. {0} has changed their profile or price since you were matched.", selected.expert.name)}
        </p>
        {links}
      </div>
    );
  }

  const result = localizeStoredMatch(view.match.result, brief, locale);
  const others = result.others.length > 0 && (
    <>
      <h3>{t("Why not the others")}</h3>
      <ul className="plain-list">
        {result.others.map((other) => (
          <li key={other.expert.id}>
            <strong>{t("{0}:", other.expert.name)}</strong> {whyNot(other, locale, t)}
          </li>
        ))}
      </ul>
    </>
  );

  async function onLoadSamples(briefId: string) {
    const result = await loadSampleExperts(ctx);
    if (result.ok) await rematch(briefId);
  }

  if (result.kind === "none") {
    return (
      <div>
        <h2 tabIndex={-1}>{t("No match yet")}</h2>
        <p className="lead">{result.explanation}</p>
        {!ctx.ports.store.status.connected && matchableCount === 0 && (
          <div className="stand-in">
            <p>{t("No experts are saved in this browser yet. You can load sample fictional experts to try matching right away.")}</p>
            <div className="actions">
              <button type="button" className="secondary" onClick={() => void onLoadSamples(brief.id)}>
                {t("Load sample experts (demo data)")}
              </button>
            </div>
          </div>
        )}
        {others}
        {links}
      </div>
    );
  }

  const shortlist: readonly MatchedCandidate[] =
    result.candidates !== undefined && result.candidates.length > 0
      ? result.candidates
      : [
          {
            expert: result.expert,
            matchedCompetencies: result.matchedCompetencies,
            overlap: result.overlap,
            explanation: result.explanation,
            score: { total: 0, priceFit: 0, availability: 1000, problemFit: 0, experience: 0, reliability: 1000 },
          },
        ];

  if (shortlist.length === 1) {
    const only = shortlist[0]!;
    return (
      <div>
        <h2 tabIndex={-1}>{t("Agely matched you with {0}", only.expert.name)}</h2>
        <p className="lead">{only.expert.headline}</p>
        <p className="big-price">{t("Price overlap: {0} per 15 minutes", formatRange(only.overlap, locale))}</p>
        <h3>{t("Why this match")}</h3>
        <ul>
          {only.explanation.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
        <p className="notice notice--info">{t("Credentials are self-declared. Agely has not checked this expert's profile against any record.")}</p>
        {others}
        <div className="actions">
          <a className="button-link button-link--primary" href={href("buyer-proposal")}>
            {t(activeProposalExpertId !== null ? "See my proposal" : "Propose a session")}
          </a>
        </div>
        {links}
      </div>
    );
  }

  return (
    <div>
      <h2 tabIndex={-1}>{t("Agely found {0} matches for you", formatNumber(shortlist.length, locale))}</h2>
      <p className="lead">{t("Choose who you'd like to propose a session to.")}</p>
      {selectError && <p className="notice notice--error" role="alert">{t("Your choice could not be saved. Please try again.")}</p>}
      <div className="match-candidates">
        {shortlist.map((candidate) => {
          const isProposalTarget = activeProposalExpertId === candidate.expert.id;
          const isSelected = (activeProposalExpertId ?? selected?.expert.id) === candidate.expert.id;
          return (
            <section className={isSelected ? "card card--selected" : "card"} key={candidate.expert.id} aria-labelledby={`match-${candidate.expert.id}`}>
              <div className="match-card__header">
                <h3 id={`match-${candidate.expert.id}`}>{candidate.expert.name}</h3>
                {isProposalTarget && <span className="badge badge--done">{t("Proposal sent")}</span>}
                {!isProposalTarget && isSelected && <span className="badge badge--done">{t("Selected")}</span>}
              </div>
              <p className="lead">{candidate.expert.headline}</p>
              <p className="big-price">{t("Price overlap: {0} per 15 minutes", formatRange(candidate.overlap, locale))}</p>
              <ul>
                {candidate.explanation.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              <div className="actions">
                {activeProposalExpertId === null ? (
                  <button
                    type="button"
                    className={isSelected ? "primary" : "secondary"}
                    aria-disabled={pendingExpertId !== null}
                    aria-busy={pendingExpertId === candidate.expert.id}
                    onClick={() => void chooseCandidate(brief.id, candidate.expert.id)}
                  >
                    {t("Propose a session to {0}", candidate.expert.name)}
                  </button>
                ) : isProposalTarget ? (
                  <a className="button-link button-link--primary" href={href("buyer-proposal")}>
                    {t("See my proposal")}
                  </a>
                ) : null}
              </div>
            </section>
          );
        })}
      </div>
      <p className="notice notice--info">{t("Credentials are self-declared. Agely has not checked these experts' profiles against any record.")}</p>
      {others}
      {links}
    </div>
  );
}
