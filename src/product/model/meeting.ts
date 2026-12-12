import type { MeetingLink } from "./types";

/** A saved link or a service response can be incomplete even when the booking itself is valid. */
export function verifiedMeetingUrl(link: MeetingLink | null | undefined, connected: boolean): string | null {
  if (!link || link.standIn !== !connected || typeof link.provider !== "string" || !link.provider.trim()) return null;
  if (typeof link.url !== "string" || !/^https:\/\/\S+$/i.test(link.url)) return null;
  try {
    const url = new URL(link.url);
    if (url.username || url.password) return null;
    // The meetings contract reserves example domains for simulated rooms.
    const example = /(^|\.)example(\.(com|net|org))?$/i.test(url.hostname);
    return example === link.standIn ? link.url : null;
  } catch {
    return null;
  }
}
