import { describe, expect, it, vi } from "vitest";
import { listenWithVoice, parseSpokenPriceRange, speakQuestion, stopVoice, voiceCapabilities } from "./voice";
import { testWorld } from "./testing";

describe("parseSpokenPriceRange", () => {
  it("parses spoken USD ranges and single amounts", () => {
    expect(parseSpokenPriceRange("60 to 90")).toEqual({ min: 60, max: 90 });
    expect(parseSpokenPriceRange("between $90 and $60 per 15 minutes")).toEqual({ min: 60, max: 90 });
    expect(parseSpokenPriceRange("seventy five or $75", "en")).toEqual({ min: 75, max: 75 });
    expect(parseSpokenPriceRange("६० से ௯௦", "hi")).toEqual({ min: 60, max: 90 });
    expect(parseSpokenPriceRange("1,200 to 1,500", "en")).toEqual({ min: 1200, max: 1500 });
  });

  it("rejects ambiguous, negative, fractional, or foreign-currency utterances", () => {
    expect(parseSpokenPriceRange("no idea")).toBeNull();
    expect(parseSpokenPriceRange("12.50 to 20")).toBeNull();
    expect(parseSpokenPriceRange("-10 to 50")).toBeNull();
    expect(parseSpokenPriceRange("60 euros to 90 euros")).toBeNull();
    expect(parseSpokenPriceRange("10 20 30")).toBeNull();
  });
});

describe("voice use cases", () => {
  it("delegates capabilities, listen, speak, and cancellation cleanly through ctx.ports.voice", async () => {
    const world = testWorld();
    expect(voiceCapabilities(world.ctx)).toEqual({ canListen: false, canSpeak: false });
    expect(await listenWithVoice(world.ctx, "en")).toEqual({ ok: false, error: "unsupported" });
    expect(await speakQuestion(world.ctx, "Tell me about your work", "en")).toBe(false);

    const cancelListen = vi.spyOn(world.ctx.ports.voice, "cancelListen");
    const stopSpeaking = vi.spyOn(world.ctx.ports.voice, "stopSpeaking");
    stopVoice(world.ctx);
    expect(cancelListen).toHaveBeenCalledOnce();
    expect(stopSpeaking).toHaveBeenCalledOnce();
  });
});
