import { type FormEvent, useCallback, useEffect, useState } from "react";
import { formatDate, formatNumber } from "../../../site/i18n/core.js";
import { useI18n } from "../../i18n";
import { boardReplyErrorMessage, boardWriteErrorMessage } from "../copy";
import type { BoardProfileThread } from "../model/boardTypes";
import { displaySkillDescription, displaySkillLabel } from "../model/catalogue";
import { href } from "../routes";
import {
  hasManageToken,
  openBoardProfile,
  postReplyToProfile,
  removeBoardProfile,
} from "../usecases/board";
import type { ScreenProps } from "./shared";

export function ProfileThreadScreen({ ctx, params, go }: ScreenProps) {
  const { locale, t } = useI18n();
  const id = params.id ?? "";
  const [thread, setThread] = useState<BoardProfileThread | null | undefined>(undefined);
  const [loadError, setLoadError] = useState(false);

  const [authorName, setAuthorName] = useState("");
  const [message, setMessage] = useState("");
  const [replyError, setReplyError] = useState<string | null>(null);
  const [postingReply, setPostingReply] = useState(false);

  const [confirmRemove, setConfirmRemove] = useState(false);
  const [removeError, setRemoveError] = useState<string | null>(null);
  const [removing, setRemoving] = useState(false);

  const load = useCallback(async () => {
    setLoadError(false);
    const result = await openBoardProfile(ctx, id);
    if (result.ok) setThread(result.value);
    else {
      setThread(null);
      setLoadError(true);
    }
  }, [ctx, id]);

  useEffect(() => {
    void load();
  }, [load]);

  if (thread === undefined) return <p className="lead">{t("Opening profile…")}</p>;
  if (loadError) {
    return (
      <div>
        <h2 tabIndex={-1}>{t("Profile")}</h2>
        <p className="notice notice--error" role="alert">
          {t("Could not reach the board right now. Please try again.")}
        </p>
        <div className="actions">
          <button type="button" className="secondary" onClick={() => void load()}>
            {t("Try again")}
          </button>
          <a className="button-link button-link--quiet" href={href("board")}>
            {t("Back to the board")}
          </a>
        </div>
      </div>
    );
  }
  if (thread === null) {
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

  const { profile, replies } = thread;
  const canManage = hasManageToken(ctx, profile.id);

  async function onReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (postingReply) return;
    setPostingReply(true);
    setReplyError(null);
    try {
      const res = await postReplyToProfile(ctx, profile.id, { authorName, message });
      if (res.ok) {
        setAuthorName("");
        setMessage("");
        await load();
        return;
      }
      setReplyError(boardReplyErrorMessage(res, t));
    } finally {
      setPostingReply(false);
    }
  }

  async function onConfirmRemove() {
    if (removing) return;
    setRemoving(true);
    setRemoveError(null);
    try {
      const res = await removeBoardProfile(ctx, profile.id);
      if (res.ok) {
        go("board");
        return;
      }
      setRemoveError(boardWriteErrorMessage(res, t));
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div>
      <div className="board-card__header">
        <h2 tabIndex={-1}>{profile.name}</h2>
        <div className="board-card__badges">
          <span className="badge badge--done">{t("Free")}</span>
          <span className="badge badge--draft">{t("Self-declared")}</span>
        </div>
      </div>
      <p className="lead">{profile.headline}</p>

      {(profile.yearsExperience > 0 || profile.location !== "") && (
        <ul className="plain-list">
          {profile.yearsExperience > 0 && (
            <li>{t("{0} years of experience", formatNumber(profile.yearsExperience, locale))}</li>
          )}
          {profile.location !== "" && <li>{profile.location}</li>}
        </ul>
      )}

      {profile.summary !== "" && (
        <>
          <h3>{t("Experience and background")}</h3>
          <p className="board-summary">{profile.summary}</p>
        </>
      )}

      <h3>{t("Topics and skills")}</h3>
      <div>
        {profile.skills.map((skill) => (
          <div className="competency" key={skill.id}>
            <p className="competency__label">{displaySkillLabel(skill, locale)}</p>
            {skill.description !== "" && <p>{displaySkillDescription(skill, locale)}</p>}
            <p className="competency__source">
              {skill.source.kind === "interview"
                ? t("From your interview (answer {0})", formatNumber(skill.source.turn, locale))
                : skill.source.kind === "edited"
                  ? t("Edited by you")
                  : t("Added by you")}
            </p>
          </div>
        ))}
      </div>

      {profile.contactNote !== "" && (
        <>
          <h3>{t("How to reach {0}", profile.name)}</h3>
          <p className="board-summary">{profile.contactNote}</p>
        </>
      )}

      <p className="notice notice--info">
        {t("Credentials are self-declared. Agely has not checked this profile against any record.")}
      </p>

      {canManage && (
        <div className="card">
          <p>{t("You posted this profile from this browser.")}</p>
          {removeError !== null && (
            <p className="notice notice--error" role="alert">
              {removeError}
            </p>
          )}
          {!confirmRemove ? (
            <div className="actions">
              <a className="button-link" href={href("edit", { id: profile.id })}>
                {t("Edit my profile")}
              </a>
              <button type="button" className="danger" onClick={() => setConfirmRemove(true)}>
                {t("Remove my profile")}
              </button>
            </div>
          ) : (
            <div>
              <p>{t("Are you sure? Removing this profile also removes all replies on this thread.")}</p>
              <div className="actions">
                <button
                  type="button"
                  className="danger"
                  aria-disabled={removing}
                  aria-busy={removing}
                  onClick={() => void onConfirmRemove()}
                >
                  {t("Yes, remove this profile")}
                </button>
                <button type="button" className="secondary" onClick={() => setConfirmRemove(false)}>
                  {t("Keep this profile")}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <h3>{t("Questions and replies")}</h3>
      {replies.length === 0 ? (
        <p className="muted">{t("No replies yet. Ask a question or leave a welcome note below.")}</p>
      ) : (
        <ul className="board-replies">
          {replies.map((reply) => (
            <li className="board-reply" key={reply.id}>
              <div className="board-reply__head">
                <strong>{reply.authorName}</strong>
                <span className="board-reply__date">
                  {formatDate(new Date(reply.createdAt), locale, { dateStyle: "medium", timeStyle: "short" })}
                </span>
              </div>
              <p>{reply.message}</p>
            </li>
          ))}
        </ul>
      )}

      <form className="board-form" onSubmit={(e) => void onReply(e)}>
        <div className="field">
          <label htmlFor="reply-author">{t("Your name")}</label>
          <input
            id="reply-author"
            type="text"
            value={authorName}
            onChange={(e) => setAuthorName(e.target.value)}
            required
          />
        </div>
        <div className="field">
          <label htmlFor="reply-message">{t("Your question or message")}</label>
          <textarea
            id="reply-message"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            required
          />
        </div>
        <p className="notice notice--info">
          {t("Replies are public on this board. Agely doesn't offer legal, medical, or financial advice.")}
        </p>
        {replyError !== null && (
          <p className="notice notice--error" role="alert">
            {replyError}
          </p>
        )}
        <div className="actions">
          <button type="submit" className="primary" aria-disabled={postingReply} aria-busy={postingReply}>
            {t("Post reply")}
          </button>
          <a className="button-link button-link--quiet" href={href("board")}>
            {t("Back to the board")}
          </a>
        </div>
      </form>
    </div>
  );
}
