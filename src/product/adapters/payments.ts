import { CONNECTED_LABELS } from "../copy";
import { paymentReceipt } from "../ports/paymentReceipt";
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

    async readReceipt(key) {
      try {
        const { status, data } = await client.request<{ payment?: unknown }>("/api/payments/receipt", {
          method: "POST",
          body: JSON.stringify({ key }),
        });
        if (status < 200 || status >= 300 || data === null || typeof data !== "object" || Array.isArray(data)) return null;
        return paymentReceipt((data as { payment?: unknown }).payment, key, false);
      } catch {
        return null;
      }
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
