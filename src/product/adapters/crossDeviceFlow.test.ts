import { describe, expect, it } from "vitest";
import { createWorkerHandler } from "../../../worker/src/index";
import { makeMemoryD1 } from "../../../worker/src/testing/memoryD1";
import { memory } from "../standins/kv";
import { makeBrowserVoice } from "../standins/voice";
import { chooseRole, signIn } from "../usecases/account";
import { acceptProposal, mySession, mySessions, sendProposal, withdrawProposal } from "../usecases/booking";
import { confirmBrief, draftBriefFromConversation } from "../usecases/brief";
import type { Context } from "../usecases/context";
import { runMatch, selectMatchExpert } from "../usecases/match";
import { confirmPrice, draftProfileFromInterview, publishProfile } from "../usecases/profile";
import { cancelSession, markSessionHeld, myEarnings } from "../usecases/session";
import { makeRemoteAgent } from "./agent";
import { makeRemoteAuth } from "./auth";
import { createApiClient } from "./client";
import { makeRemoteMeetings } from "./meetings";
import { makeRemotePayments } from "./payments";
import { makeRemoteStore } from "./store";

describe("cross-device live marketplace booking flow", () => {
  it.each([
    "normal", "room retry", "lost lift", "lost release", "withdraw during hold", "cancel during hold",
    "accepted before calendar", "lost acceptance",
  ])("runs the marketplace across devices (%s)", async (scenario) => {
    const failFirstRoom = scenario === "room retry";
    const commands: string[] = [];
    const rooms: string[] = [];
    const db = makeMemoryD1();
    const codes = new Map<string, string>();
    const stripeOps: string[] = [];
    let hold = new URLSearchParams();
    const intent = () => ({
      id: "pi_flow_1",
      amount: 15_000,
      currency: "usd",
      capture_method: "manual",
      metadata: { agely_key: hold.get("metadata[agely_key]") },
      customer: hold.get("customer"),
      payment_method: hold.get("payment_method"),
    });
    let time = Date.parse("2026-12-07T12:00:00.000Z");
    let seq = 0;

    const handler = createWorkerHandler({
      DB: db,
      SESSION_SECRET: "e2e-flow-secret-0123456789abcdef",
      STRIPE_SECRET_KEY: "sk_test_flow",
      now: () => time,
      onOtpIssued: (email, code) => { codes.set(email, code); },
      fetchImpl: async (input, init) => {
        const url = String(input);
        if (url === "https://api.stripe.com/v1/payment_intents") {
          hold = new URLSearchParams(String(init?.body ?? ""));
          stripeOps.push(`hold:${hold}`);
          return Response.json({ ...intent(), status: "requires_capture", amount_capturable: 15_000, amount_received: 0 });
        }
        if (url === "https://api.stripe.com/v1/payment_intents/pi_flow_1/capture") {
          stripeOps.push("capture:pi_flow_1");
          return Response.json({ ...intent(), status: "succeeded", amount_capturable: 0, amount_received: 15_000 });
        }
        if (url === "https://api.stripe.com/v1/payment_intents/pi_flow_1/cancel") {
          stripeOps.push("cancel:pi_flow_1");
          return Response.json({ ...intent(), status: "canceled", amount_capturable: 0, amount_received: 0 });
        }
        return new Response("Not found", { status: 404 });
      },
    });

    let beforeHoldReply: (() => Promise<void>) | undefined;
    let beforeCalendar: (() => Promise<void>) | undefined;
    let holds = 0;
    let batches = 0;
    const makeDeviceContext = (): Context => {
      const client = createApiClient({
        baseUrl: "https://api.example",
        kv: memory(),
        fetchImpl: async (input, init) => {
          const request = input instanceof Request ? input : new Request(String(input), init);
          const path = new URL(request.url).pathname;
          if (path === "/api/store/session" && beforeCalendar) {
            const interleave = beforeCalendar;
            beforeCalendar = undefined;
            await interleave();
          }
          const response = await handler(request);
          if (path === "/api/payments/hold") holds++;
          if (path === "/api/store/transaction" && holds > 0) {
            batches++;
            if (scenario === "lost acceptance" && batches === 1 && response.ok) throw new Error("lost acceptance reply");
          }
          if (path === "/api/payments/hold" && beforeHoldReply) {
            // The Worker saved this hold. Delay only the first reply while the other device acts.
            const interleave = beforeHoldReply;
            beforeHoldReply = undefined;
            await interleave();
          }
          if (path === "/api/payments/lift" || path === "/api/payments/release") {
            const command = path.slice("/api/payments/".length);
            commands.push(command);
            if (scenario === `lost ${command}`) throw new Error("lost reply");
          }
          if (path === "/api/meetings") {
            const room = await response.clone().json() as { url: string };
            rooms.push(room.url);
            // Even a valid-looking body cannot confirm a failed request.
            if (failFirstRoom && rooms.length === 1) return Response.json(room, { status: 503 });
          }
          return response;
        },
      });
      return {
        ports: {
          auth: makeRemoteAuth(client),
          store: makeRemoteStore(client),
          agent: makeRemoteAgent(client),
          payments: makeRemotePayments(client),
          meetings: makeRemoteMeetings(client),
          voice: makeBrowserVoice(),
        },
        now: () => new Date(time),
        newId: () => `id-${++seq}`,
      };
    };

    const ruthCtx = makeDeviceContext();
    const samCtx = makeDeviceContext();

    // Device A: Ruth signs in, drafts profile with proud problem, publishes, confirms price.
    await ruthCtx.ports.auth.requestCode("ruth@example.com");
    await signIn(ruthCtx, "ruth@example.com", codes.get("ruth@example.com") ?? "");
    await chooseRole(ruthCtx, "expert");
    const profile = await draftProfileFromInterview(ruthCtx, "Ruth Adeyemi", [
      { questionId: "work", text: "I ran procurement for a manufacturer for 34 years." },
      { questionId: "responsible", text: "Choosing suppliers and negotiating the contracts." },
      { questionId: "proud", text: "I renegotiated tooling ownership before signing." },
      { questionId: "where", text: "Columbus, Ohio" },
    ]);
    expect(profile.ok).toBe(true);
    await publishProfile(ruthCtx);
    await confirmPrice(ruthCtx, { min: 60, max: 90 });

    // Device B: Sam signs in, confirms brief, matches Ruth across devices, selects Ruth, proposes.
    await samCtx.ports.auth.requestCode("sam@example.com");
    await signIn(samCtx, "sam@example.com", codes.get("sam@example.com") ?? "");
    await chooseRole(samCtx, "buyer");
    const drafted = await draftBriefFromConversation(samCtx, [
      { questionId: "problem", text: "Signing a contract manufacturer agreement for tooling ownership." },
      { questionId: "length", text: "30 minutes" },
      { questionId: "budget", text: "$50 to $100" },
    ]);
    if (!drafted.ok) throw new Error(drafted.error);
    await confirmBrief(samCtx, drafted.value.id);

    const matched = await runMatch(samCtx, drafted.value.id);
    if (!matched.ok || matched.value.match.result.kind !== "match") throw new Error("expected match");
    expect(matched.value.match.result.expert.name).toBe("Ruth Adeyemi");
    expect(matched.value.match.result.candidates?.[0]?.score.problemFit).toBeGreaterThan(0);
    await selectMatchExpert(samCtx, drafted.value.id, matched.value.match.result.expert.id);

    const sent = await sendProposal(samCtx, drafted.value.id, {
      units: 2,
      pricePerUnit: 75,
      startsAt: new Date(time + 3_600_000).toISOString(),
      buyerName: "Sam Ortiz",
    });
    if (!sent.ok) throw new Error(sent.error);

    // Both accounts have saved methods. Ruth accepts, but only Sam should pay.
    for (const [accountId, name] of [[sent.value.buyerId, "sam"], [sent.value.expertId, "ruth"]]) {
      await db.prepare(
        "INSERT OR REPLACE INTO buyer_payment_methods (account_id, stripe_customer_id, stripe_payment_method_id, updated_at) VALUES (?, ?, ?, ?)",
      ).bind(accountId, `cus_${name}`, `pm_${name}`, new Date(time).toISOString()).run();
    }

    const { id, expertId } = sent.value;
    const otherRuthDevice = async () => {
      const other = makeDeviceContext();
      await other.ports.auth.requestCode("ruth@example.com");
      const signedIn = await signIn(other, "ruth@example.com", codes.get("ruth@example.com") ?? "");
      expect(signedIn).toMatchObject({ ok: true, value: { id: expertId } });
      return other;
    };

    if (scenario === "withdraw during hold" || scenario === "cancel during hold") {
      const withdrawing = scenario === "withdraw during hold";
      let winnerId: string | undefined;
      beforeHoldReply = async () => {
        if (withdrawing) {
          expect(await withdrawProposal(samCtx, id)).toMatchObject({ ok: true, value: { state: "withdrawn" } });
          return;
        }
        const other = await otherRuthDevice();
        const winner = await acceptProposal(other, id);
        if (!winner.ok) throw new Error(winner.error);
        winnerId = winner.value.session.id;
        expect(await cancelSession(other, winnerId)).toMatchObject({ ok: true, value: { phase: "cancelled" } });
      };
      const delayed = await acceptProposal(ruthCtx, id);
      expect(hold.get("customer")).toBe("cus_sam");
      expect(hold.get("payment_method")).toBe("pm_sam");
      expect(hold.get("amount")).toBe("15000");
      expect(hold.get("metadata[agely_key]")).toBe(id);
      expect(stripeOps.slice(1)).toEqual(withdrawing ? [] : ["cancel:pi_flow_1"]);
      expect(commands).toEqual(withdrawing ? [] : ["lift"]);
      const { store } = samCtx.ports;
      if (withdrawing) {
        expect(delayed).toEqual({ ok: false, error: "not-waiting" });
        expect(await store.get("proposal", id)).toMatchObject({ state: "withdrawn" });
        expect(await store.list("session", { proposalId: id })).toEqual([]);
        expect(await store.get("payment", id)).toBeNull();
      } else {
        const session = { id: winnerId, state: "cancelled" };
        const payment = { sessionId: winnerId, state: "lifted", amountCents: 15_000, standIn: false };
        expect(delayed).toMatchObject({ ok: true, value: { session, payment } });
        expect(await store.list("session", { proposalId: id })).toEqual([expect.objectContaining(session)]);
        expect(await store.get("payment", id)).toMatchObject(payment);
      }
      return;
    }

    // The Worker may have prepared a room even when the client receives an error.
    if (failFirstRoom) {
      await expect(acceptProposal(ruthCtx, sent.value.id)).rejects.toThrow("Meeting link unavailable");
      expect(stripeOps).toEqual([]);
      expect(await mySessions(samCtx)).toEqual({ ok: true, value: [] });
    }
    let winner: Awaited<ReturnType<typeof acceptProposal>> | undefined;
    const racing = scenario === "accepted before calendar";
    const device = racing ? await otherRuthDevice() : ruthCtx;
    if (racing) {
      // This device has read the waiting offer. Ruth's first device books it before the calendar read.
      beforeCalendar = async () => { winner = await acceptProposal(ruthCtx, id); };
    }
    const accepted = await acceptProposal(device, id);
    if (racing) expect(accepted).toEqual(winner);
    if (!accepted.ok) throw new Error(accepted.error);
    if (racing || scenario === "lost acceptance") {
      expect({ holds, batches, commands }).toEqual({ holds: 1, batches: 1, commands: [] });
      expect(await samCtx.ports.store.list("session", { proposalId: id })).toEqual([accepted.value.session]);
      expect(await samCtx.ports.store.get("payment", id)).toEqual(accepted.value.payment);
    }
    expect(accepted.value.payment).toMatchObject({ amountCents: 15_000, feeCents: 1_500, owedCents: 13_500, state: "held", standIn: false });
    expect(accepted.value.session.meeting.url).toMatch(/^https:\/\/meet\.jit\.si\/agely-/);
    expect(accepted.value.session.meeting.standIn).toBe(false);
    expect(rooms).toHaveLength(failFirstRoom ? 2 : 1);
    expect(new Set(rooms)).toEqual(new Set([accepted.value.session.meeting.url]));
    expect(stripeOps).toHaveLength(1);
    expect(stripeOps[0]).toContain("capture_method=manual");
    const stored = await db.prepare(
      "SELECT stripe_intent_id, amount_cents, state, buyer_id FROM payment_intents WHERE key = ?",
    ).bind(sent.value.id).first<{ buyer_id: string | null }>();
    expect({
      buyerId: stored?.buyer_id,
      customer: hold.get("customer"),
      paymentMethod: hold.get("payment_method"),
    }).toEqual({ buyerId: sent.value.buyerId, customer: "cus_sam", paymentMethod: "pm_sam" });

    // Device B sees confirmed session with Jitsi room.
    const samSessions = await mySessions(samCtx);
    expect(samSessions.ok && samSessions.value[0]?.session.meeting.url).toBe(accepted.value.session.meeting.url);

    // Lose the reply on one device. The other participant can save the receipt after the deadline.
    if (scenario === "lost lift" || scenario === "lost release") {
      const cancelling = scenario === "lost lift";
      const id = accepted.value.session.id;
      if (!cancelling) time += 120 * 60_000;
      const action = cancelling ? cancelSession(samCtx, id) : markSessionHeld(ruthCtx, id);
      await expect(action).rejects.toThrow("lost reply");
      expect(await ruthCtx.ports.store.get("session", id)).toMatchObject({ state: "confirmed" });
      time += 120 * 60_000;
      const phase = cancelling ? "cancelled" : "held";
      const state = cancelling ? "lifted" : "released";
      expect(await mySession(cancelling ? ruthCtx : samCtx, id)).toMatchObject({ ok: true, value: { phase, payment: { state } } });
      expect(await samCtx.ports.store.get("session", id)).toMatchObject({ state: phase });
      expect(await ruthCtx.ports.store.get("payment", sent.value.id)).toMatchObject({ state });
      expect(await myEarnings(ruthCtx)).toMatchObject({ value: { pendingCents: 0, owedCents: cancelling ? 0 : 13_500 } });
      expect(commands).toEqual([cancelling ? "lift" : "release"]);
      expect(stripeOps.slice(1)).toEqual([cancelling ? "cancel:pi_flow_1" : "capture:pi_flow_1"]);
      return;
    }

    // Advance past session end; Device A marks held -> Stripe captures & updates earnings.
    time += 120 * 60_000;
    const held = await markSessionHeld(ruthCtx, accepted.value.session.id);
    expect(held.ok && held.value.payment.state).toBe("released");
    expect(stripeOps).toContain("capture:pi_flow_1");

    const earnings = await myEarnings(ruthCtx);
    expect(earnings).toMatchObject({ ok: true, value: { paidCents: 15_000, feeCents: 1_500, owedCents: 13_500, pendingCents: 0 } });
  });
});
