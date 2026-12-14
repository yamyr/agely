import { useI18n } from "../../i18n";
import { formatUsd } from "../domain/money";
import { checkCurrentProposal, type Session } from "../state/reducer";
import type { ScreenProps } from "./shared";

type Terms = Pick<Session, "units" | "pricePerUnit" | "total" | "problem">;

function ProposalTerms({ units, pricePerUnit, total, problem }: Terms) {
  const { t, locale } = useI18n();
  return (
    <div className="card">
      <p>{t("Dev Patel asks for {0} minutes at {1} per 15 minutes: {2} in total.", units * 15, formatUsd(pricePerUnit, locale), formatUsd(total, locale))}</p>
      <p className="muted">{t("“{0}”", problem)}</p>
    </div>
  );
}

export function AcceptedProposal({ session }: { readonly session: Session }) {
  const { t } = useI18n();
  return (
    <>
      <ProposalTerms {...session} />
      <p className="notice notice--info" role="status">{t("Margaret accepted.")}</p>
    </>
  );
}

function Decision({ state, dispatch }: ScreenProps) {
  const { t } = useI18n();
  if (state.session !== null) return <AcceptedProposal session={state.session} />;

  if (!state.proposal.sent) {
    return <p className="notice notice--error" role="alert">{t("Dev needs to send his proposal first.")}</p>;
  }

  const check = checkCurrentProposal(state);
  return (
    <>
      {check.ok ? (
        <ProposalTerms {...state.proposal} total={check.total} problem={state.brief.problem} />
      ) : (
        <p className="notice notice--error" role="alert">{check.message}</p>
      )}
      <p className="notice notice--info">{t("Nothing is booked or charged until Margaret accepts.")}</p>
      <div className="actions">
        {check.ok && <button type="button" className="primary" onClick={() => dispatch({ type: "acceptProposal" })}>{t("Accept")}</button>}
        <button type="button" className="secondary" onClick={() => dispatch({ type: "declineProposal" })}>{t("Decline")}</button>
      </div>
    </>
  );
}

/** FR-020: Margaret accepts or declines; nothing is booked or charged before she accepts. */
export function AcceptScreen(props: ScreenProps) {
  const { t } = useI18n();
  return (
    <div>
      <h2 tabIndex={-1}>{t("Dev would like a session with Margaret")}</h2>
      <Decision {...props} />
    </div>
  );
}
