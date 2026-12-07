import { type FormEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Translator } from "../../../site/i18n/core.js";
import { useI18n } from "../../i18n";
import { boardServiceNames } from "../copy";
import {
  type AgentQuestion,
  type BoardServiceName,
  type InterviewAnswer,
  type VoiceError,
  boardServiceStatuses,
} from "../ports";
import type { RouteName, RouteParams } from "../routes";
import type { BoardContext } from "../usecases/boardContext";
import { listenWithVoice, speakQuestion, stopVoice, voiceCapabilities } from "../usecases/voice";

/** What every board screen is given. Screens call use cases with `ctx`; never a port. */
export interface ScreenProps {
  readonly ctx: BoardContext;
  readonly params: RouteParams;
  /** Which page this is. */
  readonly route: RouteName;
  /** Go to another page. */
  readonly go: (name: RouteName, params?: RouteParams) => void;
}

/**
 * The label a screen shows when what is on it depends on a stand-in. The dashed border
 * is the same mark Agely uses for drafts and demo data.
 */
export function StandIn({
  ctx,
  service,
  children,
}: {
  readonly ctx: BoardContext;
  readonly service: BoardServiceName;
  readonly children?: React.ReactNode;
}) {
  const { t } = useI18n();
  const status = boardServiceStatuses(ctx.ports).find((s) => s.service === service);
  if (status === undefined || status.connected) return <>{children}</>;
  return (
    <div className="stand-in" data-stand-in={service}>
      <p>{t(status.label)}</p>
      {children}
    </div>
  );
}

export function ServiceStatusList({ ctx }: { readonly ctx: BoardContext }) {
  const { t } = useI18n();
  const names = boardServiceNames(t);
  return (
    <ul className="plain-list">
      {boardServiceStatuses(ctx.ports).map((status) => (
        <li
          key={status.service}
          data-stand-in={status.connected ? undefined : status.service}
          data-connected={status.connected ? "true" : undefined}
        >
          <strong>{t("{0}:", names[status.service])}</strong> {t(status.label)}
        </li>
      ))}
    </ul>
  );
}

export function voiceErrorMessage(error: VoiceError, t: Translator): string {
  switch (error) {
    case "permission-denied":
      return t("Microphone access was blocked. Allow microphone access or use a suggested reply or type below.");
    case "no-speech":
      return t("Nothing was heard. Try speaking again, or pick a reply or type below.");
    case "unsupported":
      return t("Voice input is unavailable in this browser. Pick a reply or type below.");
    default:
      return t("Voice input could not start. Try again, or pick a reply or type below.");
  }
}

/**
 * How a person answers the agent: pick a suggested reply, speak, or type (principle I). Keyed by
 * question by its caller, so the typing panel closes again for each new question.
 */
export function ReplyPicker({
  ctx,
  question,
  onAnswer,
}: {
  readonly ctx?: BoardContext;
  readonly question: AgentQuestion;
  readonly onAnswer: (text: string, suggested: boolean) => void;
}) {
  const { locale, t } = useI18n();
  const [listening, setListening] = useState(false);
  const [voiceError, setVoiceError] = useState<VoiceError | null>(null);
  const caps = ctx === undefined ? { canListen: false, canSpeak: false } : voiceCapabilities(ctx);
  const promptText = t(question.text);

  useEffect(() => {
    return () => {
      if (ctx !== undefined) stopVoice(ctx);
    };
  }, [ctx, question.id, locale]);

  async function onSpeakAnswer() {
    if (ctx === undefined) return;
    if (listening) {
      stopVoice(ctx);
      setListening(false);
      return;
    }
    setVoiceError(null);
    setListening(true);
    const result = await listenWithVoice(ctx, locale);
    setListening(false);
    if (result.ok) {
      onAnswer(result.transcript, false);
    } else if (result.error !== "cancelled") {
      setVoiceError(result.error);
    }
  }

  function onTyped(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const text = String(new FormData(form).get("answer") ?? "").trim();
    form.reset();
    if (text !== "") onAnswer(text, false);
  }
  return (
    <div>
      <div className="replies" role="group" aria-label={t("Suggested replies")}>
        {question.suggestedReplies.map((reply) => (
          <button key={reply} type="button" className="secondary" onClick={() => onAnswer(reply, true)}>
            {t(reply)}
          </button>
        ))}
      </div>
      {(caps.canListen || caps.canSpeak) && ctx !== undefined && (
        <div className="voice-controls">
          {caps.canListen && (
            <button
              type="button"
              className="secondary"
              aria-pressed={listening}
              onClick={() => void onSpeakAnswer()}
            >
              {t(listening ? "Listening… tap to stop" : "Speak your answer")}
            </button>
          )}
          {caps.canSpeak && (
            <button
              type="button"
              className="secondary"
              onClick={() => void speakQuestion(ctx, promptText, locale)}
            >
              {t("Read question aloud")}
            </button>
          )}
        </div>
      )}
      {voiceError !== null && (
        <p className="notice notice--error" role="alert">
          {voiceErrorMessage(voiceError, t)}
        </p>
      )}
      <details className="type-instead">
        <summary>{t("Or type your answer")}</summary>
        <p className="muted">{t("If our topic list misses your field, you can review and edit your profile on the next step.")}</p>
        <form onSubmit={onTyped}>
          <div className="field">
            <label htmlFor={`answer-${question.id}`}>{t("Your answer")}</label>
            <input id={`answer-${question.id}`} name="answer" type="text" required />
          </div>
          <div className="actions">
            <button type="submit" className="secondary">
              {t("Send my answer")}
            </button>
          </div>
        </form>
      </details>
    </div>
  );
}

export function displayAnswer(answer: InterviewAnswer | undefined, t: Translator): string | undefined {
  return answer?.suggested ? t(answer.text) : answer?.text;
}

/** One question-and-answer exchange in a conversation. */
export function Exchange({ question, answer, focusQuestion = false }: { readonly question: string; readonly answer?: string; readonly focusQuestion?: boolean }) {
  const { t } = useI18n();
  const heading = useRef<HTMLHeadingElement>(null);

  // Focus follows an answer, without stealing it when the same question is translated.
  useLayoutEffect(() => {
    if (focusQuestion) heading.current?.focus();
  }, [focusQuestion]);

  return (
    <div>
      <div className="turn turn--agent">
        <p className="turn__speaker">Agely</p>
        <h3 className="turn__question" ref={heading} tabIndex={-1}>{question}</h3>
      </div>
      {answer !== undefined && (
        <div className="turn turn--person">
          <p className="turn__speaker">{t("You")}</p>
          <p>{answer}</p>
        </div>
      )}
    </div>
  );
}
