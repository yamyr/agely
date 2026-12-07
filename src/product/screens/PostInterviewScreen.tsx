import { type FormEvent, useEffect, useState } from "react";
import { useI18n } from "../../i18n";
import type { AgentQuestion, InterviewAnswer, VoiceError } from "../ports";
import { draftBoardProfileFromInterview } from "../usecases/board";
import { listenWithVoice, speakQuestion, stopVoice, voiceCapabilities } from "../usecases/voice";
import { displayAnswer, Exchange, ReplyPicker, type ScreenProps, StandIn, voiceErrorMessage } from "./shared";

/**
 * Guided interview without sign-in or forms for career details:
 * speak aloud, pick a suggested reply, or type in your own words.
 */
export function PostInterviewScreen({ ctx, go }: ScreenProps) {
  const { locale, t } = useI18n();
  const [questions, setQuestions] = useState<readonly AgentQuestion[]>([]);
  const [name, setName] = useState<string | null>(null);
  const [answers, setAnswers] = useState<readonly InterviewAnswer[]>([]);
  const [saving, setSaving] = useState(false);
  const [listeningName, setListeningName] = useState(false);
  const [voiceError, setVoiceError] = useState<VoiceError | null>(null);
  const caps = voiceCapabilities(ctx);

  useEffect(() => {
    void ctx.ports.agent.interviewQuestions().then(setQuestions);
    return () => stopVoice(ctx);
  }, [ctx]);

  const current = questions[answers.length];

  async function give(text: string, suggested: boolean) {
    if (saving || current === undefined || name === null || text.trim() === "") return;
    const next = [...answers, { questionId: current.id, text: text.trim(), suggested, locale }];
    if (next.length < questions.length) {
      setAnswers(next);
      return;
    }
    setSaving(true);
    try {
      const drafted = await draftBoardProfileFromInterview(ctx, name, next, locale);
      if (drafted.ok) go("review");
    } finally {
      setSaving(false);
    }
  }

  async function onSpeakName() {
    if (listeningName) {
      stopVoice(ctx);
      setListeningName(false);
      return;
    }
    setVoiceError(null);
    setListeningName(true);
    const spoken = await listenWithVoice(ctx, locale);
    setListeningName(false);
    if (spoken.ok) {
      const trimmed = spoken.transcript.trim();
      if (trimmed !== "") setName(trimmed);
    } else if (spoken.error !== "cancelled") {
      setVoiceError(spoken.error);
    }
  }

  function onName(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const given = String(new FormData(event.currentTarget).get("name") ?? "").trim();
    if (given !== "") setName(given);
  }

  function startOver() {
    stopVoice(ctx);
    setVoiceError(null);
    setName(null);
    setAnswers([]);
  }

  return (
    <div>
      <h2 tabIndex={-1}>{t("Tell us about your work")}</h2>
      <p className="lead">{t("No sign-in needed. Answer a few short prompts to draft a free profile you can review before posting.")}</p>
      <StandIn ctx={ctx} service="agent" />
      <StandIn ctx={ctx} service="voice" />
      {voiceError !== null && (
        <p className="notice notice--error" role="alert">
          {voiceErrorMessage(voiceError, t)}
        </p>
      )}

      <div className="conversation">
        <Exchange question={t("What should people call you?")} answer={name ?? undefined} />
        {name !== null &&
          questions
            .slice(0, answers.length + 1)
            .map((question, index) => (
              <Exchange
                key={question.id}
                question={t(question.text)}
                answer={displayAnswer(answers[index], t)}
                focusQuestion={index === answers.length}
              />
            ))}
      </div>

      {name === null && (
        <form onSubmit={onName} className="board-form">
          <div className="field">
            <label htmlFor="interview-name">{t("Your name")}</label>
            <input id="interview-name" name="name" type="text" autoComplete="name" required />
          </div>
          <div className="actions">
            <button type="submit" className="primary">
              {t("That's my name")}
            </button>
            {caps.canListen && (
              <button
                type="button"
                className="secondary"
                aria-pressed={listeningName}
                onClick={() => void onSpeakName()}
              >
                {t(listeningName ? "Listening… tap to stop" : "Speak your name")}
              </button>
            )}
            {caps.canSpeak && (
              <button
                type="button"
                className="secondary"
                onClick={() => void speakQuestion(ctx, t("What should people call you?"), locale)}
              >
                {t("Read question aloud")}
              </button>
            )}
          </div>
        </form>
      )}

      {name !== null && current !== undefined && (
        <>
          <ReplyPicker
            ctx={ctx}
            key={current.id}
            question={current}
            onAnswer={(text, suggested) => void give(text, suggested)}
          />
          <div className="actions">
            <button type="button" className="quiet" onClick={startOver}>
              {t("Start over")}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
