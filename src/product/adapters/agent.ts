import { CONNECTED_LABELS } from "../copy";
import type { AgentPort, AgentQuestion, BriefDraft, PriceSuggestion, ProfileDraft } from "../ports";
import { BRIEF, INTERVIEW } from "../standins/agent";
import type { ApiClient } from "./client";

export function makeRemoteAgent(client: ApiClient): AgentPort {
  return {
    status: { service: "agent", connected: true, label: CONNECTED_LABELS.agent },

    async interviewQuestions() {
      const { status, data } = await client.request<{ interview?: AgentQuestion[] }>("/api/agent/questions");
      return status < 400 && Array.isArray(data.interview) ? data.interview : [...INTERVIEW];
    },

    async draftProfile(answers, locale = "en") {
      const { data } = await client.request<ProfileDraft>("/api/agent/draft-profile", {
        method: "POST",
        body: JSON.stringify({ answers, locale }),
      });
      return data;
    },

    async suggestPrice(profile, locale = "en") {
      const { data } = await client.request<PriceSuggestion>("/api/agent/suggest-price", {
        method: "POST",
        body: JSON.stringify({ profile, locale }),
      });
      return data;
    },

    async briefQuestions() {
      const { status, data } = await client.request<{ brief?: AgentQuestion[] }>("/api/agent/questions");
      return status < 400 && Array.isArray(data.brief) ? data.brief : [...BRIEF];
    },

    async draftBrief(answers, locale = "en") {
      const { data } = await client.request<BriefDraft>("/api/agent/draft-brief", {
        method: "POST",
        body: JSON.stringify({ answers, locale }),
      });
      return data;
    },
  };
}
