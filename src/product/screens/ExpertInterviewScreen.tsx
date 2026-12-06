import { type FormEvent, useEffect, useState } from "react";
import { useI18n } from "../../i18n";
import type { AgentQuestion, InterviewAnswer, VoiceError } from "../ports";
import { draftProfileFromInterview } from "../usecases/profile";
import { listenWithVoice, speakQuestion, stopVoice, voiceCapabilities } from "../usecases/voice";
import { displayAnswer, Exchange, ReplyPicker, type ScreenProps, StandIn, voiceErrorMessage } from "./shared";

/**
 * Story 1: the expert talks; nothing is filled in. Each question can be answered by speaking,
 * picking a reply, or typing as an alternative (principle I). The name comes first (R13).
 */
export function ExpertInterviewScreen({ ctx, account, go, refresh }: ScreenProps) {
  const { locale, t } = useI18n();
  const [questions, setQuestions] = useState<readonly AgentQuestion[]>([]);
  const [name, setName] = useState<string | null>(null);
  const [answers, setAnswers] = useState<readonly InterviewAnswer[]>([]);
  const [needsClarification, setNeedsClarification] = useState(false);
  const [notice, setNotice] = useState<"unmatched" | "save-failed" | null>(null);
  const [listeningName, setListeningName] = useState(false);
  const [voiceError, setVoiceError] = useState<VoiceError | null>(null);
  const caps = voiceCapabilities(ctx);

  useEffect(() => {
    void ctx.ports.agent.interviewQuestions().then(setQuestions);
    return () => stopVoice(ctx);
  }, [ctx]);

  const current: AgentQuestion | undefined = needsClarification
    ? {
        id: "clarify",
        text: "What work or expertise would you like buyers to match you on?",
        suggestedReplies: questions[0]?.suggestedReplies ?? [],
      }
    : questions[answers.length];

  async function submitProfile(givenName: string, submittedAnswers: readonly InterviewAnswer[]) {
    const result = await draftProfileFromInterview(ctx, givenName, submittedAnswers, locale);
    if (result.ok) {
      await refresh();
      go("expert-profile");
    } else if (result.error === "unmatched") {
      setNotice("unmatched");
      setNeedsClarification(true);
    } else {
      setNotice("save-failed");
    }
  }

  async function give(text: string, suggested: boolean) {
    if (current === undefined || name === null || text.trim() === "") return;
    const cleaned = text.trim();
    const entry: InterviewAnswer = { questionId: current.id, text: cleaned, suggested, locale };
    if (needsClarification) {
      const base = answers.filter((a) => a.questionId !== "clarify");
      const next = [...base, entry];
      setAnswers(next);
      await submitProfile(name, next);
      return;
    }
    const next = [...answers, entry];
    setAnswers(next);
    if (next.length < questions.length) return;
    await submitProfile(name, next);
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

  return (
    <div>
      <h2 tabIndex={-1}>{t("Tell us about your work")}</h2>
      <StandIn ctx={ctx} service="agent" />
      <StandIn ctx={ctx} service="voice" />
      {notice !== null && (
        <p className="notice notice--error" role="alert">
          {t(notice === "unmatched"
            ? "I couldn't find a skill I recognise in what you said. Tell me more about the work you did and what you were responsible for."
            : "Something went wrong saving your answers. Please try again.")}
        </p>
      )}
      {voiceError !== null && (
        <p className="notice notice--error" role="alert">
          {voiceErrorMessage(voiceError, t)}
        </p>
      )}

      <div className="conversation">
        <Exchange question={t("What should people call you?")} answer={name ?? undefined} />
        {name !== null && questions.slice(0, needsClarification ? questions.length : answers.length + 1).map((question, index) => (
          <Exchange
            key={question.id}
            question={t(question.text)}
            answer={displayAnswer(answers[index], t)}
            focusQuestion={!needsClarification && index === answers.length}
          />
        ))}
        {name !== null && needsClarification && current !== undefined && (
          <Exchange key="clarify" question={t(current.text)} focusQuestion />
        )}
      </div>

      {name === null && (
        <form onSubmit={onName}>
          <div className="field">
            <label htmlFor="interview-name">{t("Your name")}</label>
            <input id="interview-name" name="name" type="text" autoComplete="name" defaultValue={account.name} required />
          </div>
          <div className="actions">
            <button type="submit" className="primary">
              {t("That's my name")}
            </button>
            {caps.canListen && (
              <button type="button" className="secondary" aria-pressed={listeningName} onClick={() => void onSpeakName()}>
                {t(listeningName ? "Listening… tap to stop" : "Speak your name")}
              </button>
            )}
            {caps.canSpeak && (
              <button type="button" className="secondary" onClick={() => void speakQuestion(ctx, t("What should people call you?"), locale)}>
                {t("Read question aloud")}
              </button>
            )}
          </div>
        </form>
      )}

      {name !== null && current !== undefined && (
        <ReplyPicker ctx={ctx} key={current.id} question={current} onAnswer={(text, suggested) => void give(text, suggested)} />
      )}
    </div>
  );
}
