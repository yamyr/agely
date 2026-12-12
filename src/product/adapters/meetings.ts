import { CONNECTED_LABELS } from "../copy";
import type { MeetingLink } from "../model/types";
import type { MeetingsPort } from "../ports";
import type { ApiClient } from "./client";

export function makeRemoteMeetings(client: ApiClient): MeetingsPort {
  return {
    status: { service: "meetings", connected: true, label: CONNECTED_LABELS.meetings },

    async createLink(roomKey, startsAt, endsAt) {
      const { status, data } = await client.request<MeetingLink>("/api/meetings", {
        method: "POST",
        body: JSON.stringify({ sessionId: roomKey, startsAt, endsAt }),
      });
      if (status < 200 || status >= 300) throw new Error("Meeting link unavailable");
      return data;
    },
  };
}
