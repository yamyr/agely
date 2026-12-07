import { type FormEvent, useEffect, useState } from "react";
import { formatNumber } from "../../../site/i18n/core.js";
import { useI18n } from "../../i18n";
import { normalizeDecimalDigits } from "../../i18n/digits";
import { boardWriteErrorMessage } from "../copy";
import { BOARD_LIMITS, type BoardSkill, type UpdateBoardProfileInput } from "../model/boardTypes";
import { CUSTOM_SKILL_TAG, displaySkillLabel } from "../model/catalogue";
import { href } from "../routes";
import { editBoardProfile, hasManageToken, openBoardProfile } from "../usecases/board";
import type { ScreenProps } from "./shared";

export function EditProfileScreen({ ctx, params, go }: ScreenProps) {
  const { locale, t } = useI18n();
  const id = params.id ?? "";
  const canManage = hasManageToken(ctx, id);
  const [loaded, setLoaded] = useState<UpdateBoardProfileInput | null | undefined>(undefined);
  const [yearsText, setYearsText] = useState("0");
  const [newSkillText, setNewSkillText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    void openBoardProfile(ctx, id).then((res) => {
      if (!res.ok || res.value === null) {
        setLoaded(null);
        return;
      }
      const p = res.value.profile;
      setLoaded({
        name: p.name,
        headline: p.headline,
        summary: p.summary,
        yearsExperience: p.yearsExperience,
        location: p.location,
        skills: p.skills,
        contactNote: p.contactNote,
      });
      setYearsText(String(p.yearsExperience));
    });
  }, [ctx, id]);

  if (!canManage) {
    return (
      <div>
        <h2 tabIndex={-1}>{t("Edit your profile")}</h2>
        <p className="notice notice--error" role="alert">
          {t("Only the browser that posted this profile can change or remove it.")}
        </p>
        <div className="actions">
          <a className="button-link" href={href("profile", { id })}>
            {t("Back to profile")}
          </a>
        </div>
      </div>
    );
  }

  if (loaded === undefined) return <p className="lead">{t("Opening profile…")}</p>;
  if (loaded === null) {
    return (
      <div>
        <h2 tabIndex={-1}>{t("Profile not found")}</h2>
        <p className="lead">{t("This profile could not be found. It may have been removed.")}</p>
        <div className="actions">
          <a className="button-link" href={href("board")}>
            {t("Back to the board")}
          </a>
        </div>
      </div>
    );
  }

  const update = (patch: Partial<UpdateBoardProfileInput>) => {
    setLoaded((prev) => (prev === undefined || prev === null ? prev : { ...prev, ...patch }));
  };

  function renameSkill(skillId: string, label: string) {
    if (!loaded) return;
    update({
      skills: loaded.skills.map((s) =>
        s.id === skillId ? { ...s, label, source: { kind: "edited" } } : s,
      ),
    });
  }

  function removeSkill(skillId: string) {
    if (!loaded || loaded.skills.length <= 1) return;
    update({ skills: loaded.skills.filter((s) => s.id !== skillId) });
  }

  function addSkill() {
    if (!loaded) return;
    const label = newSkillText.trim();
    if (label === "" || loaded.skills.length >= BOARD_LIMITS.maxSkills) return;
    const added: BoardSkill = {
      id: ctx.newId(),
      tag: CUSTOM_SKILL_TAG,
      label,
      description: "",
      source: { kind: "added" },
    };
    update({ skills: [...loaded.skills, added] });
    setNewSkillText("");
  }

  async function onSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || !loaded) return;
    const normalizedYears = normalizeDecimalDigits(yearsText).trim();
    const yearsNumber = normalizedYears === "" ? 0 : Number(normalizedYears);
    if (!Number.isInteger(yearsNumber) || yearsNumber < 0 || yearsNumber > BOARD_LIMITS.maxYears) {
      setError(t("Enter years of experience as a whole number from 0 to 80."));
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const saved = await editBoardProfile(ctx, id, { ...loaded, yearsExperience: yearsNumber });
      if (saved.ok) {
        go("profile", { id });
        return;
      }
      setError(boardWriteErrorMessage(saved, t));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <h2 tabIndex={-1}>{t("Edit your profile")}</h2>
      <form className="board-form" onSubmit={(e) => void onSave(e)}>
        <div className="field">
          <label htmlFor="edit-name">{t("Your name")}</label>
          <input
            id="edit-name"
            type="text"
            value={loaded.name}
            onChange={(e) => update({ name: e.target.value })}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="edit-headline">{t("Short headline")}</label>
          <input
            id="edit-headline"
            type="text"
            value={loaded.headline}
            onChange={(e) => update({ headline: e.target.value })}
            required
          />
        </div>

        <div className="field">
          <label htmlFor="edit-summary">{t("What you can help with")}</label>
          <textarea
            id="edit-summary"
            value={loaded.summary}
            onChange={(e) => update({ summary: e.target.value })}
          />
        </div>

        <div className="field-row">
          <div className="field">
            <label htmlFor="edit-years">{t("Years of experience (optional)")}</label>
            <input
              id="edit-years"
              type="text"
              inputMode="numeric"
              value={yearsText}
              onChange={(e) => setYearsText(e.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="edit-location">{t("Where you are based (optional)")}</label>
            <input
              id="edit-location"
              type="text"
              value={loaded.location}
              onChange={(e) => update({ location: e.target.value })}
            />
          </div>
        </div>

        <div>
          <h3>{t("Topics and skills")}</h3>
          {loaded.skills.map((skill, index) => {
            const label = displaySkillLabel(skill, locale);
            return (
              <div className="competency" key={skill.id}>
                <div className="field">
                  <label htmlFor={`edit-skill-${skill.id}`}>
                    {t("Topic {0}", formatNumber(index + 1, locale))}
                  </label>
                  <input
                    id={`edit-skill-${skill.id}`}
                    type="text"
                    value={label}
                    onChange={(e) => renameSkill(skill.id, e.target.value)}
                    required
                  />
                </div>
                {loaded.skills.length > 1 && (
                  <button type="button" className="quiet" onClick={() => removeSkill(skill.id)}>
                    {t("Remove “{0}”", label)}
                  </button>
                )}
              </div>
            );
          })}

          {loaded.skills.length < BOARD_LIMITS.maxSkills && (
            <div className="field-row">
              <div className="field">
                <label htmlFor="edit-add-skill">{t("Add another topic or skill (optional)")}</label>
                <input
                  id="edit-add-skill"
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
          <label htmlFor="edit-contact">{t("How people can reach you (optional)")}</label>
          <input
            id="edit-contact"
            type="text"
            value={loaded.contactNote}
            onChange={(e) => update({ contactNote: e.target.value })}
          />
        </div>

        {error !== null && (
          <p className="notice notice--error" role="alert">
            {error}
          </p>
        )}

        <div className="actions">
          <button type="submit" className="primary" aria-disabled={saving} aria-busy={saving}>
            {t("Save changes")}
          </button>
          <a className="button-link button-link--quiet" href={href("profile", { id })}>
            {t("Cancel")}
          </a>
        </div>
      </form>
    </div>
  );
}
