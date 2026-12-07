import type { Translator } from "../../site/i18n/core.js";
import type { AdviceCategory } from "../demo/domain/advicePatterns";
import type { BoardDeleteFailure, BoardReplyFailure, BoardUpdateFailure, BoardWriteFailure } from "./model/boardTypes";
import type { BoardServiceName, ServiceName } from "./ports";

/** English source messages for the stand-in adapters. */
export const STAND_IN_LABELS = {
  "sign-in": "Stand-in sign-in: a real version would email this code to you. Nothing is sent.",
  storage: "Stand-in storage: what you enter is kept only in this browser, on this device.",
  agent: "Stand-in agent: these questions and drafts follow fixed rules, not a language model.",
  payments: "Stand-in payments: no money has moved and no card is charged.",
  meetings: "Stand-in meeting link: this is a placeholder, not a real meeting.",
  voice: "Stand-in voice: browser speech is unavailable here; pick a reply or type instead.",
} as const;

export const BOARD_STAND_IN_LABEL = "Stand-in board: profiles and replies are kept only in this browser, on this device.";
export const CONNECTED_BOARD_LABEL = "Public board connected: profiles and replies are shared with all visitors.";
export const CONNECTED_VOICE_LABEL = "Browser speech is ready for spoken answers and reading questions aloud.";

export const CONNECTED_LABELS = {
  "sign-in": "Connected sign-in: one-time codes are verified through Agely.",
  storage: "Connected storage: your profile, briefs, and bookings sync across devices.",
  agent: "Connected agent: drafts use structured extraction while keeping you in control.",
  payments: "Connected payments: Stripe holds card authorizations until a session is held.",
  meetings: "Connected meetings: confirmed sessions receive a private Jitsi Meet room.",
  voice: CONNECTED_VOICE_LABEL,
} as const satisfies Record<ServiceName, string>;

/** What the stand-ins cannot do. Stated on every page and not worked around (research R18). */
export function tryOutLimits(t: Translator): readonly string[] {
  return [
    t("Use one browser tab. Two tabs writing at once can overwrite each other."),
    t("Nothing is sent to the other person. They see a proposal or an answer the next time they open Agely."),
    t("Anyone can sign in as any address on this device. The stand-in sign-in proves nothing about who someone is."),
  ];
}

export function boardLimits(t: Translator, connected: boolean): readonly string[] {
  return connected
    ? [
        t("Anything you post (name, background, optional contact note, and replies) is public for everyone to read."),
        t("Credentials are self-declared. Agely does not check profiles or offer legal, medical, or financial advice."),
        t("Editing or removing a profile works from the same browser you used to post it."),
      ]
    : [
        t("Use one browser tab. Two tabs writing at once can overwrite each other."),
        t("Nothing leaves this device in stand-in mode. Other visitors will see posts once the shared database is connected."),
        t("Credentials are self-declared. Agely does not check profiles or offer legal, medical, or financial advice."),
      ];
}

/** Plain sentences for each refusal a sign-in can give. */
export function signInErrors(t: Translator) {
  return {
    "invalid-email": t("That doesn't look like an email address. Check it and try again."),
    "wrong-code": t("That code isn't right. Check the six digits and try again."),
    expired: t("That code has expired. Ask for a new one."),
    used: t("That code has already been used. Ask for a new one."),
  };
}

export function serviceNames(t: Translator): Record<ServiceName, string> {
  return {
    "sign-in": t("Sign-in"),
    storage: t("Storage"),
    agent: t("Agent"),
    payments: t("Payments"),
    meetings: t("Meetings"),
    voice: t("Voice"),
  };
}

export function boardServiceNames(t: Translator): Record<BoardServiceName, string> {
  return {
    board: t("Board storage"),
    agent: t("Agent"),
    voice: t("Voice"),
  };
}

export function boardAdviceMessage(category: AdviceCategory, t: Translator): string {
  switch (category) {
    case "legal":
      return t("Agely doesn't offer legal advice, so this post can't be saved as written. Remove the legal details, or speak to a qualified professional.");
    case "medical":
      return t("Agely doesn't offer medical advice, so this post can't be saved as written. Remove the medical details, or speak to a qualified professional.");
    case "financial":
      return t("Agely doesn't offer financial advice, so this post can't be saved as written. Remove the financial details, or speak to a qualified professional.");
  }
}

export function boardWriteErrorMessage(
  failure: BoardWriteFailure | BoardUpdateFailure | BoardDeleteFailure,
  t: Translator,
): string {
  switch (failure.error) {
    case "empty-name":
      return t("Please enter your name before posting.");
    case "empty-headline":
      return t("Please enter a short headline describing your experience.");
    case "empty-skills":
      return t("Keep at least one topic or skill on your profile.");
    case "too-many-skills":
      return t("You can list up to five topics or skills.");
    case "empty-skill-label":
      return t("Each topic or skill needs a name.");
    case "invalid-years":
      return t("Enter years of experience as a whole number from 0 to 80.");
    case "too-long":
      return t("One of your entries is longer than allowed. Shorten it and try again.");
    case "restricted-advice":
      return boardAdviceMessage(failure.category, t);
    case "unauthorized":
      return t("Only the browser that posted this profile can change or remove it.");
    case "not-found":
      return t("This profile could not be found. It may have been removed.");
    case "unavailable":
      return t("Could not reach the board right now. Your text is still here; please try again.");
  }
}

export function boardReplyErrorMessage(failure: BoardReplyFailure, t: Translator): string {
  switch (failure.error) {
    case "empty-author":
      return t("Please enter your name before posting a reply.");
    case "empty-message":
      return t("Please write a question or message before posting.");
    case "too-long":
      return t("Your reply is longer than allowed. Shorten it and try again.");
    case "restricted-advice":
      return boardAdviceMessage(failure.category, t);
    case "not-found":
      return t("This profile could not be found. It may have been removed.");
    case "unavailable":
      return t("Could not post your reply right now. Please try again.");
  }
}
