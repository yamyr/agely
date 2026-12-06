import type { Locale } from "../../../site/i18n/core.js";
import { CONNECTED_VOICE_LABEL, STAND_IN_LABELS } from "../copy";
import type { VoiceCapabilities, VoiceError, VoiceListenResult, VoicePort } from "../ports";

interface SpeechRecognitionAlternativeLike {
  readonly transcript: string;
}

interface SpeechRecognitionResultLike {
  readonly [index: number]: SpeechRecognitionAlternativeLike | undefined;
}

interface SpeechRecognitionEventLike {
  readonly results: { readonly [index: number]: SpeechRecognitionResultLike | undefined };
}

interface SpeechRecognitionErrorEventLike {
  readonly error?: string;
}

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
  stop(): void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionInstance;

function speechTag(locale: Locale): string {
  if (locale === "tl") return "fil-PH";
  if (locale === "nb") return "nb-NO";
  return locale;
}

function mapRecognitionError(code: string | undefined): VoiceError {
  if (code === "not-allowed" || code === "service-not-allowed") return "permission-denied";
  if (code === "no-speech" || code === "audio-capture") return "no-speech";
  if (code === "aborted") return "cancelled";
  return "failed";
}

/** Stand-in voice adapter for test environments and headless contexts without browser speech APIs. */
export function makeStandInVoice(): VoicePort {
  return {
    status: { service: "voice", connected: false, label: STAND_IN_LABELS.voice },
    capabilities: () => ({ canListen: false, canSpeak: false }),
    async listen() {
      return { ok: false, error: "unsupported" };
    },
    cancelListen() {},
    async speak() {
      return false;
    },
    stopSpeaking() {},
  };
}

/** Browser Web Speech adapter (falls back cleanly to unsupported when APIs are absent). */
export function makeBrowserVoice(): VoicePort {
  let activeRecognition: SpeechRecognitionInstance | null = null;
  let cancelActive: (() => void) | null = null;

  const recognitionCtor = (): SpeechRecognitionConstructor | null => {
    const scope = globalThis as Record<string, unknown>;
    const ctor = scope.SpeechRecognition ?? scope.webkitSpeechRecognition;
    return typeof ctor === "function" ? (ctor as SpeechRecognitionConstructor) : null;
  };

  const canSpeak = (): boolean => {
    const scope = globalThis as Record<string, unknown>;
    return typeof scope.speechSynthesis === "object" && scope.speechSynthesis !== null && typeof scope.SpeechSynthesisUtterance === "function";
  };

  const capabilities = (): VoiceCapabilities => ({
    canListen: recognitionCtor() !== null,
    canSpeak: canSpeak(),
  });

  return {
    get status() {
      const canListen = recognitionCtor() !== null;
      return {
        service: "voice" as const,
        connected: canListen,
        label: canListen ? CONNECTED_VOICE_LABEL : STAND_IN_LABELS.voice,
      };
    },

    capabilities,

    listen(locale = "en"): Promise<VoiceListenResult> {
      const Ctor = recognitionCtor();
      if (Ctor === null) return Promise.resolve({ ok: false, error: "unsupported" });

      cancelActive?.();
      return new Promise((resolve) => {
        let settled = false;
        const finish = (result: VoiceListenResult) => {
          if (settled) return;
          settled = true;
          if (activeRecognition === recognition) activeRecognition = null;
          if (cancelActive === abort) cancelActive = null;
          resolve(result);
        };

        let recognition: SpeechRecognitionInstance;
        try {
          recognition = new Ctor();
        } catch {
          resolve({ ok: false, error: "failed" });
          return;
        }
        const abort = () => {
          try {
            recognition.abort();
          } catch {
            // Ignore errors cancelling an unstarted recognition session.
          }
          finish({ ok: false, error: "cancelled" });
        };

        activeRecognition = recognition;
        cancelActive = abort;
        recognition.lang = speechTag(locale);
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        recognition.onresult = (event) => {
          const transcript = event.results[0]?.[0]?.transcript?.trim() ?? "";
          finish(transcript === "" ? { ok: false, error: "no-speech" } : { ok: true, transcript });
        };
        recognition.onerror = (event) => {
          finish({ ok: false, error: mapRecognitionError(event.error) });
        };
        recognition.onend = () => {
          finish({ ok: false, error: "no-speech" });
        };
        try {
          recognition.start();
        } catch {
          finish({ ok: false, error: "failed" });
        }
      });
    },

    cancelListen() {
      cancelActive?.();
    },

    speak(text, locale = "en"): Promise<boolean> {
      if (!canSpeak()) return Promise.resolve(false);
      const synth = (globalThis as { speechSynthesis: SpeechSynthesis }).speechSynthesis;
      const Utterance = (globalThis as { SpeechSynthesisUtterance: typeof SpeechSynthesisUtterance }).SpeechSynthesisUtterance;
      try {
        synth.cancel();
        const utterance = new Utterance(text);
        utterance.lang = speechTag(locale);
        synth.speak(utterance);
        return Promise.resolve(true);
      } catch {
        return Promise.resolve(false);
      }
    },

    stopSpeaking() {
      if (!canSpeak()) return;
      try {
        (globalThis as { speechSynthesis: SpeechSynthesis }).speechSynthesis.cancel();
      } catch {
        // Ignore cleanup failures in restricted browsing contexts.
      }
    },
  };
}
