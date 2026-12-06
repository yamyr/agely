import type { MeetingLink } from "../../src/product/model/types";
import { randomHex } from "./crypto";
import type { WorkerEnv } from "./env";

export async function createMeetingRoom(env: WorkerEnv, sessionId: string): Promise<MeetingLink> {
  const existing = await env.DB.prepare("SELECT url, provider FROM meeting_rooms WHERE session_id = ?")
    .bind(sessionId)
    .first<{ url: string; provider: string }>();

  if (existing !== null) {
    return { url: existing.url, provider: existing.provider, standIn: false };
  }

  const roomSlug = `agely-${randomHex(12)}`;
  const url = `https://meet.jit.si/${roomSlug}`;
  const provider = "Jitsi Meet";
  const nowIso = new Date(env.now?.() ?? Date.now()).toISOString();

  await env.DB.prepare("INSERT OR IGNORE INTO meeting_rooms (session_id, url, provider, created_at) VALUES (?, ?, ?, ?)")
    .bind(sessionId, url, provider, nowIso)
    .run();

  const stored = await env.DB.prepare("SELECT url, provider FROM meeting_rooms WHERE session_id = ?")
    .bind(sessionId)
    .first<{ url: string; provider: string }>();

  return {
    url: stored?.url ?? url,
    provider: stored?.provider ?? provider,
    standIn: false,
  };
}
