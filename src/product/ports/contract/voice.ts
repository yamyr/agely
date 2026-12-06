import { describe, expect, it } from "vitest";
import type { VoicePort } from "../index";

/** Behaviour every VoicePort adapter must show. */
export function voiceContract(name: string, make: () => VoicePort): void {
  describe(`VoicePort contract: ${name}`, () => {
    it("declares the voice service status and safe capabilities", () => {
      const voice = make();
      expect(voice.status.service).toBe("voice");
      expect(typeof voice.status.connected).toBe("boolean");
      expect(voice.status.label.trim().length).toBeGreaterThan(0);
      const caps = voice.capabilities();
      expect(typeof caps.canListen).toBe("boolean");
      expect(typeof caps.canSpeak).toBe("boolean");
    });

    it("cancelling listening or stopping speech when idle never throws", () => {
      const voice = make();
      expect(() => voice.cancelListen()).not.toThrow();
      expect(() => voice.stopSpeaking()).not.toThrow();
    });

    it("returns unsupported cleanly when listening is unavailable", async () => {
      const voice = make();
      if (!voice.capabilities().canListen) {
        expect(await voice.listen("en")).toEqual({ ok: false, error: "unsupported" });
      }
      if (!voice.capabilities().canSpeak) {
        expect(await voice.speak("Hello", "en")).toBe(false);
      }
    });
  });
}
