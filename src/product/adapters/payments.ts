import { CONNECTED_LABELS } from "../copy";
import type { HoldResult, PaymentsPort, SettleResult } from "../ports";
import type { ApiClient } from "./client";

export function makeRemotePayments(client: ApiClient): PaymentsPort {
  return {
    status: { service: "payments", connected: true, label: CONNECTED_LABELS.payments },

    async hold(key, amountCents) {
      const { data } = await client.request<HoldResult>("/api/payments/hold", {
        method: "POST",
        body: JSON.stringify({ key, amountCents }),
      });
      return data;
    },

    async release(key) {
      const { data } = await client.request<SettleResult>("/api/payments/release", {
        method: "POST",
        body: JSON.stringify({ key }),
      });
      return data;
    },

    async lift(key) {
      const { data } = await client.request<SettleResult>("/api/payments/lift", {
        method: "POST",
        body: JSON.stringify({ key }),
      });
      return data;
    },
  };
}
