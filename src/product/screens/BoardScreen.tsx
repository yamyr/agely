import { useCallback, useEffect, useState } from "react";
import { formatDate, formatNumber } from "../../../site/i18n/core.js";
import { useI18n } from "../../i18n";
import { CATALOGUE, GENERAL_EXPERIENCE_TOPIC, displaySkillLabel } from "../model/catalogue";
import type { BoardProfile } from "../model/boardTypes";
import { href } from "../routes";
import { listBoardProfiles } from "../usecases/board";
import { type ScreenProps, StandIn } from "./shared";

const TOPICS = [...CATALOGUE, GENERAL_EXPERIENCE_TOPIC] as const;

export function BoardScreen({ ctx }: ScreenProps) {
  const { locale, t } = useI18n();
  const [profiles, setProfiles] = useState<readonly BoardProfile[] | undefined>(undefined);
  const [loadError, setLoadError] = useState(false);
  const [tag, setTag] = useState("");
  const [search, setSearch] = useState("");

  const load = useCallback(async () => {
    setLoadError(false);
    const result = await listBoardProfiles(ctx, { tag, search });
    if (result.ok) setProfiles(result.value);
    else {
      setProfiles([]);
      setLoadError(true);
    }
  }, [ctx, tag, search]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = tag !== "" || search.trim() !== "";

  function clearFilters() {
    setTag("");
    setSearch("");
  }

  return (
    <div>
      <h2 tabIndex={-1}>{t("Free message board")}</h2>
      <p className="lead">
        {t("Read profiles from people with decades of experience, ask a question on any thread, or share your own profile.")}
      </p>
      <StandIn ctx={ctx} service="board" />

      <div className="actions board-top-actions">
        <a className="button-link button-link--primary" href={href("post")}>
          {t("Share your experience")}
        </a>
      </div>

      <div className="field-row board-filters">
        <div className="field">
          <label htmlFor="board-topic">{t("Topic")}</label>
          <select id="board-topic" value={tag} onChange={(e) => setTag(e.target.value)}>
            <option value="">{t("All topics")}</option>
            {TOPICS.map((topic) => (
              <option key={topic.tag} value={topic.tag}>
                {t(topic.label)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="board-search">{t("Search profiles")}</label>
          <input
            id="board-search"
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("Name, skill, or location")}
          />
        </div>
        {filtered && (
          <button type="button" className="secondary" onClick={clearFilters}>
            {t("Show all profiles")}
          </button>
        )}
      </div>

      {loadError && (
        <div className="notice notice--error" role="alert">
          <p>{t("Could not reach the board right now. Please try again.")}</p>
          <div className="actions">
            <button type="button" className="secondary" onClick={() => void load()}>
              {t("Try again")}
            </button>
          </div>
        </div>
      )}

      {profiles === undefined && <p className="lead">{t("Opening the board…")}</p>}

      {profiles !== undefined && !loadError && profiles.length === 0 && (
        <div className="card">
          <p>{t(filtered ? "No profiles match your search." : "No profiles have been posted yet.")}</p>
          <div className="actions">
            {filtered ? (
              <button type="button" className="secondary" onClick={clearFilters}>
                {t("Show all profiles")}
              </button>
            ) : (
              <a className="button-link button-link--primary" href={href("post")}>
                {t("Share your experience")}
              </a>
            )}
          </div>
        </div>
      )}

      {profiles !== undefined && profiles.length > 0 && (
        <>
          <p className="board-count">
            {profiles.length === 1
              ? t("1 profile")
              : t("{0} profiles", formatNumber(profiles.length, locale))}
          </p>
          <div className="board-cards">
            {profiles.map((profile) => (
              <article className="card board-card" key={profile.id} aria-labelledby={`board-profile-${profile.id}`}>
                <div className="board-card__header">
                  <h3 id={`board-profile-${profile.id}`}>{profile.name}</h3>
                  <div className="board-card__badges">
                    <span className="badge badge--done">{t("Free")}</span>
                    <span className="badge badge--draft">{t("Self-declared")}</span>
                  </div>
                </div>
                <p className="board-card__headline">{profile.headline}</p>
                {(profile.yearsExperience > 0 || profile.location !== "") && (
                  <p className="board-meta">
                    {[
                      profile.yearsExperience > 0
                        ? t("{0} years of experience", formatNumber(profile.yearsExperience, locale))
                        : "",
                      profile.location,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                <ul className="topic-list" aria-label={t("Topics")}>
                  {profile.skills.map((skill) => (
                    <li key={skill.id} className="topic-pill">
                      {displaySkillLabel(skill, locale)}
                    </li>
                  ))}
                </ul>
                <p className="board-card__footer-meta">
                  <span>
                    {profile.replyCount === 0
                      ? t("No replies yet")
                      : profile.replyCount === 1
                        ? t("1 reply")
                        : t("{0} replies", formatNumber(profile.replyCount, locale))}
                  </span>
                  <span>
                    {" · "}
                    {t("Posted {0}", formatDate(new Date(profile.createdAt), locale, { dateStyle: "medium" }))}
                  </span>
                </p>
                <div className="actions">
                  <a className="button-link" href={href("profile", { id: profile.id })}>
                    {t("Read & reply")}
                  </a>
                </div>
              </article>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
