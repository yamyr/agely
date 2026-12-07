import { type FormEvent, useEffect, useState } from "react";
import { formatNumber } from "../../../site/i18n/core.js";
import { useI18n } from "../../i18n";
import { normalizeDecimalDigits } from "../../i18n/digits";
import { boardWriteErrorMessage } from "../copy";
import { BOARD_LIMITS, type BoardSkill, type DraftedBoardProfile } from "../model/boardTypes";
import { CUSTOM_SKILL_TAG, displaySkillLabel } from "../model/catalogue";
import { href } from "../routes";
import { publishBoardProfile } from "../usecases/board";
import type { ScreenProps } from "./shared";

/**
 * Principle II: review and edit the drafted profile before explicitly posting it to the board.
 */
export function DraftReviewScreen({ ctx, go }: ScreenProps) {
  const { locale, t } = useI18n();
  const [draft, setDraft] = useState<DraftedBoardProfile | null>(() => ctx.draftStore.read());
  const [yearsText, setYearsText] = useState(() => String(draft?.yearsExperience ?? 0));
  const [newSkillText, setNewSkillText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (draft !== null) ctx.draftStore.write(draft);
  }, [ctx, draft]);

  if (draft === null) {
    return (
      <div>
        <h2 tabIndex={-1}>{t("Review your profile")}</h2>
        <p className="lead">{t("Start by answering a few short questions so we can draft your profile.")}</p>
        <div className="actions">
          <a className="button-link button-link--primary" href={href("post")}>
            {t("Share your experience")}
          </a>
        </div>
      </div>
    );
  }

  const updateDraft = (patch: Partial<DraftedBoardProfile>) => {
    setDraft((prev) => (prev === null ? null : { ...prev, ...patch }));
  };

  function renameSkill(id: string, label: string) {
    if (draft === null) return;
    updateDraft({
      skills: draft.skills.map((s) =>
        s.id === id ? { ...s, label, source: { kind: "edited" } } : s,
      ),
    });
  }

  function removeSkill(id: string) {
    if (draft === null || draft.skills.length <= 1) return;
    updateDraft({ skills: draft.skills.filter((s) => s.id !== id) });
  }

  function addSkill() {
    if (draft === null) return;
    const label = newSkillText.trim();
    if (label === "" || draft.skills.length >= BOARD_LIMITS.maxSkills) return;
    const added: BoardSkill = {
      id: ctx.newId(),
      tag: CUSTOM_SKILL_TAG,
      label,
      description: "",
      source: { kind: "added" },
    };
    updateDraft({ skills: [...draft.skills, added] });
    setNewSkillText("");
  }

  async function onPublish(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting || draft === null) return;
    const normalizedYears = normalizeDecimalDigits(yearsText).trim();
    const yearsNumber = normalizedYears === "" ? 0 : Number(normalizedYears);
    if (!Number.isInteger(yearsNumber) || yearsNumber < 0 || yearsNumber > BOARD_LIMITS.maxYears) {
      setError(t("Enter years of experience as a whole number from 0 to 80."));
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const published = await publishBoardProfile(ctx, {
        ...draft,
        yearsExperience: yearsNumber,
      });
      if (published.ok) {
        go("profile", { id: published.value.id });
        return;
      }
      setError(boardWriteErrorMessage(published, t));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div>
      <h2 tabIndex={-1}>{t("Review your profile")}</h2>
      <p>
        <span className="badge badge--draft">{t("Draft: not posted yet")}</span>
      </p>
      <p className="notice notice--info">
        {t("Your profile is a draft. Nothing is posted until you select “Post my profile to the board”. Everything you post will be public to all visitors, and credentials are self-declared.")}
      </p>

      <form className="board-form" onSubmit={(e) => void onPublish(e)}>
        <div className="field">
          <label htmlFor="draft-name">{t("Your name")}</label>
          <input
            id="draft-name"
            type="text"
            value={draft.name}
            onChange={(e) => updateDraft({ name: e.target.value })}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="draft-headline">{t("Short headline")}</label>
          <input
            id="draft-headline"
            type="text"
            value={draft.headline}
            onChange={(e) => updateDraft({ headline: e.target.value })}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="draft-summary">{t("What you can help with")}</label>
          <textarea
            id="draft-summary"
            value={draft.summary}
            onChange={(e) => updateDraft({ summary: e.target.value })}
          />
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="draft-years">{t("Years of experience (optional)")}</label>
            <input
              id="draft-years"
              type="text"
              inputMode="numeric"
              value={yearsText}
              onChange={(e) => setYearsText(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="draft-location">{t("Where you are based (optional)")}</label>
            <input
              id="draft-location"
              type="text"
              value={draft.location}
              onChange={(e) => updateDraft({ location: e.target.value })}
            />
          </div>
        </div>

        <div>
          <h3>{t("Topics and skills")}</h3>
          {draft.skills.map((skill, index) => {
            const label = displaySkillLabel(skill, locale);
            return (
              <div className="competency" key={skill.id}>
                <div className="field">
                  <label htmlFor={`draft-skill-${skill.id}`}>
                    {t("Topic {0}", formatNumber(index + 1, locale))}
                  </label>
                  <input
                    id={`draft-skill-${skill.id}`}
                    type="text"
                    value={label}
                    onChange={(e) => renameSkill(skill.id, e.target.value)}
                    required
                  />
                </div>
                <p className="competency__source">
                  {skill.source.kind === "interview"
                    ? t("From your interview (answer {0})", formatNumber(skill.source.turn, locale))
                    : skill.source.kind === "edited"
                      ? t("Edited by you")
                      : t("Added by you")}
                </p>
                {draft.skills.length > 1 && (
                  <button type="button" className="quiet" onClick={() => removeSkill(skill.id)}>
                    {t("Remove “{0}”", label)}
                  </button>
                )}
              </div>
            );
          })}

          {draft.skills.length < BOARD_LIMITS.maxSkills && (
            <div className="field-row">
              <div className="field">
                <label htmlFor="draft-add-skill">{t("Add another topic or skill (optional)")}</label>
                <input
                  id="draft-add-skill"
                  type="text"
                  value={newSkillText}
                  onChange={(e) => setNewSkillText(e.target.value)}
                />
              </div>
              <button type="button" className="secondary" onClick={addSkill}>
                {t("Add topic")}
              </button>
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor="draft-contact">{t("How people can reach you (optional)")}</label>
          <input
            id="draft-contact"
            type="text"
            value={draft.contactNote}
            onChange={(e) => updateDraft({ contactNote: e.target.value })}
            placeholder={t("Leave blank to receive public replies on this board")}
          />
        </div>

        <p className="notice notice--info">
          {t("Credentials are self-declared. Agely does not check profiles or offer legal, medical, or financial advice.")}
        </p>

        {error !== null && (
          <p className="notice notice--error" role="alert">
            {error}
          </p>
        )}

        <div className="actions">
          <button type="submit" className="primary" aria-disabled={submitting} aria-busy={submitting}>
            {t("Post my profile to the board")}
          </button>
          <a className="button-link button-link--quiet" href={href("post")}>
            {t("Redo the interview")}
          </a>
        </div>
      </form>
    </div>
  );
}
