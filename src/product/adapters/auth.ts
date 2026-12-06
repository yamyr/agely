import { CONNECTED_LABELS } from "../copy";
import type { AuthPort, ConfirmCodeResult, RequestCodeResult } from "../ports";
import type { ApiClient } from "./client";

export function makeRemoteAuth(client: ApiClient): AuthPort {
  return {
    status: { service: "sign-in", connected: true, label: CONNECTED_LABELS["sign-in"] },

    async requestCode(email) {
      const { data } = await client.request<RequestCodeResult>("/api/auth/request-code", {
        method: "POST",
        body: JSON.stringify({ email }),
      });
      return data;
    },

    async confirmCode(email, code) {
      const { data } = await client.request<
        (Extract<ConfirmCodeResult, { ok: true }> & { readonly token: string }) | Extract<ConfirmCodeResult, { ok: false }>
      >("/api/auth/confirm-code", {
        method: "POST",
        body: JSON.stringify({ email, code }),
      });
      if (!data.ok) return data;
      client.setSessionToken(data.accountId, data.token);
      return { ok: true, accountId: data.accountId, email: data.email };
    },

    async current() {
      const { data } = await client.request<{ accountId: string | null }>("/api/auth/current");
      return data.accountId;
    },

    async signOut() {
      await client.request("/api/auth/sign-out", { method: "POST" });
      client.clearCurrentToken();
    },

    async forget(accountId) {
      const token = client.tokenForAccount(accountId);
      if (token === null) {
        const current = await this.current();
        if (current !== accountId) return;
      }
      await client.request("/api/auth/account", { method: "DELETE" }, token);
      client.forgetAccountToken(accountId);
    },
  };
}
