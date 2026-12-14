import { describe, expect, it } from "vitest";
import { memory } from "../standins/kv";
import { createApiClient } from "./client";
import { makeRemotePayments } from "./payments";

function clientFor(fetchImpl: typeof fetch) {
  return createApiClient({ baseUrl: "https://offline.example", kv: memory(), fetchImpl });
}

describe("remote payment receipt reads", () => {
  it("posts the key and returns only a validated receipt", async () => {
    let request: Request | undefined;
    const payments = makeRemotePayments(clientFor(async (input, init) => {
      request = input instanceof Request ? input : new Request(String(input), init);
      return Response.json({ payment: { key: "receipt-1", amountCents: 1500, state: "held", standIn: false, secret: "discard" }, ignored: true });
    }));

    expect(await payments.readReceipt("receipt-1")).toEqual({ key: "receipt-1", amountCents: 1500, state: "held", standIn: false });
    expect(request?.url).toBe("https://offline.example/api/payments/receipt");
    expect(request?.method).toBe("POST");
    expect(await request?.json()).toEqual({ key: "receipt-1" });
  });

  it("returns null for missing, malformed, mismatched or stand-in records", async () => {
    const invalid = [
      { payment: null },
      { payment: { key: "other", amountCents: 100, state: "held", standIn: false } },
      { payment: { key: "k", amountCents: 0, state: "held", standIn: false } },
      { payment: { key: "k", amountCents: Number.MAX_SAFE_INTEGER + 1, state: "held", standIn: false } },
      { payment: { key: "k", amountCents: 100, state: "pending", standIn: false } },
      { payment: { key: "k", amountCents: 100, state: "held", standIn: true } },
      { payment: { key: "k", amountCents: 100, state: "held" } },
    ];
    for (const body of invalid) {
      const payments = makeRemotePayments(clientFor(async () => Response.json(body)));
      expect(await payments.readReceipt("k")).toBeNull();
    }
    const failed = makeRemotePayments(clientFor(async () => Response.json({ payment: null }, { status: 503 })));
    const thrown = makeRemotePayments(clientFor(async () => { throw new Error("offline"); }));
    expect(await failed.readReceipt("k")).toBeNull();
    expect(await thrown.readReceipt("k")).toBeNull();
  });
});
