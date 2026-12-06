import { CONNECTED_LABELS } from "../copy";
import type { MeetingLink } from "../model/types";
import type { MeetingsPort } from "../ports";
import type { ApiClient } from "./client";

export function makeRemoteMeetings(client: ApiClient): MeetingsPort {
  return {
    status: { service: "meetings", connected: true, label: CONNECTED_LABELS.meetings },

    async createLink(sessionId, startsAt, endsAt) {
      const { data } = await client.request<MeetingLink>("/api/meetings", {
        method: "POST",
        body: JSON.stringify({ sessionId, startsAt, endsAt }),
      });
      return data;
    },
  };
}
